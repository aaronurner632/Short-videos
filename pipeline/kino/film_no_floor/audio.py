# Music + sound effects for "No floor for 5 seconds" - everything synthesised here (own work, no samples). Exact 10.0 s loop, 120 bpm: every second of the countdown is a beat.
# python3 audio.py -> music.wav, sfx.wav (48 kHz stereo)
import json, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; J = json.load(open('beats.json')); BT = J['BT']; D = J['D']; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
mus = np.zeros((N + SR * 6, 2)); fx = np.zeros((N + SR * 6, 2)); wet = np.zeros((N + SR * 6, 2)); mwet = np.zeros((N + SR * 6, 2))
def add(buf, t, x, g=1.0, pan=0.0, rev=0.0, rb=None):
    s = int(round(t * SR))
    if s < 0: s += N   # before the start = end of the loop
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
def env(n, a, r):
    e = np.ones(n); A = min(n, int(a * SR)); R = min(n, int(r * SR)); e[:A] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(A) / max(A, 1)); e[n - R:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(R) / max(R, 1)); return e
def svf(x, fc, q=0.7):
    y = np.zeros_like(x); lo = ba = 0.0; f = 2 * np.sin(np.pi * np.minimum(fc, SR / 7) / SR)
    for i in range(len(x)): lo += f[i] * ba; h = x[i] - lo - q * ba; ba += f[i] * h; y[i] = ba
    return y
nrm = lambda y: y / (np.max(np.abs(y)) + 1e-9)
def whoosh(d, f0, f1, peak=0.5, q=0.8, sharp=2.2): t = np.linspace(0, 1, int(d * SR)); fc = np.interp(t, [0, peak, 1], [f0, f1, f0 * 0.7]); e = np.where(t < peak, (t / peak) ** sharp, ((1 - t) / (1 - peak)) ** 1.6); return nrm(svf(noise(d), fc, q) * e)
# ---------------- instruments
def pizz(f, d=.7, v=1.0, br=.5):
    n = int(d * SR); p = SR / f; P = int(p); x = np.zeros(n); b = lp(noise(P / SR + .001)[:P], 1500 + 5000 * br, 1); x[:P] = b / (np.max(np.abs(b)) + 1e-9); fr = p - P; g = .5 ** (1 / (f * .16))
    y = lfilter([1], np.concatenate([[1], np.zeros(P - 1), [-g * (.5 - .5 * fr), -g * (.5 + .5 * fr)]]), x); return v * nrm(y * env(n, .001, .08))
def bass(f, d=.42, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .45 * np.sin(TAU * 2 * f * t) * np.exp(-t * 9) + .15 * np.sin(TAU * 3 * f * t) * np.exp(-t * 16)) * np.exp(-t * 6) * env(len(t), .004, .08)
def marimba(f, d=.9, v=1.0): t = T(d); y = np.sin(TAU * f * t) * np.exp(-t * 7) + .32 * np.sin(TAU * f * 3.93 * t) * np.exp(-t * 22) + .1 * np.sin(TAU * f * 9.2 * t) * np.exp(-t * 48) * (f * 9.2 < 18000); c = bp(noise(.008), 900, 5000) * np.linspace(1, 0, int(.008 * SR)); y[:len(c)] += .22 * c; return v * y * np.minimum(1, t / .0012)
def brass(fs, d=.3, v=1.0, bright=1.0):
    t = T(d); y = np.zeros(len(t)); k_ = np.arange(1, 15)
    for f in fs:
        for det in (-.004, .004):
            ph = TAU * f * (1 + det) * (t - .012 * np.exp(-t * 60))
            for k in k_:
                if f * k > 9000: break
                y += np.sin(k * ph + k * det * 90) / k ** .9 * np.exp(-k * (.10 + .30 / bright * (1 - np.exp(-t * 5)))) * np.minimum(1, t / (.008 + .004 * k))
    return v * nrm(np.tanh(1.4 * nrm(y)) * env(len(t), .006, min(.09, d * .5)))
def shaker(d=.07, v=1.0): t = T(d); return v * .5 * hp(noise(d), 5200) * np.exp(-t * 52) * np.minimum(1, t / .006)
def snare(v=1.0, d=.16): t = T(d); return v * nrm(.55 * np.sin(TAU * np.cumsum(185 * (1 + .5 * np.exp(-t * 60))) / SR) * np.exp(-t * 30) + bp(noise(d), 900, 7500) * np.exp(-t * 26))
def kick(v=1.0): t = T(.24); return v * np.sin(TAU * np.cumsum(46 + 100 * np.exp(-t * 42)) / SR) * np.exp(-t * 14)
def ting(f=2400, d=1.2, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .5 * np.sin(TAU * f * 2.76 * t) * np.exp(-t * 6) + .25 * np.sin(TAU * f * 5.4 * t) * np.exp(-t * 12) * (f * 5.4 < 19000)) * np.exp(-t * 4.5) / 1.6
def cymbal(d=1.2, v=1.0, dec=4.0): t = T(d); return v * nrm(hp(noise(d), 4200) * (np.exp(-t * dec) + .8 * np.exp(-t * 30)) * env(len(t), .001, .2))
def timp(f, d=.6, v=1.0): t = T(d); return v * nrm((np.sin(TAU * np.cumsum(f * (1 + .25 * np.exp(-t * 40))) / SR) + .5 * np.sin(TAU * f * 1.5 * t) * np.exp(-t * 6) + .3 * np.sin(TAU * f * 1.99 * t) * np.exp(-t * 8)) * np.exp(-t * 6) + .12 * lp(noise(d), 900) * np.exp(-t * 60))
A4 = 440.0; NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(s): return A4 * 2 ** ((NOTE[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
B = .5; S16 = .125
# ================= music =================
# 0-5 s: cartoon chase. Bass walks down A-G-F-E (falls with him), xylophone runs down, last second climbs chromatically against it
bar = [('A2', 'E2', ('A3', 'C4', 'E4')), ('G2', 'D2', ('G3', 'B3', 'D4')), ('F2', 'C2', ('F3', 'A3', 'C4')), ('E2', 'B1', ('G#3', 'B3', 'D4'))]
run = ['E6 D6 C6 B5 A5 G#5 A5 B5', 'D6 C6 B5 A5 G5 F#5 G5 A5', 'C6 B5 A5 G5 F5 E5 F5 G5', 'B5 A5 G#5 F5 E5 D5 E5 F5']
for s, (r, q, ch) in enumerate(bar):
    for i, n in ((0, r), (.5, q)): M(s + i, bass(hz(n) * 2, .3), .30, 0, .03); M(s + i, bass(hz(n), .42), .34, 0, .03); M(s + i, kick(), .42, 0, 0)
    for i in (.25, .75):
        M(s + i, snare(1, .12), .24, .1, .12)
        for k, n in enumerate(ch): M(s + i, pizz(hz(n) * 2, .22, 1, .5), .16, -.35 + .3 * k, .15); M(s + i, brass([hz(n)], .10, 1, .8), .05, -.35 + .3 * k, .1)
    for i, n in enumerate(run[s].split()): M(s + i * S16, marimba(hz(n), .35), (.21 if i % 2 == 0 else .15), .35 - .1 * (i % 4), .2)
    for i in range(8): M(s + i * S16, shaker(), .15 if i % 2 else .09, .3 * (-1) ** i, .04)
M(0, brass([hz('A3'), hz('E4'), hz('A4'), hz('C5')], .30), .26, 0, .25); M(0, cymbal(.9, 1, 5), .10, 0, .2)
M(1.3 - .012, brass([hz('G2'), hz('G3')], .32, 1, .6), .20, 0, .2)      # "dun" on the cactus shop
for i, n in enumerate(('F', 'F#', 'G', 'G#')):
    t = 4 + i * .25; M(t, bass(hz(n + '2'), .24), .40, 0, .02); M(t, kick(), .42, 0, 0); M(t, brass([hz(n + '3'), hz(n + '4')], .16, 1, .8), .13 + .03 * i, 0, .15)
    hi = {'F': 'C6', 'F#': 'C#6', 'G': 'D6', 'G#': 'E6'}[n]; M(t, marimba(hz(n + '5'), .3), .20, -.2, .2); M(t + S16, marimba(hz(hi), .3), .20, .2, .2)
t = 4.0
while t < 4.965: k = t - 4; M(t, snare(1, .07), .035 + .17 * k ** 1.6, .12 * np.sin(t * 40), .1); t += .0417
M(3.0, nrm(svf(noise(2.0), np.geomspace(350, 7000, int(2.0 * SR)), .5) * np.linspace(0, 1, int(2.0 * SR)) ** 2.6), .13, 0, .2)
# 5 s: slam, air. Then "all is well": plucked chords and a little tune
M(5.0, timp(hz('E2'), .8), .55, 0, .25)
for t, ch in ((5.5, ('C4', 'E4', 'G4', 'C5')), (6.0, ('F3', 'A3', 'C4', 'F4')), (6.5, ('G3', 'B3', 'D4', 'G4'))):
    for r in range(2):
        for k, n in enumerate(ch): M(t + r * .25 + k * (.012 if r == 0 else .006), pizz(hz(n), .5, 1, .55), .16 if r == 0 else .10, -.25 + .15 * k, .2)
    M(t, bass(hz(ch[0]) / 2, .4), .20, 0, .03)
for t, n in ((5.5, 'E5'), (5.75, 'G5'), (6.0, 'A5'), (6.125, 'G5'), (6.25, 'F5'), (6.375, 'E5'), (6.5, 'D5'), (6.625, 'B4')): M(t, marimba(hz(n), .5), .13, .25, .3)
# poke: the tune dies on a sour note, two-note creep speeds up until the floor goes
M(BT['poke'], brass([hz('D#3'), hz('A3'), hz('D#4')], .22, 1, .7), .20, 0, .25)
cr = [6.875, 7.0, 7.125, 7.21, 7.29, 7.35, 7.40, 7.44, 7.47]
for i, t in enumerate(cr): k = i / (len(cr) - 1); M(t, bass(hz('E2') if i % 2 == 0 else hz('F2'), .2), .22 + .16 * k, 0, .05); M(t, timp(hz('E2') if i % 2 == 0 else hz('F2'), .25), .14 + .14 * k, 0, .1); M(t, pizz(hz('E3') if i % 2 == 0 else hz('F3'), .2, 1, .6), .08 + .07 * k, .2, .15)
# 7.5 silence. 8.0 hit, then the run up to the top
M(BT['hit'], brass([hz('A#2'), hz('E3'), hz('A#3'), hz('E4')], .15, 1, 1.2), .40, 0, .2); M(BT['hit'], timp(hz('A#1'), .5), .45, 0, .15); M(BT['launch'] - .015, cymbal(1.3, 1, 3.2), .20, 0, .2)
up = 'B4 C5 D5 E5 F5 G#5 A5 B5 C6 D6'.split()
for i, n in enumerate(up):
    t = 8.25 + i * S16; M(t, marimba(hz(n), .4), .24, -.4 + .08 * i, .25); M(t, brass([hz(n) / 2], .11, 1, .9), .10, .2, .15); M(t, kick(), .34 if i % 2 == 0 else .0, 0, 0)
    M(t, bass(hz(['A2', 'G2', 'F2', 'E2'][i // 3]), .12), .26, 0, .02)
t = 8.3125
while t < 9.45: k = (t - 8.3) / 1.15; M(t, snare(1, .07), .05 + .09 * k, .12 * np.sin(t * 40), .1); t += .0625
# top: hangs in the air, then a pick-up into the first beat
M(BT['apex'], ting(hz('E7'), 1.0), .15, 0, .45); M(BT['apex'], marimba(hz('E6'), .7), .20, 0, .35)
for t, n in ((9.625, 'E3'), (9.75, 'G#3'), (9.875, 'B3')): M(t, pizz(hz(n) * 2, .3, 1, .5), .16, 0, .2); M(t, bass(hz(n), .2), .20, 0, .03)
M(9.55, nrm(hp(noise(.45), 5000) * np.linspace(0, 1, int(.45 * SR)) ** 3), .07, 0, .2)
# ================= sound effects =================
def thud(f=70, d=.35, v=1.0, n=.5): t = T(d); return v * (np.sin(TAU * np.cumsum(f * (1 + 1.6 * np.exp(-t * 38))) / SR) * np.exp(-t * 11) + n * lp(noise(d), 700) * np.exp(-t * 30))
def wood(f=300, v=1.0, d=.18): t = T(d); return v * nrm(np.sin(TAU * f * t) * np.exp(-t * 34) + .7 * np.sin(TAU * f * 2.71 * t) * np.exp(-t * 48) + .4 * np.sin(TAU * f * 5.1 * t) * np.exp(-t * 80) + 1.1 * bp(noise(d), 300, 3600) * np.exp(-t * 60))
def pop(f=520, d=.07, v=1.0): t = T(d); return v * np.sin(TAU * np.cumsum(f * (1 + 1.4 * np.exp(-t * 60))) / SR) * np.exp(-t * 52)
def squeak(d=.2, f0=900, f1=1700, v=1.0): t = T(d) / d; f = f0 + (f1 - f0) * np.sin(np.pi * np.minimum(1, t * 1.15)) ** .7; ph = TAU * np.cumsum(f) / SR; y = np.sin(ph) + .55 * np.sin(2 * ph) + .4 * np.sin(3 * ph) + .2 * np.sin(4 * ph); return v * nrm((y + .25 * bp(noise(d), 2000, 7000)) * np.sin(np.pi * t) ** .55)
def bip(f, d=.09, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .3 * np.sin(TAU * 2 * f * t) + .12 * np.sin(TAU * 3 * f * t)) / 1.3 * env(len(t), .003, .04)
def tick(v=1.0, f=2100): t = T(.05); return v * nrm(np.sin(TAU * f * t) * np.exp(-t * 130) + .9 * bp(noise(.05), 1800, 6500) * np.exp(-t * 150))
def pant(d=.15, v=1.0, lo=900, hi=3300): t = np.linspace(0, 1, int(d * SR)); return v * nrm(bp(noise(d), lo, hi) * np.sin(np.pi * t) ** 1.3)
def lick(d=.13, v=1.0): t = np.linspace(0, 1, int(d * SR)); y = svf(noise(d), np.interp(t, [0, .5, 1], [700, 1900, 900]), .35) * np.sin(np.pi * t) ** .8 * (1 + .5 * np.sin(TAU * 60 * t * d)); c = pop(900, .03); y = nrm(y); y[:len(c)] += .35 * c; y[-len(c):] += .25 * c; return v * nrm(y)
def slurp(d=.34, v=1.0): t = np.linspace(0, 1, int(d * SR)); y = svf(noise(d), np.geomspace(650, 2600, len(t)), .22) * (.45 + .55 * np.abs(np.sin(TAU * (17 + 6 * t) * t * d))) * np.sin(np.pi * t ** .7) ** .6; return v * nrm(y)
def horn(d=.34, f0=560, f1=760, v=1.0): t = T(d); x = t / d; f = f0 + (f1 - f0) * np.minimum(1, x * 3) ** .6 - 130 * np.maximum(0, x - .8) / .2; ph = TAU * np.cumsum(f * (1 + .012 * np.sin(TAU * 23 * t))) / SR; y = sum(np.sin(k * ph) / k ** .55 for k in range(1, 14)); return v * nrm(bp(y, 700, 4200) * env(len(t), .02, .05))
def splash(d=.45, v=1.0):
    t = T(d); y = nrm(bp(noise(d), 500, 6500) * (np.exp(-t * 14) + .25 * np.exp(-t * 5)) * np.minimum(1, t / .006)) * .8
    for i in range(9): b = pop(500 + 900 * rng.random(), .05); s = int((.04 + .3 * rng.random()) * SR); y[s:s + len(b)] += .35 * b[:len(y) - s]
    return v * nrm(y)
def boing(d=.75, f=120, v=1.0): t = T(d); ff = f * (1 + 1.1 * np.exp(-t * 7)) * (1 + .33 * np.exp(-t * 3.2) * np.sin(TAU * np.cumsum(13 + 9 * t) / SR)); ph = TAU * np.cumsum(ff) / SR; y = sum(np.sin(k * ph) / k ** .8 for k in range(1, 9)); return v * nrm(lp(y, 2600) * np.exp(-t * 4.6) * env(len(t), .002, .1))
def slide(t0, t1, fa, fb, lev, br=.10): # slide whistle: lev = function of absolute time
    n = int((t1 - t0) * SR); t = t0 + np.arange(n) / SR; u = np.arange(n) / n; f = fa * (fb / fa) ** u * (1 + .011 * np.sin(TAU * 6.3 * t)); ph = TAU * np.cumsum(f) / SR; y = np.sin(ph) + .16 * np.sin(2 * ph) + .06 * np.sin(3 * ph); m = bp(rng.standard_normal(n), 500, 6000); y = y + br * m * (1 + .5 * np.sin(ph)); return y * lev(t) * (1 + .10 * np.sin(TAU * 6.3 * t + 1))
sm = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
# ---- the one long falling whistle: starts at the top (9.5 s), runs over the loop point, ends with the slam (15.0 = 5.0 s)
def fall_lev(t):
    u = t - D; g = .15 * sm(-.5, -.42, u) - .01 * sm(-.05, .15, u) - .09 * sm(1.28, 1.33, u) + .07 * sm(2.27, 2.33, u) + .20 * sm(3.9, 4.2, u) + .24 * sm(4.1, 5.0, u); return g * (1 - sm(4.985, 5.0, u))
FTOP, FBOT = 2350.0, 420.0; F(BT['apex'], slide(BT['apex'], D + 5.0, FTOP, FBOT, fall_lev), .62, 0, .25)
# ---- and the rising one after the cactus
F(BT['launch'], slide(BT['launch'], BT['apex'], 420.0, FTOP, lambda t: .34 * sm(BT['launch'], BT['launch'] + .03, t) * (1 - .45 * sm(8.9, 9.5, t)) * (1 - sm(9.46, 9.5, t))), .62, 0, .25)
F(BT['drop'], slide(BT['drop'], BT['hit'], 1500., 520., lambda t: .30 * sm(7.76, 7.78, t) * (1 - sm(7.97, 8.0, t))), .75, 0, .15)
# wind
def wind(t0, t1, lev, f0, f1): n = int((t1 - t0) * SR); t = t0 + np.arange(n) / SR; x = rng.standard_normal(n); fc = np.linspace(f0, f1, n) * (1 + .25 * np.sin(TAU * 1.7 * t) + .12 * np.sin(TAU * 4.3 * t)); return nrm(svf(x, fc, .9)) * lev(t)
F(9.6, wind(9.6, 11.33, lambda t: sm(9.6, 10.1, t) * (1 - sm(11.28, 11.33, t)), 500, 1300), .21, 0, .05)
F(2.27, wind(2.27, 5.0, lambda t: sm(2.27, 2.35, t) * (.8 + .5 * sm(3.9, 5.0, t)) * (1 - sm(4.98, 5.0, t)), 700, 1500), .20, 0, .05)
F(8.45, wind(8.45, 9.55, lambda t: sm(8.45, 8.55, t) * (1 - sm(9.0, 9.5, t)), 1700, 600), .30, 0, .05)
# floors rushing past
for i, (n, t) in enumerate(J['top']): F(t - .05, whoosh(.17, 420, 1900 + 120 * i, .45), .34, .5 * (-1) ** i, .15); F(t + .01, thud(95, .12, 1, .8), .16, 0, .08)
for i, (n, t) in enumerate(J['side']): F(t - .07, whoosh(.20, 380, 1700, .5), .40, .5 * (-1) ** i, .12); F(t, thud(85, .14, 1, .8), .20, 0, .08)
for i, (n, t) in enumerate(J['rise']): F(t - .04, whoosh(.11, 700, 3000, .5), .13 + .10 * (n > 36), .5 * (-1) ** i, .1)
# hook: popcorn bursts, floor snaps open
F(0.0, wood(230), .34, 0, .15); F(0.0, thud(70, .3), .40, 0, .1)
for i, t in enumerate((9.44, 9.49, 9.53, 9.60, 9.66, 9.75, 9.86, 9.97, .08, .17, .29)): F(t, pop(620 + 70 * (i * 5 % 7), .05), .15, .6 * np.sin(i * 2.3), .15)
# countdown: one tick per second, faster in the last one
for t, f, g in ((1, 660, .13), (2, 740, .14), (3, 830, .16), (4, 932, .19), (4.25, 988, .17), (4.5, 1047, .20), (4.75, 1109, .23)): F(t, bip(f), g, 0, .1); F(t, tick(1, 2100), .16, 0, .1)
# cactus shop: a shop bell and one water drop
F(1.30, ting(2637, .5), .11, -.4, .3); F(1.30 + .05, ting(3136, .5), .08, -.4, .3); t = T(.22); F(BT['pop'] - .004, nrm(bp(noise(.22), 500, 7000) * np.exp(-t * 55) + .8 * np.sin(TAU * np.cumsum(210 * (1 + 2 * np.exp(-t * 90))) / SR) * np.exp(-t * 42)), .62, 0, .22); F(BT['pop'] + .02, squeak(.09, 1500, 900), .06, .1, .1)      # balloon meets cactus
# party: blower and candles; double: slurp; grandma: radio-like ding; dad: splash and duck
p = J['pass']; F(p['34'] - .06, horn(.30), .16, -.45, .15); F(p['34'] - .03, whoosh(.2, 300, 900, .4), .22, .4, .1); F(p['33'] - .10, slurp(.32), .24, .4, .08)
F(p['31'] - .16, splash(.42), .30, .35, .15); F(p['31'] - .04, squeak(.14, 760, 1400), .17, .45, .12)
# floors slam shut behind him
for n in range(9, 2, -1): t = J['CLOSE'][str(n)]; k = (9 - n) / 6; F(t - .05, whoosh(.07, 900, 2600, .8), .10 + .10 * k, 0, .1); F(t, wood(210 + 14 * n), .20 + .30 * k, .25 * (-1) ** n, .22); F(t, thud(80, .22, 1, .6), .16 + .30 * k, 0, .15)
# 5.0 SLAM
F(5.0, wood(150, 1, .35), 1.15, 0, .22); F(5.0, thud(62, .7, 1, .9), 1.10, 0, .18); F(5.0, nrm(lp(noise(.5), 2400) * np.exp(-T(.5) * 13)), .70, 0, .25); F(5.0, nrm(bp(noise(.3), 900, 5200) * np.exp(-T(.3) * 24)), .85, 0, .3); F(5.012, wood(330), .50, .3, .2); F(5.03, wood(410), .22, -.3, .2)
for i in range(9): F(5.10 + .055 * i + .02 * rng.random(), tick(1, 900 + 900 * rng.random()), .055 * (1 - i / 10), 1.4 * rng.random() - .7, .3)   # crumbs
F(5.03, whoosh(.5, 700, 1700, .15), .15, 0, .2)
# relief: dog pants and licks him
for i, t in enumerate((5.30, 5.42, 5.54, 5.66)): F(t, pant(.09, 1, 900 if i % 2 else 1300, 3000 if i % 2 else 4000), .075, .45, .06)
for i, t in enumerate((5.865, 5.985, 6.10)): F(t, lick(.115), .22, .30, .08)
# legs swing: two soft creaks
F(6.36, squeak(.10, 420, 560), .045, 0, .2); F(6.60, squeak(.10, 440, 600), .045, 0, .2)
# warning beeps
for t, g in ((6.25, .08), (6.5, .09), (7.0, .14), (7.25, .17)): F(t, bip(988, .07), g, 0, .08); F(t + .08, bip(784, .07), g, 0, .08)
# poke
F(BT['poke'] - .01, ting(1760, .35), .20, 0, .15); F(BT['poke'], squeak(.12, 1200, 2300), .24, 0, .12); F(BT['poke'], pop(1500, .05), .30, 0, .1)
# floor leaves again
F(BT['open'] - .015, wood(260), .62, 0, .18); F(BT['open'], whoosh(.20, 600, 3200, .35), .50, 0, .15); F(BT['open'] + .085, wood(180), .48, -.6, .18); F(BT['open'] + .09, wood(195), .48, .6, .18); F(BT['open'], thud(64, .3, 1, .5), .5, 0, .1)
F(BT['open'] + .17, pop(1250, .045), .13, 0, .3)      # blink in mid-air
# seat meets cactus
F(BT['hit'] - .005, thud(58, .4, 1, .6), .80, 0, .12); F(BT['hit'], boing(.35, 120), .55, 0, .12)
for i in range(9): F(BT['hit'] + .07 + .018 * i, squeak(.03, 1500 + 60 * i, 1700 + 60 * i), .07, .2 * (-1) ** i, .1)      # he trembles
for i in range(7): F(BT['hit'] + .006 * i, tick(1, 1500 + 260 * i), .15, .25 * (-1) ** i, .12)
# lift-off
F(BT['launch'], boing(.8, 190), .62, 0, .15); F(BT['launch'] - .01, whoosh(.75, 500, 3800, .22, .7, 1.2), .62, 0, .15); F(BT['launch'], nrm(lp(noise(.7), 900) * np.exp(-T(.7) * 5.5)), .42, 0, .12); F(BT['launch'], thud(72, .4, 1, .7), .55, 0, .1)
# ---------------- reverb (own impulse response), tails wrap round to the start
def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.2, 5.5, 250, 6500, 1)); mus += conv(mwet, ir(1.6, 4.2, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:]; w = np.zeros((N, 2)); w[:min(len(t), N)] = t[:N]; return o + w
# hard air after the slam and in the silence before the drop: reverb tails of the music are pulled down
def duck(b, a, c, g): i0, i1 = int(a * SR), int(c * SR); r = int(.02 * SR); e = np.ones(N); e[i0:i1] = g; e[i0 - r:i0] = np.linspace(1, g, r); e[i1:i1 + r] = np.linspace(g, 1, r); return b * e[:, None]
fx, mus = wrap(fx), wrap(mus); mus = duck(mus, 5.06, 5.48, .35); mus = duck(mus, 7.50, 7.985, .08)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); b = np.where(np.abs(b) > .9, np.sign(b) * (.9 + .7 * np.tanh((np.abs(b) - .9) / .7)), b); sf.write(n + '.wav', b.astype(np.float32), SR, subtype='FLOAT')      # float file: peaks are rounded, not scaled down
