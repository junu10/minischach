# Sog beim Koenigsschlag: ein tiefer Wirbel, der immer schneller kreist, solange der Trichter offen ist. Das Spiel blendet ihn beim Zuschnappen aus.
# Aufruf: python3 sfx_sog.py <Ordner fuer die wav-Datei>
import sys,os; O=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H]
import numpy as np
from synth import SR,lp,hp,bp,reverb_ir,apply_reverb,save_wav
r=np.random.default_rng(12); D=4.6; n=int(SR*D); t=np.arange(n)/SR; smooth=lambda a,b:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
def band(c,breit):                       # Rauschband mit wandernder Mitte c(t)
    P=150; h=n//P; w=np.hanning(2*h); x=r.standard_normal(n+2*h); out=np.zeros(n+2*h)
    for i in range(P):
        m=c[min(n-1,i*h)]; out[i*h:i*h+2*h]+=bp(x[i*h:i*h+2*h],m*(1-breit*.45),m*(1+breit*.6))*w
    return out[:n]
takt=3.2+5.4*smooth(.5,3.4); ph=2*np.pi*np.cumsum(takt)/SR                # Kreisen: 3 bis 8 Umdrehungen je Sekunde
mitte=560-300*smooth(.2,2.2)+40*np.sin(ph)
wirbel=band(mitte,.55); tief=band(mitte*.48,.6)
f=96-50*smooth(.15,2.2)+1.6*np.sin(ph); q=2*np.pi*np.cumsum(f)/SR
ton=np.sin(q)+.75*np.sin(2*q+.4)+.50*np.sin(3*q+1.1)+.30*np.sin(4*q+.3)+.16*np.sin(6*q)
am=.62+.38*np.sin(ph); hue=smooth(0,.35)*(1-smooth(D-.5,D))*(.72+.28*smooth(.4,1.6))
x=(wirbel/np.std(wirbel)*.34*am+tief/np.std(tief)*.30*(.75+.25*np.sin(ph+1.2)))*hue+ton*.21*(.80+.20*np.sin(ph+.6))*hue
g=t-.32; x+=np.where(g>0,np.sin(2*np.pi*np.cumsum(np.where(g>0,46+58*np.exp(-np.maximum(g,0)/.05),0))/SR)*np.exp(-np.maximum(g,0)/.16)*np.minimum(1,np.maximum(g,0)/.003),0)*.8  # Boden gibt nach
pan=.42*np.sin(ph*.5)*smooth(.3,1.); s=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.41
ir=reverb_ir(.9,.8,41); s=apply_reverb(np.vstack([s,np.zeros((len(ir),2))]),.14,ir)[:n]
s=lp(hp(s.T,36),2400).T; s=np.tanh(s/np.abs(s).max()*1.9); s[-int(.05*SR):]*=np.linspace(1,0,int(.05*SR))[:,None]; s=s/np.abs(s).max()*.66
save_wav(f'{O}/sog.wav',s); print('sog %.2fs, RMS %.1f dB'%(D,20*np.log10(np.sqrt(np.mean(s**2)))))
