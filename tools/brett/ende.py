# Aufnahmen aus ende.mjs freistellen und für die Tafel am Ende speichern. ende.py <Ordner> <Ziel>
import sys,os,numpy as np,cv2
from PIL import Image
A,Z=sys.argv[1:3];F={}
def frei(n):
    s,g=[cv2.imread(f'{A}/ende_{n}_{k}.png')[...,::-1].astype(np.float32)/255 for k in 'sg'];d=(g-s).mean(2);H,W=d.shape
    Y,X=np.mgrid[0:H,0:W]/H;M=np.stack([np.ones_like(X),X,Y,X*Y,X*X,Y*Y],-1);rand=(X<.16)|(Y<.07)|(Y>.80);k=np.linalg.lstsq(M[rand][::97],d[rand][::97],rcond=None)[0];G=M@k   # der leere Tisch ist nicht überall gleich hell
    a=np.clip((1-d/G-.03)/.97,0,1);c=np.clip(s/np.maximum(a,1e-3)[...,None],0,1);schatten=(s.max(2)<.012)|(a<.02);c[schatten]=0;a[a<=.02]=0;a=np.where(schatten,cv2.GaussianBlur(a,(0,0),1.5),a);a[a>.985]=1
    return np.dstack([c,a])
for n in('w','b','draw'):F[n]=frei(n)
for n,f in F.items():
    y,x=np.where(f[...,3]>.9);print(n,'Figuren',x.min(),y.min(),x.max(),y.max())
x0,y0,x1,y1=min(np.where(f[...,3]>.9)[1].min() for f in F.values())-95,min(np.where(f[...,3]>.9)[0].min() for f in F.values())-30,max(np.where(f[...,3]>.9)[1].max() for f in F.values())+125,max(np.where(f[...,3]>.9)[0].max() for f in F.values())+60
print('Ausschnitt',x0,y0,x1-x0,y1-y0)
for n,f in F.items():
    o=y0-110 if n=='draw' else y0;a=f[o:o+y1-y0,x0:x1].copy();H,W=a.shape[:2];X,Y=np.meshgrid(np.arange(W),np.arange(H));r=np.clip(np.minimum.reduce([X,W-1-X,Y*3,H-1-Y])/70.,0,1);r=r*r*(3-2*r);a[...,3]*=np.where(a[...,3]>.9,1,r)   # Schatten läuft am Bildrand aus
    i=Image.fromarray((a*255+.5).astype(np.uint8));b=640;i=i.resize((b,round(H*b/W)),Image.LANCZOS);i.save(f'{Z}/ende_{n}.webp',quality=82,method=6,alpha_quality=80);print(n,i.size,os.path.getsize(f'{Z}/ende_{n}.webp')//1024,'KB')
