import cv2,sys,numpy as np,os
# strips.py out w names... : one row per shot, N evenly spaced frames
out=sys.argv[1]; n=int(sys.argv[2]); w=int(sys.argv[3]); names=sys.argv[4:]
rows=[]
for nm in names:
    c=cv2.VideoCapture(f'anim/{nm}.mp4'); fr=[]
    while True:
        ok,f=c.read()
        if not ok: break
        fr.append(f)
    idx=np.linspace(0,len(fr)-1,n).round().astype(int)
    r=[]
    for i in idx:
        f=cv2.resize(fr[i],(w,int(w*16/9)),interpolation=cv2.INTER_AREA); cv2.putText(f,f'{nm} {i}',(3,12),cv2.FONT_HERSHEY_SIMPLEX,0.4,(0,0,0),3); cv2.putText(f,f'{nm} {i}',(3,12),cv2.FONT_HERSHEY_SIMPLEX,0.4,(255,255,255),1); r.append(f)
    rows.append(np.hstack(r))
cv2.imwrite(out,np.vstack(rows),[cv2.IMWRITE_JPEG_QUALITY,90])
