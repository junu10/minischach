# „Besetzt“: Techno mit Acid-Linie. A-Moll, 135 Schläge. Jemand wählt, es ist besetzt, und aus dem Besetztzeichen wird der Rhythmus
from klaenge import *
from saeure import saeure,linie,setze
def tuut(f,d,ober=(1,.20,.13,.05),ein=.005):   # Besetztzeichen: fast reiner Ton, wie durch eine Telefonleitung
    n=int(d*SR);t=np.arange(n)/SR;x=sum(a*np.sin(2*np.pi*f*(k+1)*t+k*.6) for k,a in enumerate(ober));m=int(ein*SR);e=np.ones(n);e[:m]=np.sin(np.linspace(0,np.pi/2,m))**2;e[-m*2:]=np.cos(np.linspace(0,np.pi/2,m*2))**2;return np.tanh(x*1.4)*e
def waehl(z,a,d=.075,k=.72):                   # Wählton: zwei Töne zugleich wie beim Tippen einer Nummer, tiefer gestimmt
    n=int(d*SR);t=np.arange(n)/SR;m=int(.004*SR);e=np.ones(n);e[:m]=np.linspace(0,1,m);e[-m:]=np.linspace(1,0,m);return (np.sin(2*np.pi*z*k*t)+.8*np.sin(2*np.pi*a*k*t))*e*.6
def brumm(d,f=hzn(57)):                        # Vibrationsalarm auf der Tischplatte
    n=int(d*SR);t=np.arange(n)/SR;q=np.random.default_rng(4);w=np.cumsum(q.standard_normal(n));w=lp(w-np.linspace(0,w[-1],n),18);w/=np.abs(w).max()+1e-9;p=2*np.pi*np.cumsum(f*(1+.012*w)*(1-.10*np.exp(-t/.018)))/SR
    x=sum(np.sin(p*k+k*k*.7)/k**.55 for k in range(1,13))*(1+.30*np.sin(2*np.pi*27*t));x=np.tanh(x*.9);r=np.stack([bp(q.standard_normal(n),700,2400) for _ in(0,1)],1)*(np.maximum(0,np.sin(p))**7)[:,None]
    e=np.minimum(1,t/.014)*np.minimum(1,(d-t)/.030);return lp(hp(st(x)*.8+r*1.3,120),2600)*e[:,None]*.6
norm=lambda x:x/np.abs(x).max()
P1=linie('0! 0 12~ 0 . 0 t! 0~ 12 . 0! 0 7~ 0 -5! 0');P2=linie('0! . 0 12!~ 7 0 . 0! 0 t~ 7 t 0! . 12~ 0');P3=linie('0! 12 0~ 12 0 0! 12~ 0 0! 12 t~ T! 12 0 7!~ 0')
P4=linie('0! . . 0 . 0 12~ 0 . . 0! . 7~ 0 . .');P5=linie('0! 12 0~ 12 0 0! 12~ 7 0! 12 0~ 12! 7 0 12!~ 0')
def bau():
    B=135;s=Stueck(B,80);s16=s.s16;ir=raum(1.5,.55,.010);ir2=raum(3.4,.55,.020,s=5)
    K=kick(55,190,.031,.072,.62,3.2,'bd_tek',ende=.27);KH=hp(K,190);KL=klatsch(700,3600,.085);SN=snare(196,fell=.7,rau=.9,fall=.09,a=500,b=4200,quelle='elec_snare',q=.6,druck=1.8)
    HZ=[lp(auf('hat_bdu',h,.07,.03),8200) for h in(0,-1)];HO=lp(auf('drum_cymbal_open',-1,.165,.05),7600);HO/=np.abs(HO).max();RD=lp(auf('ride_tri',-3,.20,.12),6800);RD/=np.abs(RD).max();RA=rassel(1600,4200,.075)
    TO=lp(auf('elec_fuzz_tom',-7,.2,.08),1300);TO/=np.abs(TO).max();RI=lp(auf('perc_snap2',-2,.12),4200);WU=wucht(-6,2.2)
    BA=bass(B,wellen=(saege,recht,sinus),pegel=(.85,.30,.55),okt=(0,0,0),grund=210,auf_=.23,fall=.055,reso=.22,treib=9,abfall=.16,halten=.55,aus=.02)
    SC=zupf(B,wellen=(saege,saege,puls(.3)),pegel=(.7,.55,.35),okt=(0,0,-12),grund=430,auf_=.27,fall=.13,abfall=.20,halten=.35,aus=.09,stimmen=5,verstimmt=2.6,reso=.24);FL=flaeche(B,wellen=(saege,puls(.36),None),grund=430,ein=.9,aus=1.6,verstimmt=2.4,bewegt=.07)
    # Harmonie: zwei Takte A-Moll, dann F und G. In den Teilen ohne Besetztzeichen bleibt alles auf A. (Bass, Akkord, Terz, Ton des Besetztzeichens)
    AM=(33,[57,60,64],3,lambda e:69);FF=(29,[57,60,65],4,lambda e:69);GG=(31,[59,62,67],4,lambda e:71 if e<8 else 67);har=lambda t:AM if t//8 in(0,6) or 32<=t<34 or 36<=t<38 else FF if 34<=t<36 else GG if 38<=t<40 else (AM,AM,FF,GG)[t%4]
    H1=[2,6,10];H1E=[2,6,10,12,14];H2=[2,5,8,11,14];plan=[]
    # Eigener Klingelton im Rhythmus 3-3-2 für den zweiten Höhepunkt: das Besetztzeichen fängt an zu singen
    KT=[[(0,69),(3,64),(6,67),(8,69),(11,72),(14,71)],[(0,69),(3,64),(6,67),(8,64),(10,62),(12,64)],[(0,69),(3,65),(6,67),(8,69),(11,72),(14,69)],[(0,71),(3,67),(6,69),(8,71),(10,67),(12,62),(14,67)]]
    for t in range(80):
        a=t//8;q=t%8;pause=32<=t<40;voll=a in(2,5,8);L=[P1,P3,P1,P2] if a==2 else [P4]*4 if pause or a in(3,6) else [P3,P1,P3,P5] if a in(5,8) else [P3,P3,P1,P2] if a==7 else [P1,P1,P1,P2]
        plan+=setze(L[t%4],har(t)[0]+12,har(t)[2])
        if t==79:plan[-4:]=[None]*4 # kurzer Halt vor dem Neuanfang der Schleife
        # Trommeln
        if not pause:
            muster(s,'kick',K,t,'X...X...X...X...' if t not in(31,79) else 'X...X...X.......',kick=True)
            if t>=4 and t<76:muster(s,'hut',HZ,t,'-,o,-,o,-,o,-,o,' if a in(0,6) else 'o-x-o-x-o-x-o-x-',.55,-.18)
            if t>=8 and t<76:muster(s,'offen',HO,t,'..x...x...x...x.',.8 if a in(2,3,5,7,8) else .6,.12)
            if t>=4:muster(s,'klatsch',KL,t,'....X.......X...',.9)
            if voll:muster(s,'ride',RD,t,'x.x.x.x.x.x.x.x.',.7,.28);muster(s,'ticks',RA,t,',o,o,o,o,o,o,o,o',.5,-.3)
            if a in(1,2,3,5,6,7):muster(s,'tom',TO,t,'...o..-....o..-.' if t%2==0 else '...o..-...-o.-o.',.8,-.22);muster(s,'tom',RI,t,'.......x......-.' if t%4!=3 else '.......x..-..x-x',.6,.32)
            if q==7 and t not in(31,79):muster(s,'klatsch',SN,t,'............x.xx',.55)
        elif t>=36:
            for e in range(16 if t<39 else 12):
                if (t<38 and e%4==0) or (t==38 and e%2==0) or t==39:s.leg('kickh',KH,s.T(t,e),.45+.10*(t-36));s.leg('klatsch',SN,s.T(t,e),.18+.10*(t-36)+.012*e)
        # Rollender Bass zwischen den Kicks
        if t>=4 and not pause and not(t==31):
            for e in range(16 if t<79 else 12):
                if e%4:w=har(t)[0];s.leg('bass',BA.ton(w+(12 if e%8==7 and a in(5,8) else 0),(.72,.95,.82)[e%4-1],s16*.80,.08),s.T(t,e))
        # Besetztzeichen und Akkordschläge
        if a in(1,2,5,8) or 32<=t<36 or 72<=t<76:
            H=(H1 if t%4!=3 else H1E) if a in(1,4,9) else(H1 if t%2==0 else H2) if a in(2,5) else(H2 if t%2==0 else H1E)
            for e in H:
                w,ch,_,h=har(t);h=h(e) if not pause else 69;l=1.7 if e not in(12,14) or H is H2 else 1.2
                if a!=8:s.leg('tuut' if not(pause or a==9) else 'tuutfern',tuut(hzn(h),s16*l),s.T(t,e),1)
                if voll:s.leg('schlag',akkord(SC,ch,.9 if e%4==2 else .75,s16*l*.8,.35),s.T(t,e),1)
        if a in(3,8):
            for e,h in KT[t%4]:s.leg('tuut',tuut(hzn(h),s16*(1.7 if e%8 in(0,3) else 1.45)),s.T(t,e),1)
        if t==39:s.leg('tuut',tuut(hzn(69),s16*2.6),s.T(t,12.6),1.15)
        if t in(2,3):s.leg('tuutfern',tuut(hzn(69),s.bt*2),s.T(t,4 if t==2 else 0)+(0 if t==2 else s.bt*2),.55)
        # Vibrationsalarm
        if a==6:
            for e,l in(((1,2.8),(9,2.8)) if t%2==0 else((1,2.8),(9,1.7),(13,2.7))):s.leg('brumm',brumm(s16*l),s.T(t,e),1)
        # Übergänge
        if t in(4,8,16,24,48,56,64):anlauf(s,t,akkord(FL,[57,60,64],.8,.3,.5),ir2,3 if t!=16 else 4)
        if t in(0,16,40,64):s.leg('wucht',WU,s.T(t),1 if t in(40,64) else .6)
        if pause:
            if t%2==0:s.leg('flaeche',akkord(FL,{32:[45,57,60,64],34:[41,57,60,65],36:[45,57,60,64],38:[43,55,59,62]}[t],.8,7.7*s.bt if t<38 else 6.5*s.bt,1.6),s.T(t))
    for i,(e,z,a) in enumerate([(0,770,1336),(2,941,1336),(3,697,1209),(6,852,1477),(8,770,1209),(11,697,1477),(12,852,1336),(14,941,1336),(18,770,1477),(19,697,1336),(22,852,1209)]):s.leg('waehl',waehl(z,a,.085),s.T(0,e),1,.3 if i%2 else -.3)
    n=len(plan);k=lambda *P,**x:np.interp(np.arange(n)/16,[p[0] for p in P],[p[1] for p in P]);ke=lambda *P:np.exp(np.interp(np.arange(n)/16,[p[0] for p in P],np.log([p[1] for p in P])))
    cut=ke((0,290),(4,330),(8,400),(16,560),(23.9,950),(24,340),(31.9,800),(32,250),(36,320),(39.7,1300),(40,600),(47.9,950),(48,310),(55.9,400),(56,420),(63.9,1000),(64,620),(71.9,1050),(72,720),(80,290))
    res=k((0,.62),(8,.74),(16,.82),(24,.80),(32,.88),(39.9,.92),(40,.84),(48,.72),(56,.88),(63,.92),(64,.82),(72,.82),(80,.62));env=k((0,1.2),(8,1.7),(16,1.9),(24,1.6),(32,1.5),(40,1.9),(48,1.3),(56,1.9),(64,1.9),(72,1.8),(80,1.2));dec=k((0,.16),(16,.20),(24,.16),(32,.34),(40,.20),(48,.13),(56,.24),(64,.21),(80,.16))
    ac=saeure(s,plan,cut,res,env,dec,hub=.9);ac=ac/np.percentile(np.abs(ac),99.8);ac=warm4(st(ac),1.7,.10);ac=lp(ac,4200,1);ac=brett(ac,Compressor(threshold_db=-20,ratio=2.6,attack_ms=8,release_ms=110),PeakFilter(cutoff_frequency_hz=750,gain_db=2.5,q=.6));ac=hp(ac,95)
    lv=s.kurve((0,.55),(4,.62),(8,.72),(16,.80),(23.9,.86),(24,.52),(31.9,.72),(32,.55),(39.7,.95),(40,.84),(47.9,.84),(48,.48),(55.9,.55),(56,.85),(63.9,.92),(64,.78),(72,.78),(79.9,.50),(88,.50))[:,None]
    ac=ac*lv;AC=(ac+.34*echo(ac,3*s16,.42,300,1900)+.16*hall(hp(ac,300),ir))*s.ducken(.42,.10)
    Bf=warm4(norm(s.nimm('bass')),2.8);Ru=lp(hall(s['kick'],raum(.9,.2,.030,s=7)),130,3);Ru=np.tanh(Ru/np.abs(Ru).max()*3)*.35;Bf=(Bf+Ru)*s.ducken(.88,.062,.03)
    tu=s.nimm('tuut');tu=(tu+.20*hall(tu,ir)+.22*echo(tu,3*s16,.4,350,1500))*s.ducken(.35,.07);tf=s.nimm('tuutfern');tf=tf*.55+.55*echo(tf,3*s16,.58,300,1500,n=9)+.7*hall(tf,ir2);TU=hp(tu+tf*.8,260)
    sc=warm4(norm(s.nimm('schlag')),1.9);sc=fahrt(sc,s.kurve((0,1100),(16,1200),(23,2300),(40,1700),(47,2500),(64,1900),(71,2700),(80,1200)),.75);SG=(hp(sc,170)+.38*hall(sc,ir)+.25*echo(sc,3*s16,.45,300,1600))*s.ducken(.55,.11)
    fl=hp(fahrt(s.nimm('flaeche'),s.kurve((0,400),(32,380),(39.8,1500),(41,500),(80,400)),.8),110);FLA=fl+.5*hall(fl,ir2);br=s.nimm('brumm');BR=(br+.10*hall(br,ir))*s.ducken(.45,.06)
    ns=np.random.default_rng(8).standard_normal((s.L,2));te=np.arange(s.L)/SR/(4*s.bt);hu=np.where((te>=34)&(te<39.72),((te-34)/5.72)**2.2,0)+np.where((te>=14)&(te<15.98),((te-14)/1.98)**2*.45,0)+np.where((te>=62)&(te<63.98),((te-62)/1.98)**2*.45,0);RS=fahrt(ns*hu[:,None],s.kurve((0,500),(14,500),(16,2600),(34,350),(39.7,3400),(62,500),(64,2600),(80,500)),1.6,1)
    kl=s.nimm('klatsch');kl=kl+.55*tor(kl,raum(1.1,.3,.004,s=9),.15)[:len(kl)];to=s.nimm('tom');to=to+.25*hall(to,ir)
    D=s['kick']+kl*.50+s.nimm('hut')*.27+s.nimm('offen')*.33+s.nimm('ride')*.19+s.nimm('ticks')*.12+to*.34+s.nimm('kickh')*.55
    X=hp(s.nimm('anlauf'),160)*.8+RS*1.3+s.nimm('wucht')*.5;W=s.nimm('waehl');W=W+.35*echo(W,3*s16,.45,350,1500)+.2*hall(W,ir)
    return s,dict(trommeln=(D,-2.2),bass=(Bf,-10.5),acid=(AC,-8.8),tuut=(TU,-11.5),schlag=(SG,-11.5),flaeche=(FLA,-14.5),brumm=(BR,-12.5),effekte=(X,-17.),waehl=(W,-18.)),dict(hoch=8800,kleber=(-12,1.7),drive=1.15)
if __name__=='__main__':pruefe('besetzt',*bau())
