# voice (new, uncut) + sfx cut like the picture + music running through -> ton.wav (-14 LUFS) -> final.mp4
import numpy as np, soundfile as sf, subprocess, json
SR=48000; D=10.0; N=int(D*SR)
def load(f):
    y=subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(y,np.float32).reshape(-1,2).copy()
seg=[tuple(round(float(v)*60)/60 for v in q.split('-')) for q in open('seg.txt').read().strip().split(',')]
fx=load('/home/claude/film_ny/sfx.wav'); mu=load('/home/claude/film_ny/music.wav'); vo=load('voice.wav')
out_fx=[]; 
for a,b in seg:
    s=fx[int(a*SR):int(b*SR)].copy(); f=int(.006*SR); s[:f]*=np.linspace(0,1,f)[:,None]; s[-f:]*=np.linspace(1,0,f)[:,None]; out_fx.append(s)
fxc=np.concatenate(out_fx)[:N]; fxc=np.pad(fxc,((0,N-len(fxc)),(0,0)))
m=mu[:N].copy(); m[-int(.25*SR):]*=np.linspace(1,0,int(.25*SR))[:,None]; m[:int(.03*SR)]*=np.linspace(0,1,int(.03*SR))[:,None]
v=np.pad(vo[:N],((0,max(0,N-len(vo))),(0,0)))[:N]
# duck music under voice
env=np.convolve(np.abs(v).mean(1),np.ones(2400)/2400,'same'); duck=1-0.55*np.clip(env/ (env.max()*0.25),0,1)
mix=v*1.0+m*0.30*duck[:,None]+fxc*0.55
sf.write('mix_raw.wav',mix,SR,subtype='FLOAT')
o=subprocess.run("ffmpeg -nostdin -hide_banner -i mix_raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null -",shell=True,capture_output=True,text=True).stderr
j=json.loads(o[o.rindex('{'):o.rindex('}')+1]); g=-14-float(j['input_i'])
subprocess.run(f"ffmpeg -nostdin -y -loglevel error -i mix_raw.wav -af volume={g:.2f}dB,alimiter=limit=0.86:attack=3:release=60:level=disabled -ar 48000 -c:a pcm_s16le ton.wav",shell=True,check=True)
subprocess.run("ffmpeg -nostdin -y -loglevel error -i pic.mp4 -i ton.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t 10.0 -movflags +faststart final.mp4",shell=True,check=True)
print('ok',j['input_i'])
