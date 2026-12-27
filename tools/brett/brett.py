# Startseite: das ganze Brett mit allen Figuren in Blender Cycles. brett.py <w|b|leer> <Breite> <Proben> <Ziel.exr>, Einstellungen als JSON in O
import sys,os,json,math,numpy as np,bpy
from mathutils import Matrix,Vector
art,BR,PROBEN,ZIEL=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];O=json.loads(os.environ.get('O','{}'));o=lambda k,d:O.get(k,d)
HG=o('hg','#00463c');SEIT=o('seite',1.60)                                      # Höhe durch Breite des Bilds
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=PROBEN;C.use_adaptive_sampling=True;C.adaptive_threshold=o('rausch',.01);C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.max_bounces=10;C.diffuse_bounces=4;C.glossy_bounces=6;C.transmission_bounces=6;C.sample_clamp_indirect=6;C.caustics_reflective=False;C.caustics_refractive=False;C.blur_glossy=.4
S.render.resolution_x=BR;S.render.resolution_y=round(BR*SEIT);S.render.resolution_percentage=100;S.render.film_transparent=False;S.view_settings.view_transform='Raw' if 0 else 'Standard'
S.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings,'media_type') else None;S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='16';S.render.filepath=ZIEL
L=S.view_layers[0];L.use_pass_z=True;L.use_pass_object_index=True;L.use_pass_position=True
def lin(h):c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1.,)
class Knoten:                                             # kleine Hilfe zum Verdrahten
    def __init__(s,baum):s.t=baum;s.n=baum.nodes;s.l=baum.links
    def __call__(s,typ,ein={},**kw):
        k=s.n.new(typ)
        for a,v in kw.items():setattr(k,a,v)
        for a,v in ein.items():
            e=k.inputs[a]
            if isinstance(v,bpy.types.NodeSocket):s.l.new(v,e)
            else:e.default_value=v
        return k
    def m(s,op,a,b=0.,c=0.,cl=False):
        k=s('ShaderNodeMath',operation=op);k.use_clamp=cl
        for e,v in zip(k.inputs,(a,b,c)):
            if isinstance(v,bpy.types.NodeSocket):s.l.new(v,e)
            else:e.default_value=v
        return k.outputs[0]
    def mix(s,f,a,b):
        k=s('ShaderNodeMix',data_type='RGBA')
        for i,v in((0,f),(6,a),(7,b)):
            if isinstance(v,bpy.types.NodeSocket):s.l.new(v,k.inputs[i])
            else:k.inputs[i].default_value=v
        return k.outputs[2]
def stoff(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;t.nodes.clear();return m,Knoten(t)
def lack(name,farbe,farbe2,rau,koat,sub=0.,mas=.0):
    m,k=stoff(name);tc=k('ShaderNodeTexCoord');mp=k('ShaderNodeMapping',{'Vector':tc.outputs['Object'],'Scale':(9.,9.,.9)});no=k('ShaderNodeTexNoise',{'Vector':mp.outputs[0],'Scale':3.2,'Detail':8.,'Roughness':.62,'Distortion':.35})
    mp2=k('ShaderNodeMapping',{'Vector':tc.outputs['Object'],'Scale':(60.,60.,1.6)});n2=k('ShaderNodeTexNoise',{'Vector':mp2.outputs[0],'Scale':3.,'Detail':3.});f=k.m('MULTIPLY',k.m('ADD',k.m('MULTIPLY',k.m('SUBTRACT',no.outputs[0],.5),2.4),k.m('MULTIPLY',k.m('SUBTRACT',n2.outputs[0],.5),1.2)),mas);f=k.m('ADD',f,.5 if mas else 0.,cl=True)
    b=k('ShaderNodeBevel',{'Radius':o('fase',.0055)},samples=6);p=k('ShaderNodeBsdfPrincipled',{'Base Color':k.mix(f,lin(farbe),lin(farbe2)),'Roughness':rau,'Normal':b.outputs[0],'Coat Weight':koat,'Coat Roughness':o('glanz',.045),'Coat IOR':1.5,'Subsurface Weight':sub,'Subsurface Radius':(.9,.6,.4),'Subsurface Scale':.05,'Coat Normal':b.outputs[0]})
    k.l.new(p.outputs[0],k('ShaderNodeOutputMaterial').inputs[0]);return m
WEISS=lack('weiss',o('w1','#f6f0e4'),o('w2','#e4d6bb'),.42,1.,.10,o('wm',.30));SCHWARZ=lack('schwarz',o('b1','#101416'),o('b2','#2b211b'),.38,1.,0.,o('bm',.6))
def glas(name,f):
    m,k=stoff(name);p=k('ShaderNodeBsdfPrincipled',{'Base Color':lin(f),'Roughness':.12,'Coat Weight':1.,'Coat Roughness':.01,'Coat IOR':1.7});k.l.new(p.outputs[0],k('ShaderNodeOutputMaterial').inputs[0]);return m
HIER=os.path.dirname(os.path.abspath(__file__));SATZ=o('satz',HIER+'/../../3d/satz')
import cv2
# ---------- Figuren aus dem Spiel ----------
def figuren():
    inf=json.load(open(SATZ+'/figuren.json'))['fig'];b=open(SATZ+'/figuren.bin','rb').read();p=0;R={}
    def lies(t,n):
        nonlocal p;a=np.frombuffer(b,t,n,p);p+=a.nbytes;p+=-p%4;return a
    for f in inf:
        P=lies('<i2',f['v']*3).reshape(-1,3)/16000.;N=lies('<i2',f['v']*3).reshape(-1,3)/32767.;lies('u1',f['v']);I=lies('<u2',f['i']);K=lies('<i2',f['k']*6);D=lies('<i2',f['d']*6);R[f['t']]=(P,N,I[:sum(x[0] for x in f['p'])].reshape(-1,3).astype(int))
    return R
um=lambda V:np.stack([V[:,0],-V[:,2],V[:,1]],1)
STELLUNG=['rnqknr','pppppp','......','......','PPPPPP','RNQKNR'];LAGE={}
if art!='leer':
    G={}
    for t,(P,N,I) in figuren().items():
        k=np.round(P*16000).astype(int);_,erst,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);F=inv[I];gut=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]);me=bpy.data.meshes.new(t);me.from_pydata(um(P[erst]).tolist(),[],F[gut].tolist());me.update();me.shade_smooth();me.normals_split_custom_set(um(N)[I[gut].reshape(-1)].tolist());G[t]=me
    nr=0
    for r,z in enumerate(STELLUNG):
        for c,q in enumerate(z):
            if q=='.':continue
            nr+=1;weiss=q.isupper()
            x,y=c-2.5,2.5-r
            if art=='b':x,y=-x,-y
            vorn=y<0;me=G[q.upper()].copy();me.materials.append(WEISS if weiss else SCHWARZ);ob=bpy.data.objects.new(f'f{nr}',me);S.collection.objects.link(ob)
            dr=(o('pv',52) if vorn else o('ph',-135)) if q in'nN' else 0     # Springer zeigen sich von der Seite
            ob.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(dr),4,'Z');ob.pass_index=nr;LAGE[nr]=[q,[list(v) for v in ob.matrix_world]]
# ---------- Brett: Holz in den Farben des 2D-Spiels ----------
def zu_lin(h):return np.array(lin(h)[:3],np.float32)
def srgb(c):c=np.clip(c,0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
MA=cv2.imread(SATZ+'/maser.webp')[...,2].astype(np.float32)/255-.5
def maser(u,v):return cv2.remap(MA,((u%1)*1024).astype(np.float32),((v%1)*1024).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
def holz(c,m,k):return c*np.power(np.maximum(1+m[...,None]*1.6,.05),np.array([.62,.86,1.15],np.float32)*k)
def bild(name,a):
    h,w=a.shape[:2];i=bpy.data.images.new(name,w,h,alpha=False,float_buffer=False);i.colorspace_settings.name='sRGB';i.pixels.foreach_set(np.concatenate([srgb(a),np.ones((h,w,1))],2).astype(np.float32).ravel());i.update();i.pack();return i
if art!='leer':
    n=3300;k=np.linspace(-3.3,3.3,n,endpoint=False)+3.3/n;X,Zz=np.meshgrid(k,-k)                  # Bild: Zeile 0 = vorne (y klein), Zz = z im Spiel
    fx,fz=np.clip(np.floor(X+3),0,5),np.clip(np.floor(Zz+3),0,5);ma=maser((X+3)*.205+fx*.618+fz*.253,(Zz+3)*.15+fx*.367+fz*.741);dk=((fx+fz)%2)[...,None];los=((fx*.618+fz*.367)%1)[...,None]
    fe=np.where(dk>.5,holz(zu_lin(o('fd','#b58863')),ma,.8),holz(zu_lin(o('fl','#f0d9b5')),ma,.45))*(.97+.06*los);ab=np.minimum(np.abs((X+.5)%1-.5),np.abs((Zz+.5)%1-.5));fe=np.where((ab<.0055)[...,None],zu_lin('#b58863')*.22,fe)
    laengs=np.abs(X)>np.abs(Zz);RH=zu_lin(o('fr','#6b4a2b'));ra=holz(RH,maser(np.where(laengs,X,Zz)*.55+.31*laengs,np.where(laengs,Zz,X)*.13),.95);g=np.maximum(np.abs(X),np.abs(Zz));ra=np.where((np.abs(np.abs(X)-np.abs(Zz))<.006)[...,None],ra*.45,ra);ra=np.where((np.abs(g-3.075)<.014)[...,None],np.array([.72,.50,.30])*.9,ra)
    T1=bild('oben',np.where((g<3)[...,None],fe,ra));u,v=np.meshgrid(np.linspace(0,6.6,2400),np.linspace(0,.5,180));T2=bild('seite',holz(RH,maser(v*.55,u*.13),.95))
    def bm(name,t,rau,koat):
        m,k=stoff(name);im=k('ShaderNodeTexImage');im.image=t;be=k('ShaderNodeBevel',{'Radius':.01},samples=4);p=k('ShaderNodeBsdfPrincipled',{'Base Color':im.outputs[0],'Roughness':.45,'Coat Weight':koat,'Coat Roughness':rau,'Coat IOR':1.5});k.l.new(p.outputs[0],k('ShaderNodeOutputMaterial').inputs[0]);return m
    def quader(name,b,h,mitte,fase,mats):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,mitte));q=bpy.context.object;q.name=name;q.scale=(b,b,h);bpy.ops.object.transform_apply(scale=True,location=True);mo=q.modifiers.new('f','BEVEL');mo.width=fase;mo.segments=4;bpy.ops.object.modifier_apply(modifier='f');me=q.data;me.shade_smooth();q.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
        me.materials.clear()
        for m in mats:me.materials.append(m)
        uv=me.uv_layers.active or me.uv_layers.new()
        for f in me.polygons:
            ob_=f.normal.z>.5;f.material_index=0 if ob_ or len(mats)<2 else 1
            for l in f.loop_indices:
                c=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=((c.x+3.3)/6.6,(c.y+3.3)/6.6) if ob_ else (((c.x if abs(f.normal.y)>abs(f.normal.x) else c.y)+3.3)/6.6,(c.z+.45)/.5)
        q.pass_index=100;return q
    quader('brett',6.46,.40,-.20,.045,[bm('oben',T1,o('brau2',.10),o('blank',.8)),bm('seite',T2,.12,.8)]);quader('sockel',5.9,.24,-.50,.03,[lack('sockel','#17231f','#17231f',.5,.4)])
# Boden: Zeichenplatte mit Raster, leicht spiegelnd
m,k=stoff('boden');tc=k('ShaderNodeTexCoord');xyz=k('ShaderNodeSeparateXYZ',{'Vector':tc.outputs['Object']});x,y=xyz.outputs[0],xyz.outputs[1]
def raster(p,b):return k.m('MAXIMUM',k.m('LESS_THAN',k.m('PINGPONG',x,p/2),b/2),k.m('LESS_THAN',k.m('PINGPONG',y,p/2),b/2))
r=k.m('SQRT',k.m('ADD',k.m('MULTIPLY',x,x),k.m('MULTIPLY',y,y)));nah=k('ShaderNodeMapRange',{'Value':r,'From Min':1.,'From Max':o('weit',7.),'To Min':1.,'To Max':0.},interpolation_type='SMOOTHSTEP').outputs[0]
ra=k.m('MULTIPLY',k.m('MAXIMUM',k.m('MULTIPLY',raster(.2,.0035),.34),k.m('MULTIPLY',raster(1.,.0075),.6)),nah);gr=k.mix(k('ShaderNodeMapRange',{'Value':r,'From Min':.3,'From Max':6.5},interpolation_type='SMOOTHSTEP').outputs[0],lin(o('g1','#0c6b58')),lin(o('g2','#00352d')))
p=k('ShaderNodeBsdfPrincipled',{'Base Color':k.mix(ra,gr,lin('#a9d8bd')),'Roughness':.6,'Coat Weight':o('spiegel',.75),'Coat Roughness':o('brau',.10),'Coat IOR':1.5});# nach hinten und außen geht der Boden ohne Horizont in den Hintergrund über
rr=k.m('SQRT',k.m('ADD',k.m('POWER',k.m('SUBTRACT',x,o('mx',.1)),2.),k.m('POWER',k.m('MULTIPLY',k.m('SUBTRACT',y,o('my',.2)),o('flach',.62)),2.)))
fern=k('ShaderNodeMapRange',{'Value':rr,'From Min':o('f0',1.7),'From Max':o('f1',4.6)},interpolation_type='SMOOTHSTEP').outputs[0];em=k('ShaderNodeEmission',{'Color':lin(HG)});mx=k('ShaderNodeMixShader',{0:fern,1:p.outputs[0],2:em.outputs[0]});k.l.new(mx.outputs[0],k('ShaderNodeOutputMaterial').inputs[0])
bpy.ops.mesh.primitive_plane_add(size=80);bo=bpy.context.object;bo.data.materials.append(m)
# Licht
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;kw=Knoten(W.node_tree);W.node_tree.nodes.clear();gx=kw('ShaderNodeSeparateXYZ',{'Vector':kw('ShaderNodeTexCoord').outputs['Generated']});h=kw('ShaderNodeMapRange',{'Value':gx.outputs[2],'From Min':-.05,'From Max':.75},interpolation_type='SMOOTHSTEP').outputs[0]
hell=kw('ShaderNodeBackground',{'Color':kw.mix(h,lin(o('h1','#0a5446')),lin(o('h2','#01251f'))),'Strength':o('welt',.9)});sicht=kw('ShaderNodeBackground',{'Color':lin(HG),'Strength':1.});kw.l.new(kw('ShaderNodeMixShader',{0:kw('ShaderNodeLightPath').outputs['Is Camera Ray'],1:hell.outputs[0],2:sicht.outputs[0]}).outputs[0],kw('ShaderNodeOutputWorld').inputs[0])
def feld(name,ort,ziel,b,h_,staerke,farbe=(1,1,1)):
    d=bpy.data.lights.new(name,'AREA');d.shape='RECTANGLE';d.size=b;d.size_y=h_;d.energy=staerke;d.color=farbe;q=bpy.data.objects.new(name,d);S.collection.objects.link(q);q.location=ort;q.rotation_euler=(Vector(ziel)-Vector(ort)).to_track_quat('-Z','Y').to_euler();q.visible_camera=False;return q
FIG=bpy.data.collections.new('figuren');S.collection.children.link(FIG)
for ob in list(S.collection.objects):
    if ob.pass_index:FIG.objects.link(ob)
NURF=bpy.data.collections.new('nurfiguren');S.collection.children.link(NURF)
for ob in list(S.collection.objects):
    if 0<ob.pass_index<100:NURF.objects.link(ob)
BOD=bpy.data.collections.new('boden');S.collection.children.link(BOD);BOD.objects.link(bo);bo.location.z=-.62
for n,(ort,ziel,b,h_,e,f) in {'haupt':(o('hort',(-6.5,3.5,8.)),(0,0,0),o('hgr',3.),o('hgr',3.),o('haupt',1500),(1.,.95,.87)),'kante':((5.5,6.5,4.5),(0,0,.4),2.,6.,o('kante',700),(.88,1.,.96)),'decke':((0,1.,8.),(0,0,0),7.,4.,o('decke',500),(1,1,1)),'front':((4.,-9.,4.5),(0,-1,.4),4.,4.,o('front',220),(.95,1.,.97))}.items():
    # Figuren und Brett sehen die Lampe im Lack, der Boden bekommt dasselbe Licht ohne Spiegelbild
    if art!='leer':q=feld(n,ort,ziel,b,h_,e,f);q.light_linking.receiver_collection=NURF if n=='kante' else FIG   # Randlicht nur für die Figuren, damit die Schatten auf dem Brett klar bleiben
    if n in('haupt','decke'):q=feld(n+'_boden',ort,ziel,b,h_,e*o('bodenlicht',1.),f);q.light_linking.receiver_collection=BOD;q.visible_glossy=False
# ---------- Kamera: Blickrichtung wählen, Bildausschnitt passt sich so an, dass das ganze Brett den Kasten füllt ----------
az,el,ab=math.radians(o('az',24)),math.radians(o('el',42)),o('ab',16.);ziel=Vector((0,0,0));ort=ziel+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*ab
cd=bpy.data.cameras.new('k');ka=bpy.data.objects.new('k',cd);S.collection.objects.link(ka);S.camera=ka;ka.location=ort;ka.rotation_euler=(ziel-ort).to_track_quat('-Z','Y').to_euler();cd.clip_end=200;bpy.context.view_layer.update()
P=np.array([(x*3.23,y*3.23,z) for x in(-1,1) for y in(-1,1) for z in(0,-.42)]+[(x,y,h) for x,h in((-2.5,.9),(-1.5,1.22),(-.5,1.5),(.5,1.5),(1.5,1.22),(2.5,.9)) for y in(-2.5,2.5)]+[(x*2.95,y*2.95,-.62) for x in(-1,1) for y in(-1,1)]);M=np.array(ka.matrix_world.inverted());Q=P@M[:3,:3].T+M[:3,3];t=Q[:,:2]/-Q[:,2:]
(x0,y0),(x1,y1)=t.min(0),t.max(0);kx0,kx1,ky,kh=o('kasten',[.03,.97,.83,9.]);f=min((kx1-kx0)/(x1-x0),kh/(y1-y0));mx,my=(x0+x1)/2*f,(y0+y1)/2*f
cd.sensor_fit='HORIZONTAL';cd.sensor_width=36.;cd.lens=36.*f;cd.shift_x=mx-((kx0+kx1)/2-.5);cd.shift_y=my-(SEIT/2-ky)
print('KASTEN',{'x':[(kx0+kx1)/2-(x1-x0)*f/2,(kx0+kx1)/2+(x1-x0)*f/2],'y':[ky-(y1-y0)*f/2,ky+(y1-y0)*f/2]})
bpy.context.view_layer.update();json.dump({'klein':BR/1200*o('kleiner',1.),'proj':[list(z) for z in ka.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=BR,y=S.render.resolution_y)],'welt2kamera':[list(z) for z in ka.matrix_world.inverted()],'winkel':1.,'breite':BR,'hoehe':S.render.resolution_y,'figuren':LAGE},open(ZIEL+'.json','w'))
S.render.threads_mode='AUTO';bpy.ops.render.render(write_still=True)
