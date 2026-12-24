# Baut 3d/satz/ aus frei nutzbaren Vorlagen (alle CC0, polyhaven.com):
#   "Chess Set" von Riley Queen, "Oak Veneer 01" von Jenelle van Heerden, Studiolicht "Studio Small 03" (ueber @pmndrs/assets)
# Die Turnierfiguren werden dabei umgeformt: groessere Koepfe, kuerzere Saeulen, Zackenkrone, geschnitzter Pferdekopf.
# Aufruf: python3 -I tools/satz.py <Ordner mit chess_set_2k.gltf> <oak_lin.npy> <studio.npy>   (braucht numpy, scipy, Pillow, manifold3d)
import json,sys,os,numpy as np,manifold3d as m3
from PIL import Image
from scipy.interpolate import PchipInterpolator as PC
SRC,OAK,STU=sys.argv[1:4];NUR=len(sys.argv)>4;OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','3d','satz');Q=.0579   # ein Feld = 57,9 mm
g=json.load(open(SRC+'/chess_set_2k.gltf'));B=open(SRC+'/chess_set.bin','rb').read()
def acc(i):
    a=g['accessors'][i];b=g['bufferViews'][a['bufferView']];o=b.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(B,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']],o).reshape(a['count'],-1)
def mesh(n):
    m=g['meshes'][[x for x in g['nodes'] if x.get('name')==n][0]['mesh']]['primitives'];assert len(m)==1;at=m[0]['attributes']
    return acc(at['POSITION']).astype(float)/Q,acc(at['NORMAL']).astype(float),acc(at['TEXCOORD_0']).astype(float),acc(m[0]['indices']).reshape(-1,3).astype(int)
# Je Figur: alte Hoehe -> neue Hoehe, Breitenfaktor
K={'P':[(0,0,1.22),(.246,.215,1.24),(.30,.25,1.35),(.40,.285,1.45),(.54,.325,1.5),(.606,.388,1.5),(.648,.41,1.5),(.79,.62,1.5),(.93,.83,1.5)],
   'R':[(0,0,1.06),(.26,.225,1.08),(.36,.30,1.2),(.50,.37,1.32),(.69,.46,1.36),(.78,.52,1.34),(.846,.585,1.30),(.93,.70,1.30),(.966,.745,1.30),(.978,.76,1.30),(1.047,.90,1.30)],
   'N':[(0,0,1.0),(.2,.19,1.0),(.27,.25,1.02),(.5,.43,1.05),(.7,.62,1.16),(.9,.82,1.26),(1.3,1.22,1.26)],
   'Q':[(0,0,1.04),(.246,.21,1.04),(.30,.24,1.05),(.42,.31,1.05),(.49,.36,1.05),(.61,.42,1.15),(.80,.49,1.3),(1.0,.56,1.22),(1.08,.625,1.2),(1.146,.68,1.2),(1.6,1.1,1.2)],
   'K':[(0,0,1.02),(.258,.23,1.02),(.312,.27,1.05),(.414,.33,1.12),(.612,.42,1.25),(.80,.49,1.32),(.95,.56,1.22),(1.04,.635,1.2),(1.12,.70,1.36),(1.33,.965,1.40),(1.36,1.0,1.42),(1.39,1.035,1.6),(1.42,1.075,1.95),(1.645,1.515,1.95)]}
ZX={'N':(1.0,1.28)}
def deform(P,t):
    c=np.array(K[t]);y=PC(c[:,0],c[:,1],extrapolate=True);s=PC(c[:,0],c[:,2],extrapolate=True);o=P.copy();k=s(P[:,1]);o[:,1]=y(P[:,1]);o[:,0]*=k;o[:,2]*=k
    if t=='N':
        w=np.clip((P[:,1]-.2)/.25,0,1);w=w*w*(3-2*w);o[:,2]*=1+(ZX['N'][1]-1)*w;w=np.clip((P[:,1]-.45)/.4,0,1);w=w*w*(3-2*w);o[:,0]+=.055*w
    return o
def jnormal(P,N,t):
    e=1e-4;J=np.stack([(deform(P+e*np.eye(3)[i],t)-deform(P-e*np.eye(3)[i],t))/(2*e) for i in range(3)],2);n=np.einsum('nij,nj->ni',np.linalg.inv(J).transpose(0,2,1),N);return n/np.linalg.norm(n,axis=1,keepdims=True)
def solid(P,N,U,A,I):
    k=np.round(P*2e4).astype(int);_,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);rep=first[inv];P=P[rep];T=rep[I];I=I[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    d=np.nonzero(rep!=np.arange(len(P)))[0];V=np.concatenate([P,N,U,A[:,None]],1).astype(np.float32);m=m3.Mesh(vert_properties=V,tri_verts=I.astype(np.uint32),merge_from_vert=d.astype(np.uint32),merge_to_vert=rep[d].astype(np.uint32))
    s=m3.Manifold(m);assert s.status()==m3.Error.NoError,s.status();return s.as_original()
UVF=None
def frei():                                            # Stelle in der Textur ohne Abdunklung und ohne Kratzer
    from PIL import Image;from scipy.ndimage import uniform_filter
    a=np.asarray(Image.open(SRC+'/textures/chess_set_pieces_white_arm_2k.jpg').convert('RGB'),float)[...,0]/255;b=np.asarray(Image.open(SRC+'/textures/chess_set_pieces_white_nor_gl_2k.jpg').convert('RGB'),float)/255
    q=uniform_filter(np.abs(b[...,0]-.5)+np.abs(b[...,1]-.5),31)+uniform_filter(1-a,31);y,x=np.unravel_index(np.argmin(q[40:-40,40:-40]),q[40:-40,40:-40].shape);return (x+40)/2048,(y+40)/2048
def dreh(prof,seg=72,ao=None):                         # Drehkoerper aus geschlossenem Umriss (r,y), harte Kanten
    prof=np.array(prof,float);P=[];N=[];A=[];I=[];n=len(prof)
    for i in range(n):
        a,b=prof[i],prof[(i+1)%n];d=b-a;nr=np.array([d[1],-d[0]])/np.hypot(*d);o=len(P)
        for q,p in((0,a),(1,b)):
            for j in range(seg): h=2*np.pi*j/seg;P.append([p[0]*np.cos(h),p[1],p[0]*np.sin(h)]);N.append([nr[0]*np.cos(h),nr[1],nr[0]*np.sin(h)]);A.append(ao[(i+q)%n] if ao else 1)
        for j in range(seg): k=(j+1)%seg;I+= [[o+j,o+seg+j,o+seg+k],[o+j,o+seg+k,o+k]]
    P,N,A,I=np.array(P),np.array(N),np.array(A),np.array(I);v=np.einsum('ij,ij->i',np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),N[I[:,0]]);assert abs(np.sign(v[np.abs(v)>1e-9]).sum())==(np.abs(v)>1e-9).sum()
    if v.sum()<0: I=I[:,[0,2,1]]
    return P,N,np.tile(np.array(UVF),(len(P),1)),A,I
def crease(P,I,ang=35):                                # Normalen aus der Form, Kanten bleiben scharf
    k=np.round(P*1e4).astype(int);_,inv=np.unique(k,axis=0,return_inverse=True);inv=inv.reshape(-1);f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);l=np.linalg.norm(f,axis=1);u=f/np.maximum(l,1e-12)[:,None];by={}
    for t,tri in enumerate(I):
        for v in tri: by.setdefault(inv[v],[]).append(t)
    c=np.cos(np.radians(ang));N=np.zeros((len(I),3,3))
    for t,tri in enumerate(I):
        for j,v in enumerate(tri): q=[x for x in by[inv[v]] if u[x]@u[t]>c];n=f[q].sum(0);N[t,j]=n/max(np.linalg.norm(n),1e-12)
    return N
def kurve(p,n=22):                                      # weiche Linie durch die Punkte
    p=np.array(p,float);t=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))]);u=np.linspace(0,t[-1],n);return [(float(a),float(b)) for a,b in zip(PC(t,p[:,0])(u),PC(t,p[:,1])(u))]
def kugel(x,y,z,r,n=24,ry=None):
    q=[(max(0,r*np.sin(a)),(ry or r)*-np.cos(a)) for a in np.linspace(0,np.pi,n//2+1)];P,N,U,A,I=dreh2(q,n);return solid(P+np.array([x,y,z]),N,U,A,I)
def dreh2(prof,seg):                                   # Drehkoerper, dessen Umriss auf der Achse beginnt und endet
    P=[[0,prof[0][1],0]];I=[]
    for a,b in prof[1:-1]:
        for j in range(seg): h=2*np.pi*j/seg;P.append([a*np.cos(h),b,a*np.sin(h)])
    P.append([0,prof[-1][1],0]);m=len(prof)-2;e=len(P)-1
    for j in range(seg):
        k=(j+1)%seg;I.append([0,1+j,1+k]);I.append([e,1+(m-1)*seg+k,1+(m-1)*seg+j])
        for i in range(m-1): a,b,c,d=1+i*seg+j,1+i*seg+k,1+(i+1)*seg+j,1+(i+1)*seg+k;I+=[[a,c,d],[a,d,b]]
    P,I=np.array(P,float),np.array(I);v=np.einsum('ij,ij->i',P[I[:,0]],np.cross(P[I[:,1]],P[I[:,2]])).sum()
    if v<0: I=I[:,[0,2,1]]
    return P,np.tile([0.,1,0],(len(P),1)),np.tile(np.array(UVF),(len(P),1)),np.ones(len(P)),I
ZAHL=8
def krone(s):                                          # Dame: Kelch mit Zacken, Kugeln auf den Spitzen, Kuppel in der Mitte
    s=s.trim_by_plane((0,-1,0),-.672)
    aus=kurve([(.150,.62),(.158,.68),(.180,.75),(.222,.84),(.268,.93),(.303,1.02),(.330,1.16)],20);inn=kurve([(.306,1.165),(.284,1.05),(.262,.995)],8)
    kelch=solid(*dreh2([(0,.60)]+aus+inn+[(0,.985)],72));n=ZAHL
    for i in range(n):
        h=360*(i+.5)/n;c=m3.Manifold.cylinder(.30,1.,1.,40,True).scale((.100,.165,1.)).rotate((0,90,0)).translate((.34,1.175,0)).rotate((0,h,0));kelch=kelch-c
    band=solid(*dreh2([(0,.905)]+[(.262+.022*np.sin(a),.927-.022*np.cos(a)) for a in np.linspace(0,np.pi,9)]+[(0,.949)],72))
    s=s+kelch+band+kugel(0,.955,0,.205,48,.165)+kugel(0,1.16,0,.066,28)
    for i in range(n): h=2*np.pi*i/n;s=s+kugel(.319*np.cos(h),1.178,.319*np.sin(h),.043,20)
    return s
def fein(P,N,U,A,I):                                   # jedes Dreieck vierteln und nach aussen woelben: runde Umrisse
    k=np.round(P*2e4).astype(int);_,inv=np.unique(k,axis=0,return_inverse=True);inv=inv.reshape(-1);hart=np.zeros(len(P),bool);o=np.argsort(inv,kind='stable');g=np.split(o,np.nonzero(np.diff(inv[o]))[0]+1)
    for q in g:
        if len(q)>1 and (N[q]@N[q].T).min()<.996: hart[q]=True
    E=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);e,ei=np.unique(E,axis=0,return_inverse=True);ei=ei.reshape(3,-1);a,b=e[:,0],e[:,1];c=(P[a]+P[b])/2;q=c.copy();w=~(hart[a]|hart[b])
    for v in(a,b): d=np.einsum('ij,ij->i',c-P[v],N[v])[:,None]*N[v];q[w]-=.375*d[w]
    n=N[a]+N[b];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;m=len(P)+ei;x,y,z=m
    J=np.concatenate([np.stack(t,1) for t in((I[:,0],x,z),(x,I[:,1],y),(z,y,I[:,2]),(x,y,z))]);return np.concatenate([P,q]),np.concatenate([N,n]),np.concatenate([U,(U[a]+U[b])/2]),np.concatenate([A,(A[a]+A[b])/2]),J
def hoehe(P,I,x,y,sg):                                 # Oberflaeche des Pferdes an der Stelle x,y (sg=+1 oder -1: welche Seite)
    a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];v0,v1=(b-a)[:,:2],(c-a)[:,:2];p=np.array([x,y])-a[:,:2];d=v0[:,0]*v1[:,1]-v0[:,1]*v1[:,0];d=np.where(np.abs(d)<1e-12,np.nan,d);w1=(p[:,0]*v1[:,1]-p[:,1]*v1[:,0])/d;w2=(v0[:,0]*p[:,1]-v0[:,1]*p[:,0])/d;m=(w1>=-1e-6)&(w2>=-1e-6)&(w1+w2<=1+1e-6)
    z=(a[:,2]+w1*(b-a)[:,2]+w2*(c-a)[:,2])[m];return float((z*sg).max()*sg) if len(z) else 0.
def ei(x,y,z,rx,ry,rz,n=28,dreh=0):
    q=[(max(0,np.sin(a)),-np.cos(a)) for a in np.linspace(0,np.pi,n//2+1)];P,N,U,A,I=dreh2(q,n);return solid(P,N,U,A,I).scale((rx,ry,rz)).rotate((0,0,dreh)).translate((x,y,z))
def strich(pts,rad,z=None,sg=0,n=9):                    # weich gebogene, spitz zulaufende Kerbe; z(x,y,sg) legt sie auf die Oberflaeche
    p=np.array(pts,float);t=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]);u=np.linspace(0,t[-1],n);q=np.stack([PC(t,p[:,i])(u) for i in range(p.shape[1])],1);r=PC(t,np.array(rad,float))(u);o=None
    if z is not None: q=np.stack([q[:,0],q[:,1],[z(x,y,sg)+sg*w*.30 for (x,y),w in zip(q[:,:2],r)]],1)
    for i in range(n-1):
        k=m3.Manifold.batch_hull([m3.Manifold.sphere(float(r[j]),11).translate(tuple(map(float,q[j]))) for j in(i,i+1)]);o=k if o is None else o+k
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
    return s-cut+add
def out(s,ids):
    m=s.to_mesh();V=np.array(m.vert_properties);I=np.array(m.tri_verts).astype(int);src=np.zeros(len(I),int);ri,ro=list(m.run_index),list(m.run_original_id)
    for a,b,i in zip(ri[:-1],ri[1:],ro): src[a//3:b//3]=i
    return V,I,src
def profile(P,I,n=72):                              # groesster Radius je Hoehe
    v=P[I].reshape(-1,3,3);w=np.random.default_rng(1).dirichlet([1,1,1],60);pts=np.concatenate([np.einsum('k,tkc->tc',q,v) for q in w]+[P]);h=P[:,1].max();b=np.clip((pts[:,1]/h*n).astype(int),0,n-1);r=np.zeros(n)
    np.maximum.at(r,b,np.hypot(pts[:,0],pts[:,2]));return h,r
def boden(P,I,k=1.,m=32,dmax=1.6):                  # wie stark die Figur den Boden ringsum abdunkelt
    h,r=profile(P,I);r=r*k;ys=(np.arange(len(r))+.5)*h/len(r);rng=np.random.default_rng(2);u,v=rng.random((2,6000));s=np.sqrt(u);ph=2*np.pi*v;dx,dz,dy=s*np.cos(ph),s*np.sin(ph),np.sqrt(1-u)
    out=[]
    for d in np.linspace(0,dmax,m):
        t=ys[None]/np.maximum(dy[:,None],1e-4);hit=(np.hypot(d+dx[:,None]*t,dz[:,None]*t)<r[None]).any(1);out.append(1-hit.mean() if d>r[0] else 0.)
    return np.array(out)
head=[];blob=b'';ao=[]
UVF=frei();print('freie Stelle',UVF)
for t,n in zip('PRNQK',['pawn_white_01','rook_white_01','knight_white_01','queen_white','king_white']):
    P,N,U,I=mesh('piece_'+n);P[:,1]-=P[:,1].min();foot=P[P[:,1]<.05];c=(foot.max(0)+foot.min(0))/2;P[:,[0,2]]-=c[[0,2]]
    if t=='N': P,N=[np.stack([a[:,2],a[:,1],-a[:,0]],1) for a in(P,N)]
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;N=jnormal(P,N,t);P=deform(P,t);A=np.ones(len(P))
    if t in'QN':
        P,N,U,A,I=fein(P,N,U,A,I);base=solid(P,N,U,A,I);bid=base.original_id();s=krone(base) if t=='Q' else pferd(base,P,I);V,I,src=out(s,None);P2=V[:,:3].astype(float);nn=crease(P2,I,40)
        keep=src==bid;VP=[];VN=[];VU=[];VA=[];VI=[];mp={}
        for ti,tri in enumerate(I):
            row=[]
            for j,v in enumerate(tri):
                no=V[v,3:6] if keep[ti] else nn[ti,j];uv=V[v,6:8] if keep[ti] else UVF;a=1.;x,y,z=P2[v];q=np.hypot(x,z)
                if t=='Q':
                    if y>.96 and q<.30: a=np.clip(.50+(y-.98)*3.2,.45,1)
                elif not keep[ti]: # geschnitzte Stellen etwas dunkler
                    e=np.hypot(x-.276,y-.948);a=(.92 if e<.031 else .50 if e<.055 else .85) if e<.080 else .35 if x>.47 and y>.69 else .30 if x>.40 else .55
                k=(v,)+tuple(np.round(no,2))+tuple(np.round(uv,4))+(round(float(a),2),)
                if k not in mp: mp[k]=len(VP);VP.append(P2[v]);VN.append(no);VU.append(uv);VA.append(a)
                row.append(mp[k])
            VI.append(row)
        P,N,U,A,I=[np.array(x,float) for x in(VP,VN,VU,VA)]+[np.array(VI)]
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    keep=~((N[I].mean(1)[:,1]<-.9)&(P[I][:,:,1].max(1)<.02));I=I[keep];ar=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1);I=I[ar>1e-9]
    use=np.unique(I);re=np.full(len(P),-1);re[use]=np.arange(len(use));P,N,U,A,I=P[use],N[use],U[use],A[use],re[I];assert len(P)<65536
    ao.append(boden(P,I,.82 if t=='N' else 1.));r=np.hypot(P[:,0],P[:,2]);head.append({'t':t,'v':len(P),'i':len(I)*3,'h':round(float(P[:,1].max()),4),'r':round(float(r[P[:,1]<.1].max()),4)})
    blob+=np.round(P*16000).astype('<i2').tobytes()+np.round(N*32767).astype('<i2').tobytes()+np.round(np.clip(U,0,1)*65535).astype('<u2').tobytes()+np.round(np.clip(A,0,1)*255).astype('u1').tobytes()
    if len(blob)%4: blob+=b'\0'*(4-len(blob)%4)
    blob+=I.astype('<u2').tobytes()
    if len(blob)%4: blob+=b'\0'*(4-len(blob)%4)
os.makedirs(OUT,exist_ok=True);open(OUT+'/figuren.bin','wb').write(blob);json.dump({'fig':head,'boden':[[round(float(x),3) for x in a] for a in ao]},open(OUT+'/figuren.json','w'),separators=(',',':'));print(head,len(blob))
if NUR: sys.exit()
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4);srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
T=lambda n:Image.open(SRC+'/textures/chess_set_pieces_'+n+'_2k.jpg').convert('RGB')
arr=lambda im:np.asarray(im,float)/255
def save(a,n,size,**k):
    im=Image.fromarray(np.round(np.clip(a,0,1)*255).astype(np.uint8));im=im.resize((size,size),Image.LANCZOS) if im.size[0]!=size else im;im.save(OUT+'/'+n,**k);print(n,im.size,os.path.getsize(OUT+'/'+n))
from scipy.ndimage import grey_closing,gaussian_filter
glatt=lambda a,s:np.stack([gaussian_filter(a[...,i],s) for i in range(a.shape[-1])],-1)
arm=arr(T('white_arm'));A=arm[...,0]*.12+gaussian_filter(grey_closing(arm[...,0],size=(15,15)),2.)*.88                    # Kratzer und Staub weg, Abdunklung in den Kehlen bleibt
w=lin(arr(T('white_diff')));L=w@[.2126,.7152,.0722];L=gaussian_filter(grey_closing(L,size=(13,13)),2.);m=np.percentile(L,92);L=m*(1-(1-np.clip(L/m,0,1))*.38)   # sauberes Weiss mit zarten Adern
save(srgb(L[...,None]*np.array([1.012,1.,.972])*1.12),'weiss.webp',1024,quality=88,method=6)
b=lin(arr(T('black_diff')))@[.2126,.7152,.0722];b=np.clip(gaussian_filter(b,1.2)-.004,0,None);b=.0085+.50*b*(.25+.75*A**1.5);save(srgb(b[...,None]*np.array([.97,1.,1.03])),'schwarz.webp',1024,quality=90,method=6)
R=arm[...,1]*.25+gaussian_filter(arm[...,1],4.)*.75;save(np.stack([A,R,np.zeros_like(A)],-1),'rauh.webp',1024,quality=88,method=6)
n=arr(T('white_nor_gl'))*2-1;n=n*.18+glatt(n,2.6)*.82;n/=np.linalg.norm(n,axis=-1,keepdims=True);Image.fromarray(np.round((n+1)*127.5).astype(np.uint8)).save(OUT+'/relief.jpg',quality=90,subsampling=0,optimize=True);print('relief',os.path.getsize(OUT+'/relief.jpg'))
o=np.load(OAK)@np.array([.2126,.7152,.0722]);
o=o/gaussian_filter(o,90,mode='wrap');o=o[200:1224,300:1324];lo,hi=np.percentile(o,[.5,99.5]);save(np.clip((o-lo)/(hi-lo),0,1),'holz.webp',1024,quality=62,method=6);print('holz mittel',np.clip((o-lo)/(hi-lo),0,1).mean())
# Studiolicht: Lampen begrenzen, unten strahlt das braune Brett zurueck
e=np.clip(np.nan_to_num(np.load(STU).astype(float)),0,1e4);H,Wd,_=e.shape;dy=np.cos((np.arange(H)+.5)/H*np.pi)[:,None,None];mx=e.max(-1,keepdims=True);e=e*np.minimum(1,48/np.maximum(mx,1e-6));e=e*.25+e.mean(-1,keepdims=True)*.75
k=np.clip(-dy*3,0,1);e=e*(1-k)+k*np.array([.46,.36,.25])*1.15;e=np.log2(1+e*8)/np.log2(1+48*8)
Image.fromarray(np.round(np.clip(e,0,1)*255).astype(np.uint8)).save(OUT+'/studio.webp',quality=92,method=6);print('studio',e.shape,os.path.getsize(OUT+'/studio.webp'))
