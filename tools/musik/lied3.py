# „Puls“: Techno zum Reinfallen. G-Moll, 122 Schläge, rollender Bass zwischen den Kicks, dumpfe Akkorde mit langem Echo
from klaenge import *
def bau():
    B=122;s=Stueck(B,64);s16=s.s16;ir=raum(2.8,.7,.02)
    BA=bass(B,wellen=(saege,recht,sinus),okt=(0,0,0),pegel=(.8,.4,.55),grund=230,auf_=.24,fall=.075,treib=10,reso=.42,halten=.35,abfall=.16,aus=.03)
    ST=zupf(B,wellen=(saege,saege,puls(.3)),pegel=(.7,.6,.4),osc_1_tune=.055,osc_2_tune=-.055,grund=260,auf_=.20,fall=.17,abfall=.30,halten=.05,aus=.2,stimmen=4,verstimmt=2.2);DR=flaeche(B,wellen=(saege,saege,None),grund=300,ein=1.5,aus=2.,verstimmt=2.4,bewegt=.10,langsam=-3.6)
    K=kick(49,165,.026,.13,.5,2.,ende=.34);KL=klatsch(620,2700,.09);TI=tick(1500,3400,.014);RA=rassel(1400,3300,.075);BO=[auf('elec_bong',-7,.25),auf('elec_bong',-12,.3)];HO=auf('tabla_ke1',-5,.05)
    BL=[[(2,0),(3,0),(6,0),(7,0),(10,0),(11,0),(14,0),(15,0)],[(2,0),(3,0),(6,0),(7,12),(10,0),(11,0),(14,3),(15,0)],[(2,0),(3,0),(6,0),(7,0),(10,0),(11,12),(14,-2),(15,0)]]
    CH=[[55,58,62,65]]*4+[[55,58,60,63]]*2+[[53,57,60,65]]*2;SM=['...x..x.........','...x..x....o....']
    #       Akkord Klatschen Bongo Kick
    TEIL=[(1,0,0,1),(1,1,1,1),(2,1,1,1),(2,0,0,0),(1,1,1,1),(1,1,0,1),(2,1,1,1),(1,1,1,1)]
    for t in range(64):
        a,k,bo,kk=TEIL[t//8];q=t%8;ruhe=not kk and q<6
        if q==0 and t in(0,8,16,32,48,56):anlauf(s,t,akkord(ST,CH[q],.9,.2,.5),ir,4)
        for e,o in BL[0 if q%4<2 else 1 if q%4==2 else 2]:s.leg('bass',BA.ton(31+o,.92 if e%4==3 else .72,s16*.8,.08),s.T(t,e))
        for e,c in enumerate(SM[t%2]):
            if c!='.':s.leg('stich',akkord(ST,CH[q],STAERKE[c],s16*1.2,.6),s.T(t,e),STAERKE[c])
        if a==2:
            for e in(9,14):s.leg('stich',akkord(ST,[n-12 if n>60 else n for n in CH[q]],.5,s16,.6),s.T(t,e),.45)
        if t%4==0:s.leg('dunst',akkord(DR,[43,50,55],.7,16*s.bt,2.),s.T(t))
        if not ruhe:muster(s,'kick',K,t,'X...X...X...X...' if q!=7 else 'X...X...X...X.o.',kick=True)
        if k and not ruhe:muster(s,'klatsch',KL,t,'....x.......x...')
        if t>=2:muster(s,'ticks',TI,t,'..x...x...x...x.',.8,.2);muster(s,'ticks',RA,t,',-o-,-o-,-o-,-o-',.5,-.3)
        if bo:muster(s,'bongo',BO[0],t,'.....o..........' if t%2 else '.............o..',.8,-.35);muster(s,'bongo',BO[1],t,'........-.......' if t%2 else '...........o....',.8,.35);muster(s,'bongo',HO,t,'-..-..-.-..-.-..',.5,.1)
    c=s.kurve((0,650),(4,1250),(8,900),(16,1200),(23.9,1800),(24,500),(31,2000),(32,1400),(40,750),(48,1300),(56,1800),(63.5,800),(64,650),(68,1250),(70,1200))
    S=hp(fahrt(s['stich'],c,1.5,zweimal=False),170);S=S+.85*echo(S,3*s16,.62,220,1100,9)+.35*hall(S,ir);S=S*s.ducken(.6,.13)
    P=hp(fahrt(s['dunst'],s.welle(16,220,900),1.1),90);P=(P+.5*hall(P,ir))*s.ducken(.7,.14);Bf=fahrt(s['bass'],s.kurve((0,500),(4,1600),(24,2200),(25,420),(31.5,2400),(32,1800),(64,1800),(70,1800)),.9);Bf=warm4(Bf/np.abs(Bf).max(),2.6)*s.ducken(.8,.07)
    KLA=s['klatsch'];KLA=KLA+.35*hall(KLA,raum(1.1,.6));BB=s['bongo'];D=s['kick']+KLA*.30+s['ticks']*.33+(BB+.4*hall(BB,ir))*.40
    return s,dict(trommeln=(D,-3.4),bass=(Bf,-4.),stich=(S,-9.),dunst=(P,-14.),anlauf=(hp(s['anlauf'],180),-18.)),{}
if __name__=='__main__':pruefe('puls',*bau())
