# python3 pruefen.py final.mp4  -> check/bogen_XX.jpg: every second, first 3 s every 0.5 s, right after every cut (time stamp + reason)
import cv2,json,sys,numpy as np
c=cv2.VideoCapture(sys.argv[1]); fps=c.get(5); N=int(c.get(7)); S=json.load(open('shots.json'))
t={}
for i in range(int(N/fps*4)+1): t.setdefault(min(N-1,round(i*fps/4)),'s')
for i in range(7): t.setdefault(round(i*.5*fps),'hook')
for s in S:
    for j in range(6): t[min(N-1,s['f0']+j)]=f"cut{j} "+s['name']
t[N-1]='last'; ims=[]; k=0
while True:
    ok,f=c.read()
    if not ok: break
    if k in t:
        f=cv2.resize(f,(300,533),interpolation=cv2.INTER_AREA); s=f'{k/fps:.2f} {t[k]}'; cv2.rectangle(f,(0,513),(9*len(s)+10,533),(0,0,0),-1); cv2.putText(f,s,(4,528),0,.48,(0,255,255),1); ims.append(f)
    k+=1
print(k,'frames',len(ims),'Bilder')
for b in range(0,len(ims),12):
    r=ims[b:b+12]
    while len(r)<12: r.append(np.zeros_like(ims[0]))
    cv2.imwrite(f'check/bogen_{b//12+1:02d}.jpg',np.vstack([np.hstack(r[:6]),np.hstack(r[6:])]),[1,88])
