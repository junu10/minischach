# Kurze, trockene Holz-Klicks fuer Zug und Schlagen (selbst erzeugt)
import sys; sys.path.insert(0,'/home/claude/audio'); sys.path.insert(0,'.')
import numpy as np
from synth import SR, bp, lp, hp, save_wav
def hit(seed, base=1.0, bright=1.0, dur=0.13):
    q=np.random.default_rng(seed); n=int(SR*dur); t=np.arange(n)/SR; x=np.zeros(n)
    # Holzkoerper: stark gedaempfte Eigenschwingungen
    for f,a,d in [(235,.75,.022),(410,.9,.016),(690,.75,.011),(1120,.5*bright,.007),(1850,.32*bright,.0045),(2900,.18*bright,.003)]:
        x+=a*np.exp(-t/d)*np.sin(2*np.pi*f*base*q.uniform(.98,1.02)*t)
    nz=q.standard_normal(n)
    x+=bp(nz,500,3800)*np.exp(-t/.0035)*.9*bright   # Kontakt
    x+=lp(nz,420)*np.exp(-t/.014)*1.6                # Filz / Brett
    x*=np.minimum(1,t/.0006)
    return x
def fin(x,peak,path):
    x=lp(hp(x,90),6500); f=int(SR*.02); x[-f:]*=np.linspace(1,0,f)
    x=np.tanh(x/np.abs(x).max()*1.4); x=x/np.abs(x).max()*peak
    e=np.cumsum(x**2)/np.sum(x**2)
    X=np.abs(np.fft.rfft(x,65536))**2; fr=np.fft.rfftfreq(65536,1/SR)
    print(path,'%.0f ms, 95%% Energie nach %.0f ms, Schwerpunkt %.0f Hz'%(len(x)/SR*1e3,np.argmax(e>.95)/SR*1e3,(X*fr).sum()/X.sum()))
    save_wav(path,x)
o=sys.argv[1]
for i,b in enumerate((1.0,.96,1.04)): fin(hit(40+i,b),.8,f'{o}/place{i+1}.wav')
# Schlagen: zwei Kontakte dicht hintereinander, heller und kraeftiger
a=hit(51,1.25,1.5,.17); b=hit(52,.92,1.1,.13); s=int(SR*.034); a[s:s+len(b)]+=b[:len(a)-s]*1.15
fin(a,.92,f'{o}/capture.wav')
