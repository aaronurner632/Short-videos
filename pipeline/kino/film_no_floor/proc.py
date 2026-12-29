import subprocess, numpy as np, soundfile as sf, sys, os
SR=24000; ATEMPO,TAPE=1.265,1.23
def chain(x,out,atempo=ATEMPO,tape=TAPE):
    x=x/(np.sqrt(np.mean(x**2))+1e-9)*.09
    i=np.where(np.abs(x)>.012)[0]; x=x[max(i[0]-500,0):min(i[-1]+int(.12*SR),len(x))].copy(); f=int(.006*SR),int(.05*SR); x[:f[0]]*=np.linspace(0,1,f[0]); x[-f[1]:]*=np.linspace(1,0,f[1])
    r=out+'.raw.wav'; t=out+'.tape.wav'; sf.write(r,np.concatenate([x,np.zeros(int(.15*SR),np.float32)]),SR)
    subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i',r,'-af',f'asetrate={SR}*{tape},aresample=48000:resampler=soxr:precision=28',t],check=True)
    subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i',t,'-af',f'atempo={atempo},highpass=f=75,equalizer=f=180:t=q:w=1.0:g=2,deesser=i=0.3,acompressor=threshold=0.12:ratio=2.5:attack=8:release=120:makeup=1.6',out],check=True); os.remove(r); os.remove(t)
if __name__=='__main__':
    for n in range(10):
        for s in range(5):
            f=f'takes/{n}_{s}.wav'
            if not os.path.exists(f): continue
            x,sr=sf.read(f,dtype='float32'); x=x if x.ndim==1 else x.mean(1); chain(x,f'proc/{n}_{s}.wav')
