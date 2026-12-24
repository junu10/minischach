# Marmor-und-Holz-Klaenge; Bausteine aus sfx3d.py
import sys; src=open('/home/claude/audio/sfx3d.py').read(); exec(src[:src.index("stone=lambda")])
wood=lambda s=1:put(.35,[(0,modes(.3,[(175*s,1,.045),(318*s,.9,.03),(540*s,.6,.018),(980*s,.38,.01),(1750*s,.22,.006),(2700*s,.12,.004)]),1),(0,bp(N(int(SR*.02)),500,4500)*np.exp(-T(.02)/.004),.7),(0,lp(N(int(SR*.12)),350)*np.exp(-T(.12)/.02),1.6)])
chip=lambda f,g=1:modes(.16,[(f,1,.013),(f*1.63,.6,.008),(f*2.4,.3,.005)])*g
fin('land',wood(),room,.12,.8,1.4,5500)
fin('slam',put(1.2,[(0,wood(.72),1.3),(0,sub(.7,125,48,.05,.2),1.6),(0,lp(N(int(SR*.3)),600)*np.exp(-T(.3)/.06),1.6)]),room,.25,.95,1.9,4500)
t=T(.3); fin('slide',lp(N(len(t)),1100)*np.sin(np.pi*t/.3)**1.5,room,.1,.16,1,2200)
fin('select',wood(1.35)*1.,room,.08,.3,1,4500)
cr=[]
for _ in range(60): cr.append((abs(r.exponential(.16)),chip(r.uniform(650,2600)),r.uniform(.06,.5)))
late=[(r.uniform(.35,1.2),chip(r.uniform(800,2400)),r.uniform(.03,.16)) for _ in range(18)]
fin('stone',put(1.7,[(0,bp(N(int(SR*.12)),350,5000)*np.exp(-T(.12)/.018),2.2),(0,sub(.5,150,55,.04,.13),1.5),(0,wood(.9),1.),(.0,bp(N(int(SR*.6)),250,1600)*np.exp(-T(.6)/.12),.9)]+cr+late),room,.3,.9,1.9,5600)
t=T(.55); fin('charge',sum(np.sin(2*np.pi*f*(1+.03*(t/.55)**2)*t)*a for f,a in((147,1),(220,.8),(294,.5),(440,.25)))*(t/.55)**1.6*(1+.25*np.sin(2*np.pi*(9+20*t)*t)),room,.3,.45,1.2,2600)
n=int(SR*3.2); t=T(3.2)
fin('king',put(4,[(0,sub(2.8,135,33,.12,.8),2.4),(0,bp(N(int(SR*.2)),300,4500)*np.exp(-T(.2)/.03),2.4),(0,lp(N(n),480)*np.exp(-t/.5),2.6)]+[(a*1.6,b,c*1.3) for a,b,c in cr]+[(r.uniform(.1,1.9),wood(r.uniform(.7,1.7)),r.uniform(.1,.4)) for _ in range(20)]+late),cave,.32,1.,2.4,5200)
# Kaminknistern, leise
L=14; n=int(SR*(L+1)); a=np.stack([lp(N(n),210)*1.1 for _ in(0,1)],1)
for _ in range(230):
    i=int(r.uniform(0,L)*SR); k=int(SR*.02); g=r.exponential(.5); q=bp(N(k+60),700,3600)[:k]*np.exp(-np.arange(k)/r.uniform(40,260))*g; p=r.uniform(.2,.8); a[i:i+k,0]+=q*p; a[i:i+k,1]+=q*(1-p)
w=np.linspace(0,1,SR)[:,None]; a[:SR]=a[:SR]*np.sqrt(w)+a[L*SR:]*np.sqrt(1-w); a=a[:L*SR]; save_wav(f'{O}/ambient.wav',a/np.abs(a).max()*.6)
