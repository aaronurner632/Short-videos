# strip.py out.jpg w shot:t0:t1:step ...   (frames out of anim/<shot>.mp4, or plates with SRC=plates)
import cv2,sys,numpy as np,os
st={'hook':0,'human':1.6,'cat':2.4,'macro':3.6,'chase':4.8,'drag':6.2,'group':7.2,'last':8.0,'photo':8.4,'eye':8.8,'medal':9.4}; src=os.environ.get('SRC','anim'); out,w=sys.argv[1],int(sys.argv[2]); rows=[]
for a in sys.argv[3:]:
    n,t0,t1,dt=a.split(':'); t0,t1,dt=map(float,(t0,t1,dt)); c=cv2.VideoCapture(f'{src}/{n}.mp4'); fps=c.get(5); row=[]; t=t0
    while t<t1-1e-6:
        c.set(1,round((t-st[n])*fps)); ok,im=c.read()
        if ok: im=cv2.resize(im,(w,w*16//9),interpolation=cv2.INTER_AREA); cv2.putText(im,'%.2f'%t,(4,16),0,.45,(0,0,0),3); cv2.putText(im,'%.2f'%t,(4,16),0,.45,(255,255,255),1); row.append(im)
        t+=dt
    rows.append(np.hstack(row))
W=max(r.shape[1] for r in rows); cv2.imwrite(out,np.vstack([np.hstack([r,np.zeros((r.shape[0],W-r.shape[1],3),np.uint8)]) for r in rows]),[1,88])
