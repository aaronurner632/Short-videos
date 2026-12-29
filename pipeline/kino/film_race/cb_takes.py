import os, json, torch, torchaudio as ta
os.environ["TQDM_DISABLE"] = "1"; torch.set_num_threads(2); os.makedirs("takes", exist_ok=True)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu"); L = json.load(open("story.json"))["lines"]
for s in range(5):
    for i, l in enumerate(L):
        f = f"takes/{i}_{s}.wav"
        if os.path.exists(f): continue
        torch.manual_seed(777 + i * 7 + s * 101)
        w = m.generate(l["text"], audio_prompt_path="ref_michael.wav", exaggeration=[0.7, 0.9, 1.1, 0.8, 1.2][s], cfg_weight=[0.4, 0.35, 0.3, 0.4, 0.3][s])
        ta.save(f, w, m.sr); print(i, s, round(w.shape[-1] / m.sr, 2), flush=True)
print("DONE", flush=True)
