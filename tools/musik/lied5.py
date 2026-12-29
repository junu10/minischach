# „Schlange“: lockerer Elektro-Funk. A-Moll, 106 Schläge mit Swing, Bass, der zwischen den Tönen gleitet, Fingerschnippen
from klaenge import *
def bau():
    B=106;s=Stueck(B,64,.575);s16=s.s16;ir=raum(1.5,.6)
    def BASS(glide,zeit):return bass(B,wellen=(saege,recht,sinus),okt=(0,0,0),pegel=(.8,.45,.5),osc_2_tune=.05,grund=290,auf_=.25,fall=.12,treib=10,reso=.48,halten=.72,abfall=.4,aus=.04,mods=[('env_3','voice_transpose',glide/96.)],env_3_attack=0,env_3_hold=0,env_3_decay=sek(zeit),env_3_sustain=0,env_3_decay_power=-1.)
    BK={};
    def ton(n,v,d,g):
        z=.13 if g else .1;K=BK.setdefault((g,z),BASS(g,z));return K.ton(n,v,d,.1)
    CK=zupf(B,wellen=(saege,puls(.2),None),pegel=(.7,.5,0),grund=300,auf_=.23,fall=.055,abfall=.10,halten=.04,aus=.05,reso=.35,stimmen=2,verstimmt=1.2);FL=flaeche(B,grund=560,ein=.6,aus=1.,verstimmt=2.6,bewegt=.09,langsam=-2.2)
    K=kick(52,150,.028,.14,.5,1.9);SN=snare(192,rau=.75,fall=.09,quelle='sn_generic',q=.8,halb=-2);GS=auf('drum_snare_soft',-1,.16);KL=klatsch(650,2900,.09)
    SS=lp(auf('perc_snap2',-2,.14),3600);SS/=np.abs(SS).max();RA=rassel(1400,3300,.07);TI=tick(1500,3300,.013);TB=[auf('tabla_ghe8',2,.3),auf('tabla_te_ne',-3,.12),auf('tabla_ke1',0,.05)]
    # Bass: Schritt, Ton über dem Grundton, Länge, gleitet von … Halbtönen
    M1=[(0,0,2.6,0),(3,0,.8,0),(6,3,1.6,-3),(8,5,1.7,0),(10,6,.9,0),(11,7,2.2,-1),(14,3,1.,0),(15,0,.8,0)];M2=[(0,0,2.6,-5),(3,0,.8,0),(6,-2,1.7,0),(8,0,.9,0),(10,12,2.3,-12),(13,10,.9,0),(14,7,1.8,3)]
    M3=[(0,0,2.6,0),(3,0,.8,0),(6,0,.8,0),(8,12,1.6,-7),(11,0,1.6,0),(14,-2,1.6,0)]
    AK=[[57,60,64,67],[57,60,64,67],[57,60,62,65],[55,59,62,64]];W=[33,33,38,28];MU=[M1,M2,M3,M1]
    TEIL=[(0,1,0,1),(1,1,0,1),(1,0,1,1),(0,1,1,0),(1,1,0,1),(0,1,1,1),(1,0,0,1),(1,1,1,1)]
    for t in range(64):
        fl,ck,tb,tr=TEIL[t//8];q=t%8;ruhe=not tr and q<4;w,ch=W[t%4],AK[t%4];m=MU[t%4] if q!=7 else M2
        for e,o,l,g in m:s.leg('bass',ton(w+o,.95 if e==0 else .78,s16*l,g),s.T(t,e))
        if ck:
            for e,c in enumerate('..x...-x..o...x.' if t%2==0 else '..x..-.x..o..-x.'):
                if c!='.':s.leg('zupf',akkord(CK,ch,STAERKE[c],s16*.55,.2),s.T(t,e),STAERKE[c],.25 if e%4==2 else -.25)
        if q==0 and t in(0,8,32,40,56):anlauf(s,t,akkord(FL,ch,.8,.4,.6),raum(2.4,.6),3)
        if fl:s.leg('flaeche',akkord(FL,ch,.7,4*s.bt*.98,1.4),s.T(t))
        if not ruhe:
            muster(s,'kick',K,t,'X..-....X.x.....' if t%2==0 else 'X..-..x.X......-',kick=True);muster(s,'snare',SN,t,'....X.......X...');muster(s,'snare',KL,t,'....x.......x...',.4,eile=.004);muster(s,'geist',GS,t,'.......-.,.....-' if t%2==0 else '..,....-.,....-,',.9,.1)
            muster(s,'ticks',RA,t,'x-o-x-o-x-o-x-o-',.38,-.3);muster(s,'ticks',TI,t,'..x...x...x...x.',.6,.25)
        muster(s,'schnipp',SS,t,'....x.......x...' if not ruhe else '....x.......x.-.',1.,.15)
        if tb:muster(s,'tabla',TB[0],t,'x.....o...x.....',.7,-.2);muster(s,'tabla',TB[1],t,'...o.-....o..-..',.6,.35);muster(s,'tabla',TB[2],t,'-.-..--.-.-..--.',.4,.1)
    Bf=fahrt(s['bass'],s.kurve((0,1200),(8,2200),(24,2400),(25,700),(31.8,2600),(64,2200),(70,2200)),.8);Bf=brett(Bf/np.abs(Bf).max(),Compressor(threshold_db=-18,ratio=3,attack_ms=8,release_ms=100));Bf=warm4(Bf/np.abs(Bf).max(),2.2)*s.ducken(.5,.07)
    Z=hp(fahrt(s['zupf'],s.welle(4,800,1900),1.4),190);Z=(Z+.45*echo(Z,3*s16,.42,260,1300)+.18*hall(Z,ir))*s.ducken(.3,.1);F=brett(s['flaeche'],Chorus(rate_hz=.5,depth=.25,centre_delay_ms=10,feedback=.05,mix=.5));F=hp(F,170);F=(F+.35*hall(F,ir))*s.ducken(.45,.15)
    TB_=s['tabla'];SC=s['schnipp'];SC=SC+.35*hall(SC,ir);sn=s['snare']+.7*s['geist']*.6;sn=sn+.25*hall(sn,raum(.7,.5,.005));D=s['kick']+lp(sn,5000)*.55+s['ticks']*.24+SC*.30+(TB_+.25*hall(TB_,ir))*.42
    return s,dict(trommeln=(D,-4.),bass=(Bf,-3.),zupf=(Z,-11.5),flaeche=(F,-12.),anlauf=(hp(s['anlauf'],180),-19.)),{}
if __name__=='__main__':pruefe('schlange',*bau())
