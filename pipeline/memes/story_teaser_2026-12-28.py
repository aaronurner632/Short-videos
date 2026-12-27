# Story teaser for the Monday-alarm meme (TikTok Slot B Mo 28.12.2026). Usage: python3 -I story_teaser_2026-12-28.py
import subprocess
from PIL import Image, ImageDraw, ImageFont
W,H=1080,1920
img=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(img)
anton='/usr/share/fonts/truetype/google-fonts/Anton-Regular.ttf'
import os
if not os.path.exists(anton):
    anton='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
f=ImageFont.truetype(anton,110)
lines=['FULL VIDEO','ON MY PROFILE']
y=760
for l in lines:
    tw=d.textlength(l,font=f); d.text(((W-tw)/2,y),l,font=f,fill='white',stroke_width=10,stroke_fill='black'); y+=150
ef=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf',109)
e=Image.new('RGBA',(160,160),(0,0,0,0)); ImageDraw.Draw(e).text((10,10),'👆',font=ef,embedded_color=True)
e=e.crop(e.getbbox()).resize((150,150))
img.alpha_composite(e,((W-150)//2,y+10))
img.save('/tmp/claude-0/scratch/out/ov.png')
F='/tmp/claude-0/scratch/out/meme-2026-12-28-monday-alarm.mp4'
# 0-4.15 normal (sleep, alarm, hand slaps the clock), stops before the mom reveal; freeze -> 9.0 s; overlay last 3 s
fc=("[0:v]trim=0:4.15,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=5,trim=0:9.0,setpts=PTS-STARTPTS[v];"
    "[v][1:v]overlay=0:0:enable='gte(t,6.0)',format=yuv420p[o];"
    "[0:a]atrim=0:4.15,asetpts=PTS-STARTPTS,afade=t=out:st=3.9:d=0.25,apad=whole_dur=9.0,atrim=0:9.0[ao]")
subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-loop','1','-i','/tmp/claude-0/scratch/out/ov.png','-filter_complex',fc,'-map','[o]','-map','[ao]','-t','9.0','-r','60','-c:v','libx264','-crf','18','-preset','veryfast','-c:a','aac','-b:a','192k','-movflags','+faststart','/tmp/claude-0/scratch/out/story.mp4'],check=True)
