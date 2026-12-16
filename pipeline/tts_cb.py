# Runs inside /home/claude/cb/venv. Chatterbox own (clean, human) voice. Lines are spoken in pairs
# so the delivery flows like one speaker telling a story. Writes cb_XX.wav per chunk + chunks.json.
import os, json, torch, torchaudio as ta
os.environ["TQDM_DISABLE"] = "1"
torch.set_num_threads(os.cpu_count() or 2)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu")
lines = json.load(open("story.json"))["lines"]
chunks = [list(range(i, min(i + 2, len(lines)))) for i in range(0, len(lines), 2)]
json.dump(chunks, open("chunks.json", "w"))
only = os.environ.get("CB_ONLY")
for c, idx in enumerate(chunks):
    if only is not None and str(c) not in only.split(","): continue
    text = " ".join(lines[i]["text"].strip() for i in idx)
    words = len(text.split()); ok = False
    for attempt in range(3):
        torch.manual_seed(42 + c * 11 + attempt)
        w = m.generate(text, exaggeration=0.5, cfg_weight=0.5, temperature=0.7)
        dur = w.shape[-1] / m.sr; wps = words / max(dur, 0.1)
        ok = 2.4 <= wps <= 4.8   # natural pace -> no garbled, cut-off or dragged take
        print(f"chunk {c}: {dur:.2f}s {wps:.2f} w/s {'ok' if ok else 'retry'}", flush=True)
        if ok: break
    if ok: ta.save(f"cb_{c:02d}.wav", w, m.sr)
