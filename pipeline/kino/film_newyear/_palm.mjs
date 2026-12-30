const MS = {
  sand: lazy(() => new Mat({ color: 0xf2dcae, rough: 0.92, sheen: 0.25, sheenColor: 0xfff2d0, bumpTex: S.T.noiseB(), bump: 0.02, buv: [1.6, 1.6] })),
  sandWet: lazy(() => new Mat({ color: 0xc8ab78, rough: 0.45, coat: 0.3, coatRough: 0.2, bumpTex: S.T.noiseB(), bump: 0.01, buv: [1.2, 1.2] })),
  sea: lazy(() => new Mat({ color: 0x1aa6c8, rough: 0.06, coat: 1, coatRough: 0.02, bumpTex: S.T.noiseB(), bump: 0.06, buv: [0.25, 0.25], emit: 0x0e8ab0, emitK: 0.16 })),
  lagoon: lazy(() => new Mat({ color: 0x45d6d0, rough: 0.05, coat: 1, coatRough: 0.02, bumpTex: S.T.noiseB(), bump: 0.03, buv: [0.4, 0.4], emit: 0x22b8b8, emitK: 0.2 })),
  trunk: lazy(() => new Mat({ color: 0x9a7650, rough: 0.9, tex: S.T.grain(), uv: [0.6, 3], bumpTex: S.T.grainB(), bump: 0.01, buv: [0.6, 3] })),
  leaf: (c = 0x3f9a3a) => new Mat({ color: c, rough: 0.6, sheen: 0.4, sheenColor: 0xc8f0a0, sss: 0.6, sssColor: [0.5, 0.9, 0.3] }),
  thatch: lazy(() => new Mat({ color: 0xb08a50, rough: 0.95, sheen: 0.4, sheenColor: 0xf0d8a0, bumpTex: S.T.grainB(), bump: 0.03, buv: [6, 1] })),
  coco: lazy(() => S.M.wood(0x6a4a2a, 0.6)),
};
export function palm(seed = 1, h = 6, lean = 0.5) { const g = new THREE.Group(), R = rngOf(seed * 13 + 7); const n = 14, pts = []; const dir = R() * TAU; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(Math.cos(dir) * lean * t * t * h * 0.35, t * h, Math.sin(dir) * lean * t * t * h * 0.35)); }
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; const r = lerp(0.2, 0.13, i / n); const m = add(g, cyl(r * 0.92, r, a.distanceTo(b) * 1.04, 16), MS.trunk()); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); add(g, new THREE.TorusGeometry(r * 0.98, 0.022, 6, 20), MS.trunk(), a.x, a.y + 0.05, a.z, PI / 2); }
  const top = pts[n]; const lm = [MS.leaf(0x3f9a3a), MS.leaf(0x4aaa3c), MS.leaf(0x358a34)]; const nf = 9 + Math.floor(R() * 3);
  for (let f = 0; f < nf; f++) { const az = f / nf * TAU + R() * 0.3, L = 2.3 + R() * 0.8, up = 0.5 - R() * 0.55; const P_ = [], I = [], NL = 18; for (let j = 0; j <= NL; j++) { const t = j / NL; const along = t * L; const droop = up * along - 0.38 * along * along / L * 1.6; const wdt = 0.46 * Math.sin(Math.min(1, t * 1.25) * PI) * (1 - 0.3 * t) + 0.02; for (const s of [-1, 0, 1]) P_.push(along, droop - Math.abs(s) * 0.14 * wdt + 0.04 * (s === 0 ? 1 : 0), s * wdt); } for (let j = 0; j < NL; j++) for (let s = 0; s < 2; s++) { const o = j * 3 + s; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); geo.setIndex(I); geo.computeVertexNormals(); const m = add(g, geo, lm[f % 3], top.x, top.y, top.z, 0, -az, 0); void m; }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; add(g, sph(0.13, 14, 10), MS.coco(), top.x + Math.cos(a) * 0.17, top.y - 0.18, top.z + Math.sin(a) * 0.17); }
  return g; }
