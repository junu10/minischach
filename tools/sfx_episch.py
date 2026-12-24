# Epische Klaenge: Grundlage ist der Eis-gegen-Feuer-Satz, dazu Trommeln, Blech, Chor. Mitten betont, damit es am Handy wuchtig bleibt.
import sys; O=sys.argv[1]; exec(open('/home/claude/audio/sfx3d.py').read())
import wave
_e=open('/home/claude/audio/epic.py').read(); exec(_e[_e.index('def taiko'):_e.index('BPM=88')].replace('R.','r.'))
from pop import osc,env
from synth import mtof
def load(n):
    w=wave.open(f'{O}/{n}.wav'); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768.
def lay(L,ev):
    x=np.zeros((int(SR*L),2))
    for t0,y,g in ev:
        y=np.stack([y,y],1) if y.ndim==1 else y; i=int(t0*SR); j=min(len(x),i+len(y)); x[i:j]+=y[:j-i]*g
    return x
def grit(x,d): return np.tanh(x*d)/np.tanh(d)
def braam(m,d): # tiefer Blechstoss, wie im Kino
    t=T(d); f=440*2**((m-69)/12); y=0
    for det in(-.004,0,.0035):
        ph=2*np.pi*f*(1+det)*t; y=y+sum(np.sin(k*ph+k)*(k**-.75)*np.exp(-t*(.5+k*.13))*(1-np.exp(-t*45/k)) for k in range(1,22))
    return grit(y,1.1)*np.minimum(1,(d-t)/.3)
ice,fire,king,slam,bolt=[load(n) for n in('ice','fire','king','slam','bolt')]
norm=lambda x:x/np.abs(x).max()
tk=norm(taiko(1.)); tk2=norm(taiko(.7))
fin('breakw',lay(2.3,[(0,norm(ice),1.15),(0,norm(fire),.55),(0,tk,.8),(.0,norm(braam(38,1.3)),.28)]),None,0,.95,2.1,6500)
fin('breakb',lay(2.4,[(0,norm(fire),1.1),(0,norm(ice),.5),(0,tk,.8),(.0,norm(braam(33,1.4)),.32)]),None,0,.97,2.2,5800)
fin('slam',lay(2.2,[(0,norm(slam),1.),(0,tk,.7),(0,norm(fire),.25)]),None,0,.97,2.,5200)
fin('bolt',lay(1.9,[(0,norm(bolt),1.),(.02,norm(fire),.4),(0,tk2,.5)]),None,0,.95,4.5,6000)
fin('land',lay(.8,[(0,norm(load('land')),1.),(0,put(.3,[(0,stone(1.25),1)]),.35)]),None,0,.85,1.6,5600)
ch=choir([50,57,62,65],1.25); ch=ch[:int(SR*1.3)]; ch=ch*np.linspace(0,1,len(ch))**1.5
fin('doom',lay(1.45,[(0,norm(load('doom')),1.),(0,norm(ch),.4)]),None,0,.85,1.7,3200)
fin('king',lay(6,[(0,norm(king),1.),(0,norm(fire),.8),(0,norm(ice),.5),(0,norm(braam(26,3.6)),.7),(0,norm(braam(38,3.2)),.55),(.02,norm(choir([50,57,62,65],2.6)),.45),(.55,tk,.6),(1.1,tk,.8),(1.1,norm(braam(33,2.8)),.45)]),cave,.12,1.,2.6,5600)
dr=[(0,1),(.25,.5),(.5,.8),(.75,.5),(1.,1),(1.5,.8),(1.75,.6),(2.,1.2),(2.02,.8)]
fin('win',lay(6.5,[(a,tk,g*.75) for a,g in dr]+[(1.55+i*.055,tk2,.12+.05*i) for i in range(8)]+[(0,norm(sum(brass([m],.95) for m in(38,50,57,62))),.5),(1.,norm(sum(brass([m],.95) for m in(34,50,53,58))),.5),(2.,norm(sum(brass([m],3.4) for m in(38,50,54,57,62))),.75),(2.,norm(choir([50,54,57,62],3.2)),.6),(2.,norm(braam(26,3.)),.4)]),cave,.3,.9,1.6,4600)
fin('lose',lay(5.5,[(0,tk,.8),(1.1,tk,.8),(2.2,tk,1.),(0,norm(sum(brass([m],1.05) for m in(45,53,57))),.5),(1.1,norm(sum(brass([m],1.05) for m in(43,50,55))),.5),(2.2,norm(sum(brass([m],2.8) for m in(38,45,50,53))),.6),(2.2,norm(choir([45,50,53],2.6)),.5)]),cave,.35,.85,1.5,3400)
