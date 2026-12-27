# Lichtstudio für die Startseite in Blender Cycles. szene.py <w|b|leer> <Breite> <Proben> <Ziel.exr>   (w: Weiß vorne, b: Schwarz vorne, leer: nur der Boden). Einstellungen als JSON in der Umgebungsvariablen O, siehe mach.sh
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
AUGEW,AUGEB=glas('augew','#1a100a'),glas('augeb','#050708')
Z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'springer.npz'))
def koerper(name,V,F,mat,w=35):
    me=bpy.data.meshes.new(name);P=np.stack([V[:,0],-V[:,2],V[:,1]],1);me.from_pydata(P.tolist(),[],F.tolist());me.materials.append(mat);me.shade_smooth();me.update()
    ob=bpy.data.objects.new(name,me);S.collection.objects.link(ob)
    if w:
        bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(w));ob.select_set(False)
    return ob
# Aufstellung: Ort (x, y nach hinten), Drehung um die Hochachse (0 = Blick nach rechts), Größe
A={'vorn':o('vorn',[-.36,0.,-32]),'hinten':o('hinten',[.62,1.05,180+30])}
if art!='leer':
    for i,(rolle,weiss) in enumerate((('vorn',art=='w'),('hinten',art!='w'))):
        x,y,dr=A[rolle]
        if art=='b':x=-x;dr=180-dr
        M=Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(dr),4,'Z')
        for ob in(koerper(rolle,Z['V'],Z['F'],WEISS if weiss else SCHWARZ),koerper(rolle+'_auge',Z['A'],Z['G'],AUGEW if weiss else AUGEB,0)):ob.matrix_world=M;ob.pass_index=(1 if weiss else 2)
# Boden: Zeichenplatte mit Raster, leicht spiegelnd
m,k=stoff('boden');tc=k('ShaderNodeTexCoord');xyz=k('ShaderNodeSeparateXYZ',{'Vector':tc.outputs['Object']});x,y=xyz.outputs[0],xyz.outputs[1]
def raster(p,b):return k.m('MAXIMUM',k.m('LESS_THAN',k.m('PINGPONG',x,p/2),b/2),k.m('LESS_THAN',k.m('PINGPONG',y,p/2),b/2))
r=k.m('SQRT',k.m('ADD',k.m('MULTIPLY',x,x),k.m('MULTIPLY',y,y)));nah=k('ShaderNodeMapRange',{'Value':r,'From Min':1.,'From Max':o('weit',7.),'To Min':1.,'To Max':0.},interpolation_type='SMOOTHSTEP').outputs[0]
ra=k.m('MULTIPLY',k.m('MAXIMUM',k.m('MULTIPLY',raster(.2,.0035),.34),k.m('MULTIPLY',raster(1.,.0075),.85)),nah);gr=k.mix(k('ShaderNodeMapRange',{'Value':r,'From Min':.3,'From Max':6.5},interpolation_type='SMOOTHSTEP').outputs[0],lin(o('g1','#0c6b58')),lin(o('g2','#00352d')))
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
sp=1 if art!='b' else -1
for n,(ort,ziel,b,h_,e,f) in {'haupt':(o('hort',(-3.4,-3.2,4.6)),(0,.2,.7),o('hgr',2.2),o('hgr',2.2)*1.2,o('haupt',330),(1.,.95,.87)),'kante_l':((-3.6,3.0,2.2),(0,.4,.8),.7,3.2,o('kante',210),(.86,1.,.95)),'kante_r':((3.8,2.6,2.4),(.2,.4,.8),.7,3.4,o('kante',210)*1.15,(.90,1.,.97)),'decke':((.2,1.2,5.2),(0,.4,0),3.4,1.6,o('decke',150),(1,1,1)),'front':((2.6,-5.2,1.5),(.1,.3,.6),1.1,2.6,o('front',40),(.9,1.,.96))}.items():
    q=feld(n,(ort[0]*sp,ort[1],ort[2]),(ziel[0]*sp,ziel[1],ziel[2]),b,h_,e,f)
    if n in('kante_l','kante_r','front'):q.light_linking.receiver_collection=FIG # Randlicht nur für die Figuren, der Boden bleibt ruhig
# Kamera
cd=bpy.data.cameras.new('k');ka=bpy.data.objects.new('k',cd);S.collection.objects.link(ka);S.camera=ka;cd.sensor_fit='VERTICAL';cd.angle_y=2*math.atan(math.tan(math.radians(o('winkel',22.))/2)*SEIT);K=o('kam',[.10,-7.2,1.55]);zi=o('ziel',[.10,.3,.60]);ka.location=(K[0]*sp,K[1],K[2]);ka.rotation_euler=(Vector((zi[0]*sp,zi[1],zi[2]))-ka.location).to_track_quat('-Z','Y').to_euler();cd.clip_end=200;cd.shift_x=o('schub',[0,0])[0];cd.shift_y=o('schub',[0,0])[1]
bpy.context.view_layer.update();json.dump({'klein':BR/1200*o('kleiner',1.),'proj':[list(z) for z in ka.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=BR,y=S.render.resolution_y)],'welt2kamera':[list(z) for z in ka.matrix_world.inverted()],'winkel':cd.angle_y,'breite':BR,'hoehe':S.render.resolution_y,'koerper':{n:[list(z) for z in bpy.data.objects[n].matrix_world] for n in('vorn','hinten') if n in bpy.data.objects}},open(ZIEL+'.json','w'))
S.render.threads_mode='AUTO';bpy.ops.render.render(write_still=True)
