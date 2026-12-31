// "What if you folded paper 42 times?" (So 3.1.2027, 10 s loop). update(T, slot) poses everything for global time T.
// Facts: 0.1 mm paper doubles per fold: 17 = 13.1 m, 23 = 839 m (> 828 m tallest tower), 27 = 13.4 km (> airliners),
// 32 = 429 km (> ISS 413-421 km), 42 = 439,805 km (> Moon 384,400 km).  Frame 0 = the column hitting the Moon = last image.
import fs from 'node:fs';
import { THREE, Mat, Env, GradeP, bake, MF, pointsMesh } from '../kino/kino.mjs';
import { V, Q, E, key, spr, hit, pulse, wob, noise1, hash, rngOf, clamp, lerp, smooth, PI, TAU, softBox, blink, tex } from '../kino/geo.mjs';
import { Char, pose, walk, blendObj, FACE } from '../kino/char.mjs';
import * as S from '../kino/sets.mjs';
import * as P from '../kino/props.mjs';
const DIR = new URL('.', import.meta.url).pathname;
export const TL = JSON.parse(fs.readFileSync(DIR + 'timeline.json'));
const w = (l, i) => TL.lines[l].words[i][1]; const DT = 0.5 / 60;
const wEnd = (l) => TL.lines[l].end;
export const END = +(process.env.END || 10.0);
const lazy = (f) => { let v; return () => v ??= f(); };
const add = S.add; const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s); const sph = (r, a = 48, b = 32) => new THREE.SphereGeometry(r, a, b);
const place = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const cam = (st, p, t, fov = 40, roll = 0, lens = 0, focus = null) => { st.cam.pos.copy(p); st.cam.target.copy(t); st.cam.fov = fov; st.cam.roll = roll; st.cam.lens = lens; st.cam.focus = focus; };
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const mixYaw = (a, b, k) => { const d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * k; };
function idle(p, T, s = 0, k = 1) { p.bend += 0.025 * k * Math.sin(T * 1.7 + s); p.headR += 0.05 * k * Math.sin(T * 1.3 + s); p.headY += 0.07 * k * Math.sin(T * 0.9 + s); p.hip += 0.006 * Math.sin(T * 2.2 + s); return p; }
const IK = (x, y, z, pole, thumb) => ({ ik: V(x, y, z), pole: pole ?? V(0.7, -0.4, -0.4), thumb: thumb ?? V(0, 1, 0) });
const hand = (curl = 0.35, sp = 0) => ({ curl, sp, rx: 0, ry: 0, rz: 0 });
const F = { shock: { open: 1.32, pupil: 0.6, mOpen: 0.6, mWide: 0.35, mRound: 0.7, smile: 0, browY: 1.3, browA: 0.6 }, focus: { smile: 0.25, browA: 0.5, browY: 0.2, squint: 0.3, mWide: 0.5, mOpen: 0.12 }, wow: { open: 1.25, pupil: 0.7, smile: 0.7, mOpen: 0.75, mWide: 0.6, mRound: 0.4, browY: 1.1 } };
const face = (n, o = {}) => ({ ...FACE, ...F[n], ...o }); const withBlink = (f, t, s = 0) => { f.open *= 1 - blink(t, s); return f; };

// ---------- cut times ----------
const lw = (l) => w(l, 0) - 0.05;
export const CUT = { desk: +(process.env.CUT0 || 0.85), house: lw(1), city: lw(2), plane: lw(3), iss: lw(4), moon: lw(5) };
export const HITT = w(5, 4) + 0.08; // column hits the Moon here; frame 0 continues right after (loop)
export const FOLDS = [ // [fold, label] shown by post.mjs
  [17, '13 M'], [23, '839 M'], [27, '13 KM'], [32, '429 KM'], [42, '439,805 KM']];

// ---------- textures ----------
const paperTex = lazy(() => tex(256, 1024, (x, W, H) => { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, W, H); const R = rngOf(3); for (let y = 0; y < H; y += 4) { const g = 222 + Math.floor(R() * 26); x.fillStyle = `rgb(${g},${g},${g - 4})`; x.fillRect(0, y, W, 1 + (R() < 0.2 ? 1 : 0)); } }));
const starTex = lazy(() => tex(4096, 2048, (x, W, H) => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const R = rngOf(11); for (let i = 0; i < 9000; i++) { const px = R() * W, py = R() * H, b = R() ** 3; const r = 0.6 + 1.9 * b; const c = 140 + Math.floor(115 * b); x.fillStyle = `rgb(${c},${c},${Math.min(255, c + 20)})`; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); } }));
const earthTex = lazy(() => tex(2048, 1024, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c4f9a'); g.addColorStop(0.5, '#1f6cc0'); g.addColorStop(1, '#1c4f9a'); x.fillStyle = g; x.fillRect(0, 0, W, H); const R = rngOf(7);
  const blob = (cx, cy, rx, ry, col, n = 26) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU; const k = 0.7 + 0.5 * R(); const px = cx + Math.cos(a) * rx * k, py = cy + Math.sin(a) * ry * k; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.fill(); };
  for (let i = 0; i < 6; i++) { const cx = (0.1 + i * 0.16 + 0.05 * R()) * W, cy = H * (0.3 + 0.4 * R()); const rx = 50 + 110 * R(), ry = 40 + 90 * R(); blob(cx, cy, rx, ry, '#3f7a34'); blob(cx + rx * 0.2, cy + ry * 0.1, rx * 0.5, ry * 0.45, '#9a8a5a'); }
  x.fillStyle = '#f2f6fa'; x.fillRect(0, 0, W, 60); x.fillRect(0, H - 60, W, 60);
  for (let i = 0; i < 260; i++) { const cx = R() * W, cy = H * (0.1 + 0.8 * R()); x.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * R()})`; x.beginPath(); x.ellipse(cx, cy, 30 + 120 * R(), 8 + 26 * R(), (R() - 0.5) * 0.4, 0, TAU); x.fill(); } }));
const moonTex = lazy(() => tex(2048, 1024, (x, W, H) => { x.fillStyle = '#9a9a96'; x.fillRect(0, 0, W, H); const R = rngOf(5); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,70,74,${0.25 + 0.3 * R()})`; x.beginPath(); x.ellipse(R() * W, H * (0.2 + 0.6 * R()), 60 + 200 * R(), 40 + 120 * R(), R(), 0, TAU); x.fill(); }
  for (let i = 0; i < 1400; i++) { const cx = R() * W, cy = R() * H, r = 2 + 26 * R() ** 3; x.strokeStyle = `rgba(210,210,206,${0.4 + 0.4 * R()})`; x.lineWidth = Math.max(1, r * 0.25); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); x.fillStyle = 'rgba(60,60,62,0.35)'; x.beginPath(); x.arc(cx + r * 0.15, cy + r * 0.15, r * 0.8, 0, TAU); x.fill(); } }));
const winTex = (seed, lit = 0.35) => tex(256, 512, (x, W, H) => { x.fillStyle = '#5a7a9a'; x.fillRect(0, 0, W, H); const R = rngOf(seed); for (let r = 0; r < 32; r++) for (let c = 0; c < 8; c++) { const on = R() < lit; x.fillStyle = on ? '#ffe9b0' : (R() < 0.5 ? '#7fa8d0' : '#9cc4e8'); x.fillRect(c * 32 + 4, r * 16 + 3, 24, 11); } });

// ---------- materials ----------
const MS = {
  paper: lazy(() => new Mat({ color: 0xffffff, rough: 0.85, sheen: 0.3, sss: 0.3, sssColor: [1, 0.98, 0.9], tex: paperTex() })),
  moon: lazy(() => new Mat({ color: 0xffffff, rough: 0.97, tex: moonTex(), bumpTex: S.T.noiseB(), bump: 0.05, buv: [3, 3] })),
  earth: lazy(() => new Mat({ color: 0xffffff, rough: 0.55, coat: 0.3, coatRough: 0.2, tex: earthTex() })),
  dust: lazy(() => new Mat({ color: 0xcfcfca, rough: 1, emit: 0x9a9a96, emitK: 0.25, mask: 1, flags: MF.flake })),
};

// paper column: unit box (1 x 1 x 1), base at y = 0; stripes along height via uv repeat
function column() { const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1); g.translate(0, 0.5, 0); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i) * 6); return new THREE.Mesh(g, MS.paper()); }
const setCol = (m, x, y, z, wdt, dep, h) => { m.position.set(x, y, z); m.scale.set(wdt, Math.max(h, 1e-4), dep); m.rotation.set(0, 0, 0); };

// ---------- characters ----------
export const A = {
  leo: lazy(() => new Char({ hairStyle: 'messy', hair: 0x5a3418, brow: 0x4a2a12, skin: 0xf2c8a8, freckles: true, seed: 1, sweater: { base: 0xe8403a, light: 0xffffff, dark: 0x9a2020, style: 'nordic' }, pants: 0x2a3a5a, shoes: 0xffffff, shoeAcc: 0xe8403a })),
  room: lazy(() => bake(P.bedroom('boy', { door: false }))), desk: lazy(() => bake(P.desk())), lamp: lazy(() => bake(P.deskLamp())), cup: lazy(() => bake(P.pencilCup())),
  garden: lazy(() => bake(P.garden())), house: lazy(() => bake(S.house({ snow: false, chimney: false, two: true, col: 0x5a8ac8, roof: 0x4a3a4a, seed: 2 }))),
  pines: lazy(() => [1, 2, 3].map((s) => bake(S.pine(3.5 + s * 0.6, s, 0)))), clouds: lazy(() => [1, 2, 3, 4, 5].map((i) => bake(S.cloud(i, 1.6)))),
  plane: lazy(() => plane()), iss: lazy(() => iss()), city: lazy(() => city()),
  moon: lazy(() => new THREE.Mesh(sph(20, 96, 64), MS.moon())), earth: lazy(() => new THREE.Mesh(sph(600, 160, 100), MS.earth())), earthS: lazy(() => new THREE.Mesh(sph(40, 96, 64), MS.earth())),
  col: lazy(() => column()), flap: lazy(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(-0.5, 0.5, 0); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i) * 2); return new THREE.Mesh(g, MS.paper()); }),
};
function plane() { const g = new THREE.Group(), wm = S.M.gloss(0xf4f4f8), bl = S.M.gloss(0x2a62c8); add(g, cyl(0.35, 0.3, 4.2, 28), wm, 0, 0, 0, 0, 0, PI / 2); add(g, sph(0.35, 28, 16), wm, 2.1, 0, 0, 0, 0, 0, [1.4, 1, 1]); add(g, cyl(0.3, 0.08, 0.9, 20), wm, -2.5, 0.08, 0, 0, 0, PI / 2);
  add(g, softBox(1.0, 0.07, 5.2, 0.03, 2), wm, 0.1, -0.08, 0, 0, 0, 0); add(g, softBox(0.7, 1.0, 0.07, 0.03, 2), bl, -2.5, 0.55, 0); add(g, softBox(0.45, 0.05, 1.6, 0.02, 2), wm, -2.5, 0.1, 0);
  for (const s of [-1, 1]) add(g, cyl(0.15, 0.15, 0.7, 18), S.M.gloss(0xc8ccd4), 0.35, -0.3, s * 1.2, 0, 0, PI / 2); add(g, softBox(4.0, 0.06, 0.02, 0.01, 1), bl, 0, -0.05, 0.345); add(g, softBox(4.0, 0.06, 0.02, 0.01, 1), bl, 0, -0.05, -0.345);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add(g, sph(0.05, 8, 6), S.M.glow(0x9ad8ff, 1.2), 1.4 - i * 0.38, 0.1, s * 0.335); add(g, sph(0.04, 8, 6), S.M.glow(0xff3030, 6), 0.1, -0.08, -2.62); add(g, sph(0.04, 8, 6), S.M.glow(0x30ff60, 6), 0.1, -0.08, 2.62); return bake(g); }
function iss() { const g = new THREE.Group(), met = S.M.metal(0xd8dce2), wh = S.M.paint(0xeeeeea, 0.5), gold = new Mat({ color: 0xc89a3a, rough: 0.35, metal: 1 }); const pan = new Mat({ color: 0x1c2a5a, rough: 0.25, metal: 0.4, coat: 0.8, coatRough: 0.1, tex: tex(256, 512, (x, W, H) => { x.fillStyle = '#c89a3a'; x.fillRect(0, 0, W, H); x.fillStyle = '#1c2f6a'; for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) x.fillRect(c * 64 + 3, r * 32 + 3, 58, 26); }) });
  add(g, softBox(11, 0.35, 0.35, 0.04, 2), met, 0, 0, 0); for (const s of [-1, 1]) for (const k of [0, 1]) { const x = s * (4.2 + k * 1.3); add(g, cyl(0.1, 0.1, 0.6, 10), met, x, 0, 0, PI / 2); for (const d of [-1, 1]) add(g, softBox(0.9, 0.02, 3.4, 0.01, 1), pan, x, 0, d * 2.1); }
  add(g, cyl(0.32, 0.32, 4.2, 24), wh, 0, -0.55, 0.3, PI / 2); add(g, cyl(0.32, 0.32, 2.2, 24), wh, 0.5, -0.55, 1.8, 0, 0, PI / 2); add(g, cyl(0.28, 0.28, 1.6, 24), gold, -0.6, -0.55, -1.9, PI / 2); add(g, softBox(1.3, 0.04, 0.6, 0.01, 1), wh, 1.6, -0.2, 0.3); add(g, softBox(1.3, 0.04, 0.6, 0.01, 1), wh, -1.6, -0.2, 0.3);
  for (let i = 0; i < 10; i++) add(g, softBox(0.05, 0.4, 0.05, 0.01, 1), gold, -5 + i * 1.1, 0, 0.18); return bake(g); }
function city() { const g = new THREE.Group(); const R = rngOf(21); const mats = [0, 1, 2, 3].map((i) => new Mat({ color: 0xffffff, rough: 0.2, metal: 0.3, coat: 0.7, coatRough: 0.08, tex: winTex(i + 3, 0.25), uv: [2, 6] }));
  const tower = (x, z, h, wd, k) => { add(g, softBox(wd, h, wd, 0.2, 2), mats[k % 4], x, h / 2, z); add(g, softBox(wd * 0.7, 1.2, wd * 0.7, 0.1, 2), S.M.paint(0xc8ccd4), x, h + 0.6, z); };
  for (let i = 0; i < 70; i++) { const a = R() * TAU, r = 10 + 70 * Math.sqrt(R()); const x = Math.cos(a) * r, z = Math.sin(a) * r - 20; if (Math.hypot(x - 6, z + 2) < 12) continue; tower(x, z, 12 + 38 * R() * R() + (r < 30 ? 10 : 0), 5 + 5 * R(), i); }
  // the tallest tower (828 m = 82.8 units): stepped, tapering, with a spire
  const tm = new Mat({ color: 0xffffff, rough: 0.15, metal: 0.5, coat: 0.9, coatRough: 0.05, tex: winTex(9, 0.2), uv: [2, 10] }); let y = 0; [[12, 20], [10, 16], [8, 14], [6.4, 10], [5, 8], [3.8, 6]].forEach(([wd, h]) => { add(g, cyl(wd / 2, wd / 2 * 0.92, h, 6), tm, 6, y + h / 2, -2); y += h; }); add(g, cyl(0.25, 1.4, 82.8 - y, 12), S.M.metal(0xd8dce2), 6, y + (82.8 - y) / 2, -2);
  const gr = new THREE.PlaneGeometry(400, 400); add(g, gr, new Mat({ color: 0x8a9a8a, rough: 0.95, tex: S.T.noiseB(), texMix: 0.3, uv: [20, 20] }), 0, 0, 0, -PI / 2); return g; }

// ---------- looks ----------
const spaceEnv = (o = {}) => new Env({ sunDir: [-0.35, 0.15, 0.92], sunAngle: 0.6, sunColor: [1, 0.97, 0.92], sunK: 6.0, zenith: [0, 0, 0], horizon: [0, 0, 0], ground: [0, 0, 0], skyGI: 0.05, skyCam: 1, glow: [0, 0, 0], ambUp: [0.15, 0.18, 0.25], ambDn: [0.05, 0.05, 0.06], ambK: 0.25, fogDen: 0, skyTex: starTex(), skyTexK: 0.9, ...o });
const spaceGrade = (o = {}) => new GradeP({ exposure: 0.85, contrast: 1.1, saturation: 1.15, vignette: 0.25, bloom: 0.12, sharpen: 0.45, look: 0.4, ...o });
const dayEnv = (o = {}) => new Env({ sunDir: [0.42, 0.7, 0.5], sunAngle: 1.0, sunColor: [1.0, 0.92, 0.78], sunK: 4.2, zenith: [0.1, 0.36, 1.2], horizon: [0.75, 0.95, 1.3], ground: [0.6, 0.62, 0.55], hpow: 0.42, skyCam: 1.0, skyGI: 0.85, ambUp: [0.42, 0.58, 0.9], ambDn: [0.55, 0.52, 0.42], ambK: 0.5, fogColor: [0.75, 0.9, 1.2], fogDen: 0.003, fogStart: 25, fogMax: 0.6, ...o });
const dayGrade = (o = {}) => new GradeP({ exposure: 0.8, contrast: 1.07, saturation: 1.2, vignette: 0.12, bloom: 0.07, sharpen: 0.45, look: 0.45, ...o });
const roomGrade = (o = {}) => new GradeP({ exposure: 0.95, contrast: 1.05, saturation: 1.14, vignette: 0.2, bloom: 0.1, sharpen: 0.45, look: 0.4, ...o });

// ---------- MOON set (frame 0 + last shot) ----------
const MOONC = V(0, 52, -6); // moon centre; column x=0,z=-6 hits its underside at y = 32
const MCAM = (u) => ({ p: V(-13, 21, 29).add(V(5, -3, -8).multiplyScalar(1 - u)), t: V(0, 37, -6).add(V(0, -4, 0).multiplyScalar(1 - u)) });
class Dust { constructor(n) { this.n = n; this.mesh = pointsMesh(n, MS.dust()); const R = rngOf(17); this.d = [...Array(n)].map(() => [R() * TAU, R(), R(), R()]); }
  set(t, slot, t0, c) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0, u = t - t0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (u <= 0) { a.fill(0, 4 * i, 4 * i + 3); a[4 * i + 1] = -999; a[4 * i + 3] = 1e-5; continue; } const sp = 4 + 14 * d[1], ang = d[0], up = 0.15 + 0.85 * d[2]; const r = sp * (1 - Math.exp(-3 * u)) / 3; a[4 * i] = c.x + Math.cos(ang) * r * (1 - up * 0.5); a[4 * i + 1] = c.y - 0.3 - up * r * 0.9; a[4 * i + 2] = c.z + Math.sin(ang) * r * (1 - up * 0.5); a[4 * i + 3] = (0.04 + 0.16 * d[3] ** 2) * clamp(1.4 - u * 0.5) + 1e-5; } } }
function moonSet(st) { st.env = spaceEnv(); st.grade = spaceGrade(); const m = A.moon(); m.position.copy(MOONC); m.rotation.set(0.3, 1.2, 0); st.root.add(m); const e = A.earthS(); place(e, -38, -30, -70, 0.4, 2.0, 0); st.root.add(e); const c = A.col(); st.root.add(c); const d = new Dust(420); st.root.add(d.mesh); return { c, d }; }
// column top height for global T in the moon shots: rises fast, stops at the Moon's underside (y=32) at HITT
const colTop = (T) => T < HITT ? 32 - 9 * ((HITT - T) / 1.12) ** 0.7 : 32;
function moonUpdate(st, B, T, s, Tl, camU) { // Tl = local loop time (T for the end shot, T+END for frame 0)
  const c = MCAM(camU); const sh = Tl > HITT ? 0.25 * Math.exp(-(Tl - HITT) * 5) : 0; cam(st, c.p.clone().add(V(sh * Math.sin(Tl * 70), sh * Math.sin(Tl * 53), 0)), c.t, 48, -0.04, 0, null);
  setCol(B.c, 0, -80, -6, 1.6, 1.2, colTop(Tl) + 80); B.d.set(Tl, s, HITT, V(0, 32, -6)); }

// ---------- SHOTS ----------
export const SHOTS = [
  // 0 FRAME 0: the paper column already touches the Moon, dust flying (continues the last shot = loop)
  { name: 'moon0', t0: 0, t1: () => CUT.desk, spp: 8,
    build(st) { const B = moonSet(st); return (T, s) => { const Tl = T + END; moonUpdate(st, B, T, s, Tl, 1 + T * 0.08 / 1); }; } },

  // 1 DESK: Leo in his room folding one sheet again and again – the stack doubles with every clap
  { name: 'desk', t0: () => CUT.desk, t1: () => CUT.house, spp: 8,
    build(st) { st.env = new Env({ sunK: 0, skyGI: 0.35, ambK: 0.55, ambUp: [0.95, 0.88, 0.75], ambDn: [0.75, 0.6, 0.45], horizon: [0.8, 0.95, 1.2], zenith: [0.4, 0.7, 1.2] }); st.grade = roomGrade(); st.root.add(A.room()); st.root.add(place(A.desk(), 0.9, 0, -3.0)); st.root.add(place(A.lamp(), 1.5, 0.76, -3.15, 0, -0.5, 0)); st.root.add(place(A.cup(), 0.4, 0.76, -3.2));
      const leo = A.leo(); st.root.add(leo.group); const L = V(-0.1, 0, -1.9); const stack = A.col(), flap = A.flap(); st.root.add(stack, flap);
      const t0 = CUT.desk, t1 = CUT.house, N = 7; const ft = (k) => lerp(t0 + 0.05, t1 - 0.12, k / N); // fold moments
      return (T, s) => { st.env.lights = [{ pos: [0.4, 2.55, -0.6], radius: 0.35, color: 0xfff0d8, k: 6.5 }, { pos: [1.5, 1.4, -2.6], radius: 0.25, color: 0xffe8c0, k: 3 }];
        const u = smooth(t0, t1, T); cam(st, V(0.75, 1.2, -0.25).lerp(V(0.55, 1.15, -0.55), E.io2(u)), V(-0.12, 0.92, -1.8), 40, 0.02 * Math.sin(T * 2), 0.006, V(-0.1, 0.95, -1.6));
        let k = 0; for (let i = 0; i < N; i++) if (T >= ft(i)) k = i + 1; const ph = k < N ? clamp((T - ft(Math.max(0, k - 1))) / (ft(1) - ft(0))) : 1; // 0..1 inside the current fold
        leo.group.position.copy(L); leo.group.rotation.y = yawTo(L, V(0.6, 0, -0.2)) * 0.6; leo.group.updateMatrixWorld(true);
        const sh = leo.hipH + leo.L.spine; const thick = 0.0002 * 2 ** (k * 9 / 7) + 0.0003; const sx = 0.21, sz = 0.15; const cy = sh - 0.3; // stack centre in Leo space
        const gap = 0.02 + 0.07 * Math.max(0, Math.sin(PI * ph)); const p = pose({ face: withBlink(face(k > 4 ? 'wow' : 'focus', { lx: 0, ly: -0.55, mOpen: 0.2 + 0.4 * pulse(T, ft(k - 1) || 0, 0.03, 0.2) }), T, 1) });
        p.aL = IK(sx / 2 + gap, cy + thick / 2, 0.3, V(1, -0.5, -0.2), V(0, 1, 0)); p.aR = IK(-sx / 2 - gap, cy + thick / 2, 0.3, V(-1, -0.5, -0.2), V(0, 1, 0)); p.hL = p.hR = hand(0.25, 0.3); p.headP += 0.35; p.bend += 0.12; idle(p, T, 1, 0.4); leo.apply(p, s, T, DT);
        const base = V(0, cy, 0.3).applyMatrix4(leo.group.matrixWorld); const pop = 1 + 0.12 * hit(T, ft(k - 1) || -9, 6, 9); setCol(stack, base.x, base.y, base.z, sx * pop, sz * pop, thick); stack.rotation.y = leo.group.rotation.y;
        // the flap = the half being folded over (rotates 180 deg around the stack's left edge)
        const fa = PI * E.io2(clamp((ph - 0.1) / 0.8)); flap.position.copy(base).add(V(sx / 2, thick, 0).applyAxisAngle(V(0, 1, 0), leo.group.rotation.y)); flap.rotation.set(0, leo.group.rotation.y, 0); flap.rotateZ(-fa + PI); flap.scale.set(sx / 2, Math.max(thick, 0.0015), sz); flap.visible = k < N; }; } },

  // 2 HOUSE (17 folds, 13 m): the column shoots up in the back yard, past the roof – Leo stares up
  { name: 'house', t0: () => CUT.house, t1: () => CUT.city, spp: 8,
    build(st) { st.env = dayEnv(); st.grade = dayGrade(); st.root.add(A.garden()); st.root.add(place(A.house(), 0.5, 0, -6.5)); A.pines().forEach((m, i) => st.root.add(place(m.clone(), [-6, 7, -8][i], 0, [-7, -8, -11][i]))); A.clouds().slice(0, 3).forEach((m, i) => st.root.add(place(m.clone(), -20 + i * 18, 26 + 4 * i, -60)));
      const leo = A.leo(); st.root.add(leo.group); const c = A.col(); st.root.add(c); const L = V(-0.9, 0, -1.0), C0 = V(-0.35, 0, -1.25); const t0 = CUT.house, t1 = CUT.city;
      return (T, s) => { const g = spr(T, t0 + 0.02, 1.6, 0.6); setCol(c, C0.x, 0, C0.z, 0.42, 0.3, 1.0 + 12.1 * g); const u = smooth(t0, t1, T);
        const v = E.io2(smooth(t0, t0 + 1.0, T)); cam(st, V(3.2, 0.7, 4.6).lerp(V(6.5, 0.9, 10.5), v).add(V(-0.3 * u, 0, 0)), V(-0.4, lerp(1.3, 6.0, v), -2.5), lerp(48, 62, v), -0.04, 0, null);
        leo.group.position.copy(L); leo.group.rotation.y = yawTo(L, V(2.6, 0, 3)) * 0.5 + 0.4; const p = pose({ face: withBlink(face('shock', { ly: 0.8, lx: 0.3 }), T, 2) }); p.headP -= 0.55 * smooth(t0, t0 + 0.4, T); p.bend -= 0.1; p.aL = IK(0.32, leo.hipH + leo.L.spine + 0.1, 0.18, V(1, -0.5, -0.3)); p.aR = IK(-0.25, leo.hipH + leo.L.spine + 0.05 + 0.02 * Math.sin(T * 9), 0.2, V(-1, -0.5, -0.3)); p.hL = p.hR = hand(0.05, 1); p.y = 0.06 * Math.abs(hit(T, t0 + 0.05, 3, 5)); idle(p, T, 2, 0.5); leo.apply(p, s, T, DT); }; } },

  // 3 CITY (23 folds, 839 m): the column climbs past the spire of the tallest tower
  { name: 'city', t0: () => CUT.city, t1: () => CUT.plane, spp: 8,
    build(st) { st.env = dayEnv({ fogDen: 0.004, fogStart: 40, fogMax: 0.55 }); st.grade = dayGrade(); st.root.add(A.city()); const c = A.col(); st.root.add(c); const t0 = CUT.city, t1 = CUT.plane;
      return (T, s) => { const g = E.out3(smooth(t0 - 0.1, t1 - 0.25, T)); setCol(c, 14, 0, 4, 2.2, 1.6, 60 + 23.9 * g + 1.5 * hit(T, t1 - 0.25, 4, 6)); const u = smooth(t0, t1, T);
        cam(st, V(40, 70, 52).lerp(V(36, 79, 46), u), V(9, lerp(74, 80, u), 0), 42, 0.03, 0, null); }; } },

  // 4 PLANE (27 folds, 13.4 km): above the clouds, an airliner passes just under the column's top
  { name: 'plane', t0: () => CUT.plane, t1: () => CUT.iss, spp: 8,
    build(st) { st.env = dayEnv({ zenith: [0.05, 0.22, 0.95], horizon: [0.7, 0.9, 1.3], fogDen: 0.0015, fogStart: 60, fogMax: 0.6 }); st.grade = dayGrade({ exposure: 0.85 }); const cl = A.clouds(); const R = rngOf(4); for (let i = 0; i < 46; i++) { const q = cl[i % 5].clone(); const s = 3 + 3 * R(); place(q, (R() - 0.5) * 220, -16 - 4 * R(), 10 - R() * 180, 0, R() * TAU, 0); q.scale.setScalar(s); st.root.add(q); }
      const pl = A.plane(); st.root.add(pl); const c = A.col(); st.root.add(c); const t0 = CUT.plane, t1 = CUT.iss;
      return (T, s) => { const g = E.out3(smooth(t0 - 0.1, t1 - 0.2, T)); setCol(c, 0, -40, -8, 1.4, 1.0, 40 + 2.5 + 3.5 * g); const u = smooth(t0, t1, T); const px = lerp(-16, 13, (T - t0) / (t1 - t0));
        place(pl, px, 3.4 + 0.1 * Math.sin(T * 2), -3.2, 0.04 * Math.sin(T * 1.3), 0, 0.02); pl.scale.setScalar(1.25);
        cam(st, V(-3, 1.6, 9).lerp(V(-1.5, 1.9, 8), u), V(0, 3.3, -7), 46, -0.03, 0, null); }; } },

  // 5 ISS (32 folds, 429 km): Earth's curve below, the space station drifts by, the column passes it
  { name: 'iss', t0: () => CUT.iss, t1: () => CUT.moon, spp: 8,
    build(st) { st.env = spaceEnv({ sunDir: [0.6, 0.45, 0.65], horizon: [0.05, 0.12, 0.35], hpow: 3.0, skyTexK: 0.7 }); st.grade = spaceGrade(); const e = A.earth(); place(e, 0, -128, -70, 1.45, 2.9, 0); e.scale.setScalar(0.2); st.root.add(e); const iss = A.iss(); st.root.add(iss); const c = A.col(); st.root.add(c); const t0 = CUT.iss, t1 = CUT.moon;
      return (T, s) => { const g = E.out3(smooth(t0 - 0.1, t1 - 0.2, T)); setCol(c, 2.5, -40, -4, 0.7, 0.5, 40 + 1 + 6 * g); const u = smooth(t0, t1, T);
        place(iss, lerp(-2.5, 1.0, u), 0.2, -4.5, 0.15, 0.5 + 0.1 * u, 0.12); iss.scale.setScalar(0.55);
        cam(st, V(-4, 1.5, 9).lerp(V(-3.2, 1.9, 8.2), u), V(1, 1.4, -5), 46, 0.06, 0, null); }; } },

  // 6 MOON (42 folds, 439,805 km): the column races up and hits the Moon -> ends exactly in frame 0
  { name: 'moon', t0: () => CUT.moon, t1: () => END, spp: 8,
    build(st) { const B = moonSet(st); const t0 = CUT.moon; const k0 = -(END - t0) * 0.08; // camera u runs ... -> 1 at END
      return (T, s) => { moonUpdate(st, B, T, s, T, 1 + (T - END) * 0.08 - 0.6 * (1 - smooth(t0, END - 0.1, T)) ** 2); }; } },
];
for (const h of SHOTS) { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; }
fs.writeFileSync(DIR + 'shots.json', JSON.stringify(SHOTS.map((h) => ({ name: h.name, T0: h.T0, T1: h.T1, f0: Math.round(h.T0 * 60) }))));
