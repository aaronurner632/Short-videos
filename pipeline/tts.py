import json, os, re, random, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# Voice (Aaron 15.12.2026: flüssig, menschlich, clean): Chatterbox's own voice, lines spoken in pairs,
# only pitch-neutral speed-up (atempo), almost no processing. Fallback per chunk: Kokoro am_michael.
ATEMPO = 1.25
SPEED = ATEMPO
random.seed(7)
story = json.load(open("story.json"))
lines = story["lines"]; n = len(lines)
SR = 24000
KEEP = os.environ.get("KEEP_CB")  # KEEP_CB=1: reuse existing cb_XX.wav (only missing chunks are made: CB_ONLY=5 tts_cb.py)
if not KEEP:
    for f in os.listdir("."):
        if re.match(r"cb_\d\d\.wav$", f) or f == "chunks.json": os.remove(f)
py = "/home/claude/cb/venv/bin/python3"
if os.path.exists(py) and not os.environ.get("NO_CHATTERBOX") and not KEEP:
    subprocess.run([py, "tts_cb.py"], check=False)
chunks = json.load(open("chunks.json")) if os.path.exists("chunks.json") else [list(range(i, min(i + 2, n))) for i in range(0, n, 2)]
k = None


def load(f):
    x, sr = sf.read(f, dtype="float32")
    if x.ndim > 1: x = x.mean(axis=1)
    if sr != SR:
        subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", f, "-ar", str(SR), "tmp_rs.wav"], check=True)
        x, _ = sf.read("tmp_rs.wav", dtype="float32")
    return x


def weights(text):
    return [len(re.sub(r"[^A-Za-z0-9']", "", x)) + 2 + (4 if re.search(r"[.,!?]$", x) else 0) for x in text.split()]


parts, t, timeline, used = [], 0.0, [], []
for c, idx in enumerate(chunks):
    text = " ".join(lines[i]["text"].strip() for i in idx)
    if os.path.exists(f"cb_{c:02d}.wav"):
        s = load(f"cb_{c:02d}.wav"); used.append("cb")
    else:
        if k is None: k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
        s, _ = k.create(text, voice="am_michael", speed=1.0, lang="en-us"); s = s.astype(np.float32); used.append("kokoro")
    s = s / (np.sqrt(np.mean(s ** 2)) + 1e-9) * 0.09
    nz = np.where(np.abs(s) > 0.01)[0]
    s = s[max(nz[0] - 900, 0): min(nz[-1] + int(0.14 * SR), len(s))].copy()
    fi, fo = int(0.008 * SR), int(0.06 * SR)
    s[:fi] *= np.linspace(0, 1, fi); s[-fo:] *= np.linspace(1, 0, fo)
    dur = len(s) / SR
    # split chunk time over its lines/words by letter weights
    allw = [weights(lines[i]["text"]) for i in idx]; tot = sum(sum(w) for w in allw); acc = 0.0
    for i, w in zip(idx, allw):
        ls = t + dur * acc / tot; wt = []
        for word, ww in zip(lines[i]["text"].split(), w):
            a = t + dur * acc / tot; acc += ww; b = t + dur * acc / tot
            wt.append([word, a / SPEED, b / SPEED])
        timeline.append({"shot": lines[i]["shot"], "start": ls / SPEED, "end": (t + dur * acc / tot) / SPEED, "words": wt})
    parts.append(s); t += dur
    if c < len(chunks) - 1:
        gap = random.uniform(0.22, 0.34); parts.append(np.zeros(int(gap * SR), dtype=np.float32)); t += gap

sf.write("voice_raw.wav", np.clip(np.concatenate(parts), -0.99, 0.99), SR)
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", "voice_raw.wav", "-af",
                f"aresample=48000:resampler=soxr:precision=28,atempo={ATEMPO},highpass=f=70", "voice.wav"], check=True)
total = t / SPEED
json.dump({"total": total, "lines": timeline}, open("timeline.json", "w"), indent=1)
print("total seconds", round(total, 2), "| chunks chatterbox:", used.count("cb"), "kokoro:", used.count("kokoro"))
