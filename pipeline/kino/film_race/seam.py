import cv2, numpy as np
c=cv2.VideoCapture('final.mp4'); L=[]
while True:
    ok,f=c.read()
    if not ok: break
    L.append(cv2.resize(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),(270,480),interpolation=cv2.INTER_AREA).astype(np.float32))
L=np.array(L); print('Bilder',len(L)); d=np.abs(L[1:]-L[:-1]).mean((1,2))
print('Nahtstellen (Bild: Differenz, Nachbarn davor/danach)')
for k in range(48,len(L),48): print(k,'%.2f'%d[k-1],'%.2f %.2f'%(d[k-2],d[min(k,len(d)-1)]))
r=[(i+1,round(float(d[i]),2),round(float(max(d[i-1],d[min(i+1,len(d)-1)])),2)) for i in range(1,len(d)) if d[i]>2.2*max(d[i-1],d[min(i+1,len(d)-1)])+1.0]
print('Einzelne Spruenge:',r); print('stehende Bilder:',int((d<0.02).sum()), 'Min %.3f'%d.min())
