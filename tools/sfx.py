import numpy as np, sys
sys.path.insert(0,'/home/claude/audio')
from synth import *
r=np.random.default_rng(11)
room=reverb_ir(sec=0.6,decay=0.35,seed=5)
hall=reverb_ir(sec=2.5,decay=1.8,seed=9)
def modal(modes,dur,seed):
    q=np.random.default_rng(seed); L=int(SR*dur); t=np.arange(L)/SR; x=np.zeros(L)
    for f,a,d in modes:
        f*=q.uniform(0.97,1.03)
        x+=a*np.exp(-t/d)*np.sin(2*np.pi*f*t+q.uniform(0,6.28))
    return x
def transient(dur,lo,hi,amp,seed):
    q=np.random.default_rng(seed); n=int(SR*dur)
    z=q.standard_normal(n)*np.exp(-np.arange(n)/(SR*dur/4))
    return bp(z,lo,hi)*amp
def finish(x,ir,wet,peak):
    x=np.stack([x,x],1)
    if ir is not None: x=apply_reverb(np.vstack([x,np.zeros((len(ir),2))]),wet,ir)
    x=x/np.abs(x).max()*peak
    # Stille am Ende abschneiden
    e=np.abs(x).max(1); k=np.nonzero(e>0.0008)[0][-1]+200
    x=x[:k]; f=min(len(x)//4,int(SR*0.05)); x[-f:]*=np.linspace(1,0,f)[:,None]
    return x
def place(seed):
    q=np.random.default_rng(seed)
    board=modal([(q.uniform(170,230),1.0,0.055),(q.uniform(420,520),0.6,0.035),(q.uniform(780,900),0.35,0.02)],0.35,seed)
    piece=modal([(q.uniform(1300,1600),0.45,0.018),(q.uniform(2700,3100),0.3,0.011),(q.uniform(4100,4600),0.18,0.007)],0.2,seed+1)
    x=board; x[:len(piece)]+=piece
    tr=transient(0.004,1500,7000,0.6,seed+2); x[:len(tr)]+=tr
    return x
for i in range(3):
    save_wav(f'/home/claude/audio/place{i+1}.wav',finish(place(100+i*7),room,0.18,0.7))
# Auswahl: sanftes Anheben, kurzer Holz-Tick
sel=modal([(2300,0.4,0.012),(3600,0.25,0.008)],0.08,5); _t=transient(0.003,2000,8000,0.3,6); sel[:len(_t)]+=_t
save_wav('/home/claude/audio/select.wav',finish(sel,room,0.1,0.35))
# Schlagen: Figur trifft Figur (helles Klacken), dann Aufsetzen
clack=modal([(2100,0.8,0.02),(3400,0.6,0.014),(5200,0.35,0.008)],0.15,21)
_c=transient(0.0045,2500,9000,0.9,22); clack[:len(_c)]+=_c
x=np.zeros(int(SR*0.5)); x[:len(clack)]+=clack
p=place(31); o=int(SR*0.085); x[o:o+len(p)]+=p[:len(x)-o]*1.1
rattle=modal([(2600,0.3,0.01)],0.06,33); o2=int(SR*0.16); x[o2:o2+len(rattle)]+=rattle
save_wav('/home/claude/audio/capture.wav',finish(x,room,0.2,0.85))
# Celesta/Glocke
def bell(m,dur=1.6,amp=1.0):
    f=mtof(m); L=int(SR*dur); t=np.arange(L)/SR
    y=(np.sin(2*np.pi*f*t)*np.exp(-t/0.9)+0.35*np.sin(2*np.pi*f*2*t)*np.exp(-t/0.35)+0.18*np.sin(2*np.pi*f*3.01*t)*np.exp(-t/0.18)+0.1*np.sin(2*np.pi*f*4.2*t)*np.exp(-t/0.08))
    y*=(1-np.exp(-t/0.002))*np.minimum(1,(dur-t)/0.25); return y*amp
def seq(events,length):
    x=np.zeros(int(SR*length))
    for t0,y in events:
        i=int(t0*SR); j=min(len(x),i+len(y)); x[i:j]+=y[:j-i]
    return x
promo=seq([(i*0.075,bell(m,1.4,0.9-0.1*i)) for i,m in enumerate([84,88,91,96])]+[(0.32,bell(100,1.6,0.35))],2.2)
save_wav('/home/claude/audio/promote.wav',finish(promo,hall,0.35,0.6))
join=seq([(0,bell(76,1.3,0.8)),(0.14,bell(83,1.5,0.7))],1.8)
save_wav('/home/claude/audio/join.wav',finish(join,hall,0.3,0.45))
# Sieg: Klavier-Arpeggio C-Dur 9 + Glocken
def pn(m,d,v):
    return piano_note(m,int(np.clip(round(v*8),1,8)),max(1,int(round(d*8))))
win=seq([(0,pn(48,2.6,0.7)),(0,pn(55,2.6,0.6)),(0.09,pn(64,2.5,0.65)),(0.18,pn(67,2.4,0.65)),(0.27,pn(72,2.3,0.7)),(0.36,pn(74,2.2,0.6)),(0.45,pn(76,2.1,0.75)),(0.6,pn(79,2.0,0.8)),(0.75,pn(84,1.9,0.85)),
         (0.75,bell(96,1.8,0.25)),(0.9,bell(100,1.8,0.2)),(1.05,bell(103,1.8,0.18))],4.5)
save_wav('/home/claude/audio/win.wav',finish(win,hall,0.35,0.8))
# Niederlage: sanft absteigend in a-Moll
lose=seq([(0,pn(76,0.5,0.5)),(0.35,pn(72,0.5,0.45)),(0.7,pn(69,0.6,0.45)),(1.1,pn(45,2.2,0.5)),(1.1,pn(52,2.2,0.4)),(1.12,pn(60,2.2,0.45)),(1.14,pn(64,2.2,0.45))],4.0)
save_wav('/home/claude/audio/lose.wav',finish(lose,hall,0.35,0.6))
print('ok')
