# Springer als Skulptur: Form aus weichen Volumen, daraus ein Netz fuer das Spiel (3d/springer.bin)
import numpy as np, sys
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def rcone(x,y,z,a,b,ra,rb,sz=1.):          # verjuengte Rundung zwischen zwei Punkten
    ax,ay,az=a;bx,by,bz=b;z=z/sz;az/=sz;bz/=sz
    dx,dy,dz=bx-ax,by-ay,bz-az;L=dx*dx+dy*dy+dz*dz
    t=np.clip(((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/L,0,1)
    return (np.sqrt((x-ax-t*dx)**2+(y-ay-t*dy)**2+(z-az-t*dz)**2)-(ra+(rb-ra)*t))*min(1,sz)
def ell(x,y,z,c,r,rot=0.):
    X,Y,Z=x-c[0],y-c[1],z-c[2]
    if rot: co,si=np.cos(rot),np.sin(rot);X,Y=X*co+Y*si,-X*si+Y*co
    k0=np.sqrt((X/r[0])**2+(Y/r[1])**2+(Z/r[2])**2);k1=np.sqrt((X/r[0]**2)**2+(Y/r[1]**2)**2+(Z/r[2]**2)**2)+1e-9
    return k0*(k0-1)/k1
def spline(P,n=60):                          # Catmull-Rom
    P=np.array(P,float);Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);out=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False):
            a,b,c,d=Q[i-1:i+3];out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    out.append(P[-1]);return np.array(out)
def near(x,y,C):                             # Abstand und Weglaenge zur Kurve in der Seitenansicht
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))];d=np.full(x.shape,9.);S=np.zeros(x.shape);side=np.zeros(x.shape)
    for i in range(len(C)-1):
        a,b=C[i],C[i+1];v=b-a;L=v@v;t=np.clip(((x-a[0])*v[0]+(y-a[1])*v[1])/L,0,1);q=np.hypot(x-a[0]-t*v[0],y-a[1]-t*v[1]);m=q<d
        d=np.where(m,q,d);S=np.where(m,s[i]+t*(s[i+1]-s[i]),S);side=np.where(m,np.sign(v[0]*(y-a[1])-v[1]*(x-a[0])),side)
    return d,S,side,s[-1]
# Kammlinie der Maehne: vom Schopf ueber den Nacken bis zum Widerrist
CREST=spline([(.115,1.115),(.035,1.135),(-.075,1.09),(-.185,.965),(-.255,.80),(-.285,.62),(-.285,.46),(-.265,.335)],14)
def knight(x,y,z):
    z=np.abs(z)
    # Hals und Brust
    d=rcone(x,y,z,(-.035,.22,0),(-.055,.42,0),.275,.225,.88)
    d=smin(d,rcone(x,y,z,(-.055,.42,0),(-.095,.68,0),.225,.185,.80),.07)
    d=smin(d,rcone(x,y,z,(-.095,.68,0),(-.03,.93,0),.185,.150,.76),.07)
    d=smin(d,rcone(x,y,z,(-.03,.93,0),(.05,1.0,0),.150,.115,.78),.06)
    d=smin(d,rcone(x,y,z,(.115,.24,0),(.055,.50,0),.165,.135,.98),.08)      # Brust nach vorn gewoelbt
    # Kopf
    h=rcone(x,y,z,(.075,.985,0),(.215,.835,0),.118,.092,.86)                 # Stirn
    h=smin(h,rcone(x,y,z,(.215,.835,0),(.355,.690,0),.090,.066,.90),.05)     # Nasenruecken
    h=smin(h,ell(x,y,z,(.372,.668,0),(.072,.066,.064),-.75),.035)            # Maul
    h=smin(h,ell(x,y,z,(.075,.855,.030),(.128,.146,.106),-.35),.028)         # Ganasche
    h=smin(h,rcone(x,y,z,(.13,.765,0),(.305,.628,0),.066,.044,.95),.035)     # Unterkiefer
    h=smin(h,ell(x,y,z,(.318,.612,0),(.040,.030,.036),-.6),.02)              # Kinn
    d=smin(d,h,.045)
    # Kehle einschneiden, damit der Kopf frei steht
    d=smax(d,-rcone(x,y,z,(.155,.655,0),(.345,.470,0),.030,.110,3.),.045)
    # Wangenkante und Jochleiste
    d=smin(d,rcone(x,y,z,(.160,.905,.078),(.300,.765,.054),.017,.010),.028)
    # Auge mit Lid
    d=smax(d,-ell(x,y,z,(.158,.905,.112),(.040,.027,.026),-.7),.018)
    d=smin(d,ell(x,y,z,(.160,.901,.086),(.026,.019,.021),-.6),.004)
    d=smin(d,rcone(x,y,z,(.108,.940,.090),(.200,.893,.080),.017,.009),.012)
    # Nuestern und Maulspalte
    d=smin(d,ell(x,y,z,(.388,.700,.044),(.030,.025,.020),-.8),.014)
    d=smax(d,-ell(x,y,z,(.399,.698,.060),(.016,.011,.020),-.9),.008)
    d=smax(d,-rcone(x,y,z,(.268,.690,0),(.440,.612,0),.0085,.0125,9.),.010)
    # Maehne: Kamm mit Straehnen, die schraeg ueber den Hals fallen
    q,S,side,L=near(x,y,CREST)
    w=np.clip(1-S/L,0,1);r=.052+.020*np.sin(np.pi*np.clip(S/L,0,1))
    ph=S*30+q*16-q*q*55                                                      # Straehnen schwingen nach unten
    st=np.sqrt(np.sin(ph)**2+.02)
    ridge=np.sqrt(q*q+(z*.86)**2)-(r+.011*(st-.6))
    d=smin(d,ridge,.022)
    fall=np.clip(1.25-q/.19,0,1)*np.clip((S-.06)/.10,0,1)*np.clip((L+.03-S)/.12,0,1)*np.clip((z-.012)/.05,0,1)
    d=d-fall*(.016*(st-.62)+.0045*(np.abs(np.sin(ph*2+.6))-.6)+.006)
    # Schopf auf der Stirn
    for i,(a,b) in enumerate([((.075,1.105,.012),(.185,.985,.018)),((.060,1.110,.040),(.150,1.000,.052))]): d=smin(d,rcone(x,y,z,a,b,.030,.010),.012)
    # Ohren: spitz, vorn ausgehoehlt
    e=rcone(x,y,z,(.020,1.085,.062),(.058,1.275,.082),.054,.008,.85)
    e=smax(e,-rcone(x,y,z,(.084,1.125,.082),(.096,1.245,.094),.030,.007),.010)
    d=smin(d,e,.022)
    return smax(d,.215-y,.012)                                                # Standflaeche
def grid(h):
    ax=[np.arange(a,b,h,dtype=np.float32) for a,b in((-.40,.50),(.18,1.31),(-.36,.36))]
    return ax,knight(*np.meshgrid(*ax,indexing='ij'))
def normals(P,e=.0025):
    g=np.stack([knight(*(P+np.eye(3)[i]*e).T)-knight(*(P-np.eye(3)[i]*e).T) for i in range(3)],1);return g/np.linalg.norm(g,axis=1,keepdims=True)
if __name__=='__main__':
    from skimage.measure import marching_cubes
    ax,V=grid(float(sys.argv[1]) if len(sys.argv)>1 else .008);h=ax[0][1]-ax[0][0]
    v,f,_,_=marching_cubes(V,0,spacing=(h,)*3);v=v+[a[0] for a in ax];f=f[:,::-1]
    import fast_simplification as fs
    v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=int(sys.argv[2]) if len(sys.argv)>2 else 7600,agg=4)
    v=v.astype(float);n=normals(v)
    # Flaechen richtig herum drehen
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);
    if (fn*n[f].mean(1)).sum()<0: f=f[:,::-1]
    out=sys.argv[3] if len(sys.argv)>3 else 'springer.bin'
    with open(out,'wb') as o:
        o.write(np.array([len(v),len(f)],np.uint32).tobytes());o.write(np.round(v*20000).astype(np.int16).tobytes());o.write(np.uint16(f).tobytes());o.write(np.round(n*127).astype(np.int8).tobytes())
    print(len(v),len(f))
