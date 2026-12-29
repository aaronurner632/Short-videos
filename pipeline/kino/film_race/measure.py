import soundfile as sf, numpy as np, glob, sys, json
SR=24000
L=json.load(open('story.json'))['lines']
for n in range(13):
    out=[]
    for s in range(5):
        try: x,sr=sf.read(f'takes/{n}_{s}.wav',dtype='float32')
        except Exception: continue
        if x.ndim>1: x=x.mean(1)
        x=x/(np.sqrt(np.mean(x**2))+1e-9)*.09; i=np.where(np.abs(x)>.012)[0]; d=(i[-1]-i[0])/SR
        # pitch by autocorrelation on voiced frames
        f0=[]; w=int(.04*SR)
        for a in range(i[0],i[-1]-w,int(.02*SR)):
            y=x[a:a+w]-np.mean(x[a:a+w]); 
            if np.sqrt(np.mean(y**2))<.04: continue
            r=np.correlate(y,y,'full')[w-1:]; lo,hi=int(SR/450),int(SR/80); k=lo+np.argmax(r[lo:hi]); 
            if r[k]>.45*r[0]: f0.append(SR/k)
        # inner pauses
        e=np.convolve(np.abs(x[i[0]:i[-1]]),np.ones(480)/480,'same'); q=e<.012; run=0; best=0
        for v in q: run=run+1 if v else 0; best=max(best,run)
        out.append(f'{s}: raw {d:.2f}s -> {d/1.556:.2f}s f0 {np.median(f0) if f0 else 0:.0f} spread {np.std(f0) if f0 else 0:.0f} pause {best/SR/1.556:.2f}')
    print(n,L[n]['text']); print('   '+'\n   '.join(out))
