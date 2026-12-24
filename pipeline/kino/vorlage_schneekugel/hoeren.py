# python3 hoeren.py <datei> [w]  -> what Whisper understands (w = with word times). 1 thread, runs next to a render.
import sys,glob,subprocess,numpy as np
from faster_whisper import WhisperModel
d=(glob.glob('/root/.cache/huggingface/hub/models--Systran--faster-whisper-small.en/snapshots/*') or ['small.en'])[0]
a=np.frombuffer(subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
m=WhisperModel(d,device='cpu',compute_type='int8',cpu_threads=1)
s,_=m.transcribe(a,word_timestamps=len(sys.argv)>2)
for q in s: print(round(q.start,2),round(q.end,2),q.text,*([[(w.word.strip(),round(w.start,2)) for w in q.words]] if len(sys.argv)>2 else []))
