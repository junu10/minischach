import sys; sys.path.insert(0,'/home/claude/audio')
from pop import *
def taiko(big=1.0):
    n=int(SR*1.2); t=np.arange(n)/SR
    f=55+70*np.exp(-t/0.05); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/(0.35+0.3*big))
    nz=lp(R.standard_normal(n),350)*np.exp(-t/0.06)*1.5
    sk=bp(R.standard_normal(n),300,1500)*np.exp(-t/0.015)*0.6
    return np.tanh((x+nz+sk)*1.4*big)
def stringnote(m,dur,cut=1400,a=0.01,r=0.12):
    n=int(SR*(dur+r*3)); t=np.arange(n)/SR; f=mtof(m)*(1+0.003*np.sin(2*np.pi*5.5*t))
    x=sum(osc(f*2**(d/1200),'saw',cut,0.2,40) for d in (-7,0,7))/3
    return x*env(n,a,0.3,0.85,r,dur)
def brass(ms,dur):
    n=int(SR*(dur+0.4)); t=np.arange(n)/SR; out=np.zeros(n)
    cut=350+1300*(1-np.exp(-t/0.25))
    for m in ms:
        f=mtof(m)*(1+0.004*np.sin(2*np.pi*5*t)*np.minimum(1,t/0.6))
        out+=sum(osc(f*2**(d/1200),'saw',cut,0.5,40) for d in (-6,0,6))/3
    return np.tanh(out/len(ms)*env(n,0.09,0.6,0.85,0.25,dur)*1.6)
FORM=[(800,1.0,90),(1150,0.6,110),(2600,0.15,170)]  # Vokal "ah", obere Formanten leise
def choir(ms,dur):
    n=int(SR*(dur+1.0)); t=np.arange(n)/SR; out=np.zeros(n)
    for m in ms:
        for v in range(3):
            f0=mtof(m)*2**(R.uniform(-8,8)/1200); f=f0*(1+0.005*np.sin(2*np.pi*(5+v*0.4)*t+v))
            ph=2*np.pi*np.cumsum(f)/SR
            for k in range(1,int(3500/f0)+1):
                fk=k*f0; g=sum(a/(1+((fk-c)/bw)**2) for c,a,bw in FORM)
                out+=g/k**0.6*np.sin(k*ph)
    e=env(n,0.6,1,1,0.8,dur)
    return out*e/(len(ms)*3)*0.6
BPM=88; s=Song(BPM,16)
# d-Moll: Dm Bb F C | Dm Bb Gm A
prog=[(38,[50,53,57]),(34,[50,53,58]),(41,[48,53,57]),(36,[48,52,55]),(38,[50,53,57]),(34,[50,53,58]),(43,[50,55,58]),(45,[49,52,57])]
mel=[[(62,0,1.5),(65,1.5,.5),(69,2,2)],[(70,0,1),(69,1,1),(65,2,2)],[(69,0,1.5),(72,1.5,.5),(69,2,1),(67,3,1)],[(64,0,3),(None,3,1)],
     [(62,0,1),(65,1,1),(69,2,1),(74,3,1)],[(74,0,1.5),(72,1.5,.5),(70,2,2)],[(70,0,1),(69,1,1),(67,2,1),(65,3,1)],[(64,0,2),(61,2,1),(64,3,1)]]
for bar in range(16):
    root,ch=prog[bar%8]
    # Streicher-Ostinato (16tel) in tiefer Lage
    for e in range(16):
        m=root+[0,12,7,12][e%4]
        s.add('music',stringnote(m,s.bt*0.22,900+bar*60,0.004,0.05),s.T(bar,e/4),0.42+0.15*(e%4==0),-0.3)
    s.add('bass',np.sin(2*np.pi*mtof(root-12)*np.arange(int(SR*4*s.bt))/SR)*env(int(SR*4*s.bt),0.05,1,1,0.2,4*s.bt*0.95),s.T(bar,0),0.5 if bar>=4 else 0.25)
    s.add('music',choir(ch,4*s.bt),s.T(bar,0),0.6 if bar<8 else 1.0,0.2)
    if bar>=4:
        for k,v in ((0,1.0),(1.5,0.6),(2,0.85),(3,0.5),(3.5,0.6)):
            s.add('drums',taiko(1.0 if v>0.8 else 0.6),s.T(bar,k),v,R.uniform(-0.3,0.3)); 
            if v>0.8: s.kicks.append(s.T(bar,k))
        s.add('music',brass([c-12 for c in ch],4*s.bt*0.95),s.T(bar,0),0.45 if bar<8 else 0.35,0.1)
    if bar==7:
        for k in range(16): s.add('drums',taiko(0.4),s.T(bar,k/4),0.2+0.6*k/16,0.2)
    if bar>=8:
        for m,st,d in mel[bar%8]:
            if m: s.add('fx',brass([m,m-12],d*s.bt*0.95),s.T(bar,st),0.9,-0.05)
    if bar==15:
        s.add('drums',taiko(1.3),s.T(bar,3.5),1.0)
g=sidechain(s,0.25,0.2); ir=reverb_ir(3.5,3.0,8)
dr=apply_reverb(s.bus['drums'],0.35,ir)
mus=apply_reverb(s.bus['music'],0.35,ir)*g
fx=apply_reverb(s.bus['fx'],0.4,ir)
mix=dr*1.0+s.bus['bass']*0.8+mus*0.75+fx*0.7
mix=lp(hp(mix.T,30),4500).T
mix=mix/np.percentile(np.abs(mix),99.9)*0.8; mix=np.tanh(mix*1.2)/np.tanh(1.2)
n=int(SR*16*4*s.bt)+int(SR*3); mix=mix[:n]; fo=int(SR*3); mix[-fo:]*=np.linspace(1,0,fo)[:,None]**2
mix=mix/np.abs(mix).max()*0.93
X=np.abs(np.fft.rfft(mix.mean(1)))**2;fr=np.fft.rfftfreq(len(mix),1/SR)
print('%.1fs, Anteil >2kHz %.2f%%'%(len(mix)/SR,100*X[fr>2000].sum()/X.sum()))
save_wav('/home/claude/audio/probe8_epic.wav',mix)
