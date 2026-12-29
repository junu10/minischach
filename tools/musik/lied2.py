# „Nachtfahrt“: Synthwave. Fis-Moll, 98 Schläge, galoppierender Bass, Achtziger-Snare mit abgerissenem Hall, breite warme Flächen
from klaenge import *
def bau():
    B=98;s=Stueck(B,64);s16=s.s16;ir=raum(2.4,.6)
    A=[(30,[54,57,61,64]),(38,[54,57,62,64]),(35,[54,57,59,62]),(28,[52,57,59,64])];E_=[52,56,59,64]
    BA=bass(B,wellen=(saege,saege,sinus),okt=(0,0,0),pegel=(.75,.55,.45),osc_1_tune=-.045,osc_2_tune=.045,grund=330,auf_=.25,fall=.13,treib=9,reso=.34,halten=.62)
    FL=flaeche(B,grund=760,ein=.45,aus=1.1,verstimmt=2.9,stimmen=6,bewegt=.07,langsam=-2.6);ZU=zupf(B,wellen=(puls(.4),saege,None),grund=310,auf_=.19,fall=.16,abfall=.26)
    K=kick(46.3,160,.03,.17,.42);SN=snare(178,fell=.9,rau=.85,q=.75,halb=-1);KL=klatsch(600,2800,.12);TI=tick(1400,3300,.02);RA=rassel(1300,3200,.10)
    TO=[auf('drum_tom_hi_hard',-4,.6),auf('drum_tom_mid_hard',-4,.65),auf('drum_tom_lo_hard',-4,.8)]
    G1=[(0,0),(2,0),(3,12),(4,0),(6,0),(7,12),(8,0),(10,0),(11,12),(12,0),(14,0),(15,12)];G2=[(0,0),(2,0),(3,0),(4,12),(6,0),(7,0),(8,0),(10,0),(11,0),(12,12),(14,0),(15,0)]
    #      Bass Zupf Trommeln
    TEIL=[(G1,1,1),(G2,0,1),(G1,1,1),(G1,1,0),(G1,1,1),(G2,0,1),(G1,0,1),(G2,1,1)]
    BL=flaeche(B,wellen=(saege,saege,None),pegel=(.8,.6,0),grund=230,ein=.05,aus=.5,verstimmt=2.2,stimmen=3,bewegt=.0,reso=.22,modell=2,env_2_attack=sek(.38),env_2_decay=sek(1.1),env_2_sustain=.25,env_2_release=sek(.5),mods=[('env_2','filter_1_cutoff',.21)])
    for t in range(64):
        m,arp,tr=TEIL[t//8];q=t%8;w,ch=A[(t//2)%4];ch=E_ if q==7 else ch;ruhe=(tr==0 and q<4) or t<2
        if q==0 and t in(0,8,24,32,40,56):anlauf(s,t,akkord(FL,ch,.8,.3,.8),ir)
        if t//8 in(0,4,7) and t>1 and t%2==0:s.leg('blaeser',akkord(BL,[w+12 if w<34 else w,ch[0],ch[2]],.85,s.bt*3.4,.7),s.T(t))
        for e,o in m:s.leg('bass',BA.ton(w+o,(.95 if e%4==0 else .7)-(.12 if o else 0),s16*(1.5 if e%4==0 else .85),.12),s.T(t,e),1)
        if t%2==0:s.leg('flaeche',akkord(FL,ch,.8,(4 if q==6 else 8)*s.bt*.98,1.6,rr=t//2%3),s.T(t))
        elif q==7:s.leg('flaeche',akkord(FL,ch,.8,4*s.bt*.98,1.6),s.T(t))
        if arp:
            for e in range(16):i=[0,1,2,3,2,1][(e+(t%2)*16)%6];s.leg('zupf',ZU.ton(ch[i],.85 if e%4==0 else .6,s16*.85,.35),s.T(t,e),1,.4*np.sin((e+t*16)*2*np.pi/12))
        if not ruhe:
            muster(s,'kick',K,t,'X.....o.X.x.....' if t%2 else 'X.......X.x.....',kick=True);muster(s,'snare',SN,t,'....X.......X...');muster(s,'snare',KL,t,'....x.......x...',.5,eile=.005)
            muster(s,'ticks',RA,t,'o.x.o.x.o.x.o.x.',.45,-.2);muster(s,'ticks',TI,t,'..,-..,-..,-..,-',.5,.3)
        elif tr==0:muster(s,'toms',TO[2],t,'x.......o.......',.8)
        if q==7 or(tr==0 and q==3):
            for e,i,p,g in((8,0,-.45,.8),(9,0,-.4,.5),(10,1,-.1,.8),(11,1,0,.5),(12,2,.3,.9),(14,2,.4,.7)):s.leg('toms',TO[i],s.T(t,e),g,p)
    auf_zu=s.kurve((0,560),(2,1600),(8,1500),(16,1000),(24,1400),(25,700),(32,1900),(40,1200),(48,1000),(56,1800),(63,1100),(64,560),(66,1600),(70,1600))
    F=brett(fahrt(s['flaeche'],auf_zu,.75),Chorus(rate_hz=.42,depth=.28,centre_delay_ms=11,feedback=.08,mix=.5));F=hp(F,160);F=(F+.42*hall(F,ir))*s.ducken(.45,.2)
    Z=hp(fahrt(s['zupf'],s.welle(16,650,1700),.9),180);Z=(Z+.6*echo(Z,3*s16,.52,250,1200)+.25*hall(Z,ir))*s.ducken(.35,.14)
    Bf=warm4(fahrt(s['bass'],s.kurve((0,700),(6,2400),(24,2400),(25,600),(32,2600),(64,2600),(70,2600)),.7)/np.abs(s['bass']).max(),2.4)*s.ducken(.6,.09)
    sn=s['snare'];sn=sn+.75*tor(sn,raum(1.8,.25,.004,s=9),.27)[:len(sn)];TT=s['toms'];TT=TT+.5*tor(TT,raum(1.8,.3,.004,s=11),.30)[:len(TT)]
    D=s['kick']+lp(sn,5000)*.60+s['ticks']*.26+TT*.42
    Bl=hp(s['blaeser'],130);Bl=(Bl+.45*hall(Bl,ir))*s.ducken(.4,.14)
    return s,dict(trommeln=(D,-4.),bass=(Bf,-3.4),flaeche=(F,-8.4),zupf=(Z,-12.5),blaeser=(Bl,-13.),anlauf=(hp(s['anlauf'],180),-18.)),{}
if __name__=='__main__':pruefe('nachtfahrt',*bau())
