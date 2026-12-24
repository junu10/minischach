# Zugsound: eine schwere Figur wird praezise auf ein Holzbrett gesetzt (drei Varianten), dazu ein leises Ratschen, wenn sie sich in Draht aufloest.
# Alles selbst berechnet. Aufruf: python3 sfx_zug.py <Ordner fuer die wav-Dateien>
import sys,os; O=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
exec(open(H+'/sfx3d.py').read().split("fin('land'")[0].replace("sys.path[:0]=['/home/claude/audio','.']","pass"))
def sub(d,f0,f1,k,dec):
    t=T(d); f=f1+(f0-f1)*np.exp(-t/k); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.minimum(1,t/.0015)*np.minimum(1,(d-t)/(d*.35))
def raum(seed): # kleiner Raum: nur ein paar fruehe Echos, kein Hall
    q=np.random.default_rng(seed); n=int(SR*.16); ir=np.zeros((n,2)); t=np.arange(n)/SR
    for c in range(2):
        for k in range(9): ir[int(q.uniform(.006,.045)*SR),c]+=q.uniform(.25,.6)*(1 if k%2 else -1)
        ir[:,c]+=lp(q.standard_normal(n),2600)*np.exp(-t/.030)*.05
    return ir/np.sqrt((ir**2).sum(0))
def kontakt(q,s=1.,hell=1.): # ein Aufsetzen: Anschlag, Figur, Brett, Gewicht
    n=int(SR*.26); t=np.arange(n)/SR; x=np.zeros(n); j=lambda:q.uniform(.985,1.015)
    for f,a,d in((182,.62,.040),(281,.78,.033),(418,1.0,.027),(588,.95,.020),(836,.80,.0145),(1130,.58,.0105)): x+=a*np.exp(-t/d)*np.sin(2*np.pi*f*s*j()*t+q.uniform(0,.5))
    for f,a,d in((1540,.50,.0085),(2130,.34,.0060),(2950,.17,.0040)): x+=hell*a*np.exp(-t/d)*np.sin(2*np.pi*f*s*j()*t)
    z=q.standard_normal(n); x+=bp(z,650,3600)*np.exp(-t/.0022)*1.15*hell; x+=bp(z,220,900)*np.exp(-t/.010)*1.1
    x*=np.minimum(1,t/.0005); x[:int(SR*.2)]+=sub(.2,165*s,96*s,.012,.032)*.80; return x
def zug(name,seed,hell):
    q=np.random.default_rng(seed); a=kontakt(q,1.,hell); x=np.zeros(int(SR*.34)); x[:len(a)]+=a
    for dt,g in((q.uniform(.0165,.021),.26),(q.uniform(.034,.041),.07)): # die Figur kippelt ganz kurz nach
        b=kontakt(q,q.uniform(1.04,1.10),hell*1.1); i=int(dt*SR); e=min(len(x),i+len(b)); x[i:e]+=b[:e-i]*g
    x=lp(hp(x,85),5200); x=x/np.abs(x).max(); x=np.tanh(x*1.55); x=np.stack([x,x],1); x=apply_reverb(np.vstack([x,np.zeros((3000,2))]),.16,raum(seed+90)); x=lp(x.T,5200).T; x=x/np.abs(x).max()
    f=int(SR*.05); e=np.abs(x).max(1); k=np.nonzero(e>.004)[0][-1]; x=x[:k]; x[-f:]*=np.linspace(1,0,f)[:,None]; save_wav(f'{O}/{name}.wav',x*.86)
for i,(s,h) in enumerate(((11,1.),(23,.92),(38,1.08))): zug(f'zug{i+1}',s,h)
# Draht: kleine Ratsche, die schneller wird, wie ein abrollendes Geflecht
r=np.random.default_rng(7); n=int(SR*.30); x=np.zeros(n); t0=.0; k=0
while t0<.17:
    f=r.uniform(500,620)*(1+1.0*t0/.17); m=int(SR*.022); t=np.arange(m)/SR; y=(np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*1.63*t))*np.exp(-t/.0042)+bp(r.standard_normal(m+60),900,2800)[:m]*np.exp(-t/.0012)*.5
    i=int(t0*SR); x[i:i+m]+=y*(.35+.65*np.sin(np.pi*min(1,t0/.17))); t0+=.0155*(1-.45*t0/.17); k+=1
t=np.arange(n)/SR; x+=bp(r.standard_normal(n),380,1500)*np.sin(np.pi*np.minimum(1,t/.2))**2*.16
fin('draht',x,raum(4),.14,.27,1.3,3400)
