# Logo aus dem Springer des Spiels: logo.py <springer.png mit Deckkraft> <Zielordner> [Art]
import sys,os,numpy as np,cv2
from PIL import Image
S=1024;G=np.float32
def wood(h,k,o,w,hh,massst):
    MA=cv2.imread(os.path.dirname(os.path.abspath(__file__))+'/../../3d/satz/maser.webp')[...,2].astype(G)/255-.5;lin=lambda h:np.array([(lambda x:x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5)])
    u,v=np.meshgrid(np.arange(w)*massst+o,np.arange(hh)*massst*.62+o*.7);m=cv2.remap(MA,(u%1024).astype(G),(v%1024).astype(G),1);c=lin(h)*np.power(np.maximum(1+m[...,None]*1.6,.05),np.array([.62,.86,1.15])*k);return np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def springer(p,hoehe):
    a=np.array(Image.open(p)).astype(G)/255;m=a[...,3]>.98;y,x=np.nonzero(m);R=170;y0,y1,x0,x1=max(0,y.min()-R),y.max()+R,max(0,x.min()-R),x.max()+R+120;a=a[y0:y1,x0:x1];f=hoehe/(y.max()-y.min());a=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC).clip(0,1)
    um,_=cv2.findContours(cv2.morphologyEx((a[...,3]>.86).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);voll=np.zeros(a.shape[:2],np.uint8);cv2.drawContours(voll,[max(um,key=cv2.contourArea)],-1,255,-1);voll=cv2.GaussianBlur(voll.astype(G)/255,(0,0),1.6);voll=np.clip((voll-.35)/.5,0,1);mitte=(((x.min()+x.max())/2-x0)*f,((y.min()+y.max())/2-y0)*f)
    c=a[...,:3];d=cv2.erode(c,cv2.getStructuringElement(2,(3,3)));d=cv2.GaussianBlur(d,(0,0),.8);dunkel=np.clip((c-d).mean(2)*3-.12,0,1)[...,None];c=c*(1-dunkel)+d*dunkel*.8          # Konturen kräftiger, damit man sie klein noch sieht
    k=int(round(hoehe*.013));aussen=cv2.GaussianBlur(cv2.dilate((voll>.5).astype(G),cv2.getStructuringElement(2,(2*k+1,2*k+1))),(0,0),1.2)
    return c,voll.clip(0,1),aussen.clip(0,1),a[...,3]*(voll<.5),mitte
def logo(p,art,gr_=.64):
    y,x=np.mgrid[0:S,0:S].astype(G);r=np.hypot(x-S*.46,y-S*.42)/S
    gr=lambda a,b,t:np.array([int(a[i:i+2],16) for i in(1,3,5)],G)/255*(1-t)+np.array([int(b[i:i+2],16) for i in(1,3,5)],G)/255*t
    if art=='gruen':b=gr('#15907a','#00362e',np.clip(r/.68,0,1)[...,None]**1.1)
    else:
        h,d=wood('#f0d9b5',.6,0,S,S,.55),wood('#b58863',.9,300,S,S,.55)
        if art=='feld':t=((x<S/2)!=(y<S/2))[...,None];b=np.where(t,h,d);b=np.where((np.minimum(abs(x-S/2),abs(y-S/2))<2.5)[...,None],np.array([.34,.22,.12],G),b)
        else:b=d
        b=b*(1.06-.42*np.clip(r/.75,0,1)[...,None]**1.6)
    c,v,au,sch,(mx,my)=springer(p,S*gr_);X,Y=int(S*.49-mx),int(S*.50-my);H,W=v.shape;ys,xs=slice(max(0,Y),min(S,Y+H)),slice(max(0,X),min(S,X+W));q=(slice(ys.start-Y,ys.stop-Y),slice(xs.start-X,xs.stop-X))
    t=b[ys,xs];t=t*(1-sch[q][...,None]*.9);t=t*(1-au[q][...,None])+np.array([.03,.10,.085],G)*au[q][...,None];b[ys,xs]=t*(1-v[q][...,None])+c[q]*v[q][...,None]
    return Image.fromarray((b.clip(0,1)*255+.5).astype(np.uint8))
if __name__=='__main__':
    i=logo(sys.argv[1],sys.argv[3] if len(sys.argv)>3 else 'feld')
    logo(sys.argv[1],'gruen',.92).resize((64,64),Image.LANCZOS).save(sys.argv[2]+'/reiter.png')   # kleines Bild im Browser-Reiter
    for n in(512,192,180):i.resize((n,n),Image.LANCZOS).save(f'{sys.argv[2]}/{n}.png')
