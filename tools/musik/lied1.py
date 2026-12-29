# „Neonstadt“: Synthpop im Geist der ersten Musik. E-Moll, 116 Schläge, Oktavbass, gerader Kick, pulsierende Flächen
from klaenge import *
def bau():
    s=Stueck(116,64);s16=s.s16;ir_=raum(2.6,.6)
    A=[(28,[52,55,59,64]),(36,[52,55,60,64]),(33,[52,57,60,64]),(38,[54,57,62,64])]
    BA=bass(116,okt=(0,12,0),grund=300,auf_=.26,fall=.10,treib=8,pegel=(.8,.4,.45));FL=flaeche(116,grund=620,ein=.12,aus=.35,verstimmt=2.);ZU=zupf(116,grund=300,auf_=.20,fall=.13)
    K=kick(49,150,.03,.17,.4);SN=snare(186,rau=.75,q=.7);KL=klatsch();TI=tick();RA=rassel();TO=[auf('drum_tom_hi_hard',-3,.5),auf('drum_tom_mid_hard',-3,.55),auf('drum_tom_lo_hard',-3,.7)]
    M1=[(0,0),(2,12),(4,0),(6,12),(8,0),(10,12),(12,0),(14,12)];M2=[(0,0),(2,12),(3,0),(6,12),(8,0),(10,12),(11,0),(14,12),(15,10)];M3=[(0,0),(2,12),(4,0),(6,12),(8,0),(10,12),(11,0),(12,7),(14,12)]
    AR=[0,2,1,3,2,1,3,0,1,3,2,0,3,1,2,3]
    #        Bass  Zupf Puls Trommeln
    TEIL=[(M1,1,1,1),(M2,0,1,1),(M1,1,0,1),(M1,1,0,0),(M1,1,1,1),(M2,0,1,1),(M2,1,0,1),(M1,1,1,1)]
    for t in range(64):
        m,arp,puls_,tr=TEIL[t//8];q=t%8;w,ch=A[t%4];ruhe=(tr==0 and q<4) or t<2
        if q==0 and t in(0,8,24,32,40,56):anlauf(s,t,akkord(FL,ch,.8,.3,.5),ir_)
        for e,o in(M3 if q%4==3 and m is M1 else m):
            s.leg('bass',BA.ton(w+(11 if o==10 and w==36 else o),.95 if e%4==0 else .8,s16*(1.55 if o<12 else 1.3),.12),s.T(t,e),.9 if not ruhe else .75)
        s.leg('puls' if puls_ and not ruhe else 'flaeche',akkord(FL,ch,.8,4*s.bt*.97,.9,rr=t//4%2),s.T(t),1)
        if arp:
            for e,i in enumerate(AR):s.leg('zupf',ZU.ton(ch[i],.9 if e%4==0 else .62 if e%2 else .75,s16*.8,.3),s.T(t,e),1,.35 if e%2 else -.35)
        if not ruhe:
            for e in(0,4,8,12):s.kick('kick',K,s.T(t,e))
            if q==7:s.kick('kick',K,s.T(t,14),.8)
            for e in(4,12):s.leg('snare',SN,s.T(t,e),.9);s.leg('snare',KL,s.T(t,e)+.004,.45)
            for e in range(16):s.leg('ticks',RA,s.T(t,e),.35 if e%4==2 else .13,-.25);
            for e in(2,6,10,14):s.leg('ticks',TI,s.T(t,e),.6,.25)
        elif tr==0:
            for e in(0,8):s.leg('toms',TO[2],s.T(t,e),.6)
        if q==7 or(tr==0 and q==3):
            for e,i,p in((10,0,-.4),(11,0,-.3),(12,1,0),(13,1,.1),(14,2,.35),(15,2,.4)):s.leg('toms',TO[i],s.T(t,e),.55 if e%2 else .75,p)
    # Puls: die Flächen gehen im Takt auf und zu
    G=[1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0];k=int(s16*SR);h=np.zeros(k*16);
    for i,v in enumerate(G):
        if v:h[i*k:i*k+int(k*1.35)]=1
    h=np.convolve(h,np.hanning(int(.018*SR))/np.hanning(int(.018*SR)).sum(),'same');z=np.zeros(s.L)
    for t in range(66):a=int(round(s.T(t)*SR));b=min(s.L,a+len(h));z[a:b]=h[:b-a] if b>a else 0
    ir=raum(1.9,.6);P=s['puls']*(.16+.84*z)[:,None];F=s['flaeche'];
    auf_zu=s.kurve((0,430),(2,1600),(8,1500),(16,1000),(24,1300),(28,600),(32,2100),(40,1300),(48,1000),(56,1900),(63.5,1300),(64,430),(66,1600),(70,1600))
    FM=fahrt(P+F,auf_zu,.8);FM=brett(FM,Chorus(rate_hz=.5,depth=.22,centre_delay_ms=9,feedback=.05,mix=.45));FM=hp(FM,150);FM=(FM+.30*hall(FM,ir))*s.ducken(.62,.15)
    Zf=hp(fahrt(s['zupf'],s.welle(16,700,1900),.9),170);Zf=(Zf+.55*echo(Zf,3*s16,.5,250,1300)+.22*hall(Zf,ir))*s.ducken(.45,.12)
    Bf=warm4(s['bass']/np.abs(s['bass']).max(),2.3)*s.ducken(.72,.10)
    sn=s['snare'];sn=sn+.45*tor(sn,raum(1.4,.3,.004,s=9),.20)[:len(sn)];D=s['kick']*.98+sn*.62+s['ticks']*.32+(s['toms']+.2*hall(s['toms'],ir))*.55
    return s,dict(trommeln=(D,-4.),bass=(Bf,-3.6),flaeche=(FM,-8.2),zupf=(Zf,-12.5),anlauf=(hp(s['anlauf'],180),-19.)),{}
if __name__=='__main__':
    pruefe('neonstadt',*bau())
if 0:
    import time;from mess import baender,B as BD,werte;t0=time.time();s,T,O=bau();y,X=endmischung(s,T,name='neonstadt',**O);sichern(y,'neonstadt.wav');print('fertig %.0fs'%(time.time()-t0),werte(y))
    for n,x in(('ganz',y),*X.items()):print('%-9s'%n,' '.join('%4.0f'%v for v in baender(x)))
    print('%-9s'%'frost','-11 -9 -6 -9 -9 -11 -14 -12 -16 -19 -18 -21 -23 -22 -25 -28 -29 -30 -30 -31 -34 -38 -45');print('%-9s'%'Hz',' '.join('%4g'%b for b in BD))
    print('Teile:',' '.join('%.1f'%laut(y[int(i*s.n/8):int((i+1)*s.n/8)]) for i in range(8)))
