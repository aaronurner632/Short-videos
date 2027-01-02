// node render.mjs stills <W> <spec..>   spec = shot[:f1,f2,..] (fractions 0..1)   |   node render.mjs shot <name|all> [from] [to]
import fs from 'node:fs';
import { Stage, saveImage, ffmpegWriter, times, THREE } from '../kino/kino.mjs';
import { SHOTS, A } from './story.mjs';
import { Char } from '../kino/char.mjs';
import { adapt } from '../kino/kino.mjs';
const DIR = new URL('.', import.meta.url).pathname; fs.mkdirSync(DIR + 'stills', { recursive: true }); fs.mkdirSync(DIR + 'plates', { recursive: true });
const [mode, ...arg] = process.argv.slice(2); const FPS = 60;
// shared props keep the transform of the last shot -> put everything back before a new shot is built
const made = new Map(); for (const k of Object.keys(A)) { const f = A[k]; A[k] = (...a) => { const v = f(...a); made.set(k, v); return v; }; }
function resetAssets() { const one = (o) => { if (o?.isObject3D) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.visible = true; } }; for (const v of made.values()) Array.isArray(v) ? v.forEach(one) : one(v); }
function open(st, h) { st.root.clear(); resetAssets(); st.cam.lens = 0; st.cam.roll = 0; st.cam.focus = null; for (const k of ['leo', 'mia', 'kid2', 'granny', 'lady', 'man', 'girl3', 'old', 'leoJuly', 'dad', 'leoSub']) { const c = CH[k]; if (c) { c.simT = null; c.H0 = null; c.group.position.set(0, 0, 0); c.group.scale.setScalar(1); c.group.rotation.set(0, 0, 0); if (c.tails) c.tails.forEach((x) => { x.b0 = null; }); } } const u = h.build(st); for (const k of Object.keys(CH0)) { try { CH[k] = CH0[k](); } catch { } } return u; }
const CH = {}, CH0 = {}; // characters are created lazily by the shots; reset the ones that exist
const used = new Map(); for (const k of ['leo', 'mia', 'kid2', 'granny', 'lady', 'man', 'girl3', 'old', 'leoJuly', 'dad', 'leoSub']) { const f = A[k]; let v = null; A[k] = () => { v = f(); CH[k] = v; return v; }; }
function warm(st, h, u, T, from) { Char.warm = true; for (let t = from ?? h.T0 - +(process.env.WARM || 0.8); t < T - 1e-6; t += 1 / 60) u(t, 0); Char.warm = false; global.gc?.(); }
adapt(+(process.env.T1 || 0.03), +(process.env.T2 || 0.08)); const GI = +(process.env.GI || 4);
if (mode === 'stills') {
  const W = +arg[0], H = Math.round(W * 16 / 9); const st = new Stage(W, H); const list = arg.slice(1).length ? arg.slice(1) : SHOTS.map((h) => h.name);
  for (const sp of list) { const [n, fr] = sp.split(':'); const h = SHOTS.find((x) => x.name === n); const fs_ = (fr || '0.05,0.5,0.95').split(',').map(Number); const u = open(st, h); let last; for (const f of fs_) { const T = f > 1.0001 ? f : Math.round((h.T0 + (h.T1 - h.T0) * f) * 60) / 60; warm(st, h, u, T, last); last = T; const t0 = Date.now(); const o = st.render(u, T, { spp: 8, quality: 2, giEvery: GI, frame: Math.round(T * 60) }); saveImage(`${DIR}stills/${n}_${f}.jpg`, o, W, H); console.log(n, f, 'T', T.toFixed(2), Date.now() - t0, 'ms', times().join('/')); } }
} else if (mode === 'anim') { // low-res motion check: anim <W> <fps> <names|all>
  const W = +arg[0], H = Math.round(W * 16 / 9), fps = +arg[1]; const names = arg[2] === 'all' ? SHOTS.map((h) => h.name) : arg[2].split(','); const st = new Stage(W, H); fs.mkdirSync(DIR + 'anim', { recursive: true });
  for (const n of names) { const h = SHOTS.find((x) => x.name === n); const u = open(st, h); const f0 = Math.ceil(h.T0 * fps), f1 = Math.ceil(h.T1 * fps); warm(st, h, u, f0 / fps); const ff = ffmpegWriter(`${DIR}anim/${n}.mp4`, W, H, fps, 18); const t0 = Date.now(); for (let f = f0; f < f1; f++) { const T = f / fps; if (f > f0) { Char.warm = true; for (let k = 1; k < Math.round(60 / fps); k++) u(T - 1 / fps + k / 60, 0); Char.warm = false; } await ff.write(st.render(u, T, { spp: 4, quality: 1, giEvery: 2, frame: f })); } await ff.end(); console.log(n, f1 - f0, Date.now() - t0); }
} else if (mode === 'shot') {
  const names = arg[0] === 'all' ? SHOTS.map((h) => h.name) : arg[0].split(','); const st = new Stage(1080, 1920);
  for (const n of names) { const h = SHOTS.find((x) => x.name === n); const out = `${DIR}plates/${n}.mp4`; const f0 = Math.round(h.T0 * FPS), f1 = Math.round(h.T1 * FPS); if (fs.existsSync(out) && !process.env.FORCE) { console.log('skip', n); continue; } const u = open(st, h); warm(st, h, u, f0 / FPS); const tmp = `${DIR}plates/tmp_${n}.mp4`; const ff = ffmpegWriter(tmp, 1080, 1920, FPS, 11); const t0 = Date.now(); for (let f = f0; f < f1; f++) { const o = st.render(u, f / FPS, { spp: h.spp || 8, quality: +(process.env.Q || 1), giEvery: GI, frame: f }); await ff.write(o); if ((f - f0) % 10 === 0) { global.gc?.(); fs.writeFileSync(`${DIR}plates/${n}.progress`, `${f - f0}/${f1 - f0}`); } } await ff.end(); fs.renameSync(tmp, out); console.log(n, f1 - f0, 'frames', ((Date.now() - t0) / (f1 - f0)).toFixed(0), 'ms/frame'); }
}
