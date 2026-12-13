#!/usr/bin/env bash
# Voice -> frames -> subtitles -> final.mp4   (run in /home/claude/vid after story.json + scene.html are written)
set -e
cd /home/claude/vid
python3 tts.py
python3 subs.py
rm -rf frames && python3 render.py all 24 > render.log 2>&1
D=$(python3 -c "import json;print(round(json.load(open('timeline.json'))['total']+1.2,2))")
ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=color=brown:amplitude=0.25:d=$D" -f lavfi -i "sine=frequency=55:d=$D" \
  -filter_complex "[0]lowpass=f=500,volume=0.35[w];[1]volume=0.05,tremolo=f=0.2:d=0.6[dr];[w][dr]amix=inputs=2:normalize=0,afade=t=in:d=1,afade=t=out:st=$(python3 -c "print($D-1.5)"):d=1.5[a]" \
  -map "[a]" -ar 48000 amb.wav
ffmpeg -y -loglevel error -framerate 24 -i frames/f%05d.jpg -i voice.wav -i amb.wav \
  -filter_complex "[0]scale=1080:1920:flags=lanczos,vignette=angle=PI/4.2,ass=subs.ass:fontsdir=fonts,format=yuv420p[v];[1]apad[vo];[2]volume=0.5[am];[vo][am]amix=inputs=2:normalize=0:duration=shortest,alimiter=limit=0.95[a]" \
  -map "[v]" -map "[a]" -t $D -c:v libx264 -preset veryfast -crf 20 -r 24 -c:a aac -b:a 160k -movflags +faststart final.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 final.mp4
