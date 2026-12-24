# New fast hook (0 - 2.333 s) for eyes-lie-3-times: montage of all 3 illusions with number stamps.
import sys, math, numpy as np
from PIL import Image, ImageDraw
import illusion as I
FPS=60; N=140   # frames 0..139 replaced (squares start at frame 140)
def zoom(card, z, cx=0.5, cy=0.5):
    if z<=1.0001: return card
    h,w=card.shape[:2]; cw,ch=int(w/z),int(h/z); x=int((w-cw)*cx); y=int((h-ch)*cy)
    return np.asarray(Image.fromarray(card[y:y+ch,x:x+cw].astype(np.uint8)).resize((w,h),Image.BILINEAR)).astype(np.float32)
def stamp(d, num, k):
    # number slams in: big -> normal
    sz=int(520*(1.6-0.6*I.ease(k/0.25)))
    I.text(d,(I.CX+0,I.CY+0),num,sz,fill=(255,214,0),stroke=22)
SEG=[(0,40,'sq'),(40,80,'dot'),(80,112,'sp'),(112,140,'all')]
def frame(i):
    t=i/FPS
    F=np.empty((I.H,I.W,3),np.float32); F[:]=I.BG
    for a,b,kind in SEG:
        if a<=i<b: lt=(i-a)/FPS; break
    sh=int(14*math.sin(i*2.3)*max(0,1-lt/0.3))   # shake after each cut
    if kind=='sq':
        card=zoom(I.squares(0),1.0+0.35*(1-I.ease(lt/0.6)))
        num='1'
    elif kind=='dot':
        card=zoom(I.dot(I.NEG,t),1.0+0.35*(1-I.ease(lt/0.6)))
        num='2'
    elif kind=='sp':
        card=zoom(I.spiral(t*18.0),1.0+0.5*I.ease(lt/0.5))
        num='3'
    else:
        card=zoom(I.spiral(t*18.0),1.5+1.2*I.ease(lt/0.45))
        num=None
    old=(I.CX,I.CY); I.CX=old[0]+sh; I.CY=old[1]-abs(sh)//2
    I.paste_card(F,card)
    I.CX,I.CY=old
    fl=0 if kind=="sq" else max(0,1-lt/0.12)   # white flash on each cut (not on frame 0)
    if fl>0: F[:1400]=F[:1400]*(1-0.7*fl)+255*0.7*fl
    im=Image.fromarray(np.clip(F,0,255).astype(np.uint8)); d=ImageDraw.Draw(im)
    if num: stamp(d,num,lt)
    else:
        k=I.ease(lt/0.2)
        I.text(d,(540,I.CY),"LOOK!",int(300*(1.5-0.5*k)),fill=(230,30,40),stroke=20)
    I.text(d,(540,168),"3 ILLUSIONS",104,stroke=11)
    I.text(d,(540,276),"YOUR EYES WILL LIE",104,fill=(255,214,0),stroke=12)
    return im
if __name__=='__main__':
    if sys.argv[1]=='stills':
        for a in sys.argv[2:]: frame(int(a)).save(f'h_{int(a):03d}.png')
    else:
        for i in range(N):
            im=frame(i)
            orig=Image.open(f'orig/f{i+1:04d}.png').convert('RGB')
            im.paste(orig.crop((0,1400,1080,1920)),(0,1400))   # keep original subtitles band
            im.save(f'new/f{i+1:04d}.png')
