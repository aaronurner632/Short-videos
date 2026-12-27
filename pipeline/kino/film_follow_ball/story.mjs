// "Follow the ball" – one unbroken 10.4 s take that loops. update(T, slot) poses everything for time T (0..D).
import fs from 'node:fs';
import { THREE, Env, GradeP } from '../kino/kino.mjs';
import { V, Q, E, key, spr, hit, pulse, wob, clamp, lerp, smooth, PI, TAU, blink } from '../kino/geo.mjs';
import { pose, blendObj, FACE } from '../kino/char.mjs';
import * as A from './assets.mjs';
const { SX, SZ, GY, BR, CUP, TY } = A; const DIR = new URL('.', import.meta.url).pathname;
export const D = 10.5, DT = 0.5 / 60;
const ENVL = fs.existsSync(DIR + 'mouth.json') ? JSON.parse(fs.readFileSync(DIR + 'mouth.json')) : null; const talk = (T) => { if (!ENVL) return T < 0.75 ? 0.5 + 0.5 * Math.sin(T * 24) : 0; const f = T * 60, i = Math.floor(f); return lerp(ENVL[i] ?? 0, ENVL[i + 1] ?? 0, f - i); };

// ---------- choreography ----------
export const BT = { slam: 0.46, num: [5.45, 5.64, 5.81], grab: 6.28, lift: 6.32, seen: 6.47, bow: 6.86, chomp: 7.20, up: 7.24, freeze: 7.82, paw: 8.12, look2: 8.88, tilt: 9.02, drop: 9.80, props: 3.3, head: 6.8 };
const SW = [[1, 2], [0, 1], [1, 2], [0, 1], [0, 2], [0, 1], [1, 2], [0, 2]], DU = [0.50, 0.44, 0.40, 0.36, 0.42, 0.32, 0.30, 0.38], HP = [0.14, 0.13, 0.12, 0.13, 0.12, 0.11, 0.12];
export const SWAPS = []; { let t = 0.90; const o = [0, 1, 2]; SW.forEach(([a, b], k) => { const n = SW[k + 1]; let fr; if (!n) fr = 'L'; else { const dR = Math.abs(n[0] - b), dL = Math.abs(n[1] - a); fr = dR > dL ? 'R' : dL > dR ? 'L' : (k % 2 ? 'R' : 'L'); } SWAPS.push({ a, b, t0: t, t1: t + DU[k], ca: o[a], cb: o[b], front: fr, depth: b - a > 1 ? 0.156 : 0.089 }); [o[a], o[b]] = [o[b], o[a]]; t += DU[k] + (HP[k] ?? 0); }); SWAPS.end = o; }
BT.pawL = (SWAPS[3].t1 + SWAPS[4].t0) / 2; BT.pawR = (SWAPS[4].t1 + SWAPS[5].t0) / 2; // hands turn into paws in the middle of a fast hop
export const TEND = SWAPS[SWAPS.length - 1].t1, BALLCUP = 1; const midCup = SWAPS.end[1], rightCup = SWAPS.end[2]; if (midCup !== BALLCUP) throw new Error('ball does not end in the middle');
const eS = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
function cupXZ(c, T) { let s0 = c; for (const s of SWAPS) { if (T <= s.t0) break; const m = s.ca === c ? 1 : s.cb === c ? -1 : 0; if (!m) continue; const f = m > 0 ? s.a : s.b, to = m > 0 ? s.b : s.a; if (T >= s.t1) { s0 = to; continue; } const th = PI * eS((T - s.t0) / (s.t1 - s.t0)), xa = SX[f], xb = SX[to]; const front = (m > 0 ? 'R' : 'L') === s.front; return [(xa + xb) / 2 - Math.cos(th) * (xb - xa) / 2, SZ + (front ? 1 : -1) * Math.sin(th) * s.depth]; } return [SX[s0], SZ]; }
// hover pose of the lifted middle cup: same at T = 0 and T = D (loop)
const HOV = { x: -0.125, y: 0.195, z: 0.02, rz: 0.62, rx: -0.12 };
function cupM(c, T) { // -> matrix (origin = rim centre)
  let [x, z] = cupXZ(c, T), y = 0, rx = 0, rz = 0; const h = 1 / 90, a = cupXZ(c, T - h), b = cupXZ(c, T + h); rz = clamp((a[0] + b[0] - 2 * x) / h / h * 0.011, -0.13, 0.13); rx = clamp(-(a[1] + b[1] - 2 * z) / h / h * 0.011, -0.13, 0.13); y = CUP.r0 * (Math.abs(Math.sin(rz)) + Math.abs(Math.sin(rx))) * 0.85;
  if (c === BALLCUP) {
    if (T < BT.slam + 0.4) { const w = 0.012 * Math.sin(T * 9); const k = (...q) => key(T, ...q); const u = T < BT.slam ? 0 : 1; if (!u) { x += k([0, HOV.x], [BT.slam - 0.2, HOV.x - 0.03, 'io2'], [BT.slam - 0.085, -0.028, 'io2'], [BT.slam, 0, 'out2']); y += k([0, HOV.y], [BT.slam - 0.2, HOV.y + 0.05, 'io2'], [BT.slam - 0.085, 0.14, 'io2'], [BT.slam, 0, 'in2']) + w * (1 - smooth(0.05, 0.2, T)); z += k([0, HOV.z], [BT.slam - 0.085, 0.004], [BT.slam, 0]); rz += k([0, HOV.rz], [BT.slam - 0.2, HOV.rz + 0.14, 'io2'], [BT.slam - 0.085, 0.16, 'io2'], [BT.slam, 0, 'out2']); rx += k([0, HOV.rx], [BT.slam - 0.085, 0], [BT.slam, 0]); } else { rz += 0.05 * hit(T, BT.slam, 11, 13); y += 0.004 * Math.abs(hit(T, BT.slam, 9, 12)); } }
    if (T > BT.lift) { const k = E.back(clamp((T - BT.lift) / 0.26)), k2 = smooth(BT.seen + 0.1, BT.bow + 0.1, T), k3 = smooth(D - 0.75, D - 0.12, T); const lx = lerp(lerp(-0.06, -0.205, k2), HOV.x, k3), ly = lerp(lerp(0.185, 0.215, k2), HOV.y, k3), lz = lerp(lerp(0.0, 0.035, k2), HOV.z, k3), r = lerp(lerp(0.42, 0.7, k2), HOV.rz, k3), r2 = lerp(lerp(-0.25, -0.2, k2), HOV.rx, k3); const e = smooth(BT.seen, BT.seen + 0.5, T) * (1 - smooth(D - 0.6, D - 0.1, T)); x += lx * k; y += ly * k + 0.008 * e * Math.sin(T * 4.2); z += lz * k; rz += r * k + 0.05 * e * wob(T * 1.3, 3); rx += r2 * k; const w = 0.012 * Math.sin((T - D) * 9) * smooth(D - 0.3, D, T); y += w; }
  }
  { const sl = SWAPS.end.indexOf(c), t0 = BT.num[sl]; if (T > t0 && T < t0 + 0.7) { const u = clamp((T - t0) / 0.17); y += 0.030 * Math.sin(PI * u); rz += (sl - 1) * -0.10 * Math.sin(PI * u) + 0.035 * hit(T, t0 + 0.17, 10, 14); rx += -0.07 * Math.sin(PI * u); } }
  if (c === rightCup && T > BT.chomp) rz += 0.03 * hit(T, BT.chomp + 0.02, 8, 12);
  const m = new THREE.Matrix4().compose(V(x, GY + y, z), Q().setFromEuler(new THREE.Euler(rx, 0, rz, 'YXZ')), V(1, 1, 1)); return m;
}
// ---------- hands ----------
const YAW = { R: 0.24, L: -0.24 }; const basisQ = (f, th) => { f = f.clone().normalize(); th = th.clone().addScaledVector(f, -th.dot(f)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(th), f, th)); };
const gripQ = (h) => basisQ(V(Math.sin(YAW[h]), -0.10, Math.cos(YAW[h])), V(h === 'L' ? -1 : 1, 0, 0));
function onCup(h, c, T, off = 0.047) { const m = cupM(c, T), q = Q().setFromRotationMatrix(m).multiply(gripQ(h)); const p = V(-Math.sin(YAW[h]) * off, CUP.h + 0.0195, -Math.cos(YAW[h]) * off).applyMatrix4(m); return { p, q, curl: 0.5 }; }
const lerpH = (a, b, k, lift = 0) => { const p = a.p.clone().lerp(b.p, k); p.y += Math.sin(PI * k) * lift; return { p, q: a.q.clone().slerp(b.q, k), curl: lerp(a.curl, b.curl, k) }; };
const BEHIND = { R: { p: V(-0.20, 0.50, -0.13), q: basisQ(V(0.1, -0.5, 0.85), V(1, 0, 0)), curl: 0.3 }, L: { p: V(0.20, 0.50, -0.13), q: basisQ(V(-0.1, -0.5, 0.85), V(-1, 0, 0)), curl: 0.3 } };
export function handAt(h, T) {
  const cupOf = (s) => h === 'R' ? s.ca : s.cb; const n = SWAPS.length;
  if (T <= SWAPS[0].t0) return onCup(h, h === 'R' ? BALLCUP : 2, T);
  for (let k = 0; k < n; k++) { const s = SWAPS[k]; if (T <= s.t1) return onCup(h, cupOf(s), T); const nx = SWAPS[k + 1]; if (nx && T < nx.t0) { const c0 = cupOf(s), c1 = cupOf(nx); if (c0 === c1) return onCup(h, c0, T); const u = eS((T - s.t1) / (nx.t0 - s.t1)), a = onCup(h, c0, T), b = onCup(h, c1, T); const d = a.p.distanceTo(b.p); return lerpH(a, b, u, 0.035 + 0.13 * d); } }
  const last = onCup(h, cupOf(SWAPS[n - 1]), T);
  if (h === 'R') {
    if (T < BT.grab - 0.24) return lerpH(last, BEHIND.R, eS((T - TEND) / 0.3), 0.07); if (T < BT.grab) return lerpH(BEHIND.R, onCup('R', BALLCUP, T), eS((T - BT.grab + 0.24) / 0.24), 0.09); return onCup('R', BALLCUP, T);
  }
  if (T < BT.bow) return lerpH(last, BEHIND.L, eS((T - TEND) / 0.3), 0.07);
  // left paw: rests on the counter while he snatches the ball, then he looks at it, then back onto the right cup
  const cnt = { p: V(0.235, TY + 0.052, 0.13), q: basisQ(V(-0.05, -0.12, 1), V(-1, 0, 0)), curl: 0.2 }; const up = { p: V(0.226 + 0.006 * Math.sin(T * 5), 0.775 + 0.012 * Math.sin(T * 7), 0.30), q: basisQ(V(0.12, 1, 0.12), (() => { const f = 2.75 * (E.io2(clamp((T - BT.paw - 0.24) / 0.17)) - E.io2(clamp((T - BT.paw - 0.53) / 0.17))) + 0.25 + 0.12 * Math.sin(T * 6); return V(-Math.cos(f), 0.05, Math.sin(f)); })()), curl: 0.05 };
  let r = lerpH(BEHIND.L, cnt, eS((T - BT.bow) / 0.22), 0.02); r = lerpH(r, up, E.io2(clamp((T - BT.paw) / 0.3)), 0.02); if (T > BT.look2 + 0.12) r = lerpH(r, onCup('L', rightCup, T), eS((T - BT.look2 - 0.12) / 0.62), 0.03); return r;
}
const upK = (h, T) => { let k = 0; SWAPS.forEach((s, i) => { if (s.front !== h) return; const nx = SWAPS[i + 1]?.t0 ?? s.t1 + 0.2; k = Math.max(k, smooth(s.t0, s.t0 + 0.35 * (s.t1 - s.t0), T) * (1 - smooth(s.t1, nx, T))); }); return k; };
// ---------- body ----------
const face = (o = {}) => ({ ...FACE, ...o });
const MOUTH = V(0, -0.128, 0.279); // ball in the dog's mouth (head space)
let BOW = null;
function bodyPose(T, char) {
  const R = handAt('R', T), L = handAt('L', T); const p = pose(); const act = smooth(0.8, 1.05, T) * (1 - smooth(TEND, TEND + 0.3, T)); const ax = (R.p.x + L.p.x) / 2, dz = L.p.z - R.p.z;
  p.z = -0.07; p.bend = lerp(0.17, 0.2, act) + 0.012 * Math.sin(T * 2.1); p.twist = clamp(-0.9 * dz * act, -0.32, 0.32) + 0.03 * Math.sin(T * 1.3) * (1 - act); p.side = clamp(-0.55 * ax * act, -0.12, 0.12); p.hx = clamp(0.22 * ax * act, -0.03, 0.03); p.shrug = 0.25 + 0.35 * act; p.hip = 0;
  for (const s of SWAPS) { p.hip += -0.010 * Math.sin(PI * clamp((T - s.t0) / (s.t1 - s.t0))); }
  p.hip += -0.012 * pulse(T, BT.slam, 0.03, 0.22); p.bend += 0.10 * pulse(T, BT.slam - 0.04, 0.05, 0.3);
  // question: straightens up, waits
  const q = smooth(TEND + 0.05, TEND + 0.35, T) * (1 - smooth(BT.bow - 0.05, BT.bow + 0.05, T)); p.bend -= 0.13 * q; p.hip += 0.012 * q;
  p.headP = -0.16; p.headR = 0.05 * Math.sin(T * 1.7 + 0.4); p.headY = 0.05 * Math.sin(T * 1.9);
  // the bow: snout goes for the ball
  const b = E.io2(clamp((T - BT.bow) / (BT.chomp - BT.bow))) * (1 - clamp(spr(T, BT.up, 2.1, 0.62), 0, 1.14)); if (Math.abs(b) > 1e-4) { const bend0 = p.bend, h0 = p.headP; p.bend = lerp(bend0, 1.02, b); p.headP = lerp(h0, 0.34, b); p.headY *= 1 - b; p.headR *= 1 - b; p.twist *= 1 - b; p.side *= 1 - b; p.hx *= 1 - b; if (BOW) { p.z += BOW.z * b; p.y += BOW.y * b; } }
  // dog discovers himself
  if (T > BT.up) {
    const fz = spr(T, BT.freeze, 3.2, 0.42), lk = E.io2(clamp((T - BT.paw - 0.03) / 0.26)) * (1 - E.io2(clamp((T - BT.look2) / 0.22))), tl = spr(T, BT.tilt, 2.4, 0.4) * (1 - smooth(BT.drop - 0.02, BT.drop + 0.3, T)), end = smooth(D - 0.7, D - 0.05, T), wd = smooth(BT.drop, BT.drop + 0.16, T) * (1 - smooth(D - 0.42, D - 0.1, T));
    p.bend += (-0.10 * fz) * (1 - end) * (1 - smooth(BT.look2, BT.look2 + 0.4, T)); p.shrug += 0.5 * fz * (1 - smooth(BT.look2, BT.look2 + 0.5, T)); p.headP += -0.07 * fz * (1 - lk) * (1 - end); p.headY += 0.42 * lk; p.headP += 0.16 * lk; p.headR += -0.10 * lk + 0.30 * tl; p.headP += 0.26 * wd; p.headY *= 1 - 0.8 * end;
    const m0 = [0.05 * Math.sin(0.4), 0]; p.headR = lerp(p.headR, m0[0], smooth(D - 0.3, D, T)); p.headY = lerp(p.headY, 0, smooth(D - 0.3, D, T)); p.twist = lerp(p.twist, 0, smooth(D - 0.3, D, T)); p.bend = lerp(p.bend, 0.17, smooth(D - 0.3, D, T)); p.shrug = lerp(p.shrug, 0.25, smooth(D - 0.35, D, T)); p.side = lerp(p.side, 0, smooth(D - 0.3, D, T)); p.hx *= 1 - smooth(D - 0.3, D, T); p.headP = lerp(p.headP, -0.16, smooth(D - 0.3, D, T)); p.hip *= 1 - smooth(D - 0.3, D, T);
  }
  if (T < 0.6) { p.headY *= smooth(0, 0.5, T); }
  const pole = (h) => { const sg = h === 'L' ? 1 : -1; return V(sg * 0.75, -0.5, -0.35).lerp(V(sg * 0.55, 0.62, -0.25), upK(h, T)); }; p.aR = { ik: R.p, pole: pole('R'), stretch: 1.3 }; p.aL = { ik: L.p, pole: pole('L'), stretch: 1.3 }; p.hR = { curl: R.curl, sp: 0.3, q: R.q, thumb: 0.35 }; p.hL = { curl: L.curl, sp: 0.3, q: L.q, thumb: 0.35 };
  // Leo's face
  const tk = talk(T) * (T < 1 ? 1 : 0), dn = smooth(0.56, 0.74, T); p.face = face({ open: 1.04 - 0.16 * dn, ly: -0.95 * dn, lx: 0.25 * Math.sin(T * 3) * dn, smile: 0.85, mOpen: 0.12 + 0.62 * tk, mWide: 0.72 - 0.1 * tk, browY: 0.35 + 0.5 * pulse(T, 0.02, 0.1, 0.4), browYL: 0.5 * (1 - dn), browA: -0.12, squint: 0.16, blush: 0.6 }); p.face.open *= 1 - blink(T + 0.95, 1) * smooth(0.5, 0.6, T);
  return p;
}
function solveBow(char) { BOW = { z: 0, y: 0 }; const tgt = V(0, GY + BR, SZ); for (let i = 0; i < 4; i++) { const F = char.frame(bodyPose(BT.chomp, char)); const m = MOUTH.clone().applyQuaternion(F.qh).add(F.headC); BOW.z += tgt.z - m.z; BOW.y += tgt.y - m.y; } return BOW; }
// ---------- ball ----------
function ballAt(T, headM) { // -> [pos, rot euler]
  const rest = V(0, GY + BR, SZ); if (T < BT.slam) T += D; if (T < BT.chomp) { if (T < BT.lift) { const m = cupM(BALLCUP, T); return [V(m.elements[12], GY + BR, m.elements[14]), [0, 0, 0]]; } const w = 0.012 * hit(T, BT.lift + 0.05, 3, 5); return [rest.clone().add(V(w, 0, 0)), [0, 0, -w / BR]]; }
  if (T < BT.drop) return [MOUTH.clone().add(V(0, 0.004 * Math.max(0, hit(T, BT.chomp + 0.3, 6, 5)), 0)).applyMatrix4(headM(T)), headRot(headM(T))];
  const s = MOUTH.clone().applyMatrix4(headM(BT.drop)), g = 9.8, h = s.y - rest.y; let u = T - BT.drop; const t1 = Math.sqrt(2 * h / g); let y; if (u < t1) y = h - 0.5 * g * u * u; else { let v = g * t1 * 0.5, t = t1; y = 0; for (let i = 0; i < 6; i++) { const d = 2 * v / g; if (u < t + d) { const q = u - t; y = v * q - 0.5 * g * q * q; break; } t += d; v *= 0.5; } } const k = clamp(u / t1); return [V(lerp(s.x, rest.x, k), rest.y + Math.max(0, y), lerp(s.z, rest.z, k)), [TAU * E.out2(clamp(u / 0.78)), 0, 0]];
}
const headRot = (m) => { const e = new THREE.Euler().setFromRotationMatrix(m, 'XYZ'); return [e.x, e.y, e.z]; };
// ---------- camera ----------
const wide = (T) => ({ p: V(0.0, 0.975, 2.72 - 0.035 * T), t: V(0, 0.862, 0.1), f: 34 }); const close = (T) => { const u = smooth(1.9, 6.6, T); return { p: V(0.0, 1.40 - 0.05 * u, 1.46 - 0.07 * u), t: V(0, 0.442 + 0.012 * u, 0.47 - 0.035 * u), f: 38 }; };
function camera(cam, T, ballP) {
  const kin = E.io3(clamp((T - 0.36) / 1.36)); const whip = clamp(spr(T, BT.up + 0.02, 1.75, 0.68), 0, 1.06); const W = T < 5 ? wide(T) : (() => { const a = reveal(T), b = wide(T - D), e = E.io3(clamp((T - BT.drop + 0.08) / (D - 0.06 - BT.drop + 0.08))); return { p: a.p.lerp(b.p, e), t: a.t.lerp(b.t, e), f: 34 }; })(), C = close(T); let k = T < 5 ? kin : 1 - whip;
  const P0 = W.p.clone().lerp(C.p, k), T0 = W.t.clone().lerp(C.t, k); const f = lerp(W.f, C.f, k) - 2.6 * spr(T, BT.freeze, 3.4, 0.5) * (1 - smooth(BT.drop - 0.05, BT.drop + 0.35, T)); let sway = 0; for (const s of SWAPS) { const u = clamp((T - s.t0) / (s.t1 - s.t0)); sway += Math.sin(PI * u) * (s.front === 'R' ? 1 : -1) * 0.012 * (s.b - s.a); }
  const sh = 0.010 * hit(T, BT.slam, 13, 11) + 0.008 * hit(T, BT.chomp, 12, 9) + 0.004 * hit(T, BT.lift + 0.12, 10, 10); const hh = 0.35 + 0.65 * k; P0.x += sway + 0.006 * hh * wob(T * 0.9, 5) * loopK(T); P0.y += sh + 0.005 * hh * wob(T * 0.8, 9) * loopK(T); T0.x += sway * 0.35; T0.y += sh * 0.6;
  if (T > BT.bow && T < BT.freeze + 0.4) { const w = smooth(BT.bow, BT.chomp, T) * (1 - smooth(BT.chomp + 0.25, BT.freeze + 0.3, T)); T0.lerp(V(ballP.x, ballP.y, ballP.z), 0.35 * w); }
  cam.pos.copy(P0); cam.target.copy(T0); cam.fov = f; cam.roll = 0.018 * Math.sin(T * 1.1) * k + sway * 0.35; cam.lens = lerp(0.0045, 0.0075, k); const fo = V(0, 0.93, 0.2).lerp(V(0, 0.56, SZ), k); cam.focus = fo;
}
const reveal = (T) => { const u = smooth(BT.up, BT.drop, T); return { p: V(0.0, 1.03 - 0.02 * u, 2.10 - 0.13 * u), t: V(0.0, 0.925 + 0.012 * u, 0.1), f: 34 }; };
const loopK = (T) => smooth(0, 0.6, T) * (1 - smooth(D - 0.6, D, T));

// ---------- scene ----------
export function build(st, o = {}) {
  st.env = new Env({ sunDir: [-0.42, 0.62, 0.78], sunAngle: 2.2, sunColor: [1.0, 0.83, 0.6], sunK: 2.7, zenith: [0.22, 0.42, 0.95], horizon: [0.85, 0.9, 1.05], ground: [0.55, 0.45, 0.4], skyGI: 0.7, ambUp: [0.6, 0.62, 0.75], ambDn: [0.55, 0.45, 0.4], ambK: 0.45, fogDen: 0, sssDist: 0.03, lights: [{ pos: [-0.62, 1.55, -0.15], radius: 0.09, color: 0xffb860, k: 0.55 }, { pos: [0.62, 1.55, -0.15], radius: 0.09, color: 0xffb860, k: 0.55 }, { pos: [0.55, 1.5, 1.5], radius: 0.35, color: 0xffe6cc, k: 0.9 }] });
  st.grade = new GradeP({ exposure: 0.86, contrast: 1.06, saturation: 1.18, vignette: 0.16, bloom: 0.09, sharpen: 0.45, look: 0.42 });
  const root = st.root, leo = A.LEO(), wall = A.WALL(), cups = A.CUPS(), ball = A.BALL(), dog = A.DOGHEAD(), bow = A.BOW(), bu = A.BULBS(); root.add(leo.group, wall.mesh, A.COUNTER(), A.MATT(), ...cups, ball, A.SHELF(), A.SIGNA(), A.SIGNB(), A.PRIZEA(), A.PRIZEB(), A.SODA(), A.BOWL(), A.TOKENS());
  wall.mesh.position.set(0, 0, -0.62); for (const s of [A.SIGNA(), A.SIGNB()]) { s.position.set(-0.432, 1.185, -0.52); s.scale.setScalar(0.78); } A.SODA().position.set(0.292, GY, 0.6); A.BOWL().position.set(0.288, GY, 0.6); A.BOWL().scale.setScalar(0.88); A.TOKENS().position.set(-0.30, GY, 0.56);
  if (!bu.group) { const n = 17; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; bu.put(u * 0.96, 1.66 - 0.10 * Math.abs(Math.cos(u * PI * 1.5)), -0.54, i > 0); } for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; bu.put(u * 0.96 + 0.03, 1.50 - 0.085 * Math.abs(Math.sin(u * PI * 1.5)), -0.55, i > 0); } for (let i = 0; i < 8; i++) bu.put(0.27 + i * 0.075, 0.985, -0.34, i > 0); bu.group = bu.done(); } root.add(bu.group);
  leo.group.add(bow); leo.group.add(dog.g, dog.earG); const tail = A.TAIL(), tip = A.TAILTIP(); leo.group.add(tail.mesh, tip); const paws = {}; for (const h of ['L', 'R']) { const H = leo.hand[h]; if (!H.paw) { const wr = new THREE.Mesh(new THREE.SphereGeometry(0.039, 24, 18), leo.M.skin); wr.position.set(0, -0.004, 0); wr.scale.set(0.95, 1.05, 1.02); H.g.add(wr); H.human = [...H.g.children]; H.paw = A.PAW(H.sg); H.g.add(H.paw); } paws[h] = H; }
  leo.simT = null; dog.simT = null; solveBow(leo); const inv = new THREE.Matrix4(); void inv;
  const headM = (T) => { const F = leo.frame(bodyPose(T, leo)); return new THREE.Matrix4().compose(F.headC, F.qh, V(1, 1, 1)); };
  const y0 = new THREE.Color(0xffb21f), y1 = new THREE.Color(0x12a5b5), cc = new THREE.Color();
  return (T, slot) => {
    const isDog = T >= BT.head, k = smooth(2.1, 5.2, T); { const h0 = { h: 0, s: 0, l: 0 }, h1 = { h: 0, s: 0, l: 0 }; y0.getHSL(h0, THREE.SRGBColorSpace); y1.getHSL(h1, THREE.SRGBColorSpace); cc.setHSL(lerp(h0.h, h1.h, k), lerp(h0.s, h1.s, k) * (1 - 0.62 * Math.sin(PI * k)), lerp(h0.l, h1.l, k) * (1 - 0.06 * Math.sin(PI * k)), THREE.SRGBColorSpace); } wall.col.color = '#' + cc.getHexString(THREE.SRGBColorSpace);
    const after = T >= BT.props; A.SIGNA().visible = !after; A.SIGNB().visible = after; A.PRIZEA().visible = !after; A.PRIZEB().visible = after; A.SODA().visible = !after; A.BOWL().visible = after;
    cups.forEach((c, i) => { c.matrixAutoUpdate = false; c.matrix.copy(cupM(i, T)); });
    const p = bodyPose(T, leo); const F = leo.apply(p, slot, T, DT); leo.M.skin.color = isDog ? A.DOG.gold : leo.o.skin; leo.head.visible = !isDog; dog.g.visible = isDog; dog.earG.visible = isDog; tail.mesh.visible = tip.visible = isDog;
    for (const h of ['L', 'R']) { const paw = T >= BT['paw' + h]; paws[h].human.forEach((m) => { m.visible = !paw; }); paws[h].paw.visible = paw; }
    bow.position.copy(F.neck).add(V(0, -0.022, 0.092).applyQuaternion(F.qc)); bow.quaternion.copy(F.qc).multiply(Q().setFromAxisAngle(V(1, 0, 0), -0.12)); bow.rotation.z += 0.05 * hit(T, BT.slam, 6, 7);
    if (T > BT.head - 0.6) {
      const M = F.head; dog.g.position.copy(F.headC); dog.g.quaternion.copy(F.qh); const fz = spr(T, BT.freeze, 3.4, 0.4), lk = E.io2(clamp((T - BT.paw) / 0.22)) * (1 - E.io2(clamp((T - BT.look2) / 0.16))), wd = smooth(BT.drop, BT.drop + 0.1, T) * (1 - smooth(D - 0.4, D - 0.16, T)), hap = smooth(D - 0.42, D - 0.2, T), sq = smooth(BT.chomp, BT.chomp + 0.06, T) * (1 - smooth(BT.freeze - 0.08, BT.freeze, T)), munch = 0.5 + 0.5 * Math.cos((T - BT.chomp) * 26);
      const hold = 0.44; let jaw = key(T, [BT.bow + 0.08, 0.05], [BT.chomp - 0.05, 0.86, 'out2'], [BT.chomp + 0.02, hold, 'in2'], [BT.drop - 0.05, hold], [BT.drop + 0.08, 0.72, 'out2'], [D - 0.35, 0.3], [D - 0.05, 0.36]); if (T > BT.chomp + 0.05 && T < BT.freeze) jaw += 0.07 * munch * smooth(BT.chomp + 0.08, BT.chomp + 0.16, T) * (1 - smooth(BT.freeze - 0.12, BT.freeze, T)); if (T > D - 0.45) jaw += 0.05 * Math.sin(T * 30) * hap;
      const b1 = (c) => clamp(1 - Math.abs(T - c) / 0.055), bl = Math.max(b1(BT.paw + 0.45), b1(BT.tilt + 0.42), b1(BT.tilt + 0.58)); const wide_ = 0.42 * clamp(fz, 0, 1.2) * (1 - 0.35 * lk) * (1 - hap); dog.face({ jaw, tongue: key(T, [BT.drop, 0], [BT.drop + 0.16, 0.55], [D - 0.3, 0.8], [D, 1]), tongueR: 0.05 * Math.sin(T * 30) * hap, open: (lerp(1.0, 0.22, sq) + wide_ + 0.2 * smooth(BT.drop, BT.drop + 0.25, T)) * (1 - bl), gx: 0.95 * lk + 0.05 * Math.sin(T * 2.2) * (1 - lk), gy: -0.25 * lk - 0.8 * wd - 0.6 * smooth(BT.bow, BT.chomp, T) * (1 - smooth(BT.up + 0.1, BT.up + 0.3, T)), browY: 1.15 * clamp(fz, 0, 1.3) * (1 - 0.3 * lk) * (1 - 0.45 * hap) - 0.2 * sq, browYR: 0.9 * smooth(BT.tilt, BT.tilt + 0.12, T) * (1 - hap), browA: 0.55 * clamp(fz) * (1 - hap), lidA: 0 });
      dog.dyn(M, slot, T, DT, clamp(0.62 * fz * (1 - smooth(BT.look2 + 0.4, BT.look2 + 0.8, T)), -0.2, 0.8));
      // tail wags behind him: hard while he is happy, stops dead when he notices
      const wag = (1 - smooth(BT.freeze - 0.05, BT.freeze + 0.05, T)) + 1.0 * smooth(BT.drop + 0.1, BT.drop + 0.4, T); const wa = 0.62 * wag * Math.sin(T * TAU * 4.2); const b = V(0.05, 0.03, -0.12).applyQuaternion(F.qp).add(F.pel); const pts = [...Array(14)].map((_, i) => { const u = i / 13, a = lerp(0.35, 1.0, u) * wa * u; return b.clone().add(V(0.16 * Math.sin(u * 1.5) + 0.30 * u * Math.sin(a) + 0.1 * u, 0.44 * u - 0.05 * Math.sin(u * PI), -0.13 * Math.sin(u * PI * 0.8))); }); tail.set(slot, pts.map((c, i) => { const t = pts[Math.min(13, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); const X = V(0, 0, 1).addScaledVector(t, -t.z).normalize(); const u = i / 13; const r = 0.034 * (0.7 + 0.45 * Math.sin(u * PI)) * (i === 0 ? 0.6 : 1); return { c, X, Y: t.clone().cross(X), rx: r, ry: r }; })); tip.position.copy(pts[13]);
    }
    const [bp, br] = ballAt(T, headM); ball.position.copy(bp); ball.rotation.set(...br);
    bu.m.forEach((m, i) => { const ph = (T / D * 26 + i / 3) % 1; m.emitK = 1.6 + 5.2 * smooth(0.0, 0.12, ph) * (1 - smooth(0.36, 0.7, ph)); });
    camera(st.cam, T, bp);
  };
}
// screen positions of the three slots (for the 1/2/3 pop-ups) and all beats, shared with post.mjs and audio.py
export function project(cam, asp, P3) { const c = new Float32Array(12); cam.basis(asp, c); const d = P3.clone().sub(V(c[0], c[1], c[2])), f = V(c[9], c[10], c[11]), z = d.dot(f), r = V(c[3], c[4], c[5]), u = V(c[6], c[7], c[8]); return [540 + 540 * d.dot(r) / r.lengthSq() / z, 960 - 960 * d.dot(u) / u.lengthSq() / z]; }

// bounce times of the ball (for the sound): first contact, then every following one, may run past the loop seam
export function bounces() { const leo = A.LEO(); if (!BOW) solveBow(leo); const F = leo.frame(bodyPose(BT.drop, leo)); const h = MOUTH.clone().applyQuaternion(F.qh).add(F.headC).y - (GY + BR); const g = 9.8, t1 = Math.sqrt(2 * h / g); const L = [[BT.drop + t1, g * t1]]; let v = g * t1 * 0.5, t = t1; for (let i = 0; i < 4; i++) { t += 2 * v / g; L.push([BT.drop + t, v]); v *= 0.5; } return L; }
