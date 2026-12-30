# Music + sound effects for "Top 5 New Year traditions" - everything synthesised here (own work, no samples).
# python3 audio.py  -> music.wav, sfx.wav (48 kHz stereo, exact loop length)
import json, functools, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; TL = json.load(open('timeline.json')); w = lambda l, i: TL['lines'][l]['words'][i][1]
FR = round((TL['total'] + 1.5) * 60); D = FR / 60; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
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
def step(v=1.0, f=110): t = T(.12); return v * (np.sin(TAU * np.cumsum(f * (1 + np.exp(-t * 60))) / SR) * np.exp(-t * 34) + .35 * bp(noise(.12), 400, 2600) * np.exp(-t * 52))
def hum(d, f0, f1, v=1.0): t = T(d) / d; f = f0 * (f1 / f0) ** t; ph = TAU * np.cumsum(f) / SR; return v * (np.sin(ph) + .5 * np.sin(2 * ph + .4) + .22 * np.sin(3 * ph)) * (1 + .25 * np.sin(TAU * 7 * T(d))) / 1.6
def slosh(d=.22, v=1.0): t = np.linspace(0, 1, int(d * SR)); return v * (whoosh(d, 900, 3600, .4, 1.0) * .7 + .3 * bp(noise(d), 5000, 11000) * np.sin(np.pi * t))
def squeak(d=.2, v=1.0): t = T(d) / d; f = 900 + 700 * np.sin(np.pi * t) ** .8; ph = TAU * np.cumsum(f) / SR; return v * (np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * np.sin(np.pi * t) ** .7 / 1.6
chords[8] = 'C'
# ================= New Year traditions =================
lw = lambda l: w(l, 0) - .06
def rip(d=.35, v=1.0): t = T(d); g = (rng.random(len(t)) < .05) * rng.random(len(t)); y = bp(fftconvolve(g, noise(.003))[:len(t)], 1200, 9000) * env(len(t), .01, .1) + .3 * bp(noise(d), 2500, 8000) * env(len(t), .02, .15); return v * y / (np.max(np.abs(y)) + 1e-9)
def boom(v=1.0, d=1.2): t = T(d); y = np.sin(TAU * np.cumsum(38 + 70 * np.exp(-t * 9)) / SR) * np.exp(-t * 3.5) + .6 * lp(noise(d), 900) * np.exp(-t * 5); return v * y / (np.max(np.abs(y)) + 1e-9)
def crackle(d=1.4, v=1.0, dens=.004, dec=2.2): t = T(d); g = (rng.random(len(t)) < dens) * rng.random(len(t)); y = bp(fftconvolve(g, np.exp(-T(.004) * 900) * noise(.004))[:len(t)], 1500, 9000) * np.exp(-t * dec); return v * y / (np.max(np.abs(y)) + 1e-9)
def fw(t, pan=0, v=1.0): F(t - .45, whoosh(.5, 500, 3800, .95, .9, 2.5), .12 * v, pan, .2); F(t, boom(1, 1.0), .42 * v, pan, .4); F(t + .07, crackle(1.3), .2 * v, pan, .35)
def wah(v=1.0):
    out = []
    for f0, d in ((392, .22), (370, .22), (349, .5)):
        t = T(d); fr = f0 * (1 + .015 * np.sin(TAU * 5.5 * t)) * (1 - .04 * (t / d if d > .4 else 0)); ph = TAU * np.cumsum(fr) / SR; s = sum(np.sin(k * ph) / k ** 1.3 for k in range(1, 12)); out.append(bp(s, 300, 2400) * env(len(t), .03, .08))
    y = np.concatenate(out); return v * y / (np.max(np.abs(y)) + 1e-9)
def crowd(d, v=1.0): t = T(d); y = sum(bp(noise(d), f, f * 1.6) * (0.6 + 0.4 * np.sin(TAU * t * r + f)) for f, r in ((380, .7), (650, 1.1), (1100, .9), (1900, 1.3))); return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .2, .3)
def cheer(d, v=1.0): t = T(d); y = crowd(d) + .6 * sum(bp(noise(d), f, f * 1.2) * np.exp(-((t - .1) * 2.2)) for f in (900, 1500, 2400)); return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .03, .4)
def thunder(d=1.6, v=1.0): t = T(d); y = lp(noise(d), 260) * (np.exp(-t * 2) * (1 + .6 * np.sin(TAU * 3 * t))) ; return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .02, .5)
def rain(d, v=1.0): t = T(d); y = hp(noise(d), 3000) * (rng.random(len(t)) < .3); return v * bp(y, 2500, 9000) / 3 * env(len(t), .1, .2)
def fire(d, v=1.0): t = T(d); y = .5 * lp(noise(d), 300) + crackle(d, 1, .01, .0); return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .3, .3)
def bell(f=523, v=1.0): return glass(f, 1.6, v, .6)
def boing(f0=300, f1=900, d=.25, v=1.0): t = T(d) / d; f = f0 + (f1 - f0) * np.sin(np.pi * t * .5) + 40 * np.sin(TAU * 18 * T(d)); ph = TAU * np.cumsum(f) / SR; return v * (np.sin(ph) + .3 * np.sin(2 * ph)) * np.exp(-t * 3) * env(int(d * SR), .005, .04)
def creak(d=.9, v=1.0): t = T(d) / d; f = 140 + 60 * np.sin(np.pi * t) + 25 * np.sin(TAU * 9 * T(d)); g = (np.sin(TAU * np.cumsum(f) / SR) > .7).astype(float); y = bp(g, 300, 3000); return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .05, .15)
def rattle(d, v=1.0): t = T(d); g = (rng.random(len(t)) < .02) * rng.random(len(t)); y = bp(fftconvolve(g, noise(.003))[:len(t)], 800, 6000); return v * y / (np.max(np.abs(y)) + 1e-9) * env(len(t), .02, .1)
L = lambda i: lw(i)
# hook: cemetery, fireworks over the trees (-0.35 burst already in frame 0)
for t_, p in ((0.0, -.4), (.55, .35), (1.5, 0), (2.3, -.6)): fw(max(.02, t_), p)
F(0, crackle(1.0, 1, .006, 1.0), .25, -.4, .3); F(0, crowd(L(1) + .3), .06, 0, .2)
# spain: crowd + 12 chimes + grape pops
F(L(1), crowd(L(3) - L(1)), .1, 0, .25)
tC = w(1, 7) - .05
tch = w(1, 13)
for n in range(12):
    if not (tch - .3 < tC + n * .28 < tch + .3): F(tC + n * .28, bell(392, 1), .12, .35, .35)
    F(tC + n * .28 + .12, pop(620 + 20 * n, .05), .12, -.2, .05)
for t_, p in ((tC - .7, -.3), (tch + .5, .4)): fw(t_, p, .6)
# grapes: drop, boings, thunder + rain + sad trombone on "bad luck"
td = L(2) + .25; tb = w(2, 8) - .1
F(td + .08, rip(.12), .1, 0, .1)
for k, (dt, f) in enumerate(((.42, 900), (.62, 1100), (.75, 1300))): F(td + dt, pop(f, .05), .3 - .08 * k, .2, .1)
F(tb, thunder(1.4), .5, 0, .3); F(tb + .1, rain(L(3) - tb - .05), .18, 0, .2); F(tb + .25, wah(), .2, 0, .3)
# colombia: running steps, rattle, cheers
for k in range(int((L(4) - L(3)) / .156)): F(L(3) + .05 + k * .156, step(1, 110 + 10 * (k % 2)), .25, .1 * (-1) ** k, .05)
F(L(3), rattle(L(4) - L(3)), .12, -.15, .05); F(L(3) + .2, cheer(L(4) - L(3)), .16, 0, .25)
# travel: lid pops open, "empty" ting, plane flies over
to = L(4) + .35; F(to, pop(380, .1), .4, 0, .1); F(to + .05, thud(90, .25, 1, .3), .25, 0, .1); F(to + .2, ting(1760, .7), .15, 0, .3)
F(L(4), hum(L(5) - L(4), 95, 85), .12, -.6, .3); F(L(4), lp(noise(L(5) - L(4)), 500) * env(int((L(5) - L(4)) * SR), .6, .4) * .8, .08, .4, .3)
# ecuador: rustle while stuffing, birds at sunset
for k in range(6): F(L(5) + .2 + k * .45, crunch(.25), .12, (-1) ** k * .3, .1)
for k in range(3): F(L(5) + .4 + k * .5, chirp(3100 + 250 * k, .1), .08, .5 - .4 * k, .3)
# burn: ignite whoosh, fire crackle, cheers, fireworks
tB = w(6, 1) - .05; F(tB - .3, whoosh(.9, 200, 1800, .4, .8, 1.5), .45, 0, .2); F(tB, fire(L(7) - tB + .2), .35, 0, .2); F(tB + .1, cheer(L(7) - tB), .18, 0, .25); fw(tB + .2, -.5, .7); fw(tB + .9, .5, .7)
# jump: boings on take-off, fireworks at midnight
tm = w(7, 13) - .1
for i, ph in enumerate((0, .27, .54)):
    t0 = L(7) - .42 - ph
    while t0 < L(8):
        if t0 > L(7): F(t0 + .02, boing(260 + 60 * i, 700 + 80 * i, .22), .12, (i - 1) * .5, .15)
        t0 += 1.05
for t_, p in ((L(7) + .7, .4), (tm, 0), (tm + .3, -.6), (tm + .55, .6)): fw(t_, p, .8)
# taller: jump, landing, magic grow
tj = L(8) + .3; tl = tj + .62; tg = w(8, 6) - .1
F(tj, whoosh(.6, 300, 2400, .45), .3, 0, .15); F(tl, thud(80, .3, 1, .6), .45, 0, .15)
for k, f in enumerate((1047, 1319, 1568, 2093)): F(tg + k * .07, ting(f, .7), .12, -.3 + .2 * k, .4)
# chile: distant fireworks, crickets, quiet crowd
for t_, p in ((L(9) + .2, -.5), (L(9) + 1.4, .4), (L(9) + 2.6, 0)): fw(t_, p, .55)
for k in range(10): F(L(9) + .1 + k * .38, chirp(4200, .05), .04, .6 * (-1) ** k, .4)
# fence (sepia 1995): old-film crackle, chain rattle, lift whoosh
F(L(10), crackle(L(11) - L(10), 1, .002, 0), .12, 0, .05); F(L(10) + .1, rattle(.5), .2, .3, .1); F(L(10) + .55, whoosh(1.1, 300, 1800, .5), .3, 0, .2); F(L(10) + 1.95, step(1.0, 90), .3, 0, .1)
# open: gate creak, warm chime
F(L(11) + .1, creak(1.0), .3, 0, .3); F(L(11) + .5, glass(660, 1.6, 1, .3), .14, 0, .5)
# end: whoosh into the loop + the firework that starts the hook
F(D - .55, whoosh(.6, 200, 1400, .99, .8, 2.0), .3, .1, .1)
for t_, p in ((L(12) - .5, .4), (D - .35, -.4)): fw(t_, p, .6)
# music: festive groove on the 64-beat grid (exact loop)
for q in np.arange(0, 64, .5):
    b = int(q // 4); ch = tri[chords[min(15, b)] or 'C']; t = at(q)
    k = .55 if L(10) <= t < L(11) else 1.0
    if q == int(q): M(t, bass(hz(ch[0]), .42), .24 * k, 0, .04); M(t, kick() if int(q) % 2 == 0 else clap(), (.26 if int(q) % 2 == 0 else .09) * k, 0, .05)
    else: M(t, pizz(hz(ch[2]), .4, 1, .4), .075 * k, .25, .15); M(t, pizz(hz(ch[3]), .4, 1, .4), .075 * k, -.25, .15)
tune(0, theme, g=.07); tune(8, theme, g=.07)
# ---------------- reverb (own impulse response), exact loop
def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.6, 4.2, 250, 6500, 1)); mus += conv(mwet, ir(2.4, 2.9, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:N + SR * 3]; o[:len(t)] += t * np.linspace(1, 0, len(t))[:, None]; return o
fx, mus = wrap(fx), wrap(mus)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); sf.write(n + '.wav', (b / max(1, np.max(np.abs(b)) / .98)).astype(np.float32), SR, subtype='FLOAT')
print('D', D, 'frames', FR)
