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
img.save('/home/claude/meme26/ov.png')
F='/home/claude/meme26/out/meme-2026-12-26-jeans-button.mp4'
# 0-2.28 normal, then 1.6-2.28 slowed 3x (tension on the cork), then freeze -> 8.4 s; overlay last 3 s
fc=("[0:v]trim=0:2.28,setpts=PTS-STARTPTS[a];[0:v]trim=1.6:2.28,setpts=(PTS-STARTPTS)*3,fps=60[b];"
    "[a][b]concat=n=2:v=1:a=0,tpad=stop_mode=clone:stop_duration=5,trim=0:8.4,setpts=PTS-STARTPTS[v];"
    "[v][1:v]overlay=0:0:enable='gte(t,5.4)',format=yuv420p[o];"
    "[0:a]atrim=0:2.28,asetpts=PTS-STARTPTS,afade=t=out:st=2.0:d=0.28[x];[0:a]atrim=1.3:2.28,asetpts=PTS-STARTPTS,atempo=0.5,atempo=0.68,afade=t=out:st=2.4:d=0.5,volume=0.7[y];"
    "[x][y]concat=n=2:v=0:a=1,apad=whole_dur=8.4,atrim=0:8.4[ao]")
subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-loop','1','-i','/home/claude/meme26/ov.png','-filter_complex',fc,'-map','[o]','-map','[ao]','-t','8.4','-r','60','-c:v','libx264','-crf','18','-preset','veryfast','-c:a','aac','-b:a','192k','-movflags','+faststart','/home/claude/meme26/out/story.mp4'],check=True)
