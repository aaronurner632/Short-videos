# Runs inside /home/claude/cb/venv (Chatterbox, human-sounding TTS). Writes cb_XX.wav per story line.
# Voice = clone of Kokoro am_michael ("Stimme A") from ref_michael.wav, so the voice stays the same but sounds human.
import os, json, re, torch, torchaudio as ta
os.environ["TQDM_DISABLE"] = "1"
torch.set_num_threads(os.cpu_count() or 2)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu")
lines = json.load(open("story.json"))["lines"]
only = os.environ.get("CB_ONLY")
for i, line in enumerate(lines):
    if only is not None and str(i) not in only.split(","): continue
    words = len(line["text"].split())
    for attempt in range(2):
        torch.manual_seed(1234 + i * 7 + attempt)
        w = m.generate(line["text"], audio_prompt_path="ref_michael.wav", exaggeration=0.6, cfg_weight=0.4)
        dur = w.shape[-1] / m.sr
        wps = words / max(dur, 0.1)
        if (1.0 if words <= 3 else 1.3 if words <= 5 else 1.6) <= wps <= 4.6:   # plausible natural pace -> no garbled/cut-off take
            break
        print(f"line {i}: odd pace {wps:.2f} w/s, retry", flush=True)
    if (1.0 if words <= 3 else 1.3 if words <= 5 else 1.6) <= wps <= 4.6:
        ta.save(f"cb_{i:02d}.wav", w, m.sr)
    print(f"line {i}: {dur:.2f}s {wps:.2f} w/s", flush=True)
