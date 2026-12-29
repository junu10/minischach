# Eigene Klänge für Vital: Bässe, Flächen, Akkordschläge, Zupfer
from studio import *
Z=dict(osc_1_destination=0,osc_2_destination=0,osc_3_destination=0,filter_1_on=1,filter_1_filter_input=0,volume=5473.) if False else dict(osc_1_destination=0,osc_2_destination=0,osc_3_destination=0,filter_1_on=1)
def bass(bpm,wellen=(saege,recht,sinus),pegel=(.8,.35,.6),okt=(0,-12,0),grund=170,auf_=.27,fall=.09,reso=.28,treib=5,halten=.7,abfall=.35,aus=.035,stimmen=1,verstimmt=1.6,spur=.35,mods=(),**x):
    p=dict(Z,osc_1_level=pegel[0],osc_2_on=pegel[1]>0,osc_2_level=pegel[1],osc_3_on=pegel[2]>0,osc_3_level=pegel[2],osc_1_transpose=okt[0],osc_2_transpose=okt[1],osc_3_transpose=okt[2],osc_1_random_phase=0,osc_2_random_phase=0,osc_3_random_phase=0,osc_1_phase=0,osc_2_phase=0,osc_3_phase=0,
        osc_1_unison_voices=stimmen,osc_1_unison_detune=verstimmt,osc_1_stereo_spread=.35,osc_3_destination=3,filter_1_model=2,filter_1_style=1,filter_1_cutoff=hz(grund),filter_1_resonance=reso,filter_1_drive=treib,filter_1_keytrack=spur,
        env_1_attack=sek(.0015),env_1_decay=sek(abfall),env_1_sustain=halten,env_1_release=sek(aus),env_2_attack=0,env_2_decay=sek(fall),env_2_sustain=0,env_2_release=sek(.05),velocity_track=.55);p.update(x)
    return Klang(bpm,wellen,mods=[('env_2','filter_1_cutoff',auf_),('velocity','filter_1_cutoff',.06),*mods],**p)
def flaeche(bpm,wellen=(saege,puls(.32),None),pegel=(.7,.5,0),okt=(0,0,0),grund=700,bewegt=.05,langsam=-3.,ein=.35,aus=.7,stimmen=5,verstimmt=2.3,reso=.12,modell=0,art=1,mods=(),**x):
    p=dict(Z,osc_1_level=pegel[0],osc_2_on=pegel[1]>0,osc_2_level=pegel[1],osc_3_on=pegel[2]>0,osc_3_level=pegel[2],osc_1_transpose=okt[0],osc_2_transpose=okt[1],osc_3_transpose=okt[2],osc_1_unison_voices=stimmen,osc_1_unison_detune=verstimmt,osc_2_unison_voices=3,osc_2_unison_detune=verstimmt*.8,osc_1_stereo_spread=1,osc_2_stereo_spread=.8,
        filter_1_model=modell,filter_1_style=art,filter_1_cutoff=hz(grund),filter_1_resonance=reso,filter_1_keytrack=.25,env_1_attack=sek(ein),env_1_decay=sek(1.),env_1_sustain=.85,env_1_release=sek(aus),lfo_1_sync=0,lfo_1_frequency=langsam);p.update(x)
    return Klang(bpm,wellen,mods=[('lfo_1','filter_1_cutoff',bewegt,True),*mods],**p)
def zupf(bpm,wellen=(saege,puls(.25),None),pegel=(.7,.4,0),okt=(0,0,0),grund=330,auf_=.24,fall=.11,abfall=.22,halten=.12,aus=.12,reso=.2,stimmen=3,verstimmt=1.4,ein=.001,modell=2,mods=(),**x):
    p=dict(Z,osc_1_level=pegel[0],osc_2_on=pegel[1]>0,osc_2_level=pegel[1],osc_3_on=pegel[2]>0,osc_3_level=pegel[2],osc_1_transpose=okt[0],osc_2_transpose=okt[1],osc_3_transpose=okt[2],osc_1_unison_voices=stimmen,osc_1_unison_detune=verstimmt,osc_1_stereo_spread=.9,filter_1_model=modell,filter_1_style=1,filter_1_cutoff=hz(grund),filter_1_resonance=reso,filter_1_drive=2,filter_1_keytrack=.4,
        env_1_attack=sek(ein),env_1_decay=sek(abfall),env_1_sustain=halten,env_1_release=sek(aus),env_2_attack=0,env_2_decay=sek(fall),env_2_sustain=0,env_2_release=sek(.1),velocity_track=.6);p.update(x)
    return Klang(bpm,wellen,mods=[('env_2','filter_1_cutoff',auf_),('velocity','filter_1_cutoff',.08),*mods],**p)
def epiano(bpm,harte=.10,fall=.5,**x): # E-Piano aus zwei Sinusschwingungen: die zweite moduliert die erste und verklingt schneller
    p=dict(Z,filter_1_on=0,osc_1_destination=3,osc_2_destination=3,osc_1_level=.9,osc_2_on=1,osc_2_level=0,osc_1_distortion_type=7,osc_1_distortion_amount=0,osc_1_random_phase=0,osc_2_random_phase=0,osc_1_unison_voices=2,osc_1_unison_detune=.8,osc_1_stereo_spread=.7,env_1_attack=sek(.002),env_1_decay=sek(1.7),env_1_sustain=.12,env_1_release=sek(.18),env_2_attack=0,env_2_decay=sek(fall),env_2_sustain=.05,env_2_release=sek(.2),velocity_track=.5);p.update(x)
    return Klang(bpm,(sinus,sinus,None),mods=[('env_2','osc_1_distortion_amount',harte)],**p)
def akkord(K,noten,v,d,nach=.5,rr=0,**x):return sum(K.ton(n,v,d,nach,rr,**x) for n in noten)/len(noten)**.5
def zeige(name,x,n0=None):
    m=st(x).mean(1);o=[]
    for i in(0,.03,.08,.15,.3,.6,1.):
        a=int(i*SR);s=m[a:a+2048]
        if len(s)<2048 or np.sqrt((s**2).mean())<1e-5:break
        X=np.abs(np.fft.rfft(s*np.hanning(2048),16384))**2;F=np.fft.rfftfreq(16384,1/SR);r=np.searchsorted(np.cumsum(X)/X.sum(),.95);o.append('%.2f:%4.0f/%4.0f/%5.1f'%(i,(X*F).sum()/X.sum(),F[r],20*np.log10(np.sqrt((s**2).mean()))))
    X=np.abs(np.fft.rfft(m,2**17))**2;F=np.fft.rfftfreq(2**17,1/SR);k='' if n0 is None else ' soll %.1f, bei Grundton %.0f dB'%(hzn(n0),10*np.log10(X[(F>hzn(n0)*.97)&(F<hzn(n0)*1.03)].max()/X.max()))
    print('%-14s Spitze %.2f stärkster %.1f Hz%s | Zeit:Mitte/95%%/dB '%(name,np.abs(x).max(),F[np.argmax(X)],k),' '.join(o))
if __name__=='__main__':
    B=120
    for n,k,m,d in(('Bass',bass(B),33,.2),('Bass 2 Stimmen',bass(B,stimmen=2,fall=.14,reso=.4),30,.3),('Fläche',flaeche(B),57,2.),('Zupf',zupf(B),57,.2),('E-Piano',epiano(B),57,.8),('E-Piano hart',epiano(B,.2),57,.8)):zeige(n,k.ton(m,.8,d,.5),m)
