# speed voice.wav up by K (pitch-neutral) and scale timeline.json, so the 10-s rule fits
import json, subprocess, sys
K = float(sys.argv[1])
subprocess.run(["ffmpeg","-y","-loglevel","error","-i","voice.wav","-af",f"atempo={K}","voice_fit.wav"],check=True)
subprocess.run(["mv","voice_fit.wav","voice.wav"],check=True)
d = json.load(open("timeline.json")); d["total"] /= K
for l in d["lines"]:
    l["start"] /= K; l["end"] /= K
    for wd in l["words"]: wd[1] /= K; wd[2] /= K
json.dump(d, open("timeline.json","w"), indent=1); print("total", round(d["total"],3))
