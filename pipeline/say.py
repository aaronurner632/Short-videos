import sys, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
voice, text_file, out = sys.argv[1], sys.argv[2], sys.argv[3]
text = open(text_file).read()
samples, sr = k.create(text, voice=voice, speed=1.0, lang="en-us")
sf.write(out, samples, sr)
print(out, sr, len(samples) / sr)
