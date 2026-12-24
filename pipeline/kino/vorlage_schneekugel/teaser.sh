#!/bin/bash
# Story-Teaser: ./teaser.sh 0-2.6,9.75-16.1667  -> story.mp4 (voice + effects cut like the picture, music runs through)
set -e
cd "$(dirname "$0")"; SEG=$1; MU=${MU:-0.34}; FX=${FX:-0.60}
[ -n "$NOPIC" ] || node post.mjs teaser "$SEG"
python3 - "$SEG" "$MU" "$FX" <<'PY'
import subprocess,sys,json
seg=[tuple(round(float(v)*60)/60 for v in q.split('-')) for q in sys.argv[1].split(',')]; mu,fx=sys.argv[2:4]; D=sum(b-a for a,b in seg)
def cut(i,n): return ''.join(f"[{i}]atrim={a:.4f}:{b:.4f},asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st={b-a-0.012:.4f}:d=0.012[{n}{k}];" for k,(a,b) in enumerate(seg))+''.join(f"[{n}{k}]" for k in range(len(seg)))+f"concat=n={len(seg)}:v=0:a=1[{n}];"
f=("[0]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,acompressor=threshold=-21dB:ratio=2.6:attack=6:release=110:makeup=1.6,apad=whole_dur=60[v0];"+cut('v0','vo').replace('[v0]atrim','[v0]atrim')+cut('2','fx')).replace('[v0]atrim','[V]atrim')
n=len(seg); f=f.replace('[v0];','[v0];[v0]asplit=%d%s;'%(n,''.join(f'[V{k}]' for k in range(n))),1); 
for k in range(n): f=f.replace('[V]atrim',f'[V{k}]atrim',1)
f=f.replace('[2]atrim','[S]atrim'); f='[2]asplit=%d%s;'%(n,''.join(f'[S{k}]' for k in range(n)))+f
for k in range(n): f=f.replace('[S]atrim',f'[S{k}]atrim',1)
f+=f"[vo]asplit=2[va][sc];[1]atrim=0:{D:.4f},volume={mu},afade=t=out:st={D-0.35:.4f}:d=0.35[mu];[mu][sc]sidechaincompress=threshold=0.035:ratio=5:attack=12:release=240[mud];[fx]volume={fx}[fxx];[va][mud][fxx]amix=inputs=3:normalize=0:duration=first[a]"
subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i','voice.wav','-i','music.wav','-i','sfx.wav','-filter_complex',f,'-map','[a]','-t',f'{D:.4f}','-ar','48000','-c:a','pcm_f32le','/tmp/tz.wav'],check=True)
o=subprocess.run("ffmpeg -nostdin -hide_banner -i /tmp/tz.wav -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null -",shell=True,capture_output=True,text=True).stderr
j=json.loads(o[o.rindex('{'):o.rindex('}')+1]); g=-14-float(j['input_i']); print('Teaser',round(D,3),'s,',j['input_i'],'LUFS -> %.1f dB'%g)
subprocess.run(f"ffmpeg -nostdin -y -loglevel error -i /tmp/tz.wav -af volume={g:.2f}dB,alimiter=limit=0.86:attack=3:release=60:level=disabled -ar 48000 -c:a pcm_s16le teaser.wav",shell=True,check=True)
PY
[ -n "$NOPIC" ] || ffmpeg -nostdin -y -loglevel error -i teaser_pic.mp4 -i teaser.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart story.mp4
