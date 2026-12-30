# Acid-Linie: eigene Nachbildung eines alten Bass-Synthesizers. Eine Welle, ein pfeifender Diodenfilter, Betonung und Gleiten. Vierfach überabgetastet
import numpy as np
from numba import njit
from scipy.signal import resample_poly,butter,sosfilt
SR=44100;UE=4
def _eichung():   # Bei welcher Frequenz schwingt der Filter? (Phase −180°, Verstärkung 1/17)
    A=np.array([[-2,2,0,0],[1,-2,1,0],[0,1,-2,1],[0,0,1,-2]],float);B=np.array([2,0,0,0.]);w=np.linspace(.05,4,20000);H=np.array([np.linalg.solve(1j*x*np.eye(4)-A,B)[3] for x in w[::20]]);p=np.unwrap(np.angle(H));i=np.argmin(abs(p+np.pi));return w[::20][i],1/abs(H[i])
WS,KS=_eichung()
@njit(cache=True)
def _lauf(N,sps,f,an,ak,gl,cut,res,env,dec,saeg,hub,kk,ws):
    fs=44100.*4;y=np.zeros(N);ph=0.;fc=f[0];ft=f[0];m=0.;v=0.;tor=0.;wo=0.;a_=0.;y1=y2=y3=y4=0.;hx=0.;hy=0.;alt=-1;n=len(f);ho=np.exp(-2*np.pi*120/fs);kg=1-np.exp(-1/(fs*.022));kv=1-np.exp(-1/(fs*.0012));kr=1-np.exp(-1/(fs*.006));kw=1-np.exp(-1/(fs*.028));frei=0.;dcx=0.;dcy=0.;glei=False
    for i in range(N):
        q=i/sps;k=int(q)
        if k>=n:break
        r=q-k
        if k!=alt:
            alt=k
            if an[k]:
                ft=f[k];glei=k>0 and an[k-1] and gl[k-1]
                if not glei:fc=ft;m=1.;frei=1.
                a_=ak[k] if not glei else max(a_*.6,ak[k])
                if glei and ak[k]>0:m=max(m,.75)
                tor=1.
            else:tor=0.
        if an[k] and not gl[k] and r>.56:tor=0.
        if glei:fc+=(ft-fc)*kg
        j=min(k+1,n-1);C=cut[k]+(cut[j]-cut[k])*r;R=res[k]+(res[j]-res[k])*r;E=env[k]+(env[j]-env[k])*r;D=dec[k]+(dec[j]-dec[k])*r
        dt=fc/fs;ph+=dt
        if ph>=1:ph-=1
        x=2*ph-1
        if ph<dt:t=ph/dt;x-=t+t-t*t-1
        elif ph>1-dt:t=(ph-1)/dt;x-=t*t+t+t+1
        p2=ph+.5 if ph<.5 else ph-.5;z=2*p2-1
        if p2<dt:t=p2/dt;z-=t+t-t*t-1
        elif p2>1-dt:t=(p2-1)/dt;z-=t*t+t+t+1
        w=saeg*x+(1-saeg)*(x-z)*.8
        m*=np.exp(-1/(fs*(D*(.45 if a_>0 else 1.))));wo+=(m*a_-wo)*kw
        v+=((1. if tor>0 else 0.)-v)*(kv if tor>0 else kr);frei*=np.exp(-1/(fs*1.6))
        c=C*2**(E*m+hub*wo);c=min(max(c,60.),7000.);b=2*np.pi*c/ws/fs
        fb=R*kk*np.tanh(y4*1.15)/1.15;hy=ho*(hy+fb-hx);hx=fb;u=w*.55-hy
        y1+=2*b*(u-y1+y2);y2+=b*(y1-2*y2+y3);y3+=b*(y2-2*y3+y4);y4+=b*(y3-2*y4)
        o=y4*v*(.62+.38*frei)*(1+.75*a_*(.35+.65*m));dcy=.9997*(dcy+o-dcx);dcx=o;y[i]=dcy
    return y
def saeure(s,plan,cut,res,env,dec,saeg=1.,hub=1.1):
    """plan: je Sechzehntel None oder (Ton, Betonung 0…1, gleiten). cut, res, env, dec: Werte je Sechzehntel (Hz, 0…1, Oktaven, Sekunden)"""
    n=len(plan);an=np.array([p is not None for p in plan]);f=np.zeros(n);l=440*2**((next(p for p in plan if p)[0]-69)/12)
    for i,p in enumerate(plan):
        if p:l=440*2**((p[0]-69)/12)
        f[i]=l
    ak=np.array([p[1] if p else 0. for p in plan]);gl=np.array([bool(p and p[2]) for p in plan]);sps=s.s16*SR*UE
    y=_lauf(int(n*sps),sps,f,an,ak,gl,*[np.asarray(np.broadcast_to(x,n),float).copy() for x in(cut,res,env,dec)],saeg,hub,KS,WS)
    y=resample_poly(y,1,UE);o=np.zeros(s.L);m=min(len(y),s.L);o[:m]=y[:m];return o
def linie(text):
    """Acid-Muster als Text: Zahl = Halbtöne über dem Grundton, t und T = Terz des Akkords (T eine Oktave höher), ! betont, ~ gleitet zum nächsten, . Pause"""
    o=[]
    for w in text.split():
        if w=='.':o.append(None);continue
        z=w.replace('!','').replace('~','');o.append((z if z in 'tT' else int(z),1. if '!' in w else 0.,'~' in w))
    assert len(o)==16,(len(o),text);return o
def setze(muster,grund,terz):   # Muster auf einen Akkord legen
    return [p and (grund+(terz if p[0]=='t' else terz+12 if p[0]=='T' else p[0]),p[1],p[2]) for p in muster]
if __name__=='__main__':
    print('Eichung',WS,KS)
