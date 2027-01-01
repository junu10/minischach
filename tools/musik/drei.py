# Drei Vorschläge mit denselben einfachen, warmen Klängen wie „Klassiker“ und „Frost und Glut“ (pop.py): gerade, satt, keine hohen Töne
# „eins“ ist das Stück „Dance“ im Spiel. Aufruf: python drei.py eins
import sys,os;sys.path[:0]=[os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from pop import *
from synth import piano_note
import functools,soundfile as sf
def C(f,*a,_c={}):
    k=(f.__name__,)+tuple(tuple(x) if isinstance(x,list) else x for x in a)
    if k not in _c:_c[k]=f(*a)
    return _c[k]
def zeit(d):return np.arange(int(SR*d))/SR
def sn(ton=170,l=.12):t=zeit(.4);return bp(R.standard_normal(len(t)),450,3000)*np.exp(-t/l)*.9+np.sin(2*np.pi*ton*t)*np.exp(-t/.07)*.85
def tk(a=1700,b=3400,l=.012):t=zeit(.07);return bp(R.standard_normal(len(t)),a,b)*np.exp(-t/l)*.32
def oh(l=.07):t=zeit(.25);return bp(R.standard_normal(len(t)),1900,3600)*np.exp(-t/l)*np.minimum(1,t/.004)*.3
def tom(f=80,d=.5):t=zeit(1.);return np.tanh((np.sin(2*np.pi*np.cumsum(f*.62+f*.7*np.exp(-t/.045))/SR)*np.exp(-t/d*2.2)+lp(R.standard_normal(len(t)),420)*np.exp(-t/.05)*1.1)*1.3)
def donk(m,d,idx=3.2):                       # runder Slap-House-Bass: kurzer „Donk“ am Anfang, darunter ein tiefer Sinus
    n=int(SR*(d+.08));t=np.arange(n)/SR;f=mtof(m)*(1+.5*np.exp(-t/.007));p=2*np.pi*np.cumsum(f)/SR
    x=np.sin(p+(idx*np.exp(-t/.055)+.55)*np.sin(p))*.75+.35*np.sin(2*p+1.4*np.exp(-t/.04)*np.sin(p*2))*np.exp(-t/.09)+.45*np.sin(p/2)
    return np.tanh(x*env(n,.002,.20,.62,.03,d)*1.5)
def acht(m,d,von=None,g=3.2):                 # 808 mit Obertönen, damit das Handy ihn wiedergibt
    n=int(SR*(d+.1));t=np.arange(n)/SR;f=np.full(n,mtof(m))
    if von is not None:f=mtof(m)+(mtof(von)-mtof(m))*np.exp(-t/.05)
    x=np.sin(2*np.pi*np.cumsum(f*(1+.9*np.exp(-t/.012)))/SR)*np.minimum(1,t/.002)*np.exp(-t/1.1)*np.where(t<d,1,np.exp(-(t-d)/.03));y=np.tanh(x*g+.22)-np.tanh(.22)
    return lp(y,1500)*.8
def klavier(ms,d):
    X=[piano_note(m,6,max(1,int(d*8))) for m in ms];n=min(map(len,X));return sum(x[:n] for x in X)/len(ms)**.6
def kurz(x,e=.27,w=.1):t=np.arange(len(x))/SR;return x*np.clip((e-t)/w,0,1)**1.3
def mischen(s,name,bus,hoch=4000,hallz=2.,laut_=1.25):
    ir=reverb_ir(hallz,1.7,4);m=0
    for k,(g,h,duck,rel) in bus.items():x=s.bus[k];x=apply_reverb(x,h,ir) if h else x;m=m+x*g*(sidechain(s,duck,rel) if duck else 1)
    m=lp(hp(m.T,30),hoch).T;n=int(round(SR*s.bars*4*s.bt));r=m[n:];m=m[:n].copy();m[:len(r)]+=r;m=m/np.percentile(np.abs(m),99.9)*.8;m=np.tanh(m*laut_)
    import studio as S;from handy import handy;from mess import baender,B as BD
    m*=S.db(-14.9-S.laut(m));h=S.laut(handy(m));g=-.5*(h-S.laut(m)+7.6);m=S.begrenzen(m*S.db(g),S.db(-1.2));sf.write(name+'.wav',m,SR,subtype='PCM_16')
    print('%-10s %.0f s  LUFS %.1f  Handy %.1f'%(name,n/SR,S.laut(m),S.laut(handy(m))));print('         ',' '.join('%4.0f'%v for v in baender(m)))
    q=n//(s.bars//8);print('   je 8 Takte',' '.join('%.1f'%S.laut(m[i*q:(i+1)*q]) for i in range(s.bars//8)))
def neu(bpm,takte):
    s=Song(bpm,takte)
    for k in('haken','zupf','perc'):s.bus[k]=np.zeros((s.L,2))
    return s
def kick_(s,K,b,q,g=1):s.add('drums',K,s.T(b,q),g);s.kicks.append(s.T(b,q))

# 1 „Tanzfläche“: Neunziger-Dance. E-Moll, 128. Akkord-Haken im Dreierschlag, rollender Bass neben dem Kick
def eins():
    s=neu(128,48);K=kurz(kick(1.05,.42),.30);SN=sn();CL=lp(clap(),3000);TK=tk();OH=oh();T1,T2=tom(95),tom(68,.7)
    H=[(40,[52,55,59],[64,64,67,66,64,62]),(36,[52,55,60],[64,64,67,66,64,60]),(43,[50,55,59],[62,62,67,66,62,59]),(38,[50,54,57],[62,62,66,64,62,57])]
    RH=[(0,.62),(.75,.62),(1.5,.62),(2.25,.62),(3,.42),(3.5,.42)]
    TEIL=[(900,1,1,0),(1500,1,1,0),(1900,1,1,1),(1000,0,0,0),(1700,1,1,1),(2000,1,1,1)]
    for b in range(48):
        f,tr,ba,zu=TEIL[b//8];q8=b%8;w,ch,top=H[b%4];leise=b//8==3
        if leise:f=(700,750,800,900,1050,1250,1450,1700)[q8]
        if tr or q8>=4:
            for q in range(4):
                if not(q8==7 and q==3):kick_(s,K,b,q,1. if tr else .8)
        if tr:
            for q in(1,3):s.add('drums',SN,s.T(b,q),.55);s.add('drums',CL,s.T(b,q),.5)
            for q in range(4):s.add('perc',OH,s.T(b,q+.5),.9,.15);s.add('perc',TK,s.T(b,q+.25),.35,-.25);s.add('perc',TK,s.T(b,q+.75),.45,-.25)
        if q8==7:
            for q,t,p in((2.5,T1,-.3),(3,T1,0),(3.25,T2,.2),(3.5,T2,.3)):s.add('drums',t,s.T(b,q),.6,p)
        if ba or q8>=4:
            for q in range(4):
                for e,v,o in((.25,.6,0),(.5,1.,0),(.75,.75,12 if q==3 else 0)):s.add('bass',C(bass_note,w-(12 if w>40 else 0)+o,s.bt*.21,'saw',1500,210,.06,.8,.75),s.T(b,q+e),v*(1 if ba else .7))
        for i,(q,l) in enumerate(RH):s.add('haken',C(supersaw,ch+[top[i]],s.bt*l,f,(-10,-4,4,10),.006,.07,.7,24),s.T(b,q),.62)
        s.add('music',C(supersaw,[c for c in ch],4*s.bt*.98,750,(-9,-3,3,9),.2,.4,.85,16),s.T(b,0),.5 if not leise else .75)
        if zu:
            for e,i in enumerate((0,1,2,1,0,1,2,1)):s.add('zupf',C(pluck,ch[i]+12,s.bt*.4,1400,300,'saw',.08),s.T(b,e/2+.25),.2,.45 if e%2 else -.45)
    mischen(s,'eins',dict(drums=(1.3,.06,0,0),perc=(.8,.05,0,0),bass=(.85,0,.35,.07),haken=(.85,.2,.6,.11),music=(.55,.3,.6,.13),zupf=(.8,.35,.4,.1)),4200)

# 2 „Keller“: Slap House. A-Moll, 122. Runder Donk-Bass spielt die Hauptrolle, dazu dunkle Klavierakkorde
def zwei():
    s=neu(122,48);K=kurz(kick(1.1,.45));SN=sn(180,.09);CL=lp(clap(),2800);TK=tk(1600,3200,.014);OH=oh(.06);SNAP=bp(R.standard_normal(int(SR*.12)),900,2600)*np.exp(-zeit(.12)/.02)*.9;T2=tom(70,.7)
    H=[(45,[57,60,64]),(41,[57,60,65]),(48,[55,60,64]),(43,[55,59,62])]
    P1=[(.5,0,.9,.22),(.75,0,.7,.18),(1.5,12,.95,.2),(1.75,0,.7,.2),(2.5,0,1.,.3),(3.25,12,.75,.16),(3.5,7,.9,.22),(3.75,0,.7,.18)];P2=[(.5,0,.9,.22),(.75,0,.7,.18),(1.5,12,.95,.2),(1.75,0,.7,.2),(2.5,0,1.,.2),(2.75,12,.8,.18),(3.25,10,.85,.18),(3.5,7,.9,.2),(3.75,3,.8,.18)]
    for b in range(48):
        a,q8=b//8,b%8;w,ch=H[b%4];ruhe=a==3;voll=a in(2,4,5)
        if not ruhe or q8>=6:
            for q in range(4):
                if not(q8==7 and q==3 and a in(0,2,4)):kick_(s,K,b,q)
        if a>=1 and not ruhe or a==0 and q8>=4:
            for q in(1,3):s.add('drums',SN,s.T(b,q),.5);s.add('drums',CL,s.T(b,q),.5);s.add('perc',SNAP,s.T(b,q),.35,.2)
            for q in range(4):s.add('perc',OH,s.T(b,q+.5),.9,.12)
        if voll:
            for e in range(16):
                if e%4!=2:s.add('perc',TK,s.T(b,e/4),.45 if e%2==0 else .28,-.3)
        if not ruhe or q8>=4:
            for q,o,v,l in(P1 if b%2==0 else P2):
                oo=w+o if not(o==10 and b%4!=3) else w+12
                if o==3:oo=w+(3 if b%4==0 else 4)
                s.add('bass',C(donk,oo,round(l*2*s.bt*.5+.02,4),3.4 if voll else 2.7),s.T(b,q),v)
        for q,l,v in((0,1.4,.8),(1.5,.9,.6),(2.5,1.3,.7)) if not ruhe else((0,3.6,.9),):s.add('haken',C(klavier,ch,l*s.bt),s.T(b,q),v)
        s.add('music',C(supersaw,ch,4*s.bt*.98,900 if voll else 650,(-10,-4,4,10),.25,.4,.85,18),s.T(b,0),.45 if not ruhe else .8)
        if voll:
            for e,i in enumerate((0,2,1,2,0,2,1,2)):s.add('zupf',C(pluck,ch[i],s.bt*.4,1500,280,'saw',.08),s.T(b,e/2),.2,.4 if e%2 else -.4)
        if q8==7:s.add('drums',T2,s.T(b,3.5),.6,.2);s.add('drums',T2,s.T(b,3.25),.4,-.2)
    mischen(s,'zwei',dict(drums=(1.,.05,0,0),perc=(.8,.05,0,0),bass=(.95,0,.3,.06),haken=(.55,.2,.35,.1),music=(.55,.3,.6,.14),zupf=(.8,.35,.4,.1)),4000)

# 3 „Straße“: Trap. D-Moll, 140 im halben Tempo. Tiefer 808 mit Gleiten, Zupfmuster, schwere Snare
def drei():
    s=neu(140,48);K=kurz(kick(1.15,.45),.24);SN=sn(165,.15);CL=lp(clap(),2800);TK=tk(1700,3500,.013);T1,T2=tom(92),tom(64,.9)
    H=[(38,[57,62,65]),(38,[57,62,65]),(34,[58,62,65]),(34,[58,62,65]),(31,[55,58,62]),(31,[55,58,62]),(33,[57,61,64]),(33,[57,61,64])]
    Z=[(0,0),(.75,1),(1.5,2),(2,1),(2.75,2),(3.5,1)]
    BP=[[(0,0,1.9,None),(2.5,0,.9,None),(3.5,0,.45,12)],[(0,0,1.4,None),(1.5,0,.9,None),(3,12,.45,0),(3.5,0,.45,12)]]
    for b in range(48):
        a,q8=b//8,b%8;w,ch=H[q8];ruhe=a==3;voll=a in(2,4,5);g=b%2
        if (a or q8>=0) and not ruhe:
            for q in((0,2.5,3.5) if g==0 else (0,1.5)):kick_(s,K,b,q,.95)
            s.add('drums',SN,s.T(b,2),.95);s.add('drums',CL,s.T(b,2),.7)
            for e in range(8):s.add('perc',TK,s.T(b,e/2),.95 if e%2==0 else .7,.2)
            if voll or a==1:
                R_=[(1.25,.5),(3.25,.55)] if g==0 else [(2.5+i/6,.35+.07*i) for i in(1,2)]+[(3+i/8*1.,.35+.06*i) for i in(1,2,3,5,6,7)]
                for q,v in R_:s.add('perc',TK,s.T(b,q),v,-.2)
            for q,o,l,von in BP[g]:s.add('bass',C(acht,w+o,round(l*s.bt,4),None if von is None else w+von,3.4),s.T(b,q),.95)
        elif ruhe and q8>=4:
            s.add('bass',C(acht,w,3.6*s.bt,None,2.4),s.T(b,0),.6)
        for q,i in Z:
            s.add('zupf',C(pluck,ch[i],s.bt*.6,1700 if not ruhe else 1000,300,'saw',.11),s.T(b,q),.55,.35 if i%2 else -.35)
            if voll:s.add('zupf',C(pluck,ch[i]-12,s.bt*.6,1200,260,'saw',.11),s.T(b,q),.35)
        if b%2==0:s.add('music',C(supersaw,[ch[0]-12]+ch,8*s.bt*.98,(700,900,1100,800,1100,1200)[a],(-11,-4,4,11),.3,.5,.85,18),s.T(b,0),.6)
        if q8==7:
            for q,t,p in((3,T1,-.3),(3.25,T1,-.1),(3.5,T2,.2),(3.75,T2,.3)):s.add('drums',t,s.T(b,q),.55,p)
        if q8==0:s.add('drums',T2,s.T(b,0),.8)
    mischen(s,'drei',dict(drums=(1.,.08,0,0),perc=(1.,.05,0,0),bass=(.95,0,.55,.06),music=(.6,.32,.4,.16),zupf=(.95,.32,.3,.12)),4000,2.4)
if __name__=='__main__':
    for f in sys.argv[1:] or('eins','zwei','drei'):globals()[f]()
