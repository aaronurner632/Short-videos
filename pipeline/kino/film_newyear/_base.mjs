// "What if your country deleted a whole day?" (Samoa, Dec 2011) – assets + helpers. update(T, slot) poses everything for global time T.
import fs from 'node:fs';
import { THREE, Mat, Env, GradeP, bake, MF, pointsMesh, texFromCanvas, texUpdate, createCanvas } from '../kino/kino.mjs';
import { V, Q, E, key, spr, hit, pulse, wob, noise1, hash, rngOf, clamp, lerp, smooth, PI, TAU, softBox, blink, tex } from '../kino/geo.mjs';
import { Char, pose, walk, blendObj, FACE } from '../kino/char.mjs';
import * as S from '../kino/sets.mjs';
import * as P from '../kino/props.mjs';
const DIR = new URL('.', import.meta.url).pathname;
export const TL = JSON.parse(fs.readFileSync(DIR + 'timeline.json'));
const w = (l, i) => TL.lines[l].words[i][1]; const DT = 0.5 / 60;
export const TAIL = 1.5; export const END = TL.total + TAIL;
const lazy = (f) => { let v; return () => v ??= f(); };
const baked = (f, ...a) => bake(f(...a));
const add = S.add; const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s); const sph = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
const flipUV = (p) => { const u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return p; };
const card = (w, h, t, o = {}) => new THREE.Mesh(flipUV(new THREE.PlaneGeometry(w, h)), new Mat({ color: 0xffffff, rough: o.rough ?? 0.8, tex: t, ...(o.m ?? {}) }));

const FONT = (n, s) => `${s}px Anton`;
export function signT(lines, o = {}) { return tex(o.w ?? 1024, o.h ?? 512, (x, W, H) => { x.fillStyle = o.bg ?? '#fff6e0'; x.fillRect(0, 0, W, H); if (o.border !== false) { x.strokeStyle = o.border ?? '#3a2a1c'; x.lineWidth = 22; x.strokeRect(11, 11, W - 22, H - 22); } x.textAlign = 'center'; x.textBaseline = 'middle'; const n = lines.length; lines.forEach((l, i) => { const [s, c, f] = Array.isArray(l) ? l : [l]; x.fillStyle = c ?? '#1c2030'; x.font = FONT('b', f ?? Math.min(170, H / (n + 0.4) * 0.78)); x.fillText(s, W / 2, H * (i + 0.5) / n + 6); }); }, 1); }
// ---------- particles (from film_sound) ----------
export class Flakes { // spheres in a box, deterministic
  constructor(n, box, o = {}) { this.n = n; this.box = box; this.o = { v: 1.0, r: [0.008, 0.024], sway: 0.25, up: false, seed: 1, near: null, ...o }; this.mesh = pointsMesh(n, o.mat ?? (Flakes.m ??= new Mat({ color: 0xffffff, rough: 0.9, sss: 1, sssColor: [0.8, 0.9, 1], emit: 0xd8e8ff, emitK: 0.18, mask: 1, flags: MF.flake }))); const R = rngOf(this.o.seed * 7 + 1); this.d = [...Array(n)].map(() => [R(), R(), R(), R(), R(), R()]); }
  set(t, slot, ox = 0, oy = 0, oz = 0, amt = 1, rs = 1) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0, [bx, by, bz] = this.box, o = this.o; for (let i = 0; i < this.n; i++) { const d = this.d[i]; const sp = o.v * (0.6 + 0.8 * d[3]); let y = d[1] * by + (o.up ? 1 : -1) * sp * t; y = ((y % by) + by) % by; const e = Math.min(1, Math.min(y, by - y) / (by * 0.06)); a[4 * i] = ox + (d[0] - 0.5) * bx + o.sway * Math.sin(t * (0.8 + d[4]) + d[5] * TAU); a[4 * i + 1] = oy + y; a[4 * i + 2] = oz + (d[2] - 0.5) * bz + o.sway * Math.cos(t * (0.7 + d[3]) + d[4] * TAU); a[4 * i + 3] = i / this.n < amt ? lerp(o.r[0], o.r[1], d[4] * d[4]) * e * rs + 1e-4 : 1e-5; } }
}
export class Burst { // ballistic snow burst
  constructor(n, o = {}) { this.o = { v: 3, r: [0.015, 0.06], g: 6, cone: 0.9, seed: 3, spread: 0.3, ...o }; this.n = n; this.mesh = pointsMesh(n, Flakes.m ??= new Mat({ color: 0xffffff, rough: 0.9, sss: 1, sssColor: [0.8, 0.9, 1], emit: 0xd8e8ff, emitK: 0.18, mask: 1, flags: MF.flake })); const R = rngOf(this.o.seed); this.d = [...Array(n)].map(() => [R() * TAU, R(), R(), R(), R() - 0.5, R() - 0.5]); }
  set(t, slot, t0, x, y, z) { const a = slot ? this.mesh.geometry.userData.pts.p1 : this.mesh.geometry.userData.pts.p0, o = this.o, u = t - t0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (u <= 0) { a[4 * i] = x; a[4 * i + 1] = y - 5; a[4 * i + 2] = z; a[4 * i + 3] = 1e-5; continue; } const s = o.v * (0.35 + 0.9 * d[1]), up = s * lerp(0.35, 1, d[2]), ho = s * o.cone * (1.1 - d[2] * 0.7), dr = (1 - Math.exp(-2.2 * u)) / 2.2; a[4 * i] = x + d[4] * o.spread + Math.cos(d[0]) * ho * dr; a[4 * i + 1] = Math.max(y - 0.02, y + up * dr - 0.5 * o.g * u * u * 0.55); a[4 * i + 2] = z + d[5] * o.spread + Math.sin(d[0]) * ho * dr; a[4 * i + 3] = lerp(o.r[0], o.r[1], d[3] * d[3]) * clamp(1.25 - u * 0.55, 0, 1) + 1e-5; } }
}
// ================= helpers + SHOTS =================
const GY = 0.0;
const lw = (l) => w(l, 0) - 0.06; // cut just before a line starts
const cam = (st, p, t, fov = 40, roll = 0, lens = 0, focus = null) => { st.cam.pos.copy(p); st.cam.target.copy(t); st.cam.fov = fov; st.cam.roll = roll; st.cam.lens = lens; st.cam.focus = focus; };
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const mixYaw = (a, b, k) => { const d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * k; };
const headY = (c) => c.hipH + c.L.spine + 0.2 * (c.o.headK ?? 1);
const talk = (T, a, b) => (T > a && T < b ? Math.max(0, 0.5 * Math.sin(T * 19) + 0.35 * Math.sin(T * 31 + 1) + 0.25) : 0);
function idle(p, T, s = 0, k = 1) { p.bend += 0.025 * k * Math.sin(T * 1.7 + s); p.headR += 0.05 * k * Math.sin(T * 1.3 + s); p.headY += 0.07 * k * Math.sin(T * 0.9 + s); p.hip += 0.006 * Math.sin(T * 2.2 + s); return p; }
const IK = (c, s, x, y, z, pole, thumb) => ({ ik: V(x, y, z), pole: pole ?? V(s * 0.7, -0.4, -0.4), thumb: thumb ?? V(0, 1, 0) });
const restArm = (c, s, T = 0, ph = 0) => IK(c, s, s * 0.2, c.hipH - 0.04 + 0.01 * Math.sin(T * 2 + ph), 0.05);
const fistsUp = (c, s, k = 1, T = 0) => { const sh = c.hipH + c.L.spine; return IK(c, s, lerp(s * 0.2, s * 0.3, k), lerp(c.hipH - 0.04, sh + 0.42 + 0.03 * Math.sin(T * 9 + s), k), lerp(0.05, 0.1, k), V(s * 1, -0.3, -0.3)); };
const hand = (curl = 0.35, sp = 0) => ({ curl, sp, rx: 0, ry: 0, rz: 0 });
const gp = (c, x, y, z) => V(x, y, z).applyMatrix4(c.group.matrixWorld);
const place = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const attach = (obj, M, off) => { obj.matrixAutoUpdate = false; obj.matrix.copy(M); if (off) obj.matrix.multiply(off); };
const TRS = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s));
const F = { happy: { smile: 0.95, mOpen: 0.55, mWide: 0.75, squint: 0.35, browY: 0.5 }, calm: { smile: 0.55 }, shock: { open: 1.32, pupil: 0.6, mOpen: 0.6, mWide: 0.35, mRound: 0.7, smile: 0, browY: 1.3, browA: 0.6 }, oops: { open: 1.15, pupil: 0.85, mOpen: 0.32, mWide: 0.85, smile: -0.25, browY: 0.8, browA: 1.1, teeth: 1, tongue: 0, sweat: 0.5 }, sad: { smile: -0.6, browA: 1.0, browY: 0.5, mOpen: 0.1, open: 0.9, tear: 0.4 }, angry: { browA: -1.0, browY: -0.2, smile: -0.4, mOpen: 0.3, mWide: 0.6, open: 0.9 }, cheer: { smile: 1, mOpen: 0.85, mWide: 0.8, squint: 0.55, browY: 0.8, blush: 0.6 }, think: { smile: -0.1, browA: 0.6, browY: 0.6, lx: 0.4, ly: 0.35, mWide: 0.35 } };
const face = (n, o = {}) => ({ ...FACE, ...F[n], ...o }); const withBlink = (f, t, s = 0) => { f.open *= 1 - blink(t, s); return f; };
function lookPose(c, T, look, s = 0, o = {}) { const P0 = c.group.position; const p = o.p ?? pose({ face: withBlink(face(o.f ?? 'calm', o.fo ?? {}), T + s, s) }); const yaw = yawTo(P0, look) - c.group.rotation.y; const hy = P0.y + headY(c); const pit = Math.atan2(look.y - hy, Math.hypot(look.x - P0.x, look.z - P0.z)); p.headY += clamp(yaw, -1.1, 1.1) * 0.75; p.twist += clamp(yaw, -1.1, 1.1) * 0.25; p.headP += clamp(-pit, -0.6, 0.4) * 0.8; if (!o.keepArms) { p.aL = restArm(c, 1, T, s); p.aR = restArm(c, -1, T, s + 1); } idle(p, T, s, o.idle ?? 1); return p; }
// point at a world point with the right (s=-1) or left (s=1) arm; world target converted into group space
function pointAt(c, s, world, k = 1, T = 0) { c.group.updateMatrixWorld(true); const loc = world.clone().applyMatrix4(c.group.matrixWorld.clone().invert()); const sh = V(s * 0.17, c.hipH + c.L.spine - 0.02, 0); const d = loc.clone().sub(sh).normalize(); const tgt = sh.clone().addScaledVector(d, 0.56 + 0.01 * Math.sin(T * 6)); return blendObj(restArm(c, s, T), IK(c, s, tgt.x, tgt.y, tgt.z, V(s * 0.6, -0.8, -0.2), V(0, 1, 0)), k); }
const pointHand = () => ({ curl: 0.9, sp: 0, rx: 0, ry: 0, rz: 0, point: 1 });
// ---------- looks ----------
const dayEnv = (o = {}) => new Env({ sunDir: [0.42, 0.78, 0.46], sunAngle: 1.0, sunColor: [1.0, 0.9, 0.72], sunK: 4.2, zenith: [0.1, 0.38, 1.2], horizon: [0.75, 1.0, 1.35], ground: [0.8, 0.74, 0.6], hpow: 0.42, skyCam: 1.0, skyGI: 0.85, glow: [0.5, 0.36, 0.16], glowPow: 9, ambUp: [0.42, 0.58, 0.9], ambDn: [0.62, 0.55, 0.42], ambK: 0.5, fogColor: [0.75, 0.95, 1.25], fogDen: 0.003, fogStart: 25, fogMax: 0.5, ...o });
const dayGrade = (o = {}) => new GradeP({ exposure: 0.78, contrast: 1.07, saturation: 1.22, vignette: 0.12, bloom: 0.07, sharpen: 0.45, look: 0.45, ...o });
const roomGrade = (o = {}) => new GradeP({ exposure: 0.95, contrast: 1.05, saturation: 1.14, vignette: 0.2, bloom: 0.1, sharpen: 0.45, look: 0.4, ...o });
const nightEnv = (o = {}) => new Env({ sunDir: [0.35, 0.55, 0.5], sunAngle: 1.6, sunColor: [0.55, 0.68, 1.0], sunK: 0.6, zenith: [0.02, 0.035, 0.12], horizon: [0.16, 0.12, 0.3], ground: [0.14, 0.13, 0.18], hpow: 0.5, skyCam: 1.0, skyGI: 0.7, glow: [0, 0, 0], glowPow: 8, ambUp: [0.32, 0.36, 0.62], ambDn: [0.3, 0.24, 0.26], ambK: 0.5, fogColor: [0.1, 0.1, 0.22], fogDen: 0.004, fogStart: 20, fogMax: 0.55, ...o });
const nightGrade = (o = {}) => new GradeP({ exposure: 1.3, contrast: 1.08, saturation: 1.28, vignette: 0.2, bloom: 0.22, sharpen: 0.45, look: 0.4, ...o });
const sepia = (o = {}) => new GradeP({ exposure: 0.85, contrast: 1.12, saturation: 0.12, tint: [1.18, 1.0, 0.74], vignette: 0.45, bloom: 0.06, sharpen: 0.4, grain: 0.03, look: 0.3, ...o });

