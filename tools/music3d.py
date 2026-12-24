# "Frost und Glut", lange Fassung: dunkler Synth-Bass, grosse Trommeln, keine hohen Toene, keine Lead-Melodie.
# Durchgehend dieselbe Akkordfolge, derselbe Bass und dieselben Trommeln wie in der ersten Fassung, nur doppelt so lang.
# Es wechselt allein, ob das leise Zupfmuster mitlaeuft und wie offen das Filter steht.
# Aufruf: python3 music3d.py <Ordner>
import sys,os; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
from pop import *
BARS=64; s=Song(104,BARS); K=kick(1.1,.5); cache={}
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
T1,T2,SN,TK=tom(92),tom(66,.8),sn(),tk()
# d-Moll: Dm Dm Bb C | Dm F Gm A
PA=[(38,[50,57,62]),(38,[50,57,60]),(34,[50,53,58]),(36,[52,55,60]),(38,[50,57,62]),(41,[48,53,57]),(43,[50,55,58]),(45,[49,52,57])]
_=None; BA=[0,_,0,12,_,0,_,0,0,_,12,_,0,0,10,12]
# Abschnitte zu acht Takten: Bassfilter, Flaechenfilter, Zupfmuster (0 aus), kurze Pause der Trommeln am Anfang
TEIL=[(900,700,0,0),(1300,950,1,0),(900,700,0,1),(1300,950,1,0),(950,730,0,0),(1300,950,1,0),(900,700,0,0),(1250,920,1,0)]
for b in range(BARS):
    bc,pc,arp,pause=TEIL[b//8]; q8=b%8; root,ch=PA[q8]; brk=pause and q8<4
    for e,o in enumerate(BA):
        if o is not None: s.add('bass',C(bass_note,root-12+o,s.bt*.21,'saw',bc,170,.06,.9,.7),s.T(b,e/4),.95 if not brk else .55)
    s.add('music',C(supersaw,ch,4*s.bt*.98,pc,(-11,-4,4,11),.25,.4,.85,20),s.T(b,0),.6)
    if arp:
        for e,i in enumerate((0,2,1,2,0,2,1,2)): s.add('music',C(pluck,ch[i],s.bt*.4,1300,260,'saw',.09),s.T(b,e/2),.2,.4 if e%2 else -.4)
    if b>=2 and not brk:
        for q in((0,1.5,2.5) if b%2 else (0,1.5,2.5,3.75)): s.add('drums',K,s.T(b,q),1); s.kicks.append(s.T(b,q))
        for q in(1,3): s.add('drums',SN,s.T(b,q),.75)
        for q in np.arange(.5,4): s.add('drums',TK,s.T(b,q),.5,.3)
    if brk:
        for q in(0,.75,1.5,3): s.add('drums',T2,s.T(b,q),.75)
    if q8 in(3,7):
        for q,t,p in((2,T1,-.4),(2.5,T1,-.1),(3,T2,.2),(3.25,T2,.3),(3.5,T2,.4)): s.add('drums',t,s.T(b,q),.7,p)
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
