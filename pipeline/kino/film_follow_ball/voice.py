# chosen takes -> channel voice (tape 1.23 + atempo 1.265 like tts.py) -> placed on the 10.4 s track. Writes voice.wav, timeline.json, mouth.json
import json, subprocess, numpy as np, soundfile as sf
SR=24000; ATEMPO,TAPE=1.265,1.23; D=10.5; OUT=48000
# (take, cut from, cut to (raw seconds, None = trim by level), start in film, words)
SEG=[('0_2',None,None,0.04,'Follow the ball.'),('1_3',None,None,1.50,"Don't lose it!"),('2_0',None,None,5.00,'Okay... where is it?'),('4_3',0.0,0.74,7.84,'Wait.'),('4_3',0.74,None,8.24,'Since when am I a dog?')]
trk=np.zeros(int(D*OUT)); info=[]
for n,(tk,a,b,t0,txt) in enumerate(SEG):
    x,sr=sf.read(f'takes/{tk}.wav',dtype='float32'); assert sr==SR
    if x.ndim>1: x=x.mean(1)
    x=x/(np.sqrt(np.mean(x**2))+1e-9)*.09
    if a is not None: x=x[int(a*SR):(int(b*SR) if b else None)]
    i=np.where(np.abs(x)>.012)[0]; x=x[max(i[0]-500,0):min(i[-1]+int(.12*SR),len(x))].copy(); f=int(.006*SR),int(.05*SR); x[:f[0]]*=np.linspace(0,1,f[0]); x[-f[1]:]*=np.linspace(1,0,f[1])
    sf.write('v_raw.wav',np.concatenate([x,np.zeros(int(.15*SR),np.float32)]),SR)
    subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i','v_raw.wav','-af',f'asetrate={SR}*{TAPE},aresample=48000:resampler=soxr:precision=28','v_tape.wav'],check=True)
    subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i','v_tape.wav','-af',f'atempo={ATEMPO},highpass=f=75,equalizer=f=180:t=q:w=1.0:g=2,deesser=i=0.3,acompressor=threshold=0.12:ratio=2.5:attack=8:release=120:makeup=1.6',f'v_{n}.wav'],check=True)
    y,_=sf.read(f'v_{n}.wav'); y=y if y.ndim==1 else y.mean(1); nz=np.where(np.abs(y)>.01)[0]; y=y[:nz[-1]+int(.03*OUT)]; s=int(t0*OUT); e=min(len(trk),s+len(y)); trk[s:e]+=y[:e-s]; info.append((txt,t0,t0+nz[0]/OUT,t0+nz[-1]/OUT)); print(txt,'%.2f - %.2f'%(info[-1][2],info[-1][3]))
sf.write('voice.wav',trk.astype(np.float32),OUT,subtype='FLOAT')
# loudness envelope per frame for Leo's mouth
fr=int(OUT/60); env=np.array([np.sqrt(np.mean(trk[i*fr:(i+1)*fr]**2)) for i in range(int(D*60))]); env=np.convolve(env,[.25,.5,.25],'same'); env=np.clip(env/(np.percentile(env[env>1e-3],92)),0,1); json.dump([round(float(v),3) for v in env],open('mouth.json','w'))
json.dump({'segments':info},open('segments.json','w'),indent=1)
