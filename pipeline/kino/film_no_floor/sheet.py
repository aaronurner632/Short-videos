import cv2,sys,numpy as np
# sheet.py out cols w files...
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); ims=[]
for f in sys.argv[4:]:
    im=cv2.imread(f); 
    if im is None: print('missing',f); continue
    im=cv2.resize(im,(w,w*16//9),interpolation=cv2.INTER_AREA); s=f.split('/')[-1].replace('.jpg','').replace('s_',''); cv2.putText(im,s,(6,22),0,.6,(0,0,0),4); cv2.putText(im,s,(6,22),0,.6,(255,255,255),1); ims.append(im)
while len(ims)%cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]),[1,90])
