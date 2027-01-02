// "Last one to drink water wins" (Di 5.1.2027, X vs Y – who wins?, 10 s loop). update(T, slot) poses everything for global time T.
// Facts: human in a desert without drinking: not much more than a day (Discover Wildlife 2026) · dromedary: 10 days without drinking
// (Discover Wildlife), a very thirsty camel drinks 30 gallons (113 l) in 13 minutes (National Geographic) · kangaroo rat: "rarely, if ever,
// drink water", gets water from dry seeds (NPS White Sands / Organ Pipe) -> "might never drink at all".
import fs from 'node:fs';
import { THREE, Mat, Env, GradeP, bake, MF, pointsMesh } from '../kino/kino.mjs';
import { V, E, spr, hit, pulse, rngOf, clamp, lerp, smooth, PI, TAU, softBox, blink, tex, Tube, clump, wob } from '../kino/geo.mjs';
import { Char, pose, FACE, walk } from '../kino/char.mjs';
import * as S from '../kino/sets.mjs';
import { cactusStem } from './nf.mjs';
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
const F = { hot: { open: 0.75, squint: 0.35, smile: -0.1, mOpen: 0.55, mWide: 0.55, mRound: 0.2, browY: -0.1, browA: 0.5, sweat: 1, blush: 1.0, tongue: 1 },
  wow: { open: 1.25, pupil: 0.7, smile: 0.75, mOpen: 0.55, mWide: 0.6, mRound: 0.3, browY: 1.1, sweat: 0.6 }, happy: { open: 0.9, smile: 0.9, mOpen: 0.25, mWide: 0.7, browY: 0.5, blush: 0.9, sweat: 0.3 } };
const face = (n, o = {}) => ({ ...FACE, ...F[n], ...o }); const withBlink = (f, t, s = 0) => { f.open *= 1 - blink(t, s); return f; };

// ---------- cut times ----------
const lw = (l) => w(l, 0) - 0.05;
export const CUT = { hookB: 1.25, humanA: lw(1), humanB: w(1, 3) - 0.06, camelA: lw(2), camelB: w(2, 4) - 0.06, ratA: lw(3), ratB: w(3, 6) - 0.06, end: lw(4) };
export const OUT_H = w(1, 4), OUT_C = w(2, 4), NEVER = w(3, 6);

// ---------- materials ----------
const sandTex = lazy(() => tex(1024, 1024, (x, W, H) => { x.fillStyle = '#e8c48e'; x.fillRect(0, 0, W, H); const R = rngOf(31); for (let i = 0; i < 9000; i++) { const c = R(); x.fillStyle = c < 0.5 ? `rgba(255,236,200,${0.25 * R()})` : c < 0.85 ? `rgba(196,150,96,${0.3 * R()})` : `rgba(150,100,60,${0.35 * R()})`; x.beginPath(); x.arc(R() * W, R() * H, 0.6 + 2.2 * R() ** 3, 0, TAU); x.fill(); }
  for (let j = 0; j < 40; j++) { x.strokeStyle = 'rgba(190,140,90,.12)'; x.lineWidth = 3; x.beginPath(); const y0 = R() * H; x.moveTo(0, y0); for (let i = 0; i <= 16; i++) x.lineTo(i * W / 16, y0 + 10 * Math.sin(i * 0.9 + j)); x.stroke(); } }));
const furTex = (base, dark, seed) => tex(512, 512, (x, W, H) => { x.fillStyle = base; x.fillRect(0, 0, W, H); const R = rngOf(seed); for (let i = 0; i < 2600; i++) { x.strokeStyle = R() < 0.5 ? dark : 'rgba(255,240,210,.18)'; x.lineWidth = 1 + R(); const px = R() * W, py = R() * H, a = 1.4 + 0.5 * (R() - 0.5); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9); x.stroke(); } });
const MS = {
  sand: lazy(() => new Mat({ color: 0xffffff, rough: 0.95, tex: sandTex(), uv: [24, 24], bumpTex: S.T.noiseB(), bump: 0.02, buv: [30, 30] })),
  rock: lazy(() => new Mat({ color: 0xb8764a, rough: 0.85, bumpTex: S.T.noiseB(), bump: 0.06, buv: [2, 2] })),
  mesa: lazy(() => new Mat({ color: 0xc27a4e, rough: 0.9, bumpTex: S.T.noiseB(), bump: 0.1, buv: [3, 3] })),
  camel: lazy(() => new Mat({ color: 0xffffff, rough: 0.85, sheen: 0.7, sheenColor: 0xffe2b0, tex: furTex('#d29a5c', 'rgba(140,90,40,.22)', 3), uv: [2, 2] })),
  camelL: lazy(() => new Mat({ color: 0xe8c08a, rough: 0.85, sheen: 0.6, sheenColor: 0xfff0d0 })),
  camelD: lazy(() => new Mat({ color: 0x7a4a24, rough: 0.9, sheen: 0.5 })),
  rat: lazy(() => new Mat({ color: 0xffffff, rough: 0.8, sheen: 0.8, sheenColor: 0xffe8c8, tex: furTex('#c98f55', 'rgba(120,80,40,.25)', 7), uv: [2, 2] })),
  ratW: lazy(() => new Mat({ color: 0xfbf4ea, rough: 0.8, sheen: 0.8, sheenColor: 0xffffff })),
  pink: lazy(() => new Mat({ color: 0xf2a0a8, rough: 0.5, sss: 0.5, sssColor: [1, 0.5, 0.5] })),
  eye: lazy(() => new Mat({ color: 0x08080a, rough: 0.05, coat: 1, coatRough: 0.02 })),
  white: lazy(() => new Mat({ color: 0xfdfdfb, rough: 0.35, coat: 0.5 })),
  iris: lazy(() => new Mat({ color: 0x5a3416, rough: 0.2, coat: 1, coatRough: 0.05 })),
  water: lazy(() => new Mat({ color: 0x3ab0ff, rough: 0.05, coat: 1, coatRough: 0.02, emit: 0x2a90ff, emitK: 0.25 })),
  glass: lazy(() => new Mat({ type: 'glass', color: 0xd8f0ff, rough: 0.02 })),
  stream: lazy(() => new Mat({ color: 0xbfe8ff, rough: 0.05, coat: 1, coatRough: 0.02, emit: 0x8fd8ff, emitK: 0.6 })),
  drop: lazy(() => new Mat({ color: 0xcfefff, rough: 0.1, emit: 0xaee4ff, emitK: 0.8, mask: 1, flags: MF.flake })),
  seed: lazy(() => new Mat({ color: 0xe8d29a, rough: 0.6 })),
  shade: lazy(() => new Mat({ color: 0x141418, rough: 0.08, coat: 1, coatRough: 0.02 })),
  gold: lazy(() => new Mat({ color: 0xffc23a, rough: 0.25, metal: 1 })),
};

// ---------- light: time of day h (0..24), sun arc east -> west; night is only dimmed (no strobe) ----------
const dayEnv = (h, o = {}) => { const a = (h - 6) / 12 * PI, el = Math.sin(a), day = smooth(-0.15, 0.25, el), dusk = Math.exp(-(((el - 0.08) / 0.18) ** 2));
  const sd = V(-Math.cos(a) * 0.85, Math.max(el, 0.12), 0.45).normalize(); const k = 0.55 + 0.45 * day; // night never darker than 55 %
  const mix = (d, n, u = day) => [0, 1, 2].map((i) => lerp(n[i], d[i], u));
  return new Env({ sunDir: sd.toArray(), sunAngle: 1.2, sunColor: mix([1.0, 0.9, 0.72], [1.0, 0.6, 0.35], 1 - dusk * 0.8), sunK: 4.4 * k, zenith: mix([0.2, 0.45, 0.98], [0.1, 0.16, 0.42]), horizon: mix(mix([0.98, 0.9, 0.78], [1.1, 0.62, 0.36], 1 - dusk), [0.36, 0.3, 0.5]), ground: [0.9 * k, 0.7 * k, 0.5 * k],
    hpow: 0.5, skyGI: 1, glow: [0.9, 0.6, 0.3], glowPow: 8, ambUp: mix([0.6, 0.66, 0.8], [0.35, 0.38, 0.62]), ambDn: [0.75 * k, 0.58 * k, 0.42 * k], ambK: 0.55, fogColor: mix([1.0, 0.88, 0.72], [0.45, 0.4, 0.58]), fogDen: 0.006, fogStart: 12, fogMax: 0.7, lights: [], ...o }); };
const grade = (o = {}) => new GradeP({ exposure: 0.9, contrast: 1.07, saturation: 1.2, vignette: 0.22, bloom: 0.08, sharpen: 0.45, look: 0.4, ...o });

// ---------- desert ----------
const desert = lazy(() => { const g = new THREE.Group(); const pg = new THREE.PlaneGeometry(220, 220, 180, 180); const p = pg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const r = Math.hypot(x, y), f = smooth(7, 30, r); p.setZ(i, f * (2.2 * Math.sin(x * 0.06 + 1.3) * Math.cos(y * 0.05) + 1.4 * Math.sin(x * 0.11 - y * 0.07) + 0.8) + 0.05 * Math.sin(x * 1.3 + y * 0.9)); }
  pg.computeVertexNormals(); add(g, pg, MS.sand(), 0, 0, 0, -PI / 2);
  const R = rngOf(12); for (const [x, z, s] of [[-38, -70, 1], [22, -85, 1.4], [70, -60, 0.9], [-80, -50, 1.2]]) { const m = new THREE.Group(); add(m, softBox(18 * s, 11 * s, 12 * s, 1.5, 3), MS.mesa(), 0, 5.5 * s, 0); add(m, softBox(22 * s, 3 * s, 15 * s, 1.2, 3), MS.mesa(), 0, 1.5 * s, 0); m.position.set(x, 0, z); m.rotation.y = R(); g.add(m); }
  for (let i = 0; i < 40; i++) { const a = R() * TAU, r = 6 + 22 * R(); const s = 0.12 + 0.5 * R() ** 2; add(g, new THREE.IcosahedronGeometry(s, 2), MS.rock(), Math.cos(a) * r, s * 0.3, Math.sin(a) * r - 3, R(), R() * 3, R(), [1.3, 0.7, 1]); }
  const bush = M2(); for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 4 + 16 * R(); const bx = Math.cos(a) * r, bz = Math.sin(a) * r - 4; if (bz > 1.5 && Math.abs(bx) < 4) continue; for (let k = 0; k < 14; k++) add(g, clump(0.35 + 0.2 * R(), 0.012, 0.01, 0.5, 0.2, 4, 3, i * 20 + k), bush, bx, 0, bz, 0.6 + 0.5 * R(), k / 14 * TAU, 0).rotation.order = 'YXZ'; }
  return bake(g); });
const M2 = lazy(() => new Mat({ color: 0x9a7a4a, rough: 0.9 }));
const saguaro = lazy(() => { const g = new THREE.Group(), m = new Mat({ color: 0x4f9a4a, rough: 0.5, coat: 0.2, sss: 0.3, sssColor: [0.5, 1, 0.3], flags: MF.vcol, sheen: 0.2 }), s = S.M.plain(0xfff3cc, 0.45); const dome = (r0) => (u) => u < 0.85 ? r0 : r0 * Math.sqrt(Math.max(0.001, 1 - ((u - 0.85) / 0.15) ** 2));
  cactusStem(g, [V(0, -0.1, 0), V(0, 1.2, 0), V(0, 2.4, 0), V(0, 3.2, 0)], dome(0.26), { ribs: 14, mat: m, spine: s, sk: 1.6, gap: 0.09, su: 50, seed: 2 });
  cactusStem(g, [V(-0.2, 1.1, 0), V(-0.62, 1.15, 0), V(-0.72, 1.5, 0), V(-0.72, 2.3, 0)], dome(0.16), { ribs: 11, mat: m, spine: s, sk: 1.3, gap: 0.09, su: 34, seed: 5 });
  cactusStem(g, [V(0.2, 1.5, 0), V(0.58, 1.55, 0), V(0.66, 1.9, 0), V(0.66, 2.6, 0)], dome(0.15), { ribs: 11, mat: m, spine: s, sk: 1.3, gap: 0.09, su: 34, seed: 7 }); return bake(g); });

// ---------- water cooler on a crate (origin ground centre, tap faces +z) ----------
export const TAP = V(0, 0.86, 0.24);
const cooler = lazy(() => { const g = new THREE.Group(), st = new THREE.Group(); const wd = S.M.wood(0xb07a48);
  add(st, softBox(0.62, 0.26, 0.5, 0.02, 2), wd, 0, 0.13, 0); for (let i = 0; i < 3; i++) add(st, softBox(0.64, 0.03, 0.52, 0.01, 1), S.M.wood(0x8a5a30), 0, 0.04 + i * 0.09, 0);
  add(st, softBox(0.42, 0.62, 0.42, 0.05, 3), S.M.paint(0xf4f6f8, 0.35, 0.5), 0, 0.57, 0); add(st, softBox(0.3, 0.05, 0.1, 0.02, 2), S.M.paint(0x9aa4b0, 0.4, 0.5), 0, 0.66, 0.2);
  add(st, softBox(0.07, 0.07, 0.09, 0.02, 2), S.M.gloss(0x2a7dff), -0.08, 0.9, 0.24); add(st, softBox(0.07, 0.07, 0.09, 0.02, 2), S.M.gloss(0xe83a30), 0.08, 0.9, 0.24); add(st, cyl(0.016, 0.016, 0.06, 10), S.M.metal(0xd0d4da, 0.2), 0, 0.86, 0.27);
  add(st, cyl(0.16, 0.16, 0.05, 32), S.M.paint(0xf4f6f8, 0.35, 0.5), 0, 0.9, 0); g.add(bake(st));
  const bot = new THREE.LatheGeometry([[0.0001, 0.9], [0.05, 0.9], [0.06, 0.95], [0.19, 1.02], [0.2, 1.08], [0.2, 1.36], [0.19, 1.42], [0.0001, 1.44]].map(([a, b]) => new THREE.Vector2(a, b)), 48); add(g, bot, MS.glass());
  const wat = new THREE.Mesh(cyl(0.185, 0.185, 1, 40), MS.water()); g.add(wat); g.userData.level = (l) => { wat.scale.set(1, 0.36 * l + 0.001, 1); wat.position.set(0, 1.03 + 0.18 * l, 0); }; g.userData.level(1); return g; });
// trough for the camel (origin ground centre, long side along x)
const trough = lazy(() => { const g = new THREE.Group(), st = new THREE.Group(); const wd = S.M.wood(0x9a6a3c);
  add(st, softBox(1.2, 0.06, 0.5, 0.02, 2), wd, 0, 0.2, 0); for (const s of [-1, 1]) { add(st, softBox(1.2, 0.34, 0.06, 0.02, 2), wd, 0, 0.37, s * 0.25); add(st, softBox(0.06, 0.34, 0.5, 0.02, 2), wd, s * 0.6, 0.37, 0); for (const z of [-1, 1]) add(st, softBox(0.08, 0.2, 0.08, 0.02, 2), S.M.wood(0x6a4424), s * 0.5, 0.1, z * 0.2); }
  g.add(bake(st)); const wat = new THREE.Mesh(softBox(1.1, 0.02, 0.42, 0.008, 2), MS.water()); g.add(wat); g.userData.level = (l) => { wat.position.set(0, 0.24 + 0.26 * l, 0); }; g.userData.level(1); return g; });

// ---------- camel (origin ground centre, nose +z) ----------
class Camel { constructor() { const g = this.g = new THREE.Group(); const fur = MS.camel(), lt = MS.camelL(), dk = MS.camelD(); const b = new THREE.Group();
    add(b, sph(0.5), fur, 0, 1.38, 0, 0, 0, 0, [0.66, 0.6, 1.2]); add(b, sph(0.4), fur, 0, 1.82, -0.06, 0, 0, 0, [0.95, 0.95, 1.15]); add(b, sph(0.34), lt, 0, 1.2, 0.05, 0, 0, 0, [0.9, 0.55, 1.3]);
    add(b, cyl(0.03, 0.02, 0.5, 10), fur, 0, 1.2, -0.66, -0.35); for (let k = 0; k < 7; k++) add(b, clump(0.14, 0.014, 0.01, 0.3, 0.3, 4, 2, k), dk, 0, 0.96, -0.74, 2.9 + 0.08 * k, k, 0); this.body = bake(b); g.add(this.body);
    this.legs = []; for (const [x, z] of [[0.2, 0.52], [-0.2, 0.52], [0.2, -0.5], [-0.2, -0.5]]) { const hip = new THREE.Group(); hip.position.set(x, 1.2, z); const u = new THREE.Group(); add(u, cyl(0.13, 0.08, 0.62, 16), fur, 0, -0.31, 0); add(u, sph(0.075, 16, 12), lt, 0, -0.62, 0); hip.add(u); const kn = new THREE.Group(); kn.position.set(0, -0.62, 0); u.add(kn); add(kn, cyl(0.075, 0.06, 0.5, 14), fur, 0, -0.25, 0); add(kn, sph(0.085, 18, 12), dk, 0, -0.53, 0.03, 0, 0, 0, [1, 0.45, 1.3]); g.add(hip); this.legs.push([hip, u, kn]); }
    this.neck = new Tube(26, 22, fur, 2.2); g.add(this.neck.mesh);
    const h = this.head = new THREE.Group(); g.add(h); const hs = new THREE.Group();
    add(hs, sph(0.15), fur, 0, 0, 0, 0, 0, 0, [0.9, 0.95, 1.2]); add(hs, sph(0.12), lt, 0, -0.04, 0.2, 0, 0, 0, [0.95, 0.85, 1.35]); add(hs, sph(0.11), lt, 0, -0.05, 0.3, 0, 0, 0, [1, 0.75, 0.8]);
    for (const s of [-1, 1]) { add(hs, sph(0.018, 10, 8), dk, s * 0.045, -0.02, 0.38, 0, 0, 0, [0.6, 1, 0.6]); add(hs, sph(0.05, 16, 10), fur, s * 0.12, 0.13, -0.08, 0.2, 0, s * -0.6, [0.6, 1, 0.4]);
      add(hs, sph(0.058, 24, 16), MS.white(), s * 0.1, 0.06, 0.07); add(hs, sph(0.036, 18, 12), MS.iris(), s * 0.118, 0.06, 0.11); add(hs, sph(0.019, 12, 8), MS.eye(), s * 0.126, 0.06, 0.128); add(hs, sph(0.007, 8, 6), MS.white(), s * 0.116, 0.072, 0.142); }
    add(hs, sph(0.11), fur, 0, 0.13, -0.02, 0, 0, 0, [1.1, 0.5, 1]); h.add(bake(hs));
    this.lids = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.063, 24, 12, 0, TAU, 0, PI / 2), fur); l.position.set(s * 0.1, 0.06, 0.07); h.add(l); return l; });
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.1, 0.12); h.add(this.jaw); add(this.jaw, sph(0.09), lt, 0, -0.01, 0.15, 0, 0, 0, [0.95, 0.5, 1.2]); add(this.jaw, softBox(0.1, 0.02, 0.05, 0.01, 2), MS.pink(), 0, 0.02, 0.24); }
  // o: headPos (world, rel. to camel origin), pitch, yaw, chew, lid (0 open .. 1 closed), T
  apply(slot, o = {}) { const T = o.T ?? 0; const hp = o.head ?? V(0, 2.1, 1.2); const base = V(0, 1.55, 0.55);
    const c = new THREE.CatmullRomCurve3([base.clone().add(V(0, -0.1, -0.2)), base, base.clone().add(V(0, 0.18 + 0.2 * (hp.y - 1.4), 0.32)), hp.clone().add(V(0, -0.2 * (hp.y > 1.2 ? 1 : -0.2), -0.25)), hp.clone().add(V(0, -0.04, -0.08))]);
    const R = []; const X0 = V(1, 0, 0); for (let i = 0; i < 26; i++) { const u = i / 25, t = c.getTangent(u).normalize(), Y = t.clone().cross(X0).normalize(); const r = lerp(0.25, 0.11, u ** 0.6) * (1 + 0.25 * (o.gulp ?? 0) * Math.exp(-(((u - ((T * 2.5) % 1)) / 0.08) ** 2))); R.push({ c: c.getPoint(u), X: X0, Y, rx: r * 0.85, ry: r }); } this.neck.set(slot, R);
    this.head.position.copy(hp); this.head.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ'); this.jaw.rotation.set(0.12 + 0.12 * (o.chew ?? 0) * (0.5 + 0.5 * Math.sin(T * 14)), 0, 0.08 * (o.chew ?? 0) * Math.sin(T * 7));
    const ld = o.lid ?? 0.35; this.lids.forEach((l) => { l.rotation.set(-PI / 2 + 0.2 + (1 - ld) * -1.1 + 1.1 - 1.1, 0, 0); l.rotation.x = -0.3 - (1 - ld) * 1.25; });
    this.legs.forEach(([hip, u, kn], i) => { const sw = (o.legSw ?? 0) * Math.sin(T * 6 + i * PI * 0.5); u.rotation.x = sw * 0.25; kn.rotation.x = Math.max(0, -sw) * 0.35; }); this.body.position.y = 0.015 * Math.sin(T * 2.2); } }

// ---------- kangaroo rat (origin ground centre, nose +z; ~0.42 m tall stylised) ----------
class KRat { constructor() { const g = this.g = new THREE.Group(); const fur = MS.rat(), wh = MS.ratW(); const b = new THREE.Group();
    add(b, sph(0.13), fur, 0, 0.15, 0, -0.45, 0, 0, [0.95, 1.05, 1.15]); add(b, sph(0.11), wh, 0, 0.13, 0.05, -0.45, 0, 0, [0.85, 0.95, 1.05]);
    for (const s of [-1, 1]) { add(b, sph(0.075), fur, s * 0.09, 0.08, -0.02, 0, 0, 0, [0.7, 0.9, 1.1]); add(b, softBox(0.05, 0.03, 0.2, 0.014, 2), wh, s * 0.1, 0.015, 0.06); } this.body = bake(b); g.add(this.body);
    const h = this.head = new THREE.Group(); h.position.set(0, 0.3, 0.05); g.add(h); const hs = new THREE.Group();
    add(hs, sph(0.095), fur, 0, 0, 0, 0, 0, 0, [1, 0.95, 1.05]); add(hs, sph(0.06), wh, 0, -0.03, 0.08, 0, 0, 0, [1.1, 0.8, 1]); add(hs, sph(0.045), fur, 0, -0.01, 0.1, 0, 0, 0, [0.9, 0.8, 1.1]); add(hs, sph(0.014, 12, 8), MS.pink(), 0, -0.005, 0.148);
    for (const s of [-1, 1]) { add(hs, sph(0.036, 24, 16), MS.eye(), s * 0.058, 0.02, 0.06); add(hs, sph(0.009, 10, 8), MS.white(), s * 0.05, 0.036, 0.09); add(hs, sph(0.022, 14, 10), wh, s * 0.06, 0.005, 0.045, 0, 0, 0, [1.4, 0.5, 1]);
      const ear = new THREE.Group(); ear.position.set(s * 0.055, 0.075, -0.02); add(ear, sph(0.04, 18, 12), fur, 0, 0.02, 0, 0, 0, 0, [1, 1.1, 0.35]); add(ear, sph(0.03, 14, 10), MS.pink(), 0, 0.02, 0.008, 0, 0, 0, [1, 1.1, 0.25]); ear.rotation.z = s * -0.35; hs.add(ear);
      for (let k = 0; k < 3; k++) add(hs, cyl(0.0012, 0.0006, 0.12, 4), S.M.plain(0x2a2420, 0.6), s * 0.06, -0.015 + k * 0.01, 0.12, 0, s * 0.4, PI / 2 + s * (k - 1) * 0.12); }
    h.add(bake(hs)); this.glasses = new THREE.Group(); for (const s of [-1, 1]) add(this.glasses, cyl(0.04, 0.04, 0.008, 24), MS.shade(), s * 0.058, 0, 0, PI / 2); add(this.glasses, softBox(0.03, 0.008, 0.008, 0.003, 1), MS.gold(), 0, 0.01, 0); for (const s of [-1, 1]) add(this.glasses, softBox(0.006, 0.006, 0.09, 0.002, 1), MS.gold(), s * 0.1, 0.01, -0.045);
    this.glasses.position.set(0, 0.025, 0.105); h.add(this.glasses);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.05, 0.1); h.add(this.jaw); add(this.jaw, sph(0.02, 12, 8), wh, 0, -0.005, 0.02, 0, 0, 0, [1.2, 0.6, 1]);
    this.arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.05, 0.22, 0.09); add(a, cyl(0.016, 0.013, 0.07, 8), wh, 0, -0.035, 0); add(a, sph(0.017, 10, 8), MS.pink(), 0, -0.07, 0.005); g.add(a); return a; });
    this.seed = new THREE.Mesh(sph(0.022, 14, 10), MS.seed()); this.seed.scale.set(0.8, 0.7, 1.2); g.add(this.seed);
    this.tail = new Tube(30, 10, fur, 2); g.add(this.tail.mesh); this.tuft = new THREE.Group(); add(this.tuft, sph(0.03, 14, 10), S.M.plain(0x2a1c14, 0.8), 0, 0, 0, 0, 0, 0, [0.8, 0.8, 1.6]); add(this.tuft, sph(0.028, 14, 10), wh, 0, 0, -0.04, 0, 0, 0, [0.8, 0.8, 1.2]); g.add(this.tuft); }
  // o: T, chew, hy (head yaw), hp (head pitch), shake (0..1 "no"), glasses (0 up on the forehead .. 1 on), seed (0 hidden .. 1 in paws), hop
  apply(slot, o = {}) { const T = o.T ?? 0; const ch = o.chew ?? 0, nib = ch * Math.max(0, Math.sin(T * 22)); const hy = (o.hy ?? 0) + (o.shake ?? 0) * 0.5 * Math.sin(T * 24);
    this.head.rotation.set((o.hp ?? 0) + 0.06 * nib, hy, 0.05 * Math.sin(T * 3.1), 'YXZ'); this.head.position.set(0, 0.3 + 0.006 * nib, 0.05); this.jaw.rotation.x = 0.35 * nib;
    const gl = o.glasses ?? 0; this.glasses.position.set(0, lerp(0.1, 0.02, gl), lerp(0.05, 0.11, gl)); this.glasses.rotation.x = lerp(-0.7, 0, gl); this.glasses.visible = o.glassesOn ?? true;
    const sd = o.seed ?? 0; this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-1.25 * sd - 0.2 - 0.15 * nib, 0, s * (0.15 + 0.35 * sd)); }); this.seed.visible = sd > 0.01; this.seed.position.set(0, 0.235 + 0.015 * nib, 0.17); this.seed.rotation.set(0.3, T * 0.5, 0);
    const y = o.hop ?? 0; this.g.children.forEach(() => {}); this.body.position.y = 0.004 * Math.sin(T * 5);
    const c = new THREE.CatmullRomCurve3([V(0, 0.08, -0.08), V(0.02 * Math.sin(T * 3), 0.05, -0.22), V(0.06 * Math.sin(T * 3 - 0.6), 0.06, -0.38), V(0.1 * Math.sin(T * 3 - 1.2), 0.14 + 0.02 * Math.sin(T * 2), -0.5)]); const R = []; const up = V(0, 1, 0);
    for (let i = 0; i < 30; i++) { const u = i / 29, t = c.getTangent(u).normalize(), X = t.clone().cross(up).normalize(), Y = X.clone().cross(t).normalize(); const r = lerp(0.022, 0.012, u); R.push({ c: c.getPoint(u), X, Y, rx: r, ry: r }); } this.tail.set(slot, R);
    const e = c.getPoint(1), et = c.getTangent(1); this.tuft.position.copy(e.clone().addScaledVector(et, 0.03)); this.tuft.lookAt(e.clone().addScaledVector(et, -1)); void y; } }

// ---------- characters + props ----------
export const A = {
  leo: lazy(() => new Char({ hairStyle: 'short', hair: 0x5a3418, brow: 0x4a2a12, skin: 0xf2c8a8, freckles: true, seed: 1, sweater: { base: 0xff9a3a, light: 0xffffff, dark: 0xc85a10, style: 'stripes', knit: false }, pants: 0x8a7a5a, shoes: 0x6a4a2a, shoeAcc: 0xffffff,
    hat: () => { const g = new THREE.Group(), m = S.M.cloth(0xe8d4a0), b = S.M.cloth(0x8a5a2a); add(g, cyl(0.36, 0.37, 0.025, 48), m, 0, 0.175, 0.01); add(g, cyl(0.19, 0.22, 0.16, 40), m, 0, 0.255, 0.0); add(g, cyl(0.225, 0.225, 0.04, 40), b, 0, 0.2, 0.0); return bake(g); } })),
  camel: lazy(() => new Camel()), rat: lazy(() => new KRat()), cooler: lazy(() => cooler()), trough: lazy(() => trough()), desert: lazy(() => desert()), cactus: lazy(() => saguaro()),
  rock: lazy(() => { const g = new THREE.Group(); add(g, new THREE.IcosahedronGeometry(0.3, 3), MS.rock(), 0, 0.1, 0, 0.2, 0.5, 0.1, [1.2, 0.62, 1]); add(g, new THREE.IcosahedronGeometry(0.16, 2), MS.rock(), 0.28, 0.04, 0.15, 0.4, 0.2, 0, [1.1, 0.6, 1]); return bake(g); }),
  bottle: lazy(() => { const g = new THREE.Group(); add(g, cyl(0.045, 0.045, 0.2, 24), MS.glass(), 0, 0.1, 0); add(g, cyl(0.04, 0.04, 0.16, 20), MS.water(), 0, 0.085, 0); add(g, cyl(0.02, 0.02, 0.04, 12), S.M.gloss(0x2a7dff), 0, 0.22, 0); return g; }),
};

// ---------- layout ----------
export const P = { leo: V(-0.45, 0, 0.5), rat: V(0.25, 0, 1.2), camel: V(1.1, 0, -0.75), cooler: V(-0.98, 0, 1.35), trough: V(1.68, 0, 0.62), cactus: V(-3.2, 0, -3.5) };
const sun = (st, h, o) => { st.env = dayEnv(h, o); };
class Drops { constructor(n, seed) { this.n = n; this.mesh = pointsMesh(n, MS.drop()); const R = rngOf(seed); this.d = [...Array(n)].map(() => [R(), R(), R(), R()]); }
  set(T, s, src, on = 1, spread = 0.6, life = 0.5) { const a = s ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; const age = ((T / life + d[0]) % 1) * life; const vx = (d[1] - 0.5) * spread, vz = (d[2] - 0.5) * spread, vy = 0.6 + 0.9 * d[3];
    a[4 * i] = src.x + vx * age; a[4 * i + 1] = src.y + vy * age - 4.9 * age * age; a[4 * i + 2] = src.z + vz * age; a[4 * i + 3] = on ? 0.006 + 0.01 * d[3] : 1e-5; if (!on) a[4 * i + 1] = -99; } } }

function world(st, o = {}) { st.root.add(A.desert()); const cac = A.cactus(); place(cac, P.cactus.x, 0, P.cactus.z, 0, 0.6, 0); st.root.add(cac); const c2 = A.cactus().clone(); place(c2, 6.5, 0, -7.5, 0, 2.1, 0); c2.scale.setScalar(1.2); st.root.add(c2);
  const co = A.cooler(); place(co, P.cooler.x, 0, P.cooler.z, 0, 0.25, 0); st.root.add(co); const tr = A.trough(); place(tr, P.trough.x, 0, P.trough.z, 0, 0.35, 0); st.root.add(tr); const rk = A.rock(); place(rk, P.rat.x, 0, P.rat.z, 0, 0, 0); st.root.add(rk);
  const leo = A.leo(); leo.group.visible = true; st.root.add(leo.group); const cm = A.camel(); st.root.add(cm.g); const rt = A.rat(); st.root.add(rt.g); return { co, tr, leo, cm, rt, ...o }; }
const RATY = 0.275; // top of the rock
// default poses (the "start line" look of frame 0)
function leoHot(B, T, s, o = {}) { const L = B.leo; L.group.position.copy(P.leo); L.group.rotation.set(0, -0.25, 0); const sh = L.hipH + L.L.spine; const fan = 0.5 + 0.5 * Math.sin(T * 13);
  const p = pose({ face: withBlink(face('hot', { lx: -0.45, ly: -0.1, mOpen: 0.45 + 0.15 * Math.sin(T * 9) }), T, 1), ...o }); p.bend = 0.12 + 0.02 * Math.sin(T * 9); p.headP = 0.06; p.headY = -0.3; p.headR = 0.06 * Math.sin(T * 1.7);
  p.aR = IK(-0.36, sh + 0.2 + 0.05 * fan, 0.05 + 0.08 * fan, V(-1, 0, -0.4)); p.hR = hand(0.05, 1); p.hR.ry = 0.5 * fan; p.aL = IK(0.2, L.hipH + 0.08, 0.1, V(1, -0.3, -0.3)); p.hL = hand(0.6); L.apply(p, s, T, DT); }
function camelIdle(B, T, s, o = {}) { const C = B.cm; C.g.position.copy(P.camel); C.g.rotation.set(0, 0.35, 0); C.apply(s, { T, head: V(0.0, 2.12 + 0.02 * Math.sin(T * 2), 1.18), pitch: 0.05 + 0.04 * Math.sin(T * 1.3), yaw: -0.55 + 0.08 * Math.sin(T * 0.9), chew: 1, lid: 0.42, ...o }); }
function ratIdle(B, T, s, o = {}) { const R = B.rt; R.g.position.set(P.rat.x, RATY, P.rat.z); R.g.rotation.set(0, -0.15, 0); R.apply(s, { T, chew: 1, seed: 1, glasses: 0, glassesOn: false, hy: 0.15 * Math.sin(T * 1.4), ...o }); }

// ---------- SHOTS ----------
export const SHOTS = [
  // 0 FRAME 0 + hook: the three at the start, the cooler glistening in front, blazing noon sun
  { name: 'hook', t0: 0, t1: () => CUT.hookB, spp: 8,
    build(st) { const B = world(st); sun(st, 12.6); st.grade = grade(); const dr = new Drops(40, 3); st.root.add(dr.mesh); return (T, s) => { leoHot(B, T, s); camelIdle(B, T, s); ratIdle(B, T, s); B.co.userData.level(1); B.tr.userData.level(1);
      dr.set(T, s, V(P.cooler.x, 1.42, P.cooler.z), 0, 0.2); const u = T / CUT.humanA; cam(st, V(0.15, 1.0, 6.4).lerp(V(0.12, 1.0, 5.85), E.io2(u)), V(0.12, 1.0, 0.2), 54, 0.0, 0.005, V(0.2, 0.6, 1.2)); }; } },

  // 0b the prize: close on the cold water bottle, Leo behind it staring, panting
  { name: 'hookB', t0: () => CUT.hookB, t1: () => CUT.humanA, spp: 8,
    build(st) { const B = world(st); sun(st, 12.6); st.grade = grade(); const t0 = CUT.hookB, t1 = CUT.humanA; return (T, s) => { leoHot(B, T, s); camelIdle(B, T, s); ratIdle(B, T, s); B.co.userData.level(1 + 0.03 * Math.sin(T * 9)); B.tr.userData.level(1);
      const c = V(P.cooler.x, 1.15, P.cooler.z); const u = E.io2(smooth(t0, t1, T)); cam(st, c.clone().add(V(0.3, 0.02, 1.1)).lerp(c.clone().add(V(0.26, 0.0, 0.92)), u), c.clone().add(V(0.2, -0.1, -0.25)), 44, 0.02, 0.008, c.clone().add(V(0, 0, 0.15))); }; } },

  // 1 day one: close on Leo wilting while the sun races across the sky (shadows swing)
  { name: 'humanA', t0: () => CUT.humanA, t1: () => CUT.humanB, spp: 8,
    build(st) { const B = world(st); st.grade = grade(); const t0 = CUT.humanA, t1 = CUT.humanB; return (T, s) => { const u = smooth(t0, t1, T); sun(st, lerp(12.6, 17.2, (T - t0) / (t1 - t0)));
      const L = B.leo; leoHot(B, T, s); const p = pose({ face: withBlink(face('hot', { open: 0.55, squint: 0.5, lx: -0.3, mOpen: 0.7, tongue: 1 }), T, 2) }); const sh = L.hipH + L.L.spine; p.bend = 0.12 + 0.06 * u; p.headP = 0.02; p.headY = -0.2; p.headR = 0.1 * Math.sin(T * 4);
      p.aR = IK(-0.22, L.hipH + 0.1, 0.12, V(-1, -0.3, -0.3)); p.aL = IK(0.22, L.hipH + 0.1, 0.12, V(1, -0.3, -0.3)); p.hL = p.hR = hand(0.5); p.x = 0.03 * Math.sin(T * 3); L.apply(p, s, T, DT); camelIdle(B, T, s); ratIdle(B, T, s);
      const hp = V(P.leo.x + 0.05, 1.02, P.leo.z + 0.05); cam(st, hp.clone().add(V(0.2, 0.12, 1.75)).lerp(hp.clone().add(V(0.15, 0.1, 1.5)), u), hp.clone().add(V(0.0, -0.12, 0)), 42, 0.03, 0.008, hp); }; } },

  // 2 "is out!": Leo lunges at the cooler and drinks straight from the tap
  { name: 'humanB', t0: () => CUT.humanB, t1: () => CUT.camelA, spp: 8,
    build(st) { const B = world(st); sun(st, 13); st.grade = grade(); const t0 = CUT.humanB, t1 = CUT.camelA; const stream = new THREE.Mesh(cyl(0.012, 0.016, 1, 10), MS.stream()); st.root.add(stream); const dr = new Drops(60, 5); st.root.add(dr.mesh);
      return (T, s) => { const u = smooth(t0, t1, T), L = B.leo; camelIdle(B, T, s); ratIdle(B, T, s); B.tr.userData.level(1); B.co.userData.level(lerp(1, 0.55, smooth(t0 + 0.2, t1, T)));
        B.co.updateMatrixWorld(true); const tap = TAP.clone().applyMatrix4(B.co.matrixWorld); const k = E.out3(clamp((T - t0) / 0.28));
        const fw = V(Math.sin(0.25), 0, Math.cos(0.25)), sd = V(Math.cos(0.25), 0, -Math.sin(0.25)); const SG = +(process.env.SG || -1); const stand = tap.clone().addScaledVector(sd, -SG * 0.34).addScaledVector(fw, 0.02); stand.y = 0;
        L.group.position.copy(P.leo.clone().lerp(stand, k)); L.group.rotation.set(0, lerp(-0.25, 0.25 + 0.5 * SG, k), 0); L.group.updateMatrixWorld(true); const sh = L.hipH + L.L.spine;
        const p = pose({ face: withBlink(face('happy', { open: 0.15, mOpen: 0.85, mRound: 0.7, smile: 0.5, sweat: 0.8, lx: 0, ly: 0 }), T, 4) }); p.bend = lerp(0.1, 0.22, k); p.side = SG * lerp(0, 0.32, k); p.headR = SG * lerp(0, 0.55, k); p.headP = lerp(0.1, -0.22, k); if (k < 1) walk(p, (T - t0) * 3.5, { run: 1, stride: 0.2 });
        p.aL = { out: 0.5 + 0.3 * k, fwd: 0.2, bend: 0.6, tw: 0 }; p.aR = { out: 0.5 + 0.3 * k, fwd: 0.2, bend: 0.6, tw: 0 }; p.hL = p.hR = hand(0.3, 1); L.apply(p, s, T, DT); L.group.updateMatrixWorld(true);
        const mouth = V(0, -0.1, 0.2).applyMatrix4(L.head.matrixWorld); const on = T > t0 + 0.22 ? 1 : 0; const d = mouth.clone().sub(tap); stream.visible = !!on; stream.position.copy(tap.clone().lerp(mouth, 0.5)); stream.scale.set(1, Math.max(0.01, d.length()), 1); stream.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        dr.set(T, s, mouth, on, 0.9, 0.35); const f = V(tap.x, 0.9, tap.z); cam(st, f.clone().addScaledVector(fw, 2.5).addScaledVector(sd, -SG * 0.62).add(V(0, -0.06, 0)).lerp(f.clone().addScaledVector(fw, 2.15).addScaledVector(sd, -SG * 0.56).add(V(0, -0.04, 0)), u), f.clone().addScaledVector(sd, -SG * 0.34).add(V(0, 0.0, 0)), 42, -0.03, 0.006, mouth); }; } },

  // 3 days fly by: camel + rat unimpressed, sun sweeps, shadows spin, (only a soft dimming at "night")
  { name: 'camelA', t0: () => CUT.camelA, t1: () => CUT.camelB, spp: 8,
    build(st) { const B = world(st); st.grade = grade(); const t0 = CUT.camelA, t1 = CUT.camelB; return (T, s) => { const u = (T - t0) / (t1 - t0); sun(st, 9 + 24 * 2.6 * u);
      B.leo.group.visible = false; camelIdle(B, T, s, { lid: 0.55 }); ratIdle(B, T, s); B.co.userData.level(0.55); B.tr.userData.level(1);
      cam(st, V(0.2, 1.25, 4.4).lerp(V(0.45, 1.35, 4.0), E.io2(smooth(t0, t1, T))), V(0.9, 1.38, 0.0), 50, 0.02, 0, null); }; } },

  // 4 "gulps a hundred liters": camel head down in the trough, the water level drops fast, splashes
  { name: 'camelB', t0: () => CUT.camelB, t1: () => CUT.ratA, spp: 8,
    build(st) { const B = world(st); sun(st, 11.5); st.grade = grade(); const t0 = CUT.camelB, t1 = CUT.ratA; const dr = new Drops(70, 9); st.root.add(dr.mesh); return (T, s) => { const k = E.out3(clamp((T - t0) / 0.3)), u = smooth(t0, t1, T);
      B.leo.group.visible = false; ratIdle(B, T, s); B.co.userData.level(0.55); const lvl = lerp(1, 0.08, smooth(t0 + 0.15, t1 + 0.1, T)); B.tr.userData.level(lvl);
      const C = B.cm; C.g.position.copy(P.camel); C.g.rotation.set(0, 0.35, 0); C.g.updateMatrixWorld(true); B.tr.updateMatrixWorld(true); const tw = V(-0.1, 0.56, 0).applyMatrix4(B.tr.matrixWorld); const loc = C.g.worldToLocal(tw.clone());
      C.apply(s, { T, head: V(0, 2.12, 1.18).lerp(loc.add(V(0, 0.16, -0.22)), k), pitch: lerp(0.05, 0.6, k), yaw: -0.3 * k, chew: 0.6, lid: 0.6, gulp: 1 });
      dr.set(T, s, tw, T > t0 + 0.25 ? 1 : 0, 1.0, 0.4); cam(st, tw.clone().add(V(-0.55, 0.3, 1.6)).lerp(tw.clone().add(V(-0.45, 0.28, 1.3)), u), tw.clone().add(V(-0.1, 0.2, 0)), 46, 0.03, 0.006, tw); }; } },

  // 5 "the kangaroo rat?": close on the rat nibbling a seed on its rock while days keep flying by
  { name: 'ratA', t0: () => CUT.ratA, t1: () => CUT.ratB, spp: 8,
    build(st) { const B = world(st); st.grade = grade(); const t0 = CUT.ratA, t1 = CUT.ratB; return (T, s) => { const u = (T - t0) / (t1 - t0); sun(st, 10 + 24 * 2.4 * u);
      B.leo.group.visible = false; camelIdle(B, T, s, { lid: 0.7 }); ratIdle(B, T, s, { hy: 0.25 * Math.sin(T * 2), chew: 1 }); B.co.userData.level(0.55); B.tr.userData.level(0.08);
      const r = V(P.rat.x, RATY + 0.36, P.rat.z); cam(st, r.clone().add(V(0.15, 0.0, 1.15)).lerp(r.clone().add(V(0.1, -0.02, 0.92)), E.io2(smooth(t0, t1, T))), r.clone().add(V(0, 0.0, 0)), 40, 0.0, 0.004, r.clone().add(V(0, 0.05, 0.08))); }; } },

  // 6 "never drink at all!": the rat shakes its head at the water, the sunglasses drop onto its eyes
  { name: 'ratB', t0: () => CUT.ratB, t1: () => CUT.end, spp: 8,
    build(st) { const B = world(st); sun(st, 12.2); st.grade = grade(); const t0 = CUT.ratB, t1 = CUT.end; return (T, s) => { const u = smooth(t0, t1, T);
      B.leo.group.visible = false; camelIdle(B, T, s); B.co.userData.level(0.55); B.tr.userData.level(0.08);
      const sk = clamp((T - t0) / 0.5) * (1 - smooth(t0 + 0.5, t0 + 0.65, T)); const gl = E.out3(clamp((T - t0 - 0.55) / 0.2)); ratIdle(B, T, s, { chew: 0, seed: 1, shake: sk, glassesOn: true, glasses: gl, hy: 0.0 });
      const r = V(P.rat.x, RATY + 0.36, P.rat.z); cam(st, r.clone().add(V(-0.12, -0.02, 0.95)).lerp(r.clone().add(V(-0.08, -0.03, 0.8)), u), r.clone(), 38, -0.02, 0.004, r.clone().add(V(0, 0.06, 0.1))); }; } },

  // 7 "who did you pick?": back to the start-line view; Leo in the shade with a bottle, camel happy, rat cool in sunglasses
  { name: 'end', t0: () => CUT.end, t1: () => END, spp: 8,
    build(st) { const B = world(st); sun(st, 12.6); st.grade = grade(); return (T, s) => { const u = smooth(CUT.end, END, T); const L = B.leo; leoHot(B, T, s); const sh = L.hipH + L.L.spine;
      const p = pose({ face: withBlink(face('happy', { lx: 0.3 }), T, 5) }); p.headY = 0.2; p.aR = IK(-0.12, sh + 0.22, 0.2, V(-1, -0.3, -0.3)); p.hR = hand(0.75); p.aL = IK(0.2, L.hipH + 0.08, 0.1, V(1, -0.3, -0.3)); L.apply(p, s, T, DT);
      
      camelIdle(B, T, s, { lid: 0.2 }); ratIdle(B, T, s, { chew: 0, seed: 0, glassesOn: true, glasses: 1, hy: -0.1 }); B.co.userData.level(0.55); B.tr.userData.level(0.08);
      const f0p = V(0.3, 0.82, 4.35), f0t = V(0.15, 0.78, 0.2); cam(st, V(0.2, 0.85, 4.2).lerp(V(0.15, 1.0, 6.4), E.io2(u)), V(0.15, 0.78, 0.6).lerp(V(0.12, 1.0, 0.2), E.io2(u)), lerp(50, 54, E.io2(u)), 0, 0.005, V(0.2, 0.6, 1.2)); void f0p; void f0t; }; } },
];
for (const h of SHOTS) { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; }
fs.writeFileSync(DIR + 'shots.json', JSON.stringify(SHOTS.map((h) => ({ name: h.name, T0: h.T0, T1: h.T1, f0: Math.round(h.T0 * 60) }))));
