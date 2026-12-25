// KINO characters: soft block bodies, bendable limbs, painted animated faces, hair/scarf physics.
import { THREE, Mat, MF, bake, createCanvas, texFromCanvas, texUpdate } from './kino.mjs';
import { V, Q, PI, TAU, clamp, lerp, smooth, rngOf, noise1, softBox, smoothNormals, filterTris, flatten, clump, Tube, ik2, noiseFill, tex, tubeAlong, blink, clipGeo } from './geo.mjs';

const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const css = (h) => '#' + (typeof h === 'number' ? h.toString(16).padStart(6, '0') : h.replace('#', ''));
const mixHex = (a, b, t) => { const A = parseInt(css(a).slice(1), 16), B = parseInt(css(b).slice(1), 16); let o = 0; for (const s of [16, 8, 0]) o |= Math.round(lerp((A >> s) & 255, (B >> s) & 255, t)) << s; return css(o); };

// ================= fabrics =================
let _stitch, _denim, _weave;
export function stitchBump() { return _stitch ??= tex(64, 64, (x, w, h) => { x.fillStyle = '#303030'; x.fillRect(0, 0, w, h); for (const s of [-1, 1]) for (const oy of [-64, 0, 64]) { x.save(); x.translate(w / 2 + s * 15, h / 2 + oy); x.rotate(s * -0.42); const g = x.createLinearGradient(-15, 0, 15, 0); g.addColorStop(0, '#404040'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#404040'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 15, 37, 0, 0, TAU); x.fill(); x.restore(); } }); }
export function denimBump() { return _denim ??= tex(128, 128, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c0c0c0'; x.lineWidth = 3; for (let i = -128; i < 256; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); } noiseFill(x, w, h, 50, 5); }); }
export function weaveBump() { return _weave ??= tex(64, 64, (x, w, h) => { x.fillStyle = '#707070'; x.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? '#e0e0e0' : '#909090'; x.beginPath(); x.roundRect(i * 16 + 1, j * 16 + 1, 14, 14, 5); x.fill(); } }); }

// sweater texture: u around body (front = 0.25), v top->bottom. pattern: list of bands
export function sweaterTex(o = {}) {
  const { base = 0xc8323a, light = 0xf6ead8, dark = 0x7f1a26, style = 'nordic', w = 1024, h = 1024 } = o;
  return tex(w, h, (x) => {
    x.fillStyle = css(base); x.fillRect(0, 0, w, h); const cw = w / 64, ch = h / 48; const cell = (i, j, c) => { x.fillStyle = css(c); x.fillRect(((i % 64) + 64) % 64 * cw, j * ch, cw + 0.6, ch + 0.6); };
    if (style === 'nordic') {
      const row = (j, f) => { for (let i = 0; i < 64; i++) if (f(i)) cell(i, j, light); };
      row(6, (i) => i % 2 === 0); row(7, () => 1); for (let j = 0; j < 8; j++) row(9 + j, (i) => { const k = ((i % 16) + 16) % 16 - 8, a = Math.abs(k + 0.5); return a < 1 ? j < 7 : a < (j + 1) * 0.85 && (j % 2 === 0 || a > (j - 1) * 0.6); }); row(18, () => 1); row(19, (i) => i % 4 < 2);
      for (let j = 0; j < 7; j++) row(21 + j, (i) => { const k = ((i % 8) + 8) % 8 - 3, a = Math.abs(k), b = Math.abs(j - 3); return a === b || (a === 0 && b < 3) || (b === 0 && a < 3); }); row(29, (i) => i % 4 < 2); row(30, () => 1); row(32, (i) => i % 2 === 0);
      for (let i = 0; i < 64; i++) if (i % 4 === 0) { cell(i, 35, dark); cell(i + 2, 38, dark); }
    } else if (style === 'stripes') { for (let j = 0; j < 48; j++) if (Math.floor(j / 5) % 2) for (let i = 0; i < 64; i++) cell(i, j, light); }
    else if (style === 'plaid') { x.globalAlpha = 0.55; for (let i = 0; i < 64; i++) for (let j = 0; j < 48; j++) { if (i % 16 < 6) cell(i, j, dark); if (j % 12 < 4) cell(i, j, dark); } x.globalAlpha = 0.9; for (let i = 0; i < 64; i++) for (let j = 0; j < 48; j++) if (i % 16 === 11 || j % 12 === 8) cell(i, j, light); x.globalAlpha = 1; }
    else if (style === 'heart') { const H = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']; H.forEach((r, a) => [...r].forEach((c, b) => { if (c === '1') for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) cell(9 + b * 2 + p, 14 + a * 2 + q, light); })); }
    else if (style === 'star') { for (let j = 0; j < 48; j += 8) for (let i = 0; i < 64; i += 8) { const o2 = (j / 8) % 2 * 4; cell(i + o2, j + 3, light); cell(i + o2 - 1, j + 3, light); cell(i + o2 + 1, j + 3, light); cell(i + o2, j + 2, light); cell(i + o2, j + 4, light); } }
    // ribbed hem
    if (o.hem !== false) for (let j = 43; j < 48; j++) for (let i = 0; i < 64; i++) cell(i, j, i % 2 ? (o.hemCol ?? light) : mixHex(o.hemCol ?? light, 0x000000, 0.18));
  });
}
function sleeveTex(o) { const { base, light, dark, style = 'nordic' } = o; return tex(256, 512, (x, w, h) => { x.fillStyle = css(base); x.fillRect(0, 0, w, h); const cw = w / 16, ch = h / 32; const cell = (i, j, c) => { x.fillStyle = css(c); x.fillRect(i * cw, j * ch, cw + 0.6, ch + 0.6); };
  if (style === 'stripes') { for (let j = 0; j < 32; j++) if (Math.floor(j / 4) % 2) for (let i = 0; i < 16; i++) cell(i, j, light); } else if (style === 'nordic') { for (let i = 0; i < 16; i++) { if (i % 2 === 0) cell(i, 17, light); cell(i, 18, light); if (i % 4 < 2) cell(i, 20, light); if (i % 4 >= 2) cell(i, 21, light); cell(i, 23, light); } }
  else if (style === 'plaid') { x.globalAlpha = 0.55; for (let i = 0; i < 16; i++) for (let j = 0; j < 32; j++) { if (i % 8 < 3) cell(i, j, dark); if (j % 8 < 3) cell(i, j, dark); } x.globalAlpha = 1; }
  for (let j = 28; j < 32; j++) for (let i = 0; i < 16; i++) cell(i, j, i % 2 ? (o.hemCol ?? light) : mixHex(o.hemCol ?? light, 0, 0.18)); }); }
function pantsTex(c) { return tex(256, 512, (x, w, h) => { x.fillStyle = css(c); x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,255,255,.13)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(240,180,90,.8)'; x.setLineDash([9, 6]); x.lineWidth = 2.5; for (const u of [0.02, 0.06]) { x.beginPath(); x.moveTo(u * w, 0); x.lineTo(u * w, h * 0.9); x.stroke(); } x.setLineDash([]); x.fillStyle = mixHex(c, 0xffffff, 0.35); x.fillRect(0, h * 0.9, w, h * 0.1); x.strokeStyle = 'rgba(240,180,90,.8)'; x.beginPath(); x.moveTo(0, h * 0.925); x.lineTo(w, h * 0.925); x.stroke(); noiseFill(x, w, h, 14, 7); }); }

// ================= face =================
export const FACE = { open: 1, openL: null, openR: null, lx: 0, ly: 0, pupil: 1, squint: 0, lidA: 0, browY: 0, browA: 0, browYL: 0, browYR: 0, mOpen: 0, mWide: 0.5, smile: 0.35, mRound: 0, mx: 0, my: 0, teeth: 1, tongue: 1, blush: 0.55, sweat: 0, tear: 0, dark: 0 };
export function drawFace(x, S, W, H, f, st) { // canvas S x S covers W x H metres; y up
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S, S); x.setTransform(S / W, 0, 0, -S / H, S / 2, S / 2); x.lineCap = 'round'; x.lineJoin = 'round';
  const k = W / 0.4; const skin = st.skin, line = st.line ?? mixHex(st.skin, 0x3a120a, 0.78), brow = st.brow ?? st.hair;
  // blush + freckles
  if (f.blush > 0) for (const s of [-1, 1]) { x.save(); x.translate(s * 0.128 * k, -0.052 * k); x.scale(1, 0.68); const g = x.createRadialGradient(0, 0, 0, 0, 0, 0.05 * k); const c = st.blush ?? '255,96,80'; g.addColorStop(0, `rgba(${c},${0.55 * f.blush})`); g.addColorStop(0.55, `rgba(${c},${0.3 * f.blush})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 0.05 * k, 0, TAU); x.fill(); x.restore(); }
  if (st.freckles) { const R = rngOf(77); x.fillStyle = mixHex(skin, 0x9a4a1c, 0.62); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(s * (0.075 + 0.075 * R()) * k, (-0.052 + (R() - 0.5) * 0.034) * k, (0.0024 + 0.0016 * R()) * k, 0, TAU); x.fill(); } }
  if (st.wrinkles) { x.strokeStyle = mixHex(skin, 0x8a3a20, 0.42); x.lineWidth = 0.0026 * k; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 0.062 * k, -0.047 * k); x.quadraticCurveTo(s * 0.086 * k, -0.072 * k, s * 0.082 * k, -0.105 * k); x.stroke(); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(s * 0.148 * k, (0.012 - i * 0.012) * k); x.lineTo(s * (0.166) * k, (0.02 - i * 0.017) * k); x.stroke(); } } for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(-0.06 * k, (0.125 + i * 0.014) * k); x.quadraticCurveTo(0, (0.132 + i * 0.014) * k, 0.06 * k, (0.125 + i * 0.014) * k); x.stroke(); } }
  // eyes
  const ex = (st.eyeX ?? 0.083) * k, ey = (st.eyeY ?? 0.006) * k, rx = (st.eyeRx ?? 0.044) * k, ry = (st.eyeRy ?? 0.057) * k;
  for (const s of [-1, 1]) {
    const op = clamp(s > 0 ? (f.openL ?? f.open) : (f.openR ?? f.open), 0, 1.35); const big = op > 1 ? 1 + (op - 1) * 0.35 : 1, RX = rx * (0.5 + big * 0.5), RY = ry * big; const cx = s * ex, cy = ey; const lidY = cy + RY * (Math.min(op, 1) * 2 - 1) * 1.02; const tilt = f.lidA * s * -0.35 * RX;
    const low = cy - RY + f.squint * RY * 0.75;
    x.save(); x.beginPath(); x.ellipse(cx, cy, RX, RY, 0, 0, TAU); x.clip();
    if (op > 0.06) {
      x.fillStyle = '#ffffff'; x.fillRect(cx - RX, cy - RY, 2 * RX, 2 * RY); const sh = x.createLinearGradient(0, lidY, 0, lidY - RY * 0.8); sh.addColorStop(0, 'rgba(70,80,130,.5)'); sh.addColorStop(1, 'rgba(70,80,130,0)'); x.fillStyle = sh; x.fillRect(cx - RX, cy - RY, 2 * RX, 2 * RY);
      const ir = rx * 0.74 * (st.iris ?? 1), ix = cx + clamp(f.lx, -1.2, 1.2) * rx * 0.42 - s * rx * 0.08, iy = cy + clamp(f.ly, -1.2, 1.2) * ry * 0.4;
      let g = x.createRadialGradient(ix, iy - ir * 0.35, ir * 0.1, ix, iy, ir); const ic = st.eye ?? [0xf0b45a, 0xa0561c, 0x3a1a08]; g.addColorStop(0, css(ic[0])); g.addColorStop(0.62, css(ic[1])); g.addColorStop(1, css(ic[2])); x.fillStyle = g; x.beginPath(); x.arc(ix, iy, ir, 0, TAU); x.fill();
      x.strokeStyle = mixHex(ic[0], 0xffffff, 0.2); x.globalAlpha = 0.35; x.lineWidth = ir * 0.05; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; x.beginPath(); x.moveTo(ix + Math.cos(a) * ir * 0.5, iy + Math.sin(a) * ir * 0.5); x.lineTo(ix + Math.cos(a) * ir * 0.82, iy + Math.sin(a) * ir * 0.82); x.stroke(); } x.globalAlpha = 1;
      x.fillStyle = '#0a0506'; x.beginPath(); x.arc(ix, iy, ir * 0.5 * f.pupil, 0, TAU); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ix - ir * 0.34, iy + ir * 0.4, ir * 0.3, ir * 0.34, 0.3, 0, TAU); x.fill(); x.globalAlpha = 0.85; x.beginPath(); x.arc(ix + ir * 0.36, iy - ir * 0.38, ir * 0.13, 0, TAU); x.fill(); x.globalAlpha = 1;
      if (f.squint > 0) { x.fillStyle = mixHex(skin, 0xc06040, 0.12); x.beginPath(); x.moveTo(cx - RX * 1.1, cy - RY * 1.2); x.lineTo(cx - RX * 1.1, low - RY * 0.1); x.quadraticCurveTo(cx, low + RY * 0.35, cx + RX * 1.1, low - RY * 0.1); x.lineTo(cx + RX * 1.1, cy - RY * 1.2); x.fill(); }
    }
    // lid
    if (op < 1.0) { x.fillStyle = st.lid ? css(st.lid) : mixHex(skin, 0xb05030, 0.2); x.beginPath(); x.moveTo(cx - RX * 1.2, cy + RY * 1.3); x.lineTo(cx - RX * 1.2, lidY + tilt - RY * 0.12); x.quadraticCurveTo(cx, lidY + RY * (op > 0.3 ? 0.2 : -0.12), cx + RX * 1.2, lidY - tilt - RY * 0.12); x.lineTo(cx + RX * 1.2, cy + RY * 1.3); x.fill(); }
    x.restore();
    // lash line
    x.strokeStyle = css(line); x.lineWidth = 0.0088 * k * (st.lash ?? 1); x.beginPath();
    if (op >= 0.97) { x.ellipse(cx, cy, RX, RY, 0, PI * 0.12, PI * 0.88); } else { const q = clamp((0.36 - op) / 0.3), y0 = Math.max(lidY, cy - RY * 0.96), hw = lerp(RX * Math.sqrt(Math.max(0.12, 1 - ((y0 - cy) / RY) ** 2)), RX * 1.02, q), yy = lerp(y0, cy - RY * (f.wink ? 0.5 : 0.36), q), dp = lerp(op > 0.3 ? 0.2 : -0.16, f.wink ? 0.95 : -0.72, q); x.moveTo(cx - hw, yy + tilt * 0.9 * (1 - q) - RY * 0.05 * (1 - q)); x.quadraticCurveTo(cx, yy + RY * dp, cx + hw, yy - tilt * 0.9 * (1 - q) - RY * 0.05 * (1 - q)); } x.stroke();
    if (st.lashes) { x.lineWidth = 0.0055 * k; for (let i = 0; i < 3; i++) { const a = s > 0 ? PI * (0.1 + i * 0.09) : PI * (0.9 - i * 0.09); const yy = Math.min(1, op) , px = cx + Math.cos(a) * RX, py = lerp(cy - RY * 0.42 - RY * 0.1 * i, cy + Math.sin(a) * RY, yy); x.beginPath(); x.moveTo(px, py); x.lineTo(px + s * 0.014 * k * Math.cos(i * 0.4), py + (0.004 + 0.006 * i) * k * (yy * 1.4 - 0.4)); x.stroke(); } }
    if (op > 0.2) { x.lineWidth = 0.0032 * k; x.globalAlpha = 0.6; x.beginPath(); x.ellipse(cx, cy + (low - (cy - RY)) * 0.8, RX * 0.94, RY, 0, PI * 1.2, PI * 1.8); x.stroke(); x.globalAlpha = 1; }
    // brow
    const by = cy + ry + (0.02 + f.browY * 0.022 + (s > 0 ? f.browYL : f.browYR) * 0.022) * k + (big - 1) * ry * 0.6, a = f.browA * 0.017 * k; x.strokeStyle = css(brow); x.lineWidth = (st.browW ?? 0.0155) * k; x.beginPath(); x.moveTo(cx - s * 0.036 * k, by + a); x.quadraticCurveTo(cx, by + (0.012 + Math.max(0, f.browY) * 0.006) * k + a * 0.2, cx + s * 0.042 * k, by - 0.004 * k - a); x.stroke();
    if (f.tear > 0) { x.fillStyle = 'rgba(140,205,255,.9)'; x.beginPath(); x.ellipse(cx + s * 0.01 * k, cy - ry - (0.012 + 0.03 * f.tear) * k, 0.007 * k, 0.012 * k, 0, 0, TAU); x.fill(); }
  }
  // mouth
  const mx = f.mx * 0.03 * k, my = (st.mouthY ?? -0.098) * k + f.my * 0.01 * k; const w = lerp(0.022, 0.062, f.mWide) * k * (1 - 0.45 * f.mRound), sm = f.smile * 0.024 * k; x.strokeStyle = css(line);
  if (f.mOpen < 0.05) { x.lineWidth = 0.0068 * k; x.beginPath(); x.moveTo(mx - w, my + sm); x.quadraticCurveTo(mx, my - sm * 1.05, mx + w, my + sm); x.stroke(); x.lineWidth = 0.0045 * k; for (const s of [-1, 1]) if (f.smile > 0.25) { x.beginPath(); x.arc(mx + s * (w + 0.003 * k), my + sm, 0.009 * k, s > 0 ? -1.1 : PI - 1.1 + 0.0, s > 0 ? 1.1 : PI + 1.1); x.globalAlpha = 0.28; x.stroke(); x.globalAlpha = 1; } }
  else {
    const h = (0.012 + 0.06 * f.mOpen) * k; const up = lerp(0.35, 0.5, f.mRound), P = () => { x.beginPath(); x.moveTo(mx - w, my + sm * 0.9); x.bezierCurveTo(mx - w * 0.75, my + h * up * (1 - 0.8 * Math.max(0, f.smile)) + sm * 0.2, mx + w * 0.75, my + h * up * (1 - 0.8 * Math.max(0, f.smile)) + sm * 0.2, mx + w, my + sm * 0.9); x.bezierCurveTo(mx + w * 0.95, my - h * 1.02, mx - w * 0.95, my - h * 1.02, mx - w, my + sm * 0.9); x.closePath(); };
    P(); x.fillStyle = '#4c0d18'; x.fill(); x.save(); P(); x.clip(); if (f.tongue) { x.fillStyle = '#e5626a'; x.beginPath(); x.ellipse(mx, my - h * 0.86, w * 0.68, h * 0.42, 0, 0, TAU); x.fill(); x.fillStyle = '#f08088'; x.beginPath(); x.ellipse(mx, my - h * 0.72, w * 0.36, h * 0.16, 0, 0, TAU); x.fill(); }
    if (f.teeth) { x.fillStyle = '#fffdf6'; x.beginPath(); const ty = my + h * 0.55 + sm * 0.6; x.roundRect(mx - w * 0.82, ty - Math.min(h * 0.62, 0.021 * k) - h * 0.3, w * 1.64, Math.min(h * 0.62, 0.021 * k) + h * 0.3, 0.006 * k); x.fill(); } x.restore(); P(); x.lineWidth = 0.0062 * k; x.stroke();
  }
  if (f.sweat > 0) { x.fillStyle = 'rgba(150,215,255,.95)'; for (let i = 0; i < 2; i++) { x.beginPath(); const px = (0.15 - i * 0.012) * k, py = (0.12 - i * 0.05 - f.sweat * 0.03) * k; x.moveTo(px, py + 0.018 * k); x.quadraticCurveTo(px + 0.012 * k, py - 0.004 * k, px, py - 0.006 * k); x.quadraticCurveTo(px - 0.012 * k, py - 0.004 * k, px, py + 0.018 * k); x.fill(); } }
}

// ================= pose =================
export const pose = (o = {}) => ({
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, hip: 0, hx: 0, hz: 0, bend: 0, side: 0, twist: 0, sq: 1, hipYaw: 0, hipRoll: 0,
  headY: 0, headP: 0, headR: 0, shrug: 0,
  aL: { out: 0.24, fwd: 0.06, bend: 0.28, tw: 0 }, aR: { out: 0.24, fwd: 0.06, bend: 0.28, tw: 0 }, hL: { curl: 0.35, rx: 0, ry: 0, rz: 0, sp: 0 }, hR: { curl: 0.35, rx: 0, ry: 0, rz: 0, sp: 0 },
  fL: { x: 0.085, y: 0, z: 0, p: 0, yaw: 0.12 }, fR: { x: -0.085, y: 0, z: 0, p: 0, yaw: -0.12 }, air: 0, lL: { fwd: 0, out: 0.08, bend: 0.1 }, lR: { fwd: 0, out: 0.08, bend: 0.1 }, face: { ...FACE }, ...o,
});
export const blendObj = (a, b, k) => { if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k); if (a && b && typeof a === 'object' && !a.isVector3) { const o = {}; for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) o[q] = q in a && q in b ? blendObj(a[q], b[q], k) : (q in b ? b[q] : a[q]); return o; } if (a?.isVector3 && b?.isVector3) return a.clone().lerp(b, k); return k < 0.5 ? a : b; };
// walk cycle: phase in cycles, amp = stride amount
export function walk(p, ph, o = {}) {
  const st = o.stride ?? 0.24, lift = o.lift ?? 0.09, a = ph * TAU, run = o.run ?? 0;
  const foot = (q) => { q = ((q % 1) + 1) % 1; const duty = lerp(0.6, 0.4, run); if (q < duty) { const k = q / duty; return { z: lerp(st, -st, k), y: 0, p: k > 0.75 ? (k - 0.75) * 2.4 : k < 0.12 ? -(0.12 - k) * 3 : 0 }; } const k = (q - duty) / (1 - duty), e = 0.5 - 0.5 * Math.cos(PI * k); return { z: lerp(-st, st, e), y: Math.sin(PI * k) * lift * (1 + run), p: lerp(0.6 + run * 0.6, -0.35, e) }; };
  const L = foot(ph), R = foot(ph + 0.5); Object.assign(p.fL, L); Object.assign(p.fR, R); p.hip += (run ? 0.03 * Math.abs(Math.sin(a)) - 0.045 : -0.012 + 0.012 * Math.cos(2 * a)); p.hx += 0.012 * Math.sin(a); p.hipYaw += 0.16 * Math.sin(a); p.twist += -0.26 * Math.sin(a) * (1 + run * 0.5); p.side += 0.03 * Math.sin(a); p.bend += 0.06 + run * 0.22; p.headY += 0.1 * Math.sin(a); p.headP += -0.04 - run * 0.12 + 0.02 * Math.cos(2 * a);
  const sw = (o.arm ?? 0.6) * (1 + run * 0.5); p.aL.fwd = -Math.cos(a) * sw + run * 0.1; p.aR.fwd = Math.cos(a) * sw + run * 0.1; p.aL.bend = lerp(0.3 + 0.2 * Math.max(0, -Math.cos(a)), 1.7, run); p.aR.bend = lerp(0.3 + 0.2 * Math.max(0, Math.cos(a)), 1.7, run); return p;
}

const HW = 0.4, HH = 0.355, HD = 0.36;
// ---- strands of combed hair that hug the head (cap = rounded box)
const CB = [HW * 1.055 / 2 - 0.13, HH * 1.05 / 2 - 0.13, HD * 1.07 / 2 - 0.13];
const capSurf = (d, off) => { let t = 0.12; for (let i = 0; i < 26; i++) { const x = Math.abs(d.x * t) - CB[0], y = Math.abs(d.y * t) - CB[1], z = Math.abs(d.z * t) - CB[2]; t -= Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - 0.13 - off; } return t; };
const capNrm = (p) => { const q = V(Math.max(Math.abs(p.x) - CB[0], 0) * Math.sign(p.x), Math.max(Math.abs(p.y) - CB[1], 0) * Math.sign(p.y), Math.max(Math.abs(p.z) - CB[2], 0) * Math.sign(p.z)); return q.lengthSq() < 1e-9 ? V(0, 1, 0) : q.normalize(); };
export function strandGeo(a, b, o = {}) {
  const { w0 = 0.028, wm = 0.034, w1 = 0.012, th = 0.013, off = 0.003, segs = 10, sides = 6, lift = 0.0, seed = 1, dip = 0 } = o; const R = rngOf(seed + 3), C = V(0, 0.008, 0), A = V(...a).sub(C), B = V(...b).sub(C); const P = [], pts = []; for (let j = 0; j <= segs; j++) { const u = j / segs, d = A.clone().lerp(B, u).normalize(); pts.push(d.multiplyScalar(capSurf(d, off + lift * Math.sin(u * PI) - dip * (1 - smooth(0, 0.16, u))))); }
  for (let j = 0; j <= segs; j++) { const u = j / segs, T = pts[Math.min(segs, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize(), n = capNrm(pts[j]); n.addScaledVector(T, -n.dot(T)).normalize(); const X2 = T.clone().cross(n).normalize(); const w = (u < 0.4 ? lerp(w0, wm, smooth(0, 0.4, u)) : lerp(wm, w1, smooth(0.4, 1, u))) * (0.94 + 0.12 * R()), h = th * (j === 0 ? 0.55 : 1); for (let i = 0; i < sides; i++) { const an = i / sides * TAU + 0.5; P.push(pts[j].clone().add(C).addScaledVector(X2, Math.cos(an) * w).addScaledVector(n, Math.sin(an) * h * (0.9 + 0.2 * R()))); } }
  const I = []; for (let j = 0; j < segs; j++) for (let i = 0; i < sides; i++) { const q = j * sides + i, r = j * sides + (i + 1) % sides; I.push(q, r, q + sides, r, r + sides, q + sides); } for (let i = 1; i + 1 < sides; i++) { I.push(0, i + 1, i); const e = segs * sides; I.push(e, e + i, e + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3)); g.setIndex(I); return flatten(g);
}
export class Char {
  constructor(o = {}) {
    this.o = o = { skin: 0xffd9bf, hair: 0x8a4320, hairStyle: 'messy', freckles: true, sweater: {}, pants: 0x2d4a7a, shoes: 0xf2f2f2, shoeAcc: 0xd8323a, scarf: null, faceRes: 1024, tall: 1, legK: 1, armK: 1, headK: 1, seed: 1, ...o };
    this.group = new THREE.Group(); this.simT = null; this.gravity = 1; this.windX = 0; const R = rngOf(o.seed * 31 + 5); const g = this.group;
    // --- dimensions
    this.L = { thigh: 0.195 * o.legK, shin: 0.18 * o.legK, ankle: 0.075, uarm: 0.165 * o.armK, farm: 0.16 * o.armK, spine: 0.33 * o.tall }; this.hipH = this.L.thigh + this.L.shin + this.L.ankle - 0.012;
    // --- materials
    const S = this.M = {}; S.skin = new Mat({ color: o.skin, rough: 0.5, sss: 0.75, sssColor: [1, 0.42, 0.28], sheen: 0.25, sheenColor: 0xffd8c0 });
    const sw = { base: 0xd2353c, light: 0xfff0dc, dark: 0x8c1e2a, style: 'nordic', ...o.sweater }; const knit = sw.knit !== false;
    S.sweater = new Mat({ color: 0xffffff, rough: 0.92, sheen: 0.7, sheenColor: mixHex(sw.base, 0xffffff, 0.4), tex: sweaterTex(sw), bumpTex: knit ? stitchBump() : weaveBump(), bump: knit ? 0.0055 : 0.0015, buv: knit ? [44, 30] : [120, 70] });
    S.sleeve = new Mat({ color: 0xffffff, rough: 0.92, sheen: 0.7, sheenColor: mixHex(sw.base, 0xffffff, 0.4), tex: sleeveTex(sw), bumpTex: knit ? stitchBump() : weaveBump(), bump: knit ? 0.0055 : 0.0015, buv: knit ? [16, 26] : [40, 60] });
    S.collar = new Mat({ color: sw.hemCol ?? sw.light, rough: 0.95, sheen: 0.8, sheenColor: 0xffffff, bumpTex: stitchBump(), bump: 0.005, buv: [34, 3] });
    S.pants = new Mat({ color: 0xffffff, rough: 0.9, sheen: 0.35, sheenColor: 0x9fb4d8, tex: pantsTex(o.pants), bumpTex: denimBump(), bump: 0.0012, buv: [6, 12] }); S.pantsPlain = new Mat({ color: o.pants, rough: 0.9, sheen: 0.35, sheenColor: 0x9fb4d8, bumpTex: denimBump(), bump: 0.0012, buv: [22, 22] });
    S.hair = new Mat({ color: o.hair, rough: 0.5, spec: 0.3, sheen: 0.4, sheenColor: mixHex(o.hair, 0xffd090, 0.5), coat: 0.05, coatRough: 0.4 }); S.hair2 = new Mat({ color: mixHex(o.hair, 0xffb060, 0.22), rough: 0.5, spec: 0.3, sheen: 0.4, sheenColor: mixHex(o.hair, 0xffd090, 0.5), coat: 0.05, coatRough: 0.4 }); S.hair3 = new Mat({ color: mixHex(o.hair, 0x200800, 0.3), rough: 0.55, spec: 0.3, sheen: 0.3, sheenColor: mixHex(o.hair, 0xffd090, 0.4) });
    S.shoe = new Mat({ color: o.shoes, rough: 0.45, coat: 0.25 }); S.acc = new Mat({ color: o.shoeAcc, rough: 0.5, coat: 0.2 }); S.sole = new Mat({ color: 0xfbf7ee, rough: 0.7 }); S.lace = new Mat({ color: 0xffffff, rough: 0.8 });
    // --- face
    this.st = { skin: o.skin, hair: o.brow ?? mixHex(o.hair, 0x200800, 0.35), freckles: o.freckles, ...(o.face || {}) }; this.fcv = createCanvas(o.faceRes, o.faceRes); this.fx = this.fcv.getContext('2d'); this.faceTex = texFromCanvas(this.fcv, 1);
    S.face = new Mat({ color: o.skin, rough: 0.5, sss: 0.75, sssColor: [1, 0.42, 0.28], sheen: 0.25, sheenColor: 0xffd8c0, tex: this.faceTex, flags: MF.decal, gloss: 0.9, coatRough: 0.08 });
    // --- head
    const jaw = (v) => { const t = clamp((v.y + 0.02) / -0.16, 0, 1); v.x *= 1 - 0.1 * t * t + 0.03 * (1 - Math.abs(v.y / 0.18)); v.z *= 1 - 0.05 * t; const top = clamp((v.y - 0.08) / 0.1, 0, 1); v.x *= 1 - 0.05 * top; if (v.z > 0) v.z += 0.012 * (1 - (v.x / 0.2) ** 2) * (1 - (v.y / 0.18) ** 2); };
    const hg = softBox(HW, HH, HD, 0.125, 9, 8, jaw); { const p = hg.attributes.position, n = hg.attributes.normal, u = hg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / HW + 0.5, 0.5 - p.getY(i) / HH); }
    this.head = new THREE.Group(); g.add(this.head); const hs = new THREE.Group(); const front = filterTris(hg, (c) => c.z > 0.03), backg = filterTris(hg, (c) => c.z <= 0.03); hs.add(new THREE.Mesh(front, S.face), new THREE.Mesh(backg, S.skin));
    const nose = new THREE.Mesh(softBox(0.05, 0.042, 0.045, 0.02, 5, 1), S.skin); nose.position.set(0, -0.038, HD / 2 + 0.016); nose.scale.setScalar(o.nose ?? 1); hs.add(nose);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(softBox(0.036, 0.085, 0.062, 0.018, 5, 1), S.skin); e.position.set(s * (HW / 2 + 0.004), -0.012, -0.012); e.rotation.set(0, s * 0.25, s * -0.08); hs.add(e); const e2 = new THREE.Mesh(softBox(0.012, 0.05, 0.034, 0.006, 3, 1), new Mat({ color: mixHex(o.skin, 0xb04a30, 0.35), rough: 0.6, sss: 0.6 })); e2.position.set(s * (HW / 2 + 0.019), -0.012, -0.008); e2.rotation.copy(e.rotation); hs.add(e2); }
    this.headStatic = hs; this.hairs = []; this.buildHair(R, hs, hg); if (o.extraHead) o.extraHead(hs, this); this.headMesh = bake(hs, 'head'); this.head.add(this.headMesh); if (o.hat) { this.hat = o.hat(this); this.head.add(this.hat); }
    // --- torso, limbs
    this.torso = new Tube(17, 32, S.sweater, 3.0); g.add(this.torso.mesh); this.collar = new Tube(9, 24, S.collar, 2.4); g.add(this.collar.mesh); this.neck = new Tube(3, 14, S.skin, 2); g.add(this.neck.mesh); this.pelvis = new Tube(6, 28, S.pantsPlain, 3); g.add(this.pelvis.mesh);
    this.arm = {}; this.leg = {}; this.hand = {}; this.foot = {}; for (const s of ['L', 'R']) { this.arm[s] = new Tube(26, 18, S.sleeve, 2.7); this.leg[s] = new Tube(24, 18, S.pants, 2.7); g.add(this.arm[s].mesh, this.leg[s].mesh); this.hand[s] = this.buildHand(s); g.add(this.hand[s].g); const f = this.buildShoe(s); this.foot[s] = f; g.add(f); }
    if (o.scarf) { S.scarf = new Mat({ color: 0xffffff, rough: 0.95, sheen: 0.9, sheenColor: mixHex(o.scarf, 0xffffff, 0.5), bumpTex: stitchBump(), bump: 0.006, buv: [6, 40], tex: tex(64, 512, (x, w, h) => { x.fillStyle = css(o.scarf); x.fillRect(0, 0, w, h); x.fillStyle = css(o.scarf2 ?? 0xfff4e0); for (const y of [0.62, 0.7, 0.78, 0.86]) x.fillRect(0, y * h, w, h * 0.035); }) }); this.scarfRing = new Tube(29, 14, S.scarf, 2.2, [1, 0.5]); g.add(this.scarfRing.mesh); this.tails = [this.mkTail(11, 0.03, 0.42, S.scarf), this.mkTail(9, 0.03, 0.3, S.scarf)]; }
    this.build = {}; this.frames = [{}, {}]; if (o.after) o.after(this);
  }
  mkTail(n, seg, len, mat) { const t = { n, len: len / (n - 1), p: null, v: null, tube: new Tube(n + 2, 10, mat, 4, [1, 1]) }; this.group.add(t.tube.mesh); return t; }
  buildHair(R, hs, hg) {
    const st = this.o.hairStyle, S = this.M; const add = (p, dir, len, w, th, bend, opt = {}) => { const m = new THREE.Mesh(clump(len, w, th, bend, opt.taper ?? 0.16, 5, 4, Math.floor(R() * 1e6)), opt.mat ?? (R() < 0.3 ? S.hair2 : R() < 0.25 ? S.hair3 : S.hair)); const d = V(...dir).normalize(); const f = V(...(opt.fwd ?? [0, 0, 1])); const x = d.clone().cross(f).normalize(), z = x.clone().cross(d); const q = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.negate(), d, z.negate().negate())); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().cross(z), d, z)); m.quaternion.copy(q); m.position.set(...p); if (opt.fix) { hs.add(m); return; } this.head.add(m); this.hairs.push({ m, base: V(...p), q0: q.clone(), tip: V(0, len, 0).applyQuaternion(q), len, p: null, v: V(), k: opt.k ?? 260, c: opt.c ?? 13 }); };
    if (st === 'none') return;
    const line = st === 'long' || st === 'bun' || st === 'pigtails' ? 0.112 : 0.118; const cap = softBox(HW * 1.055, HH * 1.05, HD * 1.07, 0.13, 7, 6, (v) => { v.y += 0.008; const t = clamp(v.y / -0.16, 0, 1); v.x *= 1 - 0.06 * t; }); const base = st === 'long' ? -0.19 : st === 'bun' ? -0.08 : -0.1, edge = (v) => { const ax = Math.abs(v.x); const fy = line + 0.012 * smooth(0.06, 0.12, v.z) - 0.12 * ax, by = base + (st === 'long' ? 0 : 0.13) * smooth(0.12, 0.175, ax) * smooth(-0.115, -0.06, v.z); return v.y - lerp(by, fy, smooth(-0.03, 0.05, v.z)); };
    const capG = clipGeo(cap, edge); { const q = capG.attributes.position, v = V(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const t = smooth(0, 0.03, edge(v)); q.setXYZ(i, lerp(v.x / 1.075, v.x, t), v.y, lerp(v.z / 1.092, v.z, t)); } smoothNormals(capG, 1e-3); } hs.add(new THREE.Mesh(capG, new Mat({ color: mixHex(this.o.hair, 0x200800, 0.34), rough: 1, spec: 0 })));
    const pick = () => [S.hair, S.hair2, S.hair, S.hair3, S.hair][Math.floor(R() * 5)], str = (a, b, o) => hs.add(new THREE.Mesh(strandGeo(a, b, { off: 0.002 + 0.005 * R(), seed: Math.floor(R() * 1e5), ...o }), pick()));
    if (st === 'messy') {
      const top = HH / 2;
      for (let i = 0; i < 7; i++) { const a = (i - 3) / 3; add([a * 0.16 - 0.02, top - 0.028 - 0.026 * a * a, HD / 2 - 0.022 - 0.035 * a * a], [0.62 + a * 0.25, -0.62 - 0.2 * Math.abs(a) + (R() - 0.5) * 0.12, 0.5], 0.098 + R() * 0.018 + 0.016 * Math.abs(a), 0.04, 0.026, 0.75, { fwd: [0.1, -1, -0.5], k: 420, taper: 0.3 }); }
      for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const a = (i - 2.5) / 2.5, z = 0.135 - j * 0.068; const lift = j === 0 ? 0.62 : 0.5; add([a * 0.15 - 0.01, top - 0.012 - 0.04 * a * a - (j === 4 ? 0.03 : 0), z], [a * 0.85 + 0.35 + (R() - 0.5) * 0.35, lift - 0.25 * Math.abs(a) + (R() - 0.5) * 0.12, (j === 0 ? 0.55 : j === 1 ? 0.1 : j === 2 ? -0.35 : -0.8) + (R() - 0.5) * 0.3], 0.1 + R() * 0.03, 0.047, 0.036, 0.85, { fwd: [0.5, -0.8, j === 0 ? 0.3 : -0.5], taper: 0.3, k: 380 }); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add([s * (HW / 2 + 0.002), 0.105 - i * 0.012, 0.08 - i * 0.055], [s * 0.3, -0.9, 0.05 - i * 0.12], (i === 0 ? 0.075 : 0.1) + R() * 0.02, 0.034, 0.024, 0.45, { fwd: [-s, -0.2, 0], k: 460, taper: 0.3 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = (i - 2.5) / 2.5; add([a * 0.16, 0.12 - j * 0.085, -HD / 2 + 0.002 + 0.03 * a * a], [a * 0.35 + (R() - 0.5) * 0.3, -0.85, -0.45], 0.11, 0.044, 0.03, 0.6, { fwd: [0, -0.5, 1], k: 420, taper: 0.28 }); }
    } else if (st === 'long') { // centre parting, combed over the head, long loose strands below
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) add([s * (HW / 2 + 0.002), 0.045 - i * 0.012, 0.075 - i * 0.06], [s * 0.12, -1, 0.04 - i * 0.04], 0.34 + R() * 0.07, 0.042, 0.026, 0.1, { fwd: [-s * 0.4, 0, 0.6], taper: 0.2, k: 120, c: 9 });
        for (let j = 0; j < 8; j++) str([s * 0.007, HH / 2 + 0.01, 0.16 - j * 0.045], [s * (HW / 2 + 0.012), -0.02 - 0.02 * R(), 0.115 - j * 0.034], { w0: 0.027, wm: 0.031, w1: 0.026, lift: 0.006, off: 0.01 + 0.006 * R() });
        for (let i = 0; i < 3; i++) add([s * (0.012 + i * 0.055), HH / 2 - 0.026 - 0.012 * i, HD / 2 - 0.012 - 0.012 * i], [s * (0.75 + 0.15 * i), -0.62, 0.32], 0.098 + 0.014 * i, 0.034, 0.02, 0.5, { fwd: [0, -1, -0.7], k: 420, taper: 0.3 });
        add([s * (HW / 2 + 0.004), 0.07, 0.125], [s * 0.05, -1, 0.05], 0.24, 0.026, 0.018, 0.25, { fwd: [-s, 0, -0.2], k: 170, c: 10, taper: 0.18 }); }
      for (let i = 0; i < 6; i++) { const q = (i - 2.5) / 2.5; add([q * 0.155, 0.05, -HD / 2 + 0.002], [q * 0.1, -1, -0.1], 0.38 + 0.04 * R(), 0.046, 0.028, 0.08, { fwd: [0, 0, 1], taper: 0.22, k: 120, c: 9 }); }
      for (let i = 0; i < 7; i++) { const q = (i - 3) / 3; str([q * 0.05, HH / 2 + 0.01, -0.13], [q * 0.18, -0.02 - 0.02 * R(), -HD / 2 - 0.012 + 0.03 * q * q], { w0: 0.018, wm: 0.032, w1: 0.028, lift: 0.004, off: 0.01 + 0.006 * R() }); }
    } else if (st === 'pigtails') {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const f = i / 3; add([s * (0.012 + f * 0.13), HH / 2 - 0.03 - 0.03 * f, HD / 2 - 0.018 - 0.03 * f], [s * (0.55 + 0.25 * f), -0.62, 0.42], 0.085 + 0.02 * f, 0.036, 0.022, 0.55, { fwd: [0, -1, -0.7], k: 460, taper: 0.32 }); }
      for (const s of [-1, 1]) { const e = [s * (HW / 2 + 0.03), 0.082, -0.05];
        for (let j = 0; j < 8; j++) str([s * 0.007, HH / 2 + 0.01, 0.165 - j * 0.046], e, { w0: 0.026, wm: 0.031, w1: 0.013, lift: 0.004 });
        for (const x of [0.075, 0.135]) str([s * x, 0.128 - x * 0.12, HD / 2 + 0.01], e, { w0: 0.022, wm: 0.029, w1: 0.013, lift: 0.006, dip: 0.02 });
        for (let j = 0; j < 5; j++) str([s * 0.007, 0.13 - j * 0.052, -HD / 2 - 0.01], [s * (HW / 2 + 0.03), 0.07, -0.07], { w0: 0.026, wm: 0.031, w1: 0.013 });
        add([s * (HW / 2 + 0.008), 0.1, 0.112], [s * 0.05, -1, 0.04], 0.12, 0.022, 0.016, 0.35, { fwd: [-s, 0, -0.2], k: 260, c: 11, taper: 0.2 }); }
      const band = new Mat({ color: this.o.band ?? 0xff5a8a, rough: 0.4, coat: 0.5 }); for (const s of [-1, 1]) { const b = new THREE.Mesh(softBox(0.055, 0.07, 0.07, 0.025, 4, 1), band); b.position.set(s * (HW / 2 + 0.035), 0.075, -0.05); hs.add(b); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add([s * (HW / 2 + 0.06), 0.075 + Math.sin(a) * 0.018, -0.05 + Math.cos(a) * 0.018], [s * 0.85, -0.55 + Math.sin(a) * 0.3, Math.cos(a) * 0.35 - 0.1], 0.22 + R() * 0.04, 0.046, 0.038, 0.7, { fwd: [0, -1, 0], k: 90, c: 7, taper: 0.28 }); } }
    } else if (st === 'bun') {
      { const e = [0, HH / 2 + 0.03, -0.075]; for (let i = 0; i < 9; i++) { const q = (i - 4) / 4, x = q * 0.172; str([x, 0.126 - 0.035 * q * q, HD / 2 + 0.01 - 0.03 * q ** 4], [e[0] + x * 0.22, e[1], e[2] + 0.03], { w0: 0.021, wm: 0.029, w1: 0.02, lift: 0.016, dip: 0.024 }); }
        for (const s of [-1, 1]) { for (const [y, z] of [[0.1, 0.105], [0.085, 0.06], [0.07, 0.015], [0.03, -0.04], [-0.02, -0.09], [-0.05, -0.135]]) str([s * (HW / 2 + 0.01), y, z], [s * 0.03, e[1], e[2]], { w0: 0.022, wm: 0.029, w1: 0.018, lift: 0.006, dip: 0.022 }); add([s * (HW / 2 + 0.006), 0.1, 0.1], [s * 0.12, -1, 0.05], 0.085, 0.017, 0.012, 1.1, { fwd: [-s * 0.3, 0, 1], k: 300, c: 12, taper: 0.25 }); }
        for (let i = 0; i < 5; i++) str([(i - 2) * 0.068, -0.055, -HD / 2 - 0.01], [(i - 2) * 0.012, e[1], e[2] - 0.03], { w0: 0.024, wm: 0.031, w1: 0.018, dip: 0.022 }); }
      const bg = new THREE.Group(); bg.add(new THREE.Mesh(flatten(new THREE.IcosahedronGeometry(0.082, 1)), S.hair)); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(clump(0.13, 0.03, 0.02, 2.2, 0.5, 5, 5, i + 3), i % 2 ? S.hair2 : S.hair3); m.rotation.set(0, i / 6 * TAU, 0.9, 'YXZ'); m.position.set(Math.sin(i / 6 * TAU) * 0.05, -0.05, Math.cos(i / 6 * TAU) * 0.05); bg.add(m); } bg.scale.set(1.05, 0.88, 1.05); bg.position.set(0, HH / 2 + 0.055, -0.075); hs.add(bg);
    } else if (st === 'short') {
      for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 3.5; add([a * 0.165, HH / 2 - 0.045 - 0.018 * a * a, HD / 2 - 0.008 - 0.03 * a * a], [0.6 * (R() - 0.5) + 0.2, 0.75, 0.5], 0.075 + R() * 0.02, 0.034, 0.024, 0.6, { fwd: [0.4, 0, -1], k: 500 }); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = (i - 2.5) / 2.5, z = 0.1 - j * 0.1; add([a * 0.155, HH / 2 + 0.002 - 0.03 * a * a, z], [a * 0.8, 0.8, -0.2 - j * 0.2], 0.075, 0.042, 0.03, 0.6, { fwd: [0.4, -0.6, -0.6], fix: 1 }); }
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const q = (i - 2.5) / 2.5; add([q * 0.165, 0.13 - j * 0.058, -HD / 2 - 0.004 + 0.022 * q * q], [(R() - 0.5) * 0.5, -0.8, -0.42], 0.078, 0.036, 0.022, 0.5, { fwd: [0, -0.5, 1], fix: 1, taper: 0.3 }); }
    } else if (st === 'bald') { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add([s * (HW / 2 + 0.005), 0.05, 0.02 - i * 0.05], [s * 0.5, -0.4, -0.3], 0.07, 0.03, 0.022, 0.6, { fwd: [0, -1, 0], fix: 1 }); }
  }
  buildHand(s) {
    const sg = s === 'L' ? 1 : -1, g = new THREE.Group(), m = this.o.glove ? new Mat({ color: this.o.glove, rough: 0.9, sheen: 0.8, bumpTex: stitchBump(), bump: 0.004, buv: [90, 90] }) : this.M.skin; const palm = new THREE.Mesh(softBox(0.036, 0.074, 0.078, 0.017, 4, 1), m); palm.position.y = 0.036; g.add(palm); const F = [];
    for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.position.set(0, 0.066, (1.5 - i) * -0.0195 * -1); const len = [0.03, 0.034, 0.032, 0.026][i]; const p1 = new THREE.Mesh(softBox(0.022, len + 0.012, 0.0205, 0.01, 4, 1), m); p1.position.y = len / 2; a.add(p1); const b = new THREE.Group(); b.position.y = len; const p2 = new THREE.Mesh(softBox(0.021, len + 0.01, 0.0195, 0.0095, 4, 1), m); p2.position.y = len / 2 - 0.002; b.add(p2); a.add(b); g.add(a); F.push([a, b]); }
    const t = new THREE.Group(); t.position.set(sg * -0.002, 0.022, 0.034); const t1 = new THREE.Mesh(softBox(0.024, 0.046, 0.025, 0.011, 4, 1), m); t1.position.y = 0.017; t.add(t1); const tb = new THREE.Group(); tb.position.y = 0.034; const t2 = new THREE.Mesh(softBox(0.022, 0.036, 0.023, 0.0105, 4, 1), m); t2.position.y = 0.012; tb.add(t2); t.add(tb); g.add(t); return { g, F, t, tb, sg };
  }
  buildShoe(s) {
    const S = this.M, g = new THREE.Group(), b = new THREE.Group(); const add = (geo, m, x, y, z, rx = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.x = rx; b.add(k); return k; };
    if (this.o.boots) { add(softBox(0.12, 0.028, 0.215, 0.013, 4, 1), new Mat({ color: 0x2a1c14, rough: 0.8 }), 0, 0.014, 0.035); add(softBox(0.112, 0.085, 0.2, 0.04, 5, 2, (v) => { if (v.z > 0.02) v.y -= (v.z - 0.02) * 0.18 * (v.y + 0.04) / 0.08; }), S.shoe, 0, 0.066, 0.034); add(softBox(0.115, 0.12, 0.115, 0.035, 4, 2), S.shoe, 0, 0.115, -0.012); add(softBox(0.128, 0.035, 0.128, 0.016, 4, 1), S.acc, 0, 0.17, -0.012); for (let i = 0; i < 3; i++) add(softBox(0.06, 0.009, 0.012, 0.004, 2, 1), S.lace, 0, 0.1 + i * 0.022, 0.05 - i * 0.002, -0.4); }
    else { add(softBox(0.118, 0.03, 0.215, 0.014, 4, 1), S.sole, 0, 0.015, 0.035); add(softBox(0.11, 0.075, 0.2, 0.036, 5, 2, (v) => { if (v.z > 0) v.y -= v.z * 0.24 * (v.y + 0.0375) / 0.075; }), S.shoe, 0, 0.062, 0.034); add(softBox(0.104, 0.05, 0.06, 0.024, 4, 1), S.sole, 0, 0.044, 0.112); add(softBox(0.114, 0.022, 0.1, 0.01, 3, 1), S.acc, 0, 0.052, 0.02); add(softBox(0.1, 0.034, 0.095, 0.016, 4, 1), S.acc, 0, 0.1, -0.012); for (let i = 0; i < 3; i++) add(softBox(0.055, 0.008, 0.011, 0.0038, 2, 1), S.lace, 0, 0.1 - i * 0.008, 0.05 + i * 0.02, 0.25); }
    const m = bake(b); g.add(m); return g;
  }
  // ---------- pose -> geometry (slot 0/1) ----------
  frame(p) { // returns key frames in group space
    const F = {}, L = this.L; const qr = Q().setFromEuler(new THREE.Euler(p.pitch, p.yaw, p.roll, 'YXZ')); const root = V(p.x, p.y, p.z); const hipY = this.hipH + p.hip; F.qr = qr; const pivot = V(0, this.hipH, 0);
    // rotate about pelvis: ground point follows
    F.toG = (v) => v.clone().sub(pivot).applyQuaternion(qr).add(pivot).add(root); F.pel = F.toG(V(p.hx, hipY, p.hz)); F.qp = qr.clone().multiply(Q().setFromEuler(new THREE.Euler(0, p.hipYaw, p.hipRoll, 'YXZ')));
    F.qc = F.qp.clone().multiply(Q().setFromEuler(new THREE.Euler(p.bend, p.twist, p.side, 'YXZ'))); const n = 8, len = L.spine * p.sq, w = 1 / Math.sqrt(p.sq); F.w = w; F.sp = [F.pel.clone()]; F.sq = [F.qp.clone()]; let c = F.pel.clone(); for (let i = 1; i <= n; i++) { const q = F.qp.clone().slerp(F.qc, (i - 0.5) / n); c = c.clone().add(V(0, len / n, 0).applyQuaternion(q)); F.sp.push(c); F.sq.push(F.qp.clone().slerp(F.qc, i / n)); }
    F.top = c; F.up = V(0, 1, 0).applyQuaternion(F.qc); F.qh = F.qc.clone().multiply(Q().setFromEuler(new THREE.Euler(p.headP, p.headY, p.headR, 'YXZ'))); F.neck = c.clone().addScaledVector(F.up, 0.012); F.headC = F.neck.clone().add(V(0, 0.03 + HH * this.o.headK / 2, 0.012).applyQuaternion(F.qh)); return F;
  }
  apply(p, slot, t, dt) {
    const F = this.frame(p), L = this.L, o = this.o; this.frames[slot] = F; F.p = p; const ringAt = (u) => { const f = clamp(u) * 8, i = Math.min(7, Math.floor(f)); const c = F.sp[i].clone().lerp(F.sp[i + 1], f - i), q = F.sq[i].clone().slerp(F.sq[i + 1], f - i); if (u < 0) c.add(V(0, u * L.spine, 0).applyQuaternion(F.qp)); return { c, X: V(1, 0, 0).applyQuaternion(q), Y: V(0, 0, 1).applyQuaternion(q) }; };
    // torso (top -> hem), v runs down
    const br = 1 + 0.012 * Math.sin((t + o.seed) * 1.9), b = o.belly ?? 1; const prof = [[1.03, 0.045, 0.042], [1.0, 0.082, 0.068], [0.965, 0.118, 0.088], [0.9, 0.142, 0.101], [0.8, 0.149, 0.107], [0.68, 0.15 * br, 0.111 * br], [0.55, 0.15 * br * lerp(1, b, 0.6), 0.112 * br * lerp(1, b, 0.8)], [0.42, 0.149 * b, 0.111 * b], [0.3, 0.151 * b, 0.112 * b], [0.18, 0.154 * b, 0.115 * b], [0.1, 0.157 * b, 0.118 * b], [0.055, 0.162 * b, 0.123 * b], [0.01, 0.163 * b, 0.124 * b], [-0.03, 0.161 * b, 0.122 * b], [-0.055, 0.152 * b, 0.113 * b], [-0.05, 0.13, 0.09], [-0.03, 0.02, 0.02]]; const sk = p.shrug * 0.03;
    this.torso.set(slot, prof.map(([u, rx, ry], i) => { const r = ringAt(u); r.rx = rx * F.w; r.ry = ry * F.w; if (i < 4) r.c.addScaledVector(F.up, sk); return r; }));
    this.collar.set(slot, [...Array(9)].map((_, i) => { const a = i / 8 * TAU; const q = F.qc; const r = 0.071, cr = 0.021; void r; const k = i / 8; const y = Math.sin(k * TAU) * cr, rr = 0.066 + Math.cos(k * TAU) * cr * 0.9; void a; const c = F.neck.clone().addScaledVector(F.up, -0.016 + y + sk); return { c, X: V(1, 0, 0).applyQuaternion(q), Y: V(0, 0, 1).applyQuaternion(q), rx: rr * 1.12, ry: rr }; }));
    this.neck.set(slot, [F.neck.clone().addScaledVector(F.up, -0.03), F.neck.clone().lerp(F.headC, 0.35), F.headC.clone().lerp(F.neck, 0.4)].map((c) => ({ c, X: V(1, 0, 0).applyQuaternion(F.qc), Y: V(0, 0, 1).applyQuaternion(F.qc), rx: 0.052, ry: 0.05 })));
    { const X1 = V(1, 0, 0).applyQuaternion(F.qp), Y1 = V(0, 0, 1).applyQuaternion(F.qp), U1 = V(0, 1, 0).applyQuaternion(F.qp); this.pelvis.set(slot, [[0.05, 0.13, 0.095], [0.0, 0.142 * lerp(1, b, 0.7), 0.105 * lerp(1, b, 0.7)], [-0.03, 0.143, 0.105], [-0.055, 0.138, 0.1], [-0.075, 0.115, 0.08], [-0.082, 0.04, 0.03]].map(([y, rx, ry]) => ({ c: F.pel.clone().addScaledVector(U1, y), X: X1, Y: Y1, rx, ry }))); }
    // head
    if (slot === 0) { this._q0 = F.qh; } this.head.position.copy(F.headC); this.head.quaternion.copy(F.qh); this.head.scale.setScalar(o.headK); F.head = new THREE.Matrix4().compose(F.headC, F.qh, V(o.headK, o.headK, o.headK));
    // arms
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, a = p['a' + s]; const A = F.top.clone().add(V(sg * 0.112, -0.05 + sk, 0).applyQuaternion(F.qc)); let E, B, w; const cz = V(0, 0, 1).applyQuaternion(F.qc);
      if (a.ik) { B = a.ik.clone(); const pole = a.pole ? a.pole.clone() : V(sg * 0.5, -0.6, -0.8).applyQuaternion(F.qc); E = ik2(A, B, L.uarm, L.farm, pole); const d = B.clone().sub(A), l = d.length(), mx = (L.uarm + L.farm) * (a.stretch ?? 1.12); if (l > mx) B = A.clone().addScaledVector(d, mx / l); }
      else { const u = V(Math.sin(a.out) * sg, -Math.cos(a.out), 0).applyAxisAngle(X, -a.fwd).applyQuaternion(F.qc); let wd = cz.clone().addScaledVector(u, -cz.dot(u)); if (wd.length() < 0.25) wd = V(0, 1, 0).applyQuaternion(F.qc).addScaledVector(u, -u.dot(F.up)); wd.normalize().applyAxisAngle(u, (a.tw || 0) * sg); E = A.clone().addScaledVector(u, L.uarm); B = E.clone().addScaledVector(u, Math.cos(a.bend) * L.farm).addScaledVector(wd, Math.sin(a.bend) * L.farm); }
      this.limb(this.arm[s], slot, A, E, B, cz, [[0, 0.02], [0.015, 0.052], [0.05, 0.0585], [0.14, 0.0575], [0.3, 0.053], [0.52, 0.049], [0.8, 0.047], [0.865, 0.047], [0.885, 0.052], [0.97, 0.052], [0.995, 0.046], [1, 0.02]], sg);
      // hand frame
      const u = E.clone().sub(A).normalize(), f = B.clone().sub(E).normalize(); let th; if (a.thumb) th = a.thumb.clone(); else { th = f.clone().multiplyScalar(f.dot(u)).sub(u); if (th.length() < 0.08) th = cz.clone(); else th.normalize().lerp(cz, 0.25); } th.addScaledVector(f, -th.dot(f)); if (th.lengthSq() < 1e-6) th.set(0, 1, 0).addScaledVector(f, -f.y); th.normalize(); const hx = f.clone().cross(th); const q = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, f, th)); const h = p['h' + s]; q.multiply(Q().setFromEuler(new THREE.Euler(h.rx || 0, h.ry || 0, (h.rz || 0) * sg, 'YXZ')));
      if (h.q) q.copy(h.q); const H = this.hand[s]; const B2 = B.clone().addScaledVector(f, -0.012); H.g.position.copy(B2); H.g.quaternion.copy(q); F['hand' + s] = new THREE.Matrix4().compose(B2, q, V(1, 1, 1)); const cu = h.curl ?? 0.3; H.F.forEach(([k, l], i) => { const c = Array.isArray(cu) ? cu[i] : cu; k.rotation.set((1.5 - i) * 0.09 * (h.sp || 0) * (1 - c), 0, sg * -c * 1.45); l.rotation.set(0, 0, sg * -c * 1.75); }); const tc = h.thumb ?? Math.min(1, Array.isArray(cu) ? cu[0] : cu); H.t.rotation.set(0.85 - tc * 0.35, 0, sg * -(0.25 + tc * 0.85)); H.tb.rotation.set(0, 0, sg * -tc * 0.8);
    }
    // legs
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1; const A = F.pel.clone().add(V(sg * 0.075, -0.035, 0).applyQuaternion(F.qp)); const fz = V(0, 0, 1).applyQuaternion(F.qp); const f = p['f' + s], l = p['l' + s]; let E, B, qf;
      const gq = qr0(F, p); const T1 = F.toG(V(f.x, L.ankle + f.y, f.z)); const q1 = gq.clone().multiply(Q().setFromEuler(new THREE.Euler(f.p || 0, f.yaw || 0, f.r || 0, 'YXZ'))); const heel = V(0, 0, 0.06).applyQuaternion(gq); void heel; // ankle rises when the toe is planted
      if ((f.p || 0) > 0) T1.add(V(0, Math.sin(f.p) * 0.11, (1 - Math.cos(f.p)) * 0.1).applyQuaternion(gq));
      const ik = () => ({ B: T1, E: ik2(A, T1, L.thigh, L.shin, V(sg * 0.12, 0, 1).applyQuaternion(F.qp)), q: q1 }); const fk = () => { const u = V(Math.sin(l.out) * sg, -Math.cos(l.out), 0).applyAxisAngle(X, -l.fwd).applyQuaternion(F.qp); const bk = fz.clone().negate(); bk.addScaledVector(u, -bk.dot(u)).normalize(); const E2 = A.clone().addScaledVector(u, L.thigh), d = u.clone().multiplyScalar(Math.cos(l.bend)).addScaledVector(bk, Math.sin(l.bend)); const B3 = E2.clone().addScaledVector(d, L.shin); const zf = fz.clone().addScaledVector(d, -fz.dot(d)); if (zf.lengthSq() < 0.02) zf.copy(u).multiplyScalar(1).addScaledVector(d, -u.dot(d)); zf.normalize(); const yf = d.clone().negate(); const q2 = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(yf.clone().cross(zf), yf, zf)).multiply(Q().setFromAxisAngle(X, 0.45 + (l.toe || 0))); return { B: B3, E: E2, q: q2 }; };
      if (p.air <= 0) { const r = ik(); E = r.E; B = r.B; qf = r.q; } else if (p.air >= 1) { const r = fk(); E = r.E; B = r.B; qf = r.q; } else { const a1 = ik(), a2 = fk(); B = a1.B.lerp(a2.B, p.air); E = ik2(A, B, L.thigh, L.shin, a1.E.lerp(a2.E, p.air).sub(A)); qf = a1.q.slerp(a2.q, p.air); }
      this.limb(this.leg[s], slot, A, E, B, fz, [[0, 0.04], [0.02, 0.07], [0.12, 0.076], [0.35, 0.069], [0.52, 0.063], [0.75, 0.06], [0.84, 0.061], [0.86, 0.067], [0.93, 0.067], [0.955, 0.064], [0.96, 0.03]], sg, true);
      const fo = this.foot[s]; fo.position.copy(B).add(V(0, -L.ankle, 0).applyQuaternion(qf)); fo.quaternion.copy(qf); F['foot' + s] = new THREE.Matrix4().compose(fo.position, qf, V(1, 1, 1));
    }
    // chest attachment frame
    F.chest = new THREE.Matrix4().compose(F.sp[6], F.qc, V(1, 1, 1)); if (this.back) { this.back.position.copy(F.sp[5]); this.back.quaternion.copy(F.qc); }
    this.dynamics(F, slot, t, dt);
    if (slot === 0 && !Char.warm) { drawFace(this.fx, this.o.faceRes, HW, HH, { ...FACE, ...p.face }, this.st); texUpdate(this.faceTex, this.fcv); } if (o.onFrame) o.onFrame(this, F, slot, t); return F;
  }
  limb(tube, slot, A, E, B, fw, prof, sg, leg) {
    const u = E.clone().sub(A), L1 = u.length(), f = B.clone().sub(E), L2 = f.length(); u.multiplyScalar(1 / L1); f.multiplyScalar(1 / L2); let h = u.clone().cross(f); const bent = h.length(); const h0 = u.clone().cross(fw); if (h0.lengthSq() < 1e-4) h0.copy(u).cross(V(0, 1, 0.01)); h0.normalize(); if (bent < 0.02) h = h0; else { h.normalize(); if (h.dot(h0) < 0) h.negate(); if (bent < 0.25) h.lerp(h0, 1 - bent / 0.25).normalize(); }
    const tot = L1 + L2, rho = Math.min(L1, L2) * 0.52; const at = (s) => { const d = s * tot; if (d < L1 - rho) return [A.clone().addScaledVector(u, d), u]; if (d > L1 + rho) return [E.clone().addScaledVector(f, d - L1), f]; const k = (d - L1 + rho) / (2 * rho), P0 = E.clone().addScaledVector(u, -rho), P2 = E.clone().addScaledVector(f, rho); return [P0.multiplyScalar((1 - k) ** 2).addScaledVector(E, 2 * k * (1 - k)).addScaledVector(P2, k * k), u.clone().multiplyScalar(1 - k).addScaledVector(f, k).normalize()]; };
    const n = tube.nr, rings = []; const ps = []; for (let i = 0; i < n; i++) ps.push(i / (n - 1)); const rad = (s) => { for (let i = 1; i < prof.length; i++) if (s <= prof[i][0]) return lerp(prof[i - 1][1], prof[i][1], (s - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0] || 1)); return prof[prof.length - 1][1]; };
    // put rings densely where the profile changes
    const S = [0, 0.02, 0.05, 0.09, 0.15, 0.22, 0.29, 0.35, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.66, 0.72, 0.78, 0.83, 0.862, 0.875, 0.888, 0.92, 0.95, 0.972, 0.99, 1]; const SS = tube.nr === 26 ? S : [0, 0.02, 0.05, 0.09, 0.15, 0.22, 0.29, 0.35, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.66, 0.72, 0.78, 0.83, 0.845, 0.86, 0.89, 0.93, 0.955, 0.96];
    for (let i = 0; i < n; i++) { const [c, T] = at(SS[i]); const r = rad(SS[i]); const Yv = T.clone().cross(h).normalize(); const X2 = h.clone(); const bulge = leg ? 1 : 1; rings.push({ c, X: X2, Y: Yv, rx: r * bulge, ry: r }); } tube.set(slot, rings);
  }
  dynamics(F, slot, t, dt) {
    const g = 9.81 * this.gravity; const H = F.head; const first = this.simT === null || t < this.simT - 1e-4 || t - this.simT > 0.25;
    if (slot === 0) {
      const T = t - (this.simT ?? t); const n = first ? 1 : Math.max(1, Math.round(T * 240)); const h = T / n; const H0 = this.H0 ?? H, C0 = this.C0; this.simT = t;
      for (const a of this.hairs) { const tp = a.base.clone().add(a.tip).applyMatrix4(H); if (first || !a.p) { a.p = tp.clone(); a.v.set(0, 0, 0); continue; } const tp0 = a.base.clone().add(a.tip).applyMatrix4(H0); const vh = tp.clone().sub(tp0).multiplyScalar(1 / Math.max(T, 1e-4)).clampLength(0, 14); for (let i = 1; i <= n; i++) { const q = tp0.clone().lerp(tp, i / n); const f = q.sub(a.p).multiplyScalar(a.k); f.y -= (g - 9.81) * 0.9; if (this.gravity < 0.5) { f.x += 2.4 * noise1(t * 1.3 + a.len * 90, 3); f.y += 1.6 + 2.0 * noise1(t * 1.1 + a.base.x * 40, 5); f.z += 2.4 * noise1(t * 1.2 + a.base.z * 40, 7); } f.x += this.windX * 3 * (1 + 0.5 * noise1(t * 6 + a.base.x * 9, 2)); f.addScaledVector(a.v, -a.c).addScaledVector(vh, a.c * 0.72); a.v.addScaledVector(f, h); a.p.addScaledVector(a.v, h); } }
      if (this.tails) {
        const an = [[0.05, -0.015, 0.082], [-0.055, -0.01, 0.078]]; this.tails.forEach((c, k) => {
          const base = F.neck.clone().add(V(...an[k]).applyQuaternion(F.qc)); const b0 = c.b0 ?? base; const out = V(k ? -0.15 : 0.15, -0.72, 0.68).normalize().applyQuaternion(F.qc);
          if (first || !c.p) { c.p = [...Array(c.n)].map((_, i) => base.clone().add(V(0, -1, 0.12).applyQuaternion(this.gravity > 0.5 ? F.qr : F.qc).multiplyScalar(i * c.len))); c.v = c.p.map(() => V()); if (first && !c.warm) { c.warm = true; } } else for (let s = 1; s <= n; s++) {
            const bs = b0.clone().lerp(base, s / n); const old = c.p.map((x) => x.clone()); for (let i = 1; i < c.n; i++) { const v = c.v[i]; v.y -= g * h; if (this.gravity < 0.5) { const bd = V(k ? -0.75 : 0.75, -0.7, 0.75).applyQuaternion(F.qc); v.addScaledVector(bd, 7 * h * (1 - this.gravity)); v.x += 1.6 * noise1(t * 1.1 + i * 0.25, 11 + k) * h; v.y += (0.9 + 1.2 * noise1(t * 0.9 + i * 0.3, 13 + k)) * h; v.z += 1.6 * noise1(t * 1.0 + i * 0.28, 17 + k) * h; } v.x += this.windX * 9 * h * (1 + 0.6 * noise1(t * 5 + i * 0.4, 4)); v.multiplyScalar(1 - 3.2 * h); c.p[i].addScaledVector(v, h); } c.p[0].copy(bs); c.p[1].lerp(bs.clone().addScaledVector(out, c.len), 0.35);
            for (let it = 0; it < 4; it++) for (let i = 1; i < c.n; i++) { const d = c.p[i].clone().sub(c.p[i - 1]); const l = d.length() || 1e-6; const e = (l - c.len) / l; if (i === 1) c.p[i].addScaledVector(d, -e); else { c.p[i].addScaledVector(d, -e * 0.5); c.p[i - 1].addScaledVector(d, e * 0.5); } }
            // keep out of the torso
            const ch = (this.ch0 ?? F.sp[5]).clone().lerp(F.sp[5], s / n), qi = (this.qc0 ?? F.qc).clone().slerp(F.qc, s / n), inv = qi.clone().invert(); for (let i = 1; i < c.n; i++) { const q = c.p[i].clone().sub(ch).applyQuaternion(inv); if (q.y > -0.22 && q.y < 0.13) { const e = Math.sqrt((q.x / 0.172) ** 2 + (q.z / 0.133) ** 2); if (e < 1 && e > 1e-3) { q.x /= e; q.z /= e; c.p[i].copy(q.applyQuaternion(qi).add(ch)); } } }
            if (this.scarfHead) { const hc = (this.hc0 ?? F.headC).clone().lerp(F.headC, s / n), hq = (this.hq0 ?? F.qh).clone().slerp(F.qh, s / n), hi = hq.clone().invert(); for (let i = 3; i < c.n; i++) { const q = c.p[i].clone().sub(hc).applyQuaternion(hi); const e = Math.sqrt((q.x / 0.24) ** 2 + (q.y / 0.22) ** 2 + (q.z / 0.232) ** 2); if (e < 1 && e > 1e-3) c.p[i].copy(q.multiplyScalar(1 / e).applyQuaternion(hq).add(hc)); } } // never through the face
            if (this.scarfZ != null) for (let i = 1; i < c.n; i++) { const q = c.p[i].clone().sub(ch).applyQuaternion(inv); if (q.z > this.scarfZ) { q.z = this.scarfZ; c.p[i].copy(q.applyQuaternion(qi).add(ch)); } } // something is held in front of the chest
            if (h > 0) for (let i = 1; i < c.n; i++) c.v[i].copy(c.p[i]).sub(old[i]).multiplyScalar(1 / h).clampLength(0, 9);
          } c.b0 = base;
        });
      }
      this.H0 = H.clone(); this.ch0 = F.sp[5].clone(); this.qc0 = F.qc.clone(); this.hc0 = F.headC.clone(); this.hq0 = F.qh.clone();
    }
    const iq = F.qh.clone().invert(); for (const a of this.hairs) { const tip = a.p.clone().addScaledVector(a.v, slot ? dt : 0); const b = a.base.clone().applyMatrix4(H); const d = tip.sub(b).applyQuaternion(iq).normalize(); const r = a.tip.clone().normalize(); const nb = V(a.base.x / 0.04, a.base.y / 0.0315, a.base.z / 0.0324).normalize(), lo = r.dot(nb) - 0.12, dn = d.dot(nb); if (dn < lo) d.addScaledVector(nb, lo - dn).normalize(); const an = r.angleTo(d), mx = a.max ?? 0.75; if (an > mx) d.copy(r.clone().lerp(d, mx / an)).normalize(); a.m.quaternion.copy(Q().setFromUnitVectors(r, d)).multiply(a.q0); }
    if (this.tails) {
      this.scarfRing.set(slot, [...Array(29)].map((_, i) => { const a = i / 28 * TAU; const q = F.qc; const c = F.neck.clone().add(V(Math.sin(a) * 0.088, 0.004 + 0.012 * Math.cos(a) + p_sk(F) * 0.03, Math.cos(a) * 0.082).applyQuaternion(q)); return { c, X: V(Math.sin(a), 0.1, Math.cos(a)).normalize().applyQuaternion(q), Y: V(0, 1, 0).applyQuaternion(q), rx: 0.03 + 0.003 * Math.sin(a * 5), ry: 0.038 + 0.004 * Math.sin(a * 3 + 1) }; }));
      for (const c of this.tails) { const P = c.p.map((x, i) => x.clone().addScaledVector(c.v[i], slot ? dt : 0)); const zc = V(0, 0, 1).applyQuaternion(F.qc); let nx = V(1, 0, 0).applyQuaternion(F.qc); const rings = P.map((q, i) => { const T = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); nx = nx.clone().addScaledVector(T, -nx.dot(T)); if (nx.lengthSq() < 1e-6) nx.copy(zc); nx.normalize(); return { c: q, X: nx, Y: T.clone().cross(nx), rx: 0.034, ry: 0.0115 }; }); rings.unshift({ ...rings[0], rx: 0.004, ry: 0.004 }); const e = rings[rings.length - 1]; rings.push({ ...e, c: e.c.clone().addScaledVector(P[P.length - 1].clone().sub(P[P.length - 2]).normalize(), 0.004), rx: 0.004, ry: 0.004 }); c.tube.set(slot, rings); }
    }
  }
  static warm = false; // true while pre-rolling physics (skips face drawing)
  // matrix of a held object in hand s (palm centre), in group space
  grip(s, slot) { return this.frames[slot]['hand' + s]; }
}
const p_sk = (F) => F.p?.shrug ?? 0;
function qr0(F) { return F.qr; }
