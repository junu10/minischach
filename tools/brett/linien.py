# Setzt aus dem gerechneten Brett (EXR) die Bilder der Startseite zusammen: fertig lackiert mit Konturen und als CAD-Zeichnung
import sys,json,os,numpy as np,cv2
from bild import lies,farbe,neutral,srgb
SATZ=os.environ.get('SATZ',os.path.dirname(os.path.abspath(__file__))+'/../../3d/satz')
hexl=lambda h:np.array([(lambda x:x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5)],np.float32)
um=lambda P:np.stack([P[...,0],-P[...,2],P[...,1]],-1)
def netze():
    inf=json.load(open(SATZ+'/figuren.json'))['fig'];b=open(SATZ+'/figuren.bin','rb').read();p=0;R={}
    def lies_(t,n):
        nonlocal p;a=np.frombuffer(b,t,n,p);p+=a.nbytes;p+=-p%4;return a
    for f in inf:
        lies_('<i2',f['v']*3);lies_('<i2',f['v']*3);lies_('u1',f['v']);lies_('<u2',f['i']);K=lies_('<i2',f['k']*6)/16000.;D=lies_('<i2',f['d']*6)/16000.;R[f['t']]=(um(K[:f['l']*6].reshape(-1,2,3)),um(D.reshape(-1,2,3)))
    return R
NETZ=netze()
def teil(S,n=3):                                          # Strecken unterteilen, damit Verdecktes genau endet
    t=np.linspace(0,1,n+1);P=S[:,None,0]*(1-t[None,:,None])+S[:,None,1]*t[None,:,None];return np.stack([P[:,:-1],P[:,1:]],2).reshape(-1,2,3)
def rahmen(b,z,n=24):e=np.array([(-b,-b,z),(b,-b,z),(b,b,z),(-b,b,z),(-b,-b,z)]);return teil(np.stack([e[:-1],e[1:]],1),n)
def felder(n=36):return teil(np.array([[(k,-3,0),(k,3,0)] for k in range(-3,4)]+[[(-3,k,0),(3,k,0)] for k in range(-3,4)],float),n)
class Bild:
    def __init__(s,p,mal=1.):
        s.K=lies(p);s.J=json.load(open(p+'.json'));s.b,s.h=s.J['breite'],s.J['hoehe']
        if mal!=1:
            s.b,s.h=round(s.b*mal),round(s.h*mal);n=np.rint(s.K['Object Index.X']);gr=lambda a,i:cv2.resize(a.astype(np.float32),(s.b,s.h),interpolation=i);neu=np.zeros((s.h,s.b),np.float32)
            for k in np.unique(n):neu[gr(n==k,cv2.INTER_CUBIC)>.5]=k
            s.K={k:np.maximum(gr(a,cv2.INTER_CUBIC),0) if k.startswith('Combined') else gr(a,cv2.INTER_NEAREST) for k,a in s.K.items()};s.K['Object Index.X']=neu
        s.M=np.array(s.J['welt2kamera']);s.P=np.array(s.J['proj']);s.nr=np.rint(s.K['Object Index.X']).astype(int);s.O=np.dstack([s.K['Position.'+c] for c in 'XYZ']);s.t=-(s.O@s.M[2,:3]+s.M[2,3]);s.kl=s.J['klein']*mal
        s.fern=cv2.dilate(s.t.astype(np.float32),np.ones((3,3)))
    def ab(s,P):Q=P@s.M[:3,:3].T+s.M[:3,3];K=np.concatenate([Q,np.ones(Q.shape[:-1]+(1,))],-1)@s.P.T;return np.stack([(K[...,0]/K[...,3]*.5+.5)*s.b,(.5-K[...,1]/K[...,3]*.5)*s.h],-1),-Q[...,2]
    def male(s,gruppen,breite,sicht=True,tol=.02):         # gruppen: [(Strecken in Weltmaßen, Maske oder None)] -> 0..1
        F=3;m=np.zeros((s.h*F,s.b*F),np.uint8)
        for S,nur in gruppen:
            p,t=s.ab(S);c=p.mean(1);x=np.clip(c[:,0].astype(int),0,s.b-1);y=np.clip(c[:,1].astype(int),0,s.h-1);da=np.ones(len(S),bool)
            if sicht:da&=t.mean(1)<s.fern[y,x]+tol
            if nur is not None:da&=nur[y,x]
            if da.any():cv2.polylines(m,list(np.rint(p[da]*F*16).astype(np.int32).reshape(-1,2,1,2)),False,255,max(1,int(round(breite*s.kl*F))),cv2.LINE_AA,4)
        return cv2.resize(m,(s.b,s.h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    def figur(s,k,art):q,M=s.J['figuren'][str(k)];M=np.array(M);S=NETZ[q.upper()][art];S=teil(S,2);return S@M[:3,:3].T+M[:3,3]
    def umriss(s,breite):                                  # Rand jeder Figur, auch wo sie eine andere verdeckt
        r=np.zeros((s.h,s.b),np.float32)
        for k in s.J['figuren']:
            a=s.nr==int(k);y,x=np.nonzero(a)
            if not len(y):continue
            R=8;y0,y1,x0,x1=max(0,y.min()-R),y.max()+R,max(0,x.min()-R),x.max()+R;g=cv2.GaussianBlur(a[y0:y1,x0:x1].astype(np.float32),(0,0),1.*s.kl+.4);st=np.hypot(cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/8);d=np.abs(g-.5)/np.maximum(st,.02)
            # nur zeichnen, wo die Figur vorne liegt
            vorn=cv2.erode(s.t[y0:y1,x0:x1].astype(np.float32),np.ones((5,5)))>s.t[a].min()-.05;r[y0:y1,x0:x1]=np.maximum(r[y0:y1,x0:x1],np.clip(breite*s.kl/2+.5-d,0,1)*(st>.02)*vorn)
        return r
mische=lambda c,f,a:c*(1-a[...,None])+f*a[...,None]
def hof(B,o):                                              # Lichthof hinter dem Brett
    y,x=np.mgrid[0:B.h,0:B.b].astype(np.float32);k=o.get('hs',1.);x=(x/B.b-o.get('hx',.5))/k;y=(y/B.b-o.get('hy',.60))/k
    return np.exp(-((x/.52)**2+(y/.40)**2))[...,None]*np.array([.006,.095,.070],np.float32)*o.get('hof',1.)
def weissmaske(B):w=np.isin(B.nr,[int(k) for k,v in B.J['figuren'].items() if v[0].isupper()]);s=np.isin(B.nr,[int(k) for k,v in B.J['figuren'].items() if v[0].islower()]);return w,s
def naechste(w,s):                                         # am Rand entscheidet die nähere Farbe
    a,b=[cv2.GaussianBlur(q.astype(np.float32),(0,0),1.6) for q in(w,s)];return a>=b
def fertig(B,o):
    frei=cv2.GaussianBlur((B.nr==0).astype(np.float32),(0,0),.8*B.kl+.3)[...,None];c=neutral(farbe(B.K)*o.get('bel',1.)+frei*hof(B,o));w,s=weissmaske(B)
    br=B.male([(rahmen(3.0,0),B.nr==100)],1.2)*.5;c=mische(c,hexl('#3a2413'),br);kb=B.male([(rahmen(3.185,0),None)],1.3)*(B.nr==100)*.35;c=mische(c,hexl('#f6dcb8'),kb)
    fig=[int(k) for k in B.J['figuren']];ka=np.maximum(B.male([(B.figur(k,0),cv2.dilate((B.nr==k).astype(np.uint8),np.ones((3,3)))>0) for k in fig],o.get('kb',1.05)),B.umriss(o.get('ub',1.9)))*o.get('kontur',.66)
    we=naechste(w,s);hell=cv2.GaussianBlur(c.max(2),(0,0),3*B.kl);c=mische(c,hexl('#1c2a25'),ka*we*.82);c=mische(c,hexl('#dff0e8'),ka*~we*(.30+.45*np.clip(hell*3,0,1)));return srgb(c)
def draht(B,LEER,o):                                       # CAD-Zeichnung: leerer Boden, Brett als Plan, Netz auf jeder Figur
    c=neutral(farbe(LEER.K)*o.get('bodend',.62)+hof(B,o));w,s=weissmaske(B);X,Y,Zz=[B.O[...,i] for i in range(3)];bret=(B.nr==100)
    oben=bret&(Zz>-.02);g=np.maximum(np.abs(X),np.abs(Y));f=oben&(g<3);hellf=f&((np.floor(X+3)+np.floor(Y+3))%2==1);wei=lambda m:cv2.GaussianBlur(m.astype(np.float32),(0,0),.6*B.kl+.2)
    c=mische(c,hexl('#00241e'),wei(bret|w|s)*.62);c=mische(c,hexl('#bfe8c6'),wei(hellf)*.20);c=mische(c,hexl('#bfe8c6'),wei(oben&~f)*.07)
    li=np.zeros_like(c);frei=(B.nr==0)|bret;lm=np.maximum(B.male([(felder(),None)],1.5)*.7,B.male([(rahmen(3.075,0),None),(rahmen(3.21,0),None),(rahmen(3.23,-.05),None),(rahmen(3.23,-.36),None)]+[(teil(np.array([[(x*3.23,y*3.23,-.04),(x*3.23,y*3.23,-.36)]]),12),None) for x in(-1,1) for y in(-1,1)],1.8,tol=.06)*.9)*frei;c=mische(c,hexl('#a9e6c8'),lm);leucht=cv2.GaussianBlur(lm,(0,0),5*B.kl)[...,None]*hexl('#a9e6c8')*.22
    we=naechste(w,s);c=mische(c,hexl('#cfeccd'),wei(w)*.22);c=mische(c,hexl('#001712'),wei(s)*.55);fig=[int(k) for k in B.J['figuren']]
    m=np.maximum.reduce([B.male([(B.figur(k,1),B.nr==k) for k in fig],1.15,tol=.03)*.62,B.male([(B.figur(k,0),cv2.dilate((B.nr==k).astype(np.uint8),np.ones((3,3)))>0) for k in fig],1.6)*.9,B.umriss(2.6)])
    for q,h in((we,'#f3fbdf'),(~we,'#8fdcc0')):c=mische(c,hexl(h),m*q);leucht=leucht+cv2.GaussianBlur(m*q,(0,0),5*B.kl)[...,None]*hexl(h)*.26
    return srgb(c+leucht)
def web(quelle,ziel,nach='',mal=1.,o={},q=80):              # vier fertige Bilder
    from PIL import Image
    rng=np.random.default_rng(3);L=Bild(quelle.format('leer'),mal)
    for a in 'wb':
        B=Bild(quelle.format(a),mal)
        for n,i in((a,fertig(B,o)),(a+'_draht',draht(B,L,o))):
            i=i+(rng.random(i.shape[:2])[...,None]-rng.random(i.shape[:2])[...,None])*1.1/255;p=f'{ziel}/{n}{nach}.webp';Image.fromarray((np.clip(i,0,1)*255+.5).astype(np.uint8)).save(p,quality=q,method=6);print(p,i.shape[:2],os.path.getsize(p))
if __name__=='__main__':web(sys.argv[1],sys.argv[2],sys.argv[3] if len(sys.argv)>3 else '',float(sys.argv[4]) if len(sys.argv)>4 else 1.,json.loads(os.environ.get('F','{}')))
