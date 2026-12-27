#!/usr/bin/env python3
# Macht aus /tmp/spr (siehe springer.mjs) die Bilder der Startseite: Umriss, weicher Schatten, gemeinsamer Ausschnitt. Aufruf: python3 tools/start/springer.py 3d/start
import sys,os,cv2,numpy as np
from PIL import Image
Z=sys.argv[1];os.makedirs(Z,exist_ok=True);BR=720
def lade(n):
    i=cv2.cvtColor(cv2.imread(f'/tmp/spr/{n}.png',-1),cv2.COLOR_BGRA2RGBA).astype(np.float32)/255;i[...,:3]*=i[...,3:];return i # Farbe mal Deckkraft
def unter(o,f,a):                      # Farbe f mit Deckkraft a unter das Bild legen
    r=1-o[...,3];return np.dstack([o[...,:3]+np.asarray(f,np.float32)*(a*r)[...,None],o[...,3]+a*r])
for n in 'wb':
    v,d=lade(n),lade(n+'_draht');a=v[...,3];ys,xs=np.nonzero(a>.5);x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max();h=y1-y0
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11));rand=cv2.GaussianBlur(cv2.dilate(a,k),(0,0),1.0)
    v=unter(v,(.020,.060,.050) if n=='w' else (.70,.84,.79),rand*(1 if n=='w' else .95));d=unter(d,(.99,1,.96) if n=='w' else (.70,.88,.81),cv2.GaussianBlur(cv2.dilate(a,k[2:9,2:9]),(0,0),.9)*(1-np.clip(a*1.6,0,1)))
    b=np.nonzero(a[y1-int(.03*h)]>.5)[0];m,w=int(b.mean()),int(len(b)/2);s=np.zeros_like(a);cv2.ellipse(s,(m,y1-int(.025*h)),(int(w*1.05),int(.050*h)),0,0,360,1,-1);kern=cv2.GaussianBlur(s,(0,0),.016*h)
    M=np.float32([[1,-.55,.55*(y1-.03*h)],[0,.20,(y1-.03*h)*.80]]);lang=cv2.GaussianBlur(cv2.warpAffine(a,M,(a.shape[1],a.shape[0])),(0,0),.022*h);lang*=np.clip((x1+.085*h-np.arange(a.shape[1]))/(.16*h),0,1)[None,:];v=unter(v,(0,.05,.04),np.clip(kern*.62+lang*.30,0,.8))
    c=slice(y0-int(.03*h),y1+int(.085*h));e=slice(x0-int(.10*h),x1+int(.10*h))
    for i,z in((v,n),(d,n+'_draht')):
        i=i[c,e];i=cv2.resize(i,(BR,round(i.shape[0]*BR/i.shape[1])),interpolation=cv2.INTER_AREA);A=i[...,3:];o=np.dstack([i[...,:3]/np.maximum(A,1e-4),A]);q=f'{Z}/{z}.webp';Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8),'RGBA').save(q,quality=84,method=6,alpha_quality=90);print(q,i.shape[:2],os.path.getsize(q))
