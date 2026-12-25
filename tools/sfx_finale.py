# Klaenge zum Koenigsschlag: Licht aus, Herzklopfen, Hieb, Abrutschen, Sprung. Alles tief bis mittel, keine schrillen Hoehen.
# Aufruf: python3 sfx_finale.py <Ordner fuer die wav-Dateien>
import sys,os; O=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
import numpy as np
from synth import SR,lp,hp,bp,reverb_ir,apply_reverb,save_wav
r=np.random.default_rng(25)
def zeit(d): return np.arange(int(SR*d))/SR
def band(x,mitte,breit,P=220):                       # Rauschband mit wandernder Mitte
    n=len(x); h=max(64,n//P); w=np.hanning(2*h); x=np.concatenate([x,np.zeros(2*h)]); out=np.zeros(n+2*h)
    for i in range(0,n,h):
        m=mitte[min(n-1,i)]; out[i:i+2*h]+=bp(x[i:i+2*h],m*(1-breit*.45),m*(1+breit*.6))*w
    return out[:n]
def stoss(t,t0,f0,f1,d,zieh=.03):                    # tiefer Schlag mit Obertoenen, damit ihn auch ein Handy wiedergibt
    g=np.maximum(t-t0,0); f=f1+(f0-f1)*np.exp(-g/zieh); p=2*np.pi*np.cumsum(np.where(t>=t0,f,0))/SR
    return np.where(t>=t0,np.tanh((np.sin(p)+.45*np.sin(2*p+.3)+.22*np.sin(3*p))*1.6)*np.exp(-g/d)*np.minimum(1,g/.002),0)
def klang(t,t0,fs,ds,a): g=np.maximum(t-t0,0); return np.where(t>=t0,sum(k*np.sin(2*np.pi*f*g+i)*np.exp(-g/d) for i,(f,d,k) in enumerate(zip(fs,ds,a)))*np.minimum(1,g/.0008),0)
def rausch(t,t0,lo,hi,d,an=.001): g=np.maximum(t-t0,0); return np.where(t>=t0,bp(r.standard_normal(len(t)),lo,hi)*np.exp(-g/d)*np.minimum(1,g/an),0)
def raus(name,x,hall,ir,spitze,tief=30,hoch=6500):
    s=x if x.ndim==2 else np.stack([x,x],1); s=apply_reverb(np.vstack([s,np.zeros((len(ir),2))]),hall,ir)[:len(x)]; s=lp(hp(s.T,tief),hoch).T; k=int(.03*SR); s[-k:]*=np.linspace(1,0,k)[:,None]; s=s/np.abs(s).max()*spitze; save_wav(f'{O}/{name}.wav',s)
    print(name,'%.2fs RMS %.1f dB'%(len(s)/SR,20*np.log10(np.sqrt(np.mean(s**2)))))
klein,gross=reverb_ir(.5,.55,7),reverb_ir(1.3,.7,8)
# Schwerer Schalter, das Licht faellt aus
t=zeit(1.25); x=.9*klang(t,.004,[212,331,517,804,1190],[.09,.07,.055,.035,.02],[1,.8,.6,.35,.18])+.5*rausch(t,.004,500,3200,.010)+.55*klang(t,.052,[186,298,462,730],[.12,.09,.06,.04],[1,.7,.5,.3])+.4*rausch(t,.052,350,2400,.016)+1.1*stoss(t,.054,130,62,.13)
f=54+92*np.exp(-t/.30); p=2*np.pi*np.cumsum(f)/SR; x+=.34*(np.sin(p)+.7*np.sin(2*p)+.45*np.sin(3*p)+.25*np.sin(5*p))*np.exp(-t/.34)*np.minimum(1,t/.05)
raus('licht',x,.22,gross,.74,hoch=4200)
# Herzschlag: bu-bumm
t=zeit(.62); x=.62*stoss(t,.010,112,58,.085,.022)+.78*stoss(t,.185,98,50,.115,.026)+.75*klang(t,.010,[212,318,455],[.050,.038,.024],[1,.7,.4])+.95*klang(t,.185,[188,282,410],[.066,.050,.030],[1,.75,.4])+.30*rausch(t,.010,180,900,.018,.003)+.36*rausch(t,.185,160,800,.024,.003); raus('herz',x,.12,klein,.86,hoch=1500)
# Hieb: kurzes Ausholen, Schnitt bei 0,12 s, dann klingt die Klinge aus
t=zeit(1.35); T0=.12; n=len(t); hue=np.where(t<T0,(t/T0)**2.2,np.exp(-(t-T0)/.10)); w=band(r.standard_normal(n),np.where(t<T0,380+1500*(t/T0)**1.6,700+1180*np.exp(-np.maximum(t-T0,0)/.07)),.8); w=w/np.abs(w).max()*hue
ring=klang(t,T0,[611,948,1387,1846,2493,3120],[.52,.44,.34,.26,.17,.10],[.7,1,.85,.6,.34,.16])*(1+.18*np.sin(2*np.pi*7.3*t))
x=1.0*w+.62*rausch(t,T0,900,5200,.022)+.20*ring+.95*stoss(t,T0,170,66,.12); L=x+.05*klang(t,T0+.004,[948*1.004,1387*.997],[.4,.3],[1,.8]); R_=x+.05*klang(t,T0+.007,[948*.996,1387*1.003],[.4,.3],[1,.8])
raus('hieb',np.stack([L,R_],1),.20,gross,.86,hoch=5600)
# Stein auf Stein: ruckelt an, wird schneller, reisst ab
t=zeit(.74); n=len(t); u=np.clip(t/.60,0,1); tr=2*np.pi*np.cumsum(38+120*u**1.5)/SR; korn=(.35+.65*np.clip(np.sin(tr),0,1)**2)*(1+.35*np.interp(t,np.linspace(0,.74,60),r.standard_normal(60)))
g=band(r.standard_normal(n),420+520*u,.95)*korn; g=g/np.abs(g).max()*(.18+.82*u**1.3)*np.minimum(1,t/.03)*np.where(t<.60,1,np.exp(-(t-.60)/.018)); b=bp(r.standard_normal(n),110,320); g+=b/np.abs(b).max()*.7*korn*u*np.where(t<.60,1,np.exp(-(t-.60)/.02))
raus('rutsch',g+.35*klang(t,.006,[240,402,655],[.03,.022,.015],[1,.7,.4]),.10,klein,.62,tief=80,hoch=3600)
# Sprung und Sturz: Luftzug, der zum Aufprall hin anschwillt (Einschlag nach 0,46 s)
t=zeit(.56); n=len(t); a=np.clip(t/.34,0,1); b=np.clip((t-.32)/.14,0,1); hue=.55*np.sin(np.pi*np.clip(t/.34,0,1))**1.2+1.0*b**2.0*np.where(t<.47,1,np.exp(-(t-.47)/.012)); w=band(r.standard_normal(n),300+420*np.sin(np.pi*a/2)+700*b**2,.9)
raus('wusch',w/np.abs(w).max()*hue,.06,klein,.58,tief=90,hoch=3200)
