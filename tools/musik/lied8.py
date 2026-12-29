# „Duell“: der nächste Verwandte von „Frost und Glut“. C-Moll, 108 Schläge, treibender Bass in Dreiergruppen, große Trommeln, tiefe kurze Streicher
from klaenge import *
def bau():
    B=108;s=Stueck(B,64);s16=s.s16;ir=raum(2.5,.6,.015);c_=leiter(36)
    BA=bass(B,wellen=(saege,recht,sinus),okt=(0,12,0),pegel=(.8,.35,.5),grund=280,auf_=.27,fall=.085,treib=11,reso=.36,halten=.65,abfall=.3)
    SR_=zupf(B,wellen=(saege,saege,None),pegel=(.7,.7,0),osc_1_tune=-.06,osc_2_tune=.06,grund=520,auf_=.10,fall=.12,abfall=.16,halten=.25,aus=.09,ein=.006,reso=.08,modell=0,stimmen=5,verstimmt=2.8);FL=flaeche(B,wellen=(saege,puls(.4),None),grund=640,ein=.3,aus=1.2,verstimmt=3.,stimmen=7,bewegt=.05,langsam=-2.8)
    K=kick(49,170,.032,.19,.5,2.);SN=snare(176,fell=1.,rau=.9,fall=.12,quelle='drum_snare_hard',q=.7,halb=-2,druck=1.9);KL=klatsch(560,2600,.12);TI=tick(1400,3200,.015);RA=rassel(1300,3100,.075)
    TG=[lp(auf('drum_tom_lo_hard',-8,.9),1600),lp(auf('drum_tom_lo_hard',-4,.8),2000),lp(auf('drum_tom_mid_hard',-4,.7),2200)];TG=[np.tanh(x/np.abs(x).max()*1.6) for x in TG];WU=wucht(-5)
    H=[(36,[55,60,63,67]),(36,[55,60,63,67]),(32,[56,60,63,67]),(34,[53,58,62,65])]
    M1=[(0,0),(2,0),(3,0),(6,12),(8,0),(9,0),(11,0),(12,12),(14,0),(15,10)];M2=[(0,0),(3,0),(6,0),(8,12),(9,0),(11,0),(14,7),(15,10)]
    #      Bass Streicher Flaeche Trommeln
    TEIL=[(M1,1,0,1),(M1,1,1,1),(M2,0,1,1),(M1,1,1,0),(M1,1,1,1),(M2,0,1,1),(M1,1,0,1),(M1,1,1,1)]
    for t in range(64):
        m,sr,fl,tr=TEIL[t//8];q=t%8;w,ch=H[(t//2)%4];ruhe=(not tr and q<4) or t<1
        if q==0 and t in(0,8,16,32,40,56):anlauf(s,t,akkord(FL,ch,.8,.3,.8),ir)
        for e,o in m:s.leg('bass',BA.ton(w+(c_(w,6)-w if o==10 else o),.95 if e in(0,8) else .78,s16*.86,.1),s.T(t,e))
        if sr:
            for e,c in enumerate('x.oo.ox.oo.oo.o.'.replace(' ','')):
                if c!='.':
                    for n in(ch[0]-12,ch[0],ch[1] if e%4 else ch[2]):s.leg('streicher',SR_.ton(n,STAERKE[c],s16*.75,.15),s.T(t,e),STAERKE[c]*.6,-.3 if n<ch[0] else .3)
        if fl:
            if t%2==0:s.leg('flaeche',akkord(FL,ch,.8,8*s.bt*.98,1.6),s.T(t))
        elif q==0:s.leg('flaeche',akkord(FL,ch,.6,8*s.bt*.98,1.6),s.T(t),.6)
        if not ruhe:
            muster(s,'kick',K,t,'X.....X...x.....' if t%2==0 else 'X.....X...x...o.',kick=True);muster(s,'snare',SN,t,'....X.......X...');muster(s,'snare',KL,t,'....x.......x...',.5,eile=.004)
            muster(s,'ticks',TI,t,'..x...x...x...x.',.6,.25);muster(s,'ticks',RA,t,'-,o,-,o,-,o,-,o,',.5,-.25)
        if q in(3,7) or ruhe and t>=8:muster(s,'tom',TG[2],t,'........x.......',.8,-.35);muster(s,'tom',TG[1],t,'..........xo....',.85,.0);muster(s,'tom',TG[0],t,'............X.xx' if q==7 or q==3 else 'X...........o...',.95,.3)
        if t%2==0:muster(s,'tom',TG[0],t,'X...............',.8)
        if q==0 and t%16==0:s.leg('tom',WU,s.T(t),.9)
    Bf=fahrt(s['bass'],s.kurve((0,900),(4,2400),(24,2400),(25,600),(31.5,2800),(64,2400),(70,2400)),.75);Bf=warm4(Bf/np.abs(Bf).max(),2.5)*s.ducken(.6,.09)
    S=hp(fahrt(s['streicher'],s.welle(16,900,2200),.8),110);S=(S+.32*hall(S,ir))*s.ducken(.35,.12);F=hp(brett(fahrt(s['flaeche'],s.kurve((0,600),(16,1200),(24,700),(32,1900),(48,900),(56,1700),(64,600),(70,800)),.75),Chorus(rate_hz=.4,depth=.25,centre_delay_ms=11,feedback=.05,mix=.4)),170);F=(F+.45*hall(F,ir))*s.ducken(.5,.17)
    sn=s['snare'];sn=sn+.55*tor(sn,raum(1.6,.3,.004,s=9),.22)[:len(sn)];T=s['tom'];T=T+.45*hall(T,ir);D=s['kick']+lp(sn,4800)*.62+s['ticks']*.28+T*.50
    return s,dict(trommeln=(D,-3.8),bass=(Bf,-3.5),streicher=(S,-11.),flaeche=(F,-10.),anlauf=(hp(s['anlauf'],180),-18.)),{}
if __name__=='__main__':pruefe('duell',*bau())
