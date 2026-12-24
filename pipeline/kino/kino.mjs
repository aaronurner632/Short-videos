// KINO – bridge between a three.js scene graph (used only for maths/geometry, no WebGL) and the ray tracer (build/libkino.so).
import * as THREE from 'three';
import koffi from 'koffi';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const lib = koffi.load(path.join(DIR, 'build/libkino.so'));
const C = {
  init: lib.func('int kino_init(int)'),
  mesh: lib.func('int kino_mesh(const float*, const float*, const float*, const float*, const int*, const int*, int, int, int)'),
  meshUpdate: lib.func('void kino_mesh_update(int, const float*, const float*, const float*, const float*)'),
  points: lib.func('int kino_points(const float*, const float*, int)'),
  pointsUpdate: lib.func('void kino_points_update(int, const float*, const float*)'),
  meshColor: lib.func('void kino_mesh_color(int, const float*)'),
  tex: lib.func('int kino_tex(const void*, int, int, int)'),
  texUpdate: lib.func('void kino_tex_update(int, const void*)'),
  mats: lib.func('int kino_mats(const void*, int)'),
  lights: lib.func('int kino_lights(const void*, int)'),
  insts: lib.func('int kino_insts(const int*, const float*, const float*, int)'),
  render: lib.func('int kino_render(const void*, int, const void*, int, void*, const void*)'),
  times: lib.func('void kino_times(double*)'),
  adapt: lib.func('void kino_adapt(float, float)'), info: lib.func('int kino_info()'),
};
export { THREE, createCanvas, GlobalFonts, loadImage };
GlobalFonts.registerFromPath(path.join(DIR, 'node_modules/@expo-google-fonts/anton/400Regular/Anton_400Regular.ttf'), 'Anton');

C.init(+(process.env.KINO_THREADS || 2));

// ---------- colour ----------
export const lin = (c) => { const k = new THREE.Color(); if (Array.isArray(c)) return c; k.set(c); return [k.r, k.g, k.b]; }; // THREE.Color.set converts sRGB hex -> linear

// ---------- materials ----------
export const MT = { opaque: 0, card: 1, glass: 2, refr: 3, unlit: 4 };
export const MF = { add: 1, noGI: 2, vcol: 4, twoSided: 8, decal: 32, flake: 64 };
export const mats = [];
export class Mat {
  constructor(o = {}) {
    Object.assign(this, { color: 0xffffff, rough: 0.6, emit: 0x000000, emitK: 1, metal: 0, sheen: 0, sheenColor: 0xffffff, sss: 0, sssColor: [1, 0.35, 0.2], spec: 0.5, coat: 0, coatRough: 0.12, bump: 0, uv: [1, 1], off: [0, 0], alpha: 1, ior: 1.33, type: 'opaque', tex: -1, bumpTex: -1, flags: 0, texMix: 1, gloss: 0, mask: null }, o); if ((this.type === 'glass' || this.type === 'refr') && o.alpha === undefined) this.alpha = 0;
    this.id = mats.length; mats.push(this);
  }
  clone(o) { const c = { ...this }; delete c.id; return new Mat({ ...c, ...o }); }
  pack(f, i, o) {
    const b = lin(this.color), e = lin(this.emit), s = lin(this.sheenColor), q = this.sssColor;
    f[o] = b[0]; f[o + 1] = b[1]; f[o + 2] = b[2]; f[o + 3] = this.rough; f[o + 4] = e[0] * this.emitK; f[o + 5] = e[1] * this.emitK; f[o + 6] = e[2] * this.emitK; f[o + 7] = this.metal;
    f[o + 8] = s[0]; f[o + 9] = s[1]; f[o + 10] = s[2]; f[o + 11] = this.sheen; f[o + 12] = q[0]; f[o + 13] = q[1]; f[o + 14] = q[2]; f[o + 15] = this.sss;
    f[o + 16] = this.spec; f[o + 17] = this.coat; f[o + 18] = this.coatRough; f[o + 19] = this.bump; f[o + 20] = this.uv[0]; f[o + 21] = this.uv[1]; f[o + 22] = this.alpha; f[o + 23] = this.ior;
    i[o + 24] = MT[this.type]; i[o + 25] = this.tex; i[o + 26] = this.bumpTex; i[o + 27] = this.flags; f[o + 28] = this.texMix; f[o + 29] = this.off[0]; f[o + 30] = this.off[1]; f[o + 31] = this.gloss; const bs = this.buv || this.uv; f[o + 32] = bs[0]; f[o + 33] = bs[1]; f[o + 34] = 1; f[o + 35] = 0;
  }
}
const MATSZ = 36;
let matBuf = new ArrayBuffer(4 * MATSZ * 4096);
function flushMats() {
  if (mats.length * MATSZ * 4 > matBuf.byteLength) matBuf = new ArrayBuffer(mats.length * MATSZ * 8);
  const f = new Float32Array(matBuf), i = new Int32Array(matBuf); mats.forEach((m, k) => m.pack(f, i, k * MATSZ));
  const sz = C.mats(f, mats.length); if (sz !== MATSZ * 4) throw new Error('material struct size ' + sz);
}

// ---------- textures ----------
export function texFromCanvas(cv, clamp = 0) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; return C.tex(d, cv.width, cv.height, clamp); }
export function texUpdate(id, cv) { C.texUpdate(id, cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data); }
export function makeTex(w, h, draw, clamp = 0) { const c = createCanvas(w, h); draw(c.getContext('2d'), w, h); return texFromCanvas(c, clamp); }

// ---------- geometry ----------
const geoIds = new WeakMap();
export function meshId(geo) {
  let id = geoIds.get(geo); if (id !== undefined) return id;
  if (geo.userData.points) { id = C.points(geo.userData.points, geo.userData.colors || null, geo.userData.points.length / 4); geoIds.set(geo, id); return id; }
  const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, c = geo.attributes.color; let ix = geo.index ? geo.index.array : null;
  if (!ix) { ix = new Int32Array(p.count); for (let i = 0; i < p.count; i++) ix[i] = i; }
  const f = (a) => a ? (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute ? a.array : Float32Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize))) : null;
  id = C.mesh(f(p), f(n), f(u), f(c), ix instanceof Int32Array ? ix : Int32Array.from(ix), geo.userData.pmat || null, p.count, ix.length / 3, geo.userData.dyn ? 1 : 0);
  geoIds.set(geo, id); return id;
}
export function flat(geo) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.computeVertexNormals(); return g; }
// merge a static object tree into ONE mesh (fast). Materials stay per triangle.
export function bake(root, name) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4(); const P = [], N = [], U = [], CO = [], I = [], M = []; let nv = 0, nt = 0;
  const list = []; root.traverseVisible((o) => { if (o.isMesh && !o.userData.noBake) list.push(o); });
  for (const o of list) { const n = o.isInstancedMesh ? o.count : 1; nv += o.geometry.attributes.position.count * n; nt += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * n; }
  const p = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3).fill(1), ix = new Int32Array(nt * 3), pm = new Int32Array(nt); let v = 0, t = 0;
  const vv = new THREE.Vector3(), nm = new THREE.Matrix3(), mm = new THREE.Matrix4();
  for (const o of list) {
    const g = o.geometry, a = g.attributes; const cnt = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < cnt; k++) {
      if (o.isInstancedMesh) { o.getMatrixAt(k, mm); mm.premultiply(o.matrixWorld); } else mm.copy(o.matrixWorld);
      nm.getNormalMatrix(mm); const flip = mm.determinant() < 0;
      for (let i = 0; i < a.position.count; i++) {
        vv.fromBufferAttribute(a.position, i).applyMatrix4(mm); p[3 * (v + i)] = vv.x; p[3 * (v + i) + 1] = vv.y; p[3 * (v + i) + 2] = vv.z;
        if (a.normal) { vv.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nn[3 * (v + i)] = vv.x; nn[3 * (v + i) + 1] = vv.y; nn[3 * (v + i) + 2] = vv.z; }
        if (a.uv) { uv[2 * (v + i)] = a.uv.getX(i); uv[2 * (v + i) + 1] = a.uv.getY(i); }
        if (a.color) { col[3 * (v + i)] = a.color.getX(i); col[3 * (v + i) + 1] = a.color.getY(i); col[3 * (v + i) + 2] = a.color.getZ(i); }
      }
      const n = g.index ? g.index.count : a.position.count; const gi = g.index ? g.index.array : null;
      for (let i = 0; i < n; i += 3) { const x = gi ? gi[i] : i, y = gi ? gi[i + 1] : i + 1, z = gi ? gi[i + 2] : i + 2; ix[3 * t] = v + x; ix[3 * t + 1] = v + (flip ? z : y); ix[3 * t + 2] = v + (flip ? y : z); pm[t] = g.userData.pmat ? g.userData.pmat[i / 3] : o.material.id; t++; }
      v += a.position.count;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.pmat = pm;
  const m = new THREE.Mesh(g, { id: -1, mask: null, baked: true }); m.name = name || 'baked'; m.userData.tris = nt; return m;
}
// dynamic mesh whose vertices are rewritten every frame: geo.userData.dyn = {p0,p1,n0,n1}
export function dynGeo(nv, index, uv) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(nv * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random() * 1e-3; const n = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) n[3 * i + 1] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(Int32Array.from(index), 1));
  g.userData.dyn = { p0: new Float32Array(nv * 3), p1: new Float32Array(nv * 3), n0: new Float32Array(nv * 3), n1: new Float32Array(nv * 3) }; return g;
}
export function pointsMesh(n, mat, colors) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.userData.points = new Float32Array(n * 4); for (let i = 0; i < n; i++) g.userData.points[4 * i + 3] = 1e-4; g.userData.colors = colors || null; g.userData.pts = { p0: new Float32Array(n * 4), p1: new Float32Array(n * 4) }; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; }

// ---------- frame ----------
const MASK_CAM = 1, MASK_SHADOW = 2, MASK_IND = 4, ALL = 7;
function maskOf(o) { if (o.userData.mask != null) return o.userData.mask; const m = o.material; if (m.mask != null) return m.mask; if (m.type === 'card' || m.type === 'glass') return MASK_CAM; if (m.type === 'refr') return MASK_CAM; return ALL; }
export class Env { // light + atmosphere defaults (bright winter afternoon)
  constructor(o = {}) {
    Object.assign(this, { sunDir: [0.5, 0.62, 0.55], sunAngle: 1.6, sunColor: [1.0, 0.86, 0.68], sunK: 4.2, zenith: [0.16, 0.36, 0.78], horizon: [0.72, 0.84, 0.98], ground: [0.55, 0.6, 0.68], hpow: 0.55, skyGI: 1, skyCam: 1, glow: [0.5, 0.36, 0.2], glowPow: 10,
      ambUp: [0.45, 0.55, 0.75], ambDn: [0.35, 0.34, 0.36], ambK: 0.5, clampInd: 6, fogColor: [0.72, 0.83, 0.97], fogDen: 0, fogH: 0, fogH0: 0, fogMax: 0.9, fogStart: 0, skyTex: -1, skyTexK: 1, skyRot: 0, sssDist: 0.03, lights: [] }, o);
  }
}
export class GradeP { constructor(o = {}) { Object.assign(this, { exposure: 1, contrast: 1.04, saturation: 1.12, vignette: 0.35, bloom: 0.09, sharpen: 0.5, grain: 0.004, lift: [0, 0, 0], tint: [1, 1, 1], flash: [1, 1, 1], flashK: 0, fade: 1, pivot: 0.45, look: 0.35 }, o); } }

export class Cam { // pos, target, fov (vertical, degrees), roll, lens = aperture radius (m), focus = point or distance
  constructor(o = {}) { this.pos = new THREE.Vector3(0, 1.5, 6); this.target = new THREE.Vector3(0, 1, 0); this.fov = 35; this.roll = 0; this.lens = 0; this.focus = null; this.shake = new THREE.Vector3(); Object.assign(this, o); }
  basis(asp, out) {
    const f = this.target.clone().sub(this.pos).normalize(); let up = new THREE.Vector3(0, 1, 0); if (Math.abs(f.y) > 0.999) up.set(0, 0, 1); if (this.up) up.copy(this.up);
    const r = f.clone().cross(up).normalize(), u = r.clone().cross(f); if (this.roll) { const c = Math.cos(this.roll), s = Math.sin(this.roll); const r2 = r.clone().multiplyScalar(c).addScaledVector(u, s); u.multiplyScalar(c).addScaledVector(r, -s); r.copy(r2); }
    const th = Math.tan(this.fov * Math.PI / 360); const p = this.pos; out.set([p.x, p.y, p.z, r.x * th * asp, r.y * th * asp, r.z * th * asp, u.x * th, u.y * th, u.z * th, f.x, f.y, f.z]);
    let fd = this.focus == null ? this.target.distanceTo(this.pos) : typeof this.focus === 'number' ? this.focus : Math.max(0.05, this.focus.clone().sub(this.pos).dot(f)); return fd;
  }
}

const _m0 = [], _hash = new Map();
export class Stage {
  constructor(W = 1080, H = 1920) { this.W = W; this.H = H; this.root = new THREE.Group(); this.env = new Env(); this.grade = new GradeP(); this.cam = new Cam(); this.out = Buffer.alloc(W * H * 3); }
  collect(map, k) {
    this.root.updateMatrixWorld(true);
    const go = (o) => {
      if (!o.visible) return;
      if (o.isMesh) { let e = map.get(o); if (!e) { if (k === 1) { e = { o, m0: null, m1: null }; } else e = { o, m0: null, m1: null }; map.set(o, e); } if (k === 0) e.m0 = o.matrixWorld.clone(); else { e.m1 = o.matrixWorld.clone(); }
        if (o.isInstancedMesh) { const L = []; const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); L.push(m.clone().premultiply(o.matrixWorld)); } if (k === 0) e.i0 = L; else e.i1 = L; } }
      for (const c of o.children) go(c);
    };
    go(this.root);
  }
  // update(t) must pose the whole scene + this.cam/env for time t. dynamic meshes write into userData.dyn via slot 0/1
  render(update, t, o = {}) {
    const shutter = (o.shutter ?? 0.5) / (o.fps ?? 60); const W = o.W || this.W, H = o.H || this.H; const map = new Map(); const c0 = new Float32Array(12), c1 = new Float32Array(12); const asp = W / H;
    update(t, 0); const f0 = this.cam.basis(asp, c0); const lens = this.cam.lens; this.collect(map, 0);
    update(t + shutter, 1); const f1 = this.cam.basis(asp, c1); this.collect(map, 1);
    const list = []; for (const e of map.values()) { if (!e.m0) { e.m0 = e.m1; e.i0 = e.i1; } if (!e.m1) { e.m1 = e.m0; e.i1 = e.i0; } if (e.i0) e.i0.forEach((m, i) => list.push([e.o, m, e.i1[i]])); else list.push([e.o, e.m0, e.m1]); }
    const n = list.length; const mm = new Int32Array(4 * n + 4), a = new Float32Array(12 * n + 12), b = new Float32Array(12 * n + 12);
    const put = (arr, i, m) => { const q = m.elements; arr[i] = q[0]; arr[i + 1] = q[1]; arr[i + 2] = q[2]; arr[i + 3] = q[4]; arr[i + 4] = q[5]; arr[i + 5] = q[6]; arr[i + 6] = q[8]; arr[i + 7] = q[9]; arr[i + 8] = q[10]; arr[i + 9] = q[12]; arr[i + 10] = q[13]; arr[i + 11] = q[14]; };
    const seen = new Set();
    list.forEach(([ob, m0, m1], i) => {
      const g = ob.geometry, id = meshId(g); if (!seen.has(g)) { seen.add(g); if (g.userData.dyn) { const d = g.userData.dyn; C.meshUpdate(id, d.p0, d.p1, d.n0, d.n1); } if (g.userData.pts) C.pointsUpdate(id, g.userData.pts.p0, g.userData.pts.p1); }
      mm[4 * i] = id; mm[4 * i + 1] = ob.material.id; mm[4 * i + 2] = maskOf(ob); put(a, 12 * i, m0); put(b, 12 * i, m1);
    });
    flushMats(); C.insts(mm, a, b, n); this.tris = n;
    const E = this.env; const L = E.lights.filter((l) => (l.k ?? 1) > 0); const lf = new Float32Array(Math.max(1, L.length) * 16);
    L.forEach((l, i) => { const c = lin(l.color ?? 0xffffff), k = l.k ?? 1; const d = l.dir ? new THREE.Vector3(...l.dir).normalize() : { x: 0, y: -1, z: 0 }; const ps = l.pos.isVector3 ? [l.pos.x, l.pos.y, l.pos.z] : l.pos; lf.set([...ps, l.radius ?? 0.1, c[0] * k, c[1] * k, c[2] * k, l.range ?? 30, d.x, d.y, d.z, l.dir ? Math.cos((l.inner ?? 20) * Math.PI / 180) : -1, l.dir ? Math.cos((l.outer ?? 35) * Math.PI / 180) : -2, 0, 0, 0], i * 16); });
    C.lights(lf, L.length);
    const buf = new ArrayBuffer(400), F = new Float32Array(buf), I = new Int32Array(buf); let p = 0; const fi = (...v) => { for (const x of v) I[p++] = x; }, ff = (...v) => { for (const x of v) F[p++] = x; };
    const spp = o.spp || 8; fi(W, H, spp, o.frame || 0); ff(...c0, ...c1, lens, f0, f1, o.filter ?? 1.0);
    const sd = new THREE.Vector3(...E.sunDir).normalize(); ff(sd.x, sd.y, sd.z, Math.cos(E.sunAngle * Math.PI / 180)); ff(...E.sunColor.map((x) => x * E.sunK), E.sunK > 0 ? 1 : 0);
    ff(...E.zenith, E.hpow, ...E.horizon, E.skyGI, ...E.ground, E.skyCam, ...E.glow, E.glowPow, ...E.ambUp, E.ambK, ...E.ambDn, E.clampInd, ...E.fogColor, E.fogDen, E.fogH, E.fogH0, E.fogMax, E.fogStart);
    fi(L.length, E.skyTex); ff(E.skyTexK); fi(o.seedMode ?? 1); ff(E.skyRot); fi(o.giEvery ?? 2); ff(0, E.sssDist);
    const G = this.grade; const gf = new Float32Array([G.exposure, G.contrast, G.saturation, G.vignette, G.bloom, G.sharpen, G.grain, 0, ...G.lift, ...G.tint, ...G.flash, G.flashK, G.fade, G.pivot, G.look, 0]);
    const out = o.out || (W === this.W && H === this.H ? this.out : Buffer.alloc(W * H * 3));
    const gs = C.render(F, p * 4, gf, o.quality ?? 2, out, o.overlay || null); if (gs !== gf.length * 4) throw new Error('grade size ' + gs + ' vs ' + gf.length * 4); return out;
  }
}
export const adapt = (a, b) => C.adapt(a, b); export const info = () => C.info();
export function times() { const d = new Float64Array(4); C.times(d); return [...d].map((x) => +x.toFixed(2)); }

export function ffmpegWriter(file, W, H, fps, crf = 12, extra = []) {
  const tmp = file.replace(/\.mp4$/, '.part.mp4'); const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', ...extra, tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  return { write: (b) => new Promise((r) => { if (ff.stdin.write(Buffer.from(b))) r(); else ff.stdin.once('drain', r); }), end: () => new Promise((r, j) => { ff.on('close', (c) => { if (c === 0) { fs.renameSync(tmp, file); r(); } else j(new Error('ffmpeg ' + c)); }); ff.stdin.end(); }) };
}
export function saveImage(file, rgb, W, H) { const c = createCanvas(W, H), x = c.getContext('2d'), im = x.createImageData(W, H); for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { im.data[j] = rgb[i]; im.data[j + 1] = rgb[i + 1]; im.data[j + 2] = rgb[i + 2]; im.data[j + 3] = 255; } x.putImageData(im, 0, 0); fs.writeFileSync(file, c.toBuffer('image/jpeg', 93)); }
