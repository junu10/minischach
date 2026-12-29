# Baut 3d/satz/: Schachfiguren als CAD-Modelle (Drehprofile, Zinnen, Krone, Kreuz) mit Konstruktionskanten.
# Nur der Pferdekopf stammt aus einer frei nutzbaren Vorlage: "Chess Set" von Riley Queen, polyhaven.com (CC0), umgeformt und nachgeschnitten.
# Aufruf: gcc -O3 -march=native -fassociative-math -fno-signed-zeros -fno-trapping-math -fno-math-errno -fopenmp -o /tmp/ao tools/ao.c -lm && python3 -I tools/cad.py <Ordner mit chess_set_2k.gltf>   (braucht numpy, scipy, manifold3d)
import json,sys,os,subprocess,functools,numpy as np,manifold3d as m3
from scipy.interpolate import PchipInterpolator as PC
SRC=sys.argv[1] if len(sys.argv)>1 else '';OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','3d','satz');Q=.0579;SEG=56   # ein Feld = 57,9 mm
@functools.lru_cache(None)
def vorlage(): return json.load(open(SRC+'/chess_set_2k.gltf')),open(SRC+'/chess_set.bin','rb').read()
def acc(i):
    g,B=vorlage();a=g['accessors'][i];b=g['bufferViews'][a['bufferView']];o=b.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(B,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']],o).reshape(a['count'],-1)
def mesh(n):
    g=vorlage()[0];m=g['meshes'][[x for x in g['nodes'] if x.get('name')==n][0]['mesh']]['primitives'];assert len(m)==1;at=m[0]['attributes']
    return acc(at['POSITION']).astype(float)/Q,acc(at['NORMAL']).astype(float),acc(at['TEXCOORD_0']).astype(float),acc(m[0]['indices']).reshape(-1,3).astype(int)
# Pferd: alte Hoehe -> neue Hoehe, Breitenfaktor
K={'N':[(0,0,1.0),(.2,.19,1.0),(.27,.25,1.02),(.5,.43,1.05),(.7,.62,1.16),(.9,.82,1.26),(1.3,1.22,1.26)]}
ZX={'N':(1.0,1.28)}
def deform(P,t):
    c=np.array(K[t]);y=PC(c[:,0],c[:,1],extrapolate=True);s=PC(c[:,0],c[:,2],extrapolate=True);o=P.copy();k=s(P[:,1]);o[:,1]=y(P[:,1]);o[:,0]*=k;o[:,2]*=k
    if t=='N':
        w=np.clip((P[:,1]-.2)/.25,0,1);w=w*w*(3-2*w);o[:,2]*=1+(ZX['N'][1]-1)*w;w=np.clip((P[:,1]-.45)/.4,0,1);w=w*w*(3-2*w);o[:,0]+=.055*w
    return o
def jnormal(P,N,t):
    e=1e-4;J=np.stack([(deform(P+e*np.eye(3)[i],t)-deform(P-e*np.eye(3)[i],t))/(2*e) for i in range(3)],2);n=np.einsum('nij,nj->ni',np.linalg.inv(J).transpose(0,2,1),N);return n/np.linalg.norm(n,axis=1,keepdims=True)
def solid(P,N,I):                                       # geschlossener Koerper, Normalen reisen als Eigenschaft durch alle Schnitte mit
    k=np.round(P*2e4).astype(int);_,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);rep=first[inv];P=P[rep];T=rep[I];I=I[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    d=np.nonzero(rep!=np.arange(len(P)))[0];V=np.concatenate([P,N],1).astype(np.float32);m=m3.Mesh(vert_properties=V,tri_verts=I.astype(np.uint32),merge_from_vert=d.astype(np.uint32),merge_to_vert=rep[d].astype(np.uint32))
    s=m3.Manifold(m);assert s.status()==m3.Error.NoError,s.status();return s.as_original()
class Profil:                                           # Drehprofil wie in einer CAD-Skizze: von der Achse unten bis zur Achse oben
    def __init__(s,r=0,y=0): s.p=(r,y);s.s=[]
    def L(s,r,y):                                       # Linie
        a=s.p;d=np.array([r-a[0],y-a[1]]);l=np.hypot(*d);d/=l;n=(d[1],-d[0]);k=max(1,int(np.ceil(l/.055)));q=[(a[0]+(r-a[0])*i/k,a[1]+(y-a[1])*i/k) for i in range(k+1)];q[-1]=(r,y);s.s+=[(q[i],q[i+1],n,n) for i in range(k)];s.p=(r,y);return s
    def A(s,r,y,b,n=7):                                 # Bogen, b>0 nach aussen gewoelbt, b<0 Hohlkehle
        a=np.array(s.p);e=np.array([r,y],float);c=e-a;l=np.hypot(*c);no=np.array([c[1],-c[0]])/l;t=4*np.arctan(abs(b));R=l/2/np.sin(t/2);h=abs(b)*l/2;m=(a+e)/2;z=m+no*(h-R)*np.sign(b);return s.C(z[0],z[1],r,y,np.sign(b),n)
    def C(s,cx,cy,r,y,v=1,n=9):                         # Bogen um einen Mittelpunkt
        a=np.array(s.p);z=np.array([cx,cy]);w0=np.arctan2(*(a-z)[::-1]);w1=np.arctan2(y-cy,r-cx);dw=(w1-w0+np.pi)%(2*np.pi)-np.pi;R=np.hypot(*(a-z));q=[z+R*np.array([np.cos(w0+dw*i/n),np.sin(w0+dw*i/n)]) for i in range(n+1)];q[0]=a;q[-1]=np.array([r,y],float)
        no=[v*np.array([np.cos(w0+dw*i/n),np.sin(w0+dw*i/n)]) for i in range(n+1)]
        for i in range(n): s.s.append((tuple(q[i]),tuple(q[i+1]),tuple(no[i]),tuple(no[i+1])))
        s.p=(r,y);return s
    def koerper(s,seg=SEG,um=(0,0,0)):
        P=[];N=[];I=[];w=2*np.pi*np.arange(seg)/seg;c,z=np.cos(w),np.sin(w)
        for a,b,na,nb in s.s:
            o=len(P)*seg
            for p,n in((a,na),(b,nb)): P.append(np.stack([p[0]*c,np.full(seg,p[1]),p[0]*z],1));N.append(np.stack([n[0]*c,np.full(seg,n[1]),n[0]*z],1))
            j=np.arange(seg);k=(j+1)%seg;I.append(np.concatenate([np.stack([o+j,o+seg+j,o+seg+k],1),np.stack([o+j,o+seg+k,o+k],1)]))
        P,N,I=np.concatenate(P)+np.array(um),np.concatenate(N),np.concatenate(I);return solid(P,N,I)
def kugel(x,y,z,r,n=32): return Profil(0,-r).C(0,0,0,r,1,n//2).koerper(n,(x,y,z))
def platte(M):                                          # aus einem reinen Schnittkoerper: ebene Flaechennormalen
    m=M.to_mesh();P=np.array(m.vert_properties)[:,:3].astype(float);I=np.array(m.tri_verts).astype(int);f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);f/=np.linalg.norm(f,axis=1,keepdims=True)+1e-20;return solid(P[I].reshape(-1,3),np.repeat(f,3,0),np.arange(len(I)*3).reshape(-1,3))
def quader(a,b): return platte(m3.Manifold.cube(tuple(np.subtract(b,a))).translate(tuple(a)))
def fein(P,N,I):                                   # jedes Dreieck vierteln und nach aussen woelben: runde Umrisse
    k=np.round(P*2e4).astype(int);_,inv=np.unique(k,axis=0,return_inverse=True);inv=inv.reshape(-1);hart=np.zeros(len(P),bool);o=np.argsort(inv,kind='stable');g=np.split(o,np.nonzero(np.diff(inv[o]))[0]+1)
    for q in g:
        if len(q)>1 and (N[q]@N[q].T).min()<.996: hart[q]=True
    E=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);e,ei=np.unique(E,axis=0,return_inverse=True);ei=ei.reshape(3,-1);a,b=e[:,0],e[:,1];c=(P[a]+P[b])/2;q=c.copy();w=~(hart[a]|hart[b])
    for v in(a,b): d=np.einsum('ij,ij->i',c-P[v],N[v])[:,None]*N[v];q[w]-=.375*d[w]
    n=N[a]+N[b];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;m=len(P)+ei;x,y,z=m
    J=np.concatenate([np.stack(t,1) for t in((I[:,0],x,z),(x,I[:,1],y),(z,y,I[:,2]),(x,y,z))]);return np.concatenate([P,q]),np.concatenate([N,n]),J
def hoehe(P,I,x,y,sg):                                 # Oberflaeche des Pferdes an der Stelle x,y (sg=+1 oder -1: welche Seite)
    a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];v0,v1=(b-a)[:,:2],(c-a)[:,:2];p=np.array([x,y])-a[:,:2];d=v0[:,0]*v1[:,1]-v0[:,1]*v1[:,0];d=np.where(np.abs(d)<1e-12,np.nan,d);w1=(p[:,0]*v1[:,1]-p[:,1]*v1[:,0])/d;w2=(v0[:,0]*p[:,1]-v0[:,1]*p[:,0])/d;m=(w1>=-1e-6)&(w2>=-1e-6)&(w1+w2<=1+1e-6)
    z=(a[:,2]+w1*(b-a)[:,2]+w2*(c-a)[:,2])[m];return float((z*sg).max()*sg) if len(z) else 0.
def ei(x,y,z,rx,ry,rz,n=28,dreh=0): return m3.Manifold.sphere(1,n).scale((rx,ry,rz)).rotate((0,0,dreh)).translate((x,y,z))
def weich(M,ang=40):                                     # freie Koerper: Normalen aus der Form, scharfe Kanten bleiben
    m=M.to_mesh();P=np.array(m.vert_properties)[:,:3].astype(float);I=np.array(m.tri_verts).astype(int);k=np.round(P*1e5).astype(int);_,inv=np.unique(k,axis=0,return_inverse=True);inv=inv.reshape(-1);f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);l=np.linalg.norm(f,axis=1);u=f/np.maximum(l,1e-20)[:,None];by={}
    for t,tri in enumerate(I):
        for v in tri: by.setdefault(inv[v],[]).append(t)
    c=np.cos(np.radians(ang));N=np.zeros((len(I),3,3))
    for t,tri in enumerate(I):
        for j,v in enumerate(tri): q=[x for x in by[inv[v]] if u[x]@u[t]>c];w=f[q].sum(0);N[t,j]=w/max(np.linalg.norm(w),1e-20)
    return solid(P[I].reshape(-1,3),N.reshape(-1,3),np.arange(len(I)*3).reshape(-1,3))
def strich(pts,rad,z=None,sg=0,n=9):                    # weich gebogene, spitz zulaufende Kerbe; z(x,y,sg) legt sie auf die Oberflaeche
    p=np.array(pts,float);t=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]);u=np.linspace(0,t[-1],n);q=np.stack([PC(t,p[:,i])(u) for i in range(p.shape[1])],1);r=PC(t,np.array(rad,float))(u);o=None
    if z is not None: q=np.stack([q[:,0],q[:,1],[z(x,y,sg)+sg*w*.30 for (x,y),w in zip(q[:,:2],r)]],1)
    for i in range(n-1):
        k=m3.Manifold.batch_hull([m3.Manifold.sphere(float(r[j]),12).translate(tuple(map(float,q[j]))) for j in(i,i+1)]);o=k if o is None else o+k
    return o
def pferd(s,P,I):
    z=lambda x,y,sg:hoehe(P,I,x,y,sg);cut=None;add=None
    def weg(k):
        nonlocal cut;cut=k if cut is None else cut+k
    def dazu(k):
        nonlocal add;add=k if add is None else add+k
    M=np.array([(.055,1.170),(.012,1.168),(-.095,1.142),(-.195,1.068),(-.278,.978),(-.350,.890),(-.388,.798),(-.396,.708),(-.386,.618),(-.366,.530),(-.335,.455)]);tm=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(M,axis=0),axis=1))]);CX,CY=PC(tm,M[:,0]),PC(tm,M[:,1])
    for sg in(1,-1):
        # Auge: mandelfoermige Hoehle, Augapfel, Lid darueber
        ex,ey=.272,.952;ez=z(ex,ey,sg);weg(ei(ex,ey-.002,ez+sg*.012,.058,.036,.034,36,-22));dazu(ei(ex+.004,ey-.004,ez-sg*.021,.033,.031,.034,30))
        dazu(strich([(ex-.064,ey+.002),(ex-.036,ey+.036),(ex+.010,ey+.042),(ex+.050,ey+.016),(ex+.068,ey-.014)],[.004,.010,.012,.010,.004],lambda x,y,g:z(x,y,g)-g*.007,sg,12))
        # Nuestern
        nx,ny=.505,.722;nz=z(nx,ny,sg);weg(ei(nx,ny,nz+sg*.008,.022,.034,.034,26,-28))
        # Maehne: geschwungene Straehnen, abwechselnd kraeftig und fein
        for i,u in enumerate(np.linspace(tm[1],tm[-2],19)):
            e=1e-3;c=np.array([CX(u),CY(u)]);t=np.array([CX(u+e)-CX(u-e),CY(u+e)-CY(u-e)]);t/=np.linalg.norm(t);nr=np.array([-t[1],t[0]]);nr*=np.sign(nr@(np.array([.05,.75])-c));g=i%2==0;L=.150 if g else .105
            weg(strich([c+nr*-.012,c+nr*L*.30+t*.003,c+nr*L*.65+t*.018,c+nr*L+t*.050],[.0155,.0165,.0125,.003] if g else [.008,.0095,.0075,.002],z,sg,8))
        # Kieferlinie nachziehen
        weg(strich([(-.062,.925),(-.056,.845),(-.022,.772),(.040,.722),(.115,.698)],[.002,.010,.013,.011,.002],z,sg,12))
    # Maul: schmaler Schnitt quer durch die Schnauze
    pr=np.array([(.60,.650),(.60,.668),(.50,.690),(.425,.716),(.412,.708),(.425,.700),(.50,.674)]);pr=pr if (pr[:,0]*np.roll(pr[:,1],-1)-pr[:,1]*np.roll(pr[:,0],-1)).sum()>0 else pr[::-1];weg(m3.CrossSection([pr]).extrude(1.).translate((0,0,-.5)))
    return s-weich(cut)+weich(add)
def kreuz(cy,h=.185,c=.047,e=.088,d=.052,f=.013):         # Tatzenkreuz als Platte mit Fasen
    p=[(c,c),(e,h),(-e,h),(-c,c),(-h,e),(-h,-e),(-c,-c),(-e,-h),(e,-h),(c,-c),(h,-e),(h,e)];s=m3.CrossSection([np.array(p)[::1]]);
    if s.area()<0 or s.is_empty(): s=m3.CrossSection([np.array(p)[::-1]])
    k=(h-f)/h;m=s.extrude(2*(d-f)).translate((0,0,-(d-f)));o=s.extrude(f,0,0.,(k,k)).translate((0,0,d-f));return platte((m+o+o.mirror((0,0,1))).translate((0,cy,0)))
def bauer(): return Profil().L(.305,0).L(.305,.080).L(.268,.080).A(.204,.186,.30).L(.184,.186).A(.118,.335,-.32).L(.208,.335).L(.208,.383).L(.126,.383).L(.126,.600-(.218**2-.126**2)**.5).C(0,.600,0,.818,1,17).koerper()
def turm():
    s=Profil().L(.340,0).L(.340,.090).L(.300,.090).A(.240,.202,.30).L(.219,.202).A(.202,.455,-.16).L(.247,.455).L(.247,.492).L(.325,.572).L(.325,.900).L(.232,.900).L(.232,.748).L(0,.748).koerper()
    for i in range(6): a=60*i+30;s=s-platte(m3.Manifold.cube((.3,.5,.112)).translate((.17,.764,-.056)).rotate((0,a,0)))
    return s
def laeufer():                                          # Mitra mit schraegem Einschnitt, von vorne und von hinten zu sehen
    s=Profil().L(.350,0).L(.350,.093).L(.308,.093).A(.250,.208,.30).L(.228,.208).A(.146,.452,-.24).L(.238,.452).L(.238,.492).L(.166,.492).L(.166,.518).L(.208,.518).L(.208,.551).L(.150,.551).L(.150,.590).A(.262,.728,.28,8).A(.178,.940,.13,8).A(.046,1.086,.02,6).L(0,1.086).koerper()
    k=m3.Manifold.cube((.7,.072,.9)).translate((0,-.036,-.45)).rotate((0,0,55)).translate((-.010,.715,0));return s-platte(k)+kugel(0,1.124,0,.064,32)
def dame(n=8):
    s=Profil().L(.360,0).L(.360,.095).L(.318,.095).A(.256,.215,.30).L(.234,.215).A(.152,.470,-.24).L(.238,.470).L(.238,.510).L(.172,.510).L(.172,.538).L(.214,.538).L(.214,.571).L(.152,.571).L(.152,.640).A(.276,.922,-.22).L(.304,.922).L(.304,.966).L(.284,.966).A(.336,1.170,-.10).L(.310,1.170).A(.258,.985,.10).L(0,.985).koerper()
    for i in range(n): c=m3.Manifold.cylinder(.30,1.,1.,40,True).scale((.101,.168,1.)).rotate((0,90,0)).translate((.34,1.178,0)).rotate((0,360*(i+.5)/n,0));s=s-weich(c)
    s=s+Profil(0,.95).L(.205,.95).L(.205,.985).A(.070,1.095,.36,11).L(.070,1.112).L(0,1.112).koerper()+kugel(0,1.158,0,.064,32)
    for i in range(n): h=2*np.pi*i/n;s=s+kugel(.323*np.cos(h),1.180,.323*np.sin(h),.043,24)
    return s
def koenig(): return Profil().L(.368,0).L(.368,.100).L(.325,.100).A(.262,.226,.30).L(.240,.226).A(.154,.515,-.24).L(.247,.515).L(.247,.557).L(.180,.557).L(.180,.586).L(.224,.586).L(.224,.622).L(.158,.622).L(.158,.695).A(.284,.982,-.20).L(.302,.982).L(.302,1.026).L(.272,1.026).A(.085,1.108,.34,10).L(.085,1.140).L(0,1.140).koerper()+kreuz(1.310)
def springer():
    P,N,U,I=mesh('piece_knight_white_01');P[:,1]-=P[:,1].min();foot=P[P[:,1]<.05];c=(foot.max(0)+foot.min(0))/2;P[:,[0,2]]-=c[[0,2]]
    P,N=[np.stack([a[:,2],a[:,1],-a[:,0]],1) for a in(P,N)];N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;N=jnormal(P,N,'N');P=deform(P,'N');P,N,I=fein(P,N,I)
    s=pferd(solid(P,N,I),P,I).trim_by_plane((0,1,0),.262);return s+Profil().L(.345,0).L(.345,.092).L(.303,.092).A(.246,.196,.30).L(.268,.196).L(.268,.240).L(.232,.240).L(.232,.27).L(0,.27).koerper()
def fertig(s,winkel=20):                                 # Flaechen, Normalen und Konstruktionskanten auslesen
    m=s.to_mesh();V=np.array(m.vert_properties,float);I=np.array(m.tri_verts).astype(int);P=V[:,:3];f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);l=np.linalg.norm(f,axis=1);ok=l>1e-9;I=I[ok];f=f[ok]/l[ok][:,None]
    C=V[:,3:6][I];d=np.einsum('tcj,tj->tc',C,f);C=np.where(d[...,None]<0,-C,C);n=np.linalg.norm(C,axis=2,keepdims=True);C=np.where((n<.2)|(np.abs(d)[...,None]/np.maximum(n,1e-9)<.25),f[:,None],C/np.maximum(n,1e-9))
    pk=np.round(P*2e4).astype(int);_,pid=np.unique(pk,axis=0,return_inverse=True);pid=pid.reshape(-1);T=pid[I];g=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]);I,C,T=I[g],C[g],T[g]
    pos=np.zeros((pid.max()+1,3));pos[pid]=P;E={}
    for t in range(len(T)):
        for j in range(3): a,b=T[t,j],T[t,(j+1)%3];na,nb=C[t,j],C[t,(j+1)%3];E.setdefault((min(a,b),max(a,b)),[]).append((na,nb) if a<b else (nb,na))
    c=np.cos(np.radians(winkel));K=[k for k,v in E.items() if len(v)>=2 and (v[0][0]@v[1][0]<c or v[0][1]@v[1][1]<c)]
    key=np.concatenate([T.reshape(-1,1),np.round(C.reshape(-1,3)*120).astype(int)],1);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    return pos[T.reshape(-1)[first]],C.reshape(-1,3)[first],inv.reshape(-1,3),np.array([[pos[a],pos[b]] for a,b in K])
def glatt(p,e):                                          # Linienzug vereinfachen (Douglas-Peucker)
    if len(p)<3: return p
    a,b=p[0],p[-1];d=b-a;l=np.linalg.norm(d);q=np.linalg.norm(np.cross(p-a,d),axis=1)/l if l>1e-6 else np.linalg.norm(p-a,axis=1);i=int(np.argmax(q));return np.concatenate([glatt(p[:i+1],e)[:-1],glatt(p[i:],e)]) if q[i]>e else p[[0,-1]]
def ketten(L,e=.0012,kurz=.012):                          # Kanten zu Linienzuegen verketten und vereinfachen, Kruemel weglassen
    L=L[np.linalg.norm(L[:,1]-L[:,0],axis=1)>1e-5];k=np.round(L.reshape(-1,3)*2e4).astype(int);_,f,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);P=L.reshape(-1,3)[f];E=np.unique(np.sort(inv.reshape(-1,2),1),axis=0);nb={}
    for i,(a,b) in enumerate(E): nb.setdefault(a,[]).append((b,i));nb.setdefault(b,[]).append((a,i))
    used=np.zeros(len(E),bool);out=[]
    def lauf(a):
        for b,i in nb[a]:
            if used[i]: continue
            used[i]=True;z=[a,b]
            while len(nb[z[-1]])==2:
                n=[(q,j) for q,j in nb[z[-1]] if not used[j]]
                if not n: break
                used[n[0][1]]=True;z.append(n[0][0])
            out.append(P[z])
    for a in [a for a in nb if len(nb[a])!=2]+list(nb): lauf(a)
    S=[]
    for z in out:
        if np.linalg.norm(np.diff(z,axis=0),axis=1).sum()<kurz: continue
        if np.linalg.norm(z[0]-z[-1])<1e-6 and len(z)>4: h=len(z)//2;z=np.concatenate([glatt(z[:h+1],e)[:-1],glatt(z[h:],e)])
        else: z=glatt(z,e)
        S+=[(z[i],z[i+1]) for i in range(len(z)-1)]
    return np.array(S)
def draht(s,h,nh):                                        # Drahtmodell: waagrechte Schnitte und acht Mantellinien
    Z=[]
    def ring(m,f):
        for q in m.to_polygons():
            q=np.array(q)
            if len(q)>2 and abs(np.sum(q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1)))/2>2e-4: p=np.array([f(x) for x in np.concatenate([q,q[:1]])]);k=len(p)//2;p=np.concatenate([glatt(p[:k+1],.0025)[:-1],glatt(p[k:],.0025)]);Z.extend((p[i],p[i+1]) for i in range(len(p)-1))
    m=s.rotate((90,0,0))                                  # y nach oben -> z nach oben
    for y in (np.arange(nh)+.5)*h/nh: ring(m.slice(float(y)),lambda q,y=y:(q[0],y,-q[1]))
    for a in range(4):
        w=np.radians(45*a+2e-3);c,z=np.cos(w),np.sin(w);ring(s.rotate((0,45*a+2e-3*57.3,0)).slice(1e-5),lambda q:(q[0]*c,q[1],q[0]*z))
    return np.array(Z)
def boden(P,I,m=32,dmax=1.6):                             # wie stark die Figur den Boden ringsum abdunkelt
    v=P[I];w=np.random.default_rng(1).dirichlet([1,1,1],60);q=np.concatenate([np.einsum('k,tkc->tc',x,v) for x in w]+[P]);n=72;h=P[:,1].max();b=np.clip((q[:,1]/h*n).astype(int),0,n-1);r=np.zeros(n);np.maximum.at(r,b,np.hypot(q[:,0],q[:,2]));ys=(np.arange(n)+.5)*h/n;u,v=np.random.default_rng(2).random((2,6000));s=np.sqrt(u);ph=2*np.pi*v;dx,dz,dy=s*np.cos(ph),s*np.sin(ph),np.sqrt(1-u);out=[]
    for d in np.linspace(0,dmax,m): t=ys[None]/np.maximum(dy[:,None],1e-4);hit=(np.hypot(d+dx[:,None]*t,dz[:,None]*t)<r[None]).any(1);out.append(1-hit.mean() if d>r[0] else 0.)
    return out
SCHNITT={'P':[.084,.300,.400],'R':[.094,.206,.473,.730],'N':[.096,.218,.560,.840],'B':[.097,.216,.470,.570,1.068],'Q':[.099,.219,.485,.590,.944],'K':[.104,.230,.530,.660,1.004,1.132]}   # hier trennt sich die Figur beim Schlagen (nie genau auf einer ebenen Flaeche)
def teile_lang(P,N,I,m=.07):                             # lange Dreiecke unterteilen, damit die Abdunklung stimmt
    while True:
        E=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);e,ei=np.unique(E,axis=0,return_inverse=True);ei=ei.reshape(3,-1).T;lang=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1)>m
        if not lang.any(): return P,N,I
        nr=np.full(len(e),-1);nr[lang]=len(P)+np.arange(lang.sum());a,b=e[lang].T;n=N[a]+N[b];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;P=np.concatenate([P,(P[a]+P[b])/2]);N=np.concatenate([N,n]);J=[]
        for t,h in zip(I,nr[ei]):
            k=(h>=0).sum()
            if k==0: J.append(t);continue
            if k==3: x,y,z=h;J+=[(t[0],x,z),(x,t[1],y),(z,y,t[2]),(x,y,z)];continue
            if k==1: r=int(np.argmax(h>=0));A,B,C=np.roll(t,-r);x=h[r];J+=[(A,x,C),(x,B,C)];continue
            r=int(np.argmin(h>=0));A,B,C=np.roll(t,-r);x,y=np.roll(h,-r)[1:];J+=[(A,B,x),(A,x,y),(y,x,C)]
        I=np.array(J)
def bau():
    head=[];blob=b'';ao=[]
    for t,f in (('P',bauer),('R',turm),('N',springer),('B',laeufer),('Q',dame),('K',koenig)):
        k=f();pf=t=='N';kk=lambda L:ketten(L,.002 if pf else .0008,.05 if pf else .012);L=kk(fertig(k,34 if pf else 20)[3]);G=[-1]+SCHNITT[t]+[9];VP=[];VN=[];VA=[];S=[];C=[];T=[];LS=[L];o=0;ln=len(L);ganz=fertig(k)
        for i in range(len(G)-1):                         # in Einzelteile schneiden, Schnittflaechen getrennt ablegen
            q=k if G[i]<0 else k.trim_by_plane((0,1,0),G[i]);q=q if G[i+1]>8 else q.trim_by_plane((0,-1,0),-G[i+1]);P,N,I,l=fertig(q,34 if pf else 20);y=P[I][...,1];c=np.zeros(len(I),bool)
            for h in (G[i],G[i+1]): c|=(np.abs(y-h)<4e-5).all(1)
            A,B,J=teile_lang(P,N,I[~c],.16 if pf else .078);VP.append(A);VN.append(B);S.append(J+o);C.append(I[c]+o);o+=len(A);VA.append(c);l=kk(l);LS.append(l);T.append([len(J)*3,int(c.sum())*3,len(l)]);ln+=len(l)
        P,N=np.concatenate(VP),np.concatenate(VN);I=np.concatenate(S+C);cap=np.unique(np.concatenate(C));h=float(P[:,1].max());D=draht(k,h,{'P':9,'R':10,'N':16,'B':13,'Q':14,'K':17}[t]);W=ganz[0][ganz[2]].reshape(-1,9)
        A=np.frombuffer(subprocess.run(['/tmp/ao',str(len(W)),str(len(P))],input=W.astype('<f4').tobytes()+np.concatenate([P,N],1).astype('<f4').tobytes(),stdout=subprocess.PIPE,check=True).stdout,'<f4').copy();r=np.hypot(P[:,0],P[:,2]);assert len(P)<65536 and not np.isnan(A).any()
        fl=np.zeros(len(P),bool);fl[cap]=True;J=np.concatenate(S);e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0)
        for _ in range(3): z=np.bincount(e.ravel(),np.concatenate([A[e[:,1]][:,None],A[e[:,0]][:,None]],1).ravel(),len(P));c=np.maximum(np.bincount(e.ravel(),minlength=len(P)),1);A=.45*A+.55*np.where(fl,A,z/c)   # Rauschen glaetten
        A[fl]=1;K=np.concatenate(LS);A=np.clip(A,.02,1);A8=np.round(A*255).astype('u1')
        # Schnittflaechen erkennt das Spiel an der Kennung 0 in der Abdunklung
        A8[fl]=0;seiten=np.unique(np.concatenate(S));assert not fl[seiten].any()
        head.append({'t':t,'v':len(P),'i':len(I)*3,'l':len(L),'k':len(K),'d':len(D),'h':round(h,4),'r':round(float(r[P[:,1]<.05].max()),4),'s':SCHNITT[t],'p':T});ao.append(boden(P,np.concatenate(S)));print(head[-1],'AO',A.min().round(2),A.mean().round(2))
        for b in(np.round(P*16000).astype('<i2').tobytes(),np.round(N*32767).astype('<i2').tobytes(),A8.tobytes(),I.astype('<u2').tobytes(),np.round(K*16000).astype('<i2').tobytes(),np.round(D*16000).astype('<i2').tobytes()): blob+=b+b'\0'*(-len(b)%4)
    open(OUT+'/figuren.bin','wb').write(blob);json.dump({'fig':head,'boden':[[round(float(x),3) for x in a] for a in ao]},open(OUT+'/figuren.json','w'),separators=(',',':'));print(len(blob))
if __name__=='__main__': bau()
