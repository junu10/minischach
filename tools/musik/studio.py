# Kleines Tonstudio: Spuren, Trommeln, Hall, Echo, Kompressor, Endmischung als nahtlose Schleife.
# Trommeln: freie Aufnahmen (CC0) aus der Klangsammlung von Sonic Pi, dazu eigene berechnete. Töne: vital.py
import numpy as np,soundfile as sf,functools,pyloudnorm as pl,warnings
from numba import njit
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
from pedalboard import Pedalboard,Compressor,Limiter,Chorus,Phaser,HighShelfFilter,LowShelfFilter,PeakFilter
from vital import *
warnings.filterwarnings('ignore')
AUF='/home/claude/ton/proben/sonic/package/samples/';R=np.random.default_rng(5);METER=pl.Meter(SR)
hzn=lambda m:440*2**((m-69)/12)
def lp(x,f,o=2):return sosfilt(butter(o,f/(SR/2),'low',output='sos'),x,axis=0)
def hp(x,f,o=2):return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x,axis=0)
def bp(x,a,b,o=2):return sosfilt(butter(o,[a/(SR/2),b/(SR/2)],'band',output='sos'),x,axis=0)
def st(x):return x if x.ndim==2 else np.stack([x,x],1)
def laut(x):return METER.integrated_loudness(st(x))
def db(v):return 10**(v/20)
def brett(x,*fx):return Pedalboard(list(fx))(st(x).T.astype(np.float32),SR).T.astype(float)

# ---------- Trommeln ----------
@functools.lru_cache(None)
def auf(n,halb=0.,lang=None,aus=.02):           # Aufnahme laden, um Halbtöne verschieben, kürzen
    x,sr=sf.read(AUF+n+'.flac');x=st(x);a=np.abs(x).max(1);x=x[np.argmax(a>a.max()*.02):]
    r=2**(halb/12)*sr/SR;t=np.arange(int(len(x)/r))*r;x=np.stack([np.interp(t,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    if lang:
        k=int(lang*SR);x=x[:k].copy();m=min(int(aus*SR),len(x));x[-m:]*=np.linspace(1,0,m)[:,None]**1.5
    return x/np.abs(x).max()
def kick(f=48.,hoch=150.,fall=.032,lang=.22,klick=.35,druck=1.7,quelle='bd_haus',ende=.42):
    t=np.arange(int(SR*ende))/SR;fq=f+hoch*np.exp(-t/fall)+hoch*2.2*np.exp(-t/(fall*.18));x=np.sin(2*np.pi*np.cumsum(fq)/SR)*np.where(t<.04,1,np.exp(-(t-.04)/lang))
    c=hp(auf(quelle).mean(1),180)[:int(.05*SR)];c=c*np.exp(-np.arange(len(c))/SR/.012);x[:len(c)]+=c/np.abs(c).max()*klick
    x=np.tanh(x*druck)/np.tanh(druck);m=int(.05*SR);x[-m:]*=np.linspace(1,0,m);return st(x)
def rausch(d,a,b,fall,s=1):
    n=int(SR*d);t=np.arange(n)/SR;q=np.random.default_rng(s);return np.stack([bp(q.standard_normal(n),a,b) for _ in(0,1)],1)*np.exp(-t/fall)[:,None]
def snare(ton=188.,fell=.9,rau=.8,fall=.11,a=420,b=3600,quelle='sn_zome',q=.8,halb=0,druck=1.5):
    n=int(SR*.5);t=np.arange(n)/SR;x=np.zeros((n,2));k=np.sin(2*np.pi*np.cumsum(ton*(1+.55*np.exp(-t/.012)))/SR)*np.exp(-t/.075)+.45*np.sin(2*np.pi*np.cumsum(ton*1.62*(1+.3*np.exp(-t/.01)))/SR)*np.exp(-t/.045)
    x+=st(k*fell*.6);r=rausch(.5,a,b,fall,3);x+=r/np.abs(r).max()*rau*.8
    if quelle:y=auf(quelle,halb);m=min(n,len(y));x[:m]+=y[:m]*q
    return np.tanh(x/np.abs(x).max()*druck)/np.tanh(druck)
def klatsch(a=650,b=3000,fall=.10,s=8):
    n=int(SR*.4);t=np.arange(n)/SR;e=sum(np.where(t>=d,np.exp(-(t-d)/.007),0) for d in(0,.010,.0205))+np.where(t>=.029,np.exp(-(t-.029)/fall),0)*.85
    q=np.random.default_rng(s);x=np.stack([bp(q.standard_normal(n),a,b) for _ in(0,1)],1)*e[:,None];return x/np.abs(x).max()
def tick(a=1500,b=3400,fall=.012,s=4,d=.09):x=rausch(d,a,b,fall,s);return x/np.abs(x).max()
def rassel(a=1300,b=3300,lang=.085,s=6):n=int(SR*lang);t=np.arange(n)/SR;x=rausch(lang,a,b,9,s)*(np.sin(np.pi*np.minimum(1,t/lang))**1.6)[:,None];return x/np.abs(x).max()

# ---------- Raum und Effekte ----------
@functools.lru_cache(None)
def raum(sek=1.8,daempf=.5,vor=.012,dichte=1.,s=3): # Hall: Rauschen je Frequenzband verschieden lang, hohe Töne klingen schneller aus
    n=int(SR*sek*1.25);t=np.arange(n)/SR;q=np.random.default_rng(s);K=[(60,200,1.05),(200,600,1.),(600,1500,.85),(1500,3500,.62*(1-daempf*.3)),(3500,9000,.40*(1-daempf*.5))];o=np.zeros((n,2))
    for c in(0,1):
        for a,b,z in K:o[:,c]+=bp(q.standard_normal(n),a,b)*np.exp(-6.9*t/(sek*z))
        o[:,c]*=np.minimum(1,t/.018)
        for d,g in((.0113,.7),(.0171,-.55),(.0237,.5),(.0313,-.42),(.0419,.36),(.0533,-.3)):i=int((d+c*.0027*(1 if g>0 else -1))*SR);o[i,c]+=g*9*dichte
    v=int(vor*SR);o=np.vstack([np.zeros((v,2)),o]);o=hp(o,120);return o/np.sqrt((o**2).sum(0))
def hall(x,ir):return np.stack([fftconvolve(x[:,c],ir[:,c]) for c in(0,1)],1)[:len(x)]
def tor(x,ir,lang,aus=.05): # „Gated Reverb“ der Achtziger: dichter Hall, der plötzlich abreißt
    n=int((lang+aus)*SR);e=np.ones(n);m=int(aus*SR);e[-m:]=np.linspace(1,0,m)**2;h=np.stack([fftconvolve(x[:,c],ir[:n,c]*e) for c in(0,1)],1);return h
def echo(x,zeit,rueck=.45,a=250,b=1500,n=7,kreuz=True): # Echo im Takt, das zwischen links und rechts springt und dumpfer wird
    d=int(round(zeit*SR));o=np.zeros_like(x);w=bp(x,a,b,1);g=1.
    for i in range(1,n+1):
        if d*i>=len(x):break
        y=w[:len(x)-d*i];y=y[:,::-1] if kreuz and i%2 else y
        if kreuz:p=.75 if i%2 else .25;y=np.stack([y[:,0]*(1-p)*1.4,y[:,1]*p*1.4],1)
        o[d*i:]+=y*g;g*=rueck;w=lp(w,b*.8**i,1)
    return o
@njit(cache=True)
def _svf(x,f,q,art):
    y=np.empty_like(x);n=x.shape[0]
    for c in range(x.shape[1]):
        s1=0.;s2=0.
        for i in range(n):
            g=np.tan(np.pi*f[i]/44100.);k=1./q[i];a1=1./(1.+g*(g+k));a2=g*a1;a3=g*a2;v3=x[i,c]-s2;v1=a1*s1+a2*v3;v2=s2+a2*s1+a3*v3;s1=2*v1-s1;s2=2*v2-s2
            y[i,c]=v2 if art==0 else (v1 if art==1 else x[i,c]-k*v1-v2)
    return y
def fahrt(x,f,q=.8,art=0,zweimal=False): # Filter, dessen Frequenz sich über das Stück bewegt
    f=np.clip(np.broadcast_to(np.asarray(f,float),len(x)),25,16000).copy();q=np.broadcast_to(np.asarray(q,float),len(x)).copy();y=_svf(x,f,q,art);return _svf(y,f,np.full(len(x),.7),art) if zweimal else y
def warm(x,d=1.5):return np.tanh(x*d)/np.tanh(d)
def warm4(x,d=1.5,schief=0.): # vierfach überabgetastet, stückweise, damit der Speicher reicht
    n=len(x);B=1<<19;o=np.empty((n,)+x.shape[1:])
    for i in range(0,n,B):
        a=max(0,i-256);b=min(n,i+B+256);e=min(n,i+B);y=resample_poly(x[a:b],4,1,axis=0);y=resample_poly(np.tanh(y*d+schief)-np.tanh(schief),1,4,axis=0);o[i:e]=y[i-a:e-a]
    return o/np.tanh(d)
def breit(x,g):m=x.mean(1,keepdims=True);return m+(x-m)*g
def tiefmono(x,f=140):t=lp(x,f,2);return x-t+t.mean(1,keepdims=True)

class Stueck:
    def __init__(s,bpm,takte,swing=.5):s.bpm=bpm;s.bt=60/bpm;s.s16=s.bt/4;s.takte=takte;s.swing=swing;s.n=int(round(takte*4*s.bt*SR));s.L=s.n+int(SR*7);s.sp={};s.kicks=[]
    def T(s,takt,schritt=0.):k=schritt+(((s.swing-.5)*2) if abs(schritt%2-1)<1e-6 else 0);return (takt*16+k)*s.s16     # Schritte sind Sechzehntel, jeder zweite kommt mit Swing etwas später
    def leg(s,spur,x,t,g=1.,p=0.):
        b=s.sp[spur] if spur in s.sp else s.sp.setdefault(spur,np.zeros((s.L,2),np.float32));i=int(round(t*SR));x=st(x);v=0
        if i<0:v=-i;i=0
        j=min(s.L,i+len(x)-v)
        if j>i:b[i:j,0]+=x[v:v+j-i,0]*g*np.sqrt(1-max(0,p));b[i:j,1]+=x[v:v+j-i,1]*g*np.sqrt(1+min(0,p))
    def kick(s,spur,x,t,g=1.):s.leg(spur,x,t,g);s.kicks.append((t,g))
    def __getitem__(s,k):return s.sp[k]
    def nimm(s,k):return s.sp.pop(k).astype(float)   # Spur holen und den Speicher freigeben
    def ducken(s,tiefe=.6,lang=.16,halt=.02):  # Bei jedem Kick weichen die anderen Spuren kurz zurück
        g=np.ones(s.L)
        for k,v in s.kicks:
            i=int(k*SR);j=min(s.L,i+int(SR*(halt+lang*4)));t=np.arange(j-i)/SR;e=np.where(t<halt,1,np.exp(-((t-halt)/lang)**1.35));e*=np.minimum(1,t/.004);g[i:j]=np.minimum(g[i:j],1-tiefe*min(1,v)*e)
        return g[:,None]
    def kurve(s,*P,exp=True): # Verlauf aus Punkten (Takt, Wert)
        t=np.arange(s.L)/SR/(4*s.bt);x=[p[0] for p in P];y=[p[1] for p in P];return np.exp(np.interp(t,x,np.log(y))) if exp else np.interp(t,x,y)
    def welle(s,takte,a,b,phase=0.):t=np.arange(s.L)/SR/(4*s.bt);u=.5-.5*np.cos(2*np.pi*(t/takte+phase));return np.exp(np.log(a)+(np.log(b)-np.log(a))*u)
    def rund(s,x):y=x[:s.n].copy();r=x[s.n:];y[:len(r)]+=r;return y   # Ausklang ans Ende hängen, damit die Schleife nahtlos ist
def pegel(x,ziel):return x*db(ziel-laut(x))
def endmischung(s,teile,ziel=-14.9,hoch=4200,tief=28,kleber=(-15,2.),drive=1.25,name='',eq=()):
    """teile: {Name: (Spur, Lautheit im Verhältnis zum Ganzen)}. Zwei Runden rechnen und die zweite nehmen, dann passt das Ende genau an den Anfang"""
    X={k:s.rund(x) for k,(x,_) in teile.items()};X={k:pegel(x,-14+teile[k][1]) for k,x in X.items()};m=sum(X.values());m=np.vstack([m,m])
    m=hp(m,tief,2);m=tiefmono(m);m=brett(m,*eq) if eq else m;m=pegel(m,-14)
    m=brett(m,Compressor(threshold_db=kleber[0],ratio=kleber[1],attack_ms=28,release_ms=160));m=m/np.percentile(np.abs(m),99.9)*.8;m=warm4(m,drive);m=lp(m,hoch,2);m=lp(m,hoch*1.9,2)
    y=m[s.n:2*s.n];y=np.vstack([m[s.n:2*s.n]]);g=db(ziel-laut(y));z=m*g;z=begrenzen(z,db(-1.5));y=z[s.n:2*s.n];return y,X
@njit(cache=True)
def _huelle(p,r):
    g=np.empty_like(p);v=1.
    for i in range(len(p)):v=min(p[i],v+(1-v)*r);g[i]=v
    return g
def begrenzen(x,d):
    a=np.abs(x).max(1);k=int(.004*SR);from_=np.minimum(1,d/np.maximum(a,1e-9))
    from scipy.ndimage import minimum_filter1d,uniform_filter1d
    g=minimum_filter1d(from_,2*k+1);g=_huelle(g,1/(SR*.09));g=uniform_filter1d(g,k);return x*g[:,None]
def sichern(y,pfad):sf.write(pfad,np.clip(y,-1,1),SR,subtype='PCM_16')

# ---------- Schreibhilfen ----------
STAERKE={'X':1.,'x':.85,'o':.62,'-':.38,',':.2}
def muster(s,spur,klang,takt,m,g=1.,p=0.,kick=False,eile=0.): # Schlagmuster als Text, ein Zeichen je Sechzehntel
    for e,c in enumerate(m.replace(' ','').replace('|','')):
        if c!='.':
            k=klang[(e+takt*7)%len(klang)] if isinstance(klang,list) else klang;m1,m2=(R.uniform(.86,1.1),R.normal(0,.0016)) if spur in('ticks','geist','holz','tabla','bongo') else (1.,0.) # kleine Schlagzeugteile leicht ungleichmäßig wie von Hand
            (s.kick(spur,k,s.T(takt,e)+eile,g*STAERKE[c]) if kick else s.leg(spur,k,s.T(takt,e)+eile+m2,g*STAERKE[c]*m1,p))
def leiter(grund,stufen=(0,2,3,5,7,8,10)):   # Tonleiter; gibt eine Funktion: (Ton, Schritte) → Ton in der Leiter
    L=[grund+12*o+x for o in range(-8,10) for x in stufen];return lambda n,k:L[int(np.argmin([abs(x-n) for x in L]))+k]
def pulsieren(s,m,lang=1.35,weich=.018,tief=.16):   # Lautstärke im Muster auf und zu
    k=int(s.s16*SR);h=np.zeros(k*16)
    for i,c in enumerate(m.replace(' ','')):
        if c!='.':h[i*k:min(k*16,i*k+int(k*lang))]=STAERKE[c]
    w=np.hanning(int(weich*SR));h=np.convolve(h,w/w.sum(),'same');z=np.zeros(s.L)
    for t in range(s.takte+4):
        a=int(round(s.T(t)*SR));b=min(s.L,a+len(h))
        if b>a:z[a:b]=h[:b-a]
    return (tief+(1-tief)*z)[:,None]
def pruefe(name,s,T,O,ziel=-14.9):
    from mess import baender,B as BD,werte;from handy import handy
    y,X=endmischung(s,T,ziel,name=name,**O);h=laut(handy(y));g=-.5*(h-laut(y)+7.6);y=begrenzen(y*db(g),db(-1.5));print('Handy %.1f, angepasst um %.1f dB'%(h,g));sichern(y,name+'.wav');print(name,'%.0f s'%(s.n/SR),werte(y))
    F='-11 -9 -6 -9 -9 -11 -14 -12 -16 -19 -18 -21 -23 -22 -25 -28 -29 -30 -30 -31 -34 -38 -45 -52 -59 -68';print('%-9s'%'Hz',' '.join('%4g'%b for b in BD));print('%-9s'%'(Frost)',' '.join('%4s'%v for v in F.split()))
    for n,x in(('ganz',y),*X.items()):print('%-9s'%n,' '.join('%4.0f'%v for v in baender(x)))
    hl={k:laut(handy(x)) for k,x in X.items()};mx=max(hl.values());print('Auf dem Handy:',' '.join('%s %.0f'%(k,v-mx) for k,v in hl.items()))
    b=lp(y.mean(1),160);q=np.array([[np.sqrt((b[int((k+u)*SR):int((k+w)*SR)]**2).mean()) for u,w in((.005,.10),(.17,.40*60/s.bpm+.17))] for k,_ in s.kicks if k+.5<s.n/SR]);print('Kick über dem Rest im Bass: %.1f dB'%(20*np.log10(np.median(q[:,0]/q[:,1]))))
    print('Lautheit je 8 Takte:',' '.join('%.1f'%laut(y[int(i*s.n*8/s.takte):int((i+1)*s.n*8/s.takte)]) for i in range(s.takte//8)));return y
def sog(x,sek_,ir,oben=1400):   # Rückwärts-Hall: schwillt an und endet genau auf dem nächsten Schlag
    n=int(sek_*SR);y=np.vstack([st(x),np.zeros((n,2))]);h=hall(y,ir)[:n][::-1];t=np.linspace(0,1,n)[:,None];h=lp(h,oben)*t**1.6;m=int(.012*SR);h[-m:]*=np.linspace(1,0,m)[:,None];return h/np.abs(h).max()
def anlauf(s,takt,x,ir,schlaege=3,g=1.,oben=1300):   # Rückwärts-Hall, der genau in den Takt führt; vor Takt 0 liegt er am Ende der Schleife
    d=schlaege*s.bt;t=(takt if takt else s.takte)*4*s.bt;s.leg('anlauf',sog(x,d,ir,oben),t-d,g)
def wucht(halb=-5,lang=2.4):    # tiefer Einschlag am Anfang eines Abschnitts
    x=auf('misc_cineboom',halb,lang,.8);return lp(x,900)/np.abs(lp(x,900)).max()
