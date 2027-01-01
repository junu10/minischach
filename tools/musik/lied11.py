# „Rückenwind“: French House mit verzerrtem Funk-Bass, gehacktem Stimmenchor und Fuzz-Gitarre durch den Phaser. A-Moll / C-Dur, 126 Schläge
from klaenge import *
norm=lambda x:x/np.abs(x).max()
def vokal(x,F):return sum(a*bp(x,f/1.14,f*1.14,1) for f,a in F)
AH=[(700,1.),(1120,.75),(2450,.22)];OH=[(470,1.),(820,.6),(2300,.12)]
@functools.lru_cache(None)
def stimme(m,d,v='a'):                            # drei leicht verstimmte Sänger auf einem Vokal
    n=int(SR*(d+.06));t=np.arange(n)/SR;o=np.zeros((n,2));q=np.random.default_rng(m)
    for i,(c,p) in enumerate(((-7,-.6),(0,0),(8,.6))):
        f=hzn(m)*2**((c+14*np.sin(2*np.pi*(5.1+.3*i)*t+i)*np.minimum(1,t/.25))/1200)*(1-.035*np.exp(-t/.022));ph=np.cumsum(f)/SR+q.random();x=sum(np.sin(2*np.pi*k*ph)/k**1.05 for k in range(1,15))+q.standard_normal(n)*.05
        x=vokal(x,AH if v=='a' else OH)+.18*lp(x,500);o+=np.stack([x*(1-max(0,p)*.7),x*(1+min(0,p)*.7)],1)
    return norm(o)*(np.minimum(1,t/.012)*np.minimum(1,(t[-1]-t)/.05))[:,None]
@njit(cache=True)
def _saite(n,N,x,b,g):
    y=np.zeros(n);L=np.zeros(N+2);p=0;z=0.
    for i in range(n):
        e=x[i] if i<len(x) else 0.;a=L[p];z=b*a+(1-b)*z;y[i]=a+e;L[p]=g*z+e;p=(p+1)%N
    return y
@functools.lru_cache(None)
def gitarre(m,d):                                 # gezupfte Saite durch ein Fuzz-Pedal
    N=int(round(SR/hzn(m)-.6));q=np.random.default_rng(m);e=lp(q.uniform(-1,1,N),3200)*np.hanning(N)**.3;n=int(SR*(d+.05));y=_saite(n,N,e,.62,.9965);y=norm(hp(y,90));t=np.arange(n)/SR;y=np.tanh(y*9+.25)-np.tanh(.25);y=lp(bp(y,140,2600,1),2400);return norm(y)*np.minimum(1,(t[-1]-t)/.04)
def bau():
    B=126;TK=72;s=Stueck(B,TK,.535);s16=s.s16;ir=raum(1.0,.55,.008);ir2=raum(3.0,.55,.02,s=5)
    K=kick(50,170,.032,.085,.55,2.6,'bd_haus',ende=.30);KL=klatsch(700,3400,.10);SN=snare(192,fell=.9,rau=.7,fall=.11,quelle='drum_snare_soft',q=.9,druck=1.5);HZ=[lp(auf('drum_cymbal_closed',h,.07,.03),7800) for h in(0,-1)];HO=norm(lp(auf('drum_cymbal_open',0,.17,.05),7400));RA=rassel(1700,4600,.085);TH=norm(lp(auf('drum_tom_hi_hard',-4,.28,.1),1600));TL=norm(lp(auf('drum_tom_lo_hard',-3,.34,.1),1200));WU=wucht(-5,2.)
    BA=bass(B,wellen=(saege,recht,sinus),pegel=(.85,.4,.6),okt=(0,0,0),grund=190,auf_=.34,fall=.075,reso=.34,treib=9,abfall=.22,halten=.5,aus=.025)
    SC=zupf(B,wellen=(saege,puls(.28),saege),pegel=(.7,.45,.3),okt=(0,0,12),grund=620,auf_=.16,fall=.16,abfall=.30,halten=.45,aus=.05,stimmen=5,verstimmt=2.2,reso=.14);EP=epiano(B,.13);FL=flaeche(B,wellen=(saege,puls(.34),None),grund=520,ein=.7,aus=1.5,verstimmt=2.3,bewegt=.08)
    # Harmonie: Fmaj7, Em7, Am7, C/G. (Bass, Akkord, Töne der Stimmen: tief, mitte, hoch)
    H=[(29,[53,57,60,64],(60,64,65)),(28,[55,59,62,67],(59,62,64)),(33,[55,60,64,69],(60,64,67)),(31,[55,60,64,67],(60,62,64))]
    # Bass: (Schritt, Abstand zum Grundton, Länge, Stärke). Zweitaktig, mit Oktavsprüngen und Anlauf
    B1=[(0,0,1.7,1.),(3,12,.7,.8),(4,0,.6,.6),(6,0,1.6,.95),(9,12,.6,.75),(10,0,1.5,.95),(13,7,.7,.8),(14,12,1.2,.85)];B2=[(0,0,1.7,1.),(3,12,.7,.8),(6,0,1.6,.95),(8,0,.6,.6),(10,12,.7,.85),(11,0,.7,.7),(12,7,.8,.85),(14,10,.7,.85),(15,12,.7,.8)]
    RF=[(0,0,2.6,1.),(3,0,.7,.8),(5,3,.8,.9),(6,0,1.5,1.),(8,12,.7,.9),(10,10,.8,.9),(11,7,.8,.9),(13,5,.8,.9),(14,3,1.4,.95)];RG=[(0,0,2.6,1.),(3,0,.7,.8),(5,3,.8,.9),(6,0,1.5,1.),(9,-2,.8,.9),(10,0,2.2,1.),(13,0,.45,.9),(14,0,.45,.9),(15,0,.45,.9)]
    # Stimmen: (Schritt, welcher Ton, Länge, Vokal)
    S1=[(0,1,1.4,'a'),(3,1,.8,'a'),(6,2,1.5,'a'),(10,1,.8,'o'),(12,0,2.6,'a')];S2=[(0,1,1.4,'a'),(3,1,.8,'a'),(6,2,.8,'a'),(8,1,.8,'o'),(10,0,1.,'a'),(13,1,2.2,'a')]
    GT=[[(0,57,2.6),(3,60,.9),(5,64,2.4),(8,62,.9),(10,60,1.4),(12,57,3.)],[(0,55,2.6),(3,59,.9),(5,62,2.4),(8,59,.9),(10,55,1.4),(12,52,3.)],[(0,57,2.6),(3,60,.9),(5,64,2.4),(8,67,.9),(10,64,1.4),(12,60,1.6),(14,62,1.4)],[(0,62,2.6),(3,60,.9),(5,55,2.4),(8,57,.9),(10,59,1.4),(12,60,1.6),(14,59,1.4)]]
    for t in range(TK):
        a=t//8;q=t%8;h=t%4;pause=a==4;roh=a==3;voll=a in(2,5,7);w,ch,vo=H[h];letzt=t in(31,71)
        if not pause:
            muster(s,'kick',K,t,'X...X...X...X...' if not letzt else 'X...X...X.......',kick=True)
            if t>=4:muster(s,'hut',HZ,t,'x-o-x-o-x-o-x-o-' if not voll else 'x-oox-o-x-oox-oo',.55,-.2);muster(s,'klatsch',KL,t,'....X.......X...' if not letzt else '....X...........',.85);muster(s,'snare',SN,t,'....X..,.,..X...' if h!=3 else '....X..,.,..X..o',.8)
            if t>=8 and a!=8:muster(s,'offen',HO,t,'..x...x...x...x.',.75,.14)
            if a in(1,2,5,6,7):muster(s,'ticks',RA,t,',o-o,o-o,o-o,o-o',.75,.32)
            if q==7 and not letzt:
                for e,x,p,g in((10,TH,-.3,.8),(11,TH,-.3,.6),(12,TH,0,.9),(14,TL,.3,1.),(15,TL,.3,.9)):s.leg('tom',x,s.T(t,e),g,p)
        elif t>=36:
            for e in range(16 if t<39 else 12):
                if (t<38 and e%4==0) or(t==38 and e%2==0) or t==39:s.leg('snare',SN,s.T(t,e),.16+.11*(t-36)+.012*e)
        # Bass
        if t>=8 and not pause and a!=8 or a==8 and q<4:
            M=(RF if h%2==0 else RG) if roh else B1 if h%2==0 else B2
            for e,d,l,v in M:
                if letzt and e>9:continue
                s.leg('roh' if roh else 'bass',BA.ton((33 if roh else w)+(d if not(h==0 and d==10) else 9),v,s16*l,.06),s.T(t,e))
        # Gehackte Disco-Akkorde, am Anfang und Ende durch den Filter gefahren
        if not roh and not pause:
            P='X..x..X..x.X..x.' if h%2==0 else 'X..x..X.x.X.x...'
            for e,c in enumerate(P):
                if c!='.' and not(letzt and e>9):s.leg('schlag',akkord(SC,ch,STAERKE[c]*.95,s16*(1.5 if c=='X' else .9),.3),s.T(t,e));s.leg('schlag',akkord(EP,ch,STAERKE[c]*.8,s16*1.5,.3),s.T(t,e),.6)
        if pause and t%2==0 and t<39:
            for z in(0,1):_,c2,_=H[(t+z)%4];s.leg('flaeche',akkord(FL,[H[(t+z)%4][0]+12]+c2,.8,3.9*s.bt if t+z<39 else 3*s.bt,1.5),s.T(t+z))
        # Stimmen
        if voll or a==6 and q>=4 or pause:
            M=S1 if h%2==0 else S2
            for e,i,l,v in M:
                if t==39 and e>9:continue
                s.leg('chorfern' if pause else 'chor',stimme(vo[i],round(s16*l,4),v),s.T(t,e))
                if voll:s.leg('chor',stimme(vo[i]-12,round(s16*l,4),'o'),s.T(t,e),.35)
        if t==39:s.leg('chorfern',stimme(64,round(s16*2.4,4),'a'),s.T(t,13),1.1)
        # Fuzz-Gitarre
        if a in(6,7) or pause and t>=36:
            for e,m,l in GT[h]:
                if t==39 and e>9:continue
                s.leg('gitarre',gitarre(m,round(s16*l,4)),s.T(t,e),.9)
        if t in(8,16,48,56):anlauf(s,t,akkord(FL,[57,60,64],.8,.3,.5),ir2,3)
        if t in(8,24,40,56):s.leg('wucht',WU,s.T(t),1 if t==40 else .6)
    sc=warm4(norm(s.nimm('schlag')),2.2);sc=brett(sc,Phaser(rate_hz=.18,depth=.45,centre_frequency_hz=900,feedback=.25,mix=.35),Compressor(threshold_db=-18,ratio=3,attack_ms=5,release_ms=90))
    sc=fahrt(sc,s.kurve((0,260),(7.5,1900),(8,1500),(16,2600),(24,2600),(40,3400),(47,3000),(56,3600),(64,2600),(71.9,260)),1.15);SG=(hp(sc,150)+.10*hall(sc,ir))*s.ducken(.72,.115)
    Bf=warm4(norm(s.nimm('bass')),3.6,.12);Bf=lp(Bf,2600,1)+.6*warm4(bp(Bf,300,1500),2.);ro=norm(s.nimm('roh'));ro=warm4(ro,7.,.25);ro=fahrt(ro,s.kurve((0,1200),(24,900),(31.9,3000),(40,1200)),1.3);BS=(Bf*.85+ro*.9)*s.ducken(.70,.075,.02)
    c=s.nimm('chor');c=norm(c);c=warm4(c,1.5);CH=(hp(c,190)+.16*hall(c,ir)+.20*echo(c,3*s16,.4,350,1700))*s.ducken(.40,.09);cf=norm(s.nimm('chorfern'));cf=fahrt(cf,s.kurve((0,800),(32,700),(39.5,3000),(41,2000)),.9);CH=CH+.55*(.6*cf+.45*echo(cf,3*s16,.58,300,1700,n=9)+.6*hall(cf,ir2))
    gi=norm(s.nimm('gitarre'));gi=brett(gi,Phaser(rate_hz=.32,depth=.75,centre_frequency_hz=850,feedback=.45,mix=.5));GI=(gi+.28*echo(gi,3*s16,.45,350,1500)+.14*hall(gi,ir))*s.ducken(.35,.09)
    fl=hp(fahrt(s.nimm('flaeche'),s.kurve((0,500),(32,420),(39.8,2200),(41,500)),.8),110);fl=brett(fl,Phaser(rate_hz=.12,depth=.6,centre_frequency_hz=700,feedback=.3,mix=.45));FLA=fl+.5*hall(fl,ir2)
    kl=s.nimm('klatsch');kl=kl+.4*tor(kl,raum(1.1,.3,.004,s=9),.14)[:len(kl)];to=s.nimm('tom');D=s['kick']+kl*.42+s.nimm('snare')*.42+s.nimm('hut')*.27+s.nimm('offen')*.28+s.nimm('ticks')*.16+(to+.2*hall(to,ir))*.45
    te=np.arange(s.L)/SR/(4*s.bt);rs=np.random.default_rng(8).standard_normal((s.L,2))*(np.where((te>=34)&(te<39.6),((te-34)/5.6)**2,0)+np.where((te>=6)&(te<7.98),((te-6)/1.98)**2*.4,0)+np.where((te>=54)&(te<55.98),((te-54)/1.98)**2*.4,0))[:,None];X=fahrt(rs,s.kurve((0,400),(6,500),(8,2600),(34,400),(39.6,2200),(54,500),(56,2600)),1.5,1)+s.nimm('wucht')*.5+hp(s.nimm('anlauf'),160)*.7
    return s,dict(trommeln=(D,-3.),bass=(BS,-5.5),schlag=(SG,-8.),chor=(CH,-12.),gitarre=(GI,-13.),flaeche=(FLA,-15.),effekte=(X,-20.5)),dict(hoch=7600,kleber=(-13,2.),drive=1.25)
if __name__=='__main__':pruefe('rueckenwind',*bau())
