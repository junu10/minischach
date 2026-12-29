# Klänge mit dem Synthesizer „Vital“ berechnen: eigene Einstellungen, keine fremden Vorlagen
import vita,json,base64,numpy as np,threading
SR=44100
_I=json.loads(vita.Synth().to_json())
sek=lambda x:max(0.,x)**.25                      # Zeiten der Hüllkurven
hz=lambda f:69+12*np.log2(f/440)                 # Filterfrequenz in Halbtönen
def welle(f):                                    # f: eine Periode als Funktion von 0…1 oder Liste mehrerer für das Überblenden
    F=f if isinstance(f,(list,tuple)) else [f];K=[];t=np.arange(2048)/2048
    for i,g in enumerate(F):
        x=np.asarray(g(t),np.float32);x=x-x.mean();x=x/np.abs(x).max();K.append(dict(position=int(256*i/max(1,len(F)-1)) if len(F)>1 else 0,wave_data=base64.b64encode(x.astype('<f4').tobytes()).decode()))
    return dict(author='',full_normalize=True,groups=[dict(components=[dict(interpolation=1,interpolation_style=1,keyframes=K,type='Wave Source')])],name='Eigen',remove_all_dc=True,version=_I['synth_version'])
def reihe(a,ph=None):                             # Welle aus Obertönen: a[k] = Stärke des (k+1)-ten
    return lambda t:sum(v*np.sin(2*np.pi*(k+1)*t+(0 if ph is None else ph[k])) for k,v in enumerate(a))
saege=reihe([1/k for k in range(1,400)]);recht=reihe([1/k if k%2 else 0 for k in range(1,400)]);sinus=reihe([1.]);dreieck=reihe([(1/k**2)*(1 if (k//2)%2==0 else -1) if k%2 else 0 for k in range(1,80)])
def puls(b):return reihe([2*np.sin(np.pi*k*b)/(np.pi*k) for k in range(1,400)],[np.pi/2]*399)
class Klang:
    """mods: Liste (Quelle, Ziel, Stärke[, beidseitig]). wellen: Wellenformen der drei Oszillatoren"""
    def __init__(s,bpm=120,wellen=(None,None,None),mods=(),lfos=None,**p):s.p=p;s.mods=list(mods);s.w=wellen;s.bpm=bpm;s.lfos=lfos or {};s.C={};s.S={}
    def _synth(s,extra):
        k=tuple(sorted(extra.items()))
        if k in s.S:return s.S[k]
        j=json.loads(json.dumps(_I));t=j['settings'];P={**s.p,**extra}
        for a,v in P.items():
            if a not in t:raise KeyError(a)
            t[a]=float(v)
        t['beats_per_minute']=s.bpm/60
        for i,w in enumerate(s.w):
            if w is not None:t['wavetables'][i]=w if isinstance(w,dict) else welle(w)
        for i,m in enumerate(s.mods):
            t['modulations'][i]=dict(source=m[0],destination=m[1]);t['modulation_%d_amount'%(i+1)]=float(m[2]);t['modulation_%d_bipolar'%(i+1)]=float(len(m)>3 and m[3])
        for i,l in s.lfos.items():t['lfos'][i-1]=l
        y=vita.Synth();assert y.load_json(json.dumps(j)),'Einstellung ungültig';y.set_sample_rate(SR);y.set_bpm(s.bpm);s.S[k]=y;return y
    def ton(s,n,v=.8,d=.5,nach=.4,rr=0,**extra):
        k=(n,round(v,3),round(d,5),round(nach,3),rr,tuple(sorted(extra.items())))
        if k not in s.C:s.C[k]=np.asarray(s._synth(extra).render(int(n),float(v),float(d),float(d+nach)),float).T
        return s.C[k]
