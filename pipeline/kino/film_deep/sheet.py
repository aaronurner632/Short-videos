import cv2,sys,numpy as np,os
import os
D=os.path.dirname(os.path.abspath(__file__))+'/stills/'
names=sys.argv[2:]; cols=int(sys.argv[1]); ims=[]
for n in names:
    im=(lambda p: cv2.imread(p) if os.path.exists(p) else None)(D+n+'.jpg')
    if im is None: print('missing',n); continue
    cv2.putText(im,n,(8,22),0,0.55,(0,0,0),3); cv2.putText(im,n,(8,22),0,0.55,(255,255,255),1); ims.append(im)
h,w=ims[0].shape[:2]
while len(ims)%cols: ims.append(np.zeros((h,w,3),np.uint8))
out=os.environ.get('OUT','_sheet.jpg')
cv2.imwrite(D+out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]),[cv2.IMWRITE_JPEG_QUALITY,90])
