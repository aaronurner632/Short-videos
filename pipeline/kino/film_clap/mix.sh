#!/bin/bash
# voice + music + effects -> ton.wav (-14 LUFS, exact loop length); with pic.mp4 present -> final.mp4
set -e
cd "$(dirname "$0")"; D=$(python3 -c "import json;print(round((json.load(open('timeline.json'))['total']+1.75)*60)/60)")
MU=${MU:-0.34}; FX=${FX:-0.60}
ffmpeg -nostdin -y -loglevel error -i voice.wav -i music.wav -i sfx.wav -filter_complex "[0]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,acompressor=threshold=-21dB:ratio=2.6:attack=6:release=110:makeup=1.6,apad,asplit=2[vo][sc];[1]volume=$MU[mu];[mu][sc]sidechaincompress=threshold=0.035:ratio=5:attack=12:release=240[mud];[2]volume=$FX[fx];[vo][mud][fx]amix=inputs=3:normalize=0:duration=first[a]" -map "[a]" -t $D -ar 48000 -c:a pcm_f32le mix_raw.wav
python3 - <<'PY'
import subprocess,json,re
o=subprocess.run("ffmpeg -nostdin -hide_banner -i mix_raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null -",shell=True,capture_output=True,text=True).stderr
j=json.loads(o[o.rindex('{'):o.rindex('}')+1]); g=-14-float(j['input_i']); print('gemessen',j['input_i'],'LUFS, Spitze',j['input_tp'],'-> Verstaerkung %.1f dB'%g)
subprocess.run(f"ffmpeg -nostdin -y -loglevel error -i mix_raw.wav -af volume={g:.2f}dB,alimiter=limit=0.86:attack=3:release=60:level=disabled -ar 48000 -c:a pcm_s16le ton.wav",shell=True,check=True)
PY
ffmpeg -nostdin -hide_banner -i ton.wav -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | tail -3
if [ -f pic.mp4 ]; then ffmpeg -nostdin -y -loglevel error -i pic.mp4 -i ton.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t $D -movflags +faststart final.mp4; ffprobe -v error -show_entries format=duration,size -of csv=p=0 final.mp4; fi
