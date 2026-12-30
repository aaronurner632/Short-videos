import cv2,numpy as np,sys
ims=[]
for nm in sys.argv[2:]:
    c=cv2.VideoCapture(f'plates/{nm}.mp4'); n=int(c.get(7))
    for f in np.linspace(0,n-1,int(sys.argv[1])).astype(int):
        c.set(1,f); ok,im=c.read(); ims.append(cv2.resize(im,(300,533)))
cv2.imwrite('stills/_p.jpg',np.hstack(ims))
