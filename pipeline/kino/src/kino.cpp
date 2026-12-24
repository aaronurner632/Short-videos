#include <unordered_map>
// KINO renderer: C API around the ISPC core (Embree 4 + OIDN 2). Called from Node via koffi.
#include <embree4/rtcore.h>
#include <OpenImageDenoise/oidn.h>
#include <vector>
#include <thread>
#include <atomic>
#include <chrono>
#include <cstring>
#include <cmath>
#include <cstdio>
#include <algorithm>
#include "kino_ispc.h"
using ispc::Mesh; using ispc::Inst; using ispc::Tex; using ispc::Material; using ispc::Light; using ispc::Params; using ispc::Grade;
using ispc::kinoTile; using ispc::kinoErr; using ispc::kinoNorm; using ispc::kinoDown; using ispc::kinoUpAdd; using ispc::kinoGrade; using ispc::kinoOverlay; using ispc::kinoWidth;
#define API extern "C" __attribute__((visibility("default")))
typedef std::vector<float> VF;
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

struct MeshD { VF p0, p1, n0, n1, uv, col, td; std::vector<int> idx, pm; RTCScene blas = nullptr; RTCGeometry geom = nullptr; int nv = 0, nt = 0, kind = 0; bool dyn = false, motion = false; float dens = 0; int upd = 0; };
struct TexD { std::vector<unsigned> d; Tex t; };
static RTCDevice dev = nullptr; static RTCScene tlas = nullptr; static int NT = 2;
static std::vector<MeshD *> meshes; static std::vector<Mesh> gm; static std::vector<TexD *> texs; static std::vector<Tex> gt;
static std::vector<Material> mats; static std::vector<Inst> insts; static std::vector<Light> lights;
static unsigned sob[128];
static VF fc, fa, fn, fo, fv; static float thr1 = 0.012f, thr2 = 0.03f; static std::atomic<long> nsamp{0}; static std::vector<VF> pyr;
static OIDNDevice odev = nullptr; static OIDNFilter ofil = nullptr; static int oW = 0, oH = 0, oQ = -1;

static void onErr(void *, RTCError c, const char *s) { fprintf(stderr, "EMBREE %d %s\n", c, s); }

API int kino_init(int threads) {
  NT = threads; char cfg[64]; snprintf(cfg, 64, "threads=%d", threads);
  dev = rtcNewDevice(cfg); rtcSetDeviceErrorFunction(dev, onErr, nullptr);
  // Sobol (0,2) points
  for (unsigned i = 0; i < 64; i++) {
    unsigned x = 0, y = 0; for (int b = 0; b < 32; b++) if (i >> b & 1) x |= 1u << (31 - b);
    unsigned v = 1u << 31; for (unsigned k = i; k; k >>= 1, v ^= v >> 1) if (k & 1) y ^= v;
    sob[2 * i] = x; sob[2 * i + 1] = y;
  }
  return kinoWidth();
}
static void density(MeshD *m) {
  if (m->uv.empty()) { m->dens = 0; return; }
  double a = 0, b = 0;
  for (int t = 0; t < m->nt; t++) {
    int *i = &m->idx[3 * t]; const float *p = m->p0.data(), *u = m->uv.data();
    float e1[3], e2[3]; for (int k = 0; k < 3; k++) { e1[k] = p[3 * i[1] + k] - p[3 * i[0] + k]; e2[k] = p[3 * i[2] + k] - p[3 * i[0] + k]; }
    float c[3] = {e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]};
    a += 0.5 * sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]);
    b += 0.5 * fabs((u[2 * i[1]] - u[2 * i[0]]) * (u[2 * i[2] + 1] - u[2 * i[0] + 1]) - (u[2 * i[2]] - u[2 * i[0]]) * (u[2 * i[1] + 1] - u[2 * i[0] + 1]));
  }
  m->dens = a > 0 ? (float)sqrt(b / a) : 0;
}
// baked meshes: texture detail level per material, otherwise a big coarse part blurs the small detailed ones (signs!)
static void densityPerMat(MeshD *m) {
  if (m->uv.empty() || m->pm.empty()) return; std::unordered_map<int, std::pair<double, double>> A; const float *p = m->p0.data(), *u = m->uv.data();
  for (int t = 0; t < m->nt; t++) {
    int *i = &m->idx[3 * t]; double e1[3], e2[3]; for (int k = 0; k < 3; k++) { e1[k] = p[3 * i[1] + k] - p[3 * i[0] + k]; e2[k] = p[3 * i[2] + k] - p[3 * i[0] + k]; }
    double c0 = e1[1] * e2[2] - e1[2] * e2[1], c1 = e1[2] * e2[0] - e1[0] * e2[2], c2 = e1[0] * e2[1] - e1[1] * e2[0];
    auto &q = A[m->pm[t]]; q.first += 0.5 * sqrt(c0 * c0 + c1 * c1 + c2 * c2);
    q.second += 0.5 * fabs((double)(u[2 * i[1]] - u[2 * i[0]]) * (u[2 * i[2] + 1] - u[2 * i[0] + 1]) - (double)(u[2 * i[2]] - u[2 * i[0]]) * (u[2 * i[1] + 1] - u[2 * i[0] + 1]));
  }
  m->td.resize(m->nt + 8); for (int t = 0; t < m->nt; t++) { auto &q = A[m->pm[t]]; m->td[t] = q.first > 0 ? (float)sqrt(q.second / q.first) : m->dens; }
}
static void sync(int id) {
  MeshD *m = meshes[id]; if ((int)gm.size() <= id) gm.resize(id + 1); Mesh &g = gm[id];
  g.pos0 = m->p0.data(); g.pos1 = m->motion ? m->p1.data() : nullptr; g.nrm0 = m->n0.empty() ? nullptr : m->n0.data(); g.nrm1 = m->n1.empty() ? nullptr : m->n1.data();
  g.uv = m->uv.empty() ? nullptr : m->uv.data(); g.col = m->col.empty() ? nullptr : m->col.data(); g.idx = m->idx.empty() ? nullptr : m->idx.data(); g.pmat = m->pm.empty() ? nullptr : m->pm.data();
  g.tdens = m->td.empty() ? nullptr : m->td.data(); g.uvDensity = m->dens; g.kind = m->kind;
}
static void put(VF &d, const float *s, int n) { d.resize(n + 4); if (s) memcpy(d.data(), s, n * 4); }
API int kino_mesh(const float *p0, const float *n0, const float *uv, const float *col, const int *idx, const int *pm, int nv, int nt, int dyn) {
  MeshD *m = new MeshD; m->nv = nv; m->nt = nt; m->dyn = dyn; m->motion = dyn;
  put(m->p0, p0, 3 * nv); if (n0) put(m->n0, n0, 3 * nv); if (uv) put(m->uv, uv, 2 * nv); if (col) put(m->col, col, 3 * nv);
  if (dyn) { put(m->p1, p0, 3 * nv); if (n0) put(m->n1, n0, 3 * nv); }
  m->idx.assign(idx, idx + 3 * nt); m->idx.resize(3 * nt + 4); if (pm) m->pm.assign(pm, pm + nt);
  density(m); densityPerMat(m);
  m->geom = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE); if (dyn) rtcSetGeometryTimeStepCount(m->geom, 2);
  rtcSetSharedGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, m->p0.data(), 0, 12, nv);
  if (dyn) rtcSetSharedGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 1, RTC_FORMAT_FLOAT3, m->p1.data(), 0, 12, nv);
  rtcSetSharedGeometryBuffer(m->geom, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, m->idx.data(), 0, 12, nt);
  rtcSetGeometryBuildQuality(m->geom, dyn ? RTC_BUILD_QUALITY_LOW : RTC_BUILD_QUALITY_HIGH); rtcSetGeometryMask(m->geom, 0xffffffff);
  rtcCommitGeometry(m->geom); m->blas = rtcNewScene(dev); rtcSetSceneBuildQuality(m->blas, dyn ? RTC_BUILD_QUALITY_LOW : RTC_BUILD_QUALITY_HIGH); if (dyn) rtcSetSceneFlags(m->blas, RTC_SCENE_FLAG_DYNAMIC);
  rtcAttachGeometryByID(m->blas, m->geom, 0); rtcCommitScene(m->blas);
  meshes.push_back(m); sync((int)meshes.size() - 1); return (int)meshes.size() - 1;
}
API void kino_mesh_update(int id, const float *p0, const float *p1, const float *n0, const float *n1) {
  MeshD *m = meshes[id]; memcpy(m->p0.data(), p0, 12 * m->nv); memcpy(m->p1.data(), p1, 12 * m->nv);
  if (n0 && !m->n0.empty()) { memcpy(m->n0.data(), n0, 12 * m->nv); memcpy(m->n1.data(), n1, 12 * m->nv); }
  rtcUpdateGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 0); rtcUpdateGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 1); rtcCommitGeometry(m->geom); rtcCommitScene(m->blas); if (m->upd++ % 30 == 0) { density(m); sync(id); }
}
// spheres: pr = xyz r per point
API int kino_points(const float *pr0, const float *col, int n) {
  MeshD *m = new MeshD; m->nv = n; m->kind = 1; m->dyn = m->motion = true; put(m->p0, pr0, 4 * n); put(m->p1, pr0, 4 * n); if (col) put(m->col, col, 3 * n);
  m->geom = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_SPHERE_POINT); rtcSetGeometryTimeStepCount(m->geom, 2);
  rtcSetSharedGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT4, m->p0.data(), 0, 16, n); rtcSetSharedGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 1, RTC_FORMAT_FLOAT4, m->p1.data(), 0, 16, n);
  rtcSetGeometryBuildQuality(m->geom, RTC_BUILD_QUALITY_MEDIUM); rtcSetGeometryMask(m->geom, 0xffffffff); rtcCommitGeometry(m->geom);
  m->blas = rtcNewScene(dev); rtcSetSceneBuildQuality(m->blas, RTC_BUILD_QUALITY_MEDIUM); rtcAttachGeometryByID(m->blas, m->geom, 0); rtcCommitScene(m->blas);
  meshes.push_back(m); sync((int)meshes.size() - 1); return (int)meshes.size() - 1;
}
API void kino_points_update(int id, const float *p0, const float *p1) {
  MeshD *m = meshes[id]; memcpy(m->p0.data(), p0, 16 * m->nv); memcpy(m->p1.data(), p1, 16 * m->nv);
  rtcUpdateGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 0); rtcUpdateGeometryBuffer(m->geom, RTC_BUFFER_TYPE_VERTEX, 1); rtcCommitGeometry(m->geom); rtcCommitScene(m->blas);
}
API void kino_mesh_color(int id, const float *col) { MeshD *m = meshes[id]; put(m->col, col, 3 * m->nv); sync(id); }

static void mips(TexD *T) {
  Tex &t = T->t; int w = t.w, h = t.h;
  for (int l = 1; l < t.levels; l++) {
    int pw = std::max(1, w >> (l - 1)), ph = std::max(1, h >> (l - 1)), nw = std::max(1, w >> l), nh = std::max(1, h >> l); unsigned *s = &T->d[t.off[l - 1]], *d = &T->d[t.off[l]];
    for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++) {
      unsigned q[4] = {s[std::min(2 * y, ph - 1) * pw + std::min(2 * x, pw - 1)], s[std::min(2 * y, ph - 1) * pw + std::min(2 * x + 1, pw - 1)], s[std::min(2 * y + 1, ph - 1) * pw + std::min(2 * x, pw - 1)], s[std::min(2 * y + 1, ph - 1) * pw + std::min(2 * x + 1, pw - 1)]};
      unsigned r = 0; for (int c = 0; c < 4; c++) { unsigned v = 2; for (int k = 0; k < 4; k++) v += (q[k] >> (8 * c)) & 255; r |= (v >> 2) << (8 * c); } d[y * nw + x] = r;
    }
  }
}
API int kino_tex(const unsigned *px, int w, int h, int clampMode) {
  TexD *T = new TexD; Tex &t = T->t; t.w = w; t.h = h; t.clampMode = clampMode; int off = 0, l = 0;
  for (; l < 14; l++) { int a = std::max(1, w >> l), b = std::max(1, h >> l); t.off[l] = off; off += a * b; if (a == 1 && b == 1) { l++; break; } }
  t.levels = std::min(l, 14); T->d.resize(off + 4); memcpy(T->d.data(), px, (size_t)w * h * 4); t.data = T->d.data(); mips(T); texs.push_back(T); gt.push_back(t); return (int)texs.size() - 1;
}
API void kino_tex_update(int id, const unsigned *px) { TexD *T = texs[id]; memcpy(T->d.data(), px, (size_t)T->t.w * T->t.h * 4); mips(T); }
API int kino_mats(const void *data, int n) { mats.resize(n); memcpy(mats.data(), data, sizeof(Material) * n); return (int)sizeof(Material); }
API int kino_lights(const void *data, int n) { lights.resize(std::max(n, 1)); if (n) memcpy(lights.data(), data, sizeof(Light) * n); return (int)sizeof(Light); }

static void nmat(const float *m, float *n) { // m: column-major 3x4 -> inverse transpose (row-major 3x3)
  float a = m[0], d = m[1], g = m[2], b = m[3], e = m[4], h = m[5], c = m[6], f = m[7], i = m[8];
  float A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C; float k = fabs(det) > 1e-20f ? 1.0f / det : 0;
  n[0] = A * k; n[1] = B * k; n[2] = C * k; n[3] = -(b * i - c * h) * k; n[4] = (a * i - c * g) * k; n[5] = -(a * h - b * g) * k; n[6] = (b * f - c * e) * k; n[7] = -(a * f - c * d) * k; n[8] = (a * e - b * d) * k;
}
API int kino_insts(const int *mmm, const float *m0, const float *m1, int n) {
  if (tlas) rtcReleaseScene(tlas);
  tlas = rtcNewScene(dev); rtcSetSceneBuildQuality(tlas, RTC_BUILD_QUALITY_MEDIUM); insts.resize(n + 1);
  for (int i = 0; i < n; i++) {
    Inst &I = insts[i]; I.mesh = mmm[4 * i]; I.mat = mmm[4 * i + 1]; I.mask = mmm[4 * i + 2]; I.flags = mmm[4 * i + 3]; const float *a = m0 + 12 * i, *b = m1 + 12 * i;
    nmat(a, I.n0); nmat(b, I.n1); I.scale = cbrtf(fabsf(a[0] * (a[4] * a[8] - a[5] * a[7]) - a[3] * (a[1] * a[8] - a[2] * a[7]) + a[6] * (a[1] * a[5] - a[2] * a[4])));
    if (I.scale < 1e-6f) continue;
    RTCGeometry g = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_INSTANCE); rtcSetGeometryInstancedScene(g, meshes[I.mesh]->blas);
    bool mv = memcmp(a, b, 48) != 0; rtcSetGeometryTimeStepCount(g, mv ? 2 : 1); rtcSetGeometryTransform(g, 0, RTC_FORMAT_FLOAT3X4_COLUMN_MAJOR, a); if (mv) rtcSetGeometryTransform(g, 1, RTC_FORMAT_FLOAT3X4_COLUMN_MAJOR, b);
    rtcSetGeometryMask(g, I.mask); rtcCommitGeometry(g); rtcAttachGeometryByID(tlas, g, i); rtcReleaseGeometry(g);
  }
  rtcCommitScene(tlas); return (int)sizeof(Inst);
}
template <class F> static void par(F f) { std::vector<std::thread> th; for (int i = 1; i < NT; i++) th.emplace_back(f, i); f(0); for (auto &t : th) t.join(); }

static double tm_[6];
// hdr params: raw struct bytes up to the pointers; grade: raw Grade; quality: 0 none 1 fast 2 balanced 3 high
API int kino_render(const void *pp, int ppBytes, const void *gg, int quality, unsigned char *out, const unsigned char *overlay) {
  Params P; memset(&P, 0, sizeof(P)); memcpy(&P, pp, ppBytes); int W = P.W, H = P.H; size_t N = (size_t)W * H * 3; double t0 = now();
  fc.assign(N, 0); fa.assign(N, 0); fn.assign(N, 0); fv.assign((size_t)W * H * 2, 0); fo.resize(N); nsamp = 0;
  P.meshes = gm.data(); P.insts = insts.data(); P.mats = mats.data(); P.texs = gt.data(); P.lights = lights.data(); P.sobol = sob; P.scene = (decltype(P.scene))tlas; P.fcol = fc.data(); P.falb = fa.data(); P.fnrm = fn.data(); P.fvar = fv.data();
  const int TS = 48; int tx = (W + TS - 1) / TS, ty = (H + TS - 1) / TS; std::atomic<int> k{0};
  par([&](int) { for (;;) { int i = k++; if (i >= tx * ty) break; int x = i % tx * TS, y = i / tx * TS; int X1 = std::min(W, x + TS), Y1 = std::min(H, y + TS);
    // adaptive: spp/2 everywhere, spp where noisy, 2*spp where very noisy
    int a = std::max(2, P.spp / 2), b = P.spp, cc = std::min(64, P.spp * 2); kinoTile(&P, x, y, X1, Y1, 0, a);
    for (int by = y; by < Y1; by += 16) for (int bx = x; bx < X1; bx += 16) { int ex = std::min(X1, bx + 16), ey = std::min(Y1, by + 16); int n = a; if (kinoErr(&P, bx, by, ex, ey, n) > thr1) { kinoTile(&P, bx, by, ex, ey, a, b); n = b; if (kinoErr(&P, bx, by, ex, ey, n) > thr2) { kinoTile(&P, bx, by, ex, ey, b, cc); n = cc; } } kinoNorm(&P, bx, by, ex, ey, n); nsamp += (long)n * (ex - bx) * (ey - by); } } });
  double t1 = now();
  float *src = fc.data();
  if (quality > 0) {
    if (!odev) { odev = oidnNewDevice(OIDN_DEVICE_TYPE_CPU); oidnSetDeviceInt(odev, "numThreads", NT); oidnCommitDevice(odev); }
    if (oW != W || oH != H || oQ != quality) {
      if (ofil) oidnReleaseFilter(ofil); ofil = oidnNewFilter(odev, "RT"); oidnSetFilterBool(ofil, "hdr", true); oidnSetFilterInt(ofil, "quality", quality == 1 ? OIDN_QUALITY_FAST : quality == 2 ? OIDN_QUALITY_BALANCED : OIDN_QUALITY_HIGH); oW = 0;
    }
    if (oW == 0) {
      oidnSetSharedFilterImage(ofil, "color", fc.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0); oidnSetSharedFilterImage(ofil, "albedo", fa.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0); oidnSetSharedFilterImage(ofil, "normal", fn.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
      oidnSetSharedFilterImage(ofil, "output", fo.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0); oidnCommitFilter(ofil); oW = W; oH = H; oQ = quality;
    }
    oidnExecuteFilter(ofil); const char *e; if (oidnGetDeviceError(odev, &e) != OIDN_ERROR_NONE) fprintf(stderr, "OIDN %s\n", e); src = fo.data();
  }
  double t2 = now();
  // bloom pyramid
  const int LV = 6; pyr.resize(LV); int ws[LV + 1], hs[LV + 1]; ws[0] = W; hs[0] = H; const float *cur = src;
  for (int l = 0; l < LV; l++) { ws[l + 1] = std::max(1, (ws[l] + 1) / 2); hs[l + 1] = std::max(1, (hs[l] + 1) / 2); pyr[l].resize((size_t)ws[l + 1] * hs[l + 1] * 3 + 8); kinoDown(cur, ws[l], hs[l], pyr[l].data(), ws[l + 1], hs[l + 1]); cur = pyr[l].data(); }
  for (int l = LV - 1; l > 0; l--) kinoUpAdd(pyr[l].data(), ws[l + 1], hs[l + 1], pyr[l - 1].data(), ws[l], hs[l], 1.0f);
  { size_t n = (size_t)ws[1] * hs[1] * 3; float *p = pyr[0].data(); for (size_t i = 0; i < n; i++) p[i] *= 1.0f / LV; }
  Grade G; memcpy(&G, gg, sizeof(G)); std::atomic<int> r{0};
  par([&](int) { for (;;) { int y = r.fetch_add(32); if (y >= H) break; kinoGrade(src, pyr[0].data(), W, H, ws[1], hs[1], &G, P.frame, out, y, std::min(H, y + 32)); } });
  if (overlay) kinoOverlay(out, overlay, W * H);
  double t3 = now(); tm_[0] = t1 - t0; tm_[1] = t2 - t1; tm_[2] = t3 - t2; tm_[3] = (double)nsamp / ((double)W * H); return (int)sizeof(Grade);
}
API void kino_times(double *o) { memcpy(o, tm_, 32); }
API void kino_adapt(float a, float b) { thr1 = a; thr2 = b; }
API int kino_info() { return (int)rtcGetDeviceProperty(dev, RTC_DEVICE_PROPERTY_NATIVE_RAY16_SUPPORTED); }
API void kino_hdr(float *o, int which) { VF &s = which == 0 ? fc : which == 1 ? fa : which == 2 ? fn : fo; memcpy(o, s.data(), s.size() * 4); }
