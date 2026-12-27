#!/usr/bin/env python3
# Holzbrett für das 2D-Spiel: gleiche Maserung, Farben und Rahmen wie im 3D-Spiel. Aufruf: python3 tools/2d/brett.py bild/brett.webp
import sys,os,numpy as np,cv2
from PIL import Image
G=1200;R=.16;D=2                      # Kantenlänge, Rahmen in Feldern, Überabtastung
hier=os.path.dirname(os.path.abspath(__file__));ma=np.asarray(Image.open(hier+'/../../3d/satz/maser.webp').convert('L'),np.float32)/255-.5
n=G*D;s=(6+2*R)/n;y,x=np.mgrid[0:n,0:n].astype(np.float32);X=(x+.5)*s-R;Y=(y+.5)*s-R      # Ort in Feldern, 0..6 = Spielfläche
lin=lambda h:np.array([(lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5)],np.float32)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def maser(u,v):h=ma.shape[0];return cv2.remap(ma,((u%1)*h).astype(np.float32),((v%1)*h).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
def holz(c,m,k):f=np.maximum(1+m*1.6,.05)[...,None];return c*f**(np.array([.62,.86,1.15],np.float32)*k)
sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
zx=np.clip(np.floor(X),0,5);zy=np.clip(np.floor(Y),0,5);dk=((zx+zy)%2)[...,None];los=(zx*.618+zy*.367)%1
m=maser(X*.205+zx*.618+zy*.253,Y*.15+zx*.367+zy*.741);feld=(holz(lin('#f0d9b5'),m,.40)*(1-dk)+holz(lin('#b58863'),m,.70)*dk)*(.965+.07*los)[...,None]
px=s*D;q=np.minimum(np.abs((X+.5)%1-.5),np.abs((Y+.5)%1-.5))/px;li=np.minimum(X%1,(Y)%1)/px
feld*=1+.13*(sm(.6,1.4,li)*(1-sm(2,3.4,li)))[...,None];feld+=(lin('#b58863')*.26-feld)*(1-sm(.3,1.1,q))[...,None]
# Rahmen: Bretter mit Gehrung, helle Einlage, zum Feld hin eine kleine Stufe mit Schatten
ax=np.abs(X-3);ay=np.abs(Y-3);r=np.maximum(ax,ay);la=ay>ax;u=np.where(la,X*.13+.3*np.sign(Y-3),Y*.13+.17*np.sign(X-3));v=np.where(la,Y,X)*.55
rahmen=holz(lin('#7a5532'),maser(v,u),.85);kante=np.abs(ax-ay)/px;rahmen*=(1-.45*(1-sm(.4,1.6,kante)))[...,None]
t=(r-3)/R;rahmen=rahmen+(np.array([.72,.50,.30],np.float32)-rahmen)*(1-sm(.085,.115,np.abs(t-.46)))[...,None]
licht=np.where(la,np.where(Y<3,1,-1),np.where(X<3,.7,-.7));rahmen*=(1+licht*(.22*sm(.70,1.,t)-.20*sm(.22,0,t)))[...,None];rahmen*=(1-.35*sm(.965,1.,t))[...,None]
b=np.where((r>3)[...,None],rahmen,feld);inn=np.minimum.reduce([X,Y*1.0]);b*=(1-.26*np.exp(-np.maximum(np.where(r<3,Y,9),0)*13)-.16*np.exp(-np.maximum(np.where(r<3,X,9),0)*13))[...,None]
b*=(1.055-.10*(X+Y)/12)[...,None]     # Licht von links oben
b=cv2.resize(b,(G,G),interpolation=cv2.INTER_AREA);i=np.clip(srgb(b)*255+np.random.default_rng(1).random(b.shape)-.5,0,255).astype(np.uint8);Image.fromarray(i).save(sys.argv[1],quality=int(sys.argv[2]) if len(sys.argv)>2 else 78,method=6);print(os.path.getsize(sys.argv[1]))
