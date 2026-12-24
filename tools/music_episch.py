# Episch: treibender Bass, Taikos, Chor und tiefes Blech. Keine hohen Toene, keine Lead-Melodie.
import sys; sys.path[:0]=['/home/claude/audio','.']
from pop import *
_e=open('/home/claude/audio/epic.py').read(); exec(_e[_e.index('def taiko'):_e.index('BPM=88')])
BARS=32; s=Song(104,BARS); K=kick(1.1,.5); T1,T2=taiko(1.),taiko(.6)
def sn():
    t=np.arange(int(SR*.5))/SR; return bp(R.standard_normal(len(t)),350,2400)*np.exp(-t/.13)+np.sin(2*np.pi*150*t)*np.exp(-t/.09)
SN=sn()
prog=[(38,[50,53,57]),(34,[50,53,58]),(41,[48,53,57]),(36,[48,52,55]),(38,[50,53,57]),(34,[50,53,58]),(43,[50,55,58]),(45,[49,52,57])]
pat=[0,0,12,0,0,12,0,10,0,0,12,0,0,7,10,12]; cache={}
def C(f,k,*a):
    if (k,a) not in cache: cache[(k,a)]=f(*[list(x) if isinstance(x,tuple) else x for x in a])
    return cache[(k,a)]
for b in range(BARS):
    root,ch=prog[b%8]; sec=b//8; full=sec in(1,3); brk=sec==2 and b%8<4; lo=root-12
    for e,o in enumerate(pat): # Bass und tiefe Streicher treiben gemeinsam
        s.add('bass',C(bass_note,'b',lo+o,s.bt*.2,'saw',1100 if full else 800,170,.06,.8,.75),s.T(b,e/4),(.95 if e%4==0 else .72)*(.6 if brk else 1))
        s.add('music',C(stringnote,'s',root+o,s.bt*.2,1000 if full else 700,.004,.05),s.T(b,e/4),.30+.1*(e%4==0),-.3 if e%2 else .25)
    if sec: s.add('music',C(choir,'c',tuple(ch),4*s.bt*.95),s.T(b,0),.95 if full else .6)
    if full or (sec==2 and not brk): s.add('music',C(brass,'h',tuple([c-12 for c in ch]),4*s.bt*.92),s.T(b,0),.34 if full else .2)
    if b>=2 and not brk:
        for q in((0,1.5,2.5) if b%2 else (0,.75,2.5)): s.add('drums',K,s.T(b,q),.95); s.kicks.append(s.T(b,q))
        for q in(1,3): s.add('drums',SN,s.T(b,q),.75 if full else .5)
    if full or brk or b%4==0:
        for q,v in((0,1.),(1.5,.55),(2.5,.6),(3.5,.55)): s.add('drums',T1 if v==1 else T2,s.T(b,q),v*(.8 if full or brk else .5),R.uniform(-.3,.3))
    if b%8==7:
        for k in range(8): s.add('drums',T2,s.T(b,2+k/4),.3+.08*k,(k-4)*.1)
ir=reverb_ir(3.,2.4,14); g=sidechain(s,.35)
mix=apply_reverb(s.bus['drums'],.2,ir)+s.bus['bass']*sidechain(s,.35,.1)*.9+apply_reverb(s.bus['music'],.32,ir)*g*.85
# Fuer Handy-Lautsprecher: Obertoene des Basses und die Mitten anheben, tiefsten Bass zuegeln
bh=s.bus['bass']; bh=np.tanh(bh/np.abs(bh).max()*6); bh=lp(hp(bh.T,170),1500).T
mix=mix-.5*lp(mix.T,95).T+bh*sidechain(s,.35,.1)*.55*np.sqrt((mix**2).mean())/np.sqrt((bh**2).mean())
mix=mix+1.1*lp(hp(mix.T,190),1900).T
mix=lp(hp(mix.T,32),3400).T; n=int(SR*BARS*4*s.bt); tail=mix[n:]; mix=mix[:n].copy(); mix[:len(tail)]+=tail
mix=mix/np.percentile(np.abs(mix),99.9)*.85; mix=np.tanh(mix*1.35); mix*=10**((-18-20*np.log10(np.sqrt((mix**2).mean())))/20)
X=np.abs(np.fft.rfft(mix.mean(1)))**2; f=np.fft.rfftfreq(len(mix),1/SR); q=lambda a,b:100*X[(f>=a)&(f<b)].sum()/X.sum(); print('Musik %.0fs peak %.2f | <150 Hz %.0f%% 150-2k %.0f%% >2k %.2f%%'%(n/SR,np.abs(mix).max(),q(0,150),q(150,2000),q(2000,22050)))
save_wav(sys.argv[1]+'/music.wav',np.clip(mix,-.98,.98))
