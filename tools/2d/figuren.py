#!/usr/bin/env python3
# Setzt die Einzelbilder aus /tmp/f2d (siehe figuren.mjs) zu einem Bogen zusammen, mit Umriss und weichem Schatten. Aufruf: python3 tools/2d/figuren.py bild/figuren.webp
import sys,os,cv2,numpy as np
from PIL import Image
T=240                                  # Kantenlänge einer Kachel
def drauf(o,f,a):                      # Farbe f mit Deckkraft a unter das Bild o legen
    A=o[...,3]+a*(1-o[...,3]);c=(o[...,:3]*o[...,3:]+np.asarray(f,np.float32)*(a*(1-o[...,3]))[...,None])/np.maximum(A,1e-4)[...,None];return np.dstack([c,A])
def bild(n,weiss):
    x=cv2.cvtColor(cv2.imread(f'/tmp/f2d/{n}.png',cv2.IMREAD_UNCHANGED),cv2.COLOR_BGRA2RGBA).astype(np.float32)/255;a=x[...,3];g=a.shape[0];r=11 if weiss else 9
    rand=cv2.GaussianBlur(cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))),(0,0),1.4)
    o=drauf(x,(.045,.075,.065) if weiss else (.03,.045,.045),rand*(1 if weiss else .92))
    ys=np.nonzero(a.max(1)>.5)[0];fuss=ys[-1]-.045*g          # Schatten: das Bild flach nach rechts hinten gekippt
    M=np.float32([[1,-.30,.30*fuss+.012*g],[0,.27,fuss*(1-.27)+.012*g]]);s=cv2.GaussianBlur(cv2.warpAffine(a,M,(g,g)),(0,0),.018*g)*np.clip((g*.985-np.arange(g))/(g*.10),0,1)[None,:]
    w=np.zeros_like(a);cv2.ellipse(w,(int(np.nonzero(a[int(fuss)]>.5)[0].mean()),int(fuss+.016*g)),(int((a[int(fuss)]>.5).sum()*.55),int(.055*g)),0,0,360,1,-1);w=cv2.GaussianBlur(w,(0,0),.016*g)
    o=drauf(o,(.10,.05,.02),np.maximum(s*.34,w*.42));return cv2.resize(np.dstack([o[...,:3]*o[...,3:],o[...,3]]),(T,T),interpolation=cv2.INTER_AREA)
b=np.vstack([np.hstack([bild(c+t,c=='w') for t in'PRNQK']) for c in'wb']);b[...,:3]/=np.maximum(b[...,3:],1e-4);i=Image.fromarray((np.clip(b,0,1)*255+.5).astype(np.uint8),'RGBA');i.save(sys.argv[1],quality=86,method=6,alpha_quality=92);print(i.size,os.path.getsize(sys.argv[1]))
