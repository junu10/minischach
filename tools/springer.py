# Springer: gezeichnete Silhouette, daraus ein geschnitzter Koerper (3d/springer.bin)
import numpy as np, sys
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.interpolate import RBFInterpolator
import cv2
# Punkte (x,y), mit 1 = Ecke. Nase zeigt nach +x
BODY=[(-.27,-.25,1),(-.272,-.08),(-.285,.06),(-.33,.22),(-.345,.41),(-.312,.60),(-.228,.76),(-.110,.877),(.0,.935),(.075,.945),(.135,.915),(.186,.858),(.230,.772),(.276,.672),(.338,.583),(.405,.513),(.444,.440),(.436,.372),(.388,.330),(.328,.332),(.280,.362),(.205,.368),(.130,.338),(.070,.290),(.044,.232),(.072,.165),(.140,.100),(.205,.040),(.236,-.08),(.24,-.25,1)]
EAR=[(-.004,.85,1),(.000,.925),(.020,.985),(.074,1.052,1),(.106,.985),(.112,.925),(.104,.85,1)]
MANE=[(.030,.925),(-.075,.835),(-.165,.695),(-.215,.52),(-.222,.34),(-.190,.18),(-.150,.06)]
def spl(P,n=24,closed=True):
    out=[];N=len(P)
    for i in range(N if closed else N-1):
        b,c=P[i],P[(i+1)%N];a=P[i-1] if closed or i else None;d=P[(i+2)%N] if closed or i+2<N else None
        p1,p2=np.array(b[:2],float),np.array(c[:2],float)
        p0=np.array(a[:2],float) if a is not None and len(b)<3 else 2*p1-p2
        p3=np.array(d[:2],float) if d is not None and len(c)<3 else 2*p2-p1
        k=lambda u,v:max(1e-4,np.linalg.norm(v-u)**.5);t0=0;t1=k(p0,p1);t2=t1+k(p1,p2);t3=t2+k(p2,p3)
        for t in np.linspace(t1,t2,n,endpoint=False):
            A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1;A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2;A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3
            B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2;B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3
            out.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    if not closed: out.append(np.array(P[-1][:2],float))
    return np.array(out)
H=.0025;X0,Y0,NX,NY=-.6,-.3,480,620                                       # 2D-Raster
gx,gy=np.meshgrid(X0+np.arange(NX)*H,Y0+np.arange(NY)*H,indexing='ij')
def dist(P,s=.004):                                                      # innen positiv
    S=4;q=spl(P);im=np.zeros((NY*S,NX*S),np.uint8);cv2.fillPoly(im,[np.int32(np.round(((q-[X0,Y0])/H+.5)*S))],1)
    d=(distance_transform_edt(im)-distance_transform_edt(1-im))/S*H
    d=cv2.resize(d.astype(np.float32),(NX,NY),interpolation=cv2.INTER_AREA).T
    return gaussian_filter(d,s/H)
def curve(P):                                                            # Abstand mit Vorzeichen zur offenen Linie
    C=spl(P,24,False);d=np.full(gx.shape,9.);sg=np.zeros(gx.shape);S=np.zeros(gx.shape);l=0
    for a,b in zip(C[:-1],C[1:]):
        v=b-a;L=v@v;t=np.clip(((gx-a[0])*v[0]+(gy-a[1])*v[1])/L,0,1);q=np.hypot(gx-a[0]-t*v[0],gy-a[1]-t*v[1]);m=q<d
        d=np.where(m,q,d);sg=np.where(m,np.sign(v[0]*(gy-a[1])-v[1]*(gx-a[0])),sg);S=np.where(m,l+t*L**.5,S);l+=L**.5
    return d*sg,S/l
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def oval(c,r,rot):
    X,Y=gx-c[0],gy-c[1];co,si=np.cos(rot),np.sin(rot);return np.sqrt(((X*co+Y*si)/r[0])**2+((-X*si+Y*co)/r[1])**2)
# halbe Dicke an Stuetzstellen
TH=[(-.02,-.25,.262),(-.02,-.05,.258),(-.03,.10,.235),(-.30,.10,.225),(.20,.03,.235),(-.08,.26,.200),(-.30,.35,.165),(-.12,.45,.168),(-.27,.62,.128),(-.10,.68,.132),(-.05,.86,.108),(.06,.92,.104),(.03,.55,.150),(.11,.50,.150),(.13,.37,.128),(.17,.84,.104),(.20,.70,.118),(.26,.56,.108),(.32,.45,.096),(.40,.43,.094),(.42,.38,.088),(.34,.35,.076)]
def build(h=.0065):
    d,de=dist(BODY),dist(EAR,.003)
    T=np.array(TH);k=8;f=RBFInterpolator(T[:,:2],T[:,2],kernel='thin_plate_spline',smoothing=2e-4)
    W=f(np.c_[gx[::k,::k].ravel(),gy[::k,::k].ravel()]).reshape(gx[::k,::k].shape);W=cv2.resize(W,(NY,NX),interpolation=cv2.INTER_CUBIC) if 0 else map_coordinates(W,[np.arange(NX)[:,None]/k*np.ones(NY),np.ones(NX)[:,None]*np.arange(NY)/k],order=3,mode='nearest')
    W=np.clip(W,.05,.27)
    # Maehne: ruhige Stufe mit feiner Fuge
    m,s=curve(MANE);fade=ss(-.01,.10,s)*(1-ss(.86,1.,s));back=ss(-.010,.014,-m)
    W+=fade*(.020*back-.017*np.exp(-(m/.0105)**2))
    # Ganasche als weiche Scheibe
    o=oval((.112,.520),(.150,.176),-.25);low=ss(.70,.40,gy-.35*(gx-.1));W+=(.004+.012*low)*(1-ss(.72,1.10,o))-.012*np.exp(-((o-1.12)/.11)**2)*low
    # Auge: Mandel mit Lidkante
    ec=(.187,.752);e=oval(ec,(.050,.030),-.98);W+=-.022*(1-ss(.70,1.20,e))+.026*np.sqrt(np.clip(1-oval(ec,(.035,.0225),-.98)**2,0,1))
    br=oval((.163,.800),(.075,.020),-.80);W+=.013*np.exp(-br**2*1.1)
    # Nuestern und Maulspalte
    n=oval((.405,.442),(.021,.0125),-.75);W-=.026*(1-ss(.55,1.2,n));W+=.009*np.exp(-((n-1.7)/.55)**2)
    mo,ms=curve([(.300,.402),(.345,.398),(.395,.378),(.450,.372)]);W-=.026*np.exp(-(mo/.0065)**2)*ss(.02,.25,ms)
    R=.115+.150*(1-ss(-.02,.42,gy))
    ax=[np.arange(-.40,.50,h),np.arange(-.045,1.16,h),np.arange(-.30,.30001,h)]
    I=[((ax[0]-X0)/H)[:,None]*np.ones(len(ax[1])),np.ones(len(ax[0]))[:,None]*((ax[1]-Y0)/H)]
    sm=lambda A:map_coordinates(A,I,order=1,mode='nearest')[...,None]
    D,DE,WW,RR=sm(d),sm(de),sm(W),sm(R);z=np.abs(ax[2])[None,None];y=ax[1][None,:,None];x=ax[0][:,None,None]
    A=(np.sqrt((z/WW)**2+(1-np.minimum(D/RR,1))**2)-1)*np.minimum(WW,RR)*.8
    zc=.048+.20*np.clip(y-.89,0,1);we=.036-.06*np.clip(y-.95,0,.2)
    B=(np.sqrt(((z-zc)/we)**2+(1-np.minimum(DE/.045,1))**2)-1)*.030
    B=-smin(-B,(((x-.108+.45*np.maximum(0,y-.97))/.026)**2+((z-zc-.004)/.021)**2+((y-.972)/.052)**2)**.5*.024-.024,.007)   # Ohrmuschel
    F=smin(A,B,.018);F=np.maximum(F,-.03-y)
    return ax,F,sm(np.minimum(-m,-(de+.012)*(gy>.8)+9*(gy<=.8)))[...,0]
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
if __name__=='__main__':
    from skimage.measure import marching_cubes
    import fast_simplification as fs
    h=.0065;ax,F,MF=build(h);G=gaussian_filter(F,.7)
    v,f,_,_=marching_cubes(G,0,spacing=(h,)*3)
    gr=[gaussian_filter(g,.6) for g in np.gradient(G,h)]
    v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=int(sys.argv[2]) if len(sys.argv)>2 else 7600,agg=3)
    n=np.stack([map_coordinates(g,(v/h).T,order=1,mode='nearest') for g in gr],1);n/=np.linalg.norm(n,axis=1,keepdims=True)
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    if (fn*n[f].mean(1)).sum()<0: f=f[:,::-1]
    mf=np.clip(map_coordinates(MF,(v[:,:2]/h).T,order=1,mode='nearest')/.05*127,-127,127)
    v=v+[a[0] for a in ax]
    with open(sys.argv[1] if len(sys.argv)>1 else 'springer.bin','wb') as o:
        o.write(np.array([len(v),len(f)],np.uint32).tobytes());o.write(np.round(v*20000).astype(np.int16).tobytes());o.write(np.uint16(f).tobytes());o.write(np.round(n*127).astype(np.int8).tobytes());o.write(np.round(mf).astype(np.int8).tobytes())
    print(len(v),len(f),v.min(0),v.max(0))
