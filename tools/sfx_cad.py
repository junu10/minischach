# Technische Klaenge fuer das Schlagen: Schnitt, Einrasten, schweres Aufsetzen. Alles selbst berechnet, bewusst ohne hohe Toene.
# Aufruf: python3 sfx_cad.py <Ordner fuer die wav-Dateien>
import sys,os; O=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
exec(open(H+'/sfx3d.py').read().split("fin('land'")[0].replace("sys.path[:0]=['/home/claude/audio','.']","pass"))
def sub(d,f0,f1,k,dec):
    t=T(d); f=f1+(f0-f1)*np.exp(-t/k); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.minimum(1,t/.002)*np.minimum(1,(d-t)/(d*.35))
werk=reverb_ir(.9,.75,31); halle=reverb_ir(1.9,1.4,32)
def stahl(d,f,q,s=1): return modes(d,[(f*k,a,q*z) for k,a,z in((1,1,1),(1.72,.75,.8),(2.58,.5,.6),(3.91,.28,.42),(5.4,.14,.3))])*s
def riegel(f,q=.016,schlag=1.): # kurzer mechanischer Riegel: Klick, Metall, kleiner dumpfer Koerper
    n=int(SR*.006); return put(.22,[(0,bp(N(n+60),500,3200)[:n]*np.exp(-np.arange(n)/(SR*.0012)),1.),(.0008,stahl(.2,f,q),.9),(0,sub(.16,f*.5,f*.3,.012,.03),1.1*schlag)])
r=np.random.default_rng(41)
fin('klack',put(.4,[(0,riegel(430,.019),1.),(.021,riegel(350,.013),.5)]),werk,.12,.78,1.9,4400)
fin('klick',put(.25,[(0,riegel(340,.012,.7),1.)]),werk,.10,.6,1.6,3600)
# Angreifer hebt ab: leiser Servomotor
t=T(.30); f=88+62*np.sin(np.pi*np.minimum(t/.34,1)); ph=2*np.pi*np.cumsum(f)/SR; h=np.sin(np.pi*t/.30)**1.1
fin('heben',(np.sin(ph)+.45*np.sin(2*ph)+.22*np.sin(3*ph)+.10*np.sin(5*ph))*h*.8+bp(N(len(t)),260,820)*h*.55,werk,.12,.42,1.3,2400)
# Schnittebene faehrt durch die Figur: brummender Schneidton, faellt ab
def schnitt(d,f0,f1,b0,b1,name,peak):
    n=int(SR*d); t=T(d); f=f1+(f0-f1)*np.exp(-t/(d*.42)); ph=2*np.pi*np.cumsum(f)/SR; saw=sum(np.sin(k*ph*(1+o)+k)/k for k in range(1,22) for o in(-.004,.004)); z=N(n)*.55; out=np.zeros(n); P=48; hh=n//P; win=np.hanning(2*hh)
    for i in range(P-1):
        c=b0*(b1/b0)**(i/P); s=(saw+z)[i*hh:i*hh+2*hh]; out[i*hh:i*hh+2*hh]+=(bp(s,c*.72,c*1.38)*1.5+lp(s,c*.55)*.55)*win[:len(s)]
    env=np.minimum(1,t/.012)*np.minimum(1,(d-t)/(d*.28)); am=1+.42*np.sin(2*np.pi*46*t)+.18*np.sin(2*np.pi*23*t); fin(name,out*env*am,werk,.16,peak,1.8,3600)
schnitt(.46,215,78,1700,380,'schnitt',.60)
# Schweres Aufsetzen nach dem Schlagen: viel Mitte, damit es auch aus dem Handy kraeftig klingt
fin('stoss',put(1.5,[(0,riegel(260,.03),1.4),(0,stahl(.9,214,.13),1.25),(0,stahl(.5,381,.06),.8),(0,sub(1.1,150,42,.055,.24),1.35),(0,bp(N(int(SR*.4)),300,1700)*np.exp(-T(.4)/.045),2.6),(.010,bp(N(int(SR*.05)),500,2800)*np.exp(-T(.05)/.007),1.4),(.082,riegel(320,.02),.55)]),werk,.20,.95,2.4,4200)
# Koenig: Abtasten mit steigender Spannung, dann loest sich alles
d=1.2; t=T(d); f=46+58*(t/d)**2.2; ph=2*np.pi*np.cumsum(f)/SR; am=1+.5*np.sin(2*np.pi*np.cumsum(6+16*t/d)/SR)
fin('doom',put(1.3,[(0,(np.sin(ph)+.7*np.sin(2*ph)+.4*np.sin(3*ph)+.2*np.sin(4.02*ph))*(t/d)**.9*am,1.),(0,bp(N(len(t)),260,1500)*(t/d)**1.6*am,2.6),(0,np.sin(5*ph)*.5*(t/d)*am,1.)]+[(q,sub(.35,80,46,.04,.1),1.4) for q in(0,.32,.58,.79,.95,1.07)]),werk,.16,.80,1.9,3000)
r=np.random.default_rng(8); kl=[]; q=.10
for i in range(13): kl.append((q,riegel(r.uniform(190,400),r.uniform(.016,.04)),.75*.86**i)); q+=.055+.018*i
fin('king',put(3.6,[(0,sub(3.,150,31,.13,.8),1.9),(0,lp(N(int(SR*2.4)),430)*np.exp(-T(2.4)/.5)*np.minimum(1,T(2.4)/.003),3.2),(0,stahl(2.4,176,.5),1.35),(0,stahl(1.6,263,.33),1.),(0,bp(N(int(SR*.6)),300,2400)*np.exp(-T(.6)/.09),3.2),(.03,sweep_noise(1.6,1100,110)*np.exp(-T(1.6)/.45),2.)]+kl),halle,.26,1.,2.4,4200)
# Umwandlung: Ratsche, warmer Klang, Einrasten
r=np.random.default_rng(3)
def warm(m,d): t=T(d); f=440*2**((m-69)/12); return sum(np.sin(2*np.pi*f*k*(1+o)*t+k)*np.exp(-k*.75) for k in range(1,7) for o in(-.002,.002))*np.minimum(1,t/.18)*np.minimum(1,(d-t)/.5)
fin('promote',put(2.2,[(sum(.075*.93**j for j in range(i)),riegel(290*2**(i/14),.016),.8+.05*i) for i in range(10)]+[(.05,warm(m,1.7),.17) for m in(57,62,66,69)]+[(.66,riegel(260,.03),1.6),(.66,stahl(.6,230,.09),.9),(.66,sub(.8,130,50,.05,.2),1.)]),halle,.22,.82,1.7,4200)
