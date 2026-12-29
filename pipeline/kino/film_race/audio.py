# Music + sound effects for "This snail started 10 hours ago" - everything synthesised here (own work, no samples). Exact 10.0 s loop, 150 bpm (beat 0.4 s; finish 8.4 s = beat 21).
# python3 audio.py -> music.wav, sfx.wav (48 kHz stereo)
import json, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; D = 10.0; FIN = 8.40; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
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

B = .4; S16 = .1
def tom(f=110, d=.32, v=1.0): t = T(d); return v * nrm(np.sin(TAU * np.cumsum(f * (1 + .55 * np.exp(-t * 26))) / SR) * np.exp(-t * 11) + .16 * bp(noise(d), 200, 2400) * np.exp(-t * 60))
def strs(f, d=.12, v=1.0, br=1.0): # short bowed string note (section)
    t = T(d); y = np.zeros(len(t))
    for det in (-.006, -.002, .003, .007): ph = f * (1 + det) * t + rng.random(); y += 2 * (ph % 1) - 1
    y = lp(y, min(9000, 1400 * br + f * 5), 2); y = hp(y, 120, 1); return v * nrm((y + .12 * bp(noise(d), 1500, 6000)) * env(len(t), .010, min(.06, d * .45)))
def gtr(f, d=.5, v=1.0): t = T(d); y = sum((2 * ((f * m * (1 + e) * t) % 1) - 1) for m in (1, 1.5, 2) for e in (-.003, .003)); y = np.tanh(3.2 * lp(y, 3500)); return v * nrm(lp(hp(y, 90), 3600) * env(len(t), .004, .12) * np.exp(-t * 1.6))
def heart(v=1.0): y = np.zeros(int(.36 * SR)); k = thud(52, .22, 1, .25); y[:len(k)] += k; s = int(.13 * SR); k = thud(46, .2, .7, .2); y[s:s + len(k)] += k; return v * y
# ================= music =================
# 0 - 1.6 the snail's heroic theme, far too big for a snail
for i in range(16):
    n = 'E3 E3 G3 E3 A3 E3 G3 B3 E3 E3 G3 E3 B3 A3 G3 F#3'.split()[i]; M(i * S16, strs(hz(n), .115, 1, 1.0), .17 if i % 4 == 0 else .11, -.35, .18); M(i * S16, strs(hz(n) / 2, .115, 1, .8), .15 if i % 4 == 0 else .09, .3, .15)
for i, t in enumerate((0, .4, .8, 1.2)): M(t, timp(hz('E2'), .6), .44 if i % 2 == 0 else .32, 0, .2); M(t, tom(85, .3), .28, .2, .15)
for t, ch, d in ((0, ('E3', 'B3', 'E4', 'G4'), .34), (.70, ('C3', 'G3', 'E4', 'G4'), .30), (1.10, ('D3', 'A3', 'F#4', 'A4'), .44)): M(t, brass([hz(n) for n in ch], d, 1, .9), .22, .1, .3)
M(0, cymbal(1.2, 1, 3.6), .11, 0, .2)
# 1.6 - 2.4 human / 2.4 - 3.6 cheetah: the race starts
def drums(t0, n, k=1.0, dbl=False):
    for i in range(n):
        t = t0 + i * B; M(t, kick(), .52 * k, 0, 0); M(t + .2, snare(1, .14), .26 * k, .08, .12); [M(t + j * S16, shaker(), (.16 if j % 2 else .09) * k, .3 * (-1) ** j, .04) for j in range(4)]
        if dbl: M(t + .3, kick(), .30 * k, 0, 0)
def riff(t0, notes, g=.20, oct_=1): [M(t0 + i * S16, marimba(hz(n) * oct_, .32), g if i % 2 == 0 else g * .72, .32 - .1 * (i % 4), .18) for i, n in enumerate(notes.split())]
def low(t0, notes, g=.34): [(M(t0 + i * .2, bass(hz(n), .24), g, 0, .02), M(t0 + i * .2, bass(hz(n) * 2, .18), g * .6, 0, .02)) for i, n in enumerate(notes.split())]
drums(1.6, 2); low(1.6, 'E2 E2 G2 A2'); riff(1.6, 'E5 G5 A5 B5 D6 B5 A5 G5'); M(1.6, brass([hz('E3'), hz('B3'), hz('E4')], .22), .20, 0, .2)
drums(2.4, 3, 1.05, True); low(2.4, 'A2 A2 C3 C3 D3 D#3', .36); riff(2.4, 'A5 C6 D6 E6 D6 C6 A5 C6 D6 E6 F#6 A6', .20)
for t, ch in ((2.4, ('A2', 'E3', 'A3', 'C4')), (2.8, ('C3', 'G3', 'C4', 'E4')), (3.2, ('D3', 'A3', 'D4', 'F#4'))): M(t, brass([hz(n) for n in ch], .20, 1, 1.0), .22, -.1, .2)
for i in range(12): M(2.4 + i * S16, tom([98, 98, 123, 98, 82, 98][i % 6], .22), .17 if i % 3 == 0 else .10, (-1) ** i * .4, .12)
# 3.6 - 4.8 one centimetre: tiptoe, clock, heartbeat, a high held string
for t in (3.6, 4.0, 4.4): M(t, heart(), .46, 0, .05)
for i, n in enumerate('E4 F4 F#4 G4 G#4 A4'.split()): M(3.6 + i * .2, pizz(hz(n), .28, 1, .6), .20 + .012 * i, -.2 if i % 2 else .2, .22); M(3.6 + i * .2 + .1, pizz(hz(n) / 2, .2, 1, .45), .12, .2, .2)
t = T(1.2); y = sum(np.sin(TAU * f * t * (1 + d) + 9 * d) for f in (hz('B5'), hz('E6')) for d in (-.003, 0, .003)); M(3.6, nrm(y * (1 + .45 * np.sin(TAU * 13 * t)) * np.linspace(.35, 1, len(t)) * env(len(t), .05, .03)), .055, .1, .4)
# 4.8 - 6.2 he looks back
drums(4.8, 3, 1.0, True); M(6.0, kick(), .5, 0, 0); low(4.8, 'E2 E2 F2 F2 E2 E2 G2', .36); riff(4.8, 'E6 F6 E6 F6 E6 F6 E6 F6 G6 F#6 F6 E6 D#6 D6', .15); riff(4.8, 'E5 E5 F5 F5 E5 E5 F5 F5 G5 G5 F#5 F5 E5 D5', .13)
for t, ch in ((5.05, ('E3', 'A#3', 'E4', 'G4')), (5.58, ('F3', 'B3', 'F4', 'G#4'))): M(t, brass([hz(n) for n in ch], .24, 1, 1.2), .24, .1, .2)
# 6.2 - 7.2 dragster: power chord on the launch
M(6.35, gtr(hz('E2'), .85), .26, -.15, .15); M(6.35, timp(hz('E2'), .8), .5, 0, .2); M(6.35, cymbal(1.2, 1, 3.4), .17, 0, .2)
for i in range(5): M(6.35 + i * .17, kick(), .40, 0, 0); M(6.435 + i * .17, snare(1, .12), .16, 0, .1)
# 7.2 - 8.0 everybody climbs, 8.0 - 8.4 the air goes out
for i, n in enumerate(('E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B')):
    t = 7.2 + i * S16; M(t, bass(hz(n + '2'), .13), .38, 0, .02); M(t, strs(hz(n + '4'), .11, 1, 1.4), .12 + .010 * i, -.3, .2); M(t, strs(hz(n + '5'), .11, 1, 1.4), .09 + .010 * i, .3, .2); M(t, marimba(hz(n + '6'), .2), .13, .1, .2)
    if i % 2 == 0: M(t, kick(), .48, 0, 0); M(t, brass([hz(n + '3'), hz(n + '4')], .16, 1, 1.0), .15 + .02 * i, 0, .15)
t = 7.2
while t < 8.0: k = (t - 7.2) / .8; M(t, snare(1, .06), .05 + .17 * k ** 1.5, .15 * np.sin(t * 40), .1); t += .05
M(7.2, nrm(svf(noise(1.2), np.geomspace(300, 8000, int(1.2 * SR)), .5) * np.linspace(0, 1, int(1.2 * SR)) ** 2.4), .17, 0, .2)
for t, g in ((8.0, .62), (8.2, .66), (8.3, .6)): M(t, heart() if t < 8.2 else thud(50, .16, 1, .2), g, 0, .05)
t = T(.40); y = sum(np.sin(TAU * np.cumsum(f * (1 + .5 * t / .4)) / SR + p) for f, p in ((hz('E5'), 0), (hz('B5'), 1), (hz('E6'), 2))); M(8.0, nrm(y * (1 + .5 * np.sin(TAU * 17 * t)) * (t / .4) ** 1.2 * env(len(t), .01, .006)), .10, 0, .15)
# 8.4 photo: one deep hit, then only a soft roll until the picture tells who won
M(FIN, timp(hz('E1') * 2, 1.0), .62, 0, .35); M(FIN, thud(44, .6, 1, .4), .45, 0, .2)
t = 8.50
while t < 8.88: k = (t - 8.5) / .38; M(t, timp(hz('B2'), .12), .07 + .16 * k, .2 * np.sin(t * 50), .15); t += .045
# 8.9 fanfare
for t, ch, d, g in ((8.92, ('C3', 'G3', 'C4', 'E4', 'G4'), .16, .20), (9.12, ('C3', 'G3', 'C4', 'E4', 'G4'), .08, .13), (9.22, ('F3', 'C4', 'F4', 'A4'), .15, .20), (9.40, ('G3', 'D4', 'G4', 'B4', 'D5'), .26, .32)): M(t, brass([hz(n) for n in ch], d, 1, 1.1), g, 0, .3)
for t in (8.92, 9.22, 9.40): M(t, timp(hz('C3') if t < 9.2 else hz('G2'), .4), .42, 0, .2); M(t, kick(), .42, 0, 0); M(t, cymbal(1.0, 1, 4), .16, 0, .2)
for i, n in enumerate('C6 E6 G6 C7'.split()): M(8.94 + i * .06, marimba(hz(n), .4), .16, -.3 + .2 * i, .3)
# 9.7 the snail understands: sour note, everything slides down into the first beat
M(9.69, brass([hz('D#3'), hz('A3'), hz('D#4')], .27, 1, .8), .26, 0, .2); M(9.69, bass(hz('A1') * 2, .3), .30, 0, .03); F(9.72, slide(9.72, 9.99, 1500., 420., lambda t: .30 * sm(9.72, 9.75, t) * (1 - sm(9.95, 9.99, t))) if 'slide' in globals() else tick(), .5, 0, .2)
# ================= sound effects =================
# crowd: many small voices plus breath noise
def crowd(d, bright=1.0, seed=1):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for i in range(46):
        f = r.uniform(170, 520) * (1 + .03 * np.sin(TAU * r.uniform(.6, 2.2) * t + r.uniform(0, 6))) * (1 + .010 * np.sin(TAU * r.uniform(4, 7) * t)); ph = np.cumsum(f) / SR + r.random(); a = .35 + .65 * np.maximum(0, np.sin(TAU * r.uniform(.25, .9) * t + r.uniform(0, 6))) ** 1.5; y += (2 * (ph % 1) - 1) * a * r.uniform(.4, 1)
    v = 1.0 * bp(y, 500, 950, 1) + .8 * bp(y, 1000, 1600, 1) + .5 * bright * bp(y, 2300, 3300, 1); w = bp(r.standard_normal(n), 500, 4200, 1); return nrm(v / (np.std(v) + 1e-9) + .75 * w / (np.std(w) + 1e-9))
cr = crowd(D + .6, 1.0, 3); q = int(.6 * SR); L0 = cr[:int(D * SR)].copy(); L0[:q] = L0[:q] * np.linspace(0, 1, q) + cr[int(D * SR):int(D * SR) + q] * np.linspace(1, 0, q); t = np.arange(len(L0)) / SR
lev = np.interp(t, [0, 1.5, 1.7, 2.4, 2.6, 3.55, 3.68, 4.75, 4.9, 6.2, 6.5, 7.2, 8.0, 8.1, 8.38, 8.41, 8.50, 8.86, 9.0, 9.42, 9.66, 9.74, 10], [.30, .26, .34, .34, .44, .44, .10, .11, .34, .36, .26, .44, .62, .50, .62, .16, .10, .07, .55, .85, .60, .26, .30]); F(0, L0 * lev, .30, 0, .1)
F(8.44, nrm(bp(crowd(.5, .6, 9), 300, 1500) * np.linspace(1, .2, int(.5 * SR))) * env(int(.5 * SR), .06, .2), .16, 0, .3) # "oooh"
# race clock
for i in range(int(8.4 / .2)):
    t = i * .2; g = .05 + (.09 if 3.6 <= t < 4.8 else 0) + (.05 if t >= 7.4 else 0); F(t, tick(1, 2300 if i % 2 else 1900), g, .25, .05)
# snail: wet crawl, strain squeaks with every heave (1.55 per second), drops of sweat
def slime(d=.3, v=1.0): t = np.linspace(0, 1, int(d * SR)); y = svf(noise(d), np.interp(t, [0, .5, 1], [500, 1500, 700]), .30) * np.sin(np.pi * t) ** .8 * (.5 + .5 * np.abs(np.sin(TAU * 11 * t * d))); return v * nrm(y)
for t, hi in ((.02, 0), (.62, 1), (1.24, 0), (3.70, 1), (4.12, 0), (4.52, 1)): F(t, slime(.30), .20, -.05, .08); F(t + .04, squeak(.20, 520 + 120 * hi, 860 + 160 * hi), .055 if t < 2 else .085, .05, .12)
for t in (.33, .95, 3.98, 4.38): F(t, pop(1300, .04), .07, .4, .1)
F(8.10, squeak(.28, 380, 1500), .22, 0, .1); F(8.10, slime(.28), .20, 0, .1)   # the eyes stretch out
# human: shoes on the track
def step(v=1.0): t = T(.09); return v * nrm(np.sin(TAU * np.cumsum(120 * (1 + 1.2 * np.exp(-t * 70))) / SR) * np.exp(-t * 42) + .7 * bp(noise(.09), 700, 4200) * np.exp(-t * 70))
def steps(t0, t1, g, per=1 / (2 * 3.15)):
    k = np.ceil((t0 - FIN + 9.58) / per); 
    while True:
        t = FIN - 9.58 + k * per
        if t >= t1: break
        F(t, step(), g * (1 if k % 2 else .85), .12 * (-1) ** k, .06); k += 1
steps(1.6, 2.4, .30); steps(4.8, 6.2, .24); steps(7.2, 8.0, .20); steps(8.0, 8.38, .30)
for t in (1.62, 4.84, 6.02): F(t, pant(.13), .10, .1, .05)
# cheetah: growl, push-off, gallop
def growl(d=.4, v=1.0): t = T(d); x = np.zeros(len(t)); f = 62 + 10 * np.sin(TAU * 3 * t); ph = np.cumsum(f) / SR; x = (ph % 1 < .22).astype(float) - .22 + .35 * noise(d); y = 1.0 * bp(x, 250, 600, 1) + .8 * bp(x, 900, 1500, 1) + .3 * bp(x, 2200, 3200, 1); return v * nrm(np.tanh(2 * nrm(y)) * env(len(t), .04, .14))
F(2.40, growl(.42), .42, -.1, .12); F(2.45, whoosh(.32, 260, 1700, .35), .34, 0, .1); F(2.45, thud(80, .22, 1, 1.2), .40, 0, .08); F(3.12, growl(.30), .20, .1, .12); F(4.86, growl(.34), .10, .4, .3); F(5.98, growl(.24), .16, .4, .25)
phc = lambda T_: (lambda t: .22 + 2.3 * t + .62 * (t - .9 * (1 - np.exp(-t / .9))) * 2)(max(0., T_ - FIN + 5.95))
def gallop(t0, t1, g, pan):
    last = phc(t0)
    for t in np.arange(t0, t1, .002):
        p = phc(t)
        for a, w in ((.12, .8), (.22, 1.0), (.62, .8), (.72, 1.0)):
            if np.floor(p - a) > np.floor(last - a): F(t, thud(92, .12, 1, 1.1), g * w, pan, .06)
        last = p
gallop(2.55, 3.6, .34, 0); gallop(4.8, 6.2, .13, .4); gallop(7.2, 8.4, .15, .3)
# dragster: lumpy idle, launch, passes the camera at 7.02 s, comes roaring at the finish
def engine(t0, t1, f, a, dirt=2.6):
    n = int((t1 - t0) * SR); t = t0 + np.arange(n) / SR; ff = f(t); ph = np.cumsum(ff) / SR; r = np.random.default_rng(8); jit = np.interp(ph * 2, np.arange(int(ph[-1] * 2) + 3), r.uniform(.45, 1.0, int(ph[-1] * 2) + 3)); y = np.zeros(n)
    for k, g in ((1, 1.0), (2, .9), (3, .65), (4, .75), (6, .4), (8, .35), (11, .2)): y += g * np.sin(TAU * k * ph + k * k * .7)
    y = np.tanh(dirt * y * jit / 2.2) + .55 * bp(r.standard_normal(n), 300, 5000, 1) * (.4 + .6 * jit) * (.5 + .5 * np.sin(TAU * ph * 2)); return nrm(hp(lp(y, 6500), 45)) * a(t)
idle = lambda t: 46 + 7 * np.sin(TAU * 3.1 * t) + 5 * np.sin(TAU * 7.3 * t)
def fe(t): u = np.clip((t - 6.33) / .72, 0, 1); base = np.where(t < 6.33, idle(t), 62 + 128 * u ** .7); dop = 1.18 - .40 * sm(6.92, 7.05, t); return base * np.where(t < 6.33, 1, dop)
F(6.10, engine(6.10, 7.26, fe, lambda t: .30 * sm(6.10, 6.2, t) + .55 * sm(6.32, 6.38, t) + .38 * np.exp(-((t - 6.98) / .10) ** 2) - .70 * sm(7.10, 7.26, t)), .62, 0, .12)
F(7.16, engine(7.16, 8.402, lambda t: 150 + 95 * ((t - 7.16) / 1.24) ** 1.2, lambda t: sm(7.16, 7.24, t) * (.22 + .78 * ((t - 7.16) / 1.24) ** 1.6) * (1 - sm(8.392, 8.402, t))), .58, .25, .12)
F(6.33, whoosh(.55, 180, 1500, .2, .7), .40, .1, .15); F(6.77, whoosh(.40, 300, 3800, .52, .6), .66, 0, .12); F(6.34, squeak(.45, 1250, 1900), .10, .2, .15)
for t, f in ((6.02, 700), (6.18, 700)): F(t, bip(f, .10), .14, .2, .1)
F(6.35, bip(1400, .26), .20, .2, .15)
# finish: camera, then the winner
def shutter(v=1.0): y = np.zeros(int(.30 * SR)); c1 = nrm(bp(noise(.02), 1200, 9000)) * np.exp(-T(.02) * 160); c2 = nrm(bp(noise(.03), 700, 6000)) * np.exp(-T(.03) * 120); y[:len(c1)] += c1; s = int(.055 * SR); y[s:s + len(c2)] += .8 * c2; s = int(.09 * SR); w = T(.18); m = .10 * np.sin(TAU * np.cumsum(1700 + 900 * w / .18) / SR) * env(len(w), .02, .05); y[s:s + len(m)] += m; return v * y
F(FIN, shutter(), .85, 0, .2); F(FIN, nrm(hp(noise(.5), 3000) * np.exp(-T(.5) * 9)), .10, 0, .3)
F(8.78, whoosh(.18, 400, 2600, .6), .30, 0, .1); F(8.92, pop(700, .07), .3, 0, .1)
F(9.21, ting(hz('B6'), .7), .16, .3, .35); F(9.21, pop(1500, .04), .14, .3, .1)     # wink
for i in range(9): F(8.96 + .075 * i, pop(500 + 90 * (i * 5 % 7), .05), .10, .7 * np.sin(i * 2.1), .2)
F(9.46, ting(1480, .8), .20, .1, .25); F(9.46, ting(2217, .6), .10, .1, .25); F(9.46, thud(110, .16, 1, .8), .26, .1, .05)  # medal
F(9.68, squeak(.12, 700, 1500), .16, -.1, .1)
# ---------------- reverb (own impulse response), tails wrap round to the start
def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.2, 5.5, 250, 6500, 1)); mus += conv(mwet, ir(1.6, 4.2, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:]; w = np.zeros((N, 2)); w[:min(len(t), N)] = t[:N]; return o + w
# the photo: music tails are pulled down
def duck(b, a, c, g): i0, i1 = int(a * SR), int(c * SR); r = int(.02 * SR); e = np.ones(N); e[i0:i1] = g; e[i0 - r:i0] = np.linspace(1, g, r); e[i1:i1 + r] = np.linspace(g, 1, r); return b * e[:, None]
fx, mus = wrap(fx), wrap(mus); mus = duck(mus, 8.47, 8.90, .45)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); b = np.where(np.abs(b) > .9, np.sign(b) * (.9 + .7 * np.tanh((np.abs(b) - .9) / .7)), b); sf.write(n + '.wav', b.astype(np.float32), SR, subtype='FLOAT')      # float file: peaks are rounded, not scaled down
