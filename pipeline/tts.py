import json, re, random, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# Same voice (Kokoro am_michael, "Stimme A") and same overall pace (~1.38x),
# but split between model speed and tape speed-up so it sounds less robotic:
# less extreme pitch/formant shift, natural breath tails, varied pauses, warm "mic" sound.
MODEL_SPEED = 1.08            # Kokoro's own (pitch-neutral) speed
TAPE = 1.28                   # tape speed-up (pitch rises with it)  -> total ~1.38x
SPEED = TAPE                  # timeline divisor (model speed is already in the samples)
random.seed(7)
k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
story = json.load(open("story.json"))


def pause_after(text, last):
    if last:
        return 0.0
    t = text.rstrip()
    if t.endswith(("...", "…")):
        base = 0.55
    elif t.endswith("?"):
        base = 0.42
    elif t.endswith("!"):
        base = 0.34
    elif t.endswith(","):
        base = 0.16
    else:
        base = 0.30
    return base * random.uniform(0.85, 1.2)


parts, t, timeline = [], 0.0, []
sr = 24000
n = len(story["lines"])
for i, line in enumerate(story["lines"]):
    samples, sr = k.create(line["text"], voice="am_michael", speed=MODEL_SPEED, lang="en-us")
    samples = samples.astype(np.float32)
    # trim near-silence, but keep the natural breath/decay at the end (no hard cut)
    idx = np.where(np.abs(samples) > 0.008)[0]
    samples = samples[max(idx[0] - 900, 0): min(idx[-1] + int(0.14 * sr), len(samples))].copy()
    fi, fo = int(0.008 * sr), int(0.06 * sr)
    samples[:fi] *= np.linspace(0, 1, fi)
    samples[-fo:] *= np.linspace(1, 0, fo)
    dur = len(samples) / sr
    words = line["text"].split()
    # word timings proportional to letters (+ extra weight for punctuation pauses)
    w = [len(re.sub(r"[^A-Za-z0-9']", "", x)) + 2 + (4 if re.search(r"[.,!?]$", x) else 0) for x in words]
    tot = sum(w); acc = 0.0; wt = []
    for word, ww in zip(words, w):
        s = t + dur * acc / tot; acc += ww; e = t + dur * acc / tot
        wt.append([word, s / SPEED, e / SPEED])
    timeline.append({"shot": line["shot"], "start": t / SPEED, "end": (t + dur) / SPEED, "words": wt})
    parts.append(samples); t += dur
    gap = pause_after(line["text"], i == n - 1)
    parts.append(np.zeros(int(gap * sr), dtype=np.float32)); t += gap

sf.write("voice_raw.wav", np.concatenate(parts), sr)
# tape speed-up with high-quality resampler, then "real mic" chain:
# low cut, a bit of chest warmth, tame the synthetic 3-6 kHz fizz, soft de-ess,
# gentle compression and a very small room so it doesn't sound dry/digital.
chain = (f"asetrate={sr}*{TAPE},aresample=48000:resampler=soxr:precision=28,"
         "highpass=f=75,equalizer=f=180:t=q:w=1.0:g=2.5,equalizer=f=3800:t=q:w=1.4:g=-3,"
         "equalizer=f=7500:t=q:w=1.5:g=-2,deesser=i=0.35,"
         "acompressor=threshold=0.12:ratio=2.5:attack=8:release=120:makeup=1.6,"
         "aecho=0.9:0.5:23|37:0.10|0.06")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "voice_raw.wav", "-af", chain, "voice.wav"], check=True)
total = t / SPEED
json.dump({"total": total, "lines": timeline}, open("timeline.json", "w"), indent=1)
print("total seconds", round(total, 2))
