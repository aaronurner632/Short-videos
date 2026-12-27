// "What if friction disappeared for 5 seconds?" – all shots. update(T, slot) poses everything for global time T.
import fs from 'node:fs';
import { THREE, Mat, Env, GradeP, bake, MF, pointsMesh, texFromCanvas, texUpdate, createCanvas } from '../kino/kino.mjs';
import { V, Q, E, key, spr, hit, pulse, wob, noise1, hash, rngOf, clamp, lerp, smooth, PI, TAU, softBox, blink } from '../kino/geo.mjs';
import { Char, pose, walk, blendObj, FACE } from '../kino/char.mjs';
import * as S from '../kino/sets.mjs';
import * as P from '../kino/props.mjs';
import { makeTown, groundH, baked } from '../kino/town.mjs';
const DIR = new URL('.', import.meta.url).pathname;
export const TL = JSON.parse(fs.readFileSync(DIR + 'timeline.json'));
const w = (l, i) => TL.lines[l].words[i][1]; const DT = 0.5 / 60;
export const TAIL = 1.7; export const END = TL.total + TAIL;
const lazy = (f) => { let v; return () => v ??= f(); };

// ---------- assets ----------
export const A = {
  town: lazy(() => makeTown({ clockMat: CLOCK.mat() })),
  dad: lazy(() => new Char({ hairStyle: 'short', hair: 0x6a3a1c, skin: 0xf2c09a, freckles: false, seed: 21, faceRes: 512, legK: 1.12, armK: 1.08, headK: 0.94, tall: 1.05, belly: 1.15, sweater: { base: 0x2f5fb8, light: 0xfff4dc, dark: 0x1c3a78, style: 'nordic' }, pants: 0x4a4038, boots: true, shoes: 0x5a3a24, shoeAcc: 0xe0c8a0 })),
  leo: lazy(() => new Char({ scarf: 0x1fa39a, sweater: { base: 0xd2353c }, hairStyle: 'messy', seed: 1 })),
  leoJuly: lazy(() => { const skin = 0xffd9bf; const c = new Char({ hairStyle: 'messy', seed: 1, sweater: { base: 0xffd24a, light: 0xffffff, dark: 0xff8a3a, style: 'stripes', knit: false }, extraHead: (h) => { const g = S.M.gloss(0x16161c), f = S.M.gloss(0xff4a6a); for (const s of [-1, 1]) { S.add(h, softBox(0.15, 0.136, 0.02, 0.05, 6), f, s * 0.084, -0.002, 0.203, 0, s * 0.1); S.add(h, softBox(0.126, 0.112, 0.012, 0.042, 6), g, s * 0.084, -0.002, 0.212, 0, s * 0.1); S.add(h, softBox(0.012, 0.016, 0.19, 0.005, 2), f, s * 0.208, 0.012, 0.11); } S.add(h, softBox(0.05, 0.016, 0.016, 0.006, 2), f, 0, 0.012, 0.208); } }); return c; }),
  mia: lazy(() => new Char({ hairStyle: 'pigtails', hair: 0x3a2018, skin: 0xe8b48c, sweater: { base: 0xf2b63c, light: 0xffffff, dark: 0xc07a1a, style: 'star' }, pants: 0x6a4a9a, face: { eye: [0xc8ebff, 0x58aaea, 0x17386e], lashes: true }, freckles: false, seed: 4, band: 0xff5a8a, after: (c) => { const g = new THREE.Group(); const m = S.M.cloth(0xe0486a, 40), d = S.M.cloth(0x9a2a48, 40); S.add(g, softBox(0.25, 0.29, 0.12, 0.05, 6, 2), m, 0, 0.0, -0.175); S.add(g, softBox(0.2, 0.13, 0.05, 0.022, 4), d, 0, -0.05, -0.245); S.add(g, softBox(0.24, 0.1, 0.13, 0.04, 5), d, 0, 0.11, -0.177); for (const s of [-1, 1]) S.add(g, softBox(0.034, 0.27, 0.022, 0.009, 3), d, s * 0.085, 0.045, 0.108); const b = bake(g); c.back = b; c.group.add(b); } })),
  kid2: lazy(() => new Char({ hairStyle: 'pigtails', hair: 0xf0b050, brow: 0xa86a20, skin: 0xffdcc6, sweater: { base: 0xf07aa8, light: 0xffffff, dark: 0xb03a70, style: 'heart' }, pants: 0x3a6a8a, face: { eye: [0xc8f0a8, 0x5aa048, 0x1f4a1c], lashes: true }, seed: 8, band: 0x3fb8c8, scarf: 0xf6e27a, scarf2: 0xf07aa8 })),
  granny: lazy(() => new Char({ hairStyle: 'bun', hair: 0xdedee6, brow: 0xb8b8c4, skin: 0xf8d2ba, freckles: false, seed: 6, sweater: { base: 0x8a6ac0, light: 0xf6eefc, dark: 0x5a3a8a, style: 'plaid' }, pants: 0x6a5a7a, shoes: 0xe86a8a, shoeAcc: 0xffffff, face: { wrinkles: true, eyeRy: 0.05, eye: [0xa8d0b0, 0x5a8a6a, 0x24402c] }, extraHead: (h) => { const m = S.M.metal(0xd8a040, 0.25); for (const s of [-1, 1]) S.add(h, new THREE.TorusGeometry(0.062, 0.0065, 10, 40), m, s * 0.083, -0.002, 0.2); S.add(h, new THREE.TorusGeometry(0.022, 0.005, 8, 16, PI), m, 0, 0.004, 0.2); } })),
  lady: lazy(() => new Char({ hairStyle: 'long', hair: 0xe0a848, brow: 0x9a6a24, skin: 0xf6c8a4, freckles: false, seed: 9, faceRes: 512, legK: 1.12, armK: 1.08, tall: 1.06, headK: 0.94, sweater: { base: 0x7a4fc0, light: 0xf6eefc, dark: 0x4a2a8a, style: 'heart' }, pants: 0x3a3348, boots: true, shoes: 0x8c9298, shoeAcc: 0x5c6268, scarf: 0xff8ab0, face: { lashes: true, eye: [0xa8e0c0, 0x3f9a70, 0x144028] } })),
  man: lazy(() => new Char({ hairStyle: 'short', hair: 0x2a1c18, skin: 0xc68a60, freckles: false, seed: 12, faceRes: 256, legK: 1.12, armK: 1.08, headK: 0.94, sweater: { base: 0x2f8f6a, light: 0xf2f0dc, dark: 0x1c5a40, style: 'stripes' }, pants: 0x5a4a3a, boots: true, shoes: 0x6b4028, shoeAcc: 0xe0c8a0 })),
  girl3: lazy(() => new Char({ hairStyle: 'pigtails', hair: 0xc8502a, skin: 0xffdcc6, seed: 15, faceRes: 256, sweater: { base: 0x3a8ad0, light: 0xffffff, dark: 0x1c4a80, style: 'nordic' }, pants: 0x7a3a5a, band: 0xffd257 })),
  old: lazy(() => new Char({ hairStyle: 'bald', hair: 0xe8e4dc, skin: 0xf2c4a4, freckles: false, seed: 18, faceRes: 256, belly: 1.25, headK: 0.95, sweater: { base: 0xe0803a, light: 0xfff2dc, dark: 0x9a4a1c, style: 'plaid' }, pants: 0x3a4a5a })),
  car1: lazy(() => baked(S.car, 0xf2b62a, { tree: 1 })), car2: lazy(() => baked(S.car, 0x2f9fd0)), car3: lazy(() => baked(S.car, 0xe0483a, {})),
  gifts: lazy(() => [[0xd8323a, 0xffd257], [0x2f8fd8, 0xffffff], [0x3f9a58, 0xffd257], [0x8a5ad0, 0xffe0f0], [0xf2f2f2, 0xd8323a]].map(([a, b]) => baked(S.gift, 0.42, 0.36, a, b))),
  trash: lazy(() => [baked(S.trashcan), baked(S.trashlid)]), mailbox: lazy(() => baked(S.mailbox)), bench: lazy(() => baked(S.bench)),
  snowman: lazy(() => { const g = S.snowman(); const parts = [[], [], [], []]; for (const c of [...g.children]) { const y = c.position.y; parts[y < 0.62 ? 0 : y < 1.06 ? 1 : y < 1.45 ? 2 : 3].push(c); } return parts.map((p) => { const q = new THREE.Group(); p.forEach((c) => q.add(c)); return bake(q); }); }),
  dogs: lazy(() => [new P.Pet({ seed: 1, col: 0xe0913c, collar: 0xd8323a }), new P.Pet({ seed: 5, col: 0x7a4a2c, collar: 0x2f8fd8, scale: 1.12 }), new P.Pet({ seed: 9, col: 0xf0ece4, white: 0xffffff, collar: 0x3fa060, scale: 0.85, ear: 'point' })]), cat: lazy(() => new P.Pet({ cat: true, ear: 'cat', col: 0x8a8f9a, seed: 3 })),
  birds: lazy(() => [0x3f8fd8, 0xe05a4a, 0xf2b63c, 0x5aa85a, 0x9a6ad0].map((c) => P.bird(c))), clouds: lazy(() => [1, 2, 3, 4].map((i) => baked(S.cloud, i, 1.6))),
  glass: lazy(() => P.globeGlass()), base: lazy(() => P.globeBase('TINY TOWN')), base2: lazy(() => P.globeBase('MY TOWN')),
  roomG: lazy(() => baked(P.bedroom, 'girl')), roomG2: lazy(() => baked(P.bedroom, 'girl', { door: false, pics: [[-1.75, 1.75, 2]] })), roomB: lazy(() => baked(P.bedroom, 'boy')), desk: lazy(() => baked(P.desk)), desk2: lazy(() => baked(P.desk, { col: 0x8a5a38 })), cup: lazy(() => baked(P.pencilCup)), lampR: lazy(() => baked(P.deskLamp)), lampB: lazy(() => baked(P.deskLamp, 0x3a8ad0)), teddy: lazy(() => baked(P.teddy)), books: lazy(() => baked(P.books, 6, 5, 0.3)),
  chunk: lazy(() => { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const k = 0.82 + 0.3 * hash(Math.round(v.x * 40) + Math.round(v.y * 40) * 7 + Math.round(v.z * 40) * 13); p.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k); } g.computeVertexNormals(); return g; }),
};
// ---------- particles ----------
export class Flakes { // spheres in a box, deterministic
  constructor(n, box, o = {}) { this.n = n; this.box = box; this.o = { v: 1.0, r: [0.008, 0.024], sway: 0.25, up: false, seed: 1, near: null, ...o }; this.mesh = pointsMesh(n, o.mat ?? (Flakes.m ??= new Mat({ color: 0xffffff, rough: 0.9, sss: 1, sssColor: [0.8, 0.9, 1], emit: 0xd8e8ff, emitK: 0.18, mask: 1, flags: MF.flake }))); const R = rngOf(this.o.seed * 7 + 1); this.d = [...Array(n)].map(() => [R(), R(), R(), R(), R(), R()]); }
  set(t, slot, ox = 0, oy = 0, oz = 0, amt = 1, rs = 1) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0, [bx, by, bz] = this.box, o = this.o; for (let i = 0; i < this.n; i++) { const d = this.d[i]; const sp = o.v * (0.6 + 0.8 * d[3]); let y = d[1] * by + (o.up ? 1 : -1) * sp * t; y = ((y % by) + by) % by; const e = Math.min(1, Math.min(y, by - y) / (by * 0.06)); a[4 * i] = ox + (d[0] - 0.5) * bx + o.sway * Math.sin(t * (0.8 + d[4]) + d[5] * TAU); a[4 * i + 1] = oy + y; a[4 * i + 2] = oz + (d[2] - 0.5) * bz + o.sway * Math.cos(t * (0.7 + d[3]) + d[4] * TAU); a[4 * i + 3] = i / this.n < amt ? lerp(o.r[0], o.r[1], d[4] * d[4]) * e * rs + 1e-4 : 1e-5; } }
}
export class Burst { // ballistic snow burst
  constructor(n, o = {}) { this.o = { v: 3, r: [0.015, 0.06], g: 6, cone: 0.9, seed: 3, spread: 0.3, ...o }; this.n = n; this.mesh = pointsMesh(n, Flakes.m ??= new Mat({ color: 0xffffff, rough: 0.9, sss: 1, sssColor: [0.8, 0.9, 1], emit: 0xd8e8ff, emitK: 0.18, mask: 1, flags: MF.flake })); const R = rngOf(this.o.seed); this.d = [...Array(n)].map(() => [R() * TAU, R(), R(), R(), R() - 0.5, R() - 0.5]); }
  set(t, slot, t0, x, y, z) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0, o = this.o, u = t - t0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (u <= 0) { a[4 * i] = x; a[4 * i + 1] = y - 5; a[4 * i + 2] = z; a[4 * i + 3] = 1e-5; continue; } const s = o.v * (0.35 + 0.9 * d[1]), up = s * lerp(0.35, 1, d[2]), ho = s * o.cone * (1.1 - d[2] * 0.7), dr = (1 - Math.exp(-2.2 * u)) / 2.2; a[4 * i] = x + d[4] * o.spread + Math.cos(d[0]) * ho * dr; a[4 * i + 1] = Math.max(y - 0.02, y + up * dr - 0.5 * o.g * u * u * 0.55); a[4 * i + 2] = z + d[5] * o.spread + Math.sin(d[0]) * ho * dr; a[4 * i + 3] = lerp(o.r[0], o.r[1], d[3] * d[3]) * clamp(1.25 - u * 0.55, 0, 1) + 1e-5; } }
}
class Chunks { constructor(n, box, seed = 1, r = [0.03, 0.11]) { const R = rngOf(seed * 3 + 2); this.g = new THREE.Group(); this.L = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(A.chunk(), S.M.snowS()); m.scale.setScalar(lerp(r[0], r[1], R() ** 2)); this.g.add(m); this.L.push([m, (R() - 0.5) * box[0], R() * box[1], (R() - 0.5) * box[2], 0.25 + 0.7 * R(), R() * TAU, R()]); } } set(t, ox, oy, oz) { for (const [m, x, y, z, v, a, k] of this.L) { m.position.set(ox + x + 0.15 * Math.sin(t * 0.9 + a), oy + y + v * t, oz + z + 0.15 * Math.cos(t * 0.8 + a)); m.rotation.set(t * (k + 0.3), a + t * 0.8 * k, t * 0.6); } } }

// ---------- looks ----------
const dayEnv = (o = {}) => new Env({ sunDir: [0.36, 0.72, 0.58], sunAngle: 1.1, sunColor: [1.0, 0.86, 0.66], sunK: 3.5, zenith: [0.13, 0.42, 1.15], horizon: [0.72, 0.98, 1.35], ground: [0.55, 0.62, 0.74], hpow: 0.42, skyCam: 1.0, skyGI: 0.82, glow: [0.5, 0.34, 0.16], glowPow: 9, ambUp: [0.42, 0.56, 0.85], ambDn: [0.46, 0.48, 0.54], ambK: 0.48, fogColor: [0.74, 0.92, 1.2], fogDen: 0.0045, fogStart: 10, fogMax: 0.5, ...o });
const dayGrade = (o = {}) => new GradeP({ exposure: 0.8, contrast: 1.07, saturation: 1.2, vignette: 0.12, bloom: 0.07, sharpen: 0.45, look: 0.45, ...o });
const roomGrade = (o = {}) => new GradeP({ exposure: 0.95, contrast: 1.05, saturation: 1.14, vignette: 0.2, bloom: 0.1, sharpen: 0.45, look: 0.4, ...o });
const place = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const attach = (obj, M, off) => { obj.matrixAutoUpdate = false; obj.matrix.copy(M); if (off) obj.matrix.multiply(off); };
const TRS = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s));
// face presets
const F = { scream: { open: 1.3, pupil: 0.72, mOpen: 0.95, mWide: 0.62, mRound: 0.25, smile: -0.1, browY: 1.1, browA: 0.7, blush: 0.4 }, happy: { smile: 0.95, mOpen: 0.55, mWide: 0.75, squint: 0.35, browY: 0.5 }, calm: { smile: 0.55 }, determined: { browA: -0.9, browY: -0.15, smile: -0.05, mWide: 0.42, open: 0.86, lidA: -0.5 }, shock: { open: 1.32, pupil: 0.6, mOpen: 0.6, mWide: 0.35, mRound: 0.7, smile: 0, browY: 1.3, browA: 0.6 }, oops: { open: 1.15, pupil: 0.85, mOpen: 0.32, mWide: 0.85, smile: -0.25, browY: 0.8, browA: 1.1, teeth: 1, tongue: 0, sweat: 0.5 }, dead: { open: 0.62, smile: -0.12, mWide: 0.4, browY: -0.1 } };
const face = (n, o = {}) => ({ ...FACE, ...F[n], ...o }); const withBlink = (f, t, s = 0) => { f.open *= 1 - blink(t, s); return f; };
// ---------- clock tower face (drawn every frame in the midnight shot) ----------
export const CLOCK = { cv: null, id: -1, m: null, mat() { if (!this.m) { this.cv = createCanvas(512, 512); S.drawClock(this.cv.getContext('2d'), 512, 11, 58); this.id = texFromCanvas(this.cv, 1); this.m = new Mat({ color: 0xffffff, rough: 0.4, coat: 0.6, tex: this.id, emit: 0xfff2d8, emitK: 0.9 }); } return this.m; },
  set(h, m, s) { this.mat(); S.drawClock(this.cv.getContext('2d'), 512, h, m, { s }); texUpdate(this.id, this.cv); } };

// ================= helpers =================
const GY = 0.03;
const lw = (l) => w(l, 0) - 0.06; // shot cut just before a line starts
const cam = (st, p, t, fov = 40, roll = 0, lens = 0, focus = null) => { st.cam.pos.copy(p); st.cam.target.copy(t); st.cam.fov = fov; st.cam.roll = roll; st.cam.lens = lens; st.cam.focus = focus; };
const skyAt = (P, Tg, dist, up, side = 0) => { const f = V(Tg.x - P.x, 0, Tg.z - P.z).normalize(), r = V(-f.z, 0, f.x); return V(P.x + f.x * dist + r.x * side, P.y + up, P.z + f.z * dist + r.z * side); };
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z); // group.rotation.y so that +Z faces "to"
const mixYaw = (a, b, k) => { const d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * k; };
const headY = (c) => c.hipH + c.L.spine + 0.2 * (c.o.headK ?? 1);
const talk = (T, a, b) => (T > a && T < b ? Math.max(0, 0.5 * Math.sin(T * 19) + 0.35 * Math.sin(T * 31 + 1) + 0.25) : 0);
const sayK = (T, l) => talk(T, TL.lines[l].start, TL.lines[l].end);
function idle(p, T, s = 0, k = 1) { p.bend += 0.025 * k * Math.sin(T * 1.7 + s); p.headR += 0.05 * k * Math.sin(T * 1.3 + s); p.headY += 0.07 * k * Math.sin(T * 0.9 + s); p.hip += 0.006 * Math.sin(T * 2.2 + s); return p; }
const IK = (c, s, x, y, z, pole, thumb) => ({ ik: V(x, y, z), pole: pole ?? V(s * 0.7, -0.4, -0.4), thumb: thumb ?? V(0, 1, 0) });
// arm targets in group space (character faces +Z, its right hand is at -X)
const oathR = (c, k = 1) => { const sh = c.hipH + c.L.spine; return IK(c, -1, lerp(-0.2, -0.27, k), lerp(c.hipH - 0.02, sh + 0.33, k), lerp(0.05, 0.07, k), V(-0.9, lerp(-0.2, -0.55, k), -0.2), V(0.6, 0.3, 0.6)); };
const heartL = (c, k = 1) => { const sh = c.hipH + c.L.spine; return IK(c, 1, lerp(0.2, 0.06, k), lerp(c.hipH - 0.02, sh - 0.09, k), lerp(0.05, 0.17, k), V(0.8, -0.5, 0.1), V(0, 1, 0)); };
const hipHand = (c, s) => IK(c, s, s * 0.25, c.hipH + 0.05, -0.02, V(s * 1, 0.2, -0.6), V(0, 1, 0));
const restArm = (c, s, T = 0, ph = 0) => IK(c, s, s * 0.2, c.hipH - 0.04 + 0.01 * Math.sin(T * 2 + ph), 0.05);
const flexArm = (c, s, k = 1, T = 0) => { const sh = c.hipH + c.L.spine; return IK(c, s, lerp(s * 0.2, s * 0.34, k), lerp(c.hipH - 0.04, sh + 0.1 + 0.015 * Math.sin(T * 12), k), lerp(0.05, 0.06, k), V(s * 1, lerp(-0.5, -0.7, k), -0.1), V(0, 0, 1)); };
const fistsUp = (c, s, k = 1, T = 0) => { const sh = c.hipH + c.L.spine; return IK(c, s, lerp(s * 0.2, s * 0.3, k), lerp(c.hipH - 0.04, sh + 0.42 + 0.03 * Math.sin(T * 9 + s), k), lerp(0.05, 0.1, k), V(s * 1, -0.3, -0.3)); };
const meR = (c, k = 1) => { const sh = c.hipH + c.L.spine; return IK(c, -1, lerp(-0.2, -0.03, k), lerp(c.hipH - 0.04, sh - 0.08, k), lerp(0.05, 0.2, k), V(-0.9, -0.5, 0.1), V(0, 1, 0)); };
const hand = (curl = 0.35, sp = 0) => ({ curl, sp, rx: 0, ry: 0, rz: 0 });
// ================= fireworks =================
const FWC = { gold: 0xffc552, red: 0xff3448, pink: 0xff62c0, teal: 0x34ffd6, blue: 0x5290ff, green: 0x62ff6e, violet: 0xb870ff, white: 0xfff2dc, orange: 0xff8a2a };
const _fm = new Map(); const fwMat = (c, k = 9) => { const q = c + '_' + k; if (!_fm.has(q)) _fm.set(q, new Mat({ type: 'unlit', color: c, emit: c, emitK: k, flags: MF.noGI, mask: 1 })); return _fm.get(q); };
export class FW {
  constructor(o) {
    this.o = o = { n: 220, v: 10, k: 1.7, life: 2.0, rise: 0.75, size: 0.11, trail: 5, shape: 'sphere', seed: 1, light: 120, g: 1.6, ...o };
    o.from ??= o.c.clone().add(V(0.8, -13, 0.4));
    if (o.shape === 'fizzle') Object.assign(o, { n: 14, v: o.fv ?? 1.6, life: 0.7, size: o.fsize ?? 0.04, trail: 3, light: 0 });
    const R = rngOf(o.seed * 17 + 3); this.d = [];
    const nrm = o.face ? o.face.clone().normalize() : V(0, 0, 1), ax = V(0, 1, 0).cross(nrm).normalize(), ay = nrm.clone().cross(ax).normalize();
    for (let i = 0; i < o.n; i++) {
      let d;
      if (o.shape === 'heart') { const a = (i / o.n) * TAU, hx = 16 * Math.sin(a) ** 3, hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); d = ax.clone().multiplyScalar(hx / 17).addScaledVector(ay, hy / 17 + 0.15).addScaledVector(nrm, (R() - 0.5) * 0.08).multiplyScalar(0.97 + 0.06 * R()); }
      else if (o.shape === 'ring') { const a = (i / o.n) * TAU; d = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(ay, Math.sin(a) * 0.55).addScaledVector(nrm, Math.sin(a) * 0.5).multiplyScalar(0.96 + 0.08 * R()); }
      else { const y = 1 - 2 * (i + 0.5) / o.n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * 0.3; d = V(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(o.shape === 'fizzle' ? 0.3 + 0.7 * R() : 0.9 + 0.2 * R()); }
      this.d.push([d, R(), R(), R()]);
    }
    this.burst = pointsMesh(o.n * o.trail, fwMat(o.col, o.shape === 'fizzle' ? 1.6 : 9)); this.tw = o.col2 ? pointsMesh(o.n, fwMat(o.col2, 11)) : null;
    this.NR = 26; this.rocket = pointsMesh(this.NR, fwMat(o.shape === 'fizzle' ? 0xff9a40 : FWC.white, 7)); this.flash = pointsMesh(1, fwMat(0xffffff, 12));
  }
  add(root) { root.add(this.burst, this.rocket, this.flash); if (this.tw) root.add(this.tw); return this; }
  rocketPos(T) { const o = this.o, s = clamp((T - (o.t - o.rise)) / o.rise); const p = o.from.clone().lerp(o.c, o.shape === 'fizzle' ? E.out2(s) : E.out3(s)); p.x += 0.12 * Math.sin(T * 23 + o.seed); p.z += 0.12 * Math.cos(T * 19 + o.seed); return p; }
  set(T, slot) {
    const o = this.o, pk = (m) => (slot ? m.geometry.userData.pts.p1 : m.geometry.userData.pts.p0); const a = pk(this.burst), rk = pk(this.rocket), fl = pk(this.flash), tw = this.tw ? pk(this.tw) : null; const u = T - o.t, C = o.c;
    // rocket + falling sparks
    for (let j = 0; j < this.NR; j++) { const tj = T - j * 0.022; const on = tj > o.t - o.rise && tj < o.t; if (!on) { rk[4 * j] = C.x; rk[4 * j + 1] = -50; rk[4 * j + 2] = C.z; rk[4 * j + 3] = 1e-5; continue; } const p = this.rocketPos(tj), dt = T - tj, h = hash(j * 7.3 + Math.floor(tj * 45)); rk[4 * j] = p.x + (h - 0.5) * 0.25 * dt * 6; rk[4 * j + 1] = p.y - 2.2 * dt * dt - 0.5 * dt; rk[4 * j + 2] = p.z + (hash(j * 3.1 + Math.floor(tj * 45)) - 0.5) * 0.25 * dt * 6; rk[4 * j + 3] = (j === 0 ? 0.11 : 0.06 * (1 - j / this.NR)) * (o.shape === 'fizzle' ? (o.fsize ? o.fsize / 0.08 : 0.6) : 1) * (j === 0 ? 1 : 0.5 + h) + 1e-5; }
    // flash at the burst
    fl[0] = C.x; fl[1] = C.y; fl[2] = C.z; fl[3] = u > 0 && u < 0.14 && o.shape !== 'fizzle' ? 1.1 * (1 - u / 0.14) * (o.v / 10) + 1e-5 : 1e-5;
    // stars with trails
    const n = o.n, K = o.trail;
    for (let i = 0; i < n; i++) { const [d, r1, r2, r3] = this.d[i]; for (let j = 0; j < K; j++) { const q = 4 * (i * K + j), uj = u - j * 0.032; if (uj <= 0) { a[q] = C.x; a[q + 1] = -50; a[q + 2] = C.z; a[q + 3] = 1e-5; continue; } const life = o.life * (0.85 + 0.3 * r1); const s = o.v * (1 - Math.exp(-o.k * uj)) / o.k; a[q] = C.x + d.x * s; a[q + 1] = C.y + d.y * s - 0.5 * o.g * uj * uj; a[q + 2] = C.z + d.z * s; const f = clamp(1 - (uj / life) ** 2.2); a[q + 3] = o.size * (0.75 + 0.5 * r2) * (1 - j / K) ** 1.3 * f + 1e-5; }
      if (tw) { const uj = u; const life = o.life * (0.85 + 0.3 * r1) * 1.25; const s = o.v * (1 - Math.exp(-o.k * uj)) / o.k; const tk = uj > 0 && uj > life * 0.55 && uj < life && hash(i * 13.1 + Math.floor(T * 24)) > 0.55; tw[4 * i] = C.x + d.x * s * 1.02; tw[4 * i + 1] = C.y + d.y * s - 0.5 * o.g * uj * uj * 1.1; tw[4 * i + 2] = C.z + d.z * s * 1.02; tw[4 * i + 3] = tk ? o.size * 0.8 * (0.6 + 0.6 * r3) : 1e-5; } }
  }
  light(T) { const o = this.o, u = T - o.t; if (!o.light || u < 0 || u > o.life * 1.2) return null; return { pos: [o.c.x, o.c.y, o.c.z], radius: 2.5, color: o.col, k: o.light * Math.exp(-u * 2.6) * (u < 0.05 ? u / 0.05 : 1), range: 400 }; }
}
// a set of fireworks drawn and lit together
function fireworks(st, list) { const F = list.map((o) => new FW(o).add(st.root)); return { F, set(T, s) { for (const f of F) f.set(T, s); }, lights(T) { return F.map((f) => f.light(T)).filter(Boolean); }, glow(T) { let k = 0; for (const f of F) { const u = T - f.o.t; if (u > 0 && f.o.light) k += Math.exp(-u * 2.6) * (u < 0.05 ? u / 0.05 : 1); } return k; } }; }
// ================= looks =================
const duskEnv = (o = {}) => new Env({ sunDir: [-0.35, 0.16, -0.92], sunAngle: 2.2, sunColor: [1.0, 0.55, 0.32], sunK: 2.0, zenith: [0.1, 0.16, 0.46], horizon: [1.05, 0.58, 0.5], ground: [0.42, 0.4, 0.52], hpow: 0.5, skyCam: 1.0, skyGI: 0.8, glow: [0.9, 0.45, 0.2], glowPow: 5, ambUp: [0.42, 0.46, 0.78], ambDn: [0.5, 0.42, 0.46], ambK: 0.55, fogColor: [0.75, 0.55, 0.65], fogDen: 0.004, fogStart: 12, fogMax: 0.45, ...o });
const duskGrade = (o = {}) => new GradeP({ exposure: 0.95, contrast: 1.07, saturation: 1.22, vignette: 0.16, bloom: 0.12, sharpen: 0.45, look: 0.45, ...o });
const nightEnv = (o = {}) => new Env({ sunDir: [0.35, 0.55, 0.5], sunAngle: 1.6, sunColor: [0.55, 0.68, 1.0], sunK: 0.55, zenith: [0.018, 0.03, 0.1], horizon: [0.13, 0.11, 0.27], ground: [0.12, 0.12, 0.18], hpow: 0.5, skyCam: 1.0, skyGI: 0.7, glow: [0, 0, 0], glowPow: 8, ambUp: [0.3, 0.36, 0.62], ambDn: [0.24, 0.22, 0.3], ambK: 0.5, fogColor: [0.1, 0.1, 0.2], fogDen: 0.005, fogStart: 14, fogMax: 0.55, ...o });
const nightGrade = (o = {}) => new GradeP({ exposure: 1.3, contrast: 1.08, saturation: 1.25, vignette: 0.2, bloom: 0.2, sharpen: 0.45, look: 0.4, ...o });
const lampLights = (P, n = 4, k = 1.4) => { const L = A.town().userData.lamps.slice().sort((a, b) => a.distanceTo(P) - b.distanceTo(P)).slice(0, n); return L.map((q) => ({ pos: [q.x, q.y - 0.15, q.z], radius: 0.2, color: 0xffc27a, k, range: 22 })); };
// crowd on the night street (everyone faces -Z = towards the clock tower)
const CROWD = { leo: [0.0, 8.2], dad: [-1.15, 8.05], lady: [1.05, 8.35], kid2: [0.62, 9.35], mia: [-0.62, 9.45], old: [2.0, 7.4], granny: [2.65, 7.9], man: [-2.1, 7.2], girl3: [-2.7, 8.0] };
const posOf = (k) => V(CROWD[k][0], GY, CROWD[k][1]);
function crowd(st, keys) { const C = {}; for (const k of keys) { C[k] = A[k](); st.root.add(C[k].group); } return C; }
// generic crowd member: stands, looks at a point (world), breathes; o.p = pose to start from
function lookPose(c, T, look, s = 0, o = {}) { const P = c.group.position; const p = o.p ?? pose({ face: withBlink(face(o.f ?? 'calm', o.fo ?? {}), T + s, s) }); const yaw = yawTo(P, look) - c.group.rotation.y; const hy = P.y + headY(c); const pit = Math.atan2(look.y - hy, Math.hypot(look.x - P.x, look.z - P.z)); p.headY += clamp(yaw, -1.1, 1.1) * 0.75; p.twist += clamp(yaw, -1.1, 1.1) * 0.25; p.headP += clamp(-pit, -0.6, 0.4) * 0.8; if (!o.keepArms) { p.aL = restArm(c, 1, T, s); p.aR = restArm(c, -1, T, s + 1); } idle(p, T, s, o.idle ?? 1); return p; }
function placeCrowd(C, rotY = PI) { for (const k in C) { C[k].group.position.copy(posOf(k)); C[k].group.rotation.y = rotY; } }

// ================= shared night street (hook + end) =================
const ALLC = ['leo', 'dad', 'lady', 'kid2', 'mia', 'old', 'granny', 'man', 'girl3'];
const HK = { P0: V(0.34, 0.74, 5.7), P1: V(0.27, 0.8, 6.02), T0: V(0.04, 1.02, 8.2) };
const hookB1 = () => ({ c: skyAt(HK.P0, HK.T0, 40, 13.5, -4.5), col: FWC.gold, col2: FWC.white, v: 11, seed: 1 });
function streetBuild(st) { st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, 0); C.leo.group.rotation.y = PI; for (const k of ALLC) C[k].gravity = 1; return C; }
function crowdWatch(C, T, s, look, skip = []) { let i = 0; for (const k of ALLC) { i++; if (k === 'leo' || skip.includes(k)) continue; const c = C[k]; const p = lookPose(c, T, look, i * 1.7, { f: 'happy', fo: { mOpen: 0.35 + 0.15 * Math.sin(T * 3 + i), squint: 0.2 } }); c.apply(p, s, T, DT); } }
function leoOath(leo, T, o = {}) { const k = o.k ?? 1; const p = pose({ face: withBlink(face('happy', { smile: 0.9, mOpen: 0.18 + 0.55 * (o.talk ?? 0), browY: 0.45 + (o.brow ?? 0), squint: 0.15 }), T + 0.4, 0) }); p.aR = oathR(leo, k); p.aL = heartL(leo, k); p.hR = hand(lerp(0.35, 0.04, k), lerp(0, 0.7, k)); p.hL = hand(lerp(0.35, 0.12, k), 0.2); idle(p, T, 0.3, 0.8); p.headR += 0.06 * Math.sin(T * 1.1); p.bend -= 0.03 * k; return p; }

// ================= SHOTS =================
export const SHOTS = [
  // 0 HOOK: Leo swears an oath on the night street, a rocket is already climbing behind him – boom at 0.42 s, more on "truth" and "off"
  { name: 'hook', t0: 0, t1: () => lw(1), spp: 8,
    build(st) {
      const C = streetBuild(st), leo = C.leo; const fw = fireworks(st, [{ ...hookB1(), t: 0.1 }, { c: skyAt(HK.P0, HK.T0, 44, 16, 6), col: FWC.teal, col2: FWC.white, v: 10, t: w(0, 8) + 0.06, seed: 2 }, { c: skyAt(HK.P0, HK.T0, 48, 11.5, 1.5), col: FWC.red, v: 8, n: 180, t: w(0, 11) + 0.02, seed: 3 }]); const base = lampLights(V(0, 1, 7));
      const tc = w(0, 6) - 0.04;
      return (T, s) => { const u = smooth(0, lw(1), T); cam(st, HK.P0.clone().lerp(HK.P1, u), HK.T0, 40 - 4 * E.out3(smooth(w(0, 8), w(0, 8) + 0.25, T)), 0.03 * Math.sin(T * 0.9), 0.012, V(0.04, 1.0, 8.2)); void tc;
        const p = leoOath(leo, T, { talk: sayK(T, 0), brow: 0.25 * smooth(w(0, 8) - 0.1, w(0, 8) + 0.1, T) }); for (const tb of [0.1, w(0, 8) + 0.06]) { p.bend -= 0.05 * hit(T, tb, 4, 6); p.headP -= 0.06 * hit(T, tb, 4, 6); } leo.apply(p, s, T, DT);
        crowdWatch(C, T, s, fw.F[T < w(0, 8) ? 0 : 1].o.c); fw.set(T, s); const g = fw.glow(T); st.env.lights = [...base, ...fw.lights(T), { pos: [0.5, 6, 1], radius: 1.5, color: 0xffe0b0, k: 6 * g, range: 60 }]; }; } },

  // 1 COOKIE (dusk): Mom, hands on hips, asks. Leo points at himself – boom over the roofs
  { name: 'cookie', t0: () => lw(1), t1: () => lw(2), spp: 8,
    build(st) {
      st.env = duskEnv(); st.grade = duskGrade(); const leo = A.leo(), mom = A.lady(); st.root.add(A.town(), leo.group, mom.group); const L = V(-2.78, GY, 0.55), M = V(-2.0, GY, 0.75); const P0 = V(-2.33, 0.88, 4.05), P1 = V(-2.42, 0.9, 3.8), TG = V(-2.4, 1.0, 0.65); const tb = w(1, 7) + 0.04, tme = w(1, 6);
      const fw = fireworks(st, [{ c: skyAt(P0, TG, 36, 12.5, -2.5), from: null, col: FWC.pink, col2: FWC.gold, v: 10, t: tb, seed: 11 }]); const base = lampLights(V(-2.4, 1, 0.6), 3, 0.6);
      return (T, s) => { const u = smooth(lw(1), lw(2), T); cam(st, P0.clone().lerp(P1, u), TG, 40, 0, 0.01, V(-2.4, 1.0, 0.65));
        leo.group.position.copy(L); leo.group.rotation.y = mixYaw(yawTo(L, M), yawTo(L, P0), 0.35); mom.group.position.copy(M); mom.group.rotation.y = mixYaw(yawTo(M, L), yawTo(M, P0), 0.45);
        const kb = smooth(tb, tb + 0.12, T), up = smooth(tb - 0.05, tb + 0.2, T) * (1 - smooth(tb + 0.7, tb + 1.0, T));
        { const km = smooth(tme - 0.25, tme + 0.05, T); const p = pose({ face: withBlink(face(kb > 0.5 ? 'happy' : 'oops', kb > 0.5 ? { smile: 0.8, mOpen: 0.3, squint: 0.4, browY: 0.3 } : { sweat: 0.6 * smooth(lw(1), tme, T), lx: 0.3, ly: -0.1 }), T + 1.1, 2) }); p.aR = km > 0 ? meR(leo, km) : restArm(leo, -1, T); p.hR = hand(lerp(0.35, 0.85, km), 0); p.aL = restArm(leo, 1, T, 1); p.headP += -0.45 * up + 0.08 * (1 - km) * (1 - kb); p.headY += 0.25 * (1 - kb); p.shrug = 0.5 * km * (1 - kb); idle(p, T, 2); p.bend -= 0.05 * hit(T, tb, 4, 6); leo.apply(p, s, T, DT); }
        { const tk = talk(T, w(1, 0), w(1, 6)); const p = pose({ face: withBlink(face(kb > 0.5 ? 'shock' : 'determined', kb > 0.5 ? { mOpen: 0.5, browY: 1.0 } : { mOpen: 0.1 + 0.55 * tk, smile: -0.35, browA: -0.7 }), T + 0.5, 5) }); const hk = 1 - smooth(tb + 0.15, tb + 0.5, T); p.aL = hk > 0.01 ? hipHand(mom, 1) : restArm(mom, 1, T); p.aR = hk > 0.01 ? hipHand(mom, -1) : restArm(mom, -1, T, 1); if (hk < 1) { p.aL = blendObj(restArm(mom, 1, T), hipHand(mom, 1), hk); p.aR = blendObj(restArm(mom, -1, T), hipHand(mom, -1), hk); } p.hL = p.hR = hand(0.6, 0); p.bend += 0.06 * (1 - kb) + 0.05 * Math.sin(T * 7) * tk; p.headP += -0.4 * up; p.headR += 0.1 * Math.sin(T * 4) * tk; idle(p, T, 5); mom.apply(p, s, T, DT); }
        fw.set(T, s); st.env.lights = [...base, ...fw.lights(T)]; }; } },

  // 2 GRANDPA (dusk): hand on heart, "you're beautiful" – a HEART-shaped firework, then two more for "every single morning"
  { name: 'grandpa', t0: () => lw(2), t1: () => lw(3), spp: 8,
    build(st) {
      st.env = duskEnv({ sunK: 1.7 }); st.grade = duskGrade(); const gp = A.old(), gm = A.granny(); st.root.add(A.town(), gp.group, gm.group); const G = V(-3.55, GY, 11.15), N = V(-2.88, GY, 11.78); const P0 = V(-5.35, 0.72, 13.75), P1 = V(-5.22, 0.74, 13.5), TG = V(-3.25, 1.28, 11.45); const tb = w(2, 5) + 0.04;
      const fw = fireworks(st, [{ c: skyAt(P0, TG, 36, 13.5, 0.5), col: FWC.pink, v: 9, n: 200, k: 1.5, shape: 'heart', face: V(P0.x - TG.x, 0, P0.z - TG.z), t: tb, seed: 21, trail: 4 }, { c: skyAt(P0, TG, 40, 15.5, -7), col: FWC.gold, col2: FWC.white, v: 9, t: w(2, 6) + 0.02, seed: 22 }, { c: skyAt(P0, TG, 42, 11.5, 7), col: FWC.violet, v: 8, n: 170, t: w(2, 8) + 0.02, seed: 23, shape: 'ring', face: V(0.3, 0.5, 1) }]); const base = lampLights(V(-3, 1, 11), 3, 0.6);
      return (T, s) => { const u = smooth(lw(2), lw(3), T); cam(st, P0.clone().lerp(P1, u), TG, 44, -0.02, 0.008, V(-3.2, 1.0, 11.45));
        gp.group.position.copy(G); gp.group.rotation.y = mixYaw(yawTo(G, N), yawTo(G, P0), 0.4); gm.group.position.copy(N); gm.group.rotation.y = mixYaw(yawTo(N, G), yawTo(N, P0), lerp(0.4, 0.75, smooth(tb, tb + 0.4, T)));
        const kb = smooth(tb, tb + 0.15, T), up = smooth(tb - 0.05, tb + 0.25, T) * (1 - smooth(w(2, 8) + 0.5, w(2, 8) + 0.9, T));
        { const tk = talk(T, w(2, 0) + 0.1, w(2, 5)); const hk = smooth(lw(2), lw(2) + 0.35, T); const p = pose({ face: withBlink(face('happy', { smile: 0.75, mOpen: 0.12 + 0.5 * tk, squint: 0.3, browY: 0.35 }), T + 0.2, 7) }); p.aL = blendObj(restArm(gp, 1, T), heartL(gp, 1), hk); p.hL = hand(0.15, 0.2); p.aR = restArm(gp, -1, T, 2); p.headP += -0.4 * up + 0.05; p.headY += -0.2 * (1 - kb); p.bend += 0.05; idle(p, T, 7); gp.apply(p, s, T, DT); }
        { const p = pose({ face: withBlink(face('happy', { smile: lerp(0.6, 1.0, kb), mOpen: 0.15 + 0.45 * kb, squint: 0.45 * kb, blush: lerp(0.6, 1.4, smooth(w(2, 3), w(2, 4) + 0.2, T)), browY: 0.4 }), T + 0.9, 9) }); const ck = smooth(w(2, 2), w(2, 4), T); const sh = gm.hipH + gm.L.spine; p.aL = blendObj(restArm(gm, 1, T), IK(gm, 1, 0.07, sh - 0.12, 0.16, V(0.8, -0.5, 0)), ck); p.aR = blendObj(restArm(gm, -1, T), IK(gm, -1, -0.07, sh - 0.12, 0.16, V(-0.8, -0.5, 0)), ck); p.hL = p.hR = hand(0.5, 0); p.headR += 0.18 * ck; p.headP += -0.35 * up; p.twist += 0.1 * Math.sin(T * 5) * ck; idle(p, T, 9); gm.apply(p, s, T, DT); }
        fw.set(T, s); st.env.lights = [...base, ...fw.lights(T)]; }; } },

  // 3 SINGER (dusk): Leo sings terribly, the neighbour winces, then forces a smile – both look up: nothing
  { name: 'singer', t0: () => lw(3), t1: () => lw(4), spp: 8,
    build(st) {
      st.env = duskEnv(); st.grade = duskGrade(); const leo = A.leo(), man = A.man(); st.root.add(A.town(), leo.group, man.group); const L = V(2.5, GY, -4.1), M = V(3.75, GY, -5.15); const P0 = V(1.05, 0.88, -1.72), P1 = V(1.22, 0.9, -2.02), TG = V(3.2, 1.02, -4.75); const te = TL.lines[3].end; const base = lampLights(V(3, 1, -4.5), 3, 0.6);
      return (T, s) => { const u = smooth(lw(3), lw(4), T); cam(st, P0.clone().lerp(P1, u), TG, 38, 0.02, 0.01, V(3.2, 1.0, -4.7));
        leo.group.position.copy(L); leo.group.rotation.y = mixYaw(yawTo(L, M), yawTo(L, P0), 0.55); man.group.position.copy(M); man.group.rotation.y = mixYaw(yawTo(M, L), yawTo(M, P0), 0.35);
        const up = smooth(te + 0.05, te + 0.35, T); const sing = 1 - smooth(te - 0.1, te + 0.15, T);
        { const p = pose({ face: withBlink(face('happy', { mOpen: sing * (0.55 + 0.4 * Math.abs(Math.sin(T * 6.5))), mRound: 0.4 * sing, squint: 0.85 * sing, browY: 0.9 * sing, smile: 0.4 }), T + 0.3, 3) }); const wv = Math.sin(T * 3.2); p.aL = { out: lerp(0.3, 1.25 + 0.12 * wv, sing), fwd: lerp(0.06, 0.55, sing), bend: 0.35, tw: 0 }; p.aR = { out: lerp(0.3, 1.25 - 0.12 * wv, sing), fwd: lerp(0.06, 0.55, sing), bend: 0.35, tw: 0 }; p.hL = p.hR = hand(0.1, 0.9 * sing); p.headP += -0.3 * sing + 0.08 * Math.sin(T * 6.5) * sing - 0.45 * up; p.headR += 0.15 * wv * sing; p.side += 0.03 * wv * sing; p.bend -= 0.08 * sing; idle(p, T, 3); leo.apply(p, s, T, DT); }
        { const tk = talk(T, w(3, 3) + 0.05, te); const fk = smooth(w(3, 2), w(3, 3), T); const p = pose({ face: withBlink(face(fk > 0.5 ? 'happy' : 'oops', fk > 0.5 ? { smile: 0.95, mOpen: 0.2 + 0.4 * tk, squint: 0.1, browY: 0.9, sweat: 0.7 } : { squint: 0.8, smile: -0.4, mWide: 0.8, browA: 0.9 }), T + 0.7, 4) }); const sh = man.hipH + man.L.spine; const pk = fk * (1 - 0.6 * up); p.aL = blendObj(restArm(man, 1, T), IK(man, 1, 0.3, sh - 0.05, 0.22, V(0.9, -0.6, -0.2), V(0, 1, 0)), pk); p.aR = blendObj(restArm(man, -1, T), IK(man, -1, -0.3, sh - 0.05, 0.22, V(-0.9, -0.6, -0.2), V(0, 1, 0)), pk); p.hL = p.hR = hand(0.1, 0.8 * pk); p.shrug = 0.3 * pk; p.headP += -0.5 * up + 0.08 * Math.sin(T * 9) * tk; p.bend -= 0.1 * (1 - fk) * sing; p.headY += 0.2 * (1 - fk); idle(p, T, 4); man.apply(p, s, T, DT); }
        st.env.lights = base; }; } },

  // 4 NOTHING (dusk): close on the neighbour – frozen grin, sweat, eyes darting. Behind him one sad little fizzle
  { name: 'nothing', t0: () => lw(4), t1: () => lw(5), spp: 8,
    build(st) {
      st.env = duskEnv(); st.grade = duskGrade(); const man = A.man(); st.root.add(A.town(), man.group); const M = V(3.75, GY, -5.15); const P0 = V(2.55, 0.82, -3.5), P1 = V(2.65, 0.85, -3.65), TG = V(3.78, 1.25, -5.2); const tf = w(4, 1) + 0.1;
      const hy = M.y + headY(man); const c = V(M.x + 0.08, hy + 0.62, M.z + 0.15); const fw = fireworks(st, [{ c, from: V(M.x + 0.05, hy + 0.15, M.z + 0.2), col: 0xb0a090, shape: 'fizzle', fv: 0.6, fsize: 0.014, rise: 0.45, t: tf, seed: 31 }]);
      return (T, s) => { const u = smooth(lw(4), lw(5), T); cam(st, P0.clone().lerp(P1, u), TG, 42, 0, 0.008, V(3.78, 1.12, -5.2));
        man.group.position.copy(M); man.group.rotation.y = yawTo(M, V(2.5, 0, -4.1)) + 0.75;
        const dart = Math.sin(T * 5.5) > 0 ? 1 : -1; const look = smooth(tf + 0.2, tf + 0.4, T); const p = pose({ face: withBlink(face('happy', { smile: 1.0, mOpen: 0.22, mWide: 0.95, teeth: 1, browY: 0.9, browA: 0.6, sweat: 1, lx: lerp(0.45 * dart, -0.4, look), ly: lerp(0.15, 0.3, look) }), T + 0.2, 4) }); const sh = man.hipH + man.L.spine; p.aL = IK(man, 1, 0.3, sh - 0.12, 0.18, V(0.9, -0.6, -0.2)); p.aR = IK(man, -1, -0.3, sh - 0.12, 0.18, V(-0.9, -0.6, -0.2)); p.hL = p.hR = hand(0.15, 0.6); p.shrug = 0.35 + 0.05 * Math.sin(T * 8); p.headR += 0.06 * Math.sin(T * 2); p.headY += -0.15 * look; idle(p, T, 4, 0.6); man.apply(p, s, T, DT);
        fw.set(T, s); st.env.lights = lampLights(V(3.7, 1, -5), 2, 0.6); }; } },

  // 5 EVE (night): crane down onto the whole town waiting in the street – nobody bought a single firework
  { name: 'eve', t0: () => lw(5), t1: () => lw(6), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const base = lampLights(V(0, 1, 8), 5, 1.6);
      return (T, s) => { const u = E.io2(smooth(lw(5), lw(6), T)); cam(st, V(0.45, 0.62, 3.4).lerp(V(0.3, 0.78, 4.4), u), V(0.0, 1.75, 9.0), 46, 0.03 - 0.04 * u, 0.004, V(0, 1, 8.4));
        let i = 0; for (const k of ALLC) { i++; const c = C[k]; const look = V(0, 9.4, -25); const p = lookPose(c, T, k === 'leo' || k === 'kid2' ? V(c.group.position.x + 0.4, 2.5, c.group.position.z - 4) : look, i * 1.3, { f: 'calm', fo: { smile: 0.4 } }); c.apply(p, s, T, DT); }
        st.env.lights = base; }; } },

  // 6 MIDNIGHT (night): over the heads of the crowd, the clock tower ticks to 12:00
  { name: 'midnight', t0: () => lw(6), t1: () => lw(7), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade({ exposure: 1.4 }); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const t12 = w(6, 1); const base = lampLights(V(0, 1, 9), 4, 1.6);
      return (T, s) => { const u = smooth(lw(6), lw(7), T); cam(st, V(0.7, 1.0, 12.6).lerp(V(0.62, 1.12, 12.25), u), V(0.0, 9.0, -25.0), 22, 0, 0.004, V(0, 9.4, -25.1));
        const sec = clamp(60 - (t12 - T), 50, 60); const tick = Math.floor(sec) + E.out3(clamp((sec % 1) / 0.12)); const H = sec >= 60 ? 12 : 11, Mi = sec >= 60 ? 0 : 59; CLOCK.set(H, Mi + (sec >= 60 ? 0 : 0), tick >= 60 ? 0 : tick);
        let i = 0; for (const k of ALLC) { i++; const c = C[k]; const p = lookPose(c, T, V(0, 9.4, -25.1), i * 1.3, { f: 'calm' }); c.apply(p, s, T, DT); }
        st.env.lights = base; }; } },

  // 7 LEO (night): eyes shut, fists up – "I'm scared of the dark!" – BOOM behind him, he opens his eyes and grins
  { name: 'leo', t0: () => lw(7), t1: () => lw(8), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const leo = C.leo; const P0 = V(0.3, 0.66, 6.05), P1 = V(0.22, 0.71, 6.28), TG = V(0.03, 1.02, 8.2); const tb = w(7, 5) + 0.02;
      const fw = fireworks(st, [{ c: skyAt(P0, TG, 40, 15, -1.5), col: FWC.gold, col2: FWC.white, v: 13, n: 260, t: tb, seed: 41 }, { c: skyAt(P0, TG, 46, 12, 7), col: FWC.blue, v: 9, n: 180, t: tb + 0.35, seed: 42 }]); const base = lampLights(V(0, 1, 8), 4, 1.4);
      return (T, s) => { const u = smooth(lw(7), lw(8), T); cam(st, P0.clone().lerp(P1, u), TG, 36, 0.02, 0.012, V(0.03, 1.0, 8.2));
        const kb = smooth(tb + 0.05, tb + 0.25, T), sh = 1 - kb; const tk = sayK(T, 7) * sh; const rise = smooth(lw(7), lw(7) + 0.3, T);
        const p = pose({ face: withBlink(face(kb > 0.5 ? 'happy' : 'scream', kb > 0.5 ? { mOpen: 0.6, smile: 1, squint: 0.2, browY: 0.8, pupil: 1.1 } : { open: 0.05, mOpen: 0.45 + 0.5 * tk, browY: 0.5, browA: 0.8, pupil: 1 }), T + 3, 1) }); p.aL = blendObj(restArm(leo, 1, T), fistsUp(leo, 1, 1, T), rise * sh + 0.15 * kb); p.aR = blendObj(restArm(leo, -1, T), fistsUp(leo, -1, 1, T), rise * sh + 0.15 * kb); p.hL = p.hR = hand(lerp(0.4, 0.95, sh), 0); p.headP += -0.2 * sh + 0.05 * Math.sin(T * 14) * tk - 0.15 * kb; p.bend += -0.1 * sh * rise; p.y = 0.03 * Math.abs(Math.sin(T * 7)) * tk; p.bend -= 0.06 * hit(T, tb, 4, 6); idle(p, T, 1); leo.apply(p, s, T, DT);
        crowdWatch(C, T, s, V(0, headY(leo) + 0.1, 8.2)); fw.set(T, s); const g = fw.glow(T); st.env.lights = [...base, ...fw.lights(T), { pos: [0.4, 5, 2], radius: 1.5, color: 0xffd6a0, k: 7 * g, range: 60 }]; }; } },

  // 8 GIRL (night): hands clasped, sheepish shrug – "I cheat at every board game" – BOOM, she giggles
  { name: 'girl', t0: () => lw(8), t1: () => lw(9), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); C.lady.group.position.set(1.75, GY, 8.75); C.leo.group.position.set(-0.35, GY, 8.2); const g2 = C.kid2; const P0 = V(0.98, 0.6, 7.5), P1 = V(0.92, 0.64, 7.68), TG = V(0.62, 0.92, 9.35); const tb = w(8, 6) + 0.02;
      const fw = fireworks(st, [{ c: skyAt(P0, TG, 40, 14, 2), col: FWC.green, col2: FWC.teal, v: 11, t: tb, seed: 51 }, { c: skyAt(P0, TG, 44, 11, -6), col: FWC.pink, v: 9, n: 170, t: tb + 0.28, seed: 52 }]); const base = lampLights(V(0.6, 1, 9), 4, 1.4);
      return (T, s) => { const u = smooth(lw(8), lw(9), T); cam(st, P0.clone().lerp(P1, u), TG, 34, -0.02, 0.012, V(0.62, 0.92, 9.35));
        const kb = smooth(tb + 0.05, tb + 0.25, T); const tk = sayK(T, 8) * (1 - kb); const sh = g2.hipH + g2.L.spine;
        const p = pose({ face: withBlink(face(kb > 0.5 ? 'happy' : 'oops', kb > 0.5 ? { mOpen: 0.55, smile: 1, squint: 0.6, browY: 0.5, blush: 1 } : { mOpen: 0.12 + 0.45 * tk, smile: 0.2, browA: 0.9, browY: 0.6, lx: 0.3 * Math.sin(T * 2), blush: 0.9 }), T + 2, 6) }); const ck = smooth(lw(8), lw(8) + 0.3, T) * (1 - 0.7 * kb); p.aL = blendObj(restArm(g2, 1, T), IK(g2, 1, 0.06, g2.hipH + 0.06, 0.16, V(0.8, -0.3, -0.2)), ck); p.aR = blendObj(restArm(g2, -1, T), IK(g2, -1, -0.06, g2.hipH + 0.06, 0.16, V(-0.8, -0.3, -0.2)), ck); p.hL = p.hR = hand(0.55, 0); if (kb > 0) { p.aL = blendObj(p.aL, { out: 0.5, fwd: 0.2, bend: 0.5, tw: 0 }, kb); p.aR = blendObj(p.aR, { out: 0.5, fwd: 0.2, bend: 0.5, tw: 0 }, kb); } p.shrug = 0.45 * (1 - kb) * smooth(w(8, 3), w(8, 4), T); p.twist += 0.18 * Math.sin(T * 3.4) * (1 - kb); p.headR += 0.15 * Math.sin(T * 3.4 + 1) + 0.1 * kb * Math.sin(T * 14); p.headP += 0.1 * (1 - kb) - 0.1 * kb; p.y = 0.025 * kb * Math.abs(Math.sin(T * 12)); idle(p, T, 6); g2.apply(p, s, T, DT); void sh;
        crowdWatch(C, T, s, V(0.62, headY(g2), 9.35), ['kid2']); C.leo.apply(lookPose(C.leo, T, V(0.62, headY(g2), 9.35), 0.3, { f: 'happy' }), s, T, DT); fw.set(T, s); const g = fw.glow(T); st.env.lights = [...base, ...fw.lights(T), { pos: [1.0, 5, 3], radius: 1.5, color: 0xd0ffe8, k: 6 * g, range: 60 }]; }; } },

  // 9 SKY (night): from inside the crowd, looking up past the clock tower – the whole sky explodes
  { name: 'sky', t0: () => lw(9), t1: () => lw(10), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const t0 = lw(9), t1 = lw(10); const R = rngOf(77); const cols = [FWC.gold, FWC.red, FWC.teal, FWC.pink, FWC.blue, FWC.green, FWC.violet, FWC.orange, FWC.white];
      const L = []; for (let i = 0; i < 15; i++) { const t = t0 - 0.35 + (i / 15) * (t1 - t0 + 0.5) + 0.08 * R(); L.push({ c: V(lerp(-15, 15, R()), lerp(13, 24, R()), lerp(-34, -14, R())), col: cols[i % 9], col2: i % 3 === 0 ? FWC.white : undefined, v: lerp(8, 13, R()), n: 200, t, seed: 60 + i, shape: i % 5 === 3 ? 'ring' : 'sphere', face: V(R() - 0.5, R(), 1), light: 60 }); } const fw = fireworks(st, L); const base = lampLights(V(0, 1, 9), 4, 1.2);
      return (T, s) => { const u = smooth(t0, t1, T); cam(st, V(0.1, 1.25, 10.7).lerp(V(0.05, 1.4, 10.45), u), V(0.0, 11.5 + 0.8 * u, -14), 58, 0.04 - 0.06 * u, 0, null);
        let i = 0; for (const k of ALLC) { i++; const c = C[k]; const p = lookPose(c, T, V(0, 16, -24), i * 1.3, { f: 'happy', fo: { mOpen: 0.5, squint: 0.15 } }); if (i % 3 === 0) { p.aL = fistsUp(c, 1, 0.8 * smooth(t0, t0 + 0.4, T), T); } c.apply(p, s, T, DT); }
        fw.set(T, s); st.env.lights = [...base, ...fw.lights(T)]; }; } },

  // 10 DAD (night): flexing proudly – "this year I'll finally go to the gym" – the last fireworks die away, one rocket climbs...
  { name: 'dad', t0: () => lw(10), t1: () => lw(11), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const dad = C.dad; const P0 = V(-0.92, 0.8, 5.72), P1 = V(-1.0, 0.86, 5.95), TG = V(-1.15, 1.12, 8.05); const t0 = lw(10), t1 = lw(11), tf = w(10, 3);
      const fw = fireworks(st, [{ c: skyAt(P0, TG, 44, 14, 6), col: FWC.red, v: 10, t: t0 - 0.2, seed: 71 }, { c: skyAt(P0, TG, 48, 17, -7), col: FWC.gold, col2: FWC.white, v: 11, t: t0 + 0.35, seed: 72 }, { c: skyAt(P0, TG, 46, 12, 1), col: FWC.violet, v: 8, n: 160, t: t0 + 0.95, seed: 73 }]); const base = lampLights(V(-1, 1, 8), 4, 1.4);
      return (T, s) => { const u = smooth(t0, t1, T); cam(st, P0.clone().lerp(P1, u), TG, 38, 0, 0.01, V(-1.15, 1.1, 8.05));
        const fk = smooth(tf - 0.1, tf + 0.35, T); const tk = talk(T, w(10, 3), TL.lines[10].end); const p = pose({ face: withBlink(face('happy', { smile: 0.95, mOpen: 0.12 + 0.5 * tk, squint: 0.35, browY: 0.5 + 0.3 * fk, browA: -0.2 }), T + 0.6, 8) }); p.aL = blendObj(restArm(dad, 1, T), flexArm(dad, 1, 1, T), fk); p.aR = blendObj(restArm(dad, -1, T), flexArm(dad, -1, 1, T + 0.4), fk); p.hL = p.hR = hand(lerp(0.35, 1.0, fk), 0); p.bend -= 0.08 * fk; p.headP -= 0.1 * fk; p.headR += 0.12 * Math.sin(T * 2.4) * fk; p.twist += 0.1 * Math.sin(T * 2.4) * fk; idle(p, T, 8); dad.apply(p, s, T, DT);
        crowdWatch(C, T, s, V(-1.15, headY(dad) + 0.1, 8.05), ['dad']); C.leo.apply(lookPose(C.leo, T, V(-1.15, headY(dad), 8.05), 0.3, { f: 'calm', fo: { smile: 0.5 } }), s, T, DT); fw.set(T, s); st.env.lights = [...base, ...fw.lights(T)]; }; } },

  // 11 DARK (night): the rocket fizzles with a sad pop, the stick drops onto Dad's head. Everybody stares at Dad
  { name: 'dark', t0: () => lw(11), t1: () => lw(12), spp: 8,
    build(st) {
      st.env = nightEnv(); st.grade = nightGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); placeCrowd(C, PI); const dad = C.dad; const t0 = lw(11), t1 = lw(12); const D = posOf('dad'); const tf = t0 + 0.14; const top = V(D.x - 0.05, 3.3, D.z + 0.25);
      const fw = fireworks(st, [{ c: top, from: V(D.x - 0.3, 0.6, D.z + 6), col: 0xa89880, shape: 'fizzle', rise: 0.8, t: tf, seed: 81 }]);
      const stick = new THREE.Group(); S.add(stick, new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), S.M.wood(0x8a5a30), 0, -0.2, 0); S.add(stick, S.roundCyl(0.045, 0.2, 0.01), S.M.paint(0xd8323a), 0, 0.18, 0); S.add(stick, new THREE.ConeGeometry(0.048, 0.08, 16), S.M.paint(0x2a2a30), 0, 0.32, 0); const sm = bake(stick); st.root.add(sm); const base = lampLights(V(-1, 1, 8), 4, 1.4);
      return (T, s) => { const u = smooth(t0, t1, T); cam(st, V(-0.55, 1.0, 4.65).lerp(V(-0.62, 1.04, 4.52), u), V(-1.12, 1.38, 8.4), 46, 0, 0.006, V(-1.15, 1.3, 8.05));
        const hy = D.y + headY(dad) + 0.2; const tl = tf + Math.sqrt(2 * (top.y - hy) / 9.8); const tb = tl;
        { const q = clamp(T - tf, 0, 9); let y = top.y - 0.5 * 9.8 * q * q, x = top.x, z = top.z, rx = 0.3 + q * 4, rz = 0.2; if (T > tl) { const v = T - tl; y = hy + 1.2 * v - 4.9 * v * v; x = top.x + 0.9 * v; z = top.z + 0.5 * v; rx = 0.3 + (tl - tf) * 4 + v * 14; if (y < GY + 0.03) { y = GY + 0.02; rx = PI / 2; } } place(sm, x, y, z, rx, 0.6, rz); }
        const kb = smooth(tb, tb + 0.08, T); const p = pose({ face: withBlink(face(kb > 0.5 ? 'oops' : 'happy', kb > 0.5 ? { squint: 0.9 * (1 - smooth(tb + 0.25, tb + 0.6, T)), sweat: 1, mOpen: 0.3, browA: 1 } : { smile: 0.8, mOpen: 0.1, browY: 0.6, ly: 0.6 }), T, 8) }); const fk = 1 - smooth(tb + 0.05, tb + 0.4, T); p.aL = blendObj(restArm(dad, 1, T), flexArm(dad, 1, 1, T), fk); p.aR = blendObj(restArm(dad, -1, T), flexArm(dad, -1, 1, T + 0.4), fk); p.hL = p.hR = hand(lerp(0.4, 1.0, fk), 0); p.headP += -0.35 * (1 - kb) + 0.22 * hit(T, tb, 5, 7) + 0.12 * kb; p.bend += 0.08 * kb - 0.06 * fk; p.shrug = 0.3 * kb; idle(p, T, 8); dad.apply(p, s, T, DT);
        let i = 0; for (const k of ALLC) { i++; if (k === 'dad') continue; const c = C[k]; const turn = smooth(t0 + 0.4 + 0.05 * i, t0 + 0.7 + 0.05 * i, T); const look = V(-0.5, 3.5, 4).lerp(V(D.x, headY(dad), D.z), turn); const p2 = lookPose(c, T, look, i * 1.3, { f: 'calm', fo: { smile: lerp(0.4, -0.1, turn), browA: 0.5 * turn, browY: -0.2 * turn } }); c.apply(p2, s, T, DT); }
        fw.set(T, s); st.env.lights = base; }; } },

  // 12 END (night): Leo turns to us, asks – and raises his hand again: the first frame of the video (loop)
  { name: 'end', t0: () => lw(12), t1: () => END, spp: 8,
    build(st) {
      const C = streetBuild(st), leo = C.leo; const t0 = lw(12); const fw = fireworks(st, [{ ...hookB1(), t: END + 0.1 }]); const base = lampLights(V(0, 1, 7));
      return (T, s) => { const u = E.io2(smooth(t0, END, T)); cam(st, HK.P1.clone().lerp(HK.P0, u), HK.T0, 40, 0.03 * Math.sin((T - END) * 0.9), 0.012, V(0.04, 1.0, 8.2));
        const k = smooth(END - 0.75, END - 0.12, T); const turn = smooth(t0, t0 + 0.35, T); const p = leoOath(leo, T - END, { k, talk: sayK(T, 12) }); p.headY += 0.6 * (1 - turn); p.headP += 0.1 * (1 - turn); p.face.smile = lerp(0.6, 0.9, turn); p.face.browY += 0.3 * smooth(w(12, 3), w(12, 4), T) * (1 - k); leo.apply(p, s, T, DT);
        crowdWatch(C, T, s, V(-1.15, 1.0, 8.0).lerp(hookB1().c, k)); fw.set(T, s); st.env.lights = [...base]; }; } },
];
for (const h of SHOTS) { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; }
