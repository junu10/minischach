# Lounge-Pop: warmer Bass, tiefes E-Piano, weicher Beat. Keine hohen Toene, keine Lead-Melodie.
import sys; sys.path[:0]=['/home/claude/audio','.']
from pop import *
BARS=32; s=Song(98,BARS); K=kick(.8,.4)
def rim(): 
    t=np.arange(int(SR*.12))/SR; return (np.sin(2*np.pi*410*t)+.6*np.sin(2*np.pi*690*t))*np.exp(-t/.014)+bp(R.standard_normal(len(t)),600,2600)*np.exp(-t/.02)*.5
def shk():
    t=np.arange(int(SR*.07))/SR; return bp(R.standard_normal(len(t)),1600,3200)*np.sin(np.pi*t/.07)**2*.3
RM,SH,CL=rim(),shk(),lp(clap(),2400)
prog=[(38,[53,57,60,64]),(43,[53,57,59,64]),(36,[52,55,59,62]),(45,[52,55,60,64]),(41,[53,57,60,64]),(40,[52,55,59,62]),(38,[53,57,60,64]),(43,[53,55,59,62])]
b1=[(0,0,.7),(1.5,0,.35),(2,7,.4),(2.75,10,.2),(3,12,.35),(3.5,7,.4)]; b2=[(0,0,.9),(1.5,12,.3),(2.5,0,.45),(3.25,-2,.2),(3.5,0,.35)]
for b in range(BARS):
    root,ch=prog[b%8]; sec=b//8; brk=sec==2 and b%8<4
    for st,o,d in (b1 if b%2 else b2): s.add('bass',bass_note(root-(0 if root<40 else 12)+o,s.bt*d,'saw',620,150,.09,.4,1.),s.T(b,st),1. if not brk else .6)
    for st,d,g in((0,1.3,.9),(1.75,.5,.6),(2.5,1.2,.75)): s.add('music',epiano(ch,s.bt*d),s.T(b,st),g*.75,R.uniform(-.15,.15))
    if sec: s.add('music',supersaw(ch[:3],4*s.bt*.98,620,(-9,0,9),.5,.6,.85,14),s.T(b,0),.32)
    if b>=2 and not brk:
        for q in((0,2.5) if b%2 else (0,1.75,2.5)): s.add('drums',K,s.T(b,q),.85); s.kicks.append(s.T(b,q))
        for q in(1,3): s.add('drums',RM,s.T(b,q),.55,.1); s.add('drums',CL,s.T(b,q),.35 if sec else 0)
        for q in range(8): s.add('drums',SH,s.T(b,q/2+(.06 if q%2 else 0)),.5 if q%2 else .3,-.3)
ir=reverb_ir(1.8,1.3,14); g=sidechain(s,.3)
mix=apply_reverb(s.bus['drums'],.08,ir)+s.bus['bass']*sidechain(s,.3,.1)*.95+apply_reverb(s.bus['music'],.25,ir)*g*.85
mix=lp(hp(mix.T,32),3000).T; n=int(SR*BARS*4*s.bt); tail=mix[n:]; mix=mix[:n].copy(); mix[:len(tail)]+=tail
mix=mix/np.percentile(np.abs(mix),99.9)*.75; mix=np.tanh(mix*1.15); mix*=10**((-19.5-20*np.log10(np.sqrt((mix**2).mean())))/20)
X=np.abs(np.fft.rfft(mix.mean(1)))**2; f=np.fft.rfftfreq(len(mix),1/SR); print('Musik %.0fs peak %.2f >2kHz %.2f%%'%(n/SR,np.abs(mix).max(),100*X[f>2000].sum()/X.sum()))
save_wav(sys.argv[1]+'/music.wav',np.clip(mix,-.98,.98))
