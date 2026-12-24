# Klaenge fuer Schach 3D (alles selbst berechnet)
import sys; sys.path[:0]=['/home/claude/audio','.']
import numpy as np
from synth import SR,lp,hp,bp,reverb_ir,apply_reverb,save_wav
r=np.random.default_rng(5); O=sys.argv[1]
cave=reverb_ir(2.2,1.7,21); room=reverb_ir(.8,.5,22)
T=lambda d:np.arange(int(SR*d))/SR
N=lambda n:r.standard_normal(n)
def put(L,ev):
    x=np.zeros(int(SR*L))
    for t0,y,g in ev:
        i=int(t0*SR); j=min(len(x),i+len(y)); x[i:j]+=y[:j-i]*g
    return x
def modes(d,ms):
    t=T(d); return sum(a*np.exp(-t/q)*np.sin(2*np.pi*f*t+r.uniform(0,6)) for f,a,q in ms)
def sub(d,f0,f1,k,dec):
    t=T(d); f=f1+(f0-f1)*np.exp(-t/k); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.minimum(1,t/.002)
def sweep_noise(d,f0,f1,w=.5,parts=40):
    n=int(SR*d); x=N(n); out=np.zeros(n); h=n//parts; win=np.hanning(2*h)
    for i in range(parts-1):
        c=f0*(f1/f0)**(i/parts); s=x[i*h:i*h+2*h]; out[i*h:i*h+2*h]+=bp(s,c*(1-w*.6),min(c*(1+w),15000))*win[:len(s)]
    return out
def fin(name,x,ir=None,wet=.2,peak=.8,drive=1.,top=7500):
    x=np.stack([x,x],1) if x.ndim==1 else x
    if ir is not None: x=apply_reverb(np.vstack([x,np.zeros((len(ir),2))]),wet,ir)
    x=lp(hp(x.T,28),top).T; x=x/np.abs(x).max(); x=np.tanh(x*drive)/np.tanh(drive)
    e=np.abs(x).max(1); k=np.nonzero(e>.0025)[0][-1]+200; x=x[:k]; f=min(len(x)//3,int(SR*.12)); x[-f:]*=np.linspace(1,0,f)[:,None]
    save_wav(f'{O}/{name}.wav',x*peak); print('%s %.2fs'%(name,len(x)/SR))
stone=lambda s=1:put(.4,[(0,modes(.3,[(150*s,1,.05),(265*s,.8,.035),(430*s,.6,.022),(810*s,.4,.012),(1500*s,.25,.007)]),1),(0,bp(N(int(SR*.03)),500,4000)*np.exp(-T(.03)/.005),.7),(0,lp(N(int(SR*.2)),300)*np.exp(-T(.2)/.03),2.2)])
fin('land',put(.6,[(0,stone(),1),(0,sub(.3,110,58,.04,.09),.9)]),room,.22,.75,1.5,5500)
fin('slam',put(1.6,[(0,stone(.75),1.1),(0,sub(1.2,140,38,.07,.35),1.9),(0,lp(N(int(SR*.6)),700)*np.exp(-T(.6)/.1),2.)]+[(r.uniform(.04,.4),stone(r.uniform(1.3,2.4)),r.uniform(.04,.13)) for _ in range(12)]),cave,.25,.95,2.2,5000)
t=T(.34); fin('slide',bp(N(len(t)),180,1500)*np.sin(np.pi*t/.34)**1.5*(1+.5*np.sin(2*np.pi*37*t)),room,.2,.3,1,3000)
fin('whoosh',sweep_noise(.5,250,1500)*np.sin(np.pi*T(.5)/.5)**1.3,room,.25,.5,1.2,4500)
t=T(.22); fin('select',(np.sin(2*np.pi*196*t)+.6*np.sin(2*np.pi*294*t)+.25*np.sin(2*np.pi*588*t))*np.exp(-t/.06)*np.minimum(1,t/.004),room,.25,.35)
t=T(.1); fin('ui',(np.sin(2*np.pi*165*t)+.4*np.sin(2*np.pi*330*t))*np.exp(-t/.025)*np.minimum(1,t/.002),room,.1,.35)
# Eis zerspringt: Knacks, viele Glassplitter, tiefer Schlag
gl=[]
for _ in range(75):
    f=r.uniform(900,3900); gl.append((abs(r.exponential(.13)),modes(.25,[(f,1,r.uniform(.01,.05)),(f*1.52,.6,.02),(f*2.31,.3,.01)]),r.uniform(.05,.32)))
fin('ice',put(1.5,[(0,bp(N(int(SR*.08)),700,6000)*np.exp(-T(.08)/.012),1.7),(0,sub(.6,170,52,.04,.15),1.4),(0,stone(1.5),.7)]+gl),cave,.22,.85,1.7,6500)
# Feuer explodiert: Druck, Grollen, Prasseln
n=int(SR*1.6); t=T(1.6); cr=np.zeros(n)
for _ in range(110):
    i=int(abs(r.exponential(.35))*SR); k=int(SR*.012)
    if i+k<n: cr[i:i+k]+=bp(N(k+40),900,5000)[:k]*np.exp(-np.arange(k)/90)*r.uniform(.1,.7)
fin('fire',put(1.8,[(0,sub(1.3,125,36,.09,.38),2.),(0,lp(N(n),520)*np.exp(-t/.28)*np.minimum(1,t/.004),3.2),(0,sweep_noise(1.2,1600,180)*np.exp(-T(1.2)/.3),1.5),(0,cr,.8),(0,stone(.8),.8)]),cave,.22,.92,2.4,5200)
# Dame laedt auf, Blitz
t=T(.5); f=70+190*(t/.5)**2; ph=2*np.pi*np.cumsum(f)/SR
fin('charge',(np.sign(np.sin(ph))*.4+np.sin(ph)+.5*np.sin(ph*1.5))*(t/.5)**1.4*(1+.4*np.sin(2*np.pi*(18+30*t)*t)),room,.2,.55,1.6,2600)
n=int(SR*.7); t=T(.7); g=np.repeat(r.random(n//160+1)>.45,160)[:n]
fin('bolt',put(1.2,[(0,bp(N(n),500,6500)*np.exp(-t/.07)*(g*.8+.2),2.4),(0,np.sign(np.sin(2*np.pi*(95+20*g)*t))*np.exp(-t/.12),.9),(.01,sub(.9,120,40,.06,.25),1.4)]),cave,.3,.8,2.2,6000)
# Koenig: Spannung, dann der grosse Knall
t=T(1.35); f=42*(1+1.2*(t/1.35)**2); ph=2*np.pi*np.cumsum(f)/SR
fin('doom',put(1.4,[(0,(np.sin(ph)+.6*np.sin(2*ph)+.3*np.sin(3.01*ph))*(t/1.35)**1.2,1.2),(0,lp(N(len(t)),500)*(t/1.35)**2,1.5)]+[(q,sub(.4,75,46,.05,.12),1.3) for q in (0,.36,.66,.9,1.08,1.21)]),room,.15,.8,1.6,2500)
n=int(SR*4); t=T(4)
fin('king',put(4.5,[(0,sub(3.6,150,27,.16,1.1),2.6),(0,lp(N(n),420)*np.exp(-t/.8)*np.minimum(1,t/.003),3.6),(0,bp(N(n),300,3500)*np.exp(-t/.12),2.),(0,sweep_noise(2.5,1400,90)*np.exp(-T(2.5)/.7),1.6)]+[(r.uniform(.15,2.2),stone(r.uniform(.6,1.6)),r.uniform(.1,.5)) for _ in range(26)]+[(a+.05,b,c*.4) for a,b,c in gl]),cave,.4,1.,2.8,5200)
def brass(m,d,a=.05):
    t=T(d); f=440*2**((m-69)/12); return sum(np.sin(2*np.pi*f*k*(1+o)*t+k)*np.exp(-k*.32)*(1-np.exp(-t*(16/k+2))) for k in range(1,12) for o in(-.0025,0,.0025))*np.minimum(1,t/a)*np.minimum(1,(d-t)/.25)
def bell(m,d=1.8):
    f=440*2**((m-69)/12); return modes(d,[(f,1,.7),(f*2,.4,.35),(f*2.76,.25,.2),(f*4.1,.1,.1)])
fin('promote',put(2.6,[(i*.085,bell(m),.8) for i,m in enumerate((50,57,62,66,69,74))]+[(0,sweep_noise(.9,200,1700)*np.sin(np.pi*T(.9)/.9),1.2),(.45,brass(50,1.4)+brass(57,1.4)+brass(62,1.4),.25),(.85,sub(.8,120,45,.06,.25),1.2)]),cave,.35,.75,1.3,5500)
fin('join',put(1.6,[(0,bell(57),.8),(.16,bell(64),.8)]),cave,.3,.5)
dr=lambda:sub(1.,130,46,.05,.3)
fin('win',put(5,[(0,dr(),1.6),(.5,dr(),1.2),(.75,dr(),1.3),(1.,dr(),2.),(2.,dr(),2.2)]+[(0,brass(m,.48),.3) for m in(38,50,57)]+[(.5,brass(m,.48),.3) for m in(41,53,57,60)]+[(1.,brass(m,.95),.3) for m in(43,55,59,62)]+[(2.,brass(m,2.6),.34) for m in(38,50,54,57,62)]),cave,.35,.85,1.6,4200)
fin('lose',put(4.6,[(0,dr(),1.4),(1.1,dr(),1.4),(2.2,dr(),1.9)]+[(0,brass(m,1.),.3) for m in(45,53,57)]+[(1.1,brass(m,1.),.3) for m in(43,50,55)]+[(2.2,brass(m,2.2),.34) for m in(38,45,50,53)]),cave,.4,.75,1.4,3000)
# Windiges Grollen als Schleife
L=12; n=int(SR*(L+1)); t=np.arange(n)/SR; a=np.stack([lp(N(n),170)*2.4+bp(N(n),260,620)*(.35+.3*np.sin(2*np.pi*t/6+p))+bp(N(n),700,1300)*(.08+.07*np.sin(2*np.pi*t/4+p)) for p in(0,2)],1)
f=SR; w=np.linspace(0,1,f)[:,None]; a[:f]=a[:f]*np.sqrt(w)+a[L*SR:]*np.sqrt(1-w); a=a[:L*SR]; save_wav(f'{O}/ambient.wav',a/np.abs(a).max()*.5)
