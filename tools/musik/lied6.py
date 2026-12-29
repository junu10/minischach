# „Tiefsee“: warmer Deep House. C-Moll, 118 Schläge, runder Bass, weiche Akkorde neben dem Schlag
from klaenge import *
orgel=reihe([1,.75,.45,.30,.10,.16,0,.08])
def bau():
    B=118;s=Stueck(B,64,.545);s16=s.s16;ir=raum(2.3,.65,.018);c_=leiter(36)
    BA=bass(B,wellen=(orgel,saege,sinus),okt=(0,0,0),pegel=(.85,.30,.55),grund=330,auf_=.17,fall=.10,treib=6,reso=.18,halten=.6,abfall=.30,aus=.05)
    AK=zupf(B,wellen=(saege,orgel,puls(.35)),pegel=(.55,.6,.35),grund=420,auf_=.19,fall=.24,abfall=.45,halten=.10,aus=.22,reso=.15,stimmen=4,verstimmt=2.);FL=flaeche(B,grund=520,ein=.9,aus=1.6,verstimmt=2.6,stimmen=6,bewegt=.07,langsam=-3.2)
    K=kick(49,140,.028,.17,.42,1.7,'bd_klub');KL=klatsch(620,2700,.11);SS=lp(auf('perc_snap',-4,.2),3300);SS/=np.abs(SS).max();RA=rassel(1400,3300,.08);TI=tick(1400,3300,.035,d=.16);WO=lp(auf('elec_wood',-3,.16),2200);WO/=np.abs(WO).max();BO=[auf('elec_bong',-9,.25),auf('elec_bong',-14,.3)]
    H=[(36,[51,55,58,62]),(36,[51,55,58,62]),(32,[51,55,60,63]),(31,[50,53,58,62])]
    #       Bass: Schritt, Stufen über dem Grundton (Leiter), Länge
    M1=[(0,0,1.7),(3,0,.9),(6,4,1.),(7,6,.9),(10,0,1.8),(13,-1,.8),(14,0,1.5)];M2=[(0,0,1.7),(3,0,.9),(6,0,.9),(10,0,1.8),(12,2,.9),(14,4,1.6)]
    TEIL=[(0,1,0,1),(1,1,0,1),(1,1,1,1),(1,0,0,0),(0,1,1,1),(1,1,0,1),(0,1,1,1),(1,1,1,1)]
    for t in range(64):
        fl,ak,bo,tr=TEIL[t//8];q=t%8;ruhe=not tr and q<6;w,ch=H[t%4]
        for e,k,l in(M1 if t%2==0 else M2):s.leg('bass',BA.ton(c_(w,k),.92 if e in(0,10) else .74,s16*l,.12),s.T(t,e),1 if not ruhe else .8)
        if ak or ruhe:
            for e,c in enumerate('..x..o....x..o..' if t%2==0 else '..x..o..-.x...x.'):
                if c!='.':s.leg('akkord',akkord(AK,ch,STAERKE[c],s16*1.5,.7),s.T(t,e),STAERKE[c])
        if fl and t%2==0:
            if t%4==0:s.leg('flaeche',akkord(FL,ch,.7,8*s.bt*.98,2.),s.T(t))
            else:s.leg('flaeche',akkord(FL,ch,.7,4*s.bt*.98,2.),s.T(t));s.leg('flaeche',akkord(FL,H[3][1],.7,4*s.bt*.98,2.),s.T(t+1))
        if q==0 and t in(0,8,16,32,40,56):anlauf(s,t,akkord(AK,ch,.9,.3,.6),ir,4)
        if not ruhe:muster(s,'kick',K,t,'X...X...X...X...',kick=True);muster(s,'klatsch',KL,t,'....x.......x...');muster(s,'klatsch',SS,t,'....x.......x...',.5,.1)
        muster(s,'ticks',RA,t,'-,o,-,o,-,o,-,o,' if t>=2 or t<2 else '',.75,-.3)
        if not ruhe:muster(s,'ticks',TI,t,'..x...x...x...x.',.75,.25);muster(s,'holz',WO,t,'...x..-....x..-.' if t%2==0 else '...x..-.-..x....',.8,.35)
        if bo:muster(s,'holz',BO[0],t,'.......o......-.',.9,-.35);muster(s,'holz',BO[1],t,'..........o.....',.9,-.15)
    cu=s.kurve((0,800),(8,1300),(16,2000),(24,900),(31.5,2600),(32,1400),(48,1700),(60,2300),(63.5,1200),(64,800),(70,1200));A=hp(brett(fahrt(s['akkord'],cu,.9),Chorus(rate_hz=.6,depth=.22,centre_delay_ms=9,feedback=.05,mix=.4)),170);A=(A+.5*echo(A,3*s16,.5,240,1200)+.30*hall(A,ir))*s.ducken(.5,.13)
    F=hp(s['flaeche'],180);F=(F+.45*hall(F,ir))*s.ducken(.6,.16);Bf=warm4(fahrt(s['bass'],s.kurve((0,900),(4,1800),(24,1800),(25,520),(31.5,1800),(64,1800),(70,1800)),.7)/np.abs(s['bass']).max(),1.9)*s.ducken(.66,.08)
    C=s['klatsch'];C=C+.35*hall(C,raum(1.,.6));Ho=s['holz'];Ho=Ho+.4*hall(Ho,ir);D=s['kick']+C*.34+s['ticks']*.32+Ho*.36
    return s,dict(trommeln=(D,-4.),bass=(Bf,-3.4),akkord=(A,-8.8),flaeche=(F,-12.5),anlauf=(hp(s['anlauf'],180),-19.)),{}
if __name__=='__main__':pruefe('tiefsee',*bau())
