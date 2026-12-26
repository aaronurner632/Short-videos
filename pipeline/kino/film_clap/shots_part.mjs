
// ================= clap helpers =================
const GY = 0.03; // road surface
export const LEOHAIR = 0x7a4a2a;
// claps: hands (in group space, character must use p.yaw = 0 – turn the group instead) meet at each time in tcs
function clapArms(c, p, T, tcs, o = {}) {
  const cy = c.hipH + c.L.spine * (o.hy ?? 0.66), fz = o.fz ?? 0.34; let tc = tcs[0]; for (const q of tcs) if (Math.abs(T - q) < Math.abs(T - tc)) tc = q;
  const pre = o.pre ?? 0.5, post = o.post ?? 0.55; const up = smooth(tc - pre, tc - pre * 0.45, T) * (1 - smooth(tc + post, tc + post + 0.35, T)); const hold = o.hold ? 1 : 0; const k = Math.max(up, hold);
  let gap = T < tc ? lerp(0.25, 0.03, E.in2(smooth(tc - Math.min(0.2, pre * 0.45), tc, T))) : 0.03 + 0.1 * E.out2(smooth(tc, tc + 0.14, T)) + 0.012 * hit(T, tc, 7, 14);
  if (o.wiggle) gap += 0.02 * Math.sin(T * 9);
  for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1; const ready = V(sg * gap, cy + 0.02 * Math.sin(T * 3.1), fz), idle = V(sg * 0.2, c.hipH - 0.04 + 0.01 * Math.sin(T * 2 + sg), 0.05); p['a' + s] = { ik: idle.lerp(ready, E.io2(k)), pole: V(sg * 0.7, -0.35, -0.5), thumb: V(0, 1, 0) }; p['h' + s] = { curl: 0.06 + 0.25 * (1 - k), sp: 0.25, rx: 0, ry: 0, rz: 0 }; }
  p.bend += 0.04 * hit(T, tc, 6, 12) * (T > tc ? 1 : 0); p.headP += 0.05 * hit(T, tc, 6, 12) * (T > tc ? 1 : 0);
  return tc;
}
// height above rest for something dropped from h with downward speed v0, bouncing with restitution e
function bounceY(u, h, v0, g, e) { h = Math.max(0, h); const t1 = (-v0 + Math.sqrt(v0 * v0 + 2 * g * h)) / g; if (u < t1) return { y: h - v0 * u - 0.5 * g * u * u, land: false, t1 }; let v = (v0 + g * t1) * e, t = t1; for (let k = 0; k < 8 && v > 0.12; k++) { const d = 2 * v / g; if (u < t + d) { const tt = u - t; return { y: v * tt - 0.5 * g * tt * tt, land: true, t1 }; } t += d; v *= e; } return { y: 0, land: true, t1 }; }
const snowMat = () => (Flakes.m ??= new Mat({ color: 0xffffff, rough: 0.9, sss: 1, sssColor: [0.8, 0.9, 1], emit: 0xd8e8ff, emitK: 0.18, mask: 1, flags: MF.flake }));
const BALLC = [0xff3b5c, 0xffc21a, 0x2fb8ff, 0x3fd06a, 0xb05aff, 0xff7a1a];
const gumMats = lazy(() => BALLC.map((c) => new Mat({ color: c, rough: 0.18, coat: 1, coatRough: 0.05, sss: 0.2 })));
const coinGeo = lazy(() => { const g = S.roundCyl(0.055, 0.012, 0.004, 32); return g; });
const coinMat = lazy(() => new Mat({ color: 0xffc23a, metal: 1, rough: 0.22 }));
const confGeo = lazy(() => new THREE.PlaneGeometry(0.05, 0.03)); const confMats = lazy(() => [0xff3b5c, 0xffd21a, 0x2fb8ff, 0x3fd06a, 0xb05aff, 0xff7ad0, 0xffffff].map((c) => new Mat({ color: c, rough: 0.55, flags: MF.twoSided, emit: c, emitK: 0.06 })));
const popGeo = lazy(() => { const g = new THREE.IcosahedronGeometry(0.034, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const k = 0.75 + 0.45 * Math.abs(noise1(v.x * 90 + 3, 2) + noise1(v.y * 80 + v.z * 60, 5)); p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k); } g.computeVertexNormals(); return g; });
const popMat = lazy(() => new Mat({ color: 0xfff2d2, rough: 0.85, sss: 0.6, sssColor: [1, 0.85, 0.55] })); const popMat2 = lazy(() => new Mat({ color: 0xf2c46a, rough: 0.7 }));
const whiteMat = lazy(() => S.M.snowS());
// snow that morphs into "kind" when the clap wave reaches it
export class Morph {
  constructor(n, box, o = {}) {
    this.n = n; this.box = box; this.o = o = { v: 0.75, r: [0.009, 0.026], sway: 0.22, seed: 1, wave: 7, kind: 'gum', g: 9.8, e: 0.55, size: 1, ground: GY, ...o }; const R = rngOf(o.seed * 13 + 5); this.d = [...Array(n)].map(() => [R(), R(), R(), R(), R(), R(), R(), R()]);
    this.snow = pointsMesh(n, snowMat()); this.meshes = [this.snow]; this.items = [];
    if (o.kind === 'gum') { this.pm = gumMats().map((m) => pointsMesh(Math.ceil(n / 6), m)); this.meshes.push(...this.pm); }
    else { const mk = { coin: () => [coinGeo(), coinMat()], conf: (i) => [confGeo(), confMats()[i % 7]], pop: (i) => [popGeo(), i % 5 === 0 ? popMat2() : popMat()] }[o.kind]; for (let i = 0; i < n; i++) { const [g, m] = mk(i); const me = new THREE.Mesh(g, m); me.scale.setScalar(1e-4); this.items.push(me); } this.meshes.push(...this.items); }
  }
  add(root) { root.add(...this.meshes); return this; }
  flake(i, t) { const d = this.d[i], [bx, by, bz] = this.box, o = this.o; const sp = o.v * (0.6 + 0.8 * d[3]); let y = d[1] * by - sp * t; y = ((y % by) + by) % by; return V(o.ox + (d[0] - 0.5) * bx + o.sway * Math.sin(t * (0.8 + d[4]) + d[5] * TAU), (o.oy ?? 0) + y, o.oz + (d[2] - 0.5) * bz + o.sway * Math.cos(t * (0.7 + d[3]) + d[4] * TAU)); }
  set(T, slot) {
    const o = this.o, n = this.n, a = slot ? this.snow.geometry.userData.pts.p1 : this.snow.geometry.userData.pts.p0; const C = o.center; const pa = this.pm?.map((m) => slot ? m.geometry.userData.pts.p1 : m.geometry.userData.pts.p0);
    for (let i = 0; i < n; i++) {
      const d = this.d[i]; const t = T + 40; let p = this.flake(i, t); const ry = o.r[0] + (o.r[1] - o.r[0]) * d[4] * d[4];
      const ts0 = o.tc === undefined ? 1e9 : o.tc + 0.02 + p.distanceTo(C) / o.wave + 0.05 * d[6]; // first-pass estimate, then use position at ts
      const ts = o.tc === undefined ? 1e9 : o.tc + 0.02 + this.flake(i, ts0 + 40).distanceTo(C) / o.wave + 0.05 * d[6];
      const on = T >= ts; const fadeTop = clamp((p.y - (o.oy ?? 0)) / (this.box[1] * 0.06)) * clamp(((o.oy ?? 0) + this.box[1] - p.y) / (this.box[1] * 0.06));
      a[4 * i] = p.x; a[4 * i + 1] = p.y; a[4 * i + 2] = p.z; a[4 * i + 3] = on ? 1e-5 : ry * fadeTop + 1e-5;
      // item
      let q = null, rot = null, sc = 0;
      if (on || o.kind !== 'gum') {
        const ps = this.flake(i, ts + 40); const u = Math.max(0, T - ts); const grow = on ? clamp(spr(T, ts, 9, 0.5) * 1.0, 0, 1.3) : 0; sc = grow * o.size * (0.8 + 0.4 * d[7]);
        if (o.kind === 'conf') { const vf = 0.45 + 0.4 * d[3]; const y = Math.max(o.ground + 0.004, ps.y - vf * u); const land = y <= o.ground + 0.0041; q = V(ps.x + 0.35 * Math.sin(u * (2 + d[5] * 2) + d[0] * 9) * (land ? 0 : 1) + (land ? 0.35 * Math.sin(((ps.y - o.ground) / vf) * (2 + d[5] * 2) + d[0] * 9) : 0), y, ps.z + 0.25 * Math.cos(u * (1.7 + d[4] * 2) + d[1] * 9) * (land ? 0 : 1) + (land ? 0.25 * Math.cos(((ps.y - o.ground) / vf) * (1.7 + d[4] * 2) + d[1] * 9) : 0)); const tl = (ps.y - o.ground) / vf; const uu = Math.min(u, tl); rot = land ? [PI / 2, d[2] * TAU, 0] : [uu * (5 + 6 * d[5]) + d[0] * TAU, uu * (3 + 4 * d[6]), uu * (4 + 3 * d[7])]; }
        else { const r = o.kind === 'gum' ? ry * 2.2 * o.size : o.kind === 'coin' ? 0.006 : 0.03; const b = bounceY(u, ps.y - o.ground - r, o.v * 0.9, o.g, o.e * (0.8 + 0.4 * d[5])); const sl = Math.min(u, b.t1 + 1.2); const hx = (d[0] - 0.5) * o.spread * (1 - Math.exp(-sl * 1.6)), hz = (d[2] - 0.5) * o.spread * (1 - Math.exp(-sl * 1.6)); q = V(ps.x + hx, o.ground + r + b.y, ps.z + hz); const st = smooth(0, 0.25, u - b.t1); const spin = Math.min(u, b.t1 + 0.4); rot = [lerp(spin * (7 + 5 * d[5]) + d[1] * TAU, o.kind === 'coin' ? (d[6] > 0.85 ? 0.35 : 0) : d[1] * TAU, st * (u > b.t1 ? 1 : 0)), d[2] * TAU + spin * 3, lerp(spin * (5 + 4 * d[6]), 0, st * (u > b.t1 ? 1 : 0))]; }
      }
      if (o.kind === 'gum') { const m = i % 6, j = Math.floor(i / 6); const pp = pa[m]; if (q) { pp[4 * j] = q.x; pp[4 * j + 1] = q.y; pp[4 * j + 2] = q.z; pp[4 * j + 3] = ry * 2.2 * o.size * Math.min(sc, 1.15) / o.size + 1e-5; } else { pp[4 * j] = p.x; pp[4 * j + 1] = p.y - 20; pp[4 * j + 2] = p.z; pp[4 * j + 3] = 1e-5; } }
      else { const me = this.items[i]; if (on && q) { me.position.copy(q); me.rotation.set(rot[0], rot[1], rot[2], 'YXZ'); me.scale.setScalar(Math.max(1e-4, sc)); } else { me.position.set(p.x, p.y - 30, p.z); me.scale.setScalar(1e-4); } }
    }
  }
}
// static carpet of things lying on the street that turns white (snow) when the wave reaches it
class Carpet {
  constructor(list, o = {}) { // list: [[kind, x, z, ry, s]]
    this.o = o = { wave: 6, ...o }; this.L = list.map(([kind, x, z, ry, s]) => { const [g, m] = kind === 'coin' ? [coinGeo(), coinMat()] : kind === 'conf' ? [confGeo(), confMats()[Math.floor(Math.abs(x * 37 + z * 11)) % 7]] : [popGeo(), popMat()]; const a = new THREE.Mesh(g, m), b = new THREE.Mesh(kind === 'conf' ? confGeo() : g, whiteMat()); const y = GY + (kind === 'coin' ? 0.006 : kind === 'conf' ? 0.004 : 0.026); const rx = kind === 'conf' ? PI / 2 : kind === 'pop' ? x * 13 : 0; for (const q of [a, b]) { q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); q.scale.setScalar(s); } return { a, b, x, z, s }; }); }
  add(root) { root.add(...this.L.flatMap((q) => [q.a, q.b])); return this; }
  set(T) { const C = this.o.center; for (const q of this.L) { const ts = this.o.tc + Math.hypot(q.x - C.x, q.z - C.z) / this.o.wave; const k = smooth(ts, ts + 0.12, T); q.a.scale.setScalar(Math.max(1e-4, q.s * (1 - k))); q.b.scale.setScalar(Math.max(1e-4, q.s * k * (1 + 0.25 * Math.sin(PI * k)))); } }
}
const giantMats = lazy(() => BALLC.map((c) => new Mat({ color: c, rough: 0.16, coat: 1, coatRough: 0.04, sss: 0.15 })));
const ballGeo = lazy(() => new THREE.SphereGeometry(1, 64, 40));
const snowBallGeo = lazy(() => { const g = new THREE.SphereGeometry(1, 64, 40); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const k = 1 + 0.06 * noise1(v.x * 3 + 2, 3) + 0.05 * noise1(v.y * 4 + v.z * 3, 7); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; });
function scatter(n, seed, x0, x1, z0, z1, kinds) { const R = rngOf(seed); return [...Array(n)].map((_, i) => [kinds[i % kinds.length], lerp(x0, x1, R()), lerp(z0, z1, R()), R() * TAU, kinds[i % kinds.length] === 'pop' ? 0.9 + 0.3 * R() : 1]); }
// Leo as a snowman (same scarf, a tuft of his hair)
const leoSnowman = lazy(() => { const g = S.snowman(0x1fa39a); const hm = S.M.cloth ? new Mat({ color: LEOHAIR, rough: 0.85, sheen: 0.4 }) : null; const R = rngOf(3); for (let i = 0; i < 0; i++) { const a = (i / 9) * TAU, r = 0.06 + 0.05 * R(); S.add(g, new THREE.ConeGeometry(0.05, 0.16, 8), hm, Math.cos(a) * r, 1.53 + 0.02 * R(), Math.sin(a) * r * 0.8 - 0.01, -Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55); } const parts = [[], []]; for (const c of [...g.children]) parts[c.position.y < 1.1 ? 0 : 1].push(c); return parts.map((p) => { const q = new THREE.Group(); p.forEach((c) => q.add(c)); return bake(q); }); });
const MIAK = 0.82; // little sister scale
const talkK = (T, on = 1) => on * Math.max(0, Math.sin(T * 19) * 0.5 + Math.sin(T * 31 + 1) * 0.35 + 0.2);
function standIdle(p, T, s = 0) { p.bend += 0.02 * Math.sin(T * 1.7 + s); p.headR += 0.05 * Math.sin(T * 1.3 + s); p.headY += 0.06 * Math.sin(T * 0.9 + s); return p; }
function runPose(c, T, o) { const p = pose({ face: withBlink(face(o.f ?? 'happy', o.fo ?? {}), T + (o.s ?? 0), o.s ?? 0) }); walk(p, T * (o.rate ?? 2.2) + (o.s ?? 0), { stride: o.stride ?? 0.3, run: o.run ?? 1 }); if (o.armsUp) { p.aL = { out: 2.5 + 0.2 * Math.sin(T * 11 + (o.s ?? 0)), fwd: 0.4, bend: 0.5, tw: 0 }; p.aR = { out: 2.5 + 0.2 * Math.sin(T * 11 + 2 + (o.s ?? 0)), fwd: 0.4, bend: 0.5, tw: 0 }; p.hL = { curl: 0.1, sp: 1, rx: 0, ry: 0, rz: 0 }; p.hR = { ...p.hL }; } else { const a = Math.sin((T * (o.rate ?? 2.2) + (o.s ?? 0)) * TAU); p.aL = { out: 0.25, fwd: 0.6 * a, bend: 1.3, tw: 0 }; p.aR = { out: 0.25, fwd: -0.6 * a, bend: 1.3, tw: 0 }; p.hL = { curl: 0.6, sp: 0, rx: 0, ry: 0, rz: 0 }; p.hR = { ...p.hL }; } return p; }
function jumpJoy(c, T, s = 0) { const ph = (T * 1.9 + s) % 1; const air = Math.max(0, Math.sin(ph * PI * 1.25)) ; const p = pose({ face: withBlink(face('happy', { mOpen: 0.7 }), T + s, s) }); p.y = 0.16 * air; p.air = air > 0.15 ? 1 : 0; p.lL = { fwd: 0.25 * air, out: 0.1, bend: 0.6 * air }; p.lR = { fwd: 0.15 * air, out: 0.1, bend: 0.7 * air }; p.aL = { out: 2.3 + 0.4 * air, fwd: 0.3, bend: 0.4, tw: 0 }; p.aR = { out: 2.3 + 0.4 * air, fwd: 0.3, bend: 0.4, tw: 0 }; p.hL = { curl: 0.1, sp: 1, rx: 0, ry: 0, rz: 0 }; p.hR = { ...p.hL }; p.headP = -0.15; p.bend = -0.06; return p; }
const tClap = (l) => w(l, 0) + 0.06; // "Clap." at the start of lines 1..4

// ================= SHOTS =================
export const SHOTS = [
  // 0 HOOK: Leo claps, the snow around him pops into gumballs that bounce off everything – one bonks his head, the dog jumps
  { name: 'hook', t0: 0, t1: () => w(1, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const leo = A.leo(), [d1] = A.dogs(); st.root.add(A.town(), leo.group, d1.g); const P0 = V(0.2, GY, 6.2), tc = 0.12; const C = V(P0.x, 0.75, P0.z + 0.2);
      const mo = new Morph(900, [7, 5.5, 5], { ox: P0.x, oz: P0.z - 1.0, kind: 'gum', tc, center: C, wave: 8, e: 0.62, spread: 0.5, seed: 2 }).add(st.root); const bg = new Flakes(500, [16, 8, 14], { v: 0.8, seed: 3 }); st.root.add(bg.mesh);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 20), gumMats()[0]); st.root.add(head); const tb = 1.55;
      return (T, s) => { leo.group.position.copy(P0); const p = pose({ face: withBlink(face(T < tc + 0.05 ? 'determined' : T < tb ? 'happy' : 'oops', { mOpen: T < tc + 0.05 ? 0.2 : T < tb ? 0.6 : 0.4, ly: T < tb ? 0.25 + 0.3 * smooth(tc, tc + 0.4, T) : 0.75, lx: 0.2 * Math.sin(T * 2) }), T + 0.7, 0) }); clapArms(leo, p, T, [tc], { pre: 0.3, post: 0.75 }); standIdle(p, T); p.headP -= 0.25 * smooth(tc, tc + 0.4, T) * (1 - smooth(tb + 0.1, tb + 0.3, T)); if (T > tb) { const k = hit(T, tb, 5, 10); p.headP += 0.18 * k; p.squint = 0.4; p.face.squint = 0.5 * smooth(tb, tb + 0.05, T) * (1 - smooth(tb + 0.5, tb + 0.9, T)); } leo.apply(p, s, T, DT);
        // one gumball drops right onto his head and bounces off
        { const hy = P0.y + leo.hipH + leo.L.spine + 0.32; const u = T - (tb - 0.45); if (u < 0) head.position.set(P0.x, 9, P0.z); else { const fall = Math.min(u, 0.45); const y0 = hy + 0.5 * 9.8 * 0.45 * 0.45; let y = y0 - 0.5 * 9.8 * fall * fall, x = P0.x + 0.02, z = P0.z + 0.03; if (u > 0.45) { const v = u - 0.45; y = hy + 2.6 * v - 4.9 * v * v; x += 0.9 * v; z += 0.6 * v; } head.position.set(x, Math.max(GY + 0.05, y), z); } }
        d1.g.position.set(P0.x - 1.0, GY + 0.33 + 0.25 * Math.max(0, Math.sin((T - 0.6) * 6.5)) * (T > 0.6 ? 1 : 0), P0.z + 0.4); d1.g.rotation.set(-0.2 * Math.max(0, Math.sin((T - 0.6) * 6.5)) * (T > 0.6 ? 1 : 0), 0.7, 0); d1.pose(T, { paddle: T > 0.6 ? 1.4 : 0.3, amp: 0.7, wag: 22, hp: -0.4 }); mo.set(T, s); bg.set(T + 3, s, 0, 0, P0.z - 8);
        const e = E.io2(smooth(0, 3.4, T)); st.cam.pos.set(P0.x - 0.55 + 0.75 * e, 0.62 + 0.18 * e, P0.z + 2.35 - 0.3 * e); st.cam.target.set(P0.x + 0.02, 0.98 + 0.12 * e, P0.z); st.cam.fov = 50; st.cam.roll = lerp(-0.06, 0.04, e) + 0.012 * Math.exp(-Math.max(0, T - tc) * 9) * Math.sin(T * 70) * (T > tc ? 1 : 0); st.cam.lens = 0.006; st.cam.focus = V(P0.x, 0.95, P0.z); }; } },

  // 1 COINS: clap – gold coins rain down, the neighbours burst out of their doors and run to grab them
  { name: 'coins', t0: () => w(1, 0) - 0.08, t1: () => w(2, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.4, 0.7, 0.58] }); st.grade = dayGrade(); const leo = A.leo(), man = A.man(), lady = A.lady(), g3 = A.girl3(); st.root.add(A.town(), leo.group, man.group, lady.group, g3.group); const t0 = this.T0, tc = tClap(1), trun = w(1, 5) - 0.1; const P0 = V(-0.6, GY, 4.4); const C = V(P0.x, 0.75, P0.z);
      const mo = new Morph(480, [7, 5, 7], { ox: 0.2, oz: 2.2, kind: 'coin', tc, center: C, wave: 9, e: 0.35, spread: 0.3, seed: 5, size: 1.35 }).add(st.root); const bg = new Flakes(400, [16, 8, 20], { v: 0.8, seed: 6 }); st.root.add(bg.mesh);
      const R0 = [[man, V(-6.2, 0, 3.2), V(-1.6, 0, 2.6), 0.1], [lady, V(6.0, 0, 2.6), V(1.5, 0, 2.2), 0.4], [g3, V(5.6, 0, -4.6), V(1.2, 0, -0.6), 0.7]];
      return (T, s) => { leo.group.position.copy(P0); leo.group.rotation.y = -0.25; const p = pose({ face: withBlink(face(T < tc + 0.3 ? 'happy' : 'shock', { ly: 0.35, mOpen: 0.5 }), T + 0.2, 1) }); clapArms(leo, p, T, [tc], { pre: 0.35, post: 0.6 }); standIdle(p, T, 1); { const dn = smooth(tc + 0.7, tc + 1.0, T) * (1 - smooth(trun - 0.1, trun + 0.25, T)); p.headP += 0.45 * dn; p.bend += 0.25 * dn; p.face.ly = lerp(p.face.ly, -0.7, dn); p.face.mOpen = lerp(p.face.mOpen, 0.85, dn); p.face.mRound = 0.6 * dn; const ch = smooth(trun, trun + 0.35, T); if (ch > 0) { p.aL = { out: lerp(0.3, 2.6, ch) + 0.15 * Math.sin(T * 12), fwd: 0.3, bend: 0.4, tw: 0 }; p.aR = { out: lerp(0.3, 2.6, ch) + 0.15 * Math.sin(T * 12 + 1), fwd: 0.3, bend: 0.4, tw: 0 }; p.hL = { curl: 0.1, sp: 1, rx: 0, ry: 0, rz: 0 }; p.hR = { ...p.hL }; p.headY = 0.5 * ch; p.y = 0.08 * Math.max(0, Math.sin((T - trun) * 9)) * ch; p.air = p.y > 0.02 ? 1 : 0; p.face = face('happy', { mOpen: 0.8, lx: 0.6 }); } } leo.apply(p, s, T, DT);
        R0.forEach(([c, a, b, sd], i) => { const ts = trun + 0.15 * i; const k = smooth(ts, ts + 1.6, T); const pos = a.clone().lerp(b, k); c.group.position.set(pos.x, (i === 2 ? 0.0 : 0) + GY + (Math.abs(pos.x) > 3.3 ? 0.11 * smooth(3.3, 3.6, Math.abs(pos.x)) : 0), pos.z); const dir = b.clone().sub(a); c.group.rotation.y = Math.atan2(dir.x, dir.z); let q; if (T < ts) { q = pose({ face: withBlink(face('calm'), T, sd) }); standIdle(q, T, sd); c.group.position.copy(a); c.group.position.y = 0.14; } else if (k < 0.98) { q = runPose(c, T, { s: sd, f: 'happy', fo: { mOpen: 0.8, ly: 0.2 }, rate: 2.4, armsUp: i === 1 }); } else { q = pose({ face: face('happy', { mOpen: 0.6, ly: -0.6 }) }); q.bend = 0.9; q.headP = 0.4; q.lL = { fwd: 0.6, out: 0.15, bend: 1.1 }; q.lR = { fwd: 0.3, out: 0.15, bend: 1.2 }; q.hip = -0.12; q.aL = { out: 0.3, fwd: 1.3, bend: 0.3, tw: 0 }; q.aR = { out: 0.3, fwd: 1.1, bend: 0.4, tw: 0 }; } c.apply(q, s, T, DT); });
        mo.set(T, s); bg.set(T + 2, s, 0, 0, -6);
        const t = T - t0, e = E.io2(clamp(t / 4.6)); st.cam.pos.set(lerp(-1.9, -1.3, e), lerp(1.25, 1.75, e), lerp(7.4, 8.2, e)); st.cam.target.set(lerp(-0.4, 0.2, e), lerp(0.95, 0.8, e), lerp(4.0, 2.6, e)); st.cam.fov = 50; st.cam.roll = 0.02; st.cam.lens = 0.004; st.cam.focus = V(P0.x, 0.8, P0.z); }; } },

  // 2 CONFETTI: clap – confetti flutters, everybody jumps and dances
  { name: 'confetti', t0: () => w(2, 0) - 0.08, t1: () => w(3, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.3, 0.72, 0.62] }); st.grade = dayGrade({ saturation: 1.25 }); const leo = A.leo(), man = A.man(), lady = A.lady(), g3 = A.girl3(), old = A.old(), [d1] = A.dogs(); st.root.add(A.town(), leo.group, man.group, lady.group, g3.group, old.group, d1.g); const t0 = this.T0, tc = tClap(2), tp = w(2, 2); const P0 = V(0.3, GY, 1.2); const C = V(P0.x, 0.8, P0.z);
      const mo = new Morph(520, [7, 4.5, 7], { ox: 0.3, oz: 0.6, kind: 'conf', tc, center: C, wave: 8, seed: 8, v: 0.7 }).add(st.root); const bg = new Flakes(300, [16, 8, 20], { v: 0.8, seed: 9 }); st.root.add(bg.mesh);
      const D = [[man, -1.5, 0.2, 0.5, 1], [lady, 1.7, -0.3, -0.5, 2], [g3, -0.7, -1.6, 0.2, 3], [old, 1.0, -2.2, -0.3, 4]];
      return (T, s) => { leo.group.position.copy(P0); leo.group.rotation.y = 0; let p; if (T < tp) { p = pose({ face: withBlink(face('happy', { ly: 0.3 }), T, 0) }); clapArms(leo, p, T, [tc], { pre: 0.3, post: 0.45 }); standIdle(p, T); } else { p = jumpJoy(leo, T - tp, 0.1); p.face.ly = 0.25; } leo.apply(p, s, T, DT);
        D.forEach(([c, x, z, ry, sd]) => { c.group.position.set(x, GY, z); c.group.rotation.y = ry + 0.25 * Math.sin(T * 2 + sd); const st0 = tc + 0.35 + 0.12 * sd; let q; if (T < st0) { q = pose({ face: withBlink(face('shock', { ly: 0.5 }), T, sd) }); standIdle(q, T, sd); q.headP = -0.3; } else q = jumpJoy(c, T - st0, sd * 0.37); c.apply(q, s, T, DT); });
        d1.g.position.set(-1.1, GY + 0.33 + 0.2 * Math.max(0, Math.sin(T * 9)), -0.2); d1.g.rotation.set(0, 0.3 + T * 2.5, 0); d1.pose(T, { paddle: 1.6, amp: 0.8, wag: 24, hp: -0.3 }); mo.set(T, s); bg.set(T + 2, s, 0, 0, -8);
        const t = T - t0, e = E.io2(clamp(t / 4.2)); const a = lerp(-0.55, 0.45, e); st.cam.pos.set(P0.x + Math.sin(a) * 4.3, lerp(1.05, 1.6, e), P0.z - 0.6 + Math.cos(a) * 4.3); st.cam.target.set(P0.x, lerp(0.95, 0.75, e), P0.z - 0.7); st.cam.fov = 52; st.cam.roll = lerp(0.04, -0.03, e); st.cam.lens = 0.004; st.cam.focus = V(P0.x, 0.8, P0.z - 0.3); }; } },

  // 3 POPCORN: clap – popcorn falls, grandpa tilts back, mouth wide open, waiting… one lands in it
  { name: 'popcorn', t0: () => w(3, 0) - 0.08, t1: () => w(4, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.42, 0.7, 0.55] }); st.grade = dayGrade(); const old = A.old(), leo = A.leo(); st.root.add(A.town(), old.group, leo.group); const t0 = this.T0, tc = tClap(3), tm = w(3, 4) - 0.1, tw = w(3, 12) + 0.05; const P0 = V(1.2, GY, -1.0); const L0 = V(-0.05, GY, -1.25);
      const mo = new Morph(260, [5, 4.5, 5], { ox: 0.5, oz: -1.0, kind: 'pop', tc, center: V(L0.x, 0.75, L0.z), wave: 7, e: 0.3, spread: 0.35, seed: 11 }).add(st.root); const bg = new Flakes(300, [14, 8, 18], { v: 0.8, seed: 12 }); st.root.add(bg.mesh);
      const one = new THREE.Mesh(popGeo(), popMat()); st.root.add(one); const tl = tw + 0.35;
      return (T, s) => { old.group.position.copy(P0); old.group.rotation.y = -0.55; const back = E.io2(smooth(tm, tm + 0.45, T)); const chew = T > tl ? 1 : 0; const p = pose({ face: withBlink(face(T < tm ? 'shock' : 'calm', { open: T < tl ? lerp(1.1, 0.9, back) : 0.6, ly: lerp(0.4, 0.9, back), mOpen: T < tm ? 0.4 : T < tl ? 1.0 : 0.25 + 0.2 * Math.abs(Math.sin((T - tl) * 12)), mRound: T < tl ? 0.7 * back : 0, mWide: T < tl ? 0.5 : 0.7, smile: T < tl ? 0 : 0.8, squint: chew * 0.4, browY: lerp(0.5, 1.0, back) }), T + 1.1, 3) }); standIdle(p, T, 3); p.headP = lerp(0, -0.75, back) + 0.08 * hit(T, tl, 6, 10) * chew; p.bend = lerp(0.02, -0.12, back); p.aL = { out: 0.35 + 0.25 * back, fwd: 0.15, bend: 0.35, tw: 0 }; p.aR = { out: 0.35 + 0.25 * back, fwd: 0.15, bend: 0.35, tw: 0 }; old.apply(p, s, T, DT);
        leo.group.position.copy(L0); leo.group.rotation.y = 0.6; const q = pose({ face: withBlink(face('happy', { ly: 0.4, lx: 0.5 * smooth(tm, tm + 0.4, T) }), T + 0.5, 1) }); clapArms(leo, q, T, [tc], { pre: 0.35, post: 0.5 }); standIdle(q, T, 1); q.headY = 0.5 * smooth(tm, tm + 0.4, T); leo.apply(q, s, T, DT);
        // the one piece that lands in grandpa's mouth
        { const fr = old.frames[s]; let mouth = V(P0.x, 1.4, P0.z); if (fr?.head) { mouth = V(0, -0.075, 0.2).applyMatrix4(fr.head).applyMatrix4(old.group.matrixWorld ?? new THREE.Matrix4()); old.group.updateMatrixWorld(true); mouth = V(0, -0.075, 0.2).applyMatrix4(fr.head).applyMatrix4(old.group.matrixWorld); } const u = T - (tl - 0.55); if (u < 0) one.position.set(mouth.x, mouth.y + 8, mouth.z); else if (T < tl) { const k = (tl - T) / 0.55; one.position.set(mouth.x + 0.05 * k, mouth.y + 0.5 * 9.8 * (k * 0.55) ** 2, mouth.z); one.rotation.set(T * 8, T * 5, 0); } else one.position.set(mouth.x, mouth.y - 0.05, mouth.z - 0.02); one.scale.setScalar(T < tl + 0.04 ? 1 : 1e-4); }
        mo.set(T, s); bg.set(T + 2, s, 0, 0, -8);
        const t = T - t0, e = E.io2(clamp(t / 4.8)); const pu = E.io2(smooth(tm, tw, T)); st.cam.pos.set(P0.x + lerp(-0.7, 0.75, pu), lerp(1.15, 1.35, pu) + 0.1 * e, P0.z + lerp(3.7, 1.5, pu)); st.cam.target.set(P0.x + lerp(-0.7, 0.0, pu), lerp(0.95, 1.2, pu), P0.z + lerp(0.2, 0.1, pu)); st.cam.fov = 48; st.cam.roll = -0.02 + 0.02 * e; st.cam.lens = 0.005; st.cam.focus = V(P0.x, 1.1, P0.z); }; } },

  // 4 BALLS: clap – giant bouncy balls the size of cars come bouncing down the street, everybody runs at the camera
  { name: 'balls', t0: () => w(4, 0) - 0.08, t1: () => w(5, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.35, 0.72, 0.6] }); st.grade = dayGrade(); const leo = A.leo(), man = A.man(), lady = A.lady(), old = A.old(), c1 = A.car1(); st.root.add(A.town(), leo.group, man.group, lady.group, old.group, c1); const t0 = this.T0, tc = tClap(4), trun = w(4, 13) - 0.15; const bg = new Flakes(500, [14, 9, 26], { v: 0.8, seed: 14 }); st.root.add(bg.mesh);
      const B = [[-1.6, -7.5, 1.15, 0], [1.4, -10.5, 1.3, 1], [-0.2, -14, 1.2, 2], [2.4, -5.0, 0.95, 3], [-2.6, -12, 1.0, 4]].map(([x, z, r, i]) => { const m = new THREE.Mesh(ballGeo(), giantMats()[i]); st.root.add(m); const f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), snowMat()); st.root.add(f); return { m, f, x, z, r, i }; });
      return (T, s) => { const t = T - t0;
        B.forEach((b) => { const ts = tc + 0.15 + 0.07 * b.i; const g = E.out2(smooth(ts, ts + 0.3, T)); const u = Math.max(0, T - ts); const h0 = 6.5 + b.i * 0.4; const vz = 3.2 + 0.4 * b.i; const by = bounceY(u, h0 - b.r, 0.5, 9.8, 0.82).y; const sq = u > 0 && by < 0.08 ? 0.12 * (1 - by / 0.08) : 0; const z = b.z + vz * u; b.m.position.set(b.x + 0.2 * Math.sin(u * 2 + b.i), GY + b.r * (1 - sq) + by, z); b.m.scale.set(b.r * g * (1 + sq * 0.6), Math.max(1e-4, b.r * g * (1 - sq)), b.r * g * (1 + sq * 0.6)); b.m.rotation.set(u * vz / b.r, 0, 0); b.f.position.set(b.x, h0, b.z); b.f.scale.setScalar(T < ts ? 0.04 : 1e-4); });
        [[leo, 0.2, -1.0, 0], [man, -1.6, -2.2, 1], [lady, 1.5, -2.8, 2], [old, -0.6, -3.6, 3]].forEach(([c, x, z, i]) => { const ts = trun - 0.9 + 0.12 * i; const u = Math.max(0, T - ts); const zz = z + 3.4 * u; c.group.position.set(x + 0.2 * Math.sin(u * 3 + i), GY, zz); c.group.rotation.y = 0; let q; if (c === leo && T < trun - 0.9) { q = pose({ face: withBlink(face(T < tc + 0.35 ? 'happy' : 'shock', { ly: 0.6 }), T, 0) }); clapArms(leo, q, T, [tc], { pre: 0.35, post: 0.4 }); q.headP = -0.35 * smooth(tc + 0.2, tc + 0.6, T); c.group.rotation.y = PI * smooth(tc + 0.5, trun - 0.9, T); } else if (T < ts) { q = pose({ face: withBlink(face('shock', { ly: 0.7 }), T, i) }); standIdle(q, T, i); q.headP = -0.4; c.group.rotation.y = PI; } else { q = runPose(c, T, { s: i * 0.3, f: 'scream', rate: 2.8, stride: 0.34 }); } c.apply(q, s, T, DT); });
        carAt(c1, 2.6, -16, 0.2); bg.set(T + 2, s, 0, 0, -6);
        const e = E.io2(clamp(t / 4.4)); const cu = Math.max(0, T - (trun - 0.9)); const dz = cu < 0.4 ? 1.6 * cu * cu / 0.8 * 2 : 0.8 + 3.2 * (cu - 0.4); st.cam.pos.set(lerp(0.6, 0.3, e), lerp(0.9, 0.8, e), 3.4 + dz); st.cam.target.set(0, lerp(1.6, 1.0, e), -4 + dz); st.cam.fov = 58; st.cam.roll = lerp(-0.03, 0.04, e); st.cam.lens = 0.003; st.cam.focus = V(0, 1, -1); }; } },

  // 5 SISTER: Mia steps in front of the mess and claps once – everything (coins, confetti, popcorn, giant balls) turns back into snow
  { name: 'sister', t0: () => w(5, 0) - 0.08, t1: () => w(6, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.38, 0.72, 0.58] }); st.grade = dayGrade(); const mia = A.kid2(), leo = A.leo(); st.root.add(A.town(), mia.group, leo.group); const t0 = this.T0, tc = w(5, 7) + 0.04; const M0 = V(0.0, GY, 5.0); const C = V(M0.x, 0.6, M0.z);
      const cp = new Carpet(scatter(420, 21, -3.1, 3.1, -6, 4.3, ['coin', 'conf', 'conf', 'pop']), { tc, center: C, wave: 12 }).add(st.root);
      const B = [[-1.8, -2.0, 1.1, 0], [1.9, -4.0, 1.25, 1], [-0.6, -8.0, 1.2, 2], [2.4, 0.6, 0.85, 3]].map(([x, z, r, i]) => { const a = new THREE.Mesh(ballGeo(), giantMats()[i]), b = new THREE.Mesh(snowBallGeo(), S.M.snow()); st.root.add(a, b); return { a, b, x, z, r }; });
      const bu = [0, 1, 2, 3].map((i) => new Burst(240, { v: 3.2, seed: 40 + i, spread: 1.0, r: [0.01, 0.04] })); st.root.add(...bu.map((b) => b.mesh)); const fl = new Flakes(600, [12, 7, 16], { v: 0.7, seed: 22 }); st.root.add(fl.mesh);
      return (T, s) => { const t = T - t0; mia.group.position.copy(M0); mia.group.scale.setScalar(MIAK); mia.group.rotation.y = 0; const p = pose({ face: withBlink(face(T < tc + 0.1 ? 'determined' : 'happy', { smile: 0.6, ly: 0.1, mOpen: T < tc ? 0.15 : 0.45, browA: T < tc ? -0.5 : 0.2 }), T + 0.3, 2) }); clapArms(mia, p, T, [tc], { pre: 0.5, post: 0.9 }); standIdle(p, T, 2); mia.apply(p, s, T, DT);
        leo.group.position.set(1.3, GY, 2.6); leo.group.rotation.y = -0.4; const q = pose({ face: withBlink(face(T < tc + 0.2 ? 'calm' : 'shock', { ly: 0.2, lx: -0.6 }), T + 0.4, 1) }); standIdle(q, T, 1); q.headY = -0.6 * smooth(tc + 0.1, tc + 0.4, T); q.aL = { out: 0.35 + 0.6 * smooth(tc + 0.2, tc + 0.5, T), fwd: 0.2, bend: 0.4, tw: 0 }; q.aR = { out: 0.35 + 0.6 * smooth(tc + 0.2, tc + 0.5, T), fwd: 0.2, bend: 0.4, tw: 0 }; leo.apply(q, s, T, DT);
        cp.set(T); B.forEach((b, i) => { const ts = tc + Math.hypot(b.x - C.x, b.z - C.z) / 12; const k = smooth(ts, ts + 0.15, T), sl = E.out2(smooth(ts + 0.1, ts + 0.6, T)); b.a.position.set(b.x, GY + b.r, b.z); b.a.scale.setScalar(Math.max(1e-4, b.r * (1 - k))); b.b.position.set(b.x, GY + b.r * lerp(1, 0.5, sl), b.z); b.b.scale.set(b.r * k * lerp(1, 1.25, sl), Math.max(1e-4, b.r * k * lerp(1, 0.55, sl)), b.r * k * lerp(1, 1.25, sl)); bu[i].set(T, s, ts + 0.05, b.x, GY + 0.04, b.z); });
        fl.set(T + 2, s, 0, 0, 0);
        const e = 0.12 * smooth(t0, tc - 0.1, T) + 0.88 * E.io2(smooth(tc - 0.05, tc + 0.7, T)); st.cam.pos.set(M0.x + lerp(0.25, 0.5, e), lerp(0.75, 3.2, e), M0.z + lerp(1.6, 5.0, e)); st.cam.target.set(M0.x, lerp(0.75, 0.3, e), M0.z - lerp(0.0, 4.0, e)); st.cam.fov = lerp(48, 52, e); st.cam.roll = 0.02 - 0.03 * e; st.cam.lens = lerp(0.006, 0.0, e); st.cam.focus = V(M0.x, 0.6, M0.z); }; } },

  // 6 ME: she claps again – a puff of snow, and Leo is a snowman (his scarf, his hair)
  { name: 'me', t0: () => w(6, 0) - 0.08, t1: () => w(7, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.4, 0.72, 0.56] }); st.grade = dayGrade(); const mia = A.kid2(), leo = A.leo(), [lo, hi] = leoSnowman(); st.root.add(A.town(), mia.group, leo.group, lo, hi); const t0 = this.T0, tc = w(6, 1) - 0.06; const L0 = V(0.36, GY, 5.6), M0 = V(-0.34, GY, 5.9);
      const b1 = new Burst(900, { v: 3.4, seed: 51, spread: 0.45, cone: 0.7, r: [0.012, 0.05] }), b2 = new Burst(500, { v: 2.6, seed: 52, spread: 0.3, r: [0.01, 0.035] }); st.root.add(b1.mesh, b2.mesh); const fl = new Flakes(500, [8, 6, 10], { v: 0.7, seed: 23 }); st.root.add(fl.mesh); const tsw = tc + 0.16;
      return (T, s) => { mia.group.position.copy(M0); mia.group.scale.setScalar(MIAK); mia.group.rotation.y = 0.5; const p = pose({ face: withBlink(face('happy', { smile: 0.9, ly: 0.1, lx: 0.6, mOpen: 0.3 + 0.2 * smooth(tsw, tsw + 0.3, T) }), T + 0.8, 2) }); clapArms(mia, p, T, [tc], { pre: 0.35, post: 0.7 }); standIdle(p, T, 2); p.headY = 0.35; mia.apply(p, s, T, DT);
        const vis = T < tsw; leo.group.position.copy(L0); leo.group.rotation.y = -0.45; leo.group.scale.setScalar(vis ? 1 : 1e-4); { const q = pose({ face: withBlink(face(T < tc - 0.25 ? 'calm' : 'shock', { lx: -0.7, ly: 0.1, mOpen: 0.3 }), T, 1) }); standIdle(q, T, 1); q.headY = -0.5; q.aL = { out: 0.45, fwd: 0.6, bend: 0.9, tw: 0 }; q.aR = { out: 0.45, fwd: 0.6, bend: 0.9, tw: 0 }; q.hL = { curl: 0.1, sp: 1, rx: 0, ry: 0, rz: 0 }; q.hR = { ...q.hL }; leo.apply(q, s, T, DT); }
        const pop = spr(T, tsw, 8, 0.45); const k = 0.7 * clamp(pop, 0, 1.3); for (const m of [lo, hi]) { m.position.set(L0.x, GY, L0.z); m.rotation.set(0, -0.35, 0); m.scale.set(Math.max(1e-4, k), Math.max(1e-4, k * (T > tsw ? 1 : 0)), Math.max(1e-4, k)); } { const tilt = T > tsw + 0.5 ? 0.12 * Math.sin((T - tsw - 0.5) * 2.2) * smooth(tsw + 0.5, tsw + 0.8, T) : 0; hi.position.set(L0.x, GY, L0.z); hi.rotation.set(0, -0.35 - 0.3 * smooth(tsw + 0.6, tsw + 1.0, T), tilt); }
        b1.set(T, s, tsw - 0.06, L0.x, GY + 0.04, L0.z); b2.set(T, s, tsw, L0.x, GY + 0.04, L0.z); fl.set(T + 2, s, 0, 0, 4);
        const t = T - t0, e = E.io2(clamp(t / 3.4)); const sh = T > tsw ? Math.exp(-(T - tsw) * 7) : 0; st.cam.pos.set(lerp(-0.1, 0.1, e) + 0.02 * sh * Math.sin(T * 90), lerp(0.9, 0.95, e), lerp(8.9, 8.6, e)); st.cam.target.set(lerp(-0.05, 0.05, e), lerp(0.8, 0.82, e), 5.7); st.cam.fov = 50; st.cam.roll = 0.015 * sh * Math.sin(T * 70); st.cam.lens = 0.005; st.cam.focus = V(0, 0.8, 5.7); }; } },

  // 7 NONSTOP: Mia claps again and again – the falling snow flips between coins, confetti, popcorn and gumballs; snowman-Leo just stands there
  { name: 'nonstop', t0: () => w(7, 0) - 0.08, t1: () => w(8, 0) - 0.08, spp: 8,
    build(st) {
      st.env = dayEnv({ sunDir: [0.35, 0.72, 0.6] }); st.grade = dayGrade(); const mia = A.kid2(), [lo, hi] = leoSnowman(); st.root.add(A.town(), mia.group, lo, hi); const t0 = this.T0, t1 = this.T1; const n4 = 4; const TC = [...Array(n4)].map((_, i) => lerp(t0 + 0.35, t1 - 0.45, i / (n4 - 1))); this.TC = TC; const M0 = V(-0.34, GY, 5.9), L0 = V(0.38, GY, 5.6);
      const kinds = ['coin', 'conf', 'pop', 'gum']; const F = kinds.map((k, i) => new Morph(220, [5, 4, 4], { ox: 0, oz: 5.4, kind: k, tc: TC[i], center: V(M0.x, 0.6, M0.z), wave: 12, v: 1.2, e: 0.4, spread: 0.2, seed: 60 + i, size: k === 'gum' ? 1.2 : 1 }).add(st.root));
      return (T, s) => { mia.group.position.copy(M0); mia.group.scale.setScalar(MIAK); mia.group.rotation.y = 0.15; const p = pose({ face: withBlink(face('happy', { smile: 1, mOpen: 0.55, squint: 0.3, ly: 0.2 }), T + 0.8, 2) }); clapArms(mia, p, T, TC, { pre: 0.25, post: 0.2, hold: true }); standIdle(p, T, 2); p.y = 0.03 * Math.abs(Math.sin(T * 8)); mia.apply(p, s, T, DT);
        for (const m of [lo, hi]) { m.position.set(L0.x, GY, L0.z); m.rotation.set(0, -0.5, 0); m.scale.setScalar(0.7); } hi.rotation.set(0, -0.5 - 0.35 * Math.sin(T * 3), 0.06 * Math.sin(T * 5));
        // each morph shows its things only from its clap to the next clap
        F.forEach((f, i) => { const tA = TC[i], tB = TC[i + 1] ?? 1e9; f.o.tc = T < tB ? tA : tA; f.set(T, s); if (T >= tB) { if (f.pm) f.pm.forEach((m) => { const a = slot0(m, s); for (let j = 3; j < a.length; j += 4) a[j] = 1e-5; }); else f.items.forEach((me) => me.scale.setScalar(1e-4)); } if (i > 0 || T >= tA) { const a = s ? f.snow.geometry.userData.pts.p1 : f.snow.geometry.userData.pts.p0; if (i > 0) for (let j = 3; j < a.length; j += 4) a[j] = 1e-5; } });
        const t = T - t0, e = E.io2(clamp(t / (t1 - t0))); st.cam.pos.set(lerp(0.3, -0.1, e), lerp(0.88, 0.85, e), lerp(8.9, 8.5, e)); st.cam.target.set(lerp(0.08, -0.05, e), 0.8, 5.7); st.cam.fov = 50; st.cam.roll = 0.01 * Math.sin(T * 3); st.cam.lens = 0.005; st.cam.focus = V(0, 0.75, 5.8); }; } },

  // 8 END: snowman-Leo and a grinning Mia; the question – then she raises her hands and claps again (loops to frame 0)
  { name: 'end', t0: () => w(8, 0) - 0.08, t1: () => w(8, 8) - 0.08, spp: 8, build(st) { return endBuild.call(this, st, 0); } },
  { name: 'end2', t0: () => w(8, 8) - 0.08, t1: () => END, spp: 8, build(st) { return endBuild.call(this, st, 1); } },
];
function endBuild(st, close) { {
      st.env = dayEnv({ sunDir: [0.3, 0.75, 0.6] }); st.grade = dayGrade(); const mia = A.kid2(), [lo, hi] = leoSnowman(), [d1] = A.dogs(); st.root.add(A.town(), mia.group, lo, hi, d1.g); const t0 = this.T0, tq = TL.total + 0.95; const M0 = V(-0.34, GY, 6.1), L0 = V(0.38, GY, 5.9); const fl = new Flakes(500, [7, 5, 8], { v: 0.7, seed: 31 }); st.root.add(fl.mesh);
      return (T, s) => { mia.group.position.copy(M0); mia.group.scale.setScalar(MIAK); mia.group.rotation.y = 0.2; const p = pose({ face: withBlink(face('happy', { smile: 0.95, mOpen: 0.25, ly: 0.1, lx: T > TL.total - 0.3 ? 0 : 0.5 }), T + 0.2, 2) }); clapArms(mia, p, T, [tq], { pre: 0.55, post: 0.3 }); standIdle(p, T, 2); p.headR = 0.12 * Math.sin(T * 2.4); mia.apply(p, s, T, DT);
        for (const m of [lo, hi]) { m.position.set(L0.x, GY, L0.z); m.rotation.set(0, -0.25, 0); m.scale.setScalar(0.7); } hi.rotation.set(0, -0.25 + 0.25 * smooth(t0, t0 + 0.6, T) - 0.55 * smooth(TL.total - 0.5, TL.total - 0.1, T), 0.05 * Math.sin(T * 4));
        d1.g.position.set(1.15, GY + 0.33, 6.6); d1.g.rotation.set(0, -0.9, 0); d1.pose(T, { paddle: 0, amp: 0, wag: 16, legs: [0, 0, 0, 0], hy: 0.4 * Math.sin(T * 1.6), hp: -0.25 }); fl.set(T, s, 0, 0, 6);
        const t = T - t0, e = E.io2(clamp(t / (END - t0))); if (close) { const k = E.io2(clamp((T - t0) / (END - t0))); st.cam.pos.set(lerp(-0.05, -0.12, k), lerp(0.86, 0.8, k), lerp(8.0, 7.75, k)); st.cam.target.set(lerp(-0.02, -0.1, k), 0.8, 6.0); st.cam.fov = 48; } else { st.cam.pos.set(lerp(0.15, 0.05, e), lerp(0.92, 0.9, e), lerp(9.0, 8.7, e)); st.cam.target.set(lerp(0.05, 0.0, e), 0.82, 6.0); st.cam.fov = 50; } st.cam.roll = 0.01; st.cam.lens = 0.005; st.cam.focus = V(0, 0.8, 6.0); }; } }
const slot0 = (m, s) => (s ? m.geometry.userData.pts.p1 : m.geometry.userData.pts.p0);
const carAt = (m, x, z, yaw, rk = 0) => place(m, x, GY, z, 0, yaw, rk);
SHOTS.forEach((h) => { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; });
