// shared helpers: stage reset, tower, shot runner
import { THREE, Env, GradeP } from '../kino/kino.mjs';
import { V, clamp } from '../kino/geo.mjs';
import * as A from './assets.mjs';
const KINDS = { 40: 'home', 39: 'kitchen', 38: 'bedroom', 37: 'music', 36: 'gold', 35: 'sky', 34: 'party', 33: 'boy', 32: 'granny', 31: 'bath', 2: 'dog', 1: 'shop' }, CYC = ['violet', 'kitchen', 'sky', 'gold', 'bedroom', 'music'];
export const kindOf = (n) => KINDS[n] ?? CYC[(30 - n) % 6];
const objs = new Map(); const get = (k, f) => { if (!objs.has(k)) objs.set(k, f()); return objs.get(k); };
export function storey(root, n, o = {}) { const k = kindOf(n), y = A.FY(n); const m = get('r' + n, () => A.inst(A.room(k))); m.position.set(0, y, 0); root.add(m); if (o.front) { const f = get('f' + n, () => A.inst(A.front(k))); f.position.set(0, y, 0); root.add(f); } if (o.lamp) { const l = get('l' + n, () => A.inst(A.LAMP())); l.position.set(0, y, 0); root.add(l); } if (o.plaque && A.ROOMS[k].num) { const p = get('p' + n, () => A.inst(bakeP(n, k))); p.position.set(-0.98, y + 1.7, A.ZB + 0.04); root.add(p); } if (o.mat) { const q = get('m' + n, () => A.inst(bakeM(n))); q.position.set(0, y + 0.01, 1.36); root.add(q); } }
import { bake } from '../kino/kino.mjs';
const bakeP = (n, k) => bake(A.plaque(n, ...A.ROOMS[k].num), 'plaque'), COL = [[0x1c2f6a, 0xffffff], [0xffd23a, 0x1c1c22], [0xffffff, 0xc8322a], [0x1c1c22, 0xffd23a]], bakeM = (n) => bake(A.matNum(n, ...COL[n % 4], 1.12, 0.66), 'mat');
// look at a point: sets head yaw / pitch of a pose
export function look(p, eye, tgt, k = 1, mx = 1.15) { const d = tgt.clone().sub(eye); let y = Math.atan2(d.x, d.z) - p.yaw; while (y > Math.PI) y -= 2 * Math.PI; while (y < -Math.PI) y += 2 * Math.PI; p.headY = clamp(y * k, -mx, mx); p.headP = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)) * k, -0.95, 0.75); return p; }
export const freshChar = (c, g = 1) => { c.simT = null; c.H0 = null; c.gravity = g; c.windX = 0; c.group.position.set(0, 0, 0); c.group.rotation.set(0, 0, 0); c.group.scale.setScalar(1); if (c.tails) c.tails.forEach((x) => { x.b0 = null; x.p = null; }); return c; };
void V; void THREE; void Env; void GradeP;
