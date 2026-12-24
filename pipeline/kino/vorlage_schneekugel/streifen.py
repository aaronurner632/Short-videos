# python3 streifen.py out.jpg anzahl breite shot1 shot2 …  -> eine Zeile pro fertig gerendertem Shot (plates/)
import cv2,sys,numpy as np
out=sys.argv[1]; cnt=int(sys.argv[2]); w=int(sys.argv[3]); rows=[]
for n in sys.argv[4:]:
    c=cv2.VideoCapture(f'plates/{n}.mp4'); N=int(c.get(7)); want=[round(i*(N-1)/(cnt-1)) for i in range(cnt)]; got={}; k=0
    while True:
        ok,f=c.read()
        if not ok: break
        if k in want:
            f=cv2.resize(f,(w,w*16//9),interpolation=cv2.INTER_AREA); t=f'{n} {k}'; cv2.putText(f,t,(5,20),0,.55,(0,0,0),4); cv2.putText(f,t,(5,20),0,.55,(255,255,255),1); got[k]=f
        k+=1
    rows.append(np.hstack([got[i] for i in want])); print(n,N)
cv2.imwrite(out,np.vstack(rows),[1,87])
