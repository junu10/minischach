# „Maschine“: dunkel und schwer. G-Moll mit tiefer kleiner Sekunde, 100 Schläge, knurrender Bass, harte Trommeln
from klaenge import *
def formant(P,b=.16,a=1.):   # Welle mit Vokalfarbe: P = (Oberton, Stärke), dazu ein abfallender Grundanteil
    H=np.arange(1,90);v=a/H+sum(g*np.exp(-((np.log(H)-np.log(k))/b)**2)/H**.35 for k,g in P);r=np.random.default_rng(2).uniform(0,6.28,89);return reihe(list(v),list(r))
WT=welle([formant([(5,.25)]),formant([(8,.9),(14,.35)]),formant([(14,.9),(24,.55)]),formant([(9,.6),(33,.45)])])
def bau():
    B=100;s=Stueck(B,64);s16=s.s16;ir=raum(2.2,.6,.015)
    KN=Klang(B,(WT,saege,sinus),mods=[('lfo_1','osc_1_wave_frame',.72),('lfo_1','filter_1_cutoff',.17),('env_2','filter_1_cutoff',.10),('velocity','filter_1_cutoff',.05)],
        **dict(Z,osc_1_level=.75,osc_2_on=1,osc_2_level=.72,osc_3_on=1,osc_3_level=.62,osc_3_destination=3,osc_1_random_phase=0,osc_2_random_phase=0,osc_3_random_phase=0,osc_1_transpose=0,osc_2_unison_voices=3,osc_2_unison_detune=2.6,osc_2_stereo_spread=.6,osc_1_wave_frame=10,
        filter_1_model=1,filter_1_style=1,filter_1_cutoff=hz(330),filter_1_resonance=.38,filter_1_drive=9,distortion_on=1,distortion_type=0,distortion_drive=11,distortion_mix=.75,env_1_attack=sek(.003),env_1_decay=sek(.5),env_1_sustain=.85,env_1_release=sek(.04),env_2_decay=sek(.12),env_2_sustain=0,velocity_track=.4,lfo_1_sync=1,lfo_1_tempo=9))
    DR=flaeche(B,wellen=(saege,saege,None),grund=420,ein=1.2,aus=2.2,verstimmt=3.,stimmen=6,bewegt=.09,langsam=-3.4);PF=zupf(B,wellen=(saege,recht,None),grund=260,auf_=.17,fall=.10,abfall=.16)
    K=kick(49,180,.030,.18,.55,2.4,'bd_tek');SN=snare(172,fell=1.,rau=1.,fall=.13,quelle='sn_dolf',q=.9,halb=-3,druck=2.4);KL=klatsch(550,2600,.11);RA=rassel(1300,3000,.07);TI=tick(1200,3000,.016)
    ME=lp(auf('perc_impact1',-4,.5),2600);ME/=np.abs(ME).max();TU=lp(auf('perc_door',-3,.7),1500);TU/=np.abs(TU).max();FT=lp(auf('elec_fuzz_tom',-3,.36),1800);FT/=np.abs(FT).max();WU=wucht(-4)
    # Riff: Schritt, Ton über G, Länge, Tempo des Knurrens (Achtel 9, Viertel 8, Sechzehntel 10), 3 = Triolen
    RA1=[(0,0,2.6,9,1),(3,0,.9,10,1),(6,0,1.7,9,1),(8,3,2.6,9,1),(11,0,.9,10,1),(14,-2,1.8,9,1)];RB1=[(0,0,2.6,9,1),(3,0,.9,10,1),(6,1,1.7,9,1),(8,0,5.8,9,3),(14,-2,1.8,9,1)]
    RC=[(0,0,.9,10,1),(2,0,.9,10,1),(3,0,.9,10,1),(6,0,1.7,9,1),(8,0,.9,10,1),(10,3,1.7,9,1),(12,1,1.7,9,1),(14,0,1.8,9,1)];RD=[(0,0,7.7,8,1),(8,-2,3.7,9,1),(12,1,3.7,9,3)]
    F1=[RA1,RB1,RA1,RD];F2=[RC,RB1,RC,RD];F3=[RA1,RA1,RC,RB1]
    TEIL=[(F1,0,1),(F1,1,1),(F2,0,1),(F1,1,0),(F2,1,1),(F1,0,1),(F3,1,1),(F2,1,1)]
    for t in range(64):
        f,p,tr=TEIL[t//8];q=t%8;ruhe=not tr and q<4
        for e,o,l,r,sy in f[t%4]:s.leg('knurr',KN.ton(31+o,.95 if e%8==0 else .8,s16*l,.08,lfo_1_tempo=r,lfo_1_sync=sy),s.T(t,e),1 if not ruhe else .7)
        if q==0 and t in(0,8,24,32,40,56):anlauf(s,t,akkord(DR,[43,50,55],.8,.6,.6),ir,3)
        if t%4==0:s.leg('dunst',akkord(DR,[43,50,55,58] if t%8==0 else [43,51,55,58],.7,15.5*s.bt,2.2),s.T(t))
        if p:
            for e,i in((0,0),(3,1),(6,2),(8,0),(11,1),(14,2)):s.leg('punkt',PF.ton([55,58,62][i],.8 if e%8==0 else .6,s16*.7,.3),s.T(t,e),1,.4 if i==1 else -.4 if i==2 else 0)
        if not ruhe:
            muster(s,'kick',K,t,'X.....x...x.....' if t%2==0 else 'X.....x.x.....o.',kick=True);muster(s,'snare',SN,t,'....X.......X...');muster(s,'snare',KL,t,'....x.......x...',.5,eile=.004)
            muster(s,'ticks',RA,t,'o,x,o,x,o,x,o,x,',.5,-.25);muster(s,'ticks',TI,t,'..-..-,..-..-,.-',.6,.25);muster(s,'metall',ME,t,'.......-......o.' if t%2 else '..........-.....',.8,.3);muster(s,'metall',TU,t,'...............o' if q==3 else '................',.8,-.3)
        if q==7:muster(s,'metall',FT,t,'........o.x.oxxX',.8,-.1)
        if q==0:s.leg('metall',WU,s.T(t),1.)
    Kn=s['knurr'];Kn=fahrt(Kn,s.kurve((0,900),(3.9,2600),(24,2800),(25,480),(31.5,3200),(64,3000),(70,3000)),.75);Kn=brett(Kn/np.abs(Kn).max(),Compressor(threshold_db=-20,ratio=3.5,attack_ms=6,release_ms=90),PeakFilter(cutoff_frequency_hz=620,gain_db=3,q=.7));Kn=warm4(Kn/np.abs(Kn).max(),2.)*s.ducken(.7,.08)
    P=hp(fahrt(s['dunst'],s.welle(16,260,820),1.),95);P=(P+.5*hall(P,ir))*s.ducken(.55,.16);Q=hp(s['punkt'],200);Q=(Q+.6*echo(Q,3*s16,.5,260,1200)+.3*hall(Q,ir))*s.ducken(.4,.12)
    sn=s['snare'];sn=sn+.6*tor(sn,raum(1.4,.3,.004,s=9),.20)[:len(sn)];M=s['metall'];M=M+.55*hall(M,ir)
    D=s['kick']+lp(sn,4600)*.66+s['ticks']*.24+M*.40
    return s,dict(trommeln=(D,-3.8),knurr=(Kn,-3.),dunst=(P,-11.5),punkt=(Q,-13.5),anlauf=(hp(s['anlauf'],150),-17.)),{}
if __name__=='__main__':pruefe('maschine',*bau())
