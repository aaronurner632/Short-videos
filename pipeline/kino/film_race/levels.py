# level of voice / music / effects inside the mix, per 0.25 s (dB); second table = what a phone speaker plays (>350 Hz)
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
v,_=sf.read('voice.wav'); m,_=sf.read('music.wav'); f,_=sf.read('sfx.wav'); t,_=sf.read('ton.wav'); m=m.mean(1)*.6; f=f.mean(1)*.72; t=t.mean(1); v=v*1.35
db=lambda x: 20*np.log10(np.sqrt(np.mean(x**2))+1e-6); h=lambda x: sosfilt(butter(4,350,'high',fs=48000,output='sos'),x); hv,hm,hf,ht=map(h,(v,m,f,t))
print('  t    voice music  sfx | mix     phone: voice music sfx | mix')
for i in range(40): a,b=int(i*.25*48000),int((i+1)*.25*48000); print('%5.2f %6.1f %6.1f %6.1f | %6.1f       %6.1f %6.1f %6.1f | %6.1f'%(i*.25,db(v[a:b]),db(m[a:b]),db(f[a:b]),db(t[a:b]),db(hv[a:b]),db(hm[a:b]),db(hf[a:b]),db(ht[a:b])))
