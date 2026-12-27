# several takes per line (short sentences vary a lot) -> takes/L_S.wav
import os, json, torch, torchaudio as ta
os.environ["TQDM_DISABLE"] = "1"; torch.set_num_threads(2); os.makedirs("takes", exist_ok=True)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu"); L = json.load(open("story.json"))["lines"]
for i, l in enumerate(L):
    for s in range(5):
        torch.manual_seed(1234 + i * 7 + s * 101)
        w = m.generate(l["text"], audio_prompt_path="ref_michael.wav", exaggeration=0.6 if s < 3 else 0.75, cfg_weight=0.4)
        ta.save(f"takes/{i}_{s}.wav", w, m.sr); print(i, s, round(w.shape[-1] / m.sr, 2), flush=True)
