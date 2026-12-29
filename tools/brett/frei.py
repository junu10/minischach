# Aufnahmen aus frei.mjs freistellen: gleiches Bild vor Schwarz und vor Grau ergibt Deckkraft und Farbe, samt weichem Schatten. frei.py <Ordner> <Ziel>
import sys,os,numpy as np,cv2
from PIL import Image
A,Z=sys.argv[1:3]
def frei(n):
    s,g=[cv2.imread(f'{A}/{n}_{k}.png')[...,::-1].astype(np.float32)/255 for k in 'sg'];d=(g-s).mean(2);G=np.median(np.r_[d[:40].ravel(),d[-40:].ravel()]);a=np.clip((1-d/G-.03)/.97,0,1)
    c=np.clip(s/np.maximum(a,1e-3)[...,None],0,1);schatten=(s.max(2)<.012)|(a<.02);c[schatten]=0;a[~(a>.02)]=0;a=np.where(schatten,cv2.GaussianBlur(a,(0,0),1.5),a);a[a>.985]=1
    return Image.fromarray((np.dstack([c,a])*255+.5).astype(np.uint8))
def sichern(i,n,q,aq=80):i.save(f'{Z}/{n}.webp',quality=q,method=6,alpha_quality=aq);print(n,i.size,os.path.getsize(f'{Z}/{n}.webp')//1024,'KB')
def figuren(f,vor,wo,z=.84):
    for n,(x,y,w,h) in wo.items():
        a=np.array(f.crop((x,y,x+w,y+h))).astype(np.float32);H,W=a.shape[:2];X,Y=np.meshgrid(np.arange(W),np.arange(H));r=np.clip(np.minimum.reduce([X,W-1-X,Y,H-1-Y])/60.,0,1);r=r*r*(3-2*r);a[...,3]*=np.where(a[...,3]>230,1,r)   # Schatten läuft am Bildrand aus
        i=Image.fromarray(a.astype(np.uint8));sichern(i.resize((round(W*z),round(H*z)),Image.LANCZOS),vor+n,82)
def brett(n,klein):
    i=frei('brett_'+n).crop((216,230,1656,1640));sichern(i,'brett_'+n,80)
    if klein:k=i.crop((125,45,1315,1325));sichern(k.resize((390,420),Image.LANCZOS),'klein_'+klein,80)
if len(sys.argv)>3:   # nur die neuen Bretter und die Figuren für die Umwandlung
    for v in sys.argv[3].split(','):
        for s in 'wb':brett(('' if v=='6' else v+'_')+s,v if s=='w' else None)
    for s in 'wb':figuren(frei('wahl_'+s),f'wahl_{s}_',dict(q=(262,425,270,370),r=(905,425,270,370),b=(1308,425,270,370),n=(245,870,310,370)),.55)
    sys.exit()
f=frei('fig')
for n,(x,y,w,h) in dict(koenig_b=(270,420,360,400),koenig_w=(913,420,360,400),springer=(1310,440,370,400),bauer_w=(265,985,250,250),bauer_b=(715,985,280,250),dame=(1370,880,370,390)).items():
    a=np.array(f.crop((x,y,x+w,y+h))).astype(np.float32);H,W=a.shape[:2];X,Y=np.meshgrid(np.arange(W),np.arange(H));r=np.clip(np.minimum.reduce([X,W-1-X,Y,H-1-Y])/60.,0,1);r=r*r*(3-2*r);a[...,3]*=np.where(a[...,3]>230,1,r)   # Schatten läuft am Bildrand aus
    i=Image.fromarray(a.astype(np.uint8));sichern(i.resize((round(W*.84),round(H*.84)),Image.LANCZOS),'fig_'+n,82)
for n in('w','b'):sichern(frei('brett_'+n).crop((216,230,1656,1640)),'brett_'+n,80)
# Holz für die Knöpfe, gleiche Maserung und Farben wie das Brett
MA=cv2.imread(os.path.dirname(os.path.abspath(__file__))+'/../../3d/satz/maser.webp')[...,2].astype(np.float32)/255-.5
lin=lambda h:np.array([(lambda x:x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5)]);sr=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
for n,h,k,o in(('hell','#f0d9b5',.6,0),('dunkel','#b58863',.9,300)):
    u,v=np.meshgrid(np.arange(1000)*.42+o,np.arange(340)*.8+o*.7);m=cv2.remap(MA,(v%1024).astype(np.float32),(u%1024).astype(np.float32),1);c=lin(h)*np.power(np.maximum(1+m[...,None]*1.6,.05),np.array([.62,.86,1.15])*k);sichern(Image.fromarray((sr(c)*255).clip(0,255).astype(np.uint8)),'holz_'+n,86)
