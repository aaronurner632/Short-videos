// Detailed stylized 3D kid (Smooth-3D look). makeKid(THREE, opts) -> {g, head, armL, armR, ...}
export function makeKid(THREE, o = {}) {
  const P = (c, x = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: x.r ?? 0.6, metalness: x.m ?? 0, sheen: x.sh ?? 0, sheenColor: new THREE.Color(x.shc ?? 0xffffff), sheenRoughness: 0.6, clearcoat: x.cc ?? 0, clearcoatRoughness: 0.3, emissive: x.e ?? 0, emissiveIntensity: x.ei ?? 1 });
  const skinC = o.skin ?? 0xf6c7a4, hairC = o.hair ?? 0x8a4b22, jacketC = o.jacket ?? 0xd8262f, scarfC = o.scarf ?? 0x1f8f55, pantsC = o.pants ?? 0x2f3e6b;
  const skin = P(skinC, { r: 0.5, sh: 0.6, shc: 0xffb08a });
  const jacket = P(jacketC, { r: 0.45, cc: 0.4 });
  const jacketDark = P(new THREE.Color(jacketC).multiplyScalar(0.7).getHex(), { r: 0.5 });
  const scarf = P(scarfC, { r: 0.95, sh: 1, shc: 0xaaffcc });
  const scarf2 = P(0xf5f0e0, { r: 0.95, sh: 1 });
  const pants = P(pantsC, { r: 0.8, sh: 0.4 });
  const boot = P(0x5a3520, { r: 0.55, cc: 0.3 });
  const fur = P(0xf7f3ea, { r: 1, sh: 1 });
  const hair = P(hairC, { r: 0.55, sh: 0.8, shc: 0xffc58a });
  const mitt = P(o.mitt ?? 0x1f8f55, { r: 0.9, sh: 1 });
  const g = new THREE.Group();
  const M = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 10, 24);
  // ---- legs (hip y=1.55): thigh, knee, shin, boot ----
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.32, 1.6, 0); g.add(hip);
    M(cap(0.22, 0.45), pants, 0, -0.35, 0, hip);
    const knee = new THREE.Group(); knee.position.set(0, -0.72, 0); hip.add(knee);
    M(S(0.21), pants, 0, 0, 0, knee);
    M(cap(0.2, 0.4), pants, 0, -0.33, 0, knee);
    const b = new THREE.Group(); b.position.set(0, -0.72, 0.05); knee.add(b);
    M(new THREE.CylinderGeometry(0.26, 0.27, 0.42, 28), boot, 0, 0.05, 0, b);
    const toe = M(S(0.3), boot, 0, -0.12, 0.2, b); toe.scale.set(0.95, 0.62, 1.25);
    M(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 28), P(0x2a1a10, { r: 0.8 }), 0, -0.27, 0.12, b).scale.set(1, 1, 1.35);
    const cuff = M(new THREE.TorusGeometry(0.27, 0.09, 14, 32), fur, 0, 0.27, 0, b); cuff.rotation.x = Math.PI / 2;
    legs.push({ hip, knee });
  }
  // ---- torso: puffy jacket via lathe ----
  const prof = [[0.0, 0], [0.5, 0.02], [0.6, 0.15], [0.64, 0.45], [0.62, 0.8], [0.6, 1.05], [0.52, 1.25], [0.3, 1.36], [0.0, 1.38]].map(([x, y]) => new THREE.Vector2(x, y));
  const torso = M(new THREE.LatheGeometry(prof, 48), jacket, 0, 1.5, 0); torso.scale.set(1.05, 1, 0.82);
  // quilting rings
  for (const [y, r] of [[1.85, 0.66], [2.2, 0.655], [2.52, 0.63]]) { const q = M(new THREE.TorusGeometry(r, 0.035, 10, 48), jacketDark, 0, y, 0); q.rotation.x = Math.PI / 2; q.scale.set(1.05, 0.82, 1); }
  // hem + zipper + pockets
  const hem = M(new THREE.TorusGeometry(0.56, 0.08, 12, 48), jacketDark, 0, 1.55, 0); hem.rotation.x = Math.PI / 2; hem.scale.set(1.05, 0.82, 1);
  M(new THREE.BoxGeometry(0.05, 1.2, 0.04), P(0xdddddd, { m: 0.8, r: 0.3 }), 0, 2.15, 0.535);
  M(S(0.05), P(0xdddddd, { m: 0.9, r: 0.25 }), 0, 2.45, 0.56);
  for (const s of [-1, 1]) { const pk = M(new THREE.BoxGeometry(0.32, 0.05, 0.06), jacketDark, s * 0.32, 1.85, 0.5); pk.rotation.y = -s * 0.35; }
  // ---- scarf ----
  const sc1 = M(new THREE.TorusGeometry(0.34, 0.15, 16, 40), scarf, 0, 2.86, 0.02); sc1.rotation.x = Math.PI / 2 - 0.1;
  for (let i = 0; i < 4; i++) { const st = M(new THREE.TorusGeometry(0.34, 0.152, 6, 40, 0.5), scarf2, 0, 2.86, 0.02); st.rotation.set(Math.PI / 2 - 0.1, 0, i * 1.57 + 0.3); }
  const tail = new THREE.Group(); tail.position.set(0.22, 2.78, 0.42); tail.rotation.set(0.15, 0, 0.25); g.add(tail);
  const tg = new THREE.BoxGeometry(0.26, 0.62, 0.09, 2, 6, 1); M(tg, scarf, 0, -0.3, 0, tail);
  for (const y of [-0.15, -0.42]) M(new THREE.BoxGeometry(0.27, 0.07, 0.1), scarf2, 0, y, 0, tail);
  for (let i = 0; i < 4; i++) M(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), scarf, -0.09 + i * 0.06, -0.66, 0, tail);
  // ---- arms: shoulder -> elbow -> mitten ----
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.6, 2.62, 0); g.add(sh);
    M(S(0.25), jacket, 0, 0, 0, sh);
    M(cap(0.22, 0.42), jacket, 0, -0.33, 0, sh);
    const el = new THREE.Group(); el.position.set(0, -0.66, 0); sh.add(el);
    M(S(0.215), jacket, 0, 0, 0, el);
    M(cap(0.2, 0.38), jacket, 0, -0.3, 0, el);
    const cuffA = M(new THREE.TorusGeometry(0.19, 0.06, 10, 28), jacketDark, 0, -0.56, 0, el); cuffA.rotation.x = Math.PI / 2;
    const hand = new THREE.Group(); hand.position.set(0, -0.78, 0); el.add(hand);
    const palm = M(S(0.21), mitt, 0, 0, 0, hand); palm.scale.set(0.85, 1.15, 0.7);
    const th = M(cap(0.075, 0.12), mitt, s * -0.16, 0.06, 0.06, hand); th.rotation.z = s * 0.7;
    arms.push({ sh, el, hand });
  }
  // ---- neck + head ----
  M(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 20), skin, 0, 2.92, 0);
  const head = new THREE.Group(); head.position.set(0, 3.5, 0); head.scale.setScalar(0.86); g.add(head);
  const skull = M(S(0.7, 64, 48), skin, 0, 0.05, 0, head); skull.scale.set(1, 1.02, 0.95);
  const jaw = M(S(0.58, 48, 32), skin, 0, -0.22, 0.08, head); jaw.scale.set(1.02, 0.8, 0.95);
  for (const s of [-1, 1]) { // cheeks, ears
    
    const blush = M(S(0.13), P(0xff8f80, { r: 0.7 }), s * 0.4, -0.18, 0.55, head); blush.scale.set(1, 0.55, 0.25); blush.material.transparent = true; blush.material.opacity = 0.55;
    const ear = M(S(0.17), skin, s * 0.69, -0.02, 0, head); ear.scale.set(0.45, 0.85, 0.65);
    const ein = M(S(0.1), P(0xe39c80, { r: 0.6 }), s * 0.74, -0.02, 0.02, head); ein.scale.set(0.3, 0.7, 0.5);
    for (let k = 0; k < 5; k++) { const fr = M(S(0.012, 8, 6), P(0xd08a62, { r: 0.8 }), s * (0.28 + (k % 3) * 0.07), -0.1 - Math.floor(k / 3) * 0.07 + (k % 2) * 0.02, 0.6 - (k % 3) * 0.02, head); }
  }
  // eyes with canvas iris texture
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c2 = cv.getContext('2d');
  c2.fillStyle = '#fff'; c2.fillRect(0, 0, 256, 256);
  const gr = c2.createRadialGradient(128, 128, 10, 128, 128, 62); gr.addColorStop(0, o.iris1 ?? '#6fc3ff'); gr.addColorStop(0.7, o.iris2 ?? '#2b6fb3'); gr.addColorStop(1, '#123a66');
  c2.fillStyle = gr; c2.beginPath(); c2.arc(128, 128, 62, 0, 7); c2.fill();
  c2.fillStyle = '#05070c'; c2.beginPath(); c2.arc(128, 128, 30, 0, 7); c2.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  const eyes = [], lids = [], brows = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(s * 0.25, 0.08, 0.5); head.add(eg);
    const eb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 40, 30), eyeMat); eb.rotation.y = -Math.PI / 2; eb.scale.set(1, 1.15, 1); eg.add(eb); // texture centre faces +z
    const hl = M(S(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.05, 0.07, 0.17, eg);
    const hl2 = M(S(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.04, -0.04, 0.17, eg);
    // upper lid (skin shell) + lashes line
    const lid = M(new THREE.SphereGeometry(0.185, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.32), skin, 0, 0, 0, eg); lid.rotation.x = -0.35; lid.scale.set(1, 1.15, 1);
    const lash = M(new THREE.TorusGeometry(0.17, 0.016, 8, 30, Math.PI), P(0x2a1508, { r: 0.6 }), 0, 0.1, 0.07, eg); lash.rotation.set(-0.6, 0, 0); lash.scale.set(1, 0.7, 1);
    eyes.push(eg); lids.push(lid);
    // eyebrow: curved tube
    const cv3 = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.13, -0.02, 0), new THREE.Vector3(0, 0.04, 0.02), new THREE.Vector3(0.13, 0.0, 0)]);
    const br = M(new THREE.TubeGeometry(cv3, 16, 0.032, 8, false), hair, s * 0.26, 0.38, 0.6, head); br.rotation.z = s * -0.15; br.rotation.y = s * 0.25;
    brows.push(br);
  }
  // nose
  const nose = M(S(0.1), skin, 0, -0.1, 0.62, head); nose.scale.set(1.15, 0.85, 0.8);
  for (const s2 of [-1, 1]) M(S(0.045), skin, s2 * 0.07, -0.13, 0.6, head);
  // mouth: open "O" with lips, teeth, tongue
  const mouth = new THREE.Group(); mouth.position.set(0, -0.36, 0.58); head.add(mouth);
  const inner = M(S(0.12), P(0x4a1218, { r: 0.8 }), 0, 0, -0.02, mouth); inner.scale.set(0.85, 1.05, 0.5);
  const lip = M(new THREE.TorusGeometry(0.1, 0.022, 12, 32), P(0xd9776c, { r: 0.4, cc: 0.4 }), 0, 0, 0.03, mouth); lip.scale.set(0.9, 1.1, 0.7);
  M(new THREE.BoxGeometry(0.11, 0.035, 0.04), P(0xffffff, { r: 0.3 }), 0, 0.085, 0.02, mouth);
  const tg2 = M(S(0.07), P(0xe06a70, { r: 0.5 }), 0, -0.06, 0.01, mouth); tg2.scale.set(1, 0.5, 0.6);
  // hair: fringe tufts under beanie + sideburns + back
  const back = M(S(0.72, 48, 32), hair, 0, 0.12, -0.08, head); back.scale.set(1.0, 0.92, 0.95);
  for (let i = 0; i < 7; i++) {
    const a = -0.75 + i * 0.25; const t = M(new THREE.ConeGeometry(0.12, 0.38, 14), hair, Math.sin(a) * 0.55, 0.42 - Math.abs(a) * 0.12, Math.cos(a) * 0.55, head);
    t.rotation.set(Math.PI - 0.5, 0, -a * 0.9 + (i % 2 ? 0.15 : -0.1));
  }
  for (const s of [-1, 1]) { const sb = M(S(0.13), hair, s * 0.6, 0.1, 0.18, head); sb.scale.set(0.5, 1.1, 0.7); }
  // optional extras: long hair (mom), beard (santa), santa hat, no beanie
  if (o.longHair) { const lh = M(S(0.74, 48, 32), hair, 0, -0.2, -0.22, head); lh.scale.set(1.08, 1.25, 0.8); for (const s of [-1, 1]) { const sd = M(cap(0.2, 0.7), hair, s * 0.62, -0.45, -0.05, head); sd.rotation.z = s * 0.12; } }
  if (o.beard) { const bd = M(S(0.62, 40, 30), P(0xfbfbf7, { r: 1, sh: 1 }), 0, -0.55, 0.22, head); bd.scale.set(1.05, 1.15, 0.75); for (const s of [-1, 1]) { const mu = M(cap(0.09, 0.28), P(0xfbfbf7, { r: 1, sh: 1 }), s * 0.17, -0.24, 0.62, head); mu.rotation.z = s * 1.2; } mouth.position.set(0, -0.42, 0.66); mouth.scale.setScalar(0.8); }
  if (o.santaHat) { const hc = M(new THREE.ConeGeometry(0.66, 1.3, 40), P(0xc81a24, { r: 0.85, sh: 1, shc: 0xff8080 }), 0.15, 0.95, -0.2, head); hc.rotation.z = -0.35; const hb = M(new THREE.TorusGeometry(0.64, 0.14, 16, 48), P(0xfbfbf7, { r: 1, sh: 1 }), 0, 0.42, -0.08, head); hb.rotation.x = Math.PI / 2 - 0.25; M(S(0.17), P(0xfbfbf7, { r: 1, sh: 1 }), 0.62, 1.42, -0.25, head); }
  if (o.hat === false) { const top = M(S(0.73, 48, 32), hair, 0, 0.2, -0.05, head); top.scale.set(1.0, 0.85, 1.0); }
  // beanie with folded brim + pom
  if (o.hat !== false && !o.santaHat) {
  const bean = M(new THREE.SphereGeometry(0.74, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), P(o.hat ?? 0xd8262f, { r: 0.95, sh: 1 }), 0, 0.22, -0.1, head); bean.rotation.x = -0.35;
  const brim = M(new THREE.TorusGeometry(0.66, 0.1, 16, 48), P(0xf5f0e0, { r: 1, sh: 1 }), 0, 0.5, -0.06, head); brim.rotation.x = Math.PI / 2 - 0.35;
  const pom = M(S(0.19, 24, 16), P(0xf5f0e0, { r: 1, sh: 1 }), 0, 0.98, -0.42, head);
  }
  g.userData = { head, eyes, lids, brows, arms, legs, mouth, tail };
  return g.userData.self = g, { g, head, eyes, lids, brows, arms, legs, mouth, tail };
}
