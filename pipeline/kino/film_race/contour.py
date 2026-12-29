import sys, numpy as np, soundfile as sf
def f0track(x,sr,hop=.02,w=.04):
    out=[]
    for a in range(0,len(x)-int(w*sr),int(hop*sr)):
        y=x[a:a+int(w*sr)]; y=y-y.mean(); e=np.sqrt(np.mean(y**2))
        if e<.02: out.append((0,e)); continue
        n=len(y); Y=np.fft.rfft(y*np.hanning(n),4*n); r=np.fft.irfft(np.abs(Y)**2)[:n]; r/=r[0]+1e-9; w0=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(n),4*n))**2)[:n]; w0/=w0[0]; r=r/np.maximum(w0,.05)
        lo,hi=int(sr/700),int(sr/110); k=lo+int(np.argmax(r[lo:hi])); out.append((sr/k if r[k]>.5 else 0,e))
    return out
def formants(y,sr):
    import scipy.signal as ss
    y=ss.resample_poly(y,1,int(sr/12000)); y=np.append(y[0],y[1:]-.95*y[:-1])*np.hamming(len(y)); p=14
    r=np.correlate(y,y,'full')[len(y)-1:][:p+1]; R=np.array([[r[abs(i-j)] for j in range(p)] for i in range(p)])+1e-6*np.eye(p)*(r[0]+1e-9); a=np.linalg.lstsq(R,r[1:],rcond=None)[0]; rt=np.roots(np.concatenate([[1],-a])); rt=rt[np.imag(rt)>0]; f=np.angle(rt)*12000/2/np.pi; bw=-np.log(np.abs(rt))*12000/np.pi; q=sorted(ff for ff,b in zip(f,bw) if b<500 and ff>150); return q[:3]
for f in sys.argv[1:]:
    x,sr=sf.read(f); x=x if x.ndim==1 else x.mean(1); t=f0track(x,sr)
    print(f.split('/')[-1],'pitch',' '.join(f'{int(p):3d}' if p else ' . ' for p,_ in t)); print('        level',' '.join(f'{int(e*100):3d}' for _,e in t))
    if '/5_' in f or '/9_' in f: print('        F1/F2',' '.join('/'.join(str(int(q)) for q in formants(x[int(a*sr):int((a+.05)*sr)],sr)[:2]) for a in np.arange(.02,len(x)/sr-.06,.06)))
