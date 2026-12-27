# Setzt aus dem gerechneten Bild (EXR) die Bilder der Startseite zusammen: fertig lackiert mit Konturen und als CAD-Zeichnung
import sys,json,os,math,numpy as np,cv2
from bild import lies,farbe,neutral,srgb
Z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'springer.npz'));um=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)
def zuege(k):P,i=um(Z[k]),Z[k+'i'];return [P[a:b] for a,b in zip(i[:-1],i[1:])]
def glaetten(q,sch=.006,sig=2.2):                         # gleichmäßig abtasten und weich ziehen, Enden bleiben fest
    zu=np.linalg.norm(q[0]-q[-1])<1e-5;l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]);n=max(3,int(l[-1]/sch));u=np.linspace(0,l[-1],n);p=np.stack([np.interp(u,l,q[:,i]) for i in range(3)],1)
    r=int(sig*3);k=np.exp(-.5*(np.arange(-r,r+1)/sig)**2);k/=k.sum()
    if n<=r+1:return p
    e=np.concatenate([p[-r-1:-1],p,p[1:r+1]]) if zu else np.concatenate([2*p[0]-p[1:r+1][::-1],p,2*p[-1]-p[-r-1:-1][::-1]])
    return np.stack([np.convolve(e[:,i],k,'valid') for i in range(3)],1)
w_=np.linspace(0,2*np.pi,241);kreis=lambda rad,y:np.stack([rad*np.cos(w_),rad*np.sin(w_),np.full(241,y)],1)
KANTE=[glaetten(q) for q in zuege('K') if not(q[:,2].min()>.2601 and q[:,2].max()<.2715)]+[kreis(.2350,.2635)];DRAHT=[glaetten(q,.008,1.6) for q in zuege('D')]
hexl=lambda h:np.array([(lambda x:x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5)],np.float32)
class Bild:
    def __init__(s,p,mal=1.):                                # mal: Farben hochrechnen, Linien und Ränder dann in voller Schärfe zeichnen
        s.K=lies(p);s.J=json.load(open(p+'.json'));s.b,s.h=s.J['breite'],s.J['hoehe']
        if mal!=1:
            s.b,s.h=round(s.b*mal),round(s.h*mal);n=np.rint(s.K['Object Index.X']);gr=lambda a,i:cv2.resize(a.astype(np.float32),(s.b,s.h),interpolation=i);neu=np.zeros((s.h,s.b),np.float32)
            for k in np.unique(n):neu[gr(n==k,cv2.INTER_CUBIC)>.5]=k
            s.K={k:np.maximum(gr(a,cv2.INTER_CUBIC),0) if k.startswith('Combined') else gr(a,cv2.INTER_NEAREST) for k,a in s.K.items()};s.K['Object Index.X']=neu
        s.M=np.array(s.J['welt2kamera']);s.f=s.h/2/np.tan(s.J['winkel']/2);s.nr=np.rint(s.K['Object Index.X']).astype(int)
        O=np.dstack([s.K['Position.'+c] for c in 'XYZ']);s.t=-(O@s.M[2,:3]+s.M[2,3]);s.t[s.nr==0]=np.where(np.abs(O[s.nr==0]).sum(1)>0,s.t[s.nr==0],1e6);s.kl=s.J.get('klein',s.J['breite']/1200.)*mal
    def ab(s,P):
        Q=P@s.M[:3,:3].T+s.M[:3,3]
        if 'proj' not in s.J:return np.stack([s.b/2+Q[:,0]/-Q[:,2]*s.f,s.h/2-Q[:,1]/-Q[:,2]*s.f],1),-Q[:,2]
        K=np.concatenate([Q,np.ones((len(Q),1))],1)@np.array(s.J['proj']).T;return np.stack([(K[:,0]/K[:,3]*.5+.5)*s.b,(.5-K[:,1]/K[:,3]*.5)*s.h],1),-Q[:,2]
    def lage(s,n,P,spiegel=False):M=np.array(s.J['koerper'][n]);Q=P@M[:3,:3].T+M[:3,3];return Q*[1,1,-1] if spiegel else Q
    def linien(s,L,breite,sicht=True,nur=None,tol=.012,spiegel=False):   # Maske 0..1. sicht: nur was vorne liegt, nur: in diesem Bereich
        F=3;m=np.zeros((s.h*F,s.b*F),np.uint8);far=cv2.dilate(s.t.astype(np.float32),np.ones((3,3))) if sicht else None
        for n,q in L:
            p,t=s.ab(s.lage(n,q,spiegel));x=np.clip(np.rint(p[:,0]-.5),0,s.b-1).astype(int);y=np.clip(np.rint(p[:,1]-.5),0,s.h-1).astype(int);da=(p[:,0]>-40)&(p[:,0]<s.b+40)&(p[:,1]>-40)&(p[:,1]<s.h+40)
            if sicht:da&=t<far[y,x]+tol
            if nur is not None:da&=nur[y,x]
            pi=np.rint(p*F*16).astype(np.int32);w=max(1,int(round(breite*s.kl*F)));i=0;N=len(q)
            while i<N:
                if not da[i]:i+=1;continue
                j=i
                while j+1<N and da[j+1]:j+=1
                if j>i:cv2.polylines(m,[pi[i:j+1].reshape(-1,1,2)],False,255,w,cv2.LINE_AA,4)
                i=j+1
        return cv2.resize(m,(s.b,s.h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    def umriss(s,breite,k):                                # Rand der Figur k samt Stellen, an denen sie sich selbst verdeckt
        a=(s.nr==k).astype(np.float32);g=cv2.GaussianBlur(a,(0,0),1.1*s.kl+.5);gx,gy=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/8;st=np.hypot(gx,gy);d=np.abs(g-.5)/np.maximum(st,.02);r=np.clip(breite*s.kl/2+.5-d,0,1)*(st>.02)
        u=np.where(s.nr==k,s.t,0).astype(np.float32);q=max(1,int(round(1.4*s.kl)));ma=cv2.dilate(u,np.ones((2*q+1,)*2));sp=np.clip((ma-u-.045)/.03,0,1)*cv2.erode((s.nr==k).astype(np.uint8),np.ones((2*q+3,)*2));return np.maximum(r,cv2.GaussianBlur(sp.astype(np.float32),(0,0),.6*s.kl+.2))
mische=lambda c,f,a:c*(1-a[...,None])+f*a[...,None]
def hof(B,o):                                             # Lichthof hinter den Köpfen
    y,x=np.mgrid[0:B.h,0:B.b].astype(np.float32);k=o.get('hs',1.);x=(x/B.b-o.get('hx',.52))/k+.52;y=(y/B.b-o.get('hy',.67))/k+.52;return (np.exp(-(((x-.52)/.46)**2+((y-.52)/.40)**2))*(1-np.clip((y-.62)/.25,0,1)))[...,None]*np.array([.006,.085,.062],np.float32)*o.get('hof',1.)
def ring(B,c,n,f,st):                                     # Auswahlring am Boden um die vordere Figur, mit vier Achsmarken
    L=[(n,kreis(.425,.001))]+[(n,np.linspace([math.cos(a)*.40,math.sin(a)*.40,.001],[math.cos(a)*.475,math.sin(a)*.475,.001],12)) for a in(0,math.pi/2,math.pi,3*math.pi/2)]
    m=B.linien(L,3.,nur=B.nr==0,tol=9);return mische(c,hexl(f),np.clip(m+.35*cv2.GaussianBlur(m,(0,0),7*B.kl)*2.2,0,1)*st)
def wer(art):return {'vorn':1 if art=='w' else 2,'hinten':2 if art=='w' else 1}
def fertig(B,art,o):
    c=farbe(B.K)*o.get('bel',1.);frei=cv2.GaussianBlur((B.nr==0).astype(np.float32),(0,0),.8*B.kl+.3)[...,None];c=neutral(c+frei*hof(B,o))
    if o.get('ring',1):c=ring(B,c,'vorn','#e9f7c9',.85)
    st=o.get('kontur',.66);hell=cv2.GaussianBlur(c.max(2),(0,0),3*B.kl)
    for n,k in wer(art).items():
        f=1 if n=='vorn' else .86;bei=cv2.dilate((B.nr==k).astype(np.uint8),np.ones((5,5)))>0;m=np.maximum(B.linien([(n,q) for q in KANTE],o.get('kb',2.3)*f,nur=bei),B.umriss(o.get('ub',2.7)*f,k))*st
        c=mische(c,hexl('#0d1f1a'),m*.86) if k==1 else mische(c,hexl('#dff0e8'),m*(.34+.62*np.clip(hell*3.2,0,1)))
    return srgb(c)
def draht(B,LEER,art,o):                                  # CAD-Zeichnung: gleicher Blick, leerer Boden (so dunkel wie mit Figuren), Netz auf jeder Figur
    w=np.clip((LEER.t-8)/3.5,0,1);c=neutral(farbe(LEER.K)*(.5+.5*w*w*(3-2*w))[...,None]+hof(B,o));leucht=np.zeros_like(c);yy=np.mgrid[0:B.h,0:B.b][0]/B.b
    for n in('hinten','vorn'):
        k=wer(art)[n];f=1 if n=='vorn' else .84;R=cv2.GaussianBlur((B.nr==k).astype(np.float32),(0,0),.7*B.kl+.2);bei=cv2.dilate((B.nr==k).astype(np.uint8),np.ones((5,5)))>0;alle=[(n,q) for q in DRAHT];ka=[(n,q) for q in KANTE]
        F,a=(hexl('#cfeccd'),.17) if k==1 else (hexl('#001712'),.70);c=mische(c,F,R*a);li=hexl('#f3fbdf') if k==1 else hexl('#93dcc2')
        fuss=B.ab(B.lage(n,np.array([[0,0,0.]])))[0][0,1]/B.b;sp=B.linien(alle,1.5*f,sicht=False,nur=B.nr==0,spiegel=True)*.13*np.clip(1-(yy-fuss-.04)/.20,0,1)
        m=np.maximum.reduce([B.linien(alle,1.4*f,sicht=False,nur=B.nr==k)*.16,B.linien(alle,1.8*f,nur=bei)*.72,B.linien(ka,2.7*f,nur=bei),B.umriss(3.2*f,k),sp]);c=mische(c,li,m);leucht+=cv2.GaussianBlur(m,(0,0),6*B.kl)[...,None]*li*.30
    return srgb(c+leucht)
if __name__=='__main__':
    B=Bild(sys.argv[1]);o=json.loads(os.environ.get('F','{}'));i=draht(B,Bild(sys.argv[4]),sys.argv[2],o) if len(sys.argv)>4 else fertig(B,sys.argv[2],o);cv2.imwrite(sys.argv[3],(i*255+.5).astype(np.uint8)[...,::-1])
