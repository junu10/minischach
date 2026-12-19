import numpy as np, sys
sys.path.insert(0,'/home/claude/audio')
from synth import SR, mtof, lp, hp, bp, reverb_ir, apply_reverb, save_wav
R=np.random.default_rng(1)
class Song:
    def __init__(s,bpm,bars):
        s.bpm=bpm; s.bt=60/bpm; s.bars=bars; s.L=int(SR*(bars*4*s.bt+3))
        s.bus={k:np.zeros((s.L,2)) for k in ('drums','bass','music','fx')}
        s.kicks=[]
    def add(s,bus,x,t,gain=1,pan=0):
        i=max(0,int(t*SR)); j=min(s.L,i+len(x))
        if j<=i: return
        l=np.cos((pan+1)*np.pi/4)*np.sqrt(2); r=np.sin((pan+1)*np.pi/4)*np.sqrt(2)
        if x.ndim==1: s.bus[bus][i:j,0]+=x[:j-i]*gain*l; s.bus[bus][i:j,1]+=x[:j-i]*gain*r
        else: s.bus[bus][i:j]+=x[:j-i]*gain
    def T(s,bar,beat): return (bar*4+beat)*s.bt
# ---- Instrumente ----
def osc(fcurve,wave='saw',cut=None,res=0.0,maxh=80):
    n=len(fcurve); ph=2*np.pi*np.cumsum(fcurve)/SR; x=np.zeros(n); f0=fcurve.max()
    H=int(min(maxh,(SR/2.2)/f0))
    for k in range(1,H+1):
        if wave=='square' and k%2==0: continue
        a=1/k if wave in('saw','square') else (1 if k==1 else 0)
        if a==0: continue
        if cut is not None:
            r=k*fcurve/cut
            a=a/np.sqrt(1+r**4)*(1+res*np.exp(-((r-1)/0.18)**2))
        x+=a*np.sin(k*ph)
    return x
def env(n,a=0.005,d=0.2,s=0.6,r=0.08,hold=None):
    t=np.arange(n)/SR; hold=hold or n/SR
    e=np.where(t<a,t/a,s+(1-s)*np.exp(-(t-a)/d))
    rel=t>hold; e[rel]=e[rel]*np.exp(-(t[rel]-hold)/r)
    return e
def kick(punch=1.0,length=0.45):
    n=int(SR*length); t=np.arange(n)/SR
    f=48+120*np.exp(-t/0.035)*punch; ph=2*np.pi*np.cumsum(f)/SR
    x=np.sin(ph)*np.exp(-t/0.28); c=R.standard_normal(90)*np.exp(-np.arange(90)/20)*0.4; x[:90]+=c
    return np.tanh(x*1.6)
def snare():
    n=int(SR*0.35); t=np.arange(n)/SR
    nz=bp(R.standard_normal(n),900,9000)*np.exp(-t/0.11)
    tone=np.sin(2*np.pi*185*t)*np.exp(-t/0.05)*0.7
    return (nz+tone)*0.9
def clap():
    n=int(SR*0.35); t=np.arange(n)/SR; e=np.zeros(n)
    for d in (0,0.011,0.022): e+=np.where(t>=d,np.exp(-(t-d)/0.008),0)
    e+=np.where(t>=0.03,np.exp(-(t-0.03)/0.13),0)*0.8
    return bp(R.standard_normal(n),900,4000)*e*1.3
def hat(open_=False,vol=1):
    n=int(SR*(0.25 if open_ else 0.06)); t=np.arange(n)/SR
    return hp(R.standard_normal(n),7500,4)*np.exp(-t/(0.09 if open_ else 0.018))*0.45*vol
def b808(m,dur,glide_from=None):
    n=int(SR*(dur+0.1)); t=np.arange(n)/SR; f=np.full(n,mtof(m))
    if glide_from is not None: f=mtof(m)+(mtof(glide_from)-mtof(m))*np.exp(-t/0.06)
    x=np.sin(2*np.pi*np.cumsum(f)/SR); x[:60]+=R.standard_normal(60)*0.2
    e=np.minimum(1,t/0.003)*np.exp(-t/1.2)*np.where(t<dur,1,np.exp(-(t-dur)/0.04))
    return np.tanh(x*e*2.2)*0.8
def bass_note(m,dur,wave='saw',cut0=1800,cut1=250,fdec=0.09,res=0.6,sub=0.6):
    n=int(SR*(dur+0.08)); t=np.arange(n)/SR; f=np.full(n,mtof(m))
    cut=cut1+(cut0-cut1)*np.exp(-t/fdec)
    x=osc(f,wave,cut,res)*0.6+sub*np.sin(2*np.pi*mtof(m)*t)
    return np.tanh(x*env(n,0.003,0.25,0.75,0.04,dur)*1.3)
def supersaw(ms,dur,cut=2200,detune=(-12,-5,0,5,12),a=0.01,r=0.25,s=0.8,maxh=30):
    n=int(SR*(dur+r*4)); out=np.zeros((n,2))
    for m in ms:
        for i,dc in enumerate(detune):
            f=np.full(n,mtof(m)*2**(dc/1200)); x=osc(f,'saw',cut,0.15,maxh)
            p=(i/(len(detune)-1))*2-1; out[:,0]+=x*np.cos((p+1)*np.pi/4); out[:,1]+=x*np.sin((p+1)*np.pi/4)
    e=env(n,a,0.4,s,r,dur)
    return out*e[:,None]/(len(ms)*len(detune))*2.5
def pluck(m,dur,cut0=5000,cut1=600,wave='square',fdec=0.12):
    n=int(SR*(dur+0.3)); t=np.arange(n)/SR; f=np.full(n,mtof(m))
    cut=cut1+(cut0-cut1)*np.exp(-t/fdec)
    return osc(f,wave,cut,0.3,40)*env(n,0.002,0.18,0.15,0.1,dur)
def epiano(ms,dur):
    n=int(SR*(dur+0.6)); t=np.arange(n)/SR; x=np.zeros(n)
    for m in ms:
        f=mtof(m); mod=np.sin(2*np.pi*f*t)*1.8*np.exp(-t/0.25)
        x+=np.sin(2*np.pi*f*t+mod)*np.exp(-t/1.2)
    return x*env(n,0.003,1,1,0.2,dur)/len(ms)
# ---- Mischen ----
def sidechain(s,amount=0.6,rel=0.14):
    g=np.ones(s.L); t=np.arange(s.L)/SR
    for k in s.kicks:
        i=int(k*SR); j=min(s.L,i+int(SR*0.6)); tt=t[i:j]-k
        g[i:j]=np.minimum(g[i:j],1-amount*np.exp(-tt/rel))
    return g[:,None]
def master(s,path,sc=0.6,music_rev=0.25,secs=None):
    g=sidechain(s,sc)
    ir=reverb_ir(2.0,1.6,4)
    mus=apply_reverb(s.bus['music'],music_rev,ir)*g
    fx=apply_reverb(s.bus['fx'],0.35,ir)
    bass=s.bus['bass']*(sidechain(s,sc*0.7,0.1))
    mix=s.bus['drums']*1.0+bass*0.9+mus*0.8+fx*0.6
    mix=hp(mix.T,28).T
    mix=mix/np.percentile(np.abs(mix),99.9)*0.8
    mix=np.tanh(mix*1.25)/np.tanh(1.25)
    n=int(SR*(secs or s.bars*4*s.bt)); mix=mix[:n+int(SR*1.5)]
    fo=int(SR*1.5); mix[-fo:]*=np.linspace(1,0,fo)[:,None]; fi=int(SR*0.01); mix[:fi]*=np.linspace(0,1,fi)[:,None]
    mix=mix/np.abs(mix).max()*0.93
    print(path,'%.1fs rms %.1f dB'%(len(mix)/SR,20*np.log10(np.sqrt((mix**2).mean()))))
    save_wav(path,mix)
