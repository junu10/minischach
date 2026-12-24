# Zerbersten: dumpfer Bruch, Druckwelle, schwere Brocken, die aufschlagen. Kein Glasklirren.
import sys; O=sys.argv[1]; exec(open('/home/claude/audio/sfx3d.py').read().split("fin('land'")[0])
import wave
def load(n):
    w=wave.open(f'/home/claude/audio/o3/{n}.wav'); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)[:,0]/32768.
norm=lambda x:x/np.abs(x).max()
fire=norm(load('fire'))
def crack(d=.09): # trockener Riss
    n=int(SR*d); t=np.arange(n)/SR; return bp(N(n),260,2600)*np.exp(-t/.014)+modes(d,[(310,1,.02),(520,.8,.014),(890,.5,.009)])*1.2
def burst(name,s,seed,big=0):
    global r; r=np.random.default_rng(seed)
    ev=[(0,crack(),1.1),(.028,crack(.12),.9),(.05,fire,1.25),(.05,sub(.9,150*s,40*s,.06,.24),1.5),(.05,lp(N(int(SR*.5)),900)*np.exp(-T(.5)/.07),1.8)]
    n=9 if not big else 22
    for i in range(n): # Brocken fallen aufs Brett, werden leiser und dichter
        ev.append((.30+r.exponential(.28 if not big else .6),stone(s*r.uniform(.75,1.35)),r.uniform(.25,.7)))
    fin(name,put(2.4 if not big else 4.6,ev),cave,.16 if not big else .28,.97,2.3,4600)
burst('breakw',1.12,3); burst('breakb',.92,8)
r=np.random.default_rng(5); kg=norm(load('king'))
burst('king_',.8,11,1)
w=wave.open(f'{O}/king_.wav'); a=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)[:,0]/32768.
x=put(5,[(0,a,1.),(.05,kg,.9)]); fin('king',x,cave,.1,1.,2.2,4800)
