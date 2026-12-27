# Music + sound effects for "Follow the ball" - everything synthesised here (own work, no samples). Exact 10.5 s loop.
# python3 audio.py -> music.wav, sfx.wav (48 kHz stereo)
import json, functools, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import soundfile as sf
SR = 48000; J = json.load(open('beats.json')); BT = J['BT']; SW = J['SWAPS']; D = J['D']; N = int(round(D * SR)); rng = np.random.default_rng(5); TAU = 2 * np.pi
mus = np.zeros((N + SR * 4, 2)); fx = np.zeros((N + SR * 4, 2)); wet = np.zeros((N + SR * 4, 2)); mwet = np.zeros((N + SR * 4, 2))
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
def whoosh(d, f0, f1, peak=0.5, q=0.8, sharp=2.2): t = np.linspace(0, 1, int(d * SR)); fc = np.interp(t, [0, peak, 1], [f0, f1, f0 * 0.7]); e = np.where(t < peak, (t / peak) ** sharp, ((1 - t) / (1 - peak)) ** 1.6); y = svf(noise(d), fc, q) * e; return y / (np.max(np.abs(y)) + 1e-9)
nrm = lambda y: y / (np.max(np.abs(y)) + 1e-9)
# ---------------- instruments
def pizz(f, d=.7, v=1.0, br=.5):
    n = int(d * SR); p = SR / f; P = int(p); x = np.zeros(n); b = lp(noise(P / SR + .001)[:P], 1500 + 5000 * br, 1); x[:P] = b / (np.max(np.abs(b)) + 1e-9); fr = p - P; g = .5 ** (1 / (f * .16))
    y = lfilter([1], np.concatenate([[1], np.zeros(P - 1), [-g * (.5 - .5 * fr), -g * (.5 + .5 * fr)]]), x); y = y * env(n, .001, .08); return v * nrm(y)
def bass(f, d=.42, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .45 * np.sin(TAU * 2 * f * t) * np.exp(-t * 9) + .15 * np.sin(TAU * 3 * f * t) * np.exp(-t * 16)) * np.exp(-t * 6) * env(len(t), .004, .08)
def marimba(f, d=.9, v=1.0): t = T(d); y = np.sin(TAU * f * t) * np.exp(-t * 7) + .32 * np.sin(TAU * f * 3.93 * t) * np.exp(-t * 22) + .1 * np.sin(TAU * f * 9.2 * t) * np.exp(-t * 48); c = bp(noise(.008), 900, 5000) * np.linspace(1, 0, int(.008 * SR)); y[:len(c)] += .22 * c; return v * y * np.minimum(1, t / .0012)
def shaker(d=.07, v=1.0): t = T(d); return v * .5 * hp(noise(d), 5200) * np.exp(-t * 52) * np.minimum(1, t / .006)
def snap(v=1.0): t = T(.12); return v * nrm(bp(noise(.12), 1300, 3600) * np.exp(-t * 70) + .5 * np.sin(TAU * 1900 * t) * np.exp(-t * 90))
def kick(v=1.0): t = T(.24); return v * np.sin(TAU * np.cumsum(46 + 100 * np.exp(-t * 42)) / SR) * np.exp(-t * 14)
def ting(f=2400, d=1.2, v=1.0): t = T(d); return v * (np.sin(TAU * f * t) + .5 * np.sin(TAU * f * 2.76 * t) * np.exp(-t * 6) + .25 * np.sin(TAU * f * 5.4 * t) * np.exp(-t * 12)) * np.exp(-t * 4.5) / 1.6
A4 = 440.0; NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(s): return A4 * 2 ** ((NOTE[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
B = D / 24                                      # 138.5 bpm, 24 beats = exact loop
# ================= music =================
# A + B: sneaky pizzicato walk, gets denser until the cups stop
walk = ['A2', 'E3', 'A2', 'C3', 'D3', 'E3', 'F3', 'E3', 'D3', 'G#2', 'A2', 'E3']
for i, n in enumerate(walk):
    t = i * B
    if t > SW[-1]['t1'] - .1: break
    M(t, bass(hz(n), .4), .36, 0, .04); M(t, pizz(hz(n) * 2, .5, 1, .3), .15, -.15, .12)
    if i % 2: M(t, snap(), .13, .2, .2)
    M(t, kick(), .30 if i % 2 == 0 else .16, 0, 0)
    M(t + .5 * B, pizz(hz({'A2': 'E4', 'E3': 'G#4', 'C3': 'E4', 'D3': 'F4', 'F3': 'A4', 'G#2': 'E4'}[n]), .4, 1, .45), .085, .25, .18)
t = 0.0
while t < SW[-1]['t1'] - .03:                    # shaker: 8ths -> 16ths -> faster
    k = t / SW[-1]['t1']; M(t, shaker(), .10 + .12 * k, .3 * np.sin(t * 9), .05); t += B * (.5 if t < 1.6 else .25 if t < 3.1 else .125 if t > 4.3 else .1667)
# every swap = next step of a rising scale (grab, put down)
sc = ['A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G#5', 'A5']
for k, s in enumerate(SW):
    M(s['t0'] + .01, marimba(hz(sc[k])), .30 + .012 * k, -.3 if s['front'] == 'R' else .3, .25); M(s['t1'] - .01, marimba(hz(sc[k]) * 1.5), .16 + .01 * k, .3 if s['front'] == 'R' else -.3, .25)
M(SW[-1]['t1'] - 1.99, nrm(svf(noise(2.0), np.geomspace(400, 6000, int(2.0 * SR)), .5) * np.linspace(0, 1, int(2.0 * SR)) ** 2.4), .10, 0, .2)
M(SW[-1]['t1'], marimba(hz('A3'), .5), .3, 0, .3); M(SW[-1]['t1'], kick(), .5, 0, .1)
# question: clock ticks, three rising notes, drum roll
for i, t in enumerate(np.arange(SW[-1]['t1'] + .21, BT['seen'] - .05, B / 2)): M(t, nrm(bp(noise(.03), 1800 if i % 2 else 2500, 5200) * np.exp(-T(.03) * 160)), .11, .15 * (-1) ** i, .1)
for t, n in zip(BT['num'], ('E5', 'A5', 'C6')): M(t, marimba(hz(n)), .27, 0, .3); M(t, marimba(hz(n) / 2), .13, 0, .2)
rl = BT['num'][2] + .16; re_ = BT['seen'] - .02; t = rl
while t < re_: k = (t - rl) / (re_ - rl); M(t, nrm(bp(noise(.05), 180, 3800) * np.exp(-T(.05) * 70)), .05 + .20 * k ** 1.5, 0, .12); t += .036
# reveal: bright C major + shimmer
for i, n in enumerate(('C5', 'E5', 'G5', 'C6')): M(BT['seen'] + i * .035, ting(hz(n) * 1.0, 1.3), .15, (i - 1.5) * .3, .4); M(BT['seen'] + i * .035, marimba(hz(n)), .20, (i - 1.5) * .3, .3)
M(BT['seen'], bass(hz('C3'), .6), .34, 0, .05); M(BT['seen'], kick(), .42, 0, 0); M(BT['seen'], nrm(hp(noise(.9), 6000) * np.exp(-T(.9) * 5)), .05, 0, .4)
# snatched! quick chromatic run up with the camera
for i, n in enumerate(('G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5')): M(BT['up'] + .02 + i * .042, marimba(hz(n), .4), .16, -.4 + .1 * i, .25)
M(BT['up'] + .40, marimba(hz('C6'), .6), .22, .2, .3)
# he notices: everything stops, then tiptoe bass under the voice
M(BT['freeze'] - .01, bass(hz('D#2'), .9), .40, 0, .15); M(BT['freeze'] - .01, pizz(hz('D#3'), .8, 1, .25), .22, 0, .25)
for i, (q, n) in enumerate(((20, 'A2'), (20.5, 'C3'), (21, 'E3'), (21.5, 'D#3'), (22, 'E3'))): M(q * B, pizz(hz(n), .5, 1, .35), .22, -.1, .15); M(q * B, bass(hz(n), .3), .20, 0, .03)
# pick-up into the loop
for q, n in ((22.75, 'B3'), (23, 'C4'), (23.25, 'D4'), (23.5, 'E4'), (23.75, 'G#4')): M(q * B, pizz(hz(n), .4, 1, .5), .17, .1, .2); M(q * B, marimba(hz(n) * 2, .4), .12, -.1, .25)
M(23.5 * B, nrm(hp(noise(.45), 5000) * np.linspace(0, 1, int(.45 * SR)) ** 3), .05, 0, .2)
# ================= sound effects =================
def thud(f=70, d=.35, v=1.0, n=.5): t = T(d); return v * (np.sin(TAU * np.cumsum(f * (1 + 1.6 * np.exp(-t * 38))) / SR) * np.exp(-t * 11) + n * lp(noise(d), 700) * np.exp(-t * 30))
def cup(v=1.0, f=620): t = T(.16); return v * nrm(np.sin(TAU * f * t) * np.exp(-t * 46) + .6 * np.sin(TAU * f * 2.37 * t) * np.exp(-t * 60) + .35 * np.sin(TAU * f * 4.1 * t) * np.exp(-t * 90) + .9 * bp(noise(.16), 500, 4200) * np.exp(-t * 95))   # hard plastic / enamel "tok"
def slide(d, v=1.0): t = np.linspace(0, 1, int(d * SR)); return v * nrm(bp(noise(d), 700, 3400) * np.sin(np.pi * t) ** .8 * (1 + .3 * np.sin(TAU * 31 * t * d)))
def pop(f=520, d=.07, v=1.0): t = T(d); return v * np.sin(TAU * np.cumsum(f * (1 + 1.4 * np.exp(-t * 60))) / SR) * np.exp(-t * 52)
def squeak(d=.2, f0=900, f1=1700, v=1.0): t = T(d) / d; f = f0 + (f1 - f0) * np.sin(np.pi * np.minimum(1, t * 1.15)) ** .7; ph = TAU * np.cumsum(f) / SR; y = np.sin(ph) + .55 * np.sin(2 * ph) + .4 * np.sin(3 * ph) + .2 * np.sin(4 * ph); return v * nrm((y + .25 * bp(noise(d), 2000, 7000)) * np.sin(np.pi * t) ** .55)
def crunch(d=.16, v=1.0): t = T(d); return v * nrm(bp(noise(d), 300, 3000) * np.exp(-t * 30) + .7 * lp(noise(d), 400) * np.exp(-t * 26))
def hum(d, f0, f1, v=1.0): # curious dog "mm?"
    t = T(d) / d; f = f0 * (f1 / f0) ** (t ** 1.6); ph = TAU * np.cumsum(f * (1 + .012 * np.sin(TAU * 7 * T(d)))) / SR; y = np.sin(ph) + .38 * np.sin(2 * ph) + .14 * np.sin(3 * ph); return v * nrm(lp(y, 2600) * env(len(t), .05, .09))
def bark(v=1.0): # small friendly "arf": harmonic burst through moving formants + breath
    d = .19; t = T(d); x = t / d; f = 430 + 330 * np.sin(np.pi * np.minimum(1, x * 1.3)) ** 1.2; ph = TAU * np.cumsum(f) / SR; src = sum(np.sin(k * ph + k) / k ** .75 for k in range(1, 16)) + .7 * noise(d)
    y = bp(src, 650, 1500) * 1.0 + .75 * bp(src, 1700, 3000) + .22 * bp(src, 3200, 5200); e = np.minimum(1, t / .012) * np.exp(-np.maximum(0, t - .06) * 21); return v * nrm(np.tanh(1.8 * nrm(y)) * e)
def tennis(vel, v=1.0): t = T(.13); return v * nrm(np.sin(TAU * np.cumsum(165 * (1 + .7 * np.exp(-t * 70))) / SR) * np.exp(-t * 30) + .55 * bp(noise(.13), 500, 2600) * np.exp(-t * 85))
def sniff(d=.1, v=1.0): t = np.linspace(0, 1, int(d * SR)); return v * nrm(bp(noise(d), 1500, 5200) * np.sin(np.pi * t ** .6))
def pant(d=.15, v=1.0, lo=900, hi=3300): t = np.linspace(0, 1, int(d * SR)); return v * nrm(bp(noise(d), lo, hi) * np.sin(np.pi * t) ** 1.3)
# hook: cup swings, slams down
F(BT['slam'] - .21, whoosh(.24, 500, 2600, .7), .30, -.2, .1); F(BT['slam'], cup(1, 480), .62, 0, .2); F(BT['slam'], thud(85, .3, 1, .5), .66, 0, .1); F(BT['slam'] + .05, cup(1, 700), .14, .3, .1); F(BT['slam'] + .075, cup(1, 760), .10, -.3, .1)
# swaps
for k, s in enumerate(SW):
    d = s['t1'] - s['t0']; p = -.35 if s['front'] == 'R' else .35; F(s['t0'], slide(d), .15, p, .05); F(s['t0'], slide(d), .13, -p, .05); F(s['t0'] + .02, whoosh(d, 500 + 60 * k, 2300 + 260 * k, .5), .26 + .012 * k, p * .6, .12)
    F(s['t1'] - .012, cup(1, 560 + 35 * k), .26, p, .1); F(s['t1'] + .006, cup(1, 640 + 35 * k), .20, -p, .1)
    if k + 1 < len(SW): g = SW[k + 1]['t0'] - s['t1']; F(s['t1'] + g * .85, pop(230 + 14 * k, .05), .16, p, .05)      # hand lands on the next cup
F(SW[-1]['t1'], thud(78, .3, 1, .4), .4, 0, .1)
# question: each cup hops
for i, t in enumerate(BT['num']): F(t - .01, pop(520 + 130 * i, .08), .34, (i - 1) * .5, .15); F(t + .17, cup(1, 560 + 60 * i), .30, (i - 1) * .5, .12)
# reveal
F(BT['lift'] + .0, whoosh(.24, 500, 2600, .6), .24, -.1, .1); F(BT['seen'], ting(2093, 1.0), .16, 0, .4)
# snout comes down, sniffs, chomps - and the ball squeaks
F(BT['bow'], whoosh(.36, 260, 1100, .8, .9), .34, 0, .1); F(BT['bow'] + .12, sniff(.085), .16, 0, .08); F(BT['bow'] + .225, sniff(.08), .18, 0, .08)
F(BT['chomp'] - .008, crunch(.16), .55, 0, .1); F(BT['chomp'], thud(105, .22, 1, .6), .5, 0, .08); F(BT['chomp'] + .012, squeak(.21, 850, 1750), .40, 0, .15)
F(BT['up'] + .02, whoosh(.42, 450, 3400, .55), .42, 0, .15)
for t, a in ((BT['chomp'] + .295, .20), (BT['chomp'] + .50, .15)): F(t, squeak(.12, 1000, 1550), a, 0, .12)
# frozen: ears flop, tail stops
F(BT['freeze'] - .02, pop(300, .1), .40, 0, .2); F(BT['freeze'] + .05, whoosh(.14, 700, 1900, .4), .10, .4, .1)
F(BT['paw'] + .02, whoosh(.26, 600, 1800, .5), .10, .4, .1)
F(BT['tilt'] + .02, hum(.30, 520, 1010), .0, 0, .2)
# mouth opens: ball drops, a little bark, happy panting
F(BT['drop'] - .01, pop(420, .09), .34, 0, .12); F(BT['drop'] + .075, bark(), .30, 0, .22)
for t, v in J['bounces']:
    F(t if t < D else t - D, tennis(v), .60 * min(1, (v / 2.5)) ** .8, 0, .12)
for i, t in enumerate((D - .40, D - .29, D - .18, D - .07)): F(t, pant(.085, 1, 900 if i % 2 else 1300, 3000 if i % 2 else 4000), .075, 0, .06)
# ---------------- reverb (own impulse response), tails wrap round to the start
def ir(d, dec, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * dec)[:, None]; x[:, 0] = bp(x[:, 0], lo, hi, 1); x[:, 1] = bp(x[:, 1], lo, hi, 1); return x / np.sqrt(np.sum(x ** 2) / 2)
def conv(b, h): return np.stack([fftconvolve(b[:, c], h[:, c])[:len(b)] for c in (0, 1)], 1)
fx += conv(wet, ir(1.2, 5.5, 250, 6500, 1)); mus += conv(mwet, ir(1.8, 3.8, 300, 7500, 2))
def wrap(b): o = b[:N].copy(); t = b[N:N + SR * 3]; o[:len(t)] += t * np.linspace(1, 0, len(t))[:, None]; return o
fx, mus = wrap(fx), wrap(mus)
for n, b in (('music', mus), ('sfx', fx)): print(n, 'peak', round(float(np.max(np.abs(b))), 3), 'rms', round(float(np.sqrt(np.mean(b ** 2))), 4)); sf.write(n + '.wav', (b / max(1, np.max(np.abs(b)) / .98)).astype(np.float32), SR, subtype='FLOAT')
