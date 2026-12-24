// KINO renderer core (ISPC + Embree 4): path-traced light, true motion blur, depth of field.
#include "embree4/rtcore.isph"

struct vec3 { float x, y, z; };
static inline vec3 V3(float x, float y, float z) { vec3 r; r.x = x; r.y = y; r.z = z; return r; }
static inline vec3 V3(float x) { vec3 r; r.x = x; r.y = x; r.z = x; return r; }
static inline uniform vec3 V3u(uniform float x, uniform float y, uniform float z) { uniform vec3 r; r.x = x; r.y = y; r.z = z; return r; }
static inline vec3 operator+(vec3 a, vec3 b) { return V3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline vec3 operator-(vec3 a, vec3 b) { return V3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline vec3 operator*(vec3 a, vec3 b) { return V3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline vec3 operator*(vec3 a, float b) { return V3(a.x * b, a.y * b, a.z * b); }
static inline vec3 operator*(float b, vec3 a) { return V3(a.x * b, a.y * b, a.z * b); }
static inline float dot(vec3 a, vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline vec3 cross(vec3 a, vec3 b) { return V3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline vec3 normalize(vec3 a) { return a * rcp(sqrt(max(dot(a, a), 1e-20f))); }
static inline vec3 mix(vec3 a, vec3 b, float t) { return a + (b - a) * t; }
static inline float lum(vec3 a) { return 0.2126f * a.x + 0.7152f * a.y + 0.0722f * a.z; }
static inline float spow(float a, float b) { return a <= 1e-6f ? 0.0f : pow(a, b); }
static inline float sat(float x) { return clamp(x, 0.0f, 1.0f); }
static inline float step_(float a) { return a > 0.5f ? 1.0f : 0.0f; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }

struct Mesh {
  const uniform float *uniform pos0;
  const uniform float *uniform pos1;
  const uniform float *uniform nrm0;
  const uniform float *uniform nrm1;
  const uniform float *uniform uv;
  const uniform float *uniform col;
  const uniform int *uniform idx;
  const uniform int *uniform pmat;
  const uniform float *uniform tdens;
  float uvDensity;
  int kind;
};
struct Inst {
  int mesh, mat, mask, flags;
  float scale, pad0, pad1, pad2;
  float n0[9]; float n1[9];
};
struct Tex {
  const uniform unsigned int *uniform data;
  int w, h, levels, clampMode;
  int off[14];
};
struct Material {
  float base[3]; float rough;
  float emit[3]; float metal;
  float sheenCol[3]; float sheen;
  float sssCol[3]; float sss;
  float spec, coat, coatRough, bump;
  float uscale, vscale, alpha, ior;
  int type, tex, bumpTex, flags;
  float texMix, uoff, voff, glossTex;
  float bu, bv, sat, padm;
};
// material types
#define MT_OPAQUE 0
#define MT_CARD 1
#define MT_GLASS 2
#define MT_REFR 3
#define MT_UNLIT 4
// material flags
#define MF_ADD 1
#define MF_NOGI 2
#define MF_VCOL 4
#define MF_TWOSIDED 8
#define MF_GLITTER 16
#define MF_TEXALPHA_DECAL 32
#define MF_FLAKE 64

struct Light { float pos[3]; float radius; float col[3]; float range; float dir[3]; float cosIn; float cosOut; float pad[3]; };

struct Params {
  int W, H, spp, frame;
  float cam0[12]; float cam1[12];  // pos, right*tan, up*tan, forward (at shutter open / close)
  float lens, focus, focus1, filterW;
  float sunDir[3]; float sunCos;   // direction TO sun
  float sunCol[3]; float sunOn;
  float zen[3]; float hpow;
  float hor[3]; float skyGI;
  float gnd[3]; float skyCam;
  float glow[3]; float glowPow;
  float ambUp[3]; float ambK;
  float ambDn[3]; float clampInd;
  float fogCol[3]; float fogDen;
  float fogH, fogH0, fogMax, fogStart;
  int nLights; int skyTex; float skyTexK; int seedMode;
  float skyRot; int giEvery; float aoK, sssDist;
  const uniform Mesh *uniform meshes;
  const uniform Inst *uniform insts;
  const uniform Material *uniform mats;
  const uniform Tex *uniform texs;
  const uniform Light *uniform lights;
  const uniform unsigned int *uniform sobol; // 2*64
  RTCScene scene;
  uniform float *uniform fcol;  // W*H*3
  uniform float *uniform falb;
  uniform float *uniform fnrm;
  uniform float *uniform fvar;
};

#define FEAT (RTCFeatureFlags)(RTC_FEATURE_FLAG_TRIANGLE | RTC_FEATURE_FLAG_INSTANCE | RTC_FEATURE_FLAG_SPHERE_POINT | RTC_FEATURE_FLAG_MOTION_BLUR)
#define MASK_CAM 1
#define MASK_SHADOW 2
#define MASK_IND 4

// ---------- sampling ----------
static inline unsigned int hashu(unsigned int x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static inline unsigned int rev(unsigned int x) {
  x = ((x >> 1) & 0x55555555) | ((x & 0x55555555) << 1);
  x = ((x >> 2) & 0x33333333) | ((x & 0x33333333) << 2);
  x = ((x >> 4) & 0x0F0F0F0F) | ((x & 0x0F0F0F0F) << 4);
  x = ((x >> 8) & 0x00FF00FF) | ((x & 0x00FF00FF) << 8);
  return (x >> 16) | (x << 16);
}
static inline unsigned int owen(unsigned int x, unsigned int seed) {
  x = rev(x); x += seed; x ^= x * 0x6c50b47cU; x ^= x * 0xb82f1e52U; x ^= x * 0xc7afe638U; x ^= x * 0x8d22f6e6U; return rev(x);
}
struct Rng { unsigned int seed; int s; int mask; int dim; };
static inline void rnd2(Rng &r, const uniform unsigned int *uniform sob, float &a, float &b) {
  unsigned int h = hashu(r.seed + (unsigned int)r.dim * 0x9E3779B9U); r.dim++;
  int i = (r.s ^ (int)(h >> 7)) & r.mask;
  unsigned int x = owen(sob[2 * i], h), y = owen(sob[2 * i + 1], hashu(h ^ 0x51633e2dU));
  a = (x >> 8) * (1.0f / 16777216.0f); b = (y >> 8) * (1.0f / 16777216.0f);
}
static inline void onb(vec3 n, vec3 &t, vec3 &b) {
  float s = n.z >= 0 ? 1.0f : -1.0f; float a = -1.0f / (s + n.z); float c = n.x * n.y * a;
  t = V3(1 + s * n.x * n.x * a, s * c, -s * n.x); b = V3(c, s + n.y * n.y * a, -n.y);
}
static inline vec3 cosHemi(vec3 n, float u, float v) {
  float r = sqrt(u), ph = 6.2831853f * v; vec3 t, b; onb(n, t, b);
  return normalize(t * (r * cos(ph)) + b * (r * sin(ph)) + n * sqrt(max(0.0f, 1 - u)));
}

// ---------- textures ----------
static inline float dec(float c) { return c * (c * (c * 0.305306011f + 0.682171111f) + 0.012522878f); }
struct Tx { float r, g, b, a; };
static Tx texFetch(const uniform Tex *uniform texs, int ti, float u, float v, float lod, float rn, bool srgb) {
  const uniform Tex *varying T = &texs[ti];
  int l = clamp((int)floor(lod + rn), 0, T->levels - 1);
  int w = max(1, T->w >> l), h = max(1, T->h >> l);
  bool cl = T->clampMode != 0;
  if (cl) { u = sat(u); v = sat(v); }
  float x = u * w - 0.5f, y = v * h - 0.5f;
  float fx0 = floor(x), fy0 = floor(y);
  int x0 = (int)fx0, y0 = (int)fy0; float fx = x - fx0, fy = y - fy0;
  int x1 = x0 + 1, y1 = y0 + 1;
  if (cl) { x0 = clamp(x0, 0, w - 1); x1 = clamp(x1, 0, w - 1); y0 = clamp(y0, 0, h - 1); y1 = clamp(y1, 0, h - 1); }
  else { x0 &= w - 1; x1 &= w - 1; y0 &= h - 1; y1 &= h - 1; }
  const uniform unsigned int *varying d = T->data + T->off[l];
  unsigned int a = d[y0 * w + x0], b = d[y0 * w + x1], c = d[y1 * w + x0], e = d[y1 * w + x1];
  float w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  const uniform float k = 1.0f / 255.0f; Tx o;
  o.r = ((float)(a & 255) * w00 + (float)(b & 255) * w10 + (float)(c & 255) * w01 + (float)(e & 255) * w11) * k;
  o.g = ((float)((a >> 8) & 255) * w00 + (float)((b >> 8) & 255) * w10 + (float)((c >> 8) & 255) * w01 + (float)((e >> 8) & 255) * w11) * k;
  o.b = ((float)((a >> 16) & 255) * w00 + (float)((b >> 16) & 255) * w10 + (float)((c >> 16) & 255) * w01 + (float)((e >> 16) & 255) * w11) * k;
  o.a = ((float)(a >> 24) * w00 + (float)(b >> 24) * w10 + (float)(c >> 24) * w01 + (float)(e >> 24) * w11) * k;
  if (srgb) { o.r = dec(o.r); o.g = dec(o.g); o.b = dec(o.b); }
  return o;
}

// ---------- sky ----------
static vec3 sky(const uniform Params *uniform P, vec3 d, bool cam) {
  vec3 z = V3(P->zen[0], P->zen[1], P->zen[2]), h = V3(P->hor[0], P->hor[1], P->hor[2]), g = V3(P->gnd[0], P->gnd[1], P->gnd[2]);
  vec3 c;
  if (d.y >= 0) c = mix(h, z, spow(sat(d.y), P->hpow)); else c = mix(h, g, sat(-d.y * 5.0f));
  float s = max(0.0f, d.x * P->sunDir[0] + d.y * P->sunDir[1] + d.z * P->sunDir[2]);
  c = c + V3(P->glow[0], P->glow[1], P->glow[2]) * spow(s, P->glowPow);
  if (P->skyTex >= 0) {
    float u = atan2(d.x, d.z) * (0.5f / 3.14159265f) + 0.5f + P->skyRot, v = acos(clamp(d.y, -1.0f, 1.0f)) * (1.0f / 3.14159265f);
    u = u - floor(u);
    Tx t = texFetch(P->texs, P->skyTex, u, v, cam ? 0.0f : 3.0f, 0.0f, true);
    c = c * (1.0f - t.a) + V3(t.r, t.g, t.b) * (t.a * P->skyTexK);
  }
  return c * (cam ? P->skyCam : P->skyGI);
}

struct Surf {
  vec3 P, N, Ng, base, emit; float rough, metal, spec, coat, coatRough, sheen, sss, alpha, ior;
  vec3 sheenCol, sssCol; int type, flags;
};

static void fillSurf(const uniform Params *uniform Q, const RTCRayHit &h, float coneW, float rn, uniform bool lite, Surf &s) {
  int ii = h.hit.instID[0]; int prim = h.hit.primID;
  const uniform Inst *varying I = &Q->insts[ii];
  const uniform Mesh *varying M = &Q->meshes[I->mesh];
  float t = h.ray.time, u = h.hit.u, v = h.hit.v;
  vec3 rd = V3(h.ray.dir_x, h.ray.dir_y, h.ray.dir_z);
  s.P = V3(h.ray.org_x, h.ray.org_y, h.ray.org_z) + rd * h.ray.tfar;
  vec3 no = V3(h.hit.Ng_x, h.hit.Ng_y, h.hit.Ng_z); vec3 ns = no;
  float tu = 0, tv = 0; vec3 vc = V3(1.0f); int mi = I->mat; bool bumpOk = false; int i0 = 0, i1 = 0, i2 = 0;
  float w = 1 - u - v;
  if (M->kind == 0) {
    const uniform int *varying ix = M->idx + 3 * prim; i0 = ix[0]; i1 = ix[1]; i2 = ix[2];
    if (M->nrm0 != NULL) {
      const uniform float *varying n = M->nrm0;
      ns = V3(n[3 * i0] * w + n[3 * i1] * u + n[3 * i2] * v, n[3 * i0 + 1] * w + n[3 * i1 + 1] * u + n[3 * i2 + 1] * v, n[3 * i0 + 2] * w + n[3 * i1 + 2] * u + n[3 * i2 + 2] * v);
      if (M->nrm1 != NULL) {
        const uniform float *varying m = M->nrm1;
        vec3 n2 = V3(m[3 * i0] * w + m[3 * i1] * u + m[3 * i2] * v, m[3 * i0 + 1] * w + m[3 * i1 + 1] * u + m[3 * i2 + 1] * v, m[3 * i0 + 2] * w + m[3 * i1 + 2] * u + m[3 * i2 + 2] * v);
        ns = mix(ns, n2, t);
      }
    }
    if (M->uv != NULL) {
      const uniform float *varying a = M->uv;
      tu = a[2 * i0] * w + a[2 * i1] * u + a[2 * i2] * v; tv = a[2 * i0 + 1] * w + a[2 * i1 + 1] * u + a[2 * i2 + 1] * v; bumpOk = true;
    }
    if (M->col != NULL) {
      const uniform float *varying c = M->col;
      vc = V3(c[3 * i0] * w + c[3 * i1] * u + c[3 * i2] * v, c[3 * i0 + 1] * w + c[3 * i1 + 1] * u + c[3 * i2 + 1] * v, c[3 * i0 + 2] * w + c[3 * i1 + 2] * u + c[3 * i2 + 2] * v);
    }
    if (mi < 0 && M->pmat != NULL) mi = M->pmat[prim];
  } else {
    if (M->col != NULL) { const uniform float *varying c = M->col; vc = V3(c[3 * prim], c[3 * prim + 1], c[3 * prim + 2]); }
  }
  mi = max(mi, 0);
  float nm[9];
  for (uniform int k = 0; k < 9; k++) nm[k] = I->n0[k] + (I->n1[k] - I->n0[k]) * t;
  vec3 N = normalize(V3(nm[0] * ns.x + nm[1] * ns.y + nm[2] * ns.z, nm[3] * ns.x + nm[4] * ns.y + nm[5] * ns.z, nm[6] * ns.x + nm[7] * ns.y + nm[8] * ns.z));
  vec3 Ng = normalize(V3(nm[0] * no.x + nm[1] * no.y + nm[2] * no.z, nm[3] * no.x + nm[4] * no.y + nm[5] * no.z, nm[6] * no.x + nm[7] * no.y + nm[8] * no.z));
  const uniform Material *varying m = &Q->mats[mi];
  s.type = m->type; s.flags = m->flags; s.ior = m->ior;
  bool back = dot(Ng, rd) > 0;
  if (s.type != MT_REFR) { if (back) Ng = V3(0.0f) - Ng; if (dot(N, Ng) < 0) N = V3(0.0f) - N; }
  s.base = V3(m->base[0], m->base[1], m->base[2]);
  if (m->flags & MF_VCOL) s.base = s.base * vc;
  s.emit = V3(m->emit[0], m->emit[1], m->emit[2]);
  s.rough = m->rough; s.metal = m->metal; s.alpha = m->alpha; s.sss = m->sss; s.sssCol = V3(m->sssCol[0], m->sssCol[1], m->sssCol[2]);
  s.sheen = m->sheen; s.sheenCol = V3(m->sheenCol[0], m->sheenCol[1], m->sheenCol[2]); s.spec = m->spec; s.coat = m->coat; s.coatRough = m->coatRough;
  float fu = tu * m->uscale + m->uoff, fv = tv * m->vscale + m->voff;
  float ud = M->uvDensity; if (M->tdens != NULL) ud = M->tdens[h.hit.primID];
  float dens = ud * abs(m->uscale) / max(I->scale, 1e-6f);
  float foot = coneW * h.ray.tfar / max(0.15f, abs(dot(N, rd)));
  if (m->tex >= 0) {
    int tw = Q->texs[m->tex].w; float lod = log(max(1e-6f, foot * dens * tw)) * 1.442695f;
    Tx c = texFetch(Q->texs, m->tex, fu, fv, lite ? lod + 1.0f : lod, rn, true);
    vec3 tc = V3(c.r, c.g, c.b);
    if (m->flags & MF_TEXALPHA_DECAL) { s.base = mix(s.base, tc, c.a); s.coat = s.coat + m->glossTex * step_(c.a); }
    else if (s.type == MT_CARD) { s.base = s.base * tc; s.alpha *= c.a; }
    else s.base = mix(s.base, s.base * tc, m->texMix);
    if (s.type == MT_UNLIT) s.emit = s.emit * tc;
    else if (dot(s.emit, s.emit) > 0) s.emit = s.emit * tc;
  }
  if (!lite && bumpOk && m->bumpTex >= 0) {
    int bw = Q->texs[m->bumpTex].w; float dens2 = ud * abs(m->bu) / max(I->scale, 1e-6f); float lod = max(0.0f, log(max(1e-6f, foot * dens2 * bw)) * 1.442695f);
    float du = pow(2.0f, max(0.0f, floor(lod))) / bw;
    float gu = tu * m->bu; float gv = tv * m->bv;
    Tx b0 = texFetch(Q->texs, m->bumpTex, gu, gv, lod, 0.5f, false); Tx b1 = texFetch(Q->texs, m->bumpTex, gu + du, gv, lod, 0.5f, false); Tx b2 = texFetch(Q->texs, m->bumpTex, gu, gv + du, lod, 0.5f, false); float h0 = b0.r; float hu = b1.r; float hv = b2.r;
    const uniform float *varying p = M->pos0; const uniform float *varying a = M->uv;
    vec3 e1 = V3(p[3 * i1] - p[3 * i0], p[3 * i1 + 1] - p[3 * i0 + 1], p[3 * i1 + 2] - p[3 * i0 + 2]), e2 = V3(p[3 * i2] - p[3 * i0], p[3 * i2 + 1] - p[3 * i0 + 1], p[3 * i2 + 2] - p[3 * i0 + 2]);
    float du1 = a[2 * i1] - a[2 * i0], dv1 = a[2 * i1 + 1] - a[2 * i0 + 1], du2 = a[2 * i2] - a[2 * i0], dv2 = a[2 * i2 + 1] - a[2 * i0 + 1];
    float det = du1 * dv2 - du2 * dv1;
    if (abs(det) > 1e-12f) {
      float id = 1.0f / det; vec3 T = (e1 * dv2 - e2 * dv1) * id, B = (e2 * du1 - e1 * du2) * id;
      // to world with the normal matrix (good enough for rotations + uniform scale)
      T = V3(nm[0] * T.x + nm[1] * T.y + nm[2] * T.z, nm[3] * T.x + nm[4] * T.y + nm[5] * T.z, nm[6] * T.x + nm[7] * T.y + nm[8] * T.z);
      B = V3(nm[0] * B.x + nm[1] * B.y + nm[2] * B.z, nm[3] * B.x + nm[4] * B.y + nm[5] * B.z, nm[6] * B.x + nm[7] * B.y + nm[8] * B.z);
      vec3 Tn = normalize(T), Bn = normalize(B); float lt = sqrt(dot(T, T)) , lb = sqrt(dot(B, B));
      float fade = 1.0f / (1.0f + 0.35f * lod * lod);
      float gx = (hu - h0) / du * m->bu * m->bump / max(lt * I->scale, 1e-6f), gy = (hv - h0) / du * m->bv * m->bump / max(lb * I->scale, 1e-6f);
      vec3 N2 = normalize(N - Tn * (clamp(gx, -1.5f, 1.5f) * fade) - Bn * (clamp(gy, -1.5f, 1.5f) * fade));
      if (dot(N2, Ng) > 0.05f) N = N2;
    }
  }
  s.N = N; s.Ng = Ng;
}

// ---------- shading ----------
static inline float fres(float c, float f0) { float x = sat(1 - c), x2 = x * x; return f0 + (1 - f0) * x2 * x2 * x; }
static inline float ggx(float nh, float a2) { float d = nh * nh * (a2 - 1) + 1; return a2 / (3.14159265f * d * d); }
static inline float gsf(float nv, float nl, float a2) { return 0.5f / max(1e-5f, nl * sqrt(a2 + nv * nv * (1 - a2)) + nv * sqrt(a2 + nl * nl * (1 - a2))); }

static inline vec3 diffTerm(const Surf &s, float ndl) {
  float d = max(ndl, 0.0f);
  if (s.sss <= 0) return V3(d);
  vec3 wr = V3(sat((ndl + 0.55f * s.sssCol.x) / (1 + 0.55f * s.sssCol.x)), sat((ndl + 0.55f * s.sssCol.y) / (1 + 0.55f * s.sssCol.y)), sat((ndl + 0.55f * s.sssCol.z) / (1 + 0.55f * s.sssCol.z)));
  wr = wr * wr; wr = V3(sqrt(wr.x) * 0.5f + wr.x * 0.5f, sqrt(wr.y) * 0.5f + wr.y * 0.5f, sqrt(wr.z) * 0.5f + wr.z * 0.5f);
  return mix(V3(d), wr, s.sss);
}
// returns f * NdotL for a light from direction L (unit irradiance convention: diffuse = albedo * ndl)
static vec3 brdf(const Surf &s, vec3 V, vec3 L) {
  float ndl = dot(s.N, L), ndv = max(0.02f, dot(s.N, V));
  vec3 kd = s.base * (1 - s.metal);
  vec3 r = kd * diffTerm(s, ndl);
  if (ndl > 0) {
    vec3 H = normalize(V + L); float nh = sat(dot(s.N, H)), vh = sat(dot(V, H));
    float a = max(0.03f, s.rough * s.rough), a2 = a * a;
    float f0d = 0.04f * 2 * s.spec; vec3 F0 = mix(V3(f0d), s.base, s.metal);
    float x = sat(1 - vh), x5 = x * x; x5 = x5 * x5 * x; vec3 F = F0 + (V3(1.0f) - F0) * x5;
    float D = min(ggx(nh, a2), 60.0f), G = gsf(ndv, ndl, a2);
    r = r + F * (D * G * ndl);
    if (s.coat > 0) {
      float b = max(0.02f, s.coatRough * s.coatRough), b2 = b * b; float Fc = fres(vh, 0.04f) * s.coat;
      r = r * (1 - Fc) + V3(min(ggx(nh, b2), 120.0f) * gsf(ndv, ndl, b2) * Fc * ndl);
    }
  }
  if (s.sheen > 0) { float k = 1 - ndv; k = k * k * k; r = r + s.sheenCol * (s.sheen * k * sat(ndl * 0.6f + 0.4f)); }
  return r;
}

static inline float shadow(const uniform Params *uniform Q, vec3 o, vec3 d, float tfar, float time) {
  RTCRay r; r.org_x = o.x; r.org_y = o.y; r.org_z = o.z; r.tnear = 0.0005f; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.time = time; r.tfar = tfar; r.mask = MASK_SHADOW; r.id = 0; r.flags = 0;
  uniform RTCOccludedArguments ar; rtcInitOccludedArguments(&ar); ar.feature_mask = FEAT; rtcOccludedV(Q->scene, &r, &ar);
  return r.tfar >= 0 ? 1.0f : 0.0f;
}
static inline vec3 sunSample(const uniform Params *uniform Q, float a, float b) {
  vec3 n = V3(Q->sunDir[0], Q->sunDir[1], Q->sunDir[2]), t, u; onb(n, t, u);
  float c = 1 - a * (1 - Q->sunCos), si = sqrt(max(0.0f, 1 - c * c)), ph = 6.2831853f * b;
  return normalize(n * c + t * (si * cos(ph)) + u * (si * sin(ph)));
}
static vec3 localLights(const uniform Params *uniform Q, const Surf &s, vec3 V, vec3 O, float time, Rng &rg, uniform bool lite) {
  if (Q->nLights == 0) return V3(0.0f);
  float a, b, c, d; rnd2(rg, Q->sobol, a, b); rnd2(rg, Q->sobol, c, d);
  float wsum = 0; int pick = -1; vec3 pc = V3(0.0f); float pw = 0; float u = a;
  for (uniform int l = 0; l < Q->nLights; l++) {
    const uniform Light *uniform L = &Q->lights[l];
    vec3 to = V3(L->pos[0], L->pos[1], L->pos[2]) - s.P; float d2 = dot(to, to); float dist = sqrt(d2);
    vec3 dir = to * (1.0f / max(dist, 1e-4f)); float ndl = dot(s.N, dir) + L->radius / max(dist, 1e-3f) * 0.5f;
    if (s.sss > 0) ndl += 0.3f * s.sss;
    float fall = 1.0f / (d2 + L->radius * L->radius + 0.01f); float rr = sat(1 - (d2 * d2) / (L->range * L->range * L->range * L->range)); fall *= rr * rr;
    if (L->cosOut > -1.0f) { float ca = -(dir.x * L->dir[0] + dir.y * L->dir[1] + dir.z * L->dir[2]); float k = sat((ca - L->cosOut) / max(1e-4f, L->cosIn - L->cosOut)); fall *= k * k * (3 - 2 * k); }
    float w = max(0.0f, ndl) * fall * (L->col[0] + L->col[1] + L->col[2]);
    if (w > 0) {
      wsum += w; float p = w / wsum;
      if (u < p) { pick = l; pw = w; u = u / p; pc = V3(L->col[0], L->col[1], L->col[2]) * fall; } else u = (u - p) / max(1e-6f, 1 - p);
    }
  }
  if (pick < 0) return V3(0.0f);
  const uniform Light *varying L = &Q->lights[pick];
  float z = 1 - 2 * c, rr = sqrt(max(0.0f, 1 - z * z)), ph = 6.2831853f * d;
  vec3 lp = V3(L->pos[0], L->pos[1], L->pos[2]) + V3(rr * cos(ph), z, rr * sin(ph)) * L->radius;
  vec3 to = lp - O; float dist = sqrt(dot(to, to)); vec3 dir = to * (1.0f / max(dist, 1e-4f));
  vec3 f = lite ? s.base * max(0.0f, dot(s.N, dir)) : brdf(s, V, dir);
  if (lum(f) <= 0) return V3(0.0f);
  float vis = shadow(Q, O, dir, max(0.001f, dist - L->radius * 1.05f), time);
  return f * pc * (vis * wsum / pw);
}

static inline void initRay(RTCRayHit &h, vec3 o, vec3 d, float tn, float time, unsigned int mask) {
  h.ray.org_x = o.x; h.ray.org_y = o.y; h.ray.org_z = o.z; h.ray.tnear = tn; h.ray.dir_x = d.x; h.ray.dir_y = d.y; h.ray.dir_z = d.z;
  h.ray.time = time; h.ray.tfar = 1e30f; h.ray.mask = mask; h.ray.id = 0; h.ray.flags = 0;
  h.hit.geomID = RTC_INVALID_GEOMETRY_ID; h.hit.instID[0] = RTC_INVALID_GEOMETRY_ID;
}
// radiance arriving from a secondary ray (GI or reflection)
static vec3 secondary(const uniform Params *uniform Q, vec3 o, vec3 d, float time, Rng &rg, uniform bool refl) {
  RTCRayHit h; initRay(h, o, d, 0.001f, time, MASK_IND);
  uniform RTCIntersectArguments ar; rtcInitIntersectArguments(&ar); ar.feature_mask = FEAT; rtcIntersectV(Q->scene, &h, &ar);
  if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) return sky(Q, d, refl);
  Surf s; fillSurf(Q, h, refl ? 0.004f : 0.05f, 0.5f, true, s);
  vec3 L = V3(0.0f);
  if (!(s.flags & MF_NOGI) || refl) L = s.emit;
  if (s.type == MT_UNLIT) return s.emit;
  vec3 O = s.P + s.Ng * 0.002f;
  if (Q->sunOn > 0) {
    float a, b; rnd2(rg, Q->sobol, a, b); vec3 sd = sunSample(Q, a, b); float ndl = dot(s.N, sd);
    if (ndl > 0) L = L + s.base * V3(Q->sunCol[0], Q->sunCol[1], Q->sunCol[2]) * (ndl * shadow(Q, O, sd, 1e30f, time));
  }
  L = L + localLights(Q, s, V3(0.0f) - d, O, time, rg, true);
  float up = 0.5f + 0.5f * s.N.y;
  L = L + s.base * mix(V3(Q->ambDn[0], Q->ambDn[1], Q->ambDn[2]), V3(Q->ambUp[0], Q->ambUp[1], Q->ambUp[2]), up) * Q->ambK;
  if (Q->fogDen > 0) { float f = 1 - exp(-Q->fogDen * max(0.0f, h.ray.tfar - Q->fogStart)); L = mix(L, V3(Q->fogCol[0], Q->fogCol[1], Q->fogCol[2]), min(f, Q->fogMax)); }
  return L;
}
static inline vec3 clampL(vec3 c, float m) { float l = max(c.x, max(c.y, c.z)); if (l > m) return c * (m / l); return c; }

static vec3 shade(const uniform Params *uniform Q, const Surf &s, vec3 rd, float time, Rng &rg, uniform bool gi) {
  vec3 V = V3(0.0f) - rd; vec3 L = s.emit;
  float ndv = max(0.02f, dot(s.N, V));
  vec3 O = s.P + s.Ng * 0.0015f;
  vec3 Os = O; if (s.sss > 0) Os = O + s.N * (Q->sssDist * s.sss);
  if (Q->sunOn > 0) {
    float a, b; rnd2(rg, Q->sobol, a, b); vec3 sd = sunSample(Q, a, b); vec3 f = brdf(s, V, sd);
    if (lum(f) > 0) L = L + f * V3(Q->sunCol[0], Q->sunCol[1], Q->sunCol[2]) * shadow(Q, Os, sd, 1e30f, time);
  }
  L = L + localLights(Q, s, V, Os, time, rg, false);
  // diffuse bounce
  if (gi) {
    float a, b; rnd2(rg, Q->sobol, a, b); vec3 wi = cosHemi(s.N, a, b);
    float bl = dot(wi, s.Ng); if (bl <= 0.0f) wi = normalize(wi - s.Ng * (2 * bl - 0.02f));
    {
      vec3 Li = clampL(secondary(Q, O, wi, time, rg, false), Q->clampInd);
      vec3 kd = s.base * (1 - s.metal);
      if (s.coat > 0) kd = kd * (1 - fres(ndv, 0.04f) * s.coat);
      Li = Li * (float)Q->giEvery; L = L + kd * Li;
      if (s.sheen > 0) { float k = 1 - max(ndv, 0.12f); k = k * k * k; L = L + s.sheenCol * clampL(Li, 2.0f) * (s.sheen * k * 0.45f); }
    }
  }
  // glossy bounce only where it matters
  float gl = max(s.metal, max(s.coat, s.rough < 0.3f ? 1.0f : 0.0f));
  if (gl > 0.01f) {
    float a, b; rnd2(rg, Q->sobol, a, b);
    float r = s.coat > 0.01f ? s.coatRough : s.rough; float al = r * r;
    float ct = sqrt(max(0.0f, (1 - a) / (1 + (al * al - 1) * a))), st = sqrt(max(0.0f, 1 - ct * ct)), ph = 6.2831853f * b;
    vec3 t, u; onb(s.N, t, u); vec3 H = normalize(t * (st * cos(ph)) + u * (st * sin(ph)) + s.N * ct);
    vec3 R = rd - H * (2 * dot(rd, H));
    if (dot(R, s.Ng) > 0.001f) {
      vec3 F0 = mix(V3(0.08f * s.spec), s.base, s.metal); float x = 1 - ndv, x5 = x * x; x5 = x5 * x5 * x;
      vec3 F = F0 + (V3(1.0f) - F0) * (x5 * (1 - 0.7f * r));
      if (s.coat > 0.01f) { float fc = fres(ndv, 0.04f) * s.coat; F = V3(fc) + (s.metal > 0 ? F * (1 - fc) : V3(0.0f)); }
      L = L + F * clampL(secondary(Q, O, R, time, rg, true), Q->clampInd * 2);
    }
  }
  return L;
}

export void kinoTile(const uniform Params *uniform Q, uniform int x0, uniform int y0, uniform int x1, uniform int y1, uniform int s0, uniform int s1) {
  uniform int W = Q->W, H = Q->H;
  uniform float iw = 1.0f / W, ih = 1.0f / H;
  uniform float cone = 2.0f * sqrt(Q->cam0[6] * Q->cam0[6] + Q->cam0[7] * Q->cam0[7] + Q->cam0[8] * Q->cam0[8]) * ih;
  for (uniform int si = s0; si < s1; si++) {
    foreach_tiled (y = y0 ... y1, x = x0 ... x1) {
      Rng rg; rg.seed = hashu((unsigned int)(y * W + x) * 2654435769U + (Q->seedMode ? (uniform unsigned int)Q->frame * 7919U : 0U)); rg.s = si; rg.mask = 63; rg.dim = 0;
      float a, b, c, d, tm, rl; rnd2(rg, Q->sobol, a, b); rnd2(rg, Q->sobol, c, d); rnd2(rg, Q->sobol, tm, rl);
      float ja = a < 0.5f ? sqrt(2 * a) - 1 : 1 - sqrt(2 - 2 * a), jb = b < 0.5f ? sqrt(2 * b) - 1 : 1 - sqrt(2 - 2 * b);
      float sx = 2 * ((x + 0.5f + ja * Q->filterW) * iw) - 1, sy = 1 - 2 * ((y + 0.5f + jb * Q->filterW) * ih);
      float cm[12]; for (uniform int k = 0; k < 12; k++) cm[k] = Q->cam0[k] + (Q->cam1[k] - Q->cam0[k]) * tm;
      vec3 co = V3(cm[0], cm[1], cm[2]), cr = V3(cm[3], cm[4], cm[5]), cu = V3(cm[6], cm[7], cm[8]), cf = V3(cm[9], cm[10], cm[11]);
      vec3 dir = cf + cr * sx + cu * sy; vec3 o = co;
      if (Q->lens > 0) {
        float r = sqrt(c), ph = 6.2831853f * d; float fd = Q->focus + (Q->focus1 - Q->focus) * tm; vec3 fp = co + dir * fd;
        vec3 rn = normalize(cr), un = normalize(cu); o = co + rn * (Q->lens * r * cos(ph)) + un * (Q->lens * r * sin(ph)); dir = fp - o;
      }
      dir = normalize(dir);
      vec3 T = V3(1.0f), L = V3(0.0f), alb = V3(0.0f), nrm = V3(0.0f); bool aov = false; float dist = 0; float tn = 0.01f;
      bool live = true;
      for (uniform int depth = 0; depth < 10; depth++) {
        if (live) {
          RTCRayHit h; initRay(h, o, dir, tn, tm, MASK_CAM);
          { uniform RTCIntersectArguments ar; rtcInitIntersectArguments(&ar); ar.flags = depth == 0 ? RTC_RAY_QUERY_FLAG_COHERENT : RTC_RAY_QUERY_FLAG_INCOHERENT; ar.feature_mask = FEAT; rtcIntersectV(Q->scene, &h, &ar); }
          if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) {
            vec3 sk = sky(Q, dir, true); L = L + T * sk; if (!aov) { alb = V3(min(sk.x, 1.0f), min(sk.y, 1.0f), min(sk.z, 1.0f)); aov = true; } live = false;
          } else {
            Surf s; fillSurf(Q, h, cone, rl, false, s); dist += h.ray.tfar; tn = 0.0005f;
            if (s.type == MT_CARD) {
              vec3 cc = s.base * max(s.emit.x, max(s.emit.y, s.emit.z)); if (s.flags & MF_ADD) L = L + T * cc * s.alpha; else { L = L + T * cc * s.alpha; T = T * (1 - s.alpha); }
              if (!aov && s.alpha > 0.5f && !(s.flags & MF_ADD)) { alb = V3(min(cc.x, 1.0f), min(cc.y, 1.0f), min(cc.z, 1.0f)); nrm = s.N; aov = true; }
              o = s.P; if (T.y < 0.01f) live = false;
            } else if (s.type == MT_GLASS) {
              float cs = abs(dot(s.N, dir)); float F = fres(cs, 0.04f); F = 2 * F / (1 + F); F = min(1.0f, F * s.spec * 2);
              vec3 R = dir - s.N * (2 * dot(dir, s.N)); vec3 rc = clampL(secondary(Q, s.P + s.N * 0.002f, R, tm, rg, true), 8.0f); vec3 add = rc * F;
              if (Q->sunOn > 0) { vec3 sd = V3(Q->sunDir[0], Q->sunDir[1], Q->sunDir[2]); vec3 Hh = normalize(sd - dir); float nh = sat(dot(s.N, Hh)); float al = max(0.02f, s.rough * s.rough); add = add + V3(Q->sunCol[0], Q->sunCol[1], Q->sunCol[2]) * min(8.0f, ggx(nh, al * al) * 0.02f * s.spec); }
              float rim = (1 - cs) * (1 - cs) * (1 - cs); L = L + T * (add + s.emit * rim); T = T * s.base * ((1 - F) * (1 - s.alpha)); o = s.P;
            } else if (s.type == MT_REFR) {
              float cs = dot(s.N, dir); vec3 N = s.N; float eta;
              if (cs < 0) { eta = 1.0f / s.ior; cs = -cs; } else { eta = s.ior; N = V3(0.0f) - N; }
              float k = 1 - eta * eta * (1 - cs * cs); float F = fres(cs, 0.03f);
              if (eta < 1) { vec3 R = dir + N * (2 * cs); vec3 rc = clampL(secondary(Q, s.P + N * 0.002f, R, tm, rg, true), 8.0f); L = L + T * rc * min(1.0f, F * s.spec * 2); }
              if (k < 0) dir = normalize(dir + N * (2 * cs)); else dir = normalize(dir * eta + N * (eta * cs - sqrt(max(k, 0.0f))));
              T = T * s.base * (1 - (eta < 1 ? F : 0.0f)); o = s.P + dir * 0.0005f;
            } else {
              vec3 c0 = s.emit; if (s.type != MT_UNLIT) c0 = shade(Q, s, dir, tm, rg, si % Q->giEvery == 0);
              if (Q->fogDen > 0) {
                float od = Q->fogDen * max(0.0f, dist - Q->fogStart);
                if (Q->fogH > 0) { float hy = max(0.0f, s.P.y - Q->fogH0); od *= exp(-hy / Q->fogH); }
                float f = min(Q->fogMax, 1 - exp(-od)); c0 = mix(c0, V3(Q->fogCol[0], Q->fogCol[1], Q->fogCol[2]), f);
              }
              L = L + T * c0;
              if (!aov && (s.flags & MF_FLAKE)) { vec3 sk = sky(Q, dir, true); alb = V3(min(sk.x, 1.0f), min(sk.y, 1.0f), min(sk.z, 1.0f)); nrm = V3(0.0f); aov = true; } // snow flakes: guide = sky, so the denoiser makes soft dots
              if (!aov) { if (s.type == MT_UNLIT) alb = V3(min(s.emit.x, 1.0f), min(s.emit.y, 1.0f), min(s.emit.z, 1.0f)); else alb = s.base; nrm = s.N; aov = true; }
              live = false;
            }
          }
        }
        if (none(live)) break;
      }
      // no NaN/Inf may enter the film (integer test, safe with fast-math)
      if (((intbits(L.x) & 0x7f800000) == 0x7f800000) || ((intbits(L.y) & 0x7f800000) == 0x7f800000) || ((intbits(L.z) & 0x7f800000) == 0x7f800000)) L = V3(0.2f);
      if (((intbits(nrm.x + nrm.y + nrm.z) & 0x7f800000) == 0x7f800000)) nrm = V3(0.0f);
      if (((intbits(alb.x + alb.y + alb.z) & 0x7f800000) == 0x7f800000)) alb = V3(0.5f);
      if (abs(L.x) > 1e5f || abs(L.y) > 1e5f || abs(L.z) > 1e5f) L = V3(0.2f);
      L = V3(max(L.x, 0.0f), max(L.y, 0.0f), max(L.z, 0.0f)); L = clampL(L, 24.0f);
      int p = 3 * (y * W + x);
      #pragma ignore warning(perf)
      { Q->fcol[p] += L.x; Q->fcol[p + 1] += L.y; Q->fcol[p + 2] += L.z;
        Q->falb[p] += alb.x; Q->falb[p + 1] += alb.y; Q->falb[p + 2] += alb.z;
        Q->fnrm[p] += nrm.x; Q->fnrm[p + 1] += nrm.y; Q->fnrm[p + 2] += nrm.z; }
      float lm = lum(L); lm = lm / (0.35f + lm);
      #pragma ignore warning(perf)
      { Q->fvar[2 * (y * W + x)] += lm; Q->fvar[2 * (y * W + x) + 1] += lm * lm; }
    }
  }
}

// mean standard error of the displayed brightness in a block after n samples
export uniform float kinoErr(const uniform Params *uniform Q, uniform int x0, uniform int y0, uniform int x1, uniform int y1, uniform int n) {
  float e = 0; uniform float in1 = 1.0f / n;
  foreach (y = y0 ... y1, x = x0 ... x1) {
    #pragma ignore warning(perf)
    float a = Q->fvar[2 * (y * Q->W + x)] * in1;
    #pragma ignore warning(perf)
    float b = Q->fvar[2 * (y * Q->W + x) + 1] * in1;
    e += sqrt(max(0.0f, b - a * a) * in1);
  }
  return reduce_add(e) / ((x1 - x0) * (y1 - y0));
}
export void kinoNorm(const uniform Params *uniform Q, uniform int x0, uniform int y0, uniform int x1, uniform int y1, uniform int n) {
  uniform float k = 1.0f / n;
  for (uniform int y = y0; y < y1; y++) foreach (i = 3 * (y * Q->W + x0) ... 3 * (y * Q->W + x1)) { Q->fcol[i] *= k; Q->falb[i] *= k; Q->fnrm[i] *= k; }
}
// ---------- post ----------
export void kinoDown(const uniform float *uniform src, uniform int w, uniform int h, uniform float *uniform dst, uniform int dw, uniform int dh) {
  // 4x4 tent-ish downsample by 2
  for (uniform int y = 0; y < dh; y++) foreach (x = 0 ... dw) {
    for (uniform int c = 0; c < 3; c++) {
      float s = 0;
      for (uniform int j = -1; j <= 2; j++) for (uniform int i = -1; i <= 2; i++) {
        uniform float wj = (j == 0 || j == 1) ? 3.0f : 1.0f, wi = (i == 0 || i == 1) ? 3.0f : 1.0f;
        int xx = clamp(2 * x + i, 0, w - 1); uniform int yy = clamp(2 * y + j, 0, h - 1);
        #pragma ignore warning(perf)
        s += src[3 * (yy * w + xx) + c] * (wi * wj);
      }
      #pragma ignore warning(perf)
      dst[3 * (y * dw + x) + c] = s * (1.0f / 64.0f);
    }
  }
}
export void kinoUpAdd(const uniform float *uniform src, uniform int sw, uniform int sh, uniform float *uniform dst, uniform int w, uniform int h, uniform float k) {
  for (uniform int y = 0; y < h; y++) {
    uniform float fy = (y + 0.5f) * 0.5f - 0.5f; uniform int y0 = (uniform int)floor(fy); uniform float ty = fy - y0;
    uniform int ya = clamp(y0, 0, sh - 1), yb = clamp(y0 + 1, 0, sh - 1);
    foreach (x = 0 ... w) {
      float fx = (x + 0.5f) * 0.5f - 0.5f; int x0 = (int)floor(fx); float tx = fx - x0; int xa = clamp(x0, 0, sw - 1), xb = clamp(x0 + 1, 0, sw - 1);
      for (uniform int c = 0; c < 3; c++) {
        #pragma ignore warning(perf)
        float s = (src[3 * (ya * sw + xa) + c] * (1 - tx) + src[3 * (ya * sw + xb) + c] * tx) * (1 - ty) + (src[3 * (yb * sw + xa) + c] * (1 - tx) + src[3 * (yb * sw + xb) + c] * tx) * ty;
        #pragma ignore warning(perf)
        dst[3 * (y * w + x) + c] += s * k;
      }
    }
  }
}
struct Grade { float exposure, contrast, saturation, vignette, bloom, sharpen, grain, warmth; float lift[3]; float tint[3]; float flash[3]; float flashK; float fade; float pivot; float look; float pad; };

static inline float encS(float c) { return c <= 0.0031308f ? 12.92f * c : 1.055f * pow(c, 1.0f / 2.4f) - 0.055f; }
static inline float hill(float v) { float a = v * (v + 0.0245786f) - 0.000090537f, b = v * (0.983729f * v + 0.4329510f) + 0.238081f; return a / b; }

export void kinoGrade(const uniform float *uniform hdr, const uniform float *uniform bloom, uniform int W, uniform int H, uniform int bw, uniform int bh,
                      const uniform Grade *uniform G, uniform int frame, uniform unsigned int8 *uniform out, uniform int y0, uniform int y1) {
  for (uniform int y = y0; y < y1; y++) {
    uniform float fy = (y + 0.5f) * bh / H - 0.5f; uniform int by = (uniform int)floor(fy); uniform float ty = fy - by; uniform int ya = clamp(by, 0, bh - 1), yb = clamp(by + 1, 0, bh - 1);
    foreach (x = 0 ... W) {
      int p = 3 * (y * W + x);
      #pragma ignore warning(perf)
      float r = hdr[p], g = hdr[p + 1], b = hdr[p + 2];
      if (G->sharpen > 0) {
        int xl = max(x - 1, 0), xr = min(x + 1, W - 1); uniform int yu = max(y - 1, 0), yd = min(y + 1, H - 1);
        float m[3];
        for (uniform int c = 0; c < 3; c++) {
          #pragma ignore warning(perf)
          m[c] = (hdr[3 * (y * W + xl) + c] + hdr[3 * (y * W + xr) + c] + hdr[3 * (yu * W + x) + c] + hdr[3 * (yd * W + x) + c]) * 0.25f;
        }
        float lc = 0.2126f * r + 0.7152f * g + 0.0722f * b, lm = 0.2126f * m[0] + 0.7152f * m[1] + 0.0722f * m[2];
        float dl = clamp((lc - lm) / (lm + 0.05f), -0.35f, 0.35f) * G->sharpen; float k = 1 + dl; r *= k; g *= k; b *= k;
      }
      float fx = (x + 0.5f) * bw / W - 0.5f; int bx = (int)floor(fx); float tx = fx - bx; int xa = clamp(bx, 0, bw - 1), xb = clamp(bx + 1, 0, bw - 1);
      float bl[3];
      for (uniform int c = 0; c < 3; c++) {
        #pragma ignore warning(perf)
        bl[c] = (bloom[3 * (ya * bw + xa) + c] * (1 - tx) + bloom[3 * (ya * bw + xb) + c] * tx) * (1 - ty) + (bloom[3 * (yb * bw + xa) + c] * (1 - tx) + bloom[3 * (yb * bw + xb) + c] * tx) * ty;
      }
      uniform float bk = G->bloom; r = r * (1 - bk) + bl[0] * bk; g = g * (1 - bk) + bl[1] * bk; b = b * (1 - bk) + bl[2] * bk;
      float nx = (x + 0.5f) / W * 2 - 1; uniform float ny = (y + 0.5f) / H * 2 - 1; float rr = nx * nx * 0.55f + ny * ny * 0.75f; float vg = 1 - G->vignette * rr * rr * 0.9f - G->vignette * rr * 0.12f;
      uniform float e = G->exposure; r *= e * vg * G->tint[0]; g *= e * vg * G->tint[1]; b *= e * vg * G->tint[2];
      r = max(r, 0.0f); g = max(g, 0.0f); b = max(b, 0.0f);
      // ACES (Hill) with partial hue preservation
      float ar = 0.59719f * r + 0.35458f * g + 0.04823f * b, ag = 0.07600f * r + 0.90834f * g + 0.01566f * b, ab = 0.02840f * r + 0.13383f * g + 0.83777f * b;
      ar = hill(ar); ag = hill(ag); ab = hill(ab);
      float tr = 1.60475f * ar - 0.53108f * ag - 0.07367f * ab, tg = -0.10208f * ar + 1.10813f * ag - 0.00605f * ab, tb = -0.00327f * ar - 0.07276f * ag + 1.07602f * ab;
      // per-channel curve in display space for richer colour
      float mx = max(r, max(g, b)) + 1e-5f; float hm = hill(mx * 0.9f); float hr = r / mx * hm, hg = g / mx * hm, hb = b / mx * hm;
      uniform float q = G->look; tr = tr * (1 - q) + hr * q; tg = tg * (1 - q) + hg * q; tb = tb * (1 - q) + hb * q;
      float l = 0.2126f * tr + 0.7152f * tg + 0.0722f * tb; uniform float sa = G->saturation; tr = l + (tr - l) * sa; tg = l + (tg - l) * sa; tb = l + (tb - l) * sa;
      tr = encS(sat(tr)); tg = encS(sat(tg)); tb = encS(sat(tb));
      uniform float ct = G->contrast, pv = G->pivot; tr = (tr - pv) * ct + pv; tg = (tg - pv) * ct + pv; tb = (tb - pv) * ct + pv;
      tr = tr + G->lift[0] * (1 - tr); tg = tg + G->lift[1] * (1 - tg); tb = tb + G->lift[2] * (1 - tb);
      tr = tr + (G->flash[0] - tr) * G->flashK; tg = tg + (G->flash[1] - tg) * G->flashK; tb = tb + (G->flash[2] - tb) * G->flashK;
      tr *= G->fade; tg *= G->fade; tb *= G->fade;
      unsigned int hs = hashu((unsigned int)(y * W + x) + (uniform unsigned int)frame * 1973U); float n = ((hs & 1023) + ((hs >> 10) & 1023)) * (1.0f / 1023.0f) - 1.0f;
      float gn = n * (G->grain + 0.0022f);
      #pragma ignore warning(perf)
      { out[p] = (unsigned int8)(clamp(tr + gn, 0.0f, 1.0f) * 255.0f + 0.5f); out[p + 1] = (unsigned int8)(clamp(tg + gn, 0.0f, 1.0f) * 255.0f + 0.5f); out[p + 2] = (unsigned int8)(clamp(tb + gn, 0.0f, 1.0f) * 255.0f + 0.5f); }
    }
  }
}
export void kinoOverlay(uniform unsigned int8 *uniform rgb, const uniform unsigned int8 *uniform rgba, uniform int n) {
  foreach (i = 0 ... n) {
    #pragma ignore warning(perf)
    int a = rgba[4 * i + 3];
    if (a > 0) {
      #pragma ignore warning(perf)
      for (uniform int c = 0; c < 3; c++) { int v = rgb[3 * i + c]; int o = rgba[4 * i + c]; rgb[3 * i + c] = (unsigned int8)((v * (255 - a) + o * a + 127) / 255); }
    }
  }
}
export uniform int kinoWidth() { return programCount; }
