# chosen takes (already in the channel voice, proc.py) -> placed on the 10.0 s track. Writes voice.wav, mouth.json, segments.json
import json, numpy as np, soundfile as sf, subprocess
D=10.0; OUT=48000
# (take, from, to in the processed file, start in the film, words, gain, extra ffmpeg filter)
SEG=json.load(open('segs.json'))
trk=np.zeros(int(D*OUT)); info=[]
for n,(tk,a,b,t0,txt,g,flt) in enumerate(SEG):
    f=f'proc/{tk}.wav'
    if flt: subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i',f,'-af',(f'atrim={a}:{b},asetpts=PTS-STARTPTS,' if b else '')+flt,'v_x.wav'],check=True); y,_=sf.read('v_x.wav')
    else: y,_=sf.read(f); y=y[int(a*OUT):int(b*OUT) if b else None]
    y=(y if y.ndim==1 else y.mean(1)).copy(); q=int(.006*OUT),int(.035*OUT); y[:q[0]]*=np.linspace(0,1,q[0]); y[-q[1]:]*=np.linspace(1,0,q[1]); nz=np.where(np.abs(y)>.01)[0]; y=y[:nz[-1]+int(.03*OUT)]*g; s=int(t0*OUT); e=min(len(trk),s+len(y)); trk[s:e]+=y[:e-s]; info.append((txt,round(t0+nz[0]/OUT,3),round(t0+nz[-1]/OUT,3))); print(txt,'%.2f - %.2f'%(info[-1][1],info[-1][2]),'rms %.3f'%np.sqrt(np.mean(y**2)))
sf.write('voice.wav',trk.astype(np.float32),OUT,subtype='FLOAT')
fr=int(OUT/60); env=np.array([np.sqrt(np.mean(trk[i*fr:(i+1)*fr]**2)) for i in range(int(D*60))]); env=np.convolve(env,[.25,.5,.25],'same'); env=np.clip(env/(np.percentile(env[env>1e-3],92)),0,1); json.dump([round(float(v),3) for v in env],open('mouth.json','w'))
json.dump({'segments':info},open('segments.json','w'),indent=1)
