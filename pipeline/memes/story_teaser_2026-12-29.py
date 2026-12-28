# Story teaser for the "3 extra screws" meme (TikTok Slot B Di 29.12.2026).
# Usage: python3 -I story_teaser_2026-12-29.py <final.mp4> <out_dir>
import os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
F, OUT = sys.argv[1], sys.argv[2]
W, H = 1080, 1920
img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
anton = '/usr/share/fonts/truetype/google-fonts/Anton-Regular.ttf'
if not os.path.exists(anton):
    anton = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
f = ImageFont.truetype(anton, 110); y = 760
for l in ['FULL VIDEO', 'ON MY PROFILE']:
    tw = d.textlength(l, font=f); d.text(((W - tw) / 2, y), l, font=f, fill='white', stroke_width=10, stroke_fill='black'); y += 150
ef = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109)
e = Image.new('RGBA', (160, 160), (0, 0, 0, 0)); ImageDraw.Draw(e).text((10, 10), '👆', font=ef, embedded_color=True)
e = e.crop(e.getbbox()).resize((150, 150)); img.alpha_composite(e, ((W - 150) // 2, y + 10))
ov = os.path.join(OUT, 'ov.png'); img.save(ov)
# 0-1.2 s normal (finished gift), 1.2-1.55 s (screw reveal, he starts to sink) in 4x slow motion, then freeze -> 9.0 s.
# Stops before his head hits the bench (1.75 s). Overlay in the last 3 s. Audio: original 0-1.45 s, then a ticking clock.
fc = ("[0:v]trim=0:1.2,setpts=PTS-STARTPTS[a];[0:v]trim=1.2:1.55,setpts=4*(PTS-STARTPTS)[b];"
      "[a][b]concat=n=2:v=1:a=0,fps=60,tpad=stop_mode=clone:stop_duration=8,trim=0:9.0,setpts=PTS-STARTPTS[v];"
      "[v][1:v]overlay=0:0:enable='gte(t,6.0)',format=yuv420p[o];"
      "[0:a]atrim=0:1.45,asetpts=PTS-STARTPTS,afade=t=out:st=1.25:d=0.2[a0];"
      "aevalsrc='0.5*sin(2*PI*2400*t)*exp(-mod(t,0.5)*90)':s=48000:d=7.55,aformat=channel_layouts=stereo[tk];"
      "[a0][tk]concat=n=2:v=0:a=1,atrim=0:9.0[ao]")
out = os.path.join(OUT, 'story.mp4')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', F, '-loop', '1', '-i', ov, '-filter_complex', fc, '-map', '[o]', '-map', '[ao]',
                '-t', '9.0', '-r', '60', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '192k',
                '-movflags', '+faststart', out], check=True)
print(out)
