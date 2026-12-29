# „Nebel“: ruhig, zum Nachdenken. D-Moll, 82 Schläge, echte Trommeln mit Schleppgang, tiefes E-Piano
from klaenge import *
def bau():
    B=82;s=Stueck(B,48,.60);s16=s.s16;ir=raum(1.9,.6,.015)
    EP=epiano(B,.30,.55,env_1_decay=sek(2.4));BA=bass(B,wellen=(dreieck,saege,sinus),okt=(0,0,0),pegel=(.7,.45,.45),grund=420,auf_=.14,fall=.14,treib=5,reso=.1,halten=.75,abfall=.6,aus=.07);FL=flaeche(B,grund=430,ein=1.1,aus=2.,verstimmt=2.8,stimmen=6,bewegt=.08,langsam=-3.4)
    K=auf('drum_bass_hard',-1,.45);K=np.tanh((K+.7*kick(46,90,.03,.16,.1,1.4)[:len(K)] if len(K)<=int(SR*.42) else K[:int(SR*.42)]+.7*kick(46,90,.03,.16,.1,1.4))*1.5);SN=auf('drum_snare_hard',-3,.3)*.8;rs=rausch(.3,400,2600,.09,5);SN=SN+rs[:len(SN)]/np.abs(rs).max()*.4;RI=lp(auf('elec_wood',2,.12),2500);RI/=np.abs(RI).max()
    HH=lp(auf('hat_bdu',-5,.08),3600);HH/=np.abs(HH).max();RA=rassel(1200,2900,.09);TO=auf('drum_tom_lo_soft',-5,.8)
    H=[(38,[53,57,60,64]),(34,[50,53,57,62]),(31,[53,58,62,65]),(33,[52,55,60,64])];d_=leiter(38)
    M=[[(0,0,3.),(6,0,1.),(8,4,2.2),(11,2,1.),(14,0,1.4)],[(0,0,3.6),(6,0,1.),(10,0,2.),(13,-1,1.),(14,-2,1.6)]]
    TEIL=[(0,1),(1,1),(1,0),(0,1),(1,1),(1,1)]
    for t in range(48):
        fl,tr=TEIL[t//8];q=t%8;w,ch=H[t%4];ruhe=not tr and q<4
        for e,k,l in M[t%2]:s.leg('bass',BA.ton(d_(w,k),.9 if e==0 else .72,s16*l,.15),s.T(t,e)+.006)
        for e,v,l in((0,.8,5.),(6,.5,1.2),(9,.62,4.) if t%2==0 else (10,.62,3.6)):
            for i,n in enumerate(ch):s.leg('piano',EP.ton(n,v-.04*i,s16*l,.8),s.T(t,e)+i*.011+.004,.5,(i-1.5)*.18)
        if fl:s.leg('flaeche',akkord(FL,ch,.7,4*s.bt*.98,2.),s.T(t))
        if not ruhe and t>=1:muster(s,'kick',K,t,'X......-..x.....' if t%2==0 else 'X..-....x.x.....',kick=True);muster(s,'snare',SN,t,'....X.......X..,' if t%4!=3 else '....X..,....X.-,',eile=.012)
        muster(s,'ticks',HH,t,'x.o.x.o,x.o.x,o.',.5,.2);muster(s,'ticks',RA,t,'..-...-...-...-.',.6,-.3);muster(s,'ticks',RI,t,'...-..,...-.....',.7,-.35)
        if q==7:muster(s,'tom',TO,t,'..........o..x..',.9,-.2)
    P=s['piano'];tt=np.arange(s.L)/SR;tr=.5+.5*np.sin(2*np.pi*tt*(2/(4*s.bt))*2);P=np.stack([P[:,0]*(1-.28*tr),P[:,1]*(1-.28*(1-tr))],1);P=warm4(P/np.abs(P).max(),1.8);P=hp(lp(P,2600),140);P=(P+.35*hall(P,ir)+.22*echo(P,3*s16,.4,250,1100))*s.ducken(.25,.16)
    F=hp(brett(s['flaeche'],Chorus(rate_hz=.35,depth=.3,centre_delay_ms=12,feedback=.05,mix=.5)),170);F=(F+.5*hall(F,ir))*s.ducken(.4,.2);Bf=warm4(s['bass']/np.abs(s['bass']).max(),2.8)*s.ducken(.5,.10)
    sn=s['snare'];sn=lp(sn,3800);sn=sn+.22*hall(sn,raum(.8,.5,.006));T=s['tom'];D=s['kick']*.95+sn*.55+s['ticks']*.20+(T+.4*hall(T,ir))*.4
    return s,dict(trommeln=(D,-4.4),bass=(Bf,-4.),piano=(P,-6.8),flaeche=(F,-13.)),{}
if __name__=='__main__':pruefe('nebel',*bau())
