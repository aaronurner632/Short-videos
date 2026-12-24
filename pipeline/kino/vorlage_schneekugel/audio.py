# Music + sound effects for "gravity turns off every day at 3" - everything synthesised here (own work, no samples).
# python3 audio.py  -> music.wav, sfx.wav (48 kHz stereo, exact loop length)
import json, functools, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; TL = json.load(open('timeline.json')); w = lambda l, i: TL['lines'][l]['words'][i][1]
FR = round((TL['total'] + 1.3) * 60); D = FR / 60; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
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
th = w(7, 2) + .05; tb = w(8, 3) + .04; t_globe = w(9, 0) - .08; t_oops = w(11, 7) + .12; t_desk = w(12, 0) - .08; t_tiny = w(13, 0) - .08; t_guilt = w(13, 6) + .58; tg = TL['total'] + .06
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
for b in range(0, 5): bar_groove(b, 1.0 if b < 4 else .55, drums=b < 4)
tune(0, theme); tune(4, [(0, 0, 'E5'), (0, 1, 'G5'), (0, 2, 'C6')], g=.13)
# bar 5: hold (suspense): pad + ticking
M(at(20), pad([hz('A2'), hz('E3'), hz('A3'), hz('C4')], 4.6 * B, 1, 700), .30, 0, .3)
for q in range(8): M(at(20 + q / 2), pizz(hz('A3' if q % 2 else 'E4'), .25, 1, .15), .05 + .008 * q, .2 * (-1) ** q, .2)
# bars 6-7: he lets go -> rising arpeggios up to the bonk
up = ['F4', 'A4', 'C5', 'F5', 'A5', 'C6', 'F6', 'A6', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'G6', 'B6']
t0 = w(5, 7) + .02; k = 0; t = at(np.ceil(t0 / B * 2) / 2)
M(t0, pad([hz('F2'), hz('C3'), hz('F3'), hz('A3'), hz('C4')], at(28) - t0 + .1, 1, 1500), .34, 0, .3)
M(at(28), pad([hz('G2'), hz('D3'), hz('G3'), hz('B3'), hz('D4')], th - at(28), 1, 1900), .36, 0, .3)
while t < th - .03: M(t, mbox(hz(up[k % 16]), 1.2), .12, .5 * np.sin(k), .35); M(t + B / 4, pizz(hz(up[k % 16]), .3, 1, .7), .05, -.5 * np.sin(k), .3); M(t, kick(), .3 if k % 2 == 0 else 0, 0, 0); k += 1; t += B / 2
# bonk .. blink: cold glass drone, nothing else
d = t_globe - th; tt = T(d + .3); dr = sum(np.sin(TAU * f * tt * (1 + .0008 * np.sin(TAU * .6 * tt + i))) * a for i, (f, a) in enumerate(((55, .8), (82.4, .5), (110.2, .35), (164.6, .14), (659, .05), (988, .03)))); M(th + .15, dr * env(len(tt), .9, .5), .15, 0, .3)
# globe: music box alone, a tiny bit out of tune (the real sound of the globe)
b0 = np.ceil((t_globe + .55) / B); mel = ['C5', 'E5', 'G5', 'C6', 'B5', 'G5', 'A5', 'G5']
M(t_globe + .1, pad([hz('C3'), hz('G3'), hz('C4'), hz('E4'), hz('G4')], 2.4, 1, 1400), .34, 0, .4)
i = 0; bb = b0
while at(bb) < w(10, 0) - .1: M(at(bb), mbox(hz(mel[i % 8]) * (1 + .002 * np.sin(i)), 1.9), .22, .2 * np.sin(i), .5); M(at(bb), mbox(hz(mel[i % 8]) / 2, 1.9), .10, 0, .5); i += 1; bb += .5
# girl / sign / oops: groove returns, stops dead when she reads the sign
def groove_between(a, z, k=.9):
    for b in range(16):
        c = chords[b] or 'C'
        for q in np.arange(0, 4, .5):
            t = at(4 * b + q)
            if a <= t < z:
                ch = tri[c]; onb = q == int(q)
                if onb: M(t, bass(hz(ch[0] if int(q) % 2 == 0 else ch[0][:-1] + str(int(ch[0][-1]) + 1)), .4), .34 * k, 0, .03); M(t, kick() if int(q) % 2 == 0 else clap(), (.4 if int(q) % 2 == 0 else .12) * k, 0, .05)
                else: M(t, pizz(hz(ch[2]), .4, 1, .4), .085 * k, .25, .15); M(t, pizz(hz(ch[3]), .4, 1, .4), .085 * k, -.25, .15)
                M(t, bells(), (.1 if onb else .16) * k, .3 * (-1) ** int(2 * q), .1); M(t + B / 4, pizz(hz(ch[1 + int(q) % 3]) * 2, .3, 1, .6), .035 * k, .4 * (-1) ** int(q), .2)
groove_between(w(10, 0) - .05, t_oops - .02); tune(10, [(0, 0, 'A5'), (0, 1, 'F5'), (0, 1.5, 'G5'), (0, 2, 'A5'), (0, 3, 'C6'), (1, 0, 'G5'), (1, 1, 'E5'), (1, 1.5, 'F5')], g=.14, stop=t_oops - .02)
# desk: careful, curious (minor, sparse)
for q in np.arange(np.ceil(t_desk / B * 2) / 2, t_tiny / B, .5):
    n = ['D4', 'F4', 'A4', 'F4', 'D4', 'F4', 'B4', 'F4'][int(q * 2) % 8]; M(at(q), pizz(hz(n), .4, 1, .25), .10, .3 * (-1) ** int(q * 2), .22)
    if q == int(q) and int(q) % 2 == 0: M(at(q), bass(hz('D3'), .5), .26, 0, .05)
# tiny: the second globe has its own, higher music box
i = 0
for q in np.arange(np.ceil(t_tiny / B * 2) / 2, t_guilt / B, .5): M(at(q), mbox(hz(['A5', 'C6', 'E6', 'C6', 'B5', 'E6', 'A6', 'E6'][i % 8]), 1.6), .13, .3 * np.sin(i), .5); i += 1
M(t_tiny, pad([hz('A2'), hz('E3'), hz('C4')], t_guilt - t_tiny + .2, 1, 800), .22, 0, .3)
# end: theme comes back, dominant leads into the loop
for q in np.arange(np.ceil((w(14, 0)) / B * 2) / 2, 64, .5):
    b = int(q // 4); ch = tri[chords[min(15, b)]]
    if q == int(q): M(at(q), bass(hz(ch[0]), .42), .26, 0, .04)
    else: M(at(q), pizz(hz(ch[2]), .4, 1, .4), .08, .25, .15); M(at(q), pizz(hz(ch[3]), .4, 1, .4), .08, -.25, .15)
tune(14, [(0, 2, 'F5'), (0, 3, 'A5'), (1, 0, 'G5'), (1, 1, 'B5'), (1, 2, 'D6'), (1, 3, 'F6')], g=.15)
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
# air bed outside (very quiet), gravity hum while everything floats
wind = lp(noise(D + .1), 420) ; wind = wind / np.max(np.abs(wind)); we = np.interp(np.arange(len(wind)) / SR, [0, w(3, 0) - .06, w(3, 0), w(4, 0) - .1, w(4, 0), w(4, 4), w(5, 0), t0, th, th + .1, t_globe, w(11, 0) - .1, w(11, 0), t_oops, t_oops + .1, t_tiny, t_tiny + .1, t_guilt, t_guilt + .1, D], [.5, .5, .1, .1, .6, .35, .5, .5, 1.5, .25, 0, 0, .5, .5, .1, 0, .4, .4, 0, 0]); F(0, wind[:N] * we[:N], .055, 0, 0)
ti = w(4, 0) - .06 + .34
F(0, hum(ti, 62, 58), .045, 0, .05)
F(-.02, thud(46, .7, 1, .15), .55, 0, .2); F(0, whoosh(.55, 180, 1500, .25), .22, 0, .25)  # gravity drops out
for t, f, g, p in ((.42, .5, .10, -.6), (.95, .45, .09, .7), (1.5, .5, .10, -.5), (2.05, .4, .08, .5)): F(t, whoosh(f, 260, 900, .5), g, p, .2)
tf = w(1, 0) - .06; F(tf - .05, whoosh(.5, 300, 2400, .55), .26, -.2, .2); F(tf + .25, whoosh(.42, 500, 3200, .5), .22, -.7, .2); F(tf + .95, whoosh(.7, 160, 1300, .55), .30, .6, .25); F(tf + 1.25, whoosh(.45, 300, 1700, .5), .16, .8, .2)
td = w(2, 0) - .06
for i in range(4): F(td + .12 + i * .322, step(1, 95), .10, 0, .05); F(td + .12 + i * .322, crunch(.16), .07, 0, .05)
for t, f, p in ((td + .35, 1250, -.35), (td + .52, 1250, -.35), (td + .98, 1700, .1), (td + 1.12, 1700, .1)): # small "yip"
    q = T(.085) / .085; ff = f * (1 + .35 * np.sin(np.pi * q)) * .55; ph = TAU * np.cumsum(ff) / SR; y = np.sign(np.sin(ph)) * .3 + np.sin(ph); F(t, bp(y, 500, 3800) * np.sin(np.pi * q) ** .8, .085, p, .25)
tgr = w(3, 0) - .06
for i in range(11): F(tgr + .06 + i * .1208, pop(2600 + 500 * (i % 2), .018), .05, .1 * (-1) ** i, .1)
F(tgr + .66, ting(2093), .10, -.1, .35); F(tgr + .72, ting(2637), .08, .1, .35)
F(tgr - .05, squeak(.3, 1) * 0, 0)
t4 = w(4, 0) - .06; F(t4 - .02, sweep(1500, 260, .36, 1.2) * env(int(.36 * SR), .04, .06), .09, 0, .15); F(ti, thud(58, .5, 1, .8), .75, 0, .12); F(ti, crunch(.5), .34, 0, .15); F(t4 + .4, thud(48, .5, 1, .6), .6, .45, .12); F(t4 + .4, crunch(.4), .16, .45, .1); F(t4 + .42, bp(noise(.25), 1800, 5200) * np.exp(-T(.25) * 16), .10, .5, .15)
for i in range(4): F(t4 + .28 + i * .05, thud(130 + 20 * i, .18, 1, .7), .18, [-.6, .4, -.5, -.7][i], .1)
F(t4 + .44, ting(1300, .35), .06, -.7, .2); F(ti + .1, whoosh(.9, 900, 2600, .2), .07, 0, .2)
tj = w(4, 4) - .04; F(tj, ting(1568, .8), .09, 0, .3); F(tj + .06, ting(1976, .8), .07, 0, .3); F(tj + .55, crunch(.12), .10, .05, .1); F(tj + .98, squeak(.13), .055, .5, .15); F(tj + 1.13, squeak(.16), .05, .5, .15)
thd = w(5, 0) - .07; F(thd, hum(t0 - thd, 56, 74), .06, 0, .05); F(thd + .05, whoosh(.8, 240, 900, .5), .09, .3, .2)
for r in range(4):
    for s in (0, 1): F(t0 - .34 + (3 - r) * .075 + .05 + s * .02, pop(480 + 90 * (3 - r) + 60 * s, .06), .13, .25 - .5 * s, .12)
F(t0, whoosh(1.0, 220, 2600, .45, .7), .34, 0, .25); F(t0, sweep(180, 720, .7, .8) * env(int(.7 * SR), .05, .3), .10, 0, .2)
tr = w(6, 0) - .07; F(tr, whoosh(.95, 300, 1900, .6, .6), .20, -.3, .2)
tbd = w(6, 4) - .05
for i, (dt, p, f) in enumerate(((.05, -.6, 3300), (.17, -.6, 3700), (.3, .6, 2900), (.4, .6, 3300), (.52, -.7, 3900), (.62, -.7, 3500), (.74, .7, 3100), (.83, .7, 3600), (.93, -.5, 4100))): F(tbd + dt, chirp(f), .075, p, .35)
F(tbd, whoosh(1.0, 350, 1700, .7, .6), .15, .2, .2)
F(th - .32, whoosh(.34, 400, 2600, .92, .7), .16, 0, .1); F(th, glass(392, 2.0), .62, 0, .5); F(th, thud(120, .3, 1, .5), .55, 0, .15); F(th + .012, glass(523, 1.6), .22, .2, .5)
for i in range(7): F(th + .12 + i * .115, ting([2637, 3136, 3520, 3951][i % 4], .4), .045 * (1 - i / 9), .7 * np.sin(i * 2), .4)
F(w(7, 5) + .02, glass(784, 1.4, 1, .6), .22, -.2, .55)
F(w(7, 7) + .06, glass(784, 1.3, 1, .6), .17, -.2, .55)  # second knock on the sky
F(tb - .5, hum(.55, 38, 30) * env(int(.55 * SR), .3, .1), .30, 0, .1); F(tb, thud(36, .8, 1, .25), .85, 0, .3); F(tb - .01, whoosh(.16, 700, 260, .3, .9), .16, 0, .2); F(tb + .14, whoosh(.24, 260, 900, .5, .9), .14, 0, .25); F(tb + .2, thud(44, .6, 1, .2), .45, 0, .3)
for i in range(4): F(tb + .32 + i * .19, thud(52, .16, 1, .1), .22, 0, .1)  # heartbeat
F(t_globe - .02, whoosh(1.15, 260, 3400, .62, .6), .34, 0, .3); F(t_globe + .1, sweep(880, 170, .95, 1.1) * env(int(.95 * SR), .1, .3), .07, 0, .3)
for i in range(9): F(t_globe + .95 + i * .06, ting(hz(['C6', 'E6', 'G6', 'B6', 'C7', 'E7', 'G7', 'E7', 'C7'][i]), .7), .035, .7 * np.sin(i * 1.7), .5)
tgi = w(10, 0) - .07; F(tgi + .01, bp(noise(.03), 1200, 5000) * np.linspace(1, 0, int(.03 * SR)), .22, .4, .1); F(tgi + .02, whoosh(.26, 220, 900, .4), .2, .4, .1); F(tgi + .22, thud(105, .2, 1, .7), .34, .35, .15)
for i in range(6): F(tgi + .12 + i * .139, step(1, 120), .22 + .03 * i, .4 - .07 * i, .08)
tr2 = tgi + .9; F(tr2 - .02, pop(300, .06), .16, 0, .1); F(tr2 + .1, whoosh(.36, 400, 1800, .5), .20, 0, .1)
for i in range(4): F(tr2 + .5 + i * .105, slosh(.13), .22, .3 * (-1) ** i, .12); F(tr2 + .5 + i * .105, ting(3000 + 300 * (i % 2), .25), .03, .3 * (-1) ** i, .3)
ts = w(11, 0) - .08; F(ts + .08, whoosh(.3, 350, 1800, .5), .20, -.3, .15); F(ts + .32, thud(180, .14, 1, .8), .26, -.2, .1)
for i in range(4): F(ts + .75 + i * .4833, thud(210, .09, 1, .7), .13, -.15, .1)
q = T(.34) / .34; F(t_oops + .05, bp(noise(.34), 700, 3000) * q ** 1.5 * np.sin(np.pi * np.minimum(1, q * 1.02)) ** .5, .13, .15, .3); F(t_oops + .08, thud(40, .5, 1, .2), .45, .2, .3)
F(t_oops + .1, hum(.5, 46, 40) * env(int(.5 * SR), .1, .3), .16, 0, .1)
for i in range(3): F(t_desk + .1 + i * .25, step(1, 105), .15, .3 - .15 * i, .08)
F(w(12, 4) + .05, ting(1760, .6), .07, .3, .4); F(w(12, 7) - .1, whoosh(.55, 300, 1500, .6), .16, .2, .15); F(w(12, 7) + .25, ting(2349, .9), .06, .1, .5)
F(t_tiny, whoosh(.9, 300, 1600, .35, .7), .12, -.2, .3); F(w(13, 5) - .1, whoosh(.2, 500, 1700, .5), .13, 0, .15); F(w(13, 5) + .06, thud(190, .1, 1, .7), .15, 0, .1)
for i in range(3): F(t_tiny + 1.33 + i * .314, step(1, 170), .11, .1, .06)
F(t_guilt + .01, thud(41, .8, 1, .25), .7, 0, .3); M(t_guilt + .01, pad([hz('D2'), hz('A2'), hz('D3'), hz('F3')], .55, 1, 500), .55, 0, .2)
te = w(14, 0) + .02; F(te + 1.83, thud(150, .16, 1, .8), .22, 0, .1); F(te + 1.83, glass(900, .5, 1, .3), .05, 0, .2)
de = D - tg; F(tg - .1, hum(de + .1, 40, 62) * np.linspace(0, 1, int((de + .1) * SR)) ** 1.2, .22, 0, .05); F(tg + .05, whoosh(de, 220, 2600, .9, .6), .26, 0, .2)
for i in range(6): F(tg + .1 + i * .11, thud(260 + 40 * (i % 3), .06, 1, .9), .09, .6 * (-1) ** i, .1)
# ---------------- reverb (own impulse response), exact loop: tail wraps round to the start
def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.6, 4.2, 250, 6500, 1)); mus += conv(mwet, ir(2.4, 2.9, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:N + SR * 3]; o[:len(t)] += t * np.linspace(1, 0, len(t))[:, None]; return o
fx, mus = wrap(fx), wrap(mus)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); sf.write(n + '.wav', (b / max(1, np.max(np.abs(b)) / .98)).astype(np.float32), SR, subtype='FLOAT')
print('D', D, 'frames', FR)
