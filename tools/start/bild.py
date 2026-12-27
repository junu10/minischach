# EXR lesen und für den Bildschirm abstimmen
import numpy as np,OpenEXR,cv2,sys
def lies(p):
    f=OpenEXR.File(p,separate_channels=True);return {k.split('.',1)[-1]:np.asarray(v.pixels,np.float32) for t in f.parts for k,v in t.channels.items()}
def farbe(K):return np.dstack([K['Combined.'+c] for c in 'RGB'])
def neutral(c,bel=1.):                                   # Khronos Neutral wie im Spiel
    c=np.maximum(c*bel,0);x=c.min(2);off=np.where(x<.08,x-6.25*x*x,.04)[...,None];c=c-off;p=c.max(2,keepdims=True);s=.8-.04;d=1-s;n=1-d*d/(p+d-s);k=np.where(p<s,1.,n/np.maximum(p,1e-6));q=c*k;g=1-1/(.15*(p-n)+1);return np.where(p<s,q,q*(1-g)+n*g)
def srgb(c):c=np.clip(c,0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
if __name__=='__main__':
    B=[]
    for p in sys.argv[2:]:
        K=lies(p);B.append(srgb(neutral(farbe(K))))
    if '-v' in sys.argv:print(sorted(K))
    i=(np.hstack(B)*255+.5).astype(np.uint8)[...,::-1];cv2.imwrite(sys.argv[1],i)
