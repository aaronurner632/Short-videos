# python3 pruefen.py final.mp4 [step]  -> check/bogen_XX.jpg: every <step> s + right after every cut
import cv2,sys,os,numpy as np
c=cv2.VideoCapture(sys.argv[1]); fps=c.get(5); N=int(c.get(7)); st=float(sys.argv[2]) if len(sys.argv)>2 else .25; os.makedirs('check',exist_ok=True); [os.remove('check/'+f) for f in os.listdir('check')]
t={}
for i in range(int(N/fps/st)+1): t.setdefault(min(N-1,round(i*st*fps)),'')
for n,f in (('human',96),('cat',144),('macro',216),('chase',288),('drag',372),('group',432),('last',480),('photo',504),('eye',528),('medal',564)): t[f+1]='nach '+n
t[N-1]='last'; ims=[]; k=0
while True:
    ok,f=c.read()
    if not ok: break
    if k in t:
        f=cv2.resize(f,(380,676),interpolation=cv2.INTER_AREA); s=f'{k/fps:.2f} {t[k]}'; cv2.rectangle(f,(0,656),(9*len(s)+10,676),(0,0,0),-1); cv2.putText(f,s,(4,671),0,.48,(0,255,255),1); ims.append(f)
    k+=1
print(k,'frames',len(ims),'Bilder')
for b in range(0,len(ims),10):
    r=ims[b:b+10]
    while len(r)<10: r.append(np.zeros_like(ims[0]))
    cv2.imwrite(f'check/bogen_{b//10+1:02d}.jpg',np.vstack([np.hstack(r[:5]),np.hstack(r[5:])]),[1,88])
