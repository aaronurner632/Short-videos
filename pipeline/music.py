# Original background music (procedurally composed, royalty-free, owned by the channel).
# Usage: python3 music.py  -> music.wav (length = timeline total + 1.2 s)
import json, numpy as np, soundfile as sf

SR = 48000
tl = json.load(open("timeline.json"))
D = tl["total"] + 1.2
N = int(D * SR); t = np.arange(N) / SR
out = np.zeros(N)
bpm = 92; beat = 60 / bpm
# mood switch: the shot named in story "turn" (fallback: 75 % of the video)
turn = next((l["start"] for l in tl["lines"] if l["shot"] in ("countup", "twist", "turn")), D * 0.75)

def note(f, start, dur, amp, kind="pluck"):
    s = int(start * SR); e = min(N, s + int(dur * SR))
    if s >= N: return
    tt = np.arange(e - s) / SR
    if kind == "pluck":
        w = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt) + 0.12 * np.sin(6 * np.pi * f * tt)) * np.exp(-tt * 3.2)
    else:  # pad
        w = sum(np.sin(2 * np.pi * f * (1 + d) * tt) for d in (-0.004, 0, 0.004)) / 3
        env = np.minimum(1, tt / 0.8) * np.minimum(1, (dur - tt) / 0.8)
        w *= np.clip(env, 0, 1)
    out[s:e] += amp * w

minor = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [261.63, 329.63, 392.0], [196.0, 246.94, 293.66]]  # Am F C G
major = [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]]  # C G Am F
bar = beat * 4; b = 0; time = 0.0
while time < D:
    prog = major if time >= turn else minor
    ch = prog[b % 4]
    for f in ch: note(f / 2, time, bar + 0.4, 0.05, "pad")
    for i in range(8):  # eighth-note arpeggio
        f = ch[i % 3] * (2 if i in (3, 7) else 1)
        note(f, time + i * beat / 2, beat * 1.2, 0.08 if time >= turn else 0.06)
    time += bar; b += 1
# soft heartbeat kick
k = 0.0
while k < D:
    s = int(k * SR); L = int(0.25 * SR)
    if s + L < N:
        tt = np.arange(L) / SR
        out[s:s + L] += 0.35 * np.sin(2 * np.pi * (55 + 60 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14)
    k += beat
# fade in/out, normalise
fade = np.minimum(1, t / 1.5) * np.minimum(1, (D - t) / 2.0)
out *= fade
out /= np.max(np.abs(out)) + 1e-9
out *= 0.8
sf.write("music.wav", np.stack([out, out], 1), SR)
print("music.wav", round(D, 2), "s, turn at", round(turn, 1))
