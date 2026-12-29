import os, json, torch, torchaudio as ta
os.environ["TQDM_DISABLE"] = "1"; torch.set_num_threads(2); os.makedirs("takes", exist_ok=True)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu"); L = {10: "Ouch! That really hurts!", 11: "Ow, ow, ow! That hurts!", 12: "Nooooooo!", 13: "Whoaaaaaaa!", 14: "Ouch! Oh no!", 15: "Not again! Nooooooo!"}
for s in range(5):
    for i, t in L.items():
        torch.manual_seed(4321 + i * 7 + s * 101)
        w = m.generate(t, audio_prompt_path="ref_michael.wav", exaggeration=[0.8, 0.9, 1.0, 1.1, 1.25][s], cfg_weight=[0.4, 0.35, 0.35, 0.3, 0.3][s])
        ta.save(f"takes/{i}_{s}.wav", w, m.sr); print(i, s, round(w.shape[-1] / m.sr, 2), flush=True)
print("DONE", flush=True)
