import sys; sys.path.insert(0,'/home/claude/audio')
from pop import *
K=kick()
def snare_dark():
    n=int(SR*0.35); t=np.arange(n)/SR
    nz=bp(R.standard_normal(n),500,3200)*np.exp(-t/0.12)
    return nz*0.9+np.sin(2*np.pi*170*t)*np.exp(-t/0.07)*0.8
def clap_dark(): return lp(clap(),3000)
def tick():   # weicher, tiefer Hi-Hat-Ersatz
    n=int(SR*0.05); t=np.arange(n)/SR
    return bp(R.standard_normal(n),1800,3500)*np.exp(-t/0.012)*0.3
SN=snare_dark(); CL=clap_dark(); TK=tick()
BARS=32
s=Song(112,BARS)
prog=[(57,[57,60,64]),(53,[57,60,65]),(48,[55,60,64]),(55,[55,59,62])]
lead=[[(64,0,.5),(67,.5,.5),(69,1,1),(67,2,.5),(64,2.5,1)],[(65,0,.5),(64,.5,.5),(60,1,1.5),(57,3,1)],
      [(60,0,.5),(64,.5,.5),(67,1,1),(72,2,1),(71,3,.5),(67,3.5,.5)],[(67,0,1.5),(62,1.5,.5),(59,2,2)]]
for bar in range(BARS):
    root,ch=prog[bar%4]
    breakdown=16<=bar<20
    if not breakdown:
        for b in range(4):
            s.add('drums',K,s.T(bar,b)); s.kicks.append(s.T(bar,b))
            if b in(1,3): s.add('drums',SN,s.T(bar,b),0.8); s.add('drums',CL,s.T(bar,b),0.35)
            s.add('drums',TK,s.T(bar,b+0.5),0.5,0.3)
    for e in range(8):
        m=root-24+(12 if e%2 else 0)
        s.add('bass',bass_note(m,s.bt*0.45,'saw',1500,220,0.07,0.7,0.6),s.T(bar,e/2),0.95 if not breakdown else 0.5)
    s.add('music',supersaw(ch,4*s.bt*0.98,1100,a=0.02),s.T(bar,0),0.6)
    if bar>=4 and not breakdown:
        for e in range(8):
            s.add('music',pluck(ch[e%3],s.bt*0.4,1800,350,'saw',0.08),s.T(bar,e/2),0.18,0.35 if e%2 else -0.35)
    if False:  # Lead-Melodie entfernt (gefiel nicht)
        for m,st,d in lead[bar%4]:
            x=supersaw([m],d*s.bt*0.95,1500,(-8,0,8),0.01,0.2,0.75,30)
            s.add('fx',x,s.T(bar,st),0.75)
# Mix als nahtlose Schleife
g=sidechain(s,0.55); ir=reverb_ir(2.0,1.6,4)
mus=apply_reverb(s.bus['music'],0.28,ir)*g
fx=apply_reverb(s.bus['fx'],0.3,ir)
bass=s.bus['bass']*sidechain(s,0.4,0.1)
mix=s.bus['drums']+bass*0.9+mus*0.8+fx*0.6
mix=lp(hp(mix.T,30),4200).T
n=int(SR*BARS*4*s.bt); tail=mix[n:]; mix=mix[:n].copy(); mix[:len(tail)]+=tail
mix=mix/np.percentile(np.abs(mix),99.9)*0.8; mix=np.tanh(mix*1.2)/np.tanh(1.2)
pre=mix/np.abs(mix).max()*0.93
save_wav('/home/claude/audio/probe1b.wav',pre)
game=pre*10**((-21-20*np.log10(np.sqrt((pre**2).mean())))/20)
print('dauer %.1fs  game rms -21 dB peak %.2f'%(n/SR,np.abs(game).max()))
save_wav('/home/claude/audio/music_game.wav',game)
