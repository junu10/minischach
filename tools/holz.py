#!/usr/bin/env python3
# Maserung für das Brett: eigenes, nahtlos kachelbares Graustufenbild (Mittelwert 128). Die Farben kommen erst im Programm dazu.
# Aufruf: python3 tools/holz.py 3d/satz/maser.webp
import sys, numpy as np
from PIL import Image
n=1024; r=np.random.default_rng(11)
fy,fx=np.meshgrid(np.fft.fftfreq(n),np.fft.fftfreq(n),indexing='ij')
def rausch(lx,ly,p=1.0):            # periodisches Rauschen, lx/ly: Länge der Flecken quer und längs zur Faser in Bildpunkten
    f=np.exp(-2*(np.pi**2)*((fx*lx)**2+(fy*ly)**2)*p); a=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*f).real
    return (a-a.mean())/a.std()
x=np.arange(n)[None,:]/n
lauf=rausch(80,360)*.34+rausch(26,220)*.10          # sanfte Wellen im Faserverlauf
ph=(x*20+lauf)%1                                    # Jahresringe: langsam dunkler, dann schnell wieder hell
ring=np.where(ph<.80,ph/.80,(1-ph)/.20); ring=ring**1.7
staerke=np.clip(.62+.30*rausch(60,260),.12,1.2)
faser=rausch(1.1,60)*.62+rausch(2.4,130)*.38        # feine Fasern
wolke=rausch(120,300)                               # ganz weiche Hell-Dunkel-Verläufe
pore=np.clip(rausch(.75,9)-1.55,0,1.4)*(.35+.65*ring)  # kurze dunkle Poren, vor allem im dunklen Teil der Ringe
h=-(ring-ring.mean())*staerke*.62+faser*.115+wolke*.085-pore*.40
h-=h.mean(); h/=np.abs(h).max()*.80; g=np.clip(128+127*h,0,255).astype(np.uint8)
print('Mittel',g.mean().round(1),'Streuung',g.std().round(1))
Image.fromarray(g).convert('RGB').save(sys.argv[1],quality=74,method=6)
