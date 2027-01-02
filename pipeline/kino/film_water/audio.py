# Music + sound effects for "What if you folded paper 42 times?" - everything synthesised here (own work, no samples).
# python3 audio.py  -> music.wav, sfx.wav (48 kHz stereo, exact loop length)
import json, functools, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; TL = json.load(open('timeline.json')); w = lambda l, i: TL['lines'][l]['words'][i][1]
FR = 600; D = 10.0; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
mus = np.zeros((N + SR * 4, 2)); fx = np.zeros((N + SR * 4, 2)); wet = np.zeros((N + SR * 4, 2)); mwet = np.zeros((N + SR * 4, 2))
def add(buf, t, x, g=1.0, pan=0.0, rev=0.0, rb=None):
    s = int(round(t * SR)); 
    if s < 0: x = x[-s:]; s = 0
    e = min(len(buf), s + len(x)); x = x[:e - s]; L = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for c in (0, 1):
        buf[s:e, c] += x * g * L[c] * 1.414
        if rev: rb[s:e, c] += x * g * rev * L[c] * 1.414
def F(t, x, g=1.0, pan=0.0, rev=0.12): add(fx, t, x, g, pan, rev, wet)
def M(t, x, g=1.0, pan=0.0, rev=0.2): add(mus, t, x, g, pan, rev, mwet)
def T(d): return np.arange(int(d * SR)) / SR
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, min(b, SR * .45)], 'band', fs=SR, output='sos'), x)
def lp(x, a, o=2): return sosfilt(butter(o, a, 'low', fs=SR, output='sos'), x)
def hp(x, a, o=2): return sosfilt(butter(o, a, 'high', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def env(n, a, r): # attack / release in seconds, raised cosine
    e = np.ones(n); A = min(n, int(a * SR)); R = min(n, int(r * SR)); e[:A] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(A) / max(A, 1)); e[n - R:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(R) / max(R, 1)); return e
def sweep(f0, f1, d, curve=1.0): t = T(d) / d; f = f0 * (f1 / f0) ** (t ** curve); return np.sin(TAU * np.cumsum(f) / SR)
def svf(x, fc, q=0.7): # time-varying band-pass (state variable), fc = array
    y = np.zeros_like(x); lo = ba = 0.0; f = 2 * np.sin(np.pi * np.minimum(fc, SR / 7) / SR)
    for i in range(len(x)): lo += f[i] * ba; h = x[i] - lo - q * ba; ba += f[i] * h; y[i] = ba
    return y
def whoosh(d, f0, f1, peak=0.5, q=0.8, sharp=2.2): t = np.linspace(0, 1, int(d * SR)); fc = np.interp(t, [0, peak, 1], [f0, f1, f0 * 0.7]); e = np.where(t < peak, (t / peak) ** sharp, ((1 - t) / (1 - peak)) ** 1.6); y = svf(noise(d), fc, q) * e; return y / (np.max(np.abs(y)) + 1e-9)
# ---------------- instruments
def mbox(f, d=1.8, v=1.0): # music box tine
    t = T(d); y = np.sin(TAU * f * t) * np.exp(-t * 2.6) + .42 * np.sin(TAU * f * 2.0 * t + .3) * np.exp(-t * 4.5) + .22 * np.sin(TAU * f * 5.42 * t) * np.exp(-t * 14) + .1 * np.sin(TAU * f * 8.9 * t) * np.exp(-t * 26)
    c = bp(noise(.012), 2500, 9000) * np.linspace(1, 0, int(.012 * SR)); y[:len(c)] += .12 * c; return y * v * np.minimum(1, t / .0015)
def pizz(f, d=.7, v=1.0, br=.5): # plucked string (Karplus-Strong)
    n = int(d * SR); p = SR / f; P = int(p); x = np.zeros(n); b = lp(noise(P / SR + .001)[:P], 1500 + 5000 * br, 1); x[:P] = b / (np.max(np.abs(b)) + 1e-9); fr = p - P; g = .5 ** (1 / (f * .16)); 
    y = lfilter([1], np.concatenate([[1], np.zeros(P - 1), [-g * (.5 - .5 * fr) , -g * (.5 + .5 * fr) + 0.0]]) if P > 1 else [1], x); y = y * env(n, .001, .08); return v * y / (np.max(np.abs(y)) + 1e-9)
def bass(f, d=.42, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .35 * np.sin(TAU * 2 * f * t) * np.exp(-t * 9)) * np.exp(-t * 5.5) * env(len(t), .004, .08)
def pad(fs, d, v=1.0, br=900):
    t = T(d); y = sum(((TAU * f * (1 + dd) * t + p) % TAU / np.pi - 1) for f in fs for dd, p in ((-.0035, 0), (.0035, 2.1), (.0001, 4))) / (3 * len(fs)); return v * lp(y, br, 2) * env(len(t), min(.5, d * .3), min(.7, d * .4))
def bells(d=.12, v=1.0): t = T(d); y = sum(np.sin(TAU * f * t + p) for f, p in ((5230, 0), (6170, 1), (7340, 2), (8420, 3), (9610, 4))) * np.exp(-t * 34) + .7 * hp(noise(d), 6500) * np.exp(-t * 45); return v * .2 * y
def clap(v=1.0): return v * bp(noise(.09), 900, 3200) * np.exp(-T(.09) * 46)
def kick(v=1.0): t = T(.22); return v * np.sin(TAU * np.cumsum(48 + 95 * np.exp(-t * 42)) / SR) * np.exp(-t * 15)
A4 = 440.0; NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(s): return A4 * 2 ** ((NOTE[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
pizz = functools.lru_cache(None)(pizz); mbox = functools.lru_cache(None)(mbox); bass = functools.lru_cache(None)(bass); bells = functools.lru_cache(None)(bells); clap = functools.lru_cache(None)(clap); kick = functools.lru_cache(None)(kick)
# ---------------- music on a 64-beat grid = exact loop
B = D / 64
def at(b): return b * B
chords = {0: 'C', 1: 'Am', 2: 'F', 3: 'G', 4: 'C', 5: 'Am', 6: 'F', 7: 'G', 8: None, 9: 'C', 10: 'F', 11: 'C', 12: 'Dm', 13: 'Am', 14: 'F', 15: 'G'}
tri = {'C': ['C3', 'E4', 'G4', 'C5'], 'Am': ['A2', 'E4', 'A4', 'C5'], 'F': ['F2', 'F4', 'A4', 'C5'], 'G': ['G2', 'D4', 'G4', 'B4'], 'Dm': ['D3', 'F4', 'A4', 'D5']}
# theme (bar, beat, note, length) - a wind-up music box tune
theme = [(0, 0, 'G5'), (0, 1, 'E5'), (0, 1.5, 'F5'), (0, 2, 'G5'), (0, 3, 'C6'), (1, 0, 'B5'), (1, 1, 'A5'), (1, 1.5, 'G5'), (1, 2, 'A5'), (1, 3, 'E5'), (2, 0, 'F5'), (2, 1, 'A5'), (2, 1.5, 'G5'), (2, 2, 'F5'), (2, 3, 'C5'), (3, 0, 'D5'), (3, 1, 'F5'), (3, 1.5, 'E5'), (3, 2, 'D5'), (3, 3, 'G5')]
def bar_groove(b, k=1.0, drums=True, arp=True, pan=.25):
    c = tri[chords[b]]
    for q in range(4):
        t = at(4 * b + q); r = c[0] if q % 2 == 0 else {'C3': 'G2', 'A2': 'E3', 'F2': 'C3', 'G2': 'D3', 'D3': 'A2'}[c[0]]; M(t, bass(hz(r), .4), .34 * k, 0, .03)
        for h, n in ((.5, c[2]), (.5, c[3]), (0, c[1])): M(t + h * B, pizz(hz(n), .5, 1, .35), (.085 if h else .06) * k, pan * (1 if n == c[3] else -1), .16)
        if arp: M(t + .25 * B, pizz(hz(c[1 + q % 3]) * 2, .35, 1, .6), .035 * k, -.4, .2); M(t + .75 * B, pizz(hz(c[1 + (q + 1) % 3]) * 2, .35, 1, .6), .035 * k, .4, .2)
        if drums:
            if q in (0, 2): M(t, kick(), .42 * k, 0, 0)
            if q in (1, 3): M(t, clap(), .12 * k, .05, .12)
            for h in (0, .5): M(t + h * B, bells(), (.16 if h else .1) * k, .3 if q % 2 else -.3, .1)
def tune(b0, notes, oct_=1.0, g=.17, det=0.0, stop=1e9, pan=0.0, rev=.35):
    for b, q, n in notes:
        t = at(4 * (b0 + b) + q)
        if t < stop: M(t, mbox(hz(n) * oct_ * (1 + det * np.sin(t * 5)), 1.7), g, pan + .15 * np.sin(q * 3), rev)
# bar 5: hold (suspense): pad + ticking
# ---------------- sound effects
def thud(f=70, d=.35, v=1.0, n=.5): t = T(d); return v * (np.sin(TAU * np.cumsum(f * (1 + 1.6 * np.exp(-t * 38))) / SR) * np.exp(-t * 11) + n * lp(noise(d), 700) * np.exp(-t * 30))
def crunch(d=.3, v=1.0): t = T(d); g = (rng.random(len(t)) < .012) * rng.random(len(t)); y = bp(fftconvolve(g, np.exp(-T(.006) * 700) * noise(.006))[:len(t)], 500, 5200) * np.exp(-t * 9) + .25 * bp(noise(d), 700, 4000) * np.exp(-t * 14); return v * y / np.max(np.abs(y))
def glass(f=430, d=1.6, v=1.0, h=1.0): t = T(d); y = sum(a * np.sin(TAU * f * r * t + r) * np.exp(-t * k) for r, a, k in ((1, 1, 3.4), (2.32, .7, 5), (4.25, .45, 8), (6.63, .3, 13), (9.38, .16, 20))); c = hp(noise(.02), 2000) * np.linspace(1, 0, int(.02 * SR)); y[:len(c)] += .35 * h * c; return v * y / 1.8
def pop(f=520, d=.07, v=1.0): t = T(d); return v * np.sin(TAU * np.cumsum(f * (1 + 1.4 * np.exp(-t * 60))) / SR) * np.exp(-t * 52)
def ting(f=2400, d=.9, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .5 * np.sin(TAU * f * 2.76 * t) * np.exp(-t * 6) + .25 * np.sin(TAU * f * 5.4 * t) * np.exp(-t * 12)) * np.exp(-t * 6) / 1.6
def chirp(f=3400, d=.09, v=1.0): t = T(d) / d; return v * np.sin(TAU * np.cumsum(f * (1 + .28 * np.sin(np.pi * t * 1.4))) / SR) * np.sin(np.pi * t) ** 1.2

A4 = 440.0; NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(s): return A4 * 2 ** ((NOTE[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
pizz = functools.lru_cache(None)(pizz); bass = functools.lru_cache(None)(bass); clap = functools.lru_cache(None)(clap); kick = functools.lru_cache(None)(kick); bells = functools.lru_cache(None)(bells)
SH = {s['name']: s for s in json.load(open('shots.json'))}; C = lambda n: SH[n]['T0']
OUT_H = w(1, 4); OUT_C = w(2, 4); NEVER = w(3, 6)
# music: dry desert groove (plucked guitar in E phrygian, bass, kick, shaker), exact 64-step loop; gets busier while the days fly
prog = ['E', 'E', 'F', 'E', 'E', 'G', 'F', 'E', 'E', 'E', 'F', 'E', 'Dm', 'F', 'G', 'E']
ch = {'E': ['E2', 'E3', 'G#3', 'B3'], 'F': ['F2', 'F3', 'A3', 'C4'], 'G': ['G2', 'G3', 'B3', 'D4'], 'Dm': ['D2', 'D3', 'F3', 'A3']}
lick = ['E4', 'F4', 'G#4', 'A4', 'B4', 'C5', 'B4', 'G#4']
for q in range(64):
    t = at(q); c = ch[prog[q // 4]]; busy = C('camelA') <= t < C('ratB')
    if q % 2 == 0: M(t, bass(hz(c[0]), .3), .34, 0, .03)
    if q % 4 == 0: M(t, kick(), .32, 0, .02)
    if q % 4 == 2: M(t, clap(), .09, .05, .12)
    M(t, hp(noise(.05), 6000) * np.exp(-T(.05) * 60), .05 if q % 2 else .08, .3 if q % 2 else -.3, .05)
    if busy: M(t + B / 2, hp(noise(.04), 7000) * np.exp(-T(.04) * 70), .05, -.3, .05)
    M(t, pizz(hz(c[1 + q % 3]), .45, 1, .45), .07, -.25 + .5 * (q % 2), .18)
    if q % 8 in (3, 6): M(t + B / 2, pizz(hz(lick[(q // 2) % 8]), .5, 1, .6), .06, .3, .3)
# ---------------- sound effects
def gulp(f=190, v=1.0): t = T(.16); return v * np.sin(TAU * np.cumsum(f * (1 + .9 * np.exp(-t * 30)) * (1 - .35 * t / .16)) / SR) * np.sin(np.pi * t / .16) ** 1.5
def tick(v=1.0): t = T(.03); return v * bp(noise(.03), 2500, 7000) * np.exp(-t * 180)
def buzz(d=.38, v=1.0): t = T(d); y = np.sign(np.sin(TAU * 140 * t)) * .5 + np.sign(np.sin(TAU * 147 * t)) * .5; return v * lp(y, 2500) * env(len(t), .005, .06)
def splash(d=.4, v=1.0): t = T(d); return v * bp(noise(d), 800, 6000) * np.exp(-t * 9) * np.minimum(1, t / .01)
def sizzle(d, v=1.0): return v * bp(noise(d), 3000, 9000) * (0.6 + 0.4 * np.sin(TAU * 3 * T(d))) * env(int(d * SR), .2, .2)
F(0, sizzle(C('humanA')), .06, 0, .05)
for s in ['humanA', 'humanB', 'camelA', 'camelB', 'ratA', 'ratB', 'end']: F(C(s) - .2, whoosh(.26, 300, 2000, .75), .16, 0, .08)
for a, b, n in (('humanA', 'humanB', 9), ('camelA', 'camelB', 16), ('ratA', 'ratB', 24)):
    t0, t1 = C(a), C(b)
    for k in range(n): u = (k / n) ** 0.8; F(t0 + (t1 - t0 - .05) * u, tick(), .22, (-1) ** k * .2, .02)
    F(t0, sweep(300, 900, t1 - t0, 1.3) * env(int((t1 - t0) * SR), .05, .1) * .25, .09, 0, .2)
tb = C('humanB') + .22
for k in range(5): F(tb + .16 * k, gulp(220 + 15 * k), .28, .1, .08)
F(tb, splash(.5), .12, .2, .15); F(OUT_H, buzz(), .16, 0, .1)
tc = C('camelB') + .25
for k in range(8): F(tc + .17 * k, gulp(120 + 6 * (k % 3), 1.2), .34, -.1, .12)
F(tc, splash(.6), .12, -.2, .15); F(OUT_C, buzz(), .16, 0, .1)
tr = C('ratA')
for k in range(7): F(tr + .1 + .19 * k, crunch(.06), .1, .15, .05)
tg = C('ratB') + .6; F(tg, ting(3200, .9), .14, .2, .3); F(tg + .02, ting(4800, .6), .08, -.2, .3)
F(C('end'), mbox(hz('E6'), 1.7), .1, .2, .4); F(C('end') + .12, mbox(hz('B5'), 1.7), .08, -.2, .4)

def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.6, 4.2, 250, 6500, 1)); mus += conv(mwet, ir(2.4, 2.9, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:N + SR * 3]; o[:len(t)] += t * np.linspace(1, 0, len(t))[:, None]; return o
fx, mus = wrap(fx), wrap(mus)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); sf.write(n + '.wav', (b / max(1, np.max(np.abs(b)) / .98)).astype(np.float32), SR, subtype='FLOAT')
print('D', D, 'frames', FR)
