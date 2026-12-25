# Klaenge zum Koenigsschlag: Licht aus und Anspannung, Aufprall mit Rissen, Knall mit Zeitstopp, zweiter Knall mit Truemmerregen, Steinschlaege.
# Gemischt aus echten Aufnahmen, alle CC0 (frei nutzbar): Packs von "rubberduck" auf opengameart.org (100 CC0 SFX, 25 CC0 bang / firework SFX, 75 CC0 breaking / falling / hit sfx, 80 CC0 RPG SFX)
# und von kenney.nl (Sci-fi Sounds, Impact Sounds), gesammelt in github.com/lavenderdotpet/CC0-Public-Domain-Sounds. Tiefe Schlaege und Dröhnen selbst berechnet.
# Aufruf: python3 sfx_explosion.py <Ordner der Sammlung> <Ordner fuer die wav-Dateien>
import sys,os,subprocess; Q,O=sys.argv[1:3]; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
import numpy as np
from scipy.signal import resample_poly
from synth import SR,lp,hp,bp,reverb_ir,apply_reverb,save_wav
r=np.random.default_rng(31)
def lade(p,tempo=1.):                                    # Aufnahme laden, tempo <1: langsamer und tiefer
    b=subprocess.run(['ffmpeg','-v','error','-i',f'{Q}/{p}','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout; x=np.frombuffer(b,'<f4').reshape(-1,2).astype(float)
    e=np.convolve((x**2).mean(1),np.ones(64)/64,'same'); x=x[max(0,int(np.argmax(e>e.max()*.02))-60):]; x=x/np.abs(x).max()
    if tempo!=1.: n=int(len(x)/tempo); i=np.arange(n)*tempo; k=np.minimum(i.astype(int),len(x)-2); f=(i-k)[:,None]; x=x[k]*(1-f)+x[k+1]*f
    return x
F=lambda f,x,*a: f(x.T,*a).T
class Mix:
    def __init__(s,d): s.x=np.zeros((int(SR*d),2))
    def dazu(s,y,t=0.,g=1.,pan=0.):
        y=y if y.ndim==2 else np.stack([y,y],1); i=int(t*SR); n=min(len(y),len(s.x)-i)
        if n>0: s.x[i:i+n]+=y[:n]*g*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*1.414
        return s
def zeit(d): return np.arange(int(SR*d))/SR
def stoss(d,f0,f1,ab,zieh=.03,ober=(1,.55,.32,.16)):     # tiefer Schlag, die Obertoene traegt auch ein Handy
    t=zeit(d); f=f1+(f0-f1)*np.exp(-t/zieh); p=2*np.pi*np.cumsum(f)/SR; return np.tanh(sum(a*np.sin((i+1)*p+.3*i) for i,a in enumerate(ober))*1.5)*np.exp(-t/ab)*np.minimum(1,t/.0015)
def rausch(d,lo,hi,ab,an=.001): t=zeit(d); x=bp(r.standard_normal((2,len(t))),lo,hi).T; return x/np.abs(x).max()*(np.exp(-t/ab)*np.minimum(1,t/an))[:,None]
def dehnen(x,faktor,fenster=.30):                        # Klang einfrieren: extrem gedehnt, Phasen gewuerfelt
    n=int(fenster*SR)//2*2; w=(1-np.linspace(-1,1,n)**2)**1.25; hop=n//2; aus=np.zeros((int(len(x)*faktor)+n,2)); p=0.; k=0
    while k+n<len(aus) and int(p)+n<len(x):
        S=np.fft.rfft(x[int(p):int(p)+n]*w[:,None],axis=0); S=np.abs(S)*np.exp(2j*np.pi*r.random(S.shape)); aus[k:k+n]+=np.fft.irfft(S,n,axis=0)*w[:,None]; k+=hop; p+=hop/faktor
    return aus[:k]
def band_stopp(x,t0,d,ende=.10):                         # Tonband bleibt stehen: ab t0 faellt die Geschwindigkeit
    n=len(x); t=np.arange(n)/SR; v=np.where(t<t0,1,ende+(1-ende)*np.exp(-np.maximum(t-t0,0)/d*3)); p=np.cumsum(v)-1; k=np.minimum(p.astype(int),n-2); f=(p-k)[:,None]; return x[k]*(1-f)+x[k+1]*f
def zu(x,f0,f1,t0,d):                                    # Tiefpass schliesst sich (in Stufen gemischt)
    t=np.arange(len(x))/SR; u=np.clip((t-t0)/d,0,1); L=[F(lp,x,f0*(f1/f0)**(i/5)) for i in range(6)]; o=np.zeros_like(x)
    for i,y in enumerate(L): o+=y*np.clip(1-np.abs(u*5-i),0,1)[:,None]
    return o
def druck(x,k): x=np.tanh(x*k)/np.tanh(k); return x      # Saettigung: lauter und dichter ohne hoehere Spitze
def raus(name,x,spitze,tief=28,hoch=7000,aus=.05):
    x=F(lp,F(hp,x,tief),hoch); k=int(aus*SR); x[-k:]*=np.linspace(1,0,k)[:,None]**1.5; x=x/np.abs(x).max()*spitze; save_wav(f'{O}/{name}.wav',x); e=np.sqrt(np.convolve((x**2).mean(1),np.ones(SR//20)/(SR//20),'same')); print('%-8s %.2fs lauteste 50 ms %.1f dB, gesamt %.1f dB'%(name,len(x)/SR,20*np.log10(e.max()),10*np.log10((x**2).mean())))
nah,halle=reverb_ir(.55,.5,7),reverb_ir(2.2,1.5,8)
A='100-CC0-SFX/';B='25-CC0-bang-sfx/';C='75-cc0-breaking-falling-hit-sfx/bfh1_';D='80-CC0-RPG-SFX/';K='sci-fi-sounds/Audio/';W='kenney_impactsounds/Audio/'

# --- 1. Licht aus, dann steigt die Spannung bis 1,20 s und bricht ab (0,17 s Stille, dann der Sturz)
m=Mix(1.62); m.dazu(F(lp,lade(A+'slam_02.ogg',.62),2600),0,.62).dazu(stoss(.7,130,52,.13),0,.50); t=zeit(1.20); n=len(t); u=t/1.20
f=46*2**(u*.95); p=2*np.pi*np.cumsum(f)/SR; saeg=sum(np.sin(k*p+k*k*.7)/k**.75 for k in range(1,15)); saeg2=sum(np.sin(k*p*1.007+k*1.3)/k**.75 for k in range(1,15)); puls=2*np.pi*np.cumsum(3.2*2**(u*2.35))/SR; huell=np.minimum(1,(1.20-t)/.014)*(.06+.94*u**2.0)*(.42+.58*(.5-.5*np.cos(puls))**1.4)*np.minimum(1,t/.12)
y=np.stack([saeg,saeg2],1)*huell[:,None]; y=sum(F(bp,y,70,c)*np.clip(1-np.abs(u*4-i),0,1)[:,None] for i,c in enumerate((300,520,900,1500,2300))); m.dazu(druck(y/np.abs(y).max(),2.2),0,.74)
g=lade(K+'spaceEngineLow_001.ogg',.8)[:n]; g=np.pad(g,((0,max(0,n-len(g))),(0,0))); m.dazu(F(lp,g,900)*(u**1.4*np.minimum(1,(1.20-t)/.014))[:,None],0,.45)
h=dehnen(lade(C+'rock_breaking_01.ogg',.5),1.6,.12); h=np.pad(h,((0,max(0,n-len(h))),(0,0)))[:n]; m.dazu(F(lp,h/np.abs(h).max(),2200)*(u**2.4*np.minimum(1,(1.20-t)/.014))[:,None],0,.34)
x=apply_reverb(m.x,.22,nah); raus('dunkel',druck(x,1.3),.70,hoch=4200,aus=.30)

# --- 2. Sturz (0,075 s Luftzug), Aufprall auf den Koenig, Risse bis zum Knall bei 0,245 s
T0=.075; m=Mix(.36); t=zeit(T0); m.dazu(rausch(T0,350,2600,9,.001)*((t/T0)**2.2)[:,None],0,.60)
m.dazu(lade(C+'wood_breaking_04.ogg',.72),T0-.004,.50,-.2).dazu(lade(C+'rock_breaking_01.ogg',.70),T0,.85).dazu(lade(C+'hit_10.ogg',.62),T0,.50).dazu(lade(A+'slam_04.ogg',.9),T0,.70).dazu(stoss(.35,190,70,.075),T0,.85)
for i,(a,b) in enumerate(((.034,'rock_breaking_03'),(.058,'breaking_02'),(.076,'rock_falling_04'),(.098,'wood_breaking_03'),(.112,'rock_falling_08'),(.128,'rock_falling_07'),(.143,'rock_breaking_03'),(.156,'breaking_03'))): m.dazu(lade(C+b+'.ogg',.58+.04*i),T0+a,.26+.06*i,(-.5,.5,-.3,.4,-.6,.6,-.2,.3)[i])
x=druck(apply_reverb(m.x,.16,nah),1.8); t=np.arange(len(x))/SR; raus('riss',x*np.exp(-np.maximum(t-T0-.170,0)/.022)[:,None],.86,tief=45,hoch=6200,aus=.12)

# --- 3. Der Knall. Nach 0,115 s bleibt die Zeit stehen: Das Band laeuft aus, der Knall friert zu einem Droehnen ein und saugt sich bei 2,375 s wieder zusammen
def knall(tief,lang):                                    # Schlag, Koerper, Tiefe
    m=Mix(lang); m.dazu(lade(A+'slam_01.ogg',.80),0,.55).dazu(lade(B+'bang_06.ogg',.80*tief),0,.95).dazu(lade(B+'cannon_01.ogg',.78*tief),0,1.0,-.15).dazu(lade(B+'cannon_04.ogg',.70*tief),.012,.70,.2).dazu(lade(K+'explosionCrunch_002.ogg',.80*tief),0,.90).dazu(F(hp,lade(K+'explosionCrunch_001.ogg',.85*tief),90),0,.70)
    m.dazu(F(hp,lade(K+'lowFrequency_explosion_001.ogg',1.3*tief),62),0,.45).dazu(stoss(1.1,240*tief,58*tief,.22,.035,(.8,.75,.5,.3)),0,.85).dazu(rausch(.5,400,5600,.034),0,.95).dazu(rausch(.9,260,2000,.17),0,.95); return m.x
STOPP,WEITER=.115,2.375; x=knall(1.,2.6); x=apply_reverb(x,.20,halle); y=zu(band_stopp(druck(x,2.6),STOPP,.55,.09),7000,240,STOPP,.42); t=np.arange(len(y))/SR; y*=np.where(t<STOPP,1,.10+.90*np.exp(-np.maximum(t-STOPP,0)/.26))[:,None]
eis=dehnen(druck(knall(1.,1.0),2.)[:int(.55*SR)],9,.22); eis=F(bp,eis,75,820); eis=eis/np.abs(eis).max(); n=min(len(eis),int((WEITER-.18)*SR)); t=np.arange(n)/SR; eis=eis[:n]*(np.minimum(1,t/.35)*(.62+.38*np.cos(2*np.pi*t*1.45))*np.where(t<WEITER-.55,1,np.exp(-(t-WEITER+.55)/.25)))[:,None]
t=zeit(WEITER-.18); f=52-9*np.minimum(1,t/.8); p=2*np.pi*np.cumsum(f)/SR; dr=sum(a*np.sin(k*p+k) for k,a in((1,1),(2,.8),(3,.5),(4,.45),(6,.25),(8,.14)))*np.minimum(1,t/.25)*np.minimum(1,np.maximum(0,(t[-1]-t)/.2))
sog=apply_reverb(np.vstack([druck(knall(.95,1.1),2.),np.zeros((int(.5*SR),2))]),.7,halle)[::-1]; sog=F(bp,sog,130,3200); n=int(.92*SR); sog=sog[-n:]*(np.linspace(0,1,n)**2.6)[:,None]; sog/=np.abs(sog).max()
m=Mix(WEITER+.035); m.dazu(y/np.abs(y).max(),0,1.).dazu(eis,.16,.30).dazu(dr/np.abs(dr).max(),.16,.13).dazu(sog,WEITER-.92,.80); raus('knall',m.x,.97,hoch=7200,aus=.03)

# --- 4. Die Zeit laeuft weiter: zweiter, tieferer Knall, dann prasseln die Truemmer aufs Brett
m=Mix(2.75); x=np.zeros((int(2.75*SR),2)); k=knall(.80,2.2); x[:len(k)]=k; x=druck(apply_reverb(x,.34,halle),2.8); t=np.arange(len(x))/SR; m.dazu(zu(x,7000,700,.05,.9)*np.where(t<.10,1,.05+.95*np.exp(-np.maximum(t-.10,0)/.21))[:,None],0,1.)
S=[lade(n) for n in [C+f'rock_falling_0{i}.ogg' for i in(1,2,3,8)]+[C+'rock_breaking_01.ogg',C+'rock_breaking_03.ogg',C+'falling_01.ogg',C+'falling_05.ogg',C+'hit_01.ogg',C+'hit_04.ogg']+[D+f'stones_0{i}.ogg' for i in(1,2,3,4)]]
H_=[lade(n) for n in(W+'impactWood_heavy_000.ogg',W+'impactWood_heavy_003.ogg',D+'item_stone_01.ogg',W+'impactPlate_heavy_000.ogg',C+'hit_06.ogg')]; reg=Mix(2.75)
Z=np.concatenate([.30+.55*r.random(15)**.8,r.uniform(.80,1.35,9),r.uniform(1.3,2.2,6)])      # erst dicht, dann einzeln
for t0 in np.sort(Z):
    s=S[r.integers(len(S))]; v=r.uniform(.50,.92); i=np.arange(int(len(s)/v))*v; q=np.minimum(i.astype(int),len(s)-1); reg.dazu(F(lp,s[q],r.uniform(2400,5600)),t0,(.25+.75*r.random()**1.4)*(1.12-.36*t0),r.uniform(-.9,.9))
for t0,j in((.40,0),(.53,2),(.60,3),(.71,1),(.84,4),(.98,0),(1.17,2)): reg.dazu(F(lp,H_[j],2600),t0,r.uniform(.55,.85),r.uniform(-.5,.5))
g=druck(apply_reverb(reg.x/np.abs(reg.x).max(),.10,nah),1.25); m.dazu(g/np.abs(g).max(),0,.66); raus('regen',m.x,.95,hoch=6800,aus=.35)

# --- 5. Einzelne Steine, die auf Holz schlagen (die Physik des Spiels loest sie aus)
for i,(a,b,v,w) in enumerate(((C+'rock_hit_01.ogg',W+'impactWood_light_000.ogg',.62,.8),(D+'stones_04.ogg',W+'impactWood_medium_001.ogg',.70,.75),(C+'hit_04.ogg',W+'impactWood_light_003.ogg',.60,.7))):
    m=Mix(.24); m.dazu(F(lp,lade(a,v),4200),0,.75).dazu(F(lp,lade(b,w),1800),0,.80); t=np.arange(len(m.x))/SR; raus(f'stein{i+1}',druck(m.x*np.exp(-t/.07)[:,None],1.4),.80,tief=90,hoch=4600,aus=.05)
