import sys,subprocess,numpy as np,glob
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
def load(f,af=None): return np.frombuffer(subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-i',f]+(['-af',af] if af else [])+['-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
for f in sys.argv[1:]:
    a=load(f); a=np.concatenate([np.zeros(4800,np.float32),a,np.zeros(8000,np.float32)])
    s,_=m.transcribe(a,word_timestamps=True,beam_size=5); s=list(s); nz=np.where(np.abs(a)>0.02)[0]
    print(f.split('/')[-1], 'sound %.2f-%.2f'%(nz[0]/16000-.3,nz[-1]/16000-.3) if len(nz) else '', '|', ' '.join(q.text.strip() for q in s), '|', [(w.word.strip(),round(w.start-.3,2),round(w.probability,2)) for q in s for w in q.words])
