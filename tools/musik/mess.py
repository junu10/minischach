# Messwerte einer Musikdatei: Lautheit, Dynamik, Terzbänder (dB relativ zur Summe), Stereobreite, Tempo
import sys,numpy as np,subprocess,pyloudnorm as pl,warnings;warnings.filterwarnings('ignore')
B=[31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000]
def lade(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar','44100','-'],capture_output=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2).astype(float)
def baender(x,sr=44100):
    m=x.mean(1);n=2**15;S=np.zeros(n//2+1);w=np.hanning(n)
    for i in range(0,len(m)-n,n//2): S+=np.abs(np.fft.rfft(m[i:i+n]*w))**2
    f=np.fft.rfftfreq(n,1/sr);t=[S[(f>=b/2**(1/6))&(f<b*2**(1/6))].sum() for b in B];return 10*np.log10(np.array(t)/S.sum()+1e-12)
def werte(x,sr=44100):
    m=pl.Meter(sr);L=m.integrated_loudness(x);rms=20*np.log10(np.sqrt((x**2).mean()));pk=20*np.log10(np.abs(x).max()+1e-9)
    mid=x.mean(1);sid=(x[:,0]-x[:,1])/2;return dict(LUFS=round(L,1),RMS=round(rms,1),Spitze=round(pk,1),Crest=round(pk-rms,1),Seite=round(10*np.log10((sid**2).mean()/(mid**2).mean()),1),Dauer=round(len(x)/sr,1))
if __name__=='__main__':
    T=[]
    for f in sys.argv[1:]:
        x=lade(f);print(f.split('/')[-1],werte(x));T.append(baender(x))
    print('Hz     '+' '.join('%6s'%f.split('/')[-1][:6] for f in sys.argv[1:]))
    for i,b in enumerate(B):print('%-6g '%b+' '.join('%6.1f'%t[i] for t in T))
