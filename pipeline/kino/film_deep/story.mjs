// "The 5 deepest dives ever" (Mo 4.1.2027, Top 5, 10 s loop). update(T, slot) poses everything for global time T.
// Facts (Guinness World Records): #5 human freedive (no limit) 214 m, Herbert Nitsch 2007 · #4 emperor penguin 564 m (2006)
// #3 leatherback turtle 1,280 m (2006) · #2 Cuvier's beaked whale 2,992 m (Schorr et al. 2014) · #1 human in a submersible 10,934 m
// (Challenger Deep, Vescovo, updated 2020).  Frame 0 = the submersible resting on the bottom = last image (loop).
import fs from 'node:fs';
import { THREE, Mat, Env, GradeP, bake, MF, pointsMesh } from '../kino/kino.mjs';
import { V, E, spr, hit, pulse, rngOf, clamp, lerp, smooth, PI, TAU, softBox, blink, tex } from '../kino/geo.mjs';
import { Char, pose, FACE } from '../kino/char.mjs';
import * as S from '../kino/sets.mjs';
const DIR = new URL('.', import.meta.url).pathname;
export const TL = JSON.parse(fs.readFileSync(DIR + 'timeline.json'));
const w = (l, i) => TL.lines[l].words[i][1]; const DT = 0.5 / 60;
export const END = +(process.env.END || 10.0);
const lazy = (f) => { let v; return () => v ??= f(); };
const add = S.add; const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s); const sph = (r, a = 40, b = 28) => new THREE.SphereGeometry(r, a, b);
const place = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const cam = (st, p, t, fov = 40, roll = 0, lens = 0, focus = null) => { st.cam.pos.copy(p); st.cam.target.copy(t); st.cam.fov = fov; st.cam.roll = roll; st.cam.lens = lens; st.cam.focus = focus; };
const IK = (x, y, z, pole, thumb) => ({ ik: V(x, y, z), pole: pole ?? V(0.7, -0.4, -0.4), thumb: thumb ?? V(0, 1, 0) });
const hand = (curl = 0.35, sp = 0) => ({ curl, sp, rx: 0, ry: 0, rz: 0 });
const F = { calm: { smile: 0.15, browA: 0.2, browY: 0.1, squint: 0.15, mOpen: 0.0 }, wow: { open: 1.25, pupil: 0.7, smile: 0.75, mOpen: 0.55, mWide: 0.6, mRound: 0.3, browY: 1.1 } };
const face = (n, o = {}) => ({ ...FACE, ...F[n], ...o }); const withBlink = (f, t, s = 0) => { f.open *= 1 - blink(t, s); return f; };
// lathe along +z: prof = [[z, r], ...] from tail (small z) to nose
function lathe(prof, seg = 40) { const pts = prof.map(([z, r]) => new THREE.Vector2(Math.max(r, 1e-4), z)); const g = new THREE.LatheGeometry(pts, seg); g.rotateX(PI / 2); g.rotateZ(PI / 2); return g; }

// ---------- cut times ----------
const lw = (l) => w(l, 0) - 0.05;
export const CUT = { diver: lw(1), penguin: lw(2), turtle: lw(3), whale: lw(4), subdown: lw(5), sub: w(5, 4) - 0.08 };
export const LAND = w(5, 7) + 0.02; // the submersible touches the bottom on "kilometers"; frame 0 continues after that (loop)
export const RANKS = [[5, '214 M'], [4, '564 M'], [3, '1,280 M'], [2, '2,992 M'], [1, '10,934 M']];

// ---------- textures ----------
const turtleTex = lazy(() => tex(1024, 512, (x, W, H) => { x.fillStyle = '#26303c'; x.fillRect(0, 0, W, H); const R = rngOf(5); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(220,228,240,${0.3 + 0.5 * R()})`; x.beginPath(); x.arc(R() * W, R() * H, 1.5 + 5 * R() ** 2, 0, TAU); x.fill(); } for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(12,16,22,.55)'; x.fillRect(k * W / 7, 0, 6, H); } }));
const skinTex = lazy(() => tex(512, 512, (x, W, H) => { x.fillStyle = '#2a323e'; x.fillRect(0, 0, W, H); const R = rngOf(8); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(210,220,235,${0.25 + 0.5 * R()})`; x.beginPath(); x.arc(R() * W, R() * H, 1 + 3.5 * R() ** 2, 0, TAU); x.fill(); } }));
const whaleTex = lazy(() => tex(1024, 512, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#7a6e62'); g.addColorStop(0.62, '#8e8274'); g.addColorStop(0.8, '#c8bba6'); g.addColorStop(1, '#e8dcc8'); x.fillStyle = g; x.fillRect(0, 0, W, H); const R = rngOf(13);
  for (let i = 0; i < 70; i++) { const px = R() * W * 0.9, py = R() * H, l = 40 + 160 * R(), a = (R() - 0.5) * 0.3; x.strokeStyle = `rgba(240,236,226,${0.25 + 0.35 * R()})`; x.lineWidth = 1 + 1.5 * R(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); if (R() < 0.5) { x.beginPath(); x.moveTo(px, py + 6); x.lineTo(px + Math.cos(a) * l, py + 6 + Math.sin(a) * l); x.stroke(); } }
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(230,226,214,${0.4 * R()})`; x.beginPath(); x.ellipse(R() * W, R() * H, 6 + 10 * R(), 4 + 6 * R(), 0, 0, TAU); x.fill(); } }));
const seabedTex = lazy(() => tex(1024, 1024, (x, W, H) => { x.fillStyle = '#8a8472'; x.fillRect(0, 0, W, H); const R = rngOf(21); for (let i = 0; i < 5000; i++) { const c = 100 + Math.floor(70 * R()); x.fillStyle = `rgba(${c},${c - 6},${c - 20},${0.25 + 0.4 * R()})`; x.beginPath(); x.ellipse(R() * W, R() * H, 2 + 18 * R() ** 2, 2 + 12 * R() ** 2, R() * 3, 0, TAU); x.fill(); } }));
const ropeTex = lazy(() => tex(64, 512, (x, W, H) => { x.fillStyle = '#e8e0c8'; x.fillRect(0, 0, W, H); x.strokeStyle = '#b8a880'; x.lineWidth = 6; for (let y = -64; y < H + 64; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + 30); x.stroke(); } x.fillStyle = '#e03a2a'; for (let y = 0; y < H; y += 256) x.fillRect(0, y, W, 24); }));

// ---------- materials ----------
const MS = {
  snow: lazy(() => new Mat({ color: 0xdfeaf2, rough: 1, emit: 0xbfd8ea, emitK: 0.35, mask: 1, flags: MF.flake })),
  bubble: lazy(() => new Mat({ color: 0xffffff, rough: 0.1, emit: 0xdff4ff, emitK: 0.9, mask: 1, flags: MF.flake })),
  biolum: lazy(() => new Mat({ type: 'unlit', color: 0x5af0ff, emit: 0x5af0ff, emitK: 3.5, mask: 1, flags: MF.flake | MF.noGI })),
  sand: lazy(() => new Mat({ color: 0xd8cfb8, rough: 1, emit: 0x6a6456, emitK: 0.15, mask: 1, flags: MF.flake })),
  pBlack: lazy(() => new Mat({ color: 0x1a1d24, rough: 0.35, coat: 0.6, coatRough: 0.15, sheen: 0.3 })),
  pWhite: lazy(() => new Mat({ color: 0xf2f0ea, rough: 0.45, coat: 0.4, coatRough: 0.2, sss: 0.2 })),
  pGold: lazy(() => new Mat({ color: 0xffb020, rough: 0.4, coat: 0.5, emit: 0xff9a10, emitK: 0.15 })),
  turtle: lazy(() => new Mat({ color: 0xffffff, rough: 0.4, coat: 0.6, coatRough: 0.15, tex: turtleTex() })),
  tskin: lazy(() => new Mat({ color: 0xffffff, rough: 0.5, coat: 0.3, coatRough: 0.2, tex: skinTex(), uv: [2, 2] })),
  whale: lazy(() => new Mat({ color: 0xffffff, rough: 0.35, coat: 0.6, coatRough: 0.12, tex: whaleTex() })),
  whaleD: lazy(() => new Mat({ color: 0x5a5048, rough: 0.35, coat: 0.6, coatRough: 0.12 })),
  eye: lazy(() => new Mat({ color: 0x08080a, rough: 0.05, coat: 1, coatRough: 0.02 })),
  seabed: lazy(() => new Mat({ color: 0xffffff, rough: 0.95, tex: seabedTex(), uv: [6, 6], bumpTex: S.T.noiseB(), bump: 0.05, buv: [4, 4] })),
  rock: lazy(() => new Mat({ color: 0x6a6258, rough: 0.9, bumpTex: S.T.noiseB(), bump: 0.08, buv: [2, 2] })),
  rope: lazy(() => new Mat({ color: 0xffffff, rough: 0.8, tex: ropeTex(), uv: [1, 60] })),
};

// ---------- particles: marine snow / bubbles around a point, drifting ----------
class Drift { // n points in a box (size sx,sy,sz) around centre c(T); each drifts with velocity v (+ jitter)
  constructor(n, mat, seed, sx, sy, sz, size = [0.01, 0.04]) { this.n = n; this.mesh = pointsMesh(n, mat); const R = rngOf(seed); this.d = [...Array(n)].map(() => [R(), R(), R(), R(), R()]); this.s = [sx, sy, sz]; this.size = size; }
  set(T, slot, c, v = [0, 0.15, 0]) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0; const [sx, sy, sz] = this.s; const m = (q, L) => ((q % L) + L) % L - L / 2;
    for (let i = 0; i < this.n; i++) { const d = this.d[i]; const wx = 0.05 * Math.sin(T * (0.6 + d[3]) + d[4] * 9), wz = 0.05 * Math.cos(T * (0.5 + d[4]) + d[3] * 7);
      a[4 * i] = c.x + m(d[0] * sx + v[0] * T + wx - c.x, sx); a[4 * i + 1] = c.y + m(d[1] * sy + v[1] * T * (0.7 + 0.6 * d[3]) - c.y, sy); a[4 * i + 2] = c.z + m(d[2] * sz + v[2] * T + wz - c.z, sz); a[4 * i + 3] = lerp(this.size[0], this.size[1], d[3] ** 2); } } }
// bubble trail: points released from p(t) over the past, rising
class Trail { constructor(n, seed) { this.n = n; this.mesh = pointsMesh(n, MS.bubble()); const R = rngOf(seed); this.d = [...Array(n)].map(() => [R(), R(), R()]); }
  set(T, slot, src, life = 1.6, rise = 1.2) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; const age = ((T / life + d[0]) % 1) * life; const p = src(T - age); a[4 * i] = p.x + (d[1] - 0.5) * 0.15 * age + 0.03 * Math.sin(age * 9 + d[2] * 6); a[4 * i + 1] = p.y + rise * age; a[4 * i + 2] = p.z + (d[2] - 0.5) * 0.15 * age; a[4 * i + 3] = (0.008 + 0.025 * d[1] ** 2) * (1 + age * 0.6) * clamp(age * 12); } } }

// ---------- looks: brighter blue near the top, almost black at the bottom ----------
const sea = (deep, o = {}) => { const k = 1 - deep; const top = [0.12 * k + 0.004, 0.55 * k + 0.02, 0.95 * k + 0.06], mid = [0.03 * k + 0.002, 0.22 * k + 0.012, 0.5 * k + 0.04], low = [0.006, 0.03 * k + 0.008, 0.12 * k + 0.025];
  return new Env({ sunDir: [0.15, 1, 0.1], sunAngle: 8, sunColor: [0.75, 0.95, 1.1], sunK: 2.6 * k * k, zenith: top, horizon: mid, ground: low, hpow: 0.6, skyCam: 1, skyGI: 0.9, ambUp: [0.3 * k + 0.05, 0.6 * k + 0.12, 0.9 * k + 0.22], ambDn: [0.02, 0.08 * k + 0.03, 0.15 * k + 0.06], ambK: 0.55, fogColor: mid, fogDen: 0.09, fogStart: 1.5, fogMax: 0.93, glow: [0, 0, 0], ...o }); };
const seaGrade = (o = {}) => new GradeP({ exposure: 0.95, contrast: 1.08, saturation: 1.15, vignette: 0.3, bloom: 0.14, sharpen: 0.45, look: 0.4, ...o });

// ---------- creatures ----------
function penguin() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  add(body, sph(0.22), MS.pBlack(), 0, 0.01, 0, 0, 0, 0, [1, 0.95, 2.6]); add(body, sph(0.205), MS.pWhite(), 0, -0.035, 0.02, 0, 0, 0, [0.98, 0.86, 2.5]);
  add(body, sph(0.13), MS.pBlack(), 0, 0.03, 0.58, 0, 0, 0, [0.95, 0.95, 1.2]); add(body, new THREE.ConeGeometry(0.035, 0.2, 16), MS.pBlack(), 0, 0.02, 0.78, PI / 2, 0, 0); add(body, softBox(0.014, 0.01, 0.1, 0.004, 2), MS.pGold(), 0, 0.0, 0.72);
  for (const s of [-1, 1]) { add(body, sph(0.045), MS.pGold(), s * 0.105, 0.02, 0.52, 0, 0, 0, [0.35, 1, 1.5]); add(body, sph(0.018, 12, 8), MS.eye(), s * 0.085, 0.07, 0.64); add(body, sph(0.08), MS.pGold(), s * 0.0, -0.04, 0.45, 0, 0, 0, [1.3, 0.5, 1]); }
  add(body, softBox(0.12, 0.04, 0.16, 0.02, 2), MS.pBlack(), 0, 0.0, -0.58); const bb = bake(body); g.remove(body); g.add(bb);
  const fl = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.2, 0.02, 0.2); const m = new THREE.Mesh(softBox(0.34, 0.025, 0.12, 0.012, 3), MS.pBlack()); m.position.set(s * 0.17, 0, -0.02); p.add(m); g.add(p); return p; });
  const ft = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.06, -0.08, -0.5); const m = new THREE.Mesh(softBox(0.06, 0.02, 0.12, 0.01, 2), S.M.paint(0x3a2a30, 0.6)); m.position.set(0, 0, -0.06); p.add(m); g.add(p); return p; });
  g.userData.anim = (t) => { const f = Math.sin(t * 16); fl.forEach((p, i) => { const s = i ? 1 : -1; p.rotation.set(0, s * 0.25, s * (0.15 + 0.75 * f)); }); ft.forEach((p, i) => { p.rotation.set(0.2 * Math.sin(t * 16 + i * PI), 0, 0); }); bb.rotation.set(0.04 * Math.sin(t * 16 + 1), 0, 0.06 * Math.sin(t * 8)); }; return g; }

function turtle() { const g = new THREE.Group(); const shell = new THREE.Group();
  add(shell, sph(0.5, 48, 32), MS.turtle(), 0, 0, 0, 0, 0, 0, [1, 0.42, 1.75]); for (let k = -3; k <= 3; k++) add(shell, sph(0.5, 24, 16), MS.turtle(), k * 0.13, 0.19 - 0.03 * k * k, 0.0, 0, 0, -k * 0.2, [0.05, 0.05, 1.45 - 0.12 * Math.abs(k)]);
  add(shell, sph(0.44, 40, 24), MS.tskin(), 0, -0.05, 0, 0, 0, 0, [1, 0.35, 1.65]); add(shell, new THREE.ConeGeometry(0.2, 0.55, 24), MS.turtle(), 0, 0.02, -0.95, -PI / 2, 0, 0, [1, 1, 0.45]);
  add(shell, sph(0.19), MS.tskin(), 0, 0.02, 0.98, 0, 0, 0, [1, 0.85, 1.15]); add(shell, cyl(0.15, 0.17, 0.25, 20), MS.tskin(), 0, 0.0, 0.82, PI / 2, 0, 0);
  for (const s of [-1, 1]) add(shell, sph(0.03, 12, 8), MS.eye(), s * 0.13, 0.06, 1.06); add(shell, softBox(0.14, 0.03, 0.08, 0.015, 2), S.M.paint(0x1a2028, 0.4), 0, -0.05, 1.15);
  const sb = bake(shell); g.add(sb);
  const wing = (len, w0, w1, s, th = 0.05) => { const sh = new THREE.Shape(); sh.moveTo(0, -w0 / 2); sh.bezierCurveTo(len * 0.5, -w0 * 0.55, len * 0.85, -w1, len, -w1 * 0.2); sh.quadraticCurveTo(len * 0.9, w1 * 0.6, len * 0.5, w0 * 0.25); sh.quadraticCurveTo(len * 0.2, w0 * 0.55, 0, w0 / 2); sh.closePath(); const gg = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * 0.45, bevelSize: th * 0.45, bevelSegments: 3, curveSegments: 20 }); gg.translate(0, 0, -th / 2); gg.rotateX(PI / 2); if (s < 0) gg.scale(-1, 1, 1); return gg; };
  const front = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.4, -0.04, 0.55); const m1 = new THREE.Mesh(wing(0.62, 0.34, 0.26, s, 0.06), MS.tskin()); p.add(m1); const q = new THREE.Group(); q.position.set(s * 0.58, 0, -0.04); p.add(q); const m2 = new THREE.Mesh(wing(0.75, 0.26, 0.12, s, 0.04), MS.tskin()); m2.rotation.y = s * 0.35; q.add(m2); g.add(p); return [p, q]; });
  const rear = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.25, -0.06, -0.75); const m = new THREE.Mesh(wing(0.32, 0.22, 0.16, s, 0.04), MS.tskin()); m.rotation.y = -s * 0.6; p.add(m); g.add(p); return p; });
  g.userData.anim = (t) => { const ph = t * 5.2, f = Math.sin(ph); front.forEach(([p, q], i) => { const s = i ? 1 : -1; p.rotation.set(0.15 * Math.cos(ph), s * 0.25 * Math.cos(ph), s * 0.55 * f); q.rotation.set(0, 0, s * 0.35 * Math.sin(ph - 0.8)); }); rear.forEach((p, i) => { const s = i ? 1 : -1; p.rotation.set(0, s * 0.2 * Math.sin(ph + 1), s * 0.15 * f); }); sb.rotation.set(-0.05 * Math.sin(ph + 0.5), 0, 0); sb.position.y = 0.04 * Math.cos(ph); }; return g; }

function whale() { const g = new THREE.Group(); // ~5.5 m, nose +z
  const front = lathe([[-0.2, 0.42], [0.4, 0.62], [1.4, 0.72], [2.2, 0.64], [2.7, 0.5], [2.95, 0.36], [3.08, 0.18], [3.2, 0.1], [3.28, 0.02]], 48); front.scale(1, 0.92, 1); const fm = new THREE.Mesh(front, MS.whale()); g.add(fm);
  const det = new THREE.Group(); for (const s of [-1, 1]) { add(det, sph(0.035, 12, 8), MS.eye(), s * 0.4, 0.06, 2.55); add(det, softBox(0.32, 0.04, 0.16, 0.02, 2), MS.whaleD(), s * 0.68, -0.22, 1.9, 0.1, s * 0.4, s * -0.5); } add(det, softBox(0.03, 0.03, 0.34, 0.01, 2), MS.whaleD(), 0, -0.09, 3.0, 0.5, 0, 0); g.add(bake(det));
  const tail = new THREE.Group(); tail.position.set(0, 0, -0.2); g.add(tail); const tg = lathe([[-2.3, 0.07], [-1.8, 0.14], [-1.0, 0.3], [-0.4, 0.38], [0.05, 0.43]], 40); tg.scale(0.75, 1, 1); tail.add(new THREE.Mesh(tg, MS.whale()));
  const dor = new THREE.Mesh(softBox(0.04, 0.26, 0.34, 0.02, 2), MS.whaleD()); dor.position.set(0, 0.4, -0.7); dor.rotation.x = -0.5; tail.add(dor);
  const fl = new THREE.Group(); fl.position.set(0, 0, -2.3); tail.add(fl); const fk = new THREE.Shape(); fk.moveTo(0, 0.05); fk.quadraticCurveTo(0.5, 0.0, 0.85, -0.45); fk.quadraticCurveTo(0.45, -0.3, 0.0, -0.22); fk.quadraticCurveTo(-0.45, -0.3, -0.85, -0.45); fk.quadraticCurveTo(-0.5, 0.0, 0, 0.05);
  const fg = new THREE.ExtrudeGeometry(fk, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 16 }); fg.rotateX(PI / 2); fg.translate(0, 0.025, 0); fl.add(new THREE.Mesh(fg, MS.whaleD()));
  g.userData.anim = (t) => { const ph = t * 3.0; tail.rotation.x = 0.22 * Math.sin(ph); fl.rotation.x = 0.35 * Math.sin(ph - 1.1); fm.rotation.x = -0.05 * Math.sin(ph); }; return g; }

function submersible() { const g = new THREE.Group(); const body = new THREE.Group(); const orange = S.M.gloss(0xff8a1a), white = S.M.paint(0xeef0f2, 0.4, 0.5), grey = S.M.metal(0x8a9098, 0.35), dark = S.M.paint(0x22262c, 0.5);
  add(body, softBox(1.5, 0.9, 3.2, 0.3, 4), orange, 0, 0.55, 0); add(body, softBox(1.56, 0.5, 3.3, 0.12, 3), white, 0, -0.1, 0); add(body, softBox(0.7, 0.35, 1.2, 0.12, 3), white, 0, 1.12, -0.5);
  add(body, new THREE.TorusGeometry(0.66, 0.08, 16, 64), white, 0, 0.05, 1.82); add(body, softBox(1.0, 0.1, 0.8, 0.04, 2), S.M.paint(0x3a4048, 0.6), 0, -0.6, 1.95); add(body, softBox(0.45, 0.3, 0.35, 0.08, 2), S.M.paint(0x5a6068, 0.5), 0, -0.45, 1.75);
  for (const s of [-1, 1]) { add(body, softBox(0.1, 0.1, 3.4, 0.03, 2), grey, s * 0.72, -0.42, 0.05); for (const z of [-1.1, 1.0]) add(body, cyl(0.04, 0.04, 0.35, 10), grey, s * 0.72, -0.55, z); add(body, softBox(0.14, 0.06, 3.0, 0.03, 2), dark, s * 0.72, -0.72, 0.05);
    add(body, cyl(0.2, 0.2, 0.35, 24), dark, s * 0.95, 0.35, -1.35, PI / 2); add(body, cyl(0.09, 0.09, 0.12, 16), S.M.metal(0xd0d4da, 0.2), s * 0.88, 0.5, 1.58, PI / 2); add(body, sph(0.07, 16, 10), S.M.glow(0xfff4d8, 4), s * 0.88, 0.5, 1.66); add(body, cyl(0.09, 0.09, 0.12, 16), S.M.metal(0xd0d4da, 0.2), s * 0.85, -0.3, 1.5, PI / 2); add(body, sph(0.07, 16, 10), S.M.glow(0xfff4d8, 4), s * 0.85, -0.3, 1.58); }
  add(body, cyl(0.05, 0.05, 0.5, 10), grey, 0, 1.45, -0.6); add(body, sph(0.05, 12, 8), S.M.glow(0xff3020, 6), 0, 1.72, -0.6); add(body, cyl(0.22, 0.22, 0.3, 24), dark, 0, 0.5, -1.75, PI / 2);
  g.add(bake(body)); const dome = new THREE.Mesh(sph(0.68, 64, 40), new Mat({ type: 'glass', color: 0xe4f2ff, rough: 0.02 })); dome.position.set(0, 0.05, 1.95); g.add(dome); const props = [[-0.95, 0.35, -1.56], [0.95, 0.35, -1.56], [0, 0.5, -1.93]].map(([x, y, z]) => { const p = new THREE.Group(); p.position.set(x, y, z); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(softBox(0.06, 0.32, 0.02, 0.01, 1), S.M.metal(0xb0b6be, 0.3)); b.rotation.z = k * TAU / 3; b.position.set(Math.sin(k * TAU / 3) * -0.0, 0, 0); p.add(b); } g.add(p); return p; });
  g.userData.anim = (t) => { props.forEach((p, i) => { p.rotation.z = t * (9 + i); }); }; g.userData.lampPos = [[-0.88, 0.5, 1.72], [0.88, 0.5, 1.72], [-0.85, -0.3, 1.64], [0.85, -0.3, 1.64]]; return g; }

// ---------- characters ----------
export const A = {
  leo: lazy(() => { const c = new Char({ hairStyle: 'messy', hair: 0x5a3418, brow: 0x4a2a12, skin: 0xf2c8a8, freckles: true, seed: 1, sweater: { base: 0x1a2a4a, light: 0x3ad0ff, dark: 0x0a1428, style: 'stripes', knit: false }, pants: 0x1a2a4a, shoes: 0x101418, shoeAcc: 0x3ad0ff,
    extraHead: (h) => { const f = S.M.gloss(0xffd21a); for (const s of [-1, 1]) { add(h, softBox(0.36, 0.024, 0.045, 0.01, 3), f, 0, s * 0.07, 0.212); add(h, softBox(0.024, 0.16, 0.045, 0.01, 3), f, s * 0.168, 0, 0.205); } add(h, softBox(0.03, 0.06, 0.05, 0.01, 2), f, 0, -0.045, 0.225); for (const s of [-1, 1]) add(h, softBox(0.02, 0.05, 0.24, 0.01, 2), S.M.paint(0x101418, 0.6), s * 0.205, 0.0, 0.08); add(h, softBox(0.42, 0.05, 0.02, 0.01, 2), S.M.paint(0x101418, 0.6), 0, 0.0, -0.18); } }); c.gravity = 0; return c; }),
  leoSub: lazy(() => new Char({ hairStyle: 'messy', hair: 0x5a3418, brow: 0x4a2a12, skin: 0xf2c8a8, freckles: true, seed: 1, sweater: { base: 0xff8a1a, light: 0xffffff, dark: 0xb04a10, style: 'stripes', knit: false }, pants: 0x2a3a5a, shoes: 0xffffff, shoeAcc: 0xff8a1a })),
  peng: lazy(() => penguin()), turt: lazy(() => turtle()), whale: lazy(() => whale()), sub: lazy(() => submersible()),
  bed: lazy(() => { const g = new THREE.Group(); const pg = new THREE.PlaneGeometry(120, 120, 80, 80); const p = pg.attributes.position; const R = rngOf(4); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.25 * Math.sin(x * 0.35 + 1) * Math.cos(y * 0.28) + 0.12 * Math.sin(x * 1.1 + y * 0.7)); } pg.computeVertexNormals(); add(g, pg, MS.seabed(), 0, 0, 0, -PI / 2);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 3 + 18 * R(); const s = 0.3 + 1.2 * R() ** 2; add(g, new THREE.IcosahedronGeometry(s, 2), MS.rock(), Math.cos(a) * r, s * 0.25, Math.sin(a) * r - 4, R(), R() * 3, R(), [1.3, 0.6, 1]); } return bake(g); }),
  rope: lazy(() => new THREE.Mesh(cyl(0.012, 0.012, 60, 10), MS.rope())),
  sled: lazy(() => { const g = new THREE.Group(); add(g, cyl(0.03, 0.03, 0.55, 12), S.M.metal(0xc8ccd4, 0.25), 0, 0, 0, 0, 0, PI / 2); add(g, cyl(0.07, 0.07, 0.3, 16), S.M.paint(0xe8402a, 0.4, 0.5), 0, -0.2, 0); add(g, cyl(0.02, 0.02, 0.22, 10), S.M.metal(0x8a9098), 0, -0.06, 0); return bake(g); }),
};

// ---------- helpers for sets ----------
function snow(st, n = 520, mat = MS.snow(), seed = 3, box = [7, 9, 7], size) { const d = new Drift(n, mat, seed, ...box, size); st.root.add(d.mesh); return d; }
const lamps = (g, k = 40, col = 0xfff0d0) => g.userData.lampPos.map((p) => ({ pos: V(...p).applyMatrix4(g.matrixWorld).toArray(), radius: 0.12, color: col, k }));

// the submersible scene (frame 0 + last shots). Sub rests on the bottom at y ~ 0.78 after LAND.
const SUBP = V(0, 0.78, 0); const subY = (T) => T >= LAND ? SUBP.y - 0.06 * hit(T, LAND, 1.6, 4) : SUBP.y + 5.5 * ((LAND - T) / 1.6) ** 1.15;
function subSet(st) { st.env = sea(0.97, { ambK: 0.35, fogDen: 0.085 }); st.grade = seaGrade({ exposure: 1.05 }); st.root.add(A.bed()); const sub = A.sub(); st.root.add(sub); const leo = A.leoSub(); st.root.add(leo.group);
  const sn = snow(st, 600); const sand = new Drift(260, MS.sand(), 9, 7, 1.2, 7, [0.01, 0.03]); st.root.add(sand.mesh); return { sub, leo, sn, sand }; }
function subUpdate(st, B, T, s, Tl) { // Tl = loop-local time
  const y = subY(Tl); place(B.sub, SUBP.x, y, SUBP.z, 0.03 * Math.sin(Tl * 1.3), 0.35, 0.02 * Math.sin(Tl * 1.7)); B.sub.updateMatrixWorld(true); B.sub.userData.anim(Tl);
  // Leo inside, face behind the porthole
  const K = 0.8; const lp = V(0, -0.46 - B.leo.hipH * K, 1.72).applyMatrix4(B.sub.matrixWorld); B.leo.group.position.copy(lp); B.leo.group.scale.setScalar(K); B.leo.group.rotation.set(0.03 * Math.sin(Tl * 1.3), 0.35, 0); const p = pose({ air: 1, face: withBlink(face('wow', { lx: -0.35, ly: -0.1, mOpen: 0.35 + 0.25 * pulse(Tl, LAND, 0.05, 0.5) }), Tl, 3) }); p.lL = { fwd: 1.5, out: 0.12, bend: 1.3 }; p.lR = { fwd: 1.5, out: 0.12, bend: 1.3 }; const wv = Tl > LAND - 0.2 ? 1 : 0; p.aL = IK(0.22, B.leo.hipH + 0.15, 0.32, V(1, -0.5, 0)); p.aR = wv ? IK(-0.3, B.leo.hipH + B.leo.L.spine + 0.32 + 0.04 * Math.sin(Tl * 14), 0.22, V(-1, -0.3, -0.3)) : IK(-0.22, B.leo.hipH + 0.15, 0.32, V(-1, -0.5, 0)); p.hL = hand(0.6); p.hR = wv ? hand(0.05, 1) : hand(0.6); p.headP -= 0.05; B.leo.apply(p, s, T, DT);
  st.env.lights = [...lamps(B.sub, 16), { pos: V(0, 0.6, 2.1).applyMatrix4(B.sub.matrixWorld).toArray(), radius: 0.15, color: 0xffe0b0, k: 1.2 }]; const dust = Tl > LAND ? 1 : 0; B.sn.set(Tl, s, V(0, 2.5, 0.5), [0, 0.12, 0]);
  const a = s ? B.sand.mesh.geometry.userData.pts.p1 : B.sand.mesh.geometry.userData.pts.p0; const u = Math.max(0, Tl - LAND); for (let i = 0; i < B.sand.n; i++) { const d = B.sand.d[i]; if (!dust) { a[4 * i + 1] = -99; a[4 * i + 3] = 1e-5; continue; } const ang = d[0] * TAU, r = (1.2 + 3.5 * d[1]) * (1 - Math.exp(-2.2 * u)); a[4 * i] = SUBP.x + Math.cos(ang) * (1.3 + r); a[4 * i + 1] = 0.1 + (0.2 + 0.9 * d[2]) * (1 - Math.exp(-3 * u)) * (1 - 0.15 * u); a[4 * i + 2] = SUBP.z + Math.sin(ang) * (1.6 + r); a[4 * i + 3] = (0.012 + 0.03 * d[3] ** 2) * clamp(1.6 - u * 0.25); } }

// ---------- SHOTS ----------
export const SHOTS = [
  // 0 FRAME 0 (+ hook line): the submersible just landed on the bottom of the deepest place on Earth, lights on, dust settling
  { name: 'hook', t0: 0, t1: () => CUT.diver, spp: 8,
    build(st) { const B = subSet(st); return (T, s) => { const Tl = T + END; subUpdate(st, B, T, s, Tl); const u = T / CUT.diver; cam(st, V(3.6, 1.35, 6.2).lerp(V(2.9, 1.2, 5.5), u), V(0.2, 0.75, 1.0), 44, 0.02, 0.01, V(0.3, 0.9, 1.6)); }; } },

  // 1 #5 HUMAN, ONE BREATH, 214 m: Leo head-down on a sled along the guide rope, bubbles from his nose
  { name: 'diver', t0: () => CUT.diver, t1: () => CUT.penguin, spp: 8,
    build(st) { st.env = sea(0.12); st.grade = seaGrade(); const leo = A.leo(); st.root.add(leo.group); const rope = A.rope(); st.root.add(rope); const sled = A.sled(); st.root.add(sled); const sn = snow(st, 500); const tr = new Trail(70, 4); st.root.add(tr.mesh); const t0 = CUT.diver, t1 = CUT.penguin;
      const yOf = (T) => -1.6 * (T - t0); // sinking 1.6 m/s
      return (T, s) => { const y = yOf(T); place(rope, 0, 0, 0); place(sled, 0, y, 0, 0, 0.5, 0); leo.group.position.set(0.0, y + leo.hipH + leo.L.spine + 0.53, -0.1); leo.group.rotation.set(PI, 0.5 + 0.06 * Math.sin(T * 1.5), 0.05); leo.group.updateMatrixWorld(true);
        const sh = leo.hipH + leo.L.spine; const p = pose({ air: 1, face: withBlink(face('calm', { lx: 0.2, ly: 0.35 }), T, 1) }); p.aL = IK(0.2, sh + 0.55, 0.12, V(1, 0, 0.2)); p.aR = IK(-0.2, sh + 0.55, 0.12, V(-1, 0, 0.2)); p.hL = p.hR = hand(0.8); p.headP -= 0.35; p.lL = { fwd: 0.12 + 0.06 * Math.sin(T * 2.2), out: 0.06, bend: 0.2 }; p.lR = { fwd: 0.05 - 0.06 * Math.sin(T * 2.2), out: 0.06, bend: 0.3 }; leo.apply(p, s, T, DT);
        sn.set(T, s, V(0, y, 0), [0, 0.1, 0]); const nose = () => V(0.0, -0.04, 0.25).applyMatrix4(leo.head.matrixWorld); const n0 = nose(); tr.set(T, s, (t) => V(n0.x, n0.y + 1.6 * (T - t), n0.z), 1.3, 0.9);
        const u = smooth(t0, t1, T); cam(st, V(2.3, y + 0.35, -1.1).lerp(V(1.5, y + 0.55, -1.6), E.io2(u)), V(0, y + 0.42, -0.1), 50, 0.05, 0.006, V(0, y + 0.6, -0.1)); }; } },

  // 2 #4 EMPEROR PENGUIN, 564 m: a penguin shoots down past the camera, flippers beating, bubble trail
  { name: 'penguin', t0: () => CUT.penguin, t1: () => CUT.turtle, spp: 8,
    build(st) { st.env = sea(0.38); st.grade = seaGrade(); const pg = A.peng(); st.root.add(pg); const sn = snow(st, 500); const tr = new Trail(90, 6); st.root.add(tr.mesh); const t0 = CUT.penguin, t1 = CUT.turtle;
      const P = (T) => { const u = T - t0; return V(0.35 * Math.sin(u * 2.2), -2.6 * u, 0.25 * Math.cos(u * 2.2)); };
      return (T, s) => { const p = P(T), q = P(T + 0.05); const d = q.clone().sub(p).normalize(); pg.position.copy(p); pg.lookAt(p.clone().add(d)); pg.rotateZ(0.35 * Math.sin((T - t0) * 2.2)); pg.userData.anim(T);
        sn.set(T, s, V(0, p.y, 0), [0, 0.1, 0]); tr.set(T, s, (t) => P(t).add(V(0, 0.25, 0)).sub(d.clone().multiplyScalar(0.6)), 1.0, 0.8); const u = smooth(t0, t1, T);
        cam(st, V(2.2, p.y - 0.9, 1.6).lerp(V(1.9, p.y - 0.5, 1.7), u), p.clone().add(V(0, -0.15, 0)), 46, -0.05, 0.008, p); }; } },

  // 3 #3 LEATHERBACK TURTLE, 1,280 m: the huge turtle glides down into the dark, glowing plankton around
  { name: 'turtle', t0: () => CUT.turtle, t1: () => CUT.whale, spp: 8,
    build(st) { st.env = sea(0.68); st.grade = seaGrade({ exposure: 1.05 }); const tu = A.turt(); st.root.add(tu); const sn = snow(st, 380); const bl = snow(st, 160, MS.biolum(), 7, [9, 10, 9], [0.008, 0.022]); const t0 = CUT.turtle, t1 = CUT.whale;
      const P = (T) => { const u = T - t0; return V(0.2 * u, -1.5 * u, 0.5 * u); };
      return (T, s) => { const p = P(T); tu.position.copy(p); tu.rotation.set(0.4, 0.5, 0.12 * Math.sin((T - t0) * 2.6)); tu.userData.anim(T); sn.set(T, s, V(0, p.y, 0), [0, 0.08, 0]); bl.set(T, s, V(0, p.y, 0), [0.02, 0.05, 0]); const u = smooth(t0, t1, T);
        st.env.lights = [{ pos: p.clone().add(V(1.5, 2.5, 2.5)).toArray(), radius: 0.8, color: 0x9ad8ff, k: 75 }];
        cam(st, V(2.9, p.y + 0.2, 3.2).lerp(V(2.6, p.y + 0.35, 2.8), u), p.clone().add(V(0, -0.15, 0.25)), 46, 0.04, 0.01, p); }; } },

  // 4 #2 CUVIER'S BEAKED WHALE, 2,992 m: the whale dives nose-first past us into black water
  { name: 'whale', t0: () => CUT.whale, t1: () => CUT.subdown, spp: 8,
    build(st) { st.env = sea(0.86); st.grade = seaGrade({ exposure: 1.1 }); const wh = A.whale(); st.root.add(wh); const sn = snow(st, 420, MS.snow(), 3, [12, 14, 12]); const bl = snow(st, 120, MS.biolum(), 7, [12, 14, 12], [0.01, 0.03]); const t0 = CUT.whale, t1 = CUT.subdown;
      const P = (T) => { const u = T - t0; return V(-0.3 * u, -2.2 * u, 0.6 * u); };
      return (T, s) => { const p = P(T); wh.position.copy(p); wh.rotation.set(0.85, 0.15, 0.08 * Math.sin((T - t0) * 1.5)); wh.userData.anim(T); sn.set(T, s, V(0, p.y, 0), [0, 0.08, 0]); bl.set(T, s, V(0, p.y, 0), [0.02, 0.05, 0]); const u = smooth(t0, t1, T);
        st.env.lights = [{ pos: p.clone().add(V(3, 4, 4)).toArray(), radius: 1.2, color: 0x8ac8ff, k: 150 }];
        cam(st, V(8.5, p.y - 1.0, 3.5).lerp(V(7.8, p.y - 0.7, 3.0), u), p.clone().add(V(0, -0.6, 0.6)), 46, -0.04, 0, null); }; } },

  // 5 #1 ... a human again: searchlights appear from the black, the submersible sinks past
  { name: 'subdown', t0: () => CUT.subdown, t1: () => CUT.sub, spp: 8,
    build(st) { const B = subSet(st); const t0 = CUT.subdown, t1 = CUT.sub; return (T, s) => { subUpdate(st, B, T, s, T); const y = subY(T); const u = smooth(t0, t1, T); cam(st, V(2.4, y - 1.6, 5.6).lerp(V(2.1, y - 1.2, 5.0), u), V(0, y + 0.1, 1.0), 46, -0.05, 0, null); }; } },

  // 6 landing: close on the porthole, Leo grinning, the sub settles in a cloud of sediment -> ends exactly in frame 0
  { name: 'sub', t0: () => CUT.sub, t1: () => END, spp: 8,
    build(st) { const B = subSet(st); const t1 = END; return (T, s) => { subUpdate(st, B, T, s, T); const u = smooth(CUT.sub, END, T); const f0 = { p: V(3.6, 1.35, 6.2), t: V(0.2, 0.75, 1.0) }; const y = subY(T);
      const pA = V(1.9, y + 0.45, 4.6), tA = V(0.55, y + 0.2, 1.9); const k = E.io2(smooth(LAND - 0.15, END - 0.05, T)); cam(st, pA.clone().lerp(f0.p, k), tA.clone().lerp(f0.t, k), lerp(40, 44, k), 0.02 * k, 0.01, V(0.3, 0.9, 1.6)); void t1; }; } },
];
for (const h of SHOTS) { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; }
fs.writeFileSync(DIR + 'shots.json', JSON.stringify(SHOTS.map((h) => ({ name: h.name, T0: h.T0, T1: h.T1, f0: Math.round(h.T0 * 60) }))));
