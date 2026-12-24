// KINO geometry + animation helpers
import { THREE, dynGeo, createCanvas, texFromCanvas } from './kino.mjs';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = () => new THREE.Quaternion();
export const PI = Math.PI, TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rngOf = (s) => { let a = (s * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise1 = (x, seed = 0) => { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1; };
export const wob = (t, seed = 0, f = 1) => 0.6 * noise1(t * f, seed) + 0.3 * noise1(t * f * 2.1, seed + 9) + 0.1 * noise1(t * f * 4.3, seed + 21);
// ---- easing ----
export const E = {
  lin: (x) => x, in2: (x) => x * x, out2: (x) => 1 - (1 - x) * (1 - x), io2: (x) => x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2, in3: (x) => x ** 3, out3: (x) => 1 - (1 - x) ** 3, io3: (x) => x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2,
  out5: (x) => 1 - (1 - x) ** 5, sine: (x) => 0.5 - 0.5 * Math.cos(PI * x), back: (x) => { const c = 1.70158, d = c + 1; return 1 + d * (x - 1) ** 3 + c * (x - 1) ** 2; }, inback: (x) => { const c = 1.70158, d = c + 1; return d * x ** 3 - c * x * x; },
  hold: (x) => x >= 1 ? 1 : 0,
};
// key(t, [t0, v0], [t1, v1, ease], ...)   v = number or array
export function key(t, ...k) {
  if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i]; const x = (k[i][2] ? (typeof b[2] === 'string' ? E[b[2]] : b[2]) : E.sine)((t - a[0]) / (b[0] - a[0])); return Array.isArray(a[1]) ? a[1].map((v, j) => lerp(v, b[1][j], x)) : lerp(a[1], b[1], x); } return k[k.length - 1][1];
}
// damped spring step response: 0 -> 1 starting at t0 (f = Hz, z = damping ratio). Overshoot = life.
export function spr(t, t0, f = 2.2, z = 0.45) { const x = t - t0; if (x <= 0) return 0; const w = TAU * f, wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + z * w / wd * Math.sin(wd * x)); }
// decaying wobble after an impact at t0
export function hit(t, t0, f = 7, d = 7) { const x = t - t0; return x <= 0 ? 0 : Math.sin(TAU * f * x) * Math.exp(-d * x); }
export const pulse = (t, t0, a = 0.05, b = 0.25) => t < t0 ? 0 : t < t0 + a ? (t - t0) / a : Math.max(0, 1 - (t - t0 - a) / b);
export const blink = (t, seed = 0) => { let m = 0; for (let k = Math.floor(t / 2.3) - 1; k <= Math.floor(t / 2.3) + 1; k++) { const c = k * 2.3 + hash(k + seed * 13.7) * 1.9; const d = t - c; if (d > 0 && d < 0.17) m = Math.max(m, d < 0.05 ? d / 0.05 : d < 0.08 ? 1 : 1 - (d - 0.08) / 0.09); } return m; };

// ---- geometry ----
export function smoothNormals(g, tol = 1e-4) {
  const p = g.attributes.position, ix = g.index.array, n = new Float32Array(p.count * 3), map = new Map(), id = new Int32Array(p.count); let c = 0;
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) / tol) + ',' + Math.round(p.getY(i) / tol) + ',' + Math.round(p.getZ(i) / tol); let v = map.get(k); if (v === undefined) { v = c++; map.set(k, v); } id[i] = v; }
  const a = new Float64Array(c * 3), A = V(), B = V(), C = V();
  for (let t = 0; t < ix.length; t += 3) { A.fromBufferAttribute(p, ix[t]); B.fromBufferAttribute(p, ix[t + 1]); C.fromBufferAttribute(p, ix[t + 2]); B.sub(A); C.sub(A); B.cross(C); for (let k = 0; k < 3; k++) { const j = id[ix[t + k]] * 3; a[j] += B.x; a[j + 1] += B.y; a[j + 2] += B.z; } }
  for (let i = 0; i < p.count; i++) { const j = id[i] * 3, l = Math.hypot(a[j], a[j + 1], a[j + 2]) || 1; n[3 * i] = a[j] / l; n[3 * i + 1] = a[j + 1] / l; n[3 * i + 2] = a[j + 2] / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
const sbCache = new Map();
// rounded box with real corner arcs. uv = metres on each face (v down). deform(v) edits positions afterwards.
export function softBox(w, h, d, r = 0.05, cs = 4, ms = 1, deform = null) {
  const ck = deform ? null : [w, h, d, r, cs, ms].map((x) => +x.toFixed(4)).join('|'); if (ck && sbCache.has(ck)) return sbCache.get(ck);
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H) * 0.9999; const co = H.map((e) => { const a = []; for (let i = 0; i < cs; i++) a.push(-e + r - r * Math.tan((1 - i / cs) * PI / 4)); for (let i = 0; i <= ms; i++) a.push(lerp(-e + r, e - r, i / ms)); for (let i = 1; i <= cs; i++) a.push(e - r + r * Math.tan((i / cs) * PI / 4)); return a; });
  const P = [], N = [], U = [], I = []; const faces = [[2, 1, 0, 1], [2, 1, 0, -1], [0, 1, 2, 1], [0, 1, 2, -1], [0, 2, 1, 1], [0, 2, 1, -1]];
  for (const [a, b, c, s] of faces) {
    const A = co[a], B = co[b], base = P.length / 3; const flip = (a === 2 && b === 1) ? s < 0 : (a === 0 && b === 1) ? s > 0 : s < 0;
    for (const y of B) for (const x of A) { const p = [0, 0, 0]; p[a] = x; p[b] = y; p[c] = s * H[c]; const q = p.map((v, i) => clamp(v, -H[i] + r, H[i] - r)); let n = p.map((v, i) => v - q[i]); const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); P.push(q[0] + n[0] * r, q[1] + n[1] * r, q[2] + n[2] * r); N.push(...n); U.push((c === 0 ? -s : c === 2 ? s : 1) * x + 0.5 * w, -y); }
    const na = A.length, nb = B.length; for (let j = 0; j < nb - 1; j++) for (let i = 0; i < na - 1; i++) { const o = base + j * na + i; if (flip) I.push(o, o + 1, o + na, o + 1, o + na + 1, o + na); else I.push(o, o + na, o + 1, o + 1, o + na, o + na + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  // fix winding against normals
  const ix = g.index.array, pa = g.attributes.position, nn = g.attributes.normal; const X = V(), Y = V(), Z = V(); for (let t = 0; t < ix.length; t += 3) { X.fromBufferAttribute(pa, ix[t]); Y.fromBufferAttribute(pa, ix[t + 1]).sub(X); Z.fromBufferAttribute(pa, ix[t + 2]).sub(X); Y.cross(Z); X.fromBufferAttribute(nn, ix[t]); if (Y.dot(X) < 0) { const k = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = k; } }
  if (deform) { const v = V(); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); deform(v); pa.setXYZ(i, v.x, v.y, v.z); } smoothNormals(g); }
  if (ck) sbCache.set(ck, g); return g;
}
export function flatten(g) { const q = g.index ? g.toNonIndexed() : g.clone(); q.computeVertexNormals(); if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; }
export function filterTris(g, keep) { const p = g.attributes.position, ix = g.index.array, o = [], c = V(), a = V(); for (let t = 0; t < ix.length; t += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(a.fromBufferAttribute(p, ix[t + k])); c.multiplyScalar(1 / 3); if (keep(c)) o.push(ix[t], ix[t + 1], ix[t + 2]); } const q = g.clone(); q.setIndex(o); return q; }
// cut a mesh along f(v) = 0 (keeps f > 0) - clean smooth edge instead of saw teeth
export function clipGeo(g, f) {
  const p = g.attributes.position, u = g.attributes.uv, ix = g.index.array, P = [], U = [], I = [], id = new Map(), F = new Float32Array(p.count), v = V(); for (let i = 0; i < p.count; i++) F[i] = f(v.fromBufferAttribute(p, i));
  const vert = (i) => { let k = id.get(i); if (k === undefined) { k = P.length / 3; P.push(p.getX(i), p.getY(i), p.getZ(i)); U.push(u.getX(i), u.getY(i)); id.set(i, k); } return k; };
  const cut = (a, b) => { const key2 = a < b ? a * 1e6 + b : b * 1e6 + a; let k = id.get('c' + key2); if (k === undefined) { const t = F[a] / (F[a] - F[b]); k = P.length / 3; P.push(lerp(p.getX(a), p.getX(b), t), lerp(p.getY(a), p.getY(b), t), lerp(p.getZ(a), p.getZ(b), t)); U.push(lerp(u.getX(a), u.getX(b), t), lerp(u.getY(a), u.getY(b), t)); id.set('c' + key2, k); } return k; };
  for (let t = 0; t < ix.length; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]], o = []; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (F[a] > 0) o.push(vert(a)); if ((F[a] > 0) !== (F[b] > 0)) o.push(cut(a, b)); } for (let k = 1; k + 1 < o.length; k++) I.push(o[0], o[k], o[k + 1]); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); return q;
}
export function hull(points) { return flatten(new ConvexGeometry(points)); }
// chunky faceted clump (hair, ears, leaves): along +Y, bends to +Z
export function clump(len, w, th, bend = 0.4, taper = 0.12, sides = 5, segs = 4, seed = 1) {
  const R = rngOf(seed), P = [], I = []; let c = V(), a = 0; const step = len / segs; const off = R() * 0.6;
  for (let j = 0; j <= segs; j++) { const f = j / segs, k = j === 0 ? 0.8 : lerp(1, taper, f ** 1.6); for (let i = 0; i < sides; i++) { const an = (i / sides) * TAU + off; const x = Math.cos(an) * w * k * (0.92 + 0.16 * R()), z = Math.sin(an) * th * k * (0.92 + 0.16 * R()); P.push(c.x + x, c.y - z * Math.sin(a), c.z + z * Math.cos(a)); } a += bend / segs; c = c.clone().add(V(0, Math.cos(a) * step, Math.sin(a) * step)); }
  for (let j = 0; j < segs; j++) for (let i = 0; i < sides; i++) { const o = j * sides + i, q = j * sides + (i + 1) % sides; I.push(o, o + sides, q, q, o + sides, q + sides); }
  const t = P.length / 3; P.push(c.x, c.y, c.z); for (let i = 0; i < sides; i++) I.push(segs * sides + i, t, segs * sides + (i + 1) % sides); const b = P.length / 3; P.push(0, 0, 0); for (let i = 0; i < sides; i++) I.push(i, (i + 1) % sides, b);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return flatten(g);
}
export const tubeAlong = (pts, r, seg = 40, rs = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, rs, closed);

// dynamic swept tube with superellipse cross-section; rings: {c, X, Y, rx, ry}
export class Tube {
  constructor(nr, ns, mat, e = 3, uv = [1, 1]) {
    this.nr = nr; this.ns = ns; this.e = e; const U = [], I = []; const m = ns + 1;
    for (let j = 0; j < nr; j++) for (let i = 0; i <= ns; i++) U.push(i / ns * uv[0], j / (nr - 1) * uv[1]);
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < ns; i++) { const o = j * m + i; I.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
    this.geo = dynGeo(nr * m, I, new Float32Array(U)); this.mesh = new THREE.Mesh(this.geo, mat); this.cs = []; for (let i = 0; i <= ns; i++) { const a = i / ns * TAU, c = Math.cos(a), s = Math.sin(a); this.cs.push([Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]); }
  }
  set(slot, rings) {
    const d = this.geo.userData.dyn, p = slot ? d.p1 : d.p0, n = slot ? d.n1 : d.n0, m = this.ns + 1; let k = 0;
    for (const r of rings) for (const [c, s] of this.cs) { const a = c * r.rx, b = s * r.ry; p[k++] = r.c.x + r.X.x * a + r.Y.x * b; p[k++] = r.c.y + r.X.y * a + r.Y.y * b; p[k++] = r.c.z + r.X.z * a + r.Y.z * b; }
    const nr = this.nr;
    for (let j = 0; j < nr; j++) for (let i = 0; i < m; i++) {
      const ia = i === 0 ? m - 2 : i - 1, ib = i === m - 1 ? 1 : i + 1, ja = Math.max(0, j - 1), jb = Math.min(nr - 1, j + 1); const a = (j * m + ia) * 3, b = (j * m + ib) * 3, c = (ja * m + i) * 3, e = (jb * m + i) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[e] - p[c], vy = p[e + 1] - p[c + 1], vz = p[e + 2] - p[c + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z);
      const o = (j * m + i) * 3; if (l < 1e-12) { const T = rings[jb].c.clone().sub(rings[ja].c).multiplyScalar(j < nr / 2 ? -1 : 1).normalize(); n[o] = T.x; n[o + 1] = T.y; n[o + 2] = T.z; } else { n[o] = x / l; n[o + 1] = y / l; n[o + 2] = z / l; }
    }
    // orientation check once: normals must point away from the centre line
    if (this.flip === undefined) { const j = nr >> 1, o = j * m * 3; const r = rings[j]; const dx = p[o] - r.c.x, dy = p[o + 1] - r.c.y, dz = p[o + 2] - r.c.z; this.flip = dx * n[o] + dy * n[o + 1] + dz * n[o + 2] < 0; }
    if (this.flip) for (let i = 0; i < n.length; i++) n[i] = -n[i];
  }
}
// two-bone chain: returns elbow
export function ik2(A, B, L1, L2, pole) { const d = B.clone().sub(A); let l = d.length(); const mx = (L1 + L2) * 0.9995; const dir = d.clone().normalize(); let end = B; if (l > mx) { const s = l / mx; L1 *= s; L2 *= s; l *= 0.9995; } l = Math.max(l, Math.abs(L1 - L2) + 1e-4); const a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); const p = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(dir, -dir.z); p.normalize(); return A.clone().addScaledVector(dir, a).addScaledVector(p, h); }

// ---- canvas texture helpers ----
export function noiseFill(x, w, h, amp, seed = 1, cell = 1) { const im = x.getImageData(0, 0, w, h), d = im.data, R = rngOf(seed); for (let j = 0; j < h; j += cell) for (let i = 0; i < w; i += cell) { const v = (R() - 0.5) * amp; for (let b = 0; b < cell; b++) for (let a = 0; a < cell; a++) { const o = ((j + b) * w + i + a) * 4; d[o] += v; d[o + 1] += v; d[o + 2] += v; } } x.putImageData(im, 0, 0); }
export const tex = (w, h, draw, clampMode = 0) => { const c = createCanvas(w, h), x = c.getContext('2d'); draw(x, w, h); return texFromCanvas(c, clampMode); };
