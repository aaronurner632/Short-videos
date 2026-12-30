import sys,subprocess,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
x=np.frombuffer(subprocess.run(['ffmpeg','-nostdin','-v','error','-i',sys.argv[1],'-f','f32le','-ac','1','-ar','16000','-'],capture_output=True).stdout,np.float32)*.6
s,_=m.transcribe(x,word_timestamps=True,beam_size=5)
print(' '.join(f"{w.word.strip()}@{w.start:.2f}-{w.end:.2f}" for q in s for w in q.words))
# Energie-Taeler (Pausen) im gewuenschten Bereich
for a in sys.argv[2:]:
    t0,t1=map(float,a.split('-')); w=int(.02*16000); r=[(20*np.log10(np.sqrt(np.mean(x[int((t0+k*.02)*16000):int((t0+k*.02)*16000)+w]**2))+1e-9)) for k in range(int((t1-t0)/.02))]
    print(a,' '.join(f"{t0+k*.02:.2f}:{v:.0f}" for k,v in enumerate(r)))
