# Feines Springer-Modell für die Startseite: gleiche Form wie im Spiel (tools/cad.py), aber viel feiner unterteilt.
# modell.py <Ordner mit chess_set_4k.gltf und untitled.bin> („Chess Set“ von Riley Queen, Poly Haven, CC0). Ergebnis: springer.npz mit Körper, Augen, Kanten (Linienzüge) und Drahtnetz (Linienzüge)
import sys,os,json,time,functools,numpy as np
HIER=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HIER+'/..');SRC=sys.argv[1]
import cad,manifold3d as m3
from scipy.interpolate import PchipInterpolator as PC
T0=time.time();sag=lambda *a:print(f'{time.time()-T0:6.1f}s',*a,flush=True)
@functools.lru_cache(None)
def vorlage(): return json.load(open(SRC+'/chess_set_4k.gltf')),open(SRC+'/untitled.bin','rb').read()
cad.vorlage=vorlage
def nurP(P,I):                                           # geschlossener Körper nur aus Orten
    k=np.round(P*2e5).astype(np.int64);_,f,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);J=inv[I];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    s=m3.Manifold(m3.Mesh(vert_properties=P[f].astype(np.float32),tri_verts=J.astype(np.uint32)));assert s.status()==m3.Error.NoError,s.status();return s
def ei(x,y,z,rx,ry,rz,n=96,dreh=0): return m3.Manifold.sphere(1,n).scale((rx,ry,rz)).rotate((0,0,dreh)).translate((x,y,z))
def strich(pts,rad,z=None,sg=0,n=26,seg=28,tief=.30):
    p=np.array(pts,float);t=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]);u=np.linspace(0,t[-1],n);q=np.stack([PC(t,p[:,i])(u) for i in range(p.shape[1])],1);r=PC(t,np.array(rad,float))(u)
    if z is not None:
        h=np.array([z(x,y,sg) for x,y in q[:,:2]]);k=np.ones(5)/5;h=np.convolve(np.pad(h,2,'edge'),k,'valid');q=np.stack([q[:,0],q[:,1],h+sg*r*tief],1)
    ku=[m3.Manifold.sphere(float(r[j]),seg).translate(tuple(map(float,q[j]))) for j in range(n)]
    return m3.Manifold.batch_boolean([m3.Manifold.batch_hull([ku[i],ku[i+1]]) for i in range(n-1)],m3.OpType.Add)
def profil(seg=256):
    def A(s,r,y,b,n=34): return cad.Profil.A(s,r,y,b,n)
    s=cad.Profil().L(.345,0).L(.345,.092).L(.303,.092);A(s,.246,.196,.30);s.L(.268,.196).L(.268,.240).L(.232,.240).L(.232,.27).L(0,.27)
    k=s.koerper(seg);m=k.to_mesh();return nurP(np.array(m.vert_properties)[:,:3].astype(float),np.array(m.tri_verts).astype(int))
P,N,U,I=cad.mesh('piece_knight_white_01');P=P.copy();P[:,1]-=P[:,1].min();foot=P[P[:,1]<.05];c=(foot.max(0)+foot.min(0))/2;P[:,[0,2]]-=c[[0,2]]
P,N=[np.stack([a[:,2],a[:,1],-a[:,0]],1) for a in(P,N)];N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;N=cad.jnormal(P,N,'N');P=cad.deform(P,'N')
# gleiche Punkte an den Nähten der Vorlage verbinden, damit beide Seiten beim Verfeinern genau zusammenpassen
k=np.round(P*2e4).astype(np.int64);_,f,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);neu=np.arange(len(P))
for g_ in np.split(np.argsort(inv,kind='stable'),np.nonzero(np.diff(np.sort(inv)))[0]+1):
    P[g_]=P[g_[0]]
    if len(g_)>1 and (N[g_]@N[g_].T).min()>.90:n_=N[g_].sum(0);N[g_]=n_/np.linalg.norm(n_);neu[g_]=g_[0]
I=neu[I];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
for _ in range(3):P,N,I=cad.fein(P,N,I)
# Alle Punkte verbinden und die groben Flächen der Vorlage glattziehen (Taubin: hält das Volumen), Ohrspitzen bleiben
from scipy.sparse import coo_matrix,diags
k=np.round(P*2e5).astype(np.int64);_,f,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);P=P[f];I=inv.reshape(-1)[I];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);W=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(P),)*2).tocsr();W.data[:]=1;W=diags(1/np.maximum(np.asarray(W.sum(1)).ravel(),1))@W
P0=P.copy();halt=np.clip((P[:,1]-1.165)/.05,0,1)[:,None]*.6                      # an den Ohrspitzen weniger
GL=int(__import__('os').environ.get('GL','140'))
for _ in range(GL):
    P=P+.55*(W@P-P);P=P-.565*(W@P-P)
P=P*(1-halt)+P0*halt;sag('glatt, größte Verschiebung',np.linalg.norm(P-P0,axis=1).max())
sag('fein',len(P),len(I))
Pz,Iz=P,I                                                # für die Höhe der Oberfläche reicht eine gröbere Suche mit Vorauswahl
a,b,c_=P[I[:,0]],P[I[:,1]],P[I[:,2]];mi=np.minimum(np.minimum(a,b),c_)[:,:2];ma=np.maximum(np.maximum(a,b),c_)[:,:2]
def z(x,y,sg):
    w=np.nonzero((mi[:,0]<=x)&(ma[:,0]>=x)&(mi[:,1]<=y)&(ma[:,1]>=y))[0];return cad.hoehe(P,I[w],x,y,sg) if len(w) else 0.
weg=[];dazu=[];augen=[]
M=np.array([(.055,1.170),(.012,1.168),(-.095,1.142),(-.195,1.068),(-.278,.978),(-.350,.890),(-.388,.798),(-.396,.708),(-.386,.618),(-.366,.530),(-.335,.455)]);tm=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(M,axis=0),axis=1))]);CX,CY=PC(tm,M[:,0]),PC(tm,M[:,1])
for sg in(1,-1):
    ex,ey=.272,.952;ez=z(ex,ey,sg);weg.append(ei(ex,ey-.002,ez+sg*.012,.058,.036,.034,128,-22));augen.append(ei(ex+.004,ey-.004,ez-sg*.0195,.034,.032,.034,96))
    dazu.append(strich([(ex-.064,ey+.002),(ex-.036,ey+.036),(ex+.010,ey+.042),(ex+.050,ey+.016),(ex+.068,ey-.014)],[.004,.010,.012,.010,.004],lambda x,y,g:z(x,y,g)-g*.007,sg,40))
    dazu.append(strich([(ex-.050,ey-.022),(ex-.020,ey-.043),(ex+.018,ey-.044),(ex+.050,ey-.030)],[.0025,.0065,.0065,.0025],lambda x,y,g:z(x,y,g)-g*.006,sg,30)) # Unterlid
    nx,ny=.505,.722;nz=z(nx,ny,sg);weg.append(ei(nx,ny,nz+sg*.008,.022,.034,.034,96,-28))
    for i,u in enumerate(np.linspace(tm[1],tm[-2],19)):
        e=1e-3;c=np.array([CX(u),CY(u)]);t=np.array([CX(u+e)-CX(u-e),CY(u+e)-CY(u-e)]);t/=np.linalg.norm(t);nr=np.array([-t[1],t[0]]);nr*=np.sign(nr@(np.array([.05,.75])-c));g=i%2==0;L=.158 if g else .112
        weg.append(strich([c+nr*-.012,c+nr*L*.30+t*.003,c+nr*L*.65+t*.018,c+nr*L+t*.050],[.0165,.0175,.0130,.002] if g else [.0085,.0100,.0080,.0015],z,sg,22))
    weg.append(strich([(-.062,.925),(-.056,.845),(-.022,.772),(.040,.722),(.115,.698)],[.0015,.0085,.0110,.0090,.0015],z,sg,40))
sag('Striche',len(weg))
pr=np.array([(.60,.650),(.60,.668),(.50,.690),(.425,.716),(.412,.708),(.425,.700),(.50,.674)]);pr=pr if (pr[:,0]*np.roll(pr[:,1],-1)-pr[:,1]*np.roll(pr[:,0],-1)).sum()>0 else pr[::-1];weg.append(m3.CrossSection([pr]).extrude(1.).translate((0,0,-.5)))
cut=m3.Manifold.batch_boolean(weg,m3.OpType.Add);add=m3.Manifold.batch_boolean(dazu,m3.OpType.Add);kopf=nurP(P,I);s=(kopf-cut+add).trim_by_plane((0,1,0),.262);sag('Kopf',s.num_tri(),s.status())
s=s+profil();sag('ganz',s.num_tri(),s.status());auge=m3.Manifold.batch_boolean(augen,m3.OpType.Add)
def netz(k):m=k.to_mesh();return np.array(m.vert_properties)[:,:3].astype(np.float32),np.array(m.tri_verts).astype(np.int32)
# Kanten mit deutlichem Knick
def knick(P,I,w):
    f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]).astype(float);l=np.linalg.norm(f,axis=1,keepdims=True);f/=np.maximum(l,1e-15);gut=l[:,0]>1e-13
    e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);t=np.tile(np.arange(len(I)),3);s_=np.sort(e,1);o=np.lexsort((s_[:,1],s_[:,0]));s_=s_[o];t=t[o];p=np.nonzero((s_[1:]==s_[:-1]).all(1))[0];a,b=t[p],t[p+1];c=np.einsum('ij,ij->i',f[a],f[b]);return s_[p][(c<np.cos(np.radians(w)))&gut[a]&gut[b]]
V,F=netz(s);A,G=netz(auge);E=knick(V,F,33);sag('Kanten',len(E))
def ketten(V,E,kurz):
    nb={}
    for i,(a,b) in enumerate(E.tolist()):nb.setdefault(a,[]).append((b,i));nb.setdefault(b,[]).append((a,i))
    used=np.zeros(len(E),bool);out=[]
    def lauf(a):
        for b,i in nb[a]:
            if used[i]:continue
            used[i]=True;q=[a,b]
            while len(nb[q[-1]])==2:
                n=[(x,j) for x,j in nb[q[-1]] if not used[j]]
                if not n:break
                used[n[0][1]]=True;q.append(n[0][0])
            out.append(V[q])
    for a in [a for a in nb if len(nb[a])!=2]+list(nb):lauf(a)
    return [q for q in out if np.linalg.norm(np.diff(q,axis=0),axis=1).sum()>kurz]
K=ketten(V.astype(float),E,.03);sag('Linienzüge',len(K),sum(map(len,K)))
def schnitte(s,nh,nm):
    Z=[]
    def ring(m,f):
        for q in m.to_polygons():
            q=np.array(q)
            if len(q)>2 and abs(np.sum(q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1)))/2>1e-4:Z.append(np.array([f(x) for x in np.concatenate([q,q[:1]])]))
    m=s.rotate((90,0,0));h=float(V[:,1].max())
    for y in (np.arange(nh)+.5)*h/nh:ring(m.slice(float(y)),lambda q,y=y:(q[0],y,-q[1]))
    for a in range(nm):
        w=np.radians(180/nm*a+2e-3);c,z_=np.cos(w),np.sin(w);ring(s.rotate((0,np.degrees(w),0)).slice(1e-5),lambda q:(q[0]*c,q[1],q[0]*z_))
    return Z
D=schnitte(s,30,8);sag('Draht',len(D),sum(map(len,D)))
zu=lambda L:(np.concatenate(L).astype(np.float32),np.cumsum([0]+[len(x) for x in L]))
np.savez(HIER+'/springer.npz',V=V,F=F,A=A,G=G,**dict(zip(('K','Ki'),zu(K))),**dict(zip(('D','Di'),zu(D))));sag('fertig',V.min(0),V.max(0))
