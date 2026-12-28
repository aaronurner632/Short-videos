
// ================= sound helpers =================
const ALLC = ['leo', 'dad', 'lady', 'kid2', 'mia', 'old', 'granny', 'man', 'girl3'];
const CROWD = { leo: [0.0, 8.2], dad: [-1.15, 8.05], lady: [1.05, 8.35], kid2: [0.62, 9.35], mia: [-0.62, 9.45], old: [2.0, 7.4], granny: [2.65, 7.9], man: [-2.1, 7.2], girl3: [-2.7, 8.0] };
const posOf = (k) => V(CROWD[k][0], GY, CROWD[k][1]);
function crowd(st, keys) { const C = {}; for (const k of keys) { C[k] = A[k](); st.root.add(C[k].group); } return C; }
function lookPose(c, T, look, s = 0, o = {}) { const P = c.group.position; const p = o.p ?? pose({ face: withBlink(face(o.f ?? 'calm', o.fo ?? {}), T + s, s) }); const yaw = yawTo(P, look) - c.group.rotation.y; const hy = P.y + headY(c); const pit = Math.atan2(look.y - hy, Math.hypot(look.x - P.x, look.z - P.z)); p.headY += clamp(yaw, -1.1, 1.1) * 0.75; p.twist += clamp(yaw, -1.1, 1.1) * 0.25; p.headP += clamp(-pit, -0.6, 0.4) * 0.8; if (!o.keepArms) { p.aL = restArm(c, 1, T, s); p.aR = restArm(c, -1, T, s + 1); } idle(p, T, s, o.idle ?? 1); return p; }
const tBack = () => w(6, 3) + 0.02; // "back": sound returns
// Leo screaming with all his might (hook + loop end). u = local time
function screamPose(c, u, k = 1) { const p = pose({ face: face('scream', { mOpen: 1.0, mWide: 0.6 + 0.05 * Math.sin(u * 23), smile: -0.7, mRound: 0.35, teeth: 1, lx: 0.05 * Math.sin(u * 5), squint: 0.75 * k, open: lerp(1.3, 0.75, k), browA: -0.9 * k, browY: 0.2, blush: 0.9 * k }) }); const sh = c.hipH + c.L.spine; p.aL = IK(c, 1, 0.27, c.hipH - 0.02 + 0.03 * Math.sin(u * 9), 0.16, V(1, -0.2, -0.5)); p.aR = IK(c, -1, -0.27, c.hipH - 0.02 + 0.03 * Math.sin(u * 9 + 1), 0.16, V(-1, -0.2, -0.5)); void sh; p.hL = p.hR = hand(1, 0); p.bend += 0.16 * k + 0.03 * Math.sin(u * 11); p.headP += -0.18 * k + 0.04 * Math.sin(u * 13); p.headR += 0.04 * Math.sin(u * 7); p.shrug = 0.25 * k; p.y = 0.012 * Math.sin(u * 19); return p; }
// a mug/letter in world space from a point in a character's group space
const gp = (c, x, y, z) => V(x, y, z).applyMatrix4(c.group.matrixWorld);
const card = () => { const g = new THREE.Group(); S.add(g, softBox(0.2, 0.13, 0.006, 0.003, 2), S.M.plain(0xfbf6ea, 0.6), 0, 0, 0); S.add(g, softBox(0.05, 0.035, 0.002, 0.001, 1), S.M.plain(0xd8323a, 0.5), 0.065, 0.035, 0.004); return bake(g); };
const recorder = () => { const g = new THREE.Group(); const m = S.M.gloss(0xf2ead8), d = S.M.gloss(0x8a5a30); S.add(g, new THREE.CylinderGeometry(0.014, 0.011, 0.3, 16), m, 0, -0.15, 0); S.add(g, new THREE.CylinderGeometry(0.016, 0.014, 0.05, 16), d, 0, -0.005, 0); S.add(g, new THREE.CylinderGeometry(0.018, 0.016, 0.04, 16), d, 0, -0.29, 0); for (let i = 0; i < 6; i++) S.add(g, new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8), S.M.plain(0x3a2414), 0, -0.07 - i * 0.032, 0.012, PI / 2); return bake(g); };
// living room from the snow-globe template (no floating)
function livingRoom(st) {
  st.env = new Env({ sunK: 0, skyGI: 0.35, ambK: 0.55, ambUp: [0.95, 0.8, 0.62], ambDn: [0.72, 0.52, 0.36], horizon: [0.7, 0.9, 1.2], zenith: [0.3, 0.6, 1.2] }); st.grade = roomGrade({ exposure: 0.95 });
  const set = new THREE.Group(); set.add(P.shell({ w: 5.6, d: 8, wall: [0xf2dcb8, 0xe8c79c, 'stripe'] })); const f = P.fireplace(); f.position.set(-1.45, 0, 0); set.add(f); const win = S.windowG(1.15, 1.3, { snow: true, pane: S.M.glowGI(0xbfe2ff, 2.6) }); win.position.set(0.3, 1.62, 0.0); set.add(win); const cu = P.curtains(1.35, 1.75, 0xc8404a); cu.position.set(0.3, 1.62, 0.02); set.add(cu); const rug = new THREE.CircleGeometry(1.45, 60); S.add(set, rug, S.M.cloth(0x9a3a44, 40), 0, 0.012, 2.1, -PI / 2); S.add(set, new THREE.RingGeometry(1.1, 1.28, 60), S.M.cloth(0xf0d8a8, 40), 0, 0.014, 2.1, -PI / 2); st.root.add(bake(set));
  const fire = P.flames(); fire.position.set(-1.45, 0, 0); st.root.add(fire); const tree = baked(P.xmasTree, 1.9); place(tree, 1.75, 0, 0.75, 0, 0.2, 0); st.root.add(tree); const co = baked(P.couch); place(co, 0, 0, 1.5); st.root.add(co); const pic = P.picture(0.5, 0.42, 1); place(pic, -0.6, 1.85, 0.06); st.root.add(pic); const cush = new THREE.Mesh(softBox(0.34, 0.34, 0.13, 0.06, 6, 4), S.M.cloth(0xf2b63c)); place(cush, 0.88, 0.62, 1.42, -0.25, 0.3, 0.2); st.root.add(cush);
  const lights = (T) => { fire.userData.tick(T); const fk = 1 + 0.18 * noise1(T * 9, 3); return [{ pos: [0.2, 2.55, 3.3], radius: 0.35, color: 0xffdcae, k: 7.5 }, { pos: [-1.45, 0.45, 0.65], radius: 0.16, color: 0xff8a3a, k: 2.8 * fk }, { pos: [0.3, 1.7, 0.45], radius: 0.4, color: 0xcfe8ff, k: 2.2 }]; };
  return { lights };
}
// sitting on the couch (couch front edge faces +Z, seat at local y ~0.42)
function sitPose(c, T, s, f, fo = {}) { const p = pose({ y: 0.17, z: 0.13, air: 1, face: withBlink(face(f, fo), T + s, s) }); p.lL = { fwd: 1.56, out: 0.17, bend: 0.2 }; p.lR = { fwd: 1.56, out: 0.17, bend: 0.2 }; return p; }
const lapHands = (c, p) => { p.aL = IK(c, 1, 0.13, c.hipH + 0.02, 0.28, V(0.8, -0.4, -0.2)); p.aR = IK(c, -1, -0.13, c.hipH + 0.02, 0.28, V(-0.8, -0.4, -0.2)); p.hL = p.hR = hand(0.5, 0); };
// the recorder player (kid2): recorder from her mouth down-forward, both hands on it
function playRecorder(c, rec, T, s, o = {}) { const hy = headY(c); const k = o.k ?? 1; const p = pose({ face: withBlink(face('calm', { mRound: 0.9, mOpen: 0.12, smile: 0.2, squint: 0.55 * k, browY: 0.5 + 0.2 * Math.sin(T * 3), ...(o.fo ?? {}) }), T + s, s) }); const wig = Math.sin(T * 14); p.aL = IK(c, 1, 0.015, hy - 0.2, 0.25, V(0.9, -0.6, -0.1)); p.aR = IK(c, -1, -0.015, hy - 0.3, 0.29, V(-0.9, -0.6, -0.1)); p.hL = hand(0.55 + 0.15 * wig, 0); p.hR = hand(0.55 - 0.15 * wig, 0); p.headP += 0.12; p.bend += 0.04 * Math.sin(T * 2.2); p.twist += 0.08 * Math.sin(T * 2.2); idle(p, T, s, 0.6); return p; }
function placeRecorder(c, rec, s) { c.group.updateMatrixWorld(true); const hy = headY(c); const top = gp(c, 0, hy - 0.075, 0.175), bot = gp(c, 0, hy - 0.4, 0.33); rec.position.copy(top); const d = bot.clone().sub(top).normalize(); rec.quaternion.setFromUnitVectors(V(0, -1, 0), d); void s; }

// ================= SHOTS =================
const HK = { P0: V(0.3, 0.98, 5.9), P1: V(0.24, 1.0, 6.15), T0: V(0.02, 1.16, 8.2) };
function hookSet(st) { st.env = dayEnv(); st.grade = dayGrade(); st.root.add(A.town()); const C = crowd(st, ['leo', 'lady', 'man', 'girl3']); const leo = C.leo; leo.group.position.copy(posOf('leo')); leo.group.rotation.y = PI; C.lady.group.position.set(1.6, GY, 10.6); C.man.group.position.set(2.15, GY, 10.95); C.girl3.group.position.set(-1.7, GY, 11.2); for (const k in C) C[k].gravity = 1; const [d1] = A.dogs(); st.root.add(d1.g); return { C, leo, d1 }; }
function hookBg(C, d1, T, s) { const L = C.lady.group.position, M = C.man.group.position; C.lady.group.rotation.y = yawTo(L, M) + 0.5; C.man.group.rotation.y = yawTo(M, L) - 0.4; C.lady.apply(lookPose(C.lady, T, V(M.x, 1.5, M.z), 1.3, { f: 'happy', fo: { mOpen: 0.15 + 0.35 * Math.max(0, Math.sin(T * 7)) } }), s, T, DT); C.man.apply(lookPose(C.man, T, V(L.x, 1.5, L.z), 2.1, { f: 'happy', fo: { mOpen: 0.2 * Math.max(0, Math.sin(T * 6 + 2)) } }), s, T, DT); const G3 = C.girl3.group.position; C.girl3.group.rotation.y = PI * 0.75; const pg = pose({ face: withBlink(face('happy'), T, 4) }); walk(pg, T * 1.6, { stride: 0.35, arm: 0.5 }); C.girl3.group.position.set(-1.7 + 0.28 * Math.sin(T * 0.4), GY, 11.2); void G3; C.girl3.apply(pg, s, T, DT); d1.g.position.set(-0.95, GY + 0.33, 9.6); d1.g.rotation.set(0, 2.6, 0); d1.pose(T, { paddle: 0, amp: 0, legs: [0, 0, 0, 0], wag: 14, hp: -0.25 }); }
export const SHOTS = [
  // 0 HOOK: Leo screams with all his might – silence. A snowball smacks his face at 0.75 s (silent poof), he keeps screaming
  { name: 'hook', t0: 0, t1: () => lw(1), spp: 8,
    build(st) {
      const { C, leo, d1 } = hookSet(st); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), S.M.snowS()); st.root.add(ball); const b1 = new Burst(420, { v: 0.6, seed: 7, spread: 0.05, r: [0.012, 0.034], g: 8, cone: 0.45 }); st.root.add(b1.mesh); const fl = new Flakes(500, [10, 6, 14], { v: 0.6, r: [0.008, 0.02], seed: 3 }); st.root.add(fl.mesh); const tb = 0.75;
      return (T, s) => { const u = smooth(0, lw(1), T); const sh = T > tb ? Math.exp(-(T - tb) * 7) : 0; cam(st, HK.P0.clone().lerp(HK.P1, u).add(V(0.02 * sh * Math.sin(T * 90), 0.02 * sh * Math.sin(T * 77), 0)), HK.T0, 40, 0.02 * Math.sin(T * 0.9), 0.012, V(0.02, 1.15, 8.2));
        const p = screamPose(leo, T); p.headY += 0.45 * hit(T, tb, 5, 6); p.headR += 0.25 * hit(T, tb, 5, 6); p.face.open *= 1 - 0.85 * pulse(T, tb, 0.02, 0.25); leo.apply(p, s, T, DT);
        leo.group.updateMatrixWorld(true); const hp = gp(leo, 0.27, headY(leo) + 0.03, -0.03); const t0b = tb - 0.42; if (T < tb) { const q = clamp((T - t0b) / 0.42); const st0 = hp.clone().add(V(-2.6, 0.5, 0.4)); const pp = st0.lerp(hp, q); pp.y += 0.35 * Math.sin(PI * q); ball.position.copy(pp); ball.visible = T > t0b; } else { ball.visible = false; ball.position.set(0, -5, 0); }
        b1.set(T, s, tb, hp.x, hp.y, hp.z); fl.set(T + 2, s, 0, 0, 9); hookBg(C, d1, T, s); }; } },

  // 1 SCREAM: Leo screams right into Mia's ear. She sips her cocoa, eyes closed, totally at peace. "Nothing." -> Leo deflates
  { name: 'scream', t0: () => lw(1), t1: () => lw(2), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const leo = A.leo(), mia = A.mia(); st.root.add(A.town(), leo.group, mia.group); const mug = baked(S.mug, 0x3a8ad0); st.root.add(mug); const L = V(-0.7, GY, 8.1), M = V(0.0, GY, 8.2); const P0 = V(-0.2, 0.98, 5.75), P1 = V(-0.3, 1.0, 5.95), TG = V(-0.3, 1.0, 8.15); const tn = w(1, TL.lines[1].words.length - 1) - 0.05;
      return (T, s) => { const u = smooth(lw(1), lw(2), T); cam(st, P0.clone().lerp(P1, u), TG, 38, 0.015, 0.01, V(-0.3, 1.0, 8.15));
        mia.group.position.copy(M); mia.group.rotation.y = yawTo(M, P0) + 0.2; leo.group.position.copy(L); leo.group.rotation.y = yawTo(L, M) + 0.85;
        const dn = smooth(tn, tn + 0.3, T); { const p = screamPose(leo, T, 1 - dn); p.bend += 0.12 * (1 - dn); p.headY += 0.2; p.side = 0.02; if (dn > 0) { p.face = withBlink(face('dead', { browA: 0.8, browY: 0.3, smile: -0.35 }), T, 1); p.aL = blendObj(p.aL, restArm(leo, 1, T), dn); p.aR = blendObj(p.aR, restArm(leo, -1, T, 1), dn); p.hL = p.hR = hand(0.35, 0); p.bend += 0.12 * dn; p.headP += 0.25 * dn; p.shrug = -0.2 * dn; } leo.apply(p, s, T, DT); }
        { const p = pose({ face: withBlink(face('calm', { smile: 0.85, open: 0.12, squint: 0.4, blush: 0.6, browY: 0.3 }), T, 4) }); const sh = mia.hipH + mia.L.spine; const lift = 0.04 * Math.sin(T * 1.8); p.aL = IK(mia, 1, 0.075, sh - 0.14 + lift, 0.19, V(0.8, -0.5, 0)); p.aR = IK(mia, -1, -0.075, sh - 0.14 + lift, 0.19, V(-0.8, -0.5, 0)); p.hL = p.hR = hand(0.55, 0); p.headR += 0.1 * Math.sin(T * 1.6); p.headP += 0.06; idle(p, T, 4, 0.8); mia.apply(p, s, T, DT); mia.group.updateMatrixWorld(true); mug.position.copy(gp(mia, 0, sh - 0.19 + lift, 0.205)); mug.rotation.set(0, mia.group.rotation.y + PI / 2, 0); }
      }; } },

  // 2 DOG: the dog barks his head off at the mailman, who calmly posts a letter and whistles
  { name: 'dog', t0: () => lw(2), t1: () => lw(3), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const man = A.man(), [d1] = A.dogs(), mb = A.mailbox(), lt = card(); st.root.add(A.town(), man.group, d1.g, mb, lt); const M = V(2.35, GY, 11.0), MB = V(1.75, GY, 10.8), D = V(2.75, GY, 12.15); const P0 = V(1.85, 0.92, 14.25), P1 = V(1.95, 0.94, 14.0), TG = V(2.45, 0.78, 11.55); const tpost = lw(2) + 1.6;
      return (T, s) => { const u = smooth(lw(2), lw(3), T); cam(st, P0.clone().lerp(P1, u), TG, 40, 0.02, 0.01, V(2.5, 0.9, 11.1));
        place(mb, MB.x, GY, MB.z, 0, yawTo(MB, M), 0); man.group.position.copy(M); man.group.rotation.y = mixYaw(yawTo(M, MB), yawTo(M, P0), 0.35);
        const reach = smooth(tpost - 0.6, tpost - 0.15, T) * (1 - smooth(tpost + 0.1, tpost + 0.5, T)); const p = pose({ face: withBlink(face('calm', { mRound: 0.85, mOpen: 0.08, smile: 0.35, squint: 0.3, browY: 0.45 + 0.15 * Math.sin(T * 6) }), T, 2) }); const loc = MB.clone().sub(M).applyAxisAngle(V(0, 1, 0), -man.group.rotation.y); p.aR = blendObj(IK(man, -1, -0.16, man.hipH + 0.18, 0.24, V(-0.9, -0.5, -0.2)), IK(man, -1, loc.x * 0.6 - 0.05, 0.92, loc.z * 0.62, V(-0.9, -0.4, -0.2)), reach); p.aL = restArm(man, 1, T, 1); p.hR = hand(0.7, 0); p.headY += 0.12 * Math.sin(T * 2.6); p.headR += 0.08 * Math.sin(T * 5.2); p.y = 0.01 * Math.sin(T * 5.2); idle(p, T, 2); man.apply(p, s, T, DT);
        if (T < tpost) { attach(lt, man.frames[s].handR, TRS(0, -0.05, 0.05, 0.2, PI / 2, 0.1)); lt.visible = true; } else { lt.matrixAutoUpdate = true; lt.visible = false; lt.position.set(0, -5, 0); }
        const jmp = Math.abs(Math.sin(T * 7.5)); d1.g.position.set(D.x + 0.04 * Math.sin(T * 3), GY + 0.33 + 0.16 * jmp, D.z); d1.g.rotation.set(-0.25 * jmp, yawTo(D, M), 0); d1.pose(T, { paddle: 1.6, amp: 0.5 * jmp, hp: -0.35 - 0.3 * Math.abs(Math.sin(T * 15)), wag: 24, tongue: true }); }; } },

  // 3 GRANDMA: taps her hearing aid, frowns – then cranks it all the way up and grins
  { name: 'grandma', t0: () => lw(3), t1: () => lw(4), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const gr = A.granny(), old = A.old(); st.root.add(A.town(), gr.group, old.group); const aid = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), S.M.gloss(0xd8a08a)); st.root.add(aid); const G = V(-3.55, GY, 11.15), N = V(-2.75, GY, 12.0); const P0 = V(-4.75, 1.0, 13.35), P1 = V(-4.6, 1.04, 13.1), TG = V(-3.5, 1.3, 11.25); const tturn = w(3, 7) - 0.05;
      return (T, s) => { const u = smooth(lw(3), lw(4), T); cam(st, P0.clone().lerp(P1, u), TG, 36, -0.02, 0.01, V(-3.5, 1.35, 11.2));
        gr.group.position.copy(G); gr.group.rotation.y = mixYaw(yawTo(G, P0), yawTo(G, N), 0.2); old.group.position.copy(N); old.group.rotation.y = yawTo(N, G);
        const hy = headY(gr), up = smooth(lw(3) + 0.1, lw(3) + 0.4, T); const tw = smooth(tturn, tturn + 0.25, T); const tap = T < tturn ? Math.abs(Math.sin((T - lw(3)) * 9)) : 0; const turn = T > tturn ? Math.sin((T - tturn) * 16) : 0;
        const p = pose({ face: withBlink(face(tw > 0.5 ? 'happy' : 'oops', tw > 0.5 ? { smile: 1, mOpen: 0.3, squint: 0.4, browY: 0.7 } : { sweat: 0, squint: 0.35, smile: -0.35, browA: 1, lx: -0.5 }), T, 6) }); p.aR = blendObj(restArm(gr, -1, T), IK(gr, -1, -0.215, hy + 0.0 + 0.02 * tap, 0.02 - 0.03 * tap, V(-1, -0.5, -0.4), V(0, 1, 0)), up); p.hR = { curl: tw > 0.5 ? 0.6 : 0.3, sp: 0, rx: 0, ry: 0, rz: 0.5 * turn }; p.aL = restArm(gr, 1, T, 2); p.headR += 0.18 * up; p.headY += 0.1; p.bend += 0.04; idle(p, T, 6, 0.6); gr.apply(p, s, T, DT);
        gr.group.updateMatrixWorld(true); aid.position.copy(gp(gr, -0.16, hy + 0.0, 0.0));
        old.apply(lookPose(old, T, V(G.x, 1.4, G.z), 3, { f: 'calm', fo: { smile: 0.5, mOpen: 0.15 * Math.max(0, Math.sin(T * 6)) } }), s, T, DT); }; } },

  // 4 RECORDER (living room): little sister blows the recorder – mum and grandpa on the couch, eyes closed, blissful smiles
  { name: 'recorder', t0: () => lw(4), t1: () => lw(5), spp: 8,
    build(st) {
      const R = livingRoom(st); const kid = A.kid2(), mom = A.lady(), gpa = A.old(), rec = recorder(); st.root.add(kid.group, mom.group, gpa.group, rec); const K = V(0.72, 0, 3.25); const tsm = w(4, 9) - 0.1;
      return (T, s) => { const u = smooth(lw(4), lw(5), T); cam(st, V(0.05, 1.18, 6.4).lerp(V(0.15, 1.15, 6.05), u), V(0.38, 0.9, 2.2), 48, 0.01, 0.008, V(0.5, 0.95, 2.5)); st.env.lights = R.lights(T);
        kid.group.position.copy(K); kid.group.rotation.y = -0.45 + 0.1 * Math.sin(T * 1.4); kid.apply(playRecorder(kid, rec, T, 1), s, T, DT); placeRecorder(kid, rec, s);
        const sm = smooth(tsm - 0.3, tsm + 0.2, T); let i = 0; for (const [c, x] of [[mom, -0.55], [gpa, 0.5]]) { i++; c.group.position.set(x, 0.0, 1.5); c.group.rotation.y = 0; const p = sitPose(c, T, i * 2, 'happy', { open: lerp(0.9, 0.08, sm), smile: lerp(0.3, 1.0, sm), mOpen: lerp(0.0, 0.3, sm), squint: 0.5 * sm, blush: 0.5 * sm, browY: 0.35 }); lapHands(c, p); p.headR += 0.14 * Math.sin(T * 2.2 + i) * sm; p.headY += (i === 1 ? 0.35 : -0.35) * (1 - sm); p.bend -= 0.05 * sm; idle(p, T, i, 0.6); c.apply(p, s, T, DT); } }; } },

  // 5 COUNT: the street – everybody frozen, mouths open, waiting. The camera jolts closer on three, two, one
  { name: 'count', t0: () => lw(5), t1: () => lw(6), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); st.root.add(A.town()); const C = crowd(st, ALLC); for (const k of ALLC) { C[k].group.position.copy(posOf(k)); C[k].group.rotation.y = PI; } const ks = [w(5, 0), w(5, 3), w(5, 4)];
      return (T, s) => { let z = 0; for (const t of ks) z += E.out3(smooth(t, t + 0.18, T)); cam(st, V(0.15, 1.12, 4.3 + 0.38 * z), V(0.0, 1.05, 8.6), 44 - 2 * z, 0.01 * z, 0.006, V(0, 1.0, 8.4));
        let i = 0; for (const k of ALLC) { i++; const c = C[k]; const look = V(Math.sin(i * 2.1 + T * 0.8) * 3, 1.8 + 0.6 * Math.sin(i), 2); const p = lookPose(c, T, look, i * 1.3, { f: 'shock', fo: { mOpen: 0.25, browY: 0.9, pupil: 0.8 } }); const hold = smooth(ks[0], ks[2] + 0.3, T); p.shrug = 0.25 * hold; p.bend += 0.05 * hold; c.apply(p, s, T, DT); } }; } },

  // 6 BACK: Leo is STILL screaming into Mia's ear – sound returns: she gets blasted sideways, cocoa flies
  { name: 'back', t0: () => lw(6), t1: () => lw(7), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const leo = A.leo(), mia = A.mia(); st.root.add(A.town(), leo.group, mia.group); mia.gravity = 1; const mug = baked(S.mug, 0x3a8ad0); st.root.add(mug); const b1 = new Burst(700, { v: 3.2, seed: 9, spread: 1.2, r: [0.008, 0.035] }); const tea = new Burst(60, { v: 1.4, seed: 4, spread: 0.02, r: [0.008, 0.02], g: 9 }); tea.mesh.material = new Mat({ color: 0x7a3a14, rough: 0.1, coat: 1 }); st.root.add(b1.mesh, tea.mesh); const L = V(-0.7, GY, 8.1), M = V(0.0, GY, 8.2); const P0 = V(-0.25, 1.0, 6.2), TG = V(-0.3, 1.0, 8.15); const tb = tBack();
      return (T, s) => { const k = smooth(tb, tb + 0.12, T); const sh = T > tb ? Math.exp(-(T - tb) * 5) : 0; cam(st, P0.clone().add(V(0.04 * sh * Math.sin(T * 93), 0.04 * sh * Math.sin(T * 71), 0.25 * E.out3(smooth(lw(6), tb, T)))), TG.clone().add(V(0.12 * k, 0, 0)), 38 + 9 * k, 0.04 * sh * Math.sin(T * 60), 0.01, V(-0.3, 1.0, 8.15));
        mia.group.position.copy(M); mia.group.rotation.y = yawTo(M, P0) + 0.2; leo.group.position.copy(L); leo.group.rotation.y = yawTo(L, M) + 0.85;
        { const p = screamPose(leo, T); p.bend += 0.12; p.headY += 0.2; p.side = 0.02; if (T > tb) { p.face.open = 1.35; p.face.pupil = 0.55; } leo.apply(p, s, T, DT); }
        const sh2 = mia.hipH + mia.L.spine; const fly = smooth(tb, tb + 0.08, T); const away = V(M.x - L.x, 0, M.z - L.z).normalize();
        { const p = pose({ face: withBlink(face(fly > 0.5 ? 'scream' : 'calm', fly > 0.5 ? { open: 1.4, pupil: 0.5, mOpen: 0.8 } : { smile: 0.85, open: 0.12, squint: 0.4, blush: 0.6, browY: 0.3 }), T, 4) }); if (fly < 0.5) { p.aL = IK(mia, 1, 0.075, sh2 - 0.14, 0.19, V(0.8, -0.5, 0)); p.aR = IK(mia, -1, -0.075, sh2 - 0.14, 0.19, V(-0.8, -0.5, 0)); p.hL = p.hR = hand(0.55, 0); } else { const q = T - tb; p.aL = { out: 2.4 + 0.3 * Math.sin(q * 20), fwd: 0.3, bend: 0.4, tw: 0 }; p.aR = { out: 2.0 + 0.3 * Math.sin(q * 22), fwd: 0.6, bend: 0.4, tw: 0 }; p.hL = p.hR = hand(0.05, 1); p.roll = -0.55 * E.out3(clamp(q / 0.25)) + 0.05 * Math.sin(q * 25) * Math.exp(-q * 3); p.headR = -0.35 * E.out3(clamp(q / 0.2)); p.air = 1; p.y = 0.1 * Math.sin(PI * clamp(q / 0.5)); p.lL = { fwd: 0.3, out: 0.4, bend: 0.3 }; p.lR = { fwd: -0.1, out: 0.2, bend: 0.2 }; } idle(p, T, 4, 0.5); const q = Math.max(0, T - tb); mia.group.position.copy(M).addScaledVector(away, 0.28 * E.out3(clamp(q / 0.4))); mia.apply(p, s, T, DT); }
        mia.group.updateMatrixWorld(true); if (T < tb) { mug.position.copy(gp(mia, 0, sh2 - 0.19, 0.205)); mug.rotation.set(0, mia.group.rotation.y + PI / 2, 0); } else { const q = T - tb, m0 = gp(mia, 0, sh2 - 0.19, 0.205); mia.group.position.copy(M); mia.group.updateMatrixWorld(true); const s0 = gp(mia, 0, sh2 - 0.19, 0.205); mia.group.position.copy(M).addScaledVector(away, 0.28 * E.out3(clamp(q / 0.4))); void m0; mug.position.set(s0.x + away.x * 1.1 * q, s0.y + 2.4 * q - 4.9 * q * q, s0.z + away.z * 1.1 * q + 0.3 * q); mug.rotation.set(q * 9, q * 4, q * 7); }
        { const m = gp(mia, 0, sh2 - 0.19, 0.205); void m; } tea.set(T, s, tb, mug.position.x, mug.position.y + 0.1, mug.position.z); b1.set(T, s, tb, -0.25, GY, 8.1); }; } },

  // 7 BLAST (bark): the mailman leaps out of his boots, letters everywhere, the dog barks on
  { name: 'blast', t0: () => lw(7), t1: () => w(7, 4) - 0.06, spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const man = A.man(), [d1] = A.dogs(), mb = A.mailbox(); const L = [0, 1, 2, 3, 4, 5].map(() => card()); st.root.add(A.town(), man.group, d1.g, mb, ...L); man.gravity = 1; const M = V(2.35, GY, 11.0), MB = V(1.75, GY, 10.8), D = V(2.75, GY, 12.15); const P0 = V(1.35, 0.85, 14.05), TG = V(2.45, 1.15, 11.2); const t0 = lw(7), tj = t0 + 0.05; const R = rngOf(31); const LV = L.map(() => [R() - 0.5, R(), R() - 0.5, R() * 6, R() * 6]);
      return (T, s) => { const q = Math.max(0, T - tj); const sh = Math.exp(-q * 5); cam(st, P0.clone().add(V(0.03 * sh * Math.sin(T * 91), 0.03 * sh * Math.sin(T * 73), 0)), TG, 46, 0.03 * sh * Math.sin(T * 55), 0.01, V(2.5, 1.0, 11.1));
        place(mb, MB.x, GY, MB.z, 0.06 * hit(T, tj, 6, 5), yawTo(MB, M), 0); man.group.position.copy(M); man.group.rotation.y = mixYaw(yawTo(M, MB), yawTo(M, P0), 0.6);
        const p = flail(pose({ face: face('scream', { open: 1.4, pupil: 0.5 }) }), T, 1, 2); p.y = 0.6 * Math.sin(PI * clamp(q / 0.75)); p.air = 1; p.pitch = -0.2; p.roll = 0.15 * Math.sin(q * 6); man.apply(p, s, T, DT);
        L.forEach((m, i) => { const v = LV[i]; m.position.set(M.x - 0.2 + v[0] * 2.2 * q, 1.0 + (1.6 + v[1]) * q - 1.2 * q * q, M.z + 0.2 + v[2] * 2.2 * q + 0.4 * q); m.rotation.set(q * v[3], q * v[4], q * 2); });
        const jmp = Math.abs(Math.sin(T * 8)); d1.g.position.set(D.x, GY + 0.33 + 0.2 * jmp, D.z); d1.g.rotation.set(-0.3 * jmp, yawTo(D, M), 0); d1.pose(T, { paddle: 1.8, amp: 0.5 * jmp, hp: -0.4 - 0.3 * Math.abs(Math.sin(T * 16)), wag: 26 }); }; } },

  // 8 NOTE (living room): the recorder hits full volume – mum and grandpa jump, hands on ears, hair blown back
  { name: 'note', t0: () => w(7, 4) - 0.06, t1: () => lw(8), spp: 8,
    build(st) {
      const R = livingRoom(st); const kid = A.kid2(), mom = A.lady(), gpa = A.old(), rec = recorder(); st.root.add(kid.group, mom.group, gpa.group, rec); const K = V(0.72, 0, 3.25); const t0 = this.T0;
      return (T, s) => { const q = T - t0; const sh = Math.exp(-q * 4); cam(st, V(-0.05, 1.15, 6.0).add(V(0.03 * sh * Math.sin(T * 90), 0.03 * sh * Math.sin(T * 70), 0)), V(0.22, 0.9, 2.2), 50, 0.03 * sh * Math.sin(T * 50), 0.008, V(0.1, 0.95, 1.9)); st.env.lights = R.lights(T);
        kid.group.position.copy(K); kid.group.rotation.y = -0.45; kid.apply(playRecorder(kid, rec, T, 1, { k: 1, fo: { browY: 1.0, squint: 0.8, mRound: 1, blush: 0.6 } }), s, T, DT); placeRecorder(kid, rec, s);
        let i = 0; for (const [c, x] of [[mom, -0.55], [gpa, 0.5]]) { i++; c.group.position.set(x, 0.0, 1.5); c.group.rotation.y = 0; const p = sitPose(c, T, i * 2, 'shock', { open: 1.25, pupil: 0.6, mOpen: 0.75, mWide: 0.5 }); const hy = headY(c); const ek = E.out3(clamp(q / 0.18)); p.aL = blendObj(IK(c, 1, 0.13, c.hipH + 0.02, 0.28, V(0.8, -0.4, -0.2)), IK(c, 1, 0.2, hy + 0.01, -0.01, V(1, -0.3, -0.5)), ek); p.aR = blendObj(IK(c, -1, -0.13, c.hipH + 0.02, 0.28, V(-0.8, -0.4, -0.2)), IK(c, -1, -0.2, hy + 0.01, -0.01, V(-1, -0.3, -0.5)), ek); p.hL = p.hR = hand(0.2, 0.3); p.bend -= 0.18 * ek; p.headP -= 0.15 * ek; p.y = 0.17 + 0.08 * Math.sin(PI * clamp(q / 0.3)); p.headR += 0.05 * Math.sin(T * 30) * sh; c.apply(p, s, T, DT); } }; } },

  // 9 TWIST: Grandma's hearing aid was still on full – she is launched backwards into a snow drift
  { name: 'twist', t0: () => lw(8), t1: () => lw(9), spp: 8,
    build(st) {
      st.env = dayEnv(); st.grade = dayGrade(); const gr = A.granny(); st.root.add(A.town(), gr.group); gr.gravity = 1; const aid = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), S.M.gloss(0xd8a08a)); st.root.add(aid); const b1 = new Burst(900, { v: 3.4, seed: 12, spread: 0.6, r: [0.01, 0.045] }); st.root.add(b1.mesh); const G = V(-3.55, GY, 11.15); const away = V(-1, 0, -0.25).normalize(); const t0 = lw(8), tl = t0 + 0.05, tland = t0 + 0.95; const P0 = V(-3.0, 0.95, 13.4), TG0 = V(-3.55, 1.3, 11.1);
      const pos = (T) => { const q = clamp((T - tl) / (tland - tl)); return G.clone().addScaledVector(away, 1.7 * E.out2(q)).add(V(0, 1.1 * Math.sin(PI * q), 0)); };
      return (T, s) => { const P = pos(T); const sh = T > tland ? Math.exp(-(T - tland) * 5) : 0; cam(st, P.clone().setY(0).add(V(0.55, 0.95, 2.6)).add(V(0.04 * sh * Math.sin(T * 90), 0.04 * sh * Math.sin(T * 77), 0)), P.clone().setY(0).add(V(0, 0.75 + 0.3 * P.y, 0)), 44, 0.03 * sh * Math.sin(T * 60), 0.008, P.clone().add(V(0, 0.8, 0)));
        gr.group.position.copy(P); gr.group.rotation.y = yawTo(G, P0) - 0.2; const q = T - tl; const landed = T > tland;
        const p = landed ? pose({ face: withBlink(face('dead', { open: 0.5, smile: -0.2, browA: 0.6, browY: 0.4 }), T, 6) }) : flail(pose({ face: face('scream', { open: 1.45, pupil: 0.5, mOpen: 0.95 }) }), T, 1, 6); if (!landed) { p.pitch = -0.6 * E.out2(clamp(q / 0.5)); p.air = 1; } else { onBackish(gr, p, T); } gr.apply(p, s, T, DT);
        aid.visible = false; b1.set(T, s, tland, P.x, GY, P.z); }; } },

  // 10 END: Leo turns to us and asks – then screams again: first frame of the video (loop)
  { name: 'end', t0: () => lw(9), t1: () => END, spp: 8,
    build(st) {
      const { C, leo, d1 } = hookSet(st); const t0 = lw(9);
      return (T, s) => { const u = E.io2(smooth(t0, END, T)); cam(st, HK.P1.clone().lerp(HK.P0, u), HK.T0, 40, 0.02 * Math.sin((T - END) * 0.9), 0.012, V(0.02, 1.15, 8.2));
        const k = smooth(END - 0.55, END - 0.05, T); const tk = sayK(T, 9); const pa = pose({ face: withBlink(face('happy', { smile: 0.8, mOpen: 0.1 + 0.55 * tk, browY: 0.5 + 0.3 * Math.sin(T * 2), squint: 0.2 }), T, 1) }); const sh = leo.hipH + leo.L.spine; const open = smooth(t0, t0 + 0.3, T); pa.aL = blendObj(restArm(leo, 1, T), IK(leo, 1, 0.34, leo.hipH + 0.12, 0.2, V(1, -0.4, -0.3), V(0, 1, 0)), open * smooth(w(9, 2), w(9, 3), T)); pa.aR = blendObj(restArm(leo, -1, T, 1), IK(leo, -1, -0.34, leo.hipH + 0.12, 0.2, V(-1, -0.4, -0.3), V(0, 1, 0)), open * smooth(w(9, 5), w(9, 6), T)); pa.hL = pa.hR = hand(0.15, 0.6); pa.shrug = 0.2 * smooth(w(9, 6), w(9, 8), T); idle(pa, T, 1); void sh;
        const ps = screamPose(leo, T - END); leo.apply(k > 0 ? blendObj(pa, ps, k) : pa, s, T, DT); hookBg(C, d1, T - END, s); }; } },
];
// lying on the back in the snow
function onBackish(c, p, T) { p.air = 1; p.y = -(c.hipH - 0.13); p.pitch = -0.2 + 0.05 * Math.sin(T * 3); p.bend = 0.05; p.headR = 0.2 * Math.sin(T * 4.5); p.headP = -0.05; p.aL = { out: 0.55, fwd: -0.45, bend: 0.15, tw: 0 }; p.aR = { out: 0.55, fwd: -0.45, bend: 0.15, tw: 0 }; p.hL = p.hR = hand(0.2, 0.6); p.lL = { fwd: 1.45, out: 0.3, bend: 0.12 }; p.lR = { fwd: 1.4, out: 0.22, bend: 0.25 }; p.face.lx = 0.45 * Math.cos(T * 9); p.face.ly = 0.35 * Math.sin(T * 9); p.face.open = 1.15; p.face.mOpen = 0.35; p.face.mWide = 0.7; p.face.smile = -0.1; return p; }
for (const h of SHOTS) { h.T0 = typeof h.t0 === 'function' ? h.t0() : h.t0; h.T1 = typeof h.t1 === 'function' ? h.t1() : h.t1; }
