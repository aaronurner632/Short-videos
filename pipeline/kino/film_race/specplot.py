import sys, numpy as np, soundfile as sf, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.signal import stft
fs=sys.argv[2:]; fig,ax=plt.subplots(len(fs),1,figsize=(15,3.6*len(fs)))
for a,f in zip(np.atleast_1d(ax),fs):
    x,sr=sf.read(f); x=x.mean(1) if x.ndim>1 else x; q,t,Z=stft(x,sr,nperseg=2048,noverlap=1536); a.pcolormesh(t,q,20*np.log10(np.abs(Z)+1e-6),vmin=-90,vmax=-20,cmap='magma',shading='auto'); a.set_yscale('log'); a.set_ylim(60,16000); a.set_title(f,fontsize=9); a.set_xticks(np.arange(0,10.5,.5))
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=70)
