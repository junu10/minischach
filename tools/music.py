import numpy as np, sys
sys.path.insert(0,'/home/claude/audio')
from synth import *
BPM=70; BT=60/BPM; BAR=4*BT
# Akkorde: (Grundton-MIDI, Intervalle fuer Voicing)
CH={'Fmaj7':(41,[0,7,16,19]),'Em7':(40,[0,7,15,19]),'Dm7':(38,[0,7,15,17]),'Cmaj7':(36,[0,7,16,23]),
    'G':(43,[0,7,16,19]),'C':(36,[0,7,16,19]),'Am7':(45,[0,7,15,19]),'Esus4':(40,[0,7,17,19]),'E':(40,[0,7,16,19]),
    'Cadd9':(36,[0,7,14,16]),'G6':(43,[0,7,16,21])}
PADV={'Fmaj7':[57,60,64],'Em7':[55,59,62],'Dm7':[57,60,65],'Cmaj7':[55,59,64],'G':[55,59,62],'C':[55,60,64],
      'Am7':[57,60,64],'Esus4':[56,59,64],'E':[56,59,64],'Cadd9':[55,62,64],'G6':[55,59,64]}
A_ch=[['Fmaj7'],['Em7'],['Dm7'],['Cmaj7'],['Fmaj7'],['Em7'],['Dm7','G'],['C']]
B_ch=[['Am7'],['Fmaj7'],['C'],['G'],['Am7'],['Fmaj7'],['Dm7'],['Esus4','E']]
A_mel=[[(76,1.5),(72,.5),(69,1),(72,1)],[(71,1.5),(67,.5),(76,2)],[(77,1),(76,.5),(74,.5),(72,1),(69,1)],[(67,3),(None,1)],
       [(69,1),(72,1),(76,1),(79,1)],[(79,1.5),(76,.5),(74,1),(71,1)],[(72,1),(74,1),(71,1.5),(67,.5)],[(72,3),(None,1)]]
A2_mel=[[(76,1),(77,.5),(76,.5),(72,1),(69,.5),(72,.5)],[(71,1),(74,.5),(71,.5),(67,1),(76,1)],[(77,1.5),(76,.5),(74,1),(81,1)],[(79,2),(76,1),(74,1)],
        [(72,1),(76,1),(79,1),(84,1)],[(83,1.5),(79,.5),(76,1),(74,1)],[(77,1),(76,1),(74,1.5),(71,.5)],[(72,2),(67,1),(64,1)]]
B_mel=[[(76,1),(81,1),(79,1),(76,1)],[(77,1.5),(76,.5),(72,2)],[(76,1),(79,1),(84,1.5),(83,.5)],[(74,3),(None,1)],
       [(72,1),(76,1),(81,1.5),(79,.5)],[(81,1),(79,.5),(77,.5),(76,2)],[(74,1),(77,1),(81,1),(84,1)],[(83,2),(80,2)]]
B2_mel=[[(81,1.5),(79,.5),(76,1),(72,1)],[(77,1),(76,1),(72,1),(69,1)],[(72,1),(76,1),(79,2)],[(79,1),(74,1),(71,2)],
        [(76,1),(81,1),(84,1),(83,.5),(81,.5)],[(81,1.5),(77,.5),(76,1),(72,1)],[(74,1),(72,.5),(74,.5),(77,2)],[(76,2),(None,2)]]
form=[(A_ch,A_mel,0),(B_ch,B_mel,1),(A_ch,A2_mel,2),(B_ch,B2_mel,3)]
nbars=sum(len(c) for c,_,_ in form)
total=nbars*BAR; TAIL=5
buf=np.zeros((int(SR*(total+TAIL)),2))
bar=0
for chs,mel,sec in form:
    for b in range(8):
        t0=bar*BAR
        parts=chs[b]; seg=BAR/len(parts)
        for k,name in enumerate(parts):
            root,iv=CH[name]; ts=t0+k*seg
            voic=[root+i for i in iv]
            pat=[0,1,2,3,2,1,2,1] if len(parts)==1 else [0,1,2,3]
            for e,idx in enumerate(pat):
                if sec==0 and b<2 and e%2==1: continue  # sanfter Anfang
                vel=0.42+(0.08 if e==0 else 0)+rng.normal(0,0.03)
                piano(buf,voic[idx],ts+e*BT/2*(1 if len(parts)==1 else 1),BT*1.6,vel)
            if sec>=1: pad(buf,PADV[name],ts,seg,0.10 if sec<3 else 0.13)
            if sec>=1: bass(buf,root-12 if root>=40 else root,ts,seg*0.95,0.10)
        # Melodie
        tt=t0
        for m,d in mel[b]:
            if m is not None:
                vel=0.55+0.1*(d>=1)+rng.normal(0,0.04)+(0.05 if sec==3 else 0)
                piano(buf,m,tt,d*BT*0.95,vel)
                if sec==3 and d>=1.5: piano(buf,m-12,tt+0.01,d*BT*0.9,vel*0.6)
            tt+=d*BT
        bar+=1
buf=lp(buf.T,5200).T
ir=reverb_ir()
out=apply_reverb(buf,0.32,ir)
# Nahtlose Schleife: Nachhall vom Ende an den Anfang
n=int(SR*total); tail=out[n:]
out=out[:n].copy(); out[:len(tail)]+=tail
out=hp(out.T,35).T
pk=np.abs(out).max(); out=out/pk*0.5  # leise: ca. -6 dBFS Spitze
print('dauer %.1fs, rms %.1f dBFS'%(total,20*np.log10(np.sqrt((out**2).mean()))))
save_wav('/home/claude/audio/music.wav',out)
