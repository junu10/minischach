# Baut 3d/satz/ aus frei nutzbaren Vorlagen (alle CC0, polyhaven.com):
#   "Chess Set" von Riley Queen, "Oak Veneer 01" von Jenelle van Heerden, Studiolicht "Studio Small 03" (ueber @pmndrs/assets)
# Aufruf: python3 tools/satz.py <Ordner mit chess_set_2k.gltf> <oak_lin.npy> <studio.npy>
import json,sys,os,numpy as np
from PIL import Image
SRC,OAK,STU=sys.argv[1:4];OUT=os.path.join(os.path.dirname(__file__),'..','3d','satz');Q=.0579   # ein Feld = 57,9 mm
g=json.load(open(SRC+'/chess_set_2k.gltf'));B=open(SRC+'/chess_set.bin','rb').read()
def acc(i):
    a=g['accessors'][i];b=g['bufferViews'][a['bufferView']];o=b.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(B,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']],o).reshape(a['count'],-1)
def mesh(n):
    m=g['meshes'][[x for x in g['nodes'] if x.get('name')==n][0]['mesh']]['primitives'];assert len(m)==1;at=m[0]['attributes']
    return acc(at['POSITION']).astype(float)/Q,acc(at['NORMAL']).astype(float),acc(at['TEXCOORD_0']).astype(float),acc(m[0]['indices']).reshape(-1,3).astype(int)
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
for t,n in zip('PRNQK',['pawn_white_01','rook_white_01','knight_white_01','queen_white','king_white']):
    P,N,U,I=mesh('piece_'+n);p2,n2,u2,i2=mesh('piece_'+n.replace('white','black'));assert np.abs(U-u2).max()<1e-3 and (I==i2).all(),t   # Schwarz nutzt dieselbe Abwicklung
    P[:,1]-=P[:,1].min();c=(P.max(0)+P.min(0))/2;foot=P[P[:,1]<.05];c=(foot.max(0)+foot.min(0))/2;P[:,[0,2]]-=c[[0,2]]
    if t=='N': P,N=[np.stack([a[:,2],a[:,1],-a[:,0]],1) for a in(P,N)]                                             # Nase zeigt nach +x
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    keep=~((N[I].mean(1)[:,1]<-.9)&(P[I][:,:,1].max(1)<.02));I=I[keep]                                             # Filz unten sieht nie jemand
    use=np.unique(I);re=np.full(len(P),-1);re[use]=np.arange(len(use));P,N,U,I=P[use],N[use],U[use],re[I]
    ao.append(boden(P,I,.82 if t=='N' else 1.));head.append({'t':t,'v':len(P),'i':len(I)*3,'h':round(float(P[:,1].max()),4),'r':round(float(np.hypot(foot[:,0]-c[0],foot[:,2]-c[2]).max()),4)})
    blob+=np.round(P*16000).astype('<i2').tobytes()+np.round(N*32767).astype('<i2').tobytes()+np.round(np.clip(U,0,1)*65535).astype('<u2').tobytes()+I.astype('<u2').tobytes()
    if len(blob)%4: blob+=b'\0'*(4-len(blob)%4)
os.makedirs(OUT,exist_ok=True);open(OUT+'/figuren.bin','wb').write(blob);json.dump({'fig':head,'boden':[[round(float(x),3) for x in a] for a in ao]},open(OUT+'/figuren.json','w'),separators=(',',':'))
print(head,len(blob))
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4);srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
T=lambda n:Image.open(SRC+'/textures/chess_set_pieces_'+n+'_2k.jpg').convert('RGB')
arr=lambda im:np.asarray(im,float)/255
def save(a,n,size,**k):
    im=Image.fromarray(np.round(np.clip(a,0,1)*255).astype(np.uint8));im=im.resize((size,size),Image.LANCZOS) if im.size[0]!=size else im;im.save(OUT+'/'+n,**k);print(n,im.size,os.path.getsize(OUT+'/'+n))
arm=arr(T('white_arm'));A=arm[...,0]
w=lin(arr(T('white_diff')));L=w@[.2126,.7152,.0722];from scipy.ndimage import grey_closing,gaussian_filter
w=w*.35+L[...,None]*np.array([1.012,1.,.975])*.65
for i in range(3): z=gaussian_filter(grey_closing(w[...,i],size=(11,11)),1.5);w[...,i]=w[...,i]*.22+z*.78                   # sauberes Weiss: Flecken weg, weiche Adern bleiben
save(srgb(w*1.10),'weiss.webp',2048,quality=80,method=6)
b=lin(arr(T('black_diff')))@[.2126,.7152,.0722];b=np.clip(b-.004,0,None);b=.0085+.62*b*(.25+.75*A**1.5);save(srgb(b[...,None]*np.array([.97,1.,1.03])),'schwarz.webp',2048,quality=84,method=6)
save(np.stack([A,arm[...,1],np.zeros_like(A)],-1),'rauh.webp',1024,quality=84,method=6)
T('white_nor_gl').save(OUT+'/relief.jpg',quality=86,subsampling=0,optimize=True);print('relief',os.path.getsize(OUT+'/relief.jpg'))
o=np.load(OAK)@np.array([.2126,.7152,.0722]);
o=o/gaussian_filter(o,90,mode='wrap');o=o[200:1224,300:1324];lo,hi=np.percentile(o,[.5,99.5]);save(np.clip((o-lo)/(hi-lo),0,1),'holz.webp',1024,quality=62,method=6);print('holz mittel',np.clip((o-lo)/(hi-lo),0,1).mean())
# Studiolicht: Lampen begrenzen, unten strahlt das braune Brett zurueck
e=np.clip(np.nan_to_num(np.load(STU).astype(float)),0,1e4);H,Wd,_=e.shape;dy=np.cos((np.arange(H)+.5)/H*np.pi)[:,None,None];mx=e.max(-1,keepdims=True);e=e*np.minimum(1,48/np.maximum(mx,1e-6));e=e*.25+e.mean(-1,keepdims=True)*.75
k=np.clip(-dy*3,0,1);e=e*(1-k)+k*np.array([.46,.36,.25])*1.15;e=np.log2(1+e*8)/np.log2(1+48*8)
Image.fromarray(np.round(np.clip(e,0,1)*255).astype(np.uint8)).save(OUT+'/studio.webp',quality=92,method=6);print('studio',e.shape,os.path.getsize(OUT+'/studio.webp'))
