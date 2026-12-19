import numpy as np, wave, functools
from scipy.signal import fftconvolve, butter, sosfilt
SR=44100
rng=np.random.default_rng(7)
def mtof(m): return 440*2**((m-69)/12)
def lp(x,fc,order=2):
    return sosfilt(butter(order,fc/(SR/2),'low',output='sos'),x)
def hp(x,fc,order=2):
    return sosfilt(butter(order,fc/(SR/2),'high',output='sos'),x)
def bp(x,lo,hi,order=2):
    return sosfilt(butter(order,[lo/(SR/2),hi/(SR/2)],'band',output='sos'),x)

# ---------- Klavier ----------
@functools.lru_cache(maxsize=None)
def piano_note(m,vbin,dur_q):
    v=vbin/8; dur=dur_q/8
    f=mtof(m); L=int(SR*(dur+3.0)); t=np.arange(L)/SR
    B=0.00035*(f/261)**0.5
    T1=3.2*(261/f)**0.45
    out=np.zeros(L)
    bright=0.45+0.6*v
    for n in range(1,16):
        fn=n*f*np.sqrt(1+B*n*n)
        if fn>SR/2.3: break
        a=(1/n**(2.0-0.5*v))*(1 if n<3 else bright)
        if n in (7,14): a*=0.25
        Tn=T1/(1+0.9*(n-1))
        env=0.65*np.exp(-t/(Tn*0.18))+0.35*np.exp(-t/Tn)
        for det in (-0.12,0.12):
            out+=a*env*np.sin(2*np.pi*(fn+det*n*0.6)*t+rng.uniform(0,6.28))*0.5
    # Daempfer beim Loslassen
    rel=int(SR*dur)
    d=np.ones(L); k=np.arange(L-rel)/SR; d[rel:]=np.exp(-k/0.12)
    out*=d
    # Hammer
    hn=int(SR*0.012); nz=rng.standard_normal(hn)*np.exp(-np.arange(hn)/(SR*0.003))
    out[:hn]+=bp(nz,min(f*2,3000),min(f*8,9000))*0.08*v
    atk=int(SR*0.002); out[:atk]*=np.linspace(0,1,atk)
    return out*(0.25+0.75*v)

def add(buf,x,t0,gain=1.0,pan=0.0):
    i=max(0,int(t0*SR)); j=min(len(buf),i+len(x))
    if j<=i: return
    l=np.cos((pan+1)*np.pi/4); r=np.sin((pan+1)*np.pi/4)
    buf[i:j,0]+=x[:j-i]*gain*l; buf[i:j,1]+=x[:j-i]*gain*r

def piano(buf,m,t0,dur,vel,pan=None):
    vb=int(np.clip(round(vel*8),1,8)); dq=max(1,int(round(dur*8)))
    if pan is None: pan=np.clip((m-64)/40,-0.5,0.5)
    add(buf,piano_note(m,vb,dq),t0+rng.normal(0,0.006),0.9,pan)

def pad(buf,ms,t0,dur,gain):
    L=int(SR*(dur+2.5)); t=np.arange(L)/SR; x=np.zeros(L)
    for m in ms:
        f=mtof(m)
        for det in (-0.3,0,0.3):
            for n in range(1,7):
                x+=np.sin(2*np.pi*f*n*(1+det/1000)*t+rng.uniform(0,6.28))/(n**1.8)
    x=lp(x,1400)
    env=np.minimum(1,t/1.4)*np.where(t<dur,1,np.exp(-(t-dur)/0.8))
    x*=env/ (len(ms)*6)
    add(buf,x,t0,gain,-0.25); add(buf,x,t0+0.011,gain,0.25)

def bass(buf,m,t0,dur,gain):
    f=mtof(m); L=int(SR*(dur+1.5)); t=np.arange(L)/SR
    x=np.sin(2*np.pi*f*t)+0.3*np.sin(4*np.pi*f*t)+0.1*np.sin(6*np.pi*f*t)
    env=(1-np.exp(-t/0.01))*np.exp(-t/2.5)*np.where(t<dur,1,np.exp(-(t-dur)/0.15))
    add(buf,x*env,t0,gain,0)

def reverb_ir(sec=2.8,decay=2.2,seed=3):
    r=np.random.default_rng(seed); L=int(SR*sec); t=np.arange(L)/SR
    ir=np.zeros((L,2))
    for c in range(2):
        nz=r.standard_normal(L)*np.exp(-t*6.9/decay)
        nz=lp(nz,5500)*np.minimum(1,t/0.02)
        ir[:,c]=nz
    for d,g in ((0.013,0.5),(0.021,0.4),(0.034,0.3),(0.047,0.25)):
        ir[int(d*SR),0]+=g; ir[int((d+0.004)*SR),1]+=g
    return ir/np.sqrt((ir**2).sum(axis=0))

def apply_reverb(dry,wet,ir):
    w=np.stack([fftconvolve(dry[:,c],ir[:,c])[:len(dry)] for c in range(2)],1)
    return dry+wet*w

def save_wav(path,x,sr=SR):
    x=np.clip(x,-1,1)
    if x.ndim==1: x=x[:,None]
    with wave.open(path,'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((x*32767).astype('<i2').tobytes())
