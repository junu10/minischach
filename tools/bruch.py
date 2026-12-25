# Zerlegt den Koenig fuer das Finale in echte Bruchstuecke (3d/satz/bruch.bin): geschlossene Koerper mit Masse, Traegheit und Tastpunkten fuer die Physik.
# Aufruf: python3 tools/bruch.py   (braucht numpy, scipy, manifold3d; nimmt Form und Abdunklung aus cad.py und 3d/satz/figuren.bin)
import sys,os,json,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.argv=sys.argv[:1];sys.path[:0]=[H]
import cad
from scipy.spatial import ConvexHull,cKDTree
SATZ=os.path.join(H,'..','3d','satz');r=np.random.default_rng(int(os.environ.get('SAAT',11)));ANZ=int(os.environ.get('ANZ',58));KREUZ=1.128
def innen(q,W,B):                                        # Punkte im Koenig: Drehprofil bis zum Kreuz, darueber das Kreuz selbst
    return np.array([W.trim_by_plane((0,1,0),float(p[1])-1e-3).trim_by_plane((0,-1,0),-float(p[1])-1e-3).is_empty() for p in q])
def profil(k,n=400):                                     # groesster Radius in jeder Hoehe
    m=k.to_mesh();P=np.array(m.vert_properties)[:,:3].astype(float);I=np.array(m.tri_verts).astype(int);w=r.dirichlet([1,1,1],40);q=np.concatenate([np.einsum('k,tkc->tc',x,P[I]) for x in w]+[P]);b=np.clip((q[:,1]/1.5*n).astype(int),0,n-1);R=np.zeros(n);np.maximum.at(R,b,np.hypot(q[:,0],q[:,2]));return lambda y:R[np.clip((np.asarray(y)/1.5*n).astype(int),0,n-1)]
def keime(R):                                            # Keime im Koerper verteilt: gleichmaessig, nach oben hin (Einschlag) etwas feiner
    C=[];n=40000;y=r.uniform(0,KREUZ,n);a=r.uniform(0,2*np.pi,n);s=np.sqrt(r.uniform(0,1,n))*.98;q=np.stack([s*R(y)*np.cos(a),y,s*R(y)*np.sin(a)],1);g=R(y)**2;q=q[r.uniform(0,g.max(),n)<g];d=lambda p:.150-.030*p[1]/KREUZ;lo=.4;fak=1.6
    while len(C)<ANZ:
        for p in q:
            if len(C)>=ANZ: break
            if all(np.linalg.norm((p-c)*(1,.92,1))>d(p)*fak for c in C): C.append(p)
        fak*=.97
    C=np.array(C)
    for _ in range(3):                                   # etwas ausgleichen, damit keine Kruemel entstehen
        t=cKDTree(C).query(q)[1];M=np.array([q[t==i].mean(0) if (t==i).any() else C[i] for i in range(len(C))]);C=C*.55+M*.45
    return C
def zelle(k,C,i):                                        # alles, was naeher an Keim i liegt als an jedem anderen
    o=np.argsort(np.linalg.norm(C-C[i],axis=1))[1:];E=[]
    for j in o:
        n=C[i]-C[j];l=np.linalg.norm(n);n/=l;d=float(n@(C[i]+C[j])/2);lo=k.bounding_box();e=np.array([[lo[a+3*((c>>a)&1)] for a in range(3)] for c in range(8)])
        if (e@n).min()>=d: continue
        a=k.trim_by_plane(tuple(n),d)
        if a.num_tri()!=k.num_tri() or abs(a.volume()-k.volume())>1e-9: E.append((*n,d));k=a
        if k.is_empty(): break
    return k,E
def huelle(P,n=12):                                      # wenige Tastpunkte, die das Stueck gut umreissen
    v=P[ConvexHull(P).vertices];s=[int(np.argmin(v[:,1]))]
    while len(s)<min(n,len(v)): s.append(int(np.argmax(np.min([np.linalg.norm(v-v[i],axis=1) for i in s],0))))
    return v[s]
def masse(P,I):
    a,b,c=(P[I[:,i]] for i in range(3));d=np.einsum('ij,ij->i',a,np.cross(b,c));V=d.sum()/6;S=((a+b+c)*d[:,None]).sum(0)/24/V;M=np.zeros((3,3))
    m=a+b+c
    for x,w in((m,1),(a,1),(b,1),(c,1)): M+=np.einsum('i,ij,ik->jk',d,x,x)/120
    M=M/V-np.outer(S,S);T=np.trace(M)*np.eye(3)-M;return V,S,np.linalg.inv(T)
def vorlage():                                           # Abdunklung des ganzen Koenigs aus der fertigen Datei
    J=json.load(open(SATZ+'/figuren.json'))['fig'];B=open(SATZ+'/figuren.bin','rb').read();o=0
    for f in J:
        n=lambda T,k:np.frombuffer(B,T,k,o).copy()
        P=n('<i2',f['v']*3).reshape(-1,3)/16000;o+=(f['v']*6+3)&~3;N=n('<i2',f['v']*3).reshape(-1,3)/32767;o+=(f['v']*6+3)&~3;A=n('u1',f['v']);o+=(f['v']+3)&~3;o+=(f['i']*2+3)&~3;o+=(f['k']*12+3)&~3;o+=(f['d']*12+3)&~3
        if f['t']=='K': g=A>0;return P[g],N[g],A[g].astype(float)
def bau():
    k=cad.koenig();R=profil(k);C=keime(R);C=np.concatenate([C,[[0,1.32,0]]]);teile=[]
    # Das Kreuz bleibt ganz: Es ist das Stueck, an dem man den Koenig erkennt
    kopf=k.trim_by_plane((0,1,0),KREUZ);rest=k.trim_by_plane((0,-1,0),-KREUZ)
    for i in range(len(C)-1):
        z,E=zelle(rest,C[:-1],i)
        for q in z.decompose(): teile.append((q,E+[(0,-1,0,-KREUZ)]))
    teile.append((kopf,[(0,1,0,KREUZ)]));v=np.array([t[0].volume() for t in teile]);print(len(teile),'Stuecke, Volumen',v.min().round(5),np.median(v).round(5),v.max().round(5),'Summe',v.sum().round(4),'von',round(k.volume(),4))
    kP,kN,kA=vorlage();tr=cKDTree(np.concatenate([kP,kN*.12],1));VP=[];VN=[];VA=[];VT=[];I=[];L=[];LT=[];D=[];o=0
    klein=[i for i,t in enumerate(teile) if t[0].volume()<.00022];teile=[t for i,t in enumerate(teile) if i not in klein];print('weggelassen',len(klein))
    for n,(q,E) in enumerate(teile):
        P,N,J,l=cad.fertig(q,20);E=np.array(E);ab=np.abs(P@E[:,:3].T-E[:,3])<6e-5;c=(ab[J].all(1)).any(1)
        s,x=np.unique(J[c],return_inverse=True);J=J.copy();J[c]=len(P)+x.reshape(-1,3);P=np.concatenate([P,P[s]]);N=np.concatenate([N,N[s]]);u,x=np.unique(J,return_inverse=True);P,N,J=P[u],N[u],x.reshape(-1,3)   # Bruchflaechen bekommen eigene Ecken
        f=np.cross(P[J[c][:,1]]-P[J[c][:,0]],P[J[c][:,2]]-P[J[c][:,0]]);f/=np.linalg.norm(f,axis=1)[:,None]+1e-20;N=N.copy();N[J[c].ravel()]=np.repeat(f,3,0);a=np.zeros(len(P));u=np.unique(J[~c])
        if len(u): d,ix=tr.query(np.concatenate([P[u],N[u]*.12],1),k=4);w=1/(d+1e-3);a[u]=np.clip((kA[ix]*w).sum(1)/w.sum(1),1,255)
        # rand: Risskanten, sie liegen auf einer Bruchebene
        V,S,T=masse(P,J);h=huelle(P);l=cad.ketten(l,.0015,.01);rand=(np.abs(l.reshape(-1,3)@E[:,:3].T-E[:,3])<2.5e-3).reshape(len(l),2,-1).all(1).any(1);D.append({'m':V,'com':S,'I':T.ravel(),'pts':h-S,'r':float(np.linalg.norm(P-S,axis=1).max()),'f':float(0 if not c.any() else 1)})
        VP.append(P);VN.append(N);VA.append(np.round(a));VT.append(np.full(len(P),n));I.append(J+o);o+=len(P);L.append(l);LT.append(n+128*rand)
    P,N,A,T,I,L,LT=(np.concatenate(x) for x in(VP,VN,VA,VT,I,L,LT));assert len(P)<65536
    z=lambda x,k:[round(float(v),k) for v in np.ravel(x)]
    kopf={'v':len(P),'i':len(I)*3,'l':len(L),'n':len(D),'D':[{'m':round(d['m'],6),'c':z(d['com'],4),'I':z(d['I'],2),'p':z(d['pts'],4),'r':round(d['r'],4)} for d in D]}
    blob=b''
    for b in(np.round(P*16000).astype('<i2').tobytes(),np.round(N*127).astype('i1').tobytes(),A.astype('u1').tobytes(),T.astype('u1').tobytes(),I.astype('<u2').tobytes(),np.round(L*16000).astype('<i2').tobytes(),LT.astype('u1').tobytes()): blob+=b+b'\0'*(-len(b)%4)
    j=json.dumps(kopf,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(SATZ+'/bruch.bin','wb').write(len(j).to_bytes(4,'little')+j+blob);print('Ecken',len(P),'Dreiecke',len(I),'Kanten',len(L),'Bytes',4+len(j)+len(blob),'Kopf',len(j),'innen',int((A==0).sum()))
if __name__=='__main__': bau()
