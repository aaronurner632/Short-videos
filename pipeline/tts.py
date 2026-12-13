import json, re, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

SPEED = 1.38
GAP = 0.40  # seconds of silence between lines (before tape speed-up)
k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
story = json.load(open("story.json"))

parts, t, timeline = [], 0.0, []
sr = 24000
for i, line in enumerate(story["lines"]):
    samples, sr = k.create(line["text"], voice="am_michael", speed=1.0, lang="en-us")
    # trim leading/trailing near-silence
    idx = np.where(np.abs(samples) > 0.01)[0]
    samples = samples[max(idx[0] - 600, 0): idx[-1] + 1200]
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
    gap = np.zeros(int(GAP * sr), dtype=samples.dtype); parts.append(gap); t += GAP

sf.write("voice_raw.wav", np.concatenate(parts), sr)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "voice_raw.wav", "-af",
                f"asetrate={sr}*{SPEED},aresample=48000", "voice.wav"], check=True)
total = t / SPEED
json.dump({"total": total, "lines": timeline}, open("timeline.json", "w"), indent=1)
print("total seconds", round(total, 2))
