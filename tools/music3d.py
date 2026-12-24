# "Frost und Glut", lange Fassung: dunkler Synth-Bass, grosse Trommeln, keine hohen Toene, keine Lead-Melodie.
# Zehn Abschnitte zu acht Takten: erst das bekannte Stueck, dann neue Akkordfolgen, Bassfiguren, Zupfmuster, ein ruhiger Teil und ein Schluss, der nahtlos in den Anfang uebergeht.
# Aufruf: python3 music3d.py <Ordner>
import sys,os; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
from pop import *
BARS=80; s=Song(104,BARS); K=kick(1.1,.5); cache={}
def C(f,*a):
    k=(f.__name__,)+tuple(tuple(x) if isinstance(x,list) else x for x in a)
    if k not in cache: cache[k]=f(*a)
    return cache[k]
def tom(f=80,d=.5):
    t=np.arange(int(SR*1.))/SR; return np.tanh((np.sin(2*np.pi*np.cumsum(f*.62+f*.7*np.exp(-t/.045))/SR)*np.exp(-t/d*2.2)+lp(R.standard_normal(len(t)),420)*np.exp(-t/.05)*1.1)*1.3)
def sn():
    t=np.arange(int(SR*.5))/SR; return bp(R.standard_normal(len(t)),350,2600)*np.exp(-t/.13)+np.sin(2*np.pi*160*t)*np.exp(-t/.08)*.9
def tk():
    t=np.arange(int(SR*.05))/SR; return bp(R.standard_normal(len(t)),1500,3000)*np.exp(-t/.011)*.3
def rim():
    t=np.arange(int(SR*.12))/SR; return (np.sin(2*np.pi*410*t)+.6*np.sin(2*np.pi*690*t))*np.exp(-t/.014)+bp(R.standard_normal(len(t)),600,2600)*np.exp(-t/.02)*.5
def shk():
    t=np.arange(int(SR*.07))/SR; return bp(R.standard_normal(len(t)),1600,3200)*np.sin(np.pi*t/.07)**2*.3
T1,T2,SN,TK,RM,SH=tom(92),tom(66,.8),sn(),tk(),rim(),shk()
# Akkordfolgen in d-Moll
PA=[(38,[50,57,62]),(38,[50,57,60]),(34,[50,53,58]),(36,[52,55,60]),(38,[50,57,62]),(41,[48,53,57]),(43,[50,55,58]),(45,[49,52,57])]
PB=[(34,[50,53,58]),(36,[52,55,60]),(38,[50,53,57]),(38,[50,57,60]),(43,[50,55,58]),(34,[50,53,58]),(36,[48,52,55]),(45,[49,52,57])]
PC=[(43,[50,55,58]),(38,[50,53,57]),(34,[50,53,58]),(41,[48,53,57]),(43,[50,55,58]),(38,[50,53,57]),(36,[48,52,55]),(45,[49,52,57])]
PD=[(38,[50,57,62]),(36,[48,55,60]),(34,[50,53,58]),(45,[49,52,57]),(38,[50,57,62]),(36,[48,55,60]),(43,[50,55,58]),(45,[49,52,57])]
_=None
BA=[0,_,0,12,_,0,_,0,0,_,12,_,0,0,10,12]; BB=[0,_,_,0,_,_,0,_,12,_,_,0,_,_,7,10]; BD=[0,_,12,_,0,_,12,0,_,0,12,_,0,_,10,7]; BE=[0,0,_,12,_,0,0,_,0,_,12,0,_,7,10,_]
# Abschnitt: Akkorde, Bass, Bassfilter, Flaechenfilter, Zupfmuster, Trommeln, Tasten
TEIL=[(PA,BA,900,700,0,'normal',0),(PA,BA,1300,950,1,'normal',0),(PA,BA,900,700,0,'pause',0),(PA,BA,1300,950,1,'normal',0),
      (PB,BB,950,760,0,'halb',1),(PB,BB,1250,900,3,'drei',1),(PC,None,600,640,4,'ruhig',2),(PD,BD,1350,980,2,'normal',0),(PD,BE,1150,860,1,'drei',1),(PA,BA,1050,760,5,'aus',0)]
for b in range(BARS):
    pr,ba,bc,pc,arp,tr,ta=TEIL[b//8]; q8=b%8; root,ch=pr[q8]; sec=b//8; brk=tr=='pause' and q8<4
    # Bass
    if ba:
        cut=int(bc*(1 if sec<4 else .86+.32*q8/7)//25*25)
        for e,o in enumerate(ba):
            if o is not None: s.add('bass',C(bass_note,root-12+o,s.bt*.21,'saw',cut,170,.06,.9,.7),s.T(b,e/4),(.95 if not brk else .55)*(1 if sec<4 or e%4==0 else .88))
    else: # ruhiger Teil: lange Toene
        s.add('bass',C(bass_note,root-12,s.bt*2.3,'saw',520,150,.35,.4,1.),s.T(b,0),.80); s.add('bass',C(bass_note,root,s.bt*.8,'saw',600,160,.2,.4,.8),s.T(b,2.5),.42)
    # Flaeche
    s.add('music',C(supersaw,ch,4*s.bt*.98,pc,(-11,-4,4,11),.25 if tr!='ruhig' else .7,.4,.85,20),s.T(b,0),.6 if tr!='ruhig' else .72)
    if tr=='ruhig' and q8>=4: s.add('music',C(supersaw,[c-12 for c in ch[:2]],4*s.bt*.98,420+60*(q8-4),(-9,0,9),.5,.4,.9,14),s.T(b,0),.42)
    # Zupfmuster
    if arp==1:
        for e,i in enumerate((0,2,1,2,0,2,1,2) if sec<8 or b%2 else (0,1,2,1,0,1,2,0)): s.add('music',C(pluck,ch[i],s.bt*.4,1300,260,'saw',.09),s.T(b,e/2),.2,.4 if e%2 else -.4)
    if arp==2:
        for e,i in enumerate((0,1,2,1)*4): s.add('music',C(pluck,ch[i],s.bt*.22,1150,240,'saw',.07),s.T(b,e/4),(.21 if e%4==0 else .13 if e%2 else .16),(-.5,.15,.5,-.15)[e%4])
    if arp in(3,4):
        for (p,i),v in zip(((0,0),(.75,1),(1.5,2),(2.25,1),(3,2),(3.5,0)),(1,.7,.9,.7,1,.6)):
            if arp==3 or q8>=2: s.add('music',C(pluck,ch[i],s.bt*.6,1200 if arp==3 else 800,250,'saw',.12),s.T(b,p),(.24 if arp==3 else .20)*v,(i-1)*.45)
    if arp==5 and q8<6:
        for e,i in enumerate((0,2,1,2,0,2,1,2)): s.add('music',C(pluck,ch[i]-12,s.bt*.4,1000,240,'saw',.10),s.T(b,e/2),.24*(1-q8/8),.3 if e%2 else -.3)
    # Tasten: weiche Akkorde auf den Zwischenzeiten
    if ta==1:
        for p,d,v in(((.5,.5,.9),(1.75,.5,.7),(3,.9,1.)) if b%2 else ((0,.9,1.),(1.5,.5,.75),(2.5,.6,.85))): s.add('music',C(epiano,ch,s.bt*d),s.T(b,p),.30*v,-.2 if b%2 else .2)
    if ta==2:
        s.add('music',C(epiano,[c for c in ch],s.bt*3.),s.T(b,0),.42,-.15); s.add('music',C(epiano,[ch[1],ch[2]],s.bt*1.2),s.T(b,2.75),.26,.25)
    # Trommeln
    an=(b>=2) and not brk and tr!='ruhig'; duenn=tr=='aus' and q8>=4
    if an and not (tr=='aus' and q8>=6):
        kk={'halb':((0,2.75) if b%2 else (0,1.75)),'drei':((0,.75,1.5,2.75) if b%2 else (0,1.5,2.25,3.5))}.get(tr,(0,1.5,2.5) if b%2 else (0,1.5,2.5,3.75))
        for q in((0,2.5) if duenn else kk): s.add('drums',K,s.T(b,q),1); s.kicks.append(s.T(b,q))
        if not duenn:
            for q in((2,) if tr=='halb' else (1,3)): s.add('drums',SN,s.T(b,q),.75)
        if tr in('halb','drei'):
            for q in(.75,1.75,3.25) if b%2 else (1.25,3.75): s.add('drums',RM,s.T(b,q),.34,.35)
            for q in range(8): s.add('drums',SH,s.T(b,q/2+(.05 if q%2 else 0)),.55 if q%2 else .32,-.3)
        else:
            for q in np.arange(.5,4): s.add('drums',TK,s.T(b,q),.5,.3)
    if brk:
        for q in(0,.75,1.5,3): s.add('drums',T2,s.T(b,q),.75)
    if tr=='ruhig':
        if q8<6:
            for q,v in((0,.7),(2.75,.35)): s.add('drums',T2,s.T(b,q),v,-.15 if q else 0)
        else: # Steigerung zurueck ins volle Stueck
            for k in range(8 if q8==6 else 16): s.add('drums',T1 if k%4==3 else T2,s.T(b,k*(.5 if q8==6 else .25)),.30+.5*((q8-6)*.5+k/32),((k%4)-1.5)*.2)
    elif (q8==7 and tr!='aus') or (q8==3 and tr!='halb'):
        for q,t,p in(((2,T1,-.4),(2.5,T1,-.1),(3,T2,.2),(3.25,T2,.3),(3.5,T2,.4)) if sec%3!=2 or sec<4 else ((1.5,T2,.3),(2.25,T1,-.3),(3,T1,-.1),(3.25,T1,.1),(3.75,T2,.4))): s.add('drums',t,s.T(b,q),.7,p)
    if q8==0: s.add('drums',T2,s.T(b,0),1.)
ir=reverb_ir(2.6,2.,14); g=sidechain(s,.5)
mix=apply_reverb(s.bus['drums'],.13,ir)+s.bus['bass']*sidechain(s,.4,.1)*.95+apply_reverb(s.bus['music'],.32,ir)*g*.8
mix=lp(hp(mix.T,30),3600).T; n=int(SR*BARS*4*s.bt); tail=mix[n:]; mix=mix[:n].copy(); mix[:len(tail)]+=tail
mix=mix/np.percentile(np.abs(mix),99.9)*.8; mix=np.tanh(mix*1.25); mix*=10**((-14.2-20*np.log10(np.sqrt((mix**2).mean())))/20)
X=np.abs(np.fft.rfft(mix.mean(1)))**2; f=np.fft.rfftfreq(len(mix),1/SR); print('Musik %.0fs peak %.2f, >2kHz %.2f%%'%(n/SR,np.abs(mix).max(),100*X[f>2000].sum()/X.sum()))
st=int(SR*8*4*s.bt)
for i in range(BARS//8):
    y=mix[i*st:(i+1)*st].mean(1); Y=np.abs(np.fft.rfft(y))**2; F=np.fft.rfftfreq(len(y),1/SR); print('Teil %d  %5.1f dB  150-2000 Hz: %5.1f dB'%(i+1,20*np.log10(np.sqrt((y**2).mean())),10*np.log10(Y[(F>150)&(F<2000)].sum()/Y.sum()*(y**2).mean())))
save_wav(sys.argv[1]+'/music.wav',np.clip(mix,-.98,.98))
