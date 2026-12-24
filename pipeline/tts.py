import json, os, re, random, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# Voice: Chatterbox (human prosody) cloning Kokoro am_michael ("Stimme A").
# Fallback per line: Kokoro am_michael. Aaron 16.12.2026: diese Stimme (Version 1), aber 1,1x schneller ->
# atempo 1.265 (=1.15*1.1, pitch-neutral) x tape 1.23 (pitch up) = ~1.56x of natural.
ATEMPO, TAPE = 1.265, 1.23
SPEED = ATEMPO * TAPE
random.seed(7)
k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
story = json.load(open("story.json"))
n = len(story["lines"])
SR = 24000

ref, _ = k.create("Honestly, I never thought this would happen to me. One second everything was normal, "
                  "and the next, my whole life changed. Let me tell you how it started.",
                  voice="am_michael", speed=1.0, lang="en-us")
sf.write("ref_michael.wav", ref, SR)
KEEP = os.environ.get("KEEP_CB")  # KEEP_CB=1: reuse existing cb_XX.wav (redo single lines with CB_ONLY=3,5 tts_cb.py)
if not KEEP:
    for f in os.listdir("."):
        if re.match(r"cb_\d\d\.wav$", f): os.remove(f)
py = "/home/claude/cb/venv/bin/python3"
if os.path.exists(py) and not os.environ.get("NO_CHATTERBOX") and not KEEP:
    subprocess.run([py, "tts_cb.py"], check=False)


def pause_after(text, last):
    if last: return 0.0
    t = text.rstrip()
    base = 0.55 if t.endswith(("...", "…")) else 0.42 if t.endswith("?") else 0.34 if t.endswith("!") else 0.16 if t.endswith(",") else 0.30
    return base * random.uniform(0.85, 1.2)


parts, t, timeline, used = [], 0.0, [], []
for i, line in enumerate(story["lines"]):
    f = f"cb_{i:02d}.wav"
    if os.path.exists(f):
        samples, sr = sf.read(f, dtype="float32")
        if sr != SR:
            subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", f, "-ar", str(SR), "tmp_rs.wav"], check=True)
            samples, sr = sf.read("tmp_rs.wav", dtype="float32")
        used.append("cb")
    else:
        samples, sr = k.create(line["text"], voice="am_michael", speed=1.15, lang="en-us")
        samples = samples.astype(np.float32); used.append("kokoro")
    if samples.ndim > 1: samples = samples.mean(axis=1)
    samples = samples / (np.sqrt(np.mean(samples ** 2)) + 1e-9) * 0.09   # equal loudness per line
    idx = np.where(np.abs(samples) > 0.01)[0]
    samples = samples[max(idx[0] - 900, 0): min(idx[-1] + int(0.14 * SR), len(samples))].copy()
    fi, fo = int(0.008 * SR), int(0.06 * SR)
    samples[:fi] *= np.linspace(0, 1, fi); samples[-fo:] *= np.linspace(1, 0, fo)
    dur = len(samples) / SR
    words = line["text"].split()
    w = [len(re.sub(r"[^A-Za-z0-9']", "", x)) + 2 + (4 if re.search(r"[.,!?]$", x) else 0) for x in words]
    tot = sum(w); acc = 0.0; wt = []
    for word, ww in zip(words, w):
        s = t + dur * acc / tot; acc += ww; e = t + dur * acc / tot
        wt.append([word, s / SPEED, e / SPEED])
    timeline.append({"shot": line["shot"], "start": t / SPEED, "end": (t + dur) / SPEED, "words": wt})
    parts.append(samples); t += dur
    gap = pause_after(line["text"], i == n - 1)
    if "gap" in line: gap = line["gap"] * SPEED   # exact pause (seconds in the finished video)
    parts.append(np.zeros(int(gap * SR), dtype=np.float32)); t += gap

sf.write("voice_raw.wav", np.clip(np.concatenate(parts), -0.99, 0.99), SR)
# two separate ffmpeg steps (a single chain with atempo+asetrate hangs)
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", "voice_raw.wav", "-af",
                f"asetrate={SR}*{TAPE},aresample=48000:resampler=soxr:precision=28", "voice_tape.wav"], check=True)
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", "voice_tape.wav", "-af",
                f"atempo={ATEMPO},highpass=f=75,equalizer=f=180:t=q:w=1.0:g=2,deesser=i=0.3,"
                "acompressor=threshold=0.12:ratio=2.5:attack=8:release=120:makeup=1.6", "voice.wav"], check=True)
total = t / SPEED
json.dump({"total": total, "lines": timeline}, open("timeline.json", "w"), indent=1)
print("total seconds", round(total, 2), "| lines chatterbox:", used.count("cb"), "kokoro:", used.count("kokoro"))
