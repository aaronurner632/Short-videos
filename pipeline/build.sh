#!/usr/bin/env bash
# Voice -> frames -> subtitles -> own music (ducked) -> final.mp4   (run in /home/claude/vid after story.json + scene.html are written)
# SKIP_RENDER=1 bash build.sh  -> reuse existing frames/
set -e
cd /home/claude/vid
python3 tts.py
python3 subs.py
python3 music.py
if [ -z "$SKIP_RENDER" ]; then rm -rf frames && python3 render.py all 60 > render.log 2>&1; fi
D=$(python3 -c "import json;print(round(json.load(open('timeline.json'))['total']+1.2,2))")
# music quiet under the voice: base -18 dB, sidechain ducking while the voice speaks
ffmpeg -y -loglevel error -framerate 60 -i frames/f%05d.jpg -i voice.wav -i music.wav \
  -filter_complex "[0]scale=1080:1920:flags=lanczos,eq=brightness=0.035:contrast=1.04:saturation=1.12,vignette=angle=PI/5.5,ass=subs.ass:fontsdir=fonts,format=yuv420p[v];\
[1]aformat=channel_layouts=stereo,apad,asplit=2[vo][sc];[2]volume=0.13[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[duck];\
[vo][duck]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]" \
  -map "[v]" -map "[a]" -t $D -c:v libx264 -preset veryfast -crf 20 -r 60 -c:a aac -b:a 160k -movflags +faststart final.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 final.mp4
