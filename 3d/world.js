// 3D-Welt im CAD-Stil: Zeichenfläche, Brett, Figuren, Kamera, Ablauf der Züge
import * as THREE from 'three';
import {linien,linienMat,strich,kanten,gitter,TRICHTER,trG,uBild,uMaske,uPx} from './linien.js';
import {buildPieces,flaeche,schattenMat,kantenMat,drahtMat,netzMat,FARBE,HEIGHT,FOOT} from './pieces.js';
import {Post} from './post.js';
import {N,isW} from './engine.js';
const TABLE=-.62,TAU=Math.PI*2;
const X=c=>c-(N-1)/2,Z=r=>r-(N-1)/2,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const E={io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,back:t=>1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2),weich:t=>t*t*t*(t*(6*t-15)+10)};
// Stufen für Bilder in Bewegung (s = Punkte je Bildpunkt). Im Stand wird immer in voller Auflösung fertig gezeichnet.
const QUAL=[{s:2.2,msaa:4,taps:14,map:2048,n:16,mp:1.8e6},{s:1.6,msaa:4,taps:9,map:2048,n:12,mp:1.1e6},{s:1.25,msaa:2,taps:8,map:2048,n:10,mp:.7e6},{s:.95,msaa:0,taps:7,map:1024,n:8,mp:.4e6}];
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0;}return r;};

/* Weiche Schatten: scharf am Fuß, nach außen immer weicher – wie bei einem großen Fenster */
{const C=THREE.ShaderChunk,s=C.shadowmap_pars_fragment,a=s.indexOf('float getShadow('),b=s.indexOf('vec2 cubeToUV(');
C.shadowmap_pars_fragment=s.slice(0,a)+`
#ifndef SUCH
#define SUCH .034
#endif
float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
vec3 q=shadowCoord.xyz/shadowCoord.w;float s=1.;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){q.z+=shadowBias;int n=int(shadowRadius);
float phi=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+fract(shadowRadius))*6.2831853;mat2 R=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
float rr=fract(phi*3.7);float pen=.0035,c=1.;if(n>6){float b=0.;c=0.;for(int i=0;i<10;i++){float f=float(i),r=sqrt((f+rr)*.1)*SUCH,a=f*2.39996323;float d=unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r));if(d<q.z-r*.02){b+=d;c+=1.;}}
pen=clamp((q.z-b/max(c,1.))*.34,.0014,SUCH);}
if(c>.5){s=0.;for(int i=0;i<n;i++){float f=float(i),r=sqrt((f+rr)/float(n))*pen,a=f*2.39996323;s+=step(q.z-r*.045,unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r)));}s/=float(n);}}
vec2 g=vec2(dFdx(s),dFdy(s));s+=dot(step(abs(g),vec2(.45))*g,.5-mod(floor(gl_FragCoord.xy),2.))*step(.001,s)*step(s,.999);
return mix(1.,clamp(s,0.,1.),shadowIntensity);}
`+s.slice(b);}

export function createWorld(canvas,sfx,A,opt={}){
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});
  renderer.toneMapping=THREE.NeutralToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0,0);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,1,200),uTime={value:0},set=buildPieces(A);

  /* ---------- Licht: gleichmäßiges Studiolicht wie in der Ansicht eines CAD-Programms ---------- */
  const licht=()=>{const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    const d=new THREE.Mesh(new THREE.SphereGeometry(40,64,32),new THREE.MeshBasicMaterial({map:A.studio,side:THREE.BackSide}));d.rotation.y=2.5;s.add(d);s.background=new THREE.Color(0);
    d.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*.55+vec3(.24,.25,.25);');};
    pan(0xffffff,5,-6,12,8.5,7,6);pan(0xf4f8ff,4.5,13,6,-6,2.6,9);pan(0xffffff,1.6,2,5,15,14,4);pan(0xf4f8ff,3.2,-15,5,2,2.2,12);pan(0xffffff,3.2,15,5,1,2.2,12);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.008,.1,100).texture;pm.dispose();};licht();
  scene.environmentIntensity=.46;
  const rig=new THREE.Group();scene.add(rig);let rigA=0;
  const sun=new THREE.DirectionalLight(0xfffaf4,2.75);sun.position.set(-4.6,10,4.2);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-5.6,right:5.6,top:5.6,bottom:-5.6,near:3,far:19});sun.shadow.bias=-.0006;sun.shadow.normalBias=.022;rig.add(sun,sun.target);

  /* ---------- Zeichenfläche: das Grün des 2D-Spiels mit Konstruktionsraster ---------- */
  const uBg={value:new THREE.Color('#00463c')};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(120,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uBg},vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 uBg;varying vec3 vD;void main(){float y=normalize(vD).y;gl_FragColor=vec4(uBg*mix(.62,1.35,smoothstep(0.,.42,y)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));sky.renderOrder=-4;scene.add(sky);
  const deskM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,metalness:0,envMapIntensity:.7});
  deskM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uBg,uPx});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 uBg;uniform float uPx;varying vec2 vQ;
float raster(vec2 q,float b){vec2 d=max(fwidth(q),1e-5),a=abs(fract(q-.5)-.5)/d;b*=uPx*.5;vec2 l=1.-smoothstep(vec2(b-.5),vec2(b+.5),a);return max(l.x,l.y)*(1.-smoothstep(.12,.42,max(d.x,d.y)*uPx));}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
float rd=length(vQ*vec2(1.,.86)),bk=length(max(abs(vQ)-vec2(3.2),0.));vec3 gr=uBg*mix(1.36,.60,smoothstep(1.5,11.5,rd)),li=uBg*1.15+vec3(.10,.125,.10);
float ra=max(raster(vQ*5.,.36)*.36,raster(vQ,.5)*.9)*(1.-smoothstep(6.,15.,rd));diffuseColor.rgb=mix(gr,li,ra)*mix(.44,1.,smoothstep(0.,.75,bk));`)
      .replace('#include <aomap_fragment>','reflectedLight.directSpecular=reflectedLight.indirectSpecular=vec3(0.);')
      .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,uBg*.62,smoothstep(9.,22.,rd));\n#include <opaque_fragment>');};
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;desk.renderOrder=-3;scene.add(desk);

  /* ---------- Brett: glatte Körper mit Fasen, Farben wie im 2D-Spiel ---------- */
  const L_HOLZ='#d9b48c',koerper=(geo,mat,x,y,z,linie=L_HOLZ,ziel=scene)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;m.add(strich(kanten(geo),linie.isMaterial?linie:linienMat({farbe:linie,breite:.9})));ziel.add(m);if(ziel===scene)m.renderOrder=m.children[0].renderOrder=-3;return m;};
  /* Quader mit Fase f an allen Kanten, Ursprung in der Mitte */
  const quader=(w,h,d,f)=>{const a=w/2-f,b=d/2-f,s=new THREE.Shape([[-a,-b-f],[a,-b-f],[a+f,-b],[a+f,b],[a,b+f],[-a,b+f],[-a-f,b],[-a-f,-b]].map(([x,y])=>new THREE.Vector2(x,y))),g=new THREE.ExtrudeGeometry(s,{depth:h-2*f,bevelEnabled:true,bevelThickness:f,bevelSize:f,bevelOffset:-f,bevelSegments:1});g.translate(0,0,f-h/2);g.rotateX(-Math.PI/2);return g;};
  const uTr={value:new THREE.Vector4()},uTs={value:new THREE.Vector2()};
  // Wo sich der Trichter öffnet, wirft auch das Brett keinen Schatten mehr: Figuren am Hang bleiben im Licht
  const offen=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});offen.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uTr,uTs});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;'+TRICHTER).replace('#include <clipping_planes_fragment>','if(max(abs(vW.x),abs(vW.y))<3.&&trG(vW)*uTr.z>.02)discard;\n#include <clipping_planes_fragment>');};offen.customProgramCacheKey=()=>'offen';
  koerper(quader(6.46,.40,6.46,.055),new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.5,metalness:0,envMapIntensity:.8}),0,-.206,0).customDepthMaterial=offen;
  koerper(quader(5.9,.24,5.9,.03),new THREE.MeshStandardMaterial({color:0x17231f,roughness:.5,envMapIntensity:.8}),0,-.51,0,'#4c6a60').customDepthMaterial=offen;
  const cL=new THREE.Color('#f0d9b5'),cD=new THREE.Color('#b58863');
  /* Mit tr=true lässt sich die Spielfläche zu einem Trichter ziehen, das Feldmuster wandert dabei mit in die Tiefe */
  const feldMat=tr=>{const m=new THREE.MeshStandardMaterial({roughness:.62,metalness:0,envMapIntensity:.5});
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uL:{value:cL},uD:{value:cD},uPx,uTr,uTs});
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying float vTf;'+(tr?TRICHTER:'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position.xz+3.;vTf=0.;');
      if(tr)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec2 tq=position.xz;vec3 tP=trP(tq);vec3 objectNormal=normalize(cross(trP(tq+vec2(0.,.02))-tP,trP(tq+vec2(.02,0.))-tP));')
        .replace('#include <project_vertex>','vTf=smoothstep(0.,3.,-tP.y);vec4 mvPosition=viewMatrix*vec4(tP+vec3(0.,.0005,0.),1.);gl_Position=projectionMatrix*mvPosition;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uL,uD;uniform float uPx;varying vec2 vQ;varying float vTf;').replace('#include <color_fragment>',`#include <color_fragment>
vec2 zf=floor(vQ),q=abs(fract(vQ-.5)-.5)/max(fwidth(vQ),1e-5)/uPx;diffuseColor.rgb=mix(uL,uD,step(.5,mod(zf.x+zf.y,2.)));diffuseColor.rgb=mix(diffuseColor.rgb,uD*.34,1.-smoothstep(.10,.50,min(q.x,q.y)));`)
        .replace('#include <opaque_fragment>',(tr?'outgoingLight*=mix(1.,.012,pow(clamp(vTf,1e-4,1.),.62));\n':'')+'#include <opaque_fragment>');};
    m.customProgramCacheKey=()=>'feld'+!!tr;return m;};
  const felder=new THREE.Mesh(new THREE.PlaneGeometry(6,6).rotateX(-Math.PI/2),feldMat(false));felder.position.y=.0005;felder.receiveShadow=true;scene.add(felder);
  /* Trichter für den Königsschlag: Erst wird die Tiefe im Umriss der Spielfläche gelöscht (ein Loch im Brett), dann die in die
     Tiefe gezogene Fläche hineingezeichnet, darüber das Drahtgitter. T: Mitte x, Mitte z, Tiefe, Drall. Die Achse S neigt sich so weit zum Betrachter,
     dass man auch am vorderen Brettrand noch in den Schlund sieht */
  const T=uTr.value,S_=uTs.value,trichter=(()=>{const g=new THREE.Group(),li=linienMat({farbe:FARBE.draht.w[0],rand:FARBE.draht.w[1],breite:1.35,misch:true,trichter:{uTr,uTs},vor:.0009}),
      loch=new THREE.Mesh(new THREE.PlaneGeometry(5.98,5.98).rotateX(-Math.PI/2),new THREE.ShaderMaterial({colorWrite:false,depthFunc:THREE.AlwaysDepth,vertexShader:'void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z=p.w*.99999;gl_Position=p;}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})),
      fl=new THREE.Mesh(new THREE.PlaneGeometry(6,6,120,120).rotateX(-Math.PI/2),feldMat(true)),dr=strich(gitter(3,24,96),li);
    loch.renderOrder=-2;fl.renderOrder=-1;dr.renderOrder=2;loch.frustumCulled=fl.frustumCulled=false;fl.receiveShadow=true;g.add(loch,fl,dr);g.visible=false;scene.add(g);
    return{g,netz(a){li.uniforms.uA.value=a;},auf(x,z){T.set(x,z,0,0);g.visible=true;felder.visible=false;},zu(){T.set(0,0,0,0);S_.set(0,0);g.visible=false;felder.visible=true;}};})();

  /* ---------- Schachuhr mit Ziffernanzeige ---------- */
  const clock=(()=>{const g=new THREE.Group();rig.add(g);const mk='#6f8f85',grau=new THREE.MeshStandardMaterial({color:0x22302c,roughness:.5,envMapIntensity:1}),taste=[new THREE.MeshStandardMaterial({color:FARBE.w.koerper,roughness:.4}),new THREE.MeshStandardMaterial({color:0x10181a,roughness:.4})];
    const s=new THREE.Shape([[-.60,0],[.72,0],[.72,.20],[.08,1.0],[-.60,1.0]].map(([x,y])=>new THREE.Vector2(x,y))),b=new THREE.ExtrudeGeometry(s,{depth:3.1,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelOffset:-.05,bevelSegments:1});b.translate(0,0,-1.55);b.rotateY(-Math.PI/2);koerper(b,grau,0,0,0,mk,g);
    const c=document.createElement('canvas');c.width=768;c.height=192;const k=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    const w=Math.atan2(.8,.64),pg=new THREE.PlaneGeometry(2.8,.70),p=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({map:t}));p.position.set(0,.6-.0+.012,.40+.012);p.rotation.x=-(Math.PI/2-w);g.add(p);
    const but={};for(const[s,x]of[['w',-.78],['b',.78]])but[s]=koerper(quader(1.1,.16,.5,.03),taste[+(s==='b')],x,1.05,-.26,s==='b'?FARBE.b.kante:FARBE.w.kante,g);
    // Ziffern aus sieben Balken wie auf einer echten Schachuhr
    const SEG=['1110111','0010010','1011101','1011011','0111010','1101011','1101111','1010010','1111111','1111011'];
    const zahl=(n,x,y,h)=>{const w=h*.52,d=h*.115,o=d*.18,bar=(a,b,c,e)=>{const l=Math.hypot(c-a,e-b),u=(c-a)/l,v=(e-b)/l;k.beginPath();for(const[p,q]of[[o,0],[o+d/2,d/2],[l-o-d/2,d/2],[l-o,0],[l-o-d/2,-d/2],[o+d/2,-d/2]])k.lineTo(x+a+u*p-v*q,y+b+v*p+u*q);k.fill();},A=[[0,0,w,0],[0,0,0,h/2],[w,0,w,h/2],[0,h/2,w,h/2],[0,h/2,0,h],[w,h/2,w,h],[0,h,w,h]];SEG[n].split('').forEach((z,i)=>z==='1'&&bar(...A[i]));};
    function anzeige(){k.fillStyle='#0a1412';k.fillRect(0,0,768,192);k.strokeStyle='#3c5a50';k.lineWidth=5;k.strokeRect(2.5,2.5,763,187);k.fillStyle='#3c5a50';k.fillRect(382,14,4,164);
      for(const[s,x]of[['w',0],['b',384]]){const n=Math.floor(q.t[s]),m=Math.min(99,n/60|0),d=n%60,an=q.on===s;k.fillStyle=an?'#e6f5c8':'#6f8f7e';let i=0;for(const z of[m/10|0,m%10,d/10|0,d%10]){zahl(z,x+52+i*68+(i>1?30:0),46,100);i++;}for(const y of[78,116])k.fillRect(x+192-4,y,11,11);if(an){k.fillStyle='#ff6f59';k.fillRect(x+44,166,296,7);}}t.needsUpdate=true;}
    const q={g,but,anzeige,t:{w:0,b:0},on:null,sec:-1};g.position.set(0,TABLE,-5.6);return q;})();

  /* ---------- Figuren ---------- */
  let pieces=[],trophies=[],bild=0,rest=null,restN=0,bew=[],zz=0; // bild: wie oft das ganze Standbild schon verfeinert wurde, bew: gerade veränderte Bereiche, rest: noch zu verfeinern
  const blobG=new THREE.PlaneGeometry(2.2,2.2).rotateX(-Math.PI/2),blobM={},KM=[kantenMat(false),kantenMat(true)];
  for(const t of'PRNQK'){blobM[t]=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uA:{value:set.ao},uR:{value:(set.row(t)+.5)/5},uS:{value:1.1/1.6}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D uA;uniform float uR,uS;varying vec2 vU;void main(){float d=length(vU),a=1.-texture2D(uA,vec2(d*uS*.97+.0156,uR)).r;gl_FragColor=vec4(.02,.014,.008,min(a,.72)*1.15*smoothstep(1.,.55,d));}'});}
  /* Je steiler die Kamera, desto weiter lehnen sich die Figuren zurück: Das Brett sieht man von oben, die Figuren trotzdem
     von vorne. In der flachen Ansicht stehen sie ganz normal gerade. */
  const BLICK=.60,ob={a:0,flach:1,tilt:0,x:0,z:-1,off:0,yaw:0,cot:0,q:new THREE.Quaternion()};
  const _e=new THREE.Euler(0,0,0,'ZXY'),_q=new THREE.Quaternion(),_t=new THREE.Quaternion(),_o=new THREE.Vector3(),_s=new THREE.Vector3(),v3=new THREE.Vector3(),ax=new THREE.Vector3(),_m=new THREE.Matrix4();
  function oblique(){const d=camera.getWorldDirection(_s),h=Math.hypot(d.x,d.z)||1e-6,el=Math.asin(clamp(-d.y,.02,1));ob.x=d.x/h;ob.z=d.z/h;ob.tilt=Math.max(0,el-BLICK);ob.cot=Math.cos(el)/Math.sin(el);ob.a=Math.atan2(ob.x,ob.z);ob.flach=ob.tilt>0?lerp(1,Math.sin(BLICK)/Math.sin(el),.8):1;ob.off=-.21*clamp((el-.75)/.3,0,1);ob.yaw=cam.az*(1-mb*mb*(3-2*mb));ax.set(ob.z,0,-ob.x);}
  function pose(p,x,y,z){const a=ob.tilt*p.k,lift=FOOT[p.type]*Math.sin(a)*p.s*.94,f=ob.off*p.k*p.s-lift*ob.cot;_e.set(p.rx,p.ry+ob.yaw*p.k,p.rz,'ZXY');
    _q.setFromAxisAngle(ax,a).multiply(_t.setFromEuler(_e));if(p.kipp)_q.premultiply(p.kipp);p.m.matrix.compose(_o.set(x+ob.x*f,y+lift,z+ob.z*f),_q,_s.setScalar(Math.max(.0001,p.s)));p.m.matrixWorldNeedsUpdate=true;p.b.position.x=x+ob.x*ob.off*p.k*p.s;p.b.position.z=z+ob.z*ob.off*p.k*p.s;}
  /* Figur am Rand des Trichters: sinkt mit der Fläche ab und neigt sich zur Mitte */
  function achse(){const a=clamp(T.x*ob.x+T.y*ob.z+3-.32,.12,1.25);S_.set(ob.x,ob.z).multiplyScalar(ob.cot-a/3);}
  function senke(p){const g=(x,z)=>-T.z*trG(x,z,T.x,T.y),e=.03,a=(g(p.x+e,p.z)-g(p.x-e,p.z))/(2*e),b=(g(p.x,p.z+e)-g(p.x,p.z-e))/(2*e),k=Math.hypot(a,b),w=Math.atan(k);
    _s.set(-b,0,a).divideScalar(k||1);(p.kipp||(p.kipp=new THREE.Quaternion())).setFromAxisAngle(_s,Math.min(.5,w*.6+.03*T.z));p.b.quaternion.setFromAxisAngle(_s,w).multiply(_t.setFromAxisAngle(_o.set(0,1,0),ob.a));return g(p.x,p.z);}
  function makePiece(ch){const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(set.voll[type],flaeche(ice)),k=new THREE.Mesh(set.kante[type],KM[+ice]);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=k.matrixAutoUpdate=false;m.add(k);
    const b=new THREE.Mesh(blobG,blobM[type]);b.renderOrder=1;scene.add(b);scene.add(m);return{m,l:k,b,ch,ice,type,x:0,y:0,z:0,s:1,r:0,c:0,float:0,lift:0,rx:0,ry:type==='N'?Math.PI-.3:0,rz:0,k:1,grund:0,schnitt:null};}
  /* Aufgeschnittener Zustand: unter der Schnitthöhe fester Körper, darüber Drahtgeflecht. tw: Verdrehung, bx/bz: Biegung des Drahts */
  function schneide(p,voll,draht,tw=0,bx=0,bz=0){
    if(voll===null){if(!p.schnitt)return;const c=p.schnitt;p.schnitt=null;p.m.material=c.m0;p.m.customDepthMaterial=undefined;p.l.material=KM[+p.ice];p.m.remove(p.d);p.d.material.dispose();c.m.dispose();c.t.dispose();c.k.dispose();p.d=null;p.m.castShadow=true;p.grund=0;return;}
    if(!p.schnitt){const m=flaeche(p.ice,true),u=m.userData.u,t=schattenMat(u),k=kantenMat(p.ice),c={m,t,k,u,m0:p.m.material};p.schnitt=c;p.m.material=m;p.m.customDepthMaterial=t;p.l.material=k;p.d=new THREE.Mesh(set.draht[p.type],drahtMat(p.opfer?'s':p.ice?'w':'b'));p.d.matrixAutoUpdate=false;p.m.add(p.d);}
    const c=p.schnitt,h=HEIGHT[p.type],y=voll>=1?9:voll<=0?-9:voll*h,d=p.d.material.uniforms;c.voll=voll;c.draht=draht;c.form=tw+bx*7+bz*13;c.u.uEb.value.set(-9,y);c.k.uniforms.uE.value.set(-9,y);d.uE.value.set(voll*h,draht*h+.001);d.uForm.value.x=tw;d.uBieg.value.set(bx,bz);p.m.castShadow=voll>.02;p.grund=1-Math.max(voll,.25*draht);
  }
  const neu=p=>p.akt=(p.akt||0)+1; // jede neue Drahtbewegung löst die vorige derselben Figur ab
  const kill=p=>{neu(p);schneide(p,null);if(p.n){p.m.remove(p.n);p.n.material.dispose();p.n=null;}scene.remove(p.m,p.b);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.66;
  function addTrophy(ch,sicht=true){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch);p.x=-2.9+i*.62;p.z=ice?-4.0:3.98;p.y=TABLE;p.s=TR_S;p.trophy=true;p.m.visible=p.b.visible=sicht;trophies.push(p);return p;}
  /* intro: Alle Figuren entstehen aus Draht, sanft: nur die geänderten (beim Zurücknehmen) */
  function setBoard(S,intro,sanft){
    const alt={};if(sanft)for(const p of pieces)alt[p.r+','+p.c]=p.ch;tweens.length=0;slow.t=0;slow.v=1;fin=false;dimT=0;raeumen();mark(null);pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];bild=0;rest=null;bew=[];
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);if(S.dreh&&S.dreh[r+','+c]!==undefined)p.ry=S.dreh[r+','+c];pieces.push(p);if(calm)continue;
      if(intro){const d=.12+(c+Math.abs(r-2.5)*1.2)*.07;schneide(p,0,0);wait(d).then(()=>{if(c%2===0)sfx('klick',{v:.4,x:p.x,r:.8+c*.05});return aufbauen(p,.72,{ab:0,tw:.9});});}
      else if(sanft&&alt[r+','+c]!==p.ch){schneide(p,0,1);aufbauen(p,.5);}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch);if(sanft)sfx('zug');wake();
  }
  /* Drahtgeflecht füllt sich von unten mit Material. ab: so hoch steht der Draht schon, tw: Verdrehung, die sich dabei löst, bg: Nachschwingen in Fahrtrichtung */
  async function aufbauen(p,d,{ab=1,tw=0,bg=null}={}){const id=neu(p);await tween(d,t=>{if(p.akt!==id)return;const q=Math.exp(-5*t)*Math.cos(t*d*24),w=Math.exp(-4*t)*Math.sin(t*d*30),v=ab<1?E.io(clamp((t-.36)/.64,0,1)):E.io(clamp((t-.12)/.88,0,1));schneide(p,v,lerp(ab,1,E.out(Math.min(1,t/.55))),tw*(ab<1?1-E.out(t):q),bg?bg.x*w:0,bg?bg.z*w:0);});if(p.akt===id)schneide(p,null);}
  /* Material schwindet von oben, das Drahtgeflecht bleibt stehen */
  async function abbauen(p,d,tw=0){const id=neu(p);await tween(d,t=>{if(p.akt===id)schneide(p,1-E.io(t),1,tw*Math.sin(t*Math.PI));});return p.akt===id;}
  /* Das stehende Drahtgeflecht federt nach */
  function schwingen(p,d,tw,b){const id=neu(p);return tween(d,t=>{if(p.akt!==id)return;const q=Math.pow(1-t,1.6),w=t*d*8.5;schneide(p,0,1,tw*q*Math.sin(w),b*q*Math.sin(w*.8+1),b*q*Math.cos(w*.7));});}

  /* ---------- Markierungen in den Farben des 2D-Bretts ---------- */
  const ALFA={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
  const markMat=(c,al,f)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uC:{value:new THREE.Color(c)}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),p=fwidth(d)*1.2;gl_FragColor=vec4(uC,${al}*(${f}));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  const MM={move:markMat('#000000','.42','smoothstep(.33+p,.33-p,d)'),hit:markMat('#c81e1e','.88','smoothstep(.94+p,.94-p,d)*smoothstep(.79-p,.79+p,d)'),sel:markMat('#f6f669','.80','1.'),last:markMat('#ffdc00','.34','1.')};
  const mg=new THREE.PlaneGeometry(.985,.985).rotateX(-Math.PI/2),marks=[];for(let i=0;i<N*N;i++){const m=new THREE.Mesh(mg,MM.move);m.visible=false;m.position.set(X(i%N),.003,Z(i/N|0));scene.add(m);marks.push(m);}
  let selP=null,zeigt=null;
  function mark(sel,moves=[],last=null,board=null){
    if(zeigt){zeigt.frei();zeigt=null;}marks.forEach(m=>m.visible=false);const on=(r,c,k)=>{const m=marks[r*N+c];m.material=MM[k];m.visible=true;m.renderOrder=k==='hit'||k==='move'?2:0;};
    if(last){on(last[0],last[1],'last');on(last[2],last[3],'last');}
    for(const m of moves)on(m[2],m[3],board[m[2]][m[3]]?'hit':'move');
    const alt=selP;selP=sel?at(sel[0],sel[1]):null;if(sel)on(sel[0],sel[1],'sel');if(alt&&alt!==selP){alt.float=0;netz(alt,false);}if(selP&&alt!==selP){selP.float=1;netz(selP,true);}wake();
  }

  /* ---------- Zeit ---------- */
  const tweens=[],slow={t:0,k:.2,v:1};let need=3;const wake=()=>{need=Math.max(need,3);};
  const tween=(d,f)=>new Promise(res=>{tweens.push({t:0,d:Math.max(.001,d),f,res});f(0);wake();}),wait=d=>tween(d,()=>{});

  /* ---------- Drahtgeflecht: Nachbilder, Wellen durchs Gitter, Netz über der gewählten Figur ---------- */
  const teile=[],draehte=[],wogen=[],weg=d=>{if(d.rk)bew.push(d.rk);d.rk=null;},teileM=M=>{const o={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()};M.decompose(o.p,o.q,o.s);return o;};
  function drahtbild(geo,mat,box,M){const m=new THREE.Mesh(geo,mat);m.matrixAutoUpdate=false;m.frustumCulled=false;m.renderOrder=3;if(M)m.matrix.copy(M);m.matrixWorldNeedsUpdate=true;scene.add(m);
    const g={m,box,a:0,lage(){return[...m.matrix.elements,g.a];},frei(){const i=draehte.indexOf(g);if(i<0)return;draehte.splice(i,1);weg(g);scene.remove(m);mat.dispose();}};draehte.push(g);return g;}
  /* Durchscheinendes Drahtbild an der jetzigen Stelle der Figur, das langsam vergeht */
  function nachbild(p,a,d,steigt=false){if(calm)return;const mat=drahtMat(p.ice?'w':'b',{misch:true}),g=drahtbild(set.draht[p.type],mat,set.voll[p.type].boundingBox,p.m.matrix),u=mat.uniforms,h=HEIGHT[p.type];
    if(p.d){u.uForm.value.copy(p.d.material.uniforms.uForm.value);u.uBieg.value.copy(p.d.material.uniforms.uBieg.value);}tween(d,t=>{g.a=a*(1-t);u.uA.value=g.a;if(steigt)u.uE.value.x=h*E.in(t);}).then(()=>g.frei());}
  /* Eine Welle läuft durch ein Drahtgitter über dem Brett. von: Anfangsradius, weit: Weg, hoch: Höhe */
  const GN=gitter(3,24,40);
  function welle(x,z,{von=.2,weit=4.4,hoch=.17,breit=.42,d=.8,a=1,dick=1.45,hebt=true}={}){if(calm)return;const mat=linienMat({farbe:FARBE.draht.w[0],rand:FARBE.draht.w[1],breite:dick,misch:true,welle:true,vor:.0009}),box=new THREE.Box3(new THREE.Vector3(-3,0,-3),new THREE.Vector3(3,hoch,3)),g=drahtbild(GN,mat,box,_m.makeTranslation(0,.012,0)),u=mat.uniforms,b=breit*2,w={x,z,r:von,b:breit,h:0};if(hebt)wogen.push(w);
    return tween(d,t=>{const r=von+weit*(1-Math.pow(1-t,1.7));g.a=a*(1-t*t);u.uA.value=g.a;u.uW.value.set(x,z,r,breit);w.r=r;w.h=u.uH.value=hoch*(1-t*.7);box.min.set(Math.max(-3,x-r-b),0,Math.max(-3,z-r-b));box.max.set(Math.min(3,x+r+b),hoch,Math.min(3,z+r+b));}).then(()=>{g.frei();if(hebt)wogen.splice(wogen.indexOf(w),1);});}
  const hub=(x,z)=>{let y=0;for(const w of wogen){const d=Math.hypot(x-w.x,z-w.z),u=(d-w.r)/w.b;y=Math.max(y,w.h*Math.exp(-u*u)*Math.min(1,d/.9));}return y;}; // so hoch hebt die Welle eine Figur
  function netz(p,an){const id=p.nid=(p.nid||0)+1,h=HEIGHT[p.type];if(an&&!p.n){p.n=new THREE.Mesh(set.draht[p.type],netzMat(p.ice));p.n.matrixAutoUpdate=false;p.m.add(p.n);p.nt=0;}if(!p.n)return;const a=p.nt,b=an?1:0;
    tween(calm?.01:an?.42:.18,t=>{if(p.nid!==id||!p.n)return;p.nt=lerp(a,b,E.io(t));p.n.material.uniforms.uE.value.y=p.nt*h;}).then(()=>{if(p.nid===id&&!an&&p.n){p.m.remove(p.n);p.n.material.dispose();p.n=null;}});}
  /* Fahrtrichtung aus Sicht der Figur, damit sich der Draht in die richtige Richtung biegt */
  function richtung(p,dx,dz,k){const l=Math.hypot(dx,dz)||1;v3.set(dx/l,0,dz/l).applyQuaternion(_q.setFromRotationMatrix(p.m.matrix).invert());return{x:v3.x*k,z:v3.z*k};}

  /* ---------- Einzelteile: Schnittebene, Explosionszeichnung, Drahtmodell ---------- */
  /* Hilfsgeometrie einer Schnittdarstellung: Rahmen der Schnittebene, Mittellinie, Werkzeugweg am Boden */
  const hilfe=(m,box,mat)=>{m.matrixAutoUpdate=false;m.frustumCulled=false;m.visible=false;scene.add(m);return{m,box:new THREE.Box3(new THREE.Vector3(...box[0]),new THREE.Vector3(...box[1])),mat,a:0,lage(){return m.visible?[...m.matrix.elements,this.a]:[0];}};};
  function hilfen(){const r=.60,e=.16,q=[];for(const[x,z]of[[1,1],[1,-1],[-1,-1],[-1,1]]){q.push(x*r,0,z*r,x*(r-e),0,z*r,x*r,0,z*r,x*r,0,z*(r-e));}
    const fl=new THREE.MeshBasicMaterial({color:FARBE.schnitt,side:THREE.DoubleSide,...ALFA}),li=linienMat({farbe:FARBE.schnitt,breite:1.7,misch:true}),eb=new THREE.Mesh(new THREE.PlaneGeometry(2*r,2*r).rotateX(-Math.PI/2),fl);eb.renderOrder=5;const l=strich(linien(q),li);l.renderOrder=6;l.matrixAutoUpdate=false;eb.add(l);
    const am=linienMat({farbe:FARBE.achse,breite:1.15,misch:true,art:2}),ac=strich(linien([0,0,0,0,1,0]),am);ac.renderOrder=5;
    const wm=linienMat({farbe:FARBE.schnitt,breite:1.6,misch:true,art:1}),wg=strich(linien([0,0,0,0,0,1]),wm);wg.renderOrder=4;
    const E1=hilfe(eb,[[-r,-.01,-r],[r,.01,r]]),A1=hilfe(ac,[[-.02,0,-.02],[.02,1,.02]]),W1=hilfe(wg,[[-.02,0,0],[.02,.01,1]]);
    E1.set=(M,y,a)=>{E1.a=a;fl.opacity=a*.16;li.uniforms.uA.value=a;eb.visible=a>.01;eb.matrix.copy(M).multiply(_m.makeTranslation(0,y,0));eb.matrixWorldNeedsUpdate=true;};
    A1.set=(M,y0,y1,a)=>{A1.a=a;am.uniforms.uA.value=a*.9;ac.visible=a>.01;ac.matrix.copy(M).multiply(_m.makeTranslation(0,y0,0)).multiply(_m.makeScale(1,Math.max(.01,y1-y0),1));ac.matrixWorldNeedsUpdate=true;};
    W1.set=(x0,z0,x1,z1,a)=>{W1.a=a;wm.uniforms.uA.value=a*.95;wg.visible=a>.01;const l=Math.hypot(x1-x0,z1-z0);wg.matrix.makeRotationY(Math.atan2(x1-x0,z1-z0)).setPosition(x0,.02,z0).multiply(_m.makeScale(1,1,l));wg.matrixWorldNeedsUpdate=true;};
    return{ebene:E1,achse:A1,weg:W1,alle:[E1,A1,W1]};}
  const hi=hilfen();
  function zerlegen(v,weite){
    neu(v);schneide(v,null);oblique();pose(v,v.x,v.y,v.z);const M=v.m.matrix.clone(),h=HEIGHT[v.type],G=set.teile[v.type],gap=weite/(G.length-1),a=teileM(M),D={v,M,h,a,b:a,bogen:0,liste:null,top:h};
    const setze=p=>{const e=E.io(p.weg);if(D.ziel&&p.weg>0)D.b=teileM(D.ziel.m.matrix);_o.lerpVectors(D.a.p,D.b.p,e);_o.y+=Math.sin(Math.PI*e)*D.bogen;_q.slerpQuaternions(D.a.q,D.b.q,e);_s.lerpVectors(D.a.s,D.b.s,e);p.m.matrix.compose(_o,_q,_s).multiply(_m.makeTranslation(0,p.off,0));p.m.matrixWorldNeedsUpdate=true;};
    D.liste=G.map((g,i)=>{const mat=flaeche(v.ice,true),u=mat.userData.u,k=kantenMat(v.ice),dm=drahtMat('s'),ds=schattenMat(u),m=new THREE.Mesh(g.g,mat),kl=strich(g.k,k),dl=strich(set.draht[v.type],dm);
      u.uHu.value=i%2?1:-1;m.customDepthMaterial=ds;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;for(const o of[m,kl,dl])o.matrixAutoUpdate=false;m.add(kl,dl);dl.visible=false;scene.add(m);
      const p={m,box:g.g.boundingBox,off:0,weg:0,voll:1,tw:0,lage(){return[...m.matrix.elements,this.voll,u.uLa.value,this.tw];},drehe(t){p.tw=t;dm.uniforms.uForm.value.x=t;},
        fest(t){p.voll=t;const y=t>=1?9:t<=0?-9:lerp(g.y0,g.y1,t);u.uEb.value.y=y;k.uniforms.uE.value.y=y;dl.visible=t<1;dm.uniforms.uE.value.set(clamp(y,g.y0,g.y1),g.y1+.001);m.castShadow=t>.05;},laser(y){u.uLa.value=y;},frei(){weg(p);scene.remove(m);mat.dispose();k.dispose();dm.dispose();ds.dispose();}};
      setze(p);teile.push(p);return p;});
    weg(v);pieces=pieces.filter(q=>q!==v);kill(v);
    /* t von 0 bis 1: Die Schnittebene fährt von oben nach unten, über jedem Schnitt hebt sich alles um einen Spalt */
    D.schnitt=t=>{const y=lerp(h+.10,-.42,t),an=clamp(t*9,0,1)*clamp((y+.10)*9,0,1);let o=.10*E.out(clamp((.05-y)/.40,0,1));D.liste.forEach((p,i)=>{if(i&&!p.los&&y<G[i].y0){p.los=true;sfx('klack',{v:.42,r:1.18-.07*(G.length-i),x:v.x});}if(i)o+=gap*E.back(clamp((G[i].y0-y)/.40,0,1));p.off=o;p.laser(y>-.05?y:99);setze(p);});hi.ebene.set(M,y,an);D.top=h+o;hi.achse.set(M,-.06,D.top+.24*clamp(t*5,0,1),clamp(t*6,0,1));};
    D.setze=setze;D.frei=()=>{for(const p of D.liste)p.frei();for(const p of D.liste){const i=teile.indexOf(p);if(i>=0)teile.splice(i,1);}};return D;
  }
  function raeumen(){for(const p of teile.splice(0))p.frei();for(const g of draehte.slice())g.frei();wogen.length=0;zeigt=null;for(const q of hi.alle){q.m.visible=false;q.a=0;}trichter.zu();if(sogAus){sogAus(.2);sogAus=null;}}
  /* Teile fliegen als verdrehtes Drahtgeflecht auf die Ablage und werden dort wieder zusammengesetzt */
  async function ablegen(D,ziel){
    oblique();pose(ziel,ziel.x,ziel.y,ziel.z);D.ziel=ziel;D.bogen=1.0;const off=D.liste.map(p=>p.off),x=ziel.x;tween(.22,t=>hi.achse.set(D.M,-.06,D.top+.24,1-t));
    await Promise.all(D.liste.map(async(p,i)=>{await wait(i*.032);await tween(.13,t=>p.fest(1-t));await tween(.48,t=>{p.weg=t;p.off=off[i]*(1-E.io(t));p.drehe(Math.sin(t*Math.PI)*(i%2?1:-1));D.setze(p);});sfx('klick',{v:.3,r:.82+i*.08,x});}));
    schneide(ziel,0,1);ziel.m.visible=ziel.b.visible=true;D.frei();await aufbauen(ziel,.42);
  }

  /* ---------- Zug-Ablauf: Was sich bewegt, ist Draht. Was steht, ist fest. ---------- */
  async function animateMove(m,cap,promo){
    const p=at(m[0],m[1]),v=at(m[2],m[3]);if(!p)return;mark(null,[],m);
    const x0=p.x,z0=p.z,x1=X(m[3]),z1=Z(m[2]),d=Math.hypot(x1-x0,z1-z0),big=!!v&&v.type==='K';p.r=p.c=-1;const go=t=>{p.x=lerp(x0,x1,t);p.z=lerp(z0,z1,t);};
    if(big)await koenig(p,v,x0,z0,x1,z1,d,go,m);else if(v)await schlagen(p,v,cap,x0,z0,x1,z1,d,go);else await ziehen(p,x0,z0,x1,z1,d,go);
    put(p,m[2],m[3]);if(promo)await umbauen(p,promo);if(big)await ende(p.ice);
  }
  const HAUCH=.05; // so wenig neigt sich der Draht in Fahrtrichtung: Die Figur behält ihre Form
  async function ziehen(p,x0,z0,x1,z1,d,go){
    const N=p.type==='N',h=N?.20:.15+.03*d,fahrt=N?.42:.19+.05*d,hoch=N?.85:0,K=N?3:Math.min(3,1+Math.round(d*.7)),da=()=>{p.x=x1;p.z=z1;p.y=0;sfx('zug');};
    if(calm){await tween(.12,t=>{p.y=h*E.out(t);});await tween(fahrt,t=>go(E.io(t)));await tween(.09,t=>{p.y=h*(1-E.in(t));});da();return;}
    // Figur löst sich in Draht auf, gleitet mit Nachbildern zum Ziel und füllt sich dort wieder
    abbauen(p,.15);await tween(.15,t=>{p.y=h*E.out(t);});const id=neu(p),b=richtung(p,x1-x0,z1-z0,HAUCH);schneide(p,0,1);nachbild(p,.7,.5,true);let n=0;
    await tween(fahrt,t=>{go(N?E.weich(t):E.io(t));p.y=h+4*t*(1-t)*hoch;const f=-Math.sin(t*TAU);if(p.akt===id)schneide(p,0,1,0,b.x*f,b.z*f);if(t>(n+1)/(K+1)&&n<K){n++;nachbild(p,.5,.38);}});
    await tween(.07,t=>{p.y=h*(1-E.in(t));});da();welle(x1,z1,{von:.25,weit:1.05,hoch:.09,breit:.20,d:.46,a:.8,dick:1.2,hebt:false});aufbauen(p,.40,{bg:b});
  }
  let dim=0,dimT=0,fin=false,finT=0,finA=0,sogAus=null;
  /* Angreifer wird zu Draht und fährt bis vor das Feld */
  async function anfahrt(p,x0,z0,x1,z1,d,go,h,halt){
    const N=p.type==='N';tween(.12,t=>hi.weg.set(x0,z0,x1,z1,t));if(!calm)abbauen(p,.14).then(ok=>ok&&nachbild(p,.8,.6,true));
    if(N)await tween(.36,t=>{const e=E.weich(t);go(halt*e);p.y=h*e+Math.sin(Math.PI*t)*.5;});else{await tween(.14,t=>{p.y=h*E.out(t);});await tween(.14+.045*d,t=>go(halt*E.io(t)));}if(!calm)schwingen(p,1.2,0,.03);
  }
  async function schlagen(p,v,cap,x0,z0,x1,z1,d,go){
    const N=p.type==='N',h=N?.62:.30,D=zerlegen(v,.32+.46*HEIGHT[v.type]),b=calm?null:richtung(p,x1-x0,z1-z0,HAUCH);
    // Während der Angreifer anfährt, läuft die Schnittebene durch die gegnerische Figur
    sfx('schnitt',{x:v.x,v:.62,r:v.ice?1.06:.94});if(opt.buzz)opt.buzz([14,50,14,50,14]);await Promise.all([anfahrt(p,x0,z0,x1,z1,d,go,h,clamp(1-.92/d,.04,1)),tween(calm?.2:.42,t=>D.schnitt(t))]);await wait(calm?.05:.18);
    ablegen(D,addTrophy(cap,false));
    const xa=p.x,za=p.z;await wait(.05);await tween(.19,t=>{const q=E.io(t);p.x=lerp(xa,x1,q);p.z=lerp(za,z1,q);p.y=N?h*(1-t*t)+Math.sin(Math.PI*t)*.12:h*(1-E.in(t));hi.weg.set(x0,z0,x1,z1,1-t);});hi.weg.set(x0,z0,x1,z1,0);p.x=x1;p.z=z1;p.y=0;sfx('schlag');
    if(!calm)aufbauen(p,.44,{bg:b});welle(x1,z1);
  }

  /* ---------- Königsschlag: Das Brett wird zum Drahtgitter, gibt unter dem König nach und zieht ihn und seine Figuren in die Tiefe ---------- */
  const TIEFE=3,nah=(x,z)=>(a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z),fort=p=>{weg(p);pieces=pieces.filter(q=>q!==p);kill(p);};
  /* Figur rutscht als Drahtgeflecht in den Trichter, dreht sich dabei nach innen ein, wird kleiner und verschwindet im Dunkeln */
  async function sturz(p,d){
    const dx=p.x-T.x,dz=p.z-T.y,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx),y=p.ry;abbauen(p,.28);let f=null;
    await tween(d,t=>{const e=t*t*(1.6-.6*t),q=r*(1-e),w=a+3.4*Math.pow(e,6);p.x=clamp(T.x+q*Math.cos(w),-2.8,2.8);p.z=clamp(T.y+q*Math.sin(w),-2.8,2.8);p.ry=y+4.5*e*e;const u=clamp(trG(p.x,p.z,T.x,T.y)*T.z/TIEFE,0,1);p.s=lerp(1,.16,Math.pow(u,1.3));
      if(p.d){const m=p.d.material.uniforms;if(!f)f=[m.uC.value.clone(),m.uR.value.clone()];const k=1-.94*u*u;m.uC.value.copy(f[0]).multiplyScalar(k);m.uR.value.copy(f[1]).multiplyScalar(k);}});
    fort(p);
  }
  /* So hoch kann eine Figur der Höhe h schweben, ohne oben aus dem Bild zu ragen – gerechnet für die Kamera am Ende ihrer Bewegung */
  function platz(x,z,h,y){const c=camera.clone(),el=Math.min(cam.elT,.95),q=Math.max(0,el-BLICK);place(c,cam.az,el,cam.fit*cam.zoomT*1.12);c.setViewOffset(W,H,0,cam.offY,W,H);c.updateMatrixWorld();for(;y>1.05;y-=.05){v3.set(x+ob.x*h*Math.sin(q),y+h*Math.cos(q),z+ob.z*h*Math.sin(q)).project(c);if(v3.y<.95)break;}return y;}
  async function koenig(p,v,x0,z0,x1,z1,d,go,zug){
    const b=calm?null:richtung(p,x1-x0,z1-z0,HAUCH),L=pieces.filter(q=>q.ice===v.ice&&q!==v).sort(nah(x1,z1));if(opt.leise)opt.leise(true);
    if(calm){sfx('king');await Promise.all([anfahrt(p,x0,z0,x1,z1,d,go,.4,clamp(1-.92/d,.04,1)),abbauen(v,.4)]);fort(v);const xa=p.x,za=p.z;await tween(.2,t=>{p.x=lerp(xa,x1,t);p.z=lerp(za,z1,t);p.y=.4*(1-t);hi.weg.set(x0,z0,x1,z1,1-t);});hi.weg.set(x0,z0,x1,z1,0);for(const q of L)abbauen(q,.4);return;}
    // Der Angreifer steigt als Drahtmodell auf und schwebt über den König
    sogAus=sfx('sog')||null;const HO=platz(x1,z1,HEIGHT[p.type],2.25);let zu=false;dimT=.08;p.frei=v.opfer=true;for(const q of L)q.opfer=true;const schweben=()=>tween(1.1,t=>{if(!zu)p.y=HO+.05*(1-Math.cos(t*TAU));}).then(()=>{if(!zu)schweben();});abbauen(p,.16).then(ok=>ok&&nachbild(p,.9,.6,true));
    const flug=tween(.62,t=>{go(E.io(t));p.y=HO*E.io(Math.min(1,t*1.25));}).then(()=>{schweben();schwingen(p,2.4,0,.03);});await wait(.30);
    // Das Drahtgitter erscheint, das Feld unter dem König gibt nach
    fin=true;finT=0;finA=cam.azT;trichter.auf(x1,z1);mark(null);tween(.40,t=>trichter.netz(E.io(t)));const y=v.ry;
    await tween(.60,t=>{T.z=.70*E.io(t);T.w=.4*t*t;v.ry=y+.5*t*t*t;v.x=x1+Math.sin(t*46)*.018*t;});v.x=x1;
    // Der König stürzt, seine Figuren rutschen hinterher
    const alle=[tween(.85,t=>{T.z=lerp(.70,TIEFE,E.io(t));T.w=lerp(.4,2.4,E.io(t));}),sturz(v,1),flug];
    L.forEach((q,i)=>alle.push(wait(.34+i*.085).then(()=>sturz(q,.66+.07*Math.hypot(q.x-x1,q.z-z1))).then(()=>sfx('klick',{v:.5,r:.86-i*.035,x:x1}))));
    await Promise.all(alle);
    // Das Brett schnappt zu, der Angreifer schlägt auf dem leeren Feld ein
    const BU=.30;zu=true;if(sogAus){sogAus(.30);sogAus=null;}tween(.26,t=>{T.z=lerp(TIEFE,-BU,E.in(t));T.w=2.4*(1-t);});const ya=p.y;await tween(.20,t=>{p.y=lerp(ya,HO+.35,E.out(t));});await tween(.15,t=>{p.y=lerp(HO+.35,BU,t*t);});
    p.y=0;p.frei=false;sfx('king',{x:x1});if(opt.buzz)opt.buzz([40,40,90]);dimT=0;aufbauen(p,.44,{bg:b});[0,.17,.36].forEach((w,i)=>wait(w).then(()=>welle(x1,z1,{hoch:.50-.14*i,breit:.60,weit:7,d:1.4,dick:1.6})));
    await tween(.85,t=>{const w=t*13;T.z=-BU*Math.exp(-5.5*t)*(Math.cos(w)-1.25*Math.sin(w))*(1-t*t);trichter.netz(1-E.io(t));});trichter.zu();mark(null,[],zug);
  }
  /* Partie vorbei: Über die Sieger läuft der Reihe nach ein Drahtnetz */
  async function ende(sieger){
    if(!fin){fin=true;finT=0;finA=cam.azT;}if(!calm)pieces.filter(p=>p.ice===sieger).sort(nah(0,0)).forEach((p,i)=>wait(.05+i*.09).then(()=>{netz(p,true);return wait(.62);}).then(()=>netz(p,false)));await wait(.5);
  }
  /* Bauer am Ziel: Das Drahtgeflecht des Bauern verdreht sich, wächst zur Dame und füllt sich mit Material */
  async function umbauen(p,ch){
    wait(.27).then(()=>sfx('promote',{x:p.x}));const id=neu(p);await tween(.32,t=>{if(p.akt===id)schneide(p,1-E.io(t),1,1.8*E.in(t));});const q=makePiece(ch),a=HEIGHT[p.type]/HEIGHT[q.type];put(q,p.r,p.c);weg(p);pieces=pieces.filter(x=>x!==p);kill(p);pieces.push(q);
    const iq=neu(q);await tween(.66,t=>{if(q.akt===iq)schneide(q,E.io(clamp((t-.40)/.60,0,1)),lerp(a,1,E.io(Math.min(1,t/.5))),1.8*(1-E.out(t)));});if(q.akt===iq)schneide(q,null);welle(q.x,q.z,{weit:1.8,hoch:.12,breit:.28,d:.6,hebt:false});
  }
  /* Tipp: Ein Drahtbild der Figur macht den vorgeschlagenen Zug vor */
  async function zeigen(m){const p=at(m[0],m[1]);if(!p)return;const h=HEIGHT[p.type],mat=drahtMat('t',{misch:true}),g=drahtbild(set.draht[p.type],mat,set.voll[p.type].boundingBox,p.m.matrix),u=mat.uniforms,q={type:p.type,k:1,s:1,rx:0,ry:p.ry,rz:0,m:g.m,b:{position:new THREE.Vector3()}},x0=X(m[1]),z0=Z(m[0]),x1=X(m[3]),z1=Z(m[2]),hoch=p.type==='N'?.8:.12,da=()=>draehte.includes(g);zeigt=g;
    for(let i=0;i<3&&da();i++){await tween(.72,t=>{if(!da())return;const e=calm?1:E.io(t);pose(q,lerp(x0,x1,e),.04+4*e*(1-e)*hoch,lerp(z0,z1,e));g.a=Math.min(1,t*5)*.95;u.uA.value=g.a;u.uE.value.set(-99,99);});if(i<2){await wait(.34);await tween(.26,t=>{if(!da())return;g.a=.95*(1-t);u.uA.value=g.a;u.uE.value.x=h*t;});}}
  }
  /* Vorführung auf dem Startbild: Eine Welle läuft durch das Brett, die Figuren werden zu Draht und wieder fest */
  let schauN=0;
  function schau(){const k=schauN++%3,weite=k===1?p=>Math.hypot(p.x,p.z)/3.6:k===0?p=>(p.x+3)/6:p=>(3-p.z)/6;
    if(k===1)welle(0,0,{hoch:.34,breit:.5,weit:5.4,d:1.7,a:1});else welle(k===0?-60:0,k===0?0:60,{von:56.4,weit:7.2,hoch:.34,breit:.5,d:1.8,a:1});
    for(const p of pieces.slice()){const w=Math.max(0,weite(p));wait(.12+w*.85).then(()=>abbauen(p,.40)).then(ok=>ok&&schwingen(p,.62,.25,.05)).then(()=>{if(pieces.includes(p)&&p.schnitt&&p.schnitt.voll===0)return aufbauen(p,.62);});}
  }

  /* ---------- Kamera ---------- */
  const cam={az:0,azT:0,el:1,elT:1,zoom:1,zoomT:1,fz:0,fit:14,home:1,side:0,offY:0,fov:24,uhr:true};
  let W=1,H=1,menu=true,pads={t:90,b:90},level=0,mb=1; // mb: 1 = Startbild, 0 = Spiel
  const VIEWS=[[1.2,1.08],[1.48,1.48],[.86,.72]];let view=0;try{view=clamp(+localStorage.getItem('ms3d-view')||0,0,2);}catch(e){}
  const HERO={t:[0,.1,.1],d:40,el:.72,fov:20,az:-.22,x:0,y:0};
  function place(c,az,el,d,x=0,y=0,z=0){c.position.set(x+Math.sin(az)*Math.cos(el)*d,y+Math.sin(el)*d,z+Math.cos(az)*Math.cos(el)*d);c.lookAt(x,y,z);}
  /* Startbild: ganzes Brett so groß wie möglich in den freien Platz neben bzw. über den Knöpfen setzen */
  function fitHero(){
    const wide=W>H&&W>=540,x0=wide?(pads.mr||W*.4)+W*.01:0,x1=W,y0=wide?H*.03:(pads.mt||H*.15),y1=wide?H*.97:H-(pads.m||H*.42),aw=(x1-x0)*(wide?.95:.965),ah=(y1-y0)*.95;HERO.az=wide?-.34:-.22;let best=1e9,b=null;
    camera.fov=HERO.fov;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const box=(el,d)=>{place(camera,HERO.az,el,d,...HERO.t);camera.updateMatrixWorld();let a=9,c=-9,e=9,f=-9;for(const x of[-3.22,3.22])for(const[y,z]of[[0,3.22],[-.42,3.22],[0,-3.22],[1.45,-2.5],[1.45,2.5]]){v3.set(y>1?x*.72:x,y,z).project(camera);a=Math.min(a,v3.x);c=Math.max(c,v3.x);e=Math.min(e,-v3.y);f=Math.max(f,-v3.y);}return[(a+1)/2*W,(c+1)/2*W,(e+1)/2*H,(f+1)/2*H];};
    for(const el of[.46,.54,.62,.70,.78,.86]){let lo=12,hi=160;for(let i=0;i<20;i++){const d=(lo+hi)/2,q=box(el,d);if(q[1]-q[0]>aw||q[3]-q[2]>ah)lo=d;else hi=d;}const w=hi*(1+Math.abs(el-.74)*.8);if(w<best){best=w;b=[el,hi];}}
    HERO.el=b[0];HERO.d=b[1];const q=box(b[0],b[1]);HERO.x=(q[0]+q[1])/2-(x0+x1)/2;HERO.y=(q[2]+q[3])/2-(y0+y1)/2;
  }
  function fitCam(){
    fitHero();
    const port=H>W;cam.fov=port?17:22;cam.home=VIEWS[view][port?0:1];camera.fov=cam.fov;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const T=pads.t,B=pads.b,av=Math.max(.3,1-(T+B)/H);let lo=7,hi=90,y0,y1;
    for(let i=0;i<22;i++){const d=(lo+hi)/2;place(camera,0,cam.home,d);camera.updateMatrixWorld();let mx=0;y0=9;y1=-9;
      for(const x of[-3.23,3.23])for(const[y,z]of[[0,3.23],[0,-3.23],[1.4,-3.0],[-.6,4.3],[.1,-4.2]]){v3.set(x,y,z).project(camera);mx=Math.max(mx,Math.abs(v3.x));y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y);}
      if(mx>.99||(y1-y0)/2>av)lo=d;else hi=d;}
    cam.fit=hi;const cy=(y0+y1)/2,want=(B-T)/H-(port?Math.max(0,av-(y1-y0)/2)*.5:0);cam.offY=(want-cy)*H/2;
    cam.uhr=!port;cam.uz=-5.6;if(port)for(const z of[-5.6,-5.45,-5.3,-5.15]){v3.set(0,TABLE+1.16,z-.5).project(camera);if((1-v3.y)/2*H-cam.offY>T-13){cam.uhr=true;cam.uz=z;break;}}wake(); // Uhr so weit zum Brett rücken, dass sie frei unter der Schrift steht, sonst weglassen
  }
  const vo={x:0,y:0};let pv=[0,0,0,0,0,0,0],still=0,mt=0;
  function updateCam(dt){
    if(fin&&!calm&&finT<14){finT+=dt;cam.azT=finA+Math.sin(finT*.6)*.18*Math.exp(-finT*.16);}const f=1-Math.exp(-dt*(fin?2.2:5)),g=1-Math.exp(-dt*3.2);cam.fz+=((fin&&!calm?1:0)-cam.fz)*f;if(!fin&&cam.fz<4e-4)cam.fz=0;
    cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT+(fin&&!calm?Math.min(0,.95-cam.elT):0)-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;if(!fin){if(Math.abs(cam.azT-cam.az)<6e-4)cam.az=cam.azT;if(Math.abs(cam.elT-cam.el)<6e-4)cam.el=cam.elT;if(Math.abs(cam.zoomT-cam.zoom)<6e-4)cam.zoom=cam.zoomT;} // unsichtbaren Rest der Bewegung abschneiden, damit das Bild früher ganz scharf wird
    const rt=cam.side+Math.round((rigA-cam.side)/TAU)*TAU;rigA+=(rt-rigA)*g;if(Math.abs(rt-rigA)<6e-4)rigA=rt;rig.rotation.y=rigA;scene.environmentRotation.y=rigA;
    mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);if(menu)mt+=dt;const e=mb*mb*(3-2*mb),L=(a,b)=>lerp(a,b,e),ein=calm||mt>2.6?0:Math.exp(-mt*2.4); // Startbild: kurze Bewegung, dann ruhig und scharf
    const ga=e>0?Math.atan2(Math.sin(cam.az),Math.cos(cam.az)):cam.az,hd=HERO.d*(1+ein*.05),d=Math.exp(L(Math.log(cam.fit*cam.zoom*(1+.12*cam.fz)),Math.log(hd)));
    camera.fov=L(cam.fov,HERO.fov);place(camera,L(ga,HERO.az+ein*.12),Math.max(.1,L(cam.el,HERO.el)),d,L(0,HERO.t[0]),L(0,HERO.t[1]),L(0,HERO.t[2]));
    vo.x=HERO.x*e;vo.y=L(cam.offY,HERO.y);camera.setViewOffset(W,H,vo.x,vo.y,W,H);
    clock.g.visible=e<.96&&cam.uhr;const pt=H>W;clock.g.position.set(pt?0:pads.links?-5.2:5.7,TABLE,(pt?cam.uz:pads.links?2.1:0)-e*24);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const nv=[camera.position.x,camera.position.y,camera.position.z,camera.rotation.x,camera.rotation.y,camera.rotation.z,camera.fov];still=Math.max(...nv.map((v,i)=>Math.abs(v-pv[i])));pv=nv;
  }
  function setSide(b,snap){const base=b?Math.PI:0;cam.azT=base+Math.round((cam.az-base)/TAU)*TAU;cam.side=base;if(snap){cam.az=cam.azT;rigA=base;}wake();}
  function nextView(){const off=Math.abs(cam.elT-cam.home)>.04||Math.abs(cam.zoomT-1)>.04||Math.abs(cam.azT-cam.az)>.04||Math.abs(((cam.az-cam.side)%TAU))>.06;if(!off){view=(view+1)%3;try{localStorage.setItem('ms3d-view',view);}catch(e){}fitCam();}resetView();return view;}
  function resetView(){fin=false;setSide(cam.side>1);cam.elT=cam.home;cam.zoomT=1;}

  /* ---------- Bedienung: Tippen, Drehen, Zoomen ---------- */
  const ptr=new Map();let moved=0,pinch=0,multi=false;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const BREIT={P:.22,R:.32,N:.36,Q:.33,K:.27}; // halbe Breite des Oberteils
  /* Liefert das Feld unter dem Finger und die Figur, der er am nächsten ist (gemessen an ihrer sichtbaren Mitte) */
  function pick(px,py){
    camera.updateMatrixWorld();ray.setFromCamera(new THREE.Vector2(px/W*2-1,1-py/H*2),camera);
    let sq=null,sd=9;if(ray.ray.intersectPlane(plane,v3)){const c=Math.floor(v3.x+N/2),r=Math.floor(v3.z+N/2);if(r>=0&&r<N&&c>=0&&c<N){sq=[r,c];sd=2*Math.max(Math.abs(v3.x-X(c)),Math.abs(v3.z-Z(r)));}}
    const bx=new THREE.Box3(),hp=new THREE.Vector3(),lr=new THREE.Ray(),im=new THREE.Matrix4(),pt=(p,x,y,z)=>{v3.set(x,y,z).applyMatrix4(p.m.matrix).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];};
    let vorn=null,nah=1e9;for(const p of pieces){im.copy(p.m.matrix).invert();lr.copy(ray.ray).applyMatrix4(im);
      for(const[w,y0,y1]of[[FOOT[p.type],0,.26],[BREIT[p.type],.26,HEIGHT[p.type]]]){bx.min.set(-w,y0,-w);bx.max.set(w,y1,w);if(lr.intersectBox(bx,hp)){const q=hp.distanceTo(lr.origin);if(q<nah){nah=q;vorn=p;}}}}
    let pc=null,pd=1.2;for(const p of pieces){const h=HEIGHT[p.type],[bxx,by]=pt(p,0,0,0),[tx,ty]=pt(p,0,h,0),k=Math.hypot(tx-bxx,ty-by)/(h*Math.cos(ob.tilt>0?BLICK:Math.min(BLICK,cam.el))),r=FOOT[p.type]*k,s=Math.hypot((px-(bxx+tx)/2)/(r*1.12),(py-(by+ty)/2)/(Math.abs(by-ty)/2+r*.45))*(p===vorn?.72:1);
      if(s<pd){pd=s;pc=[p.r,p.c];}}
    return{sq,pc,sd,pd};
  }
  canvas.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch(_){}if(ptr.size===1){moved=0;multi=false;}else{multi=true;pinch=0;}});
  canvas.addEventListener('pointermove',e=>{const q=ptr.get(e.pointerId);if(!q)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;if(menu)return;
    if(ptr.size===1&&!multi){moved+=Math.hypot(dx,dy);if(moved>9){cam.azT-=dx/W*3.2*(W>H?1.4:1);cam.elT=clamp(cam.elT+dy/H*2.6,.3,1.5);fin=false;wake();}}
    else if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)cam.zoomT=clamp(cam.zoomT*pinch/d,.4,1.5);pinch=d;wake();}});
  const up=e=>{const had=ptr.delete(e.pointerId);if(had&&e.type==='pointerup'&&!ptr.size&&!multi&&moved<=9&&!menu&&opt.onTap){const b=canvas.getBoundingClientRect();opt.onTap(pick(e.clientX-b.left,e.clientY-b.top));}};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(!menu){cam.zoomT=clamp(cam.zoomT*Math.exp(e.deltaY*.001),.4,1.5);wake();}},{passive:false});

  /* ---------- Bild ---------- */
  // Zurück aus einer anderen App: neu zeichnen, bei Bedarf Licht und Zwischenbilder neu aufbauen
  for(const e of['visibilitychange','pageshow','focus'])addEventListener(e,()=>wake(),true);
  canvas.addEventListener('webglcontextrestored',()=>{licht();clock.anzeige();renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;try{post=new Post(renderer);}catch(e){post=null;level=3;}build();});
  let post=null,dprNow=1,dMax=3;try{post=new Post(renderer);uMaske.value=1;}catch(e){post=null;scene.environment=null;scene.add(new THREE.HemisphereLight(0xffffff,0x9aa8a0,1.25));} // sehr alte Geräte: einfacheres Licht
  function build(){
    const q=QUAL[level];dprNow=Math.min(window.devicePixelRatio||1,post?dMax:2,Math.sqrt(4.2e6/(W*H)));renderer.setPixelRatio(dprNow);uPx.value=dprNow;renderer.setSize(W,H,false);const w=Math.round(W*dprNow),h=Math.round(H*dprNow);
    if(sun.shadow.mapSize.x!==q.map){sun.shadow.mapSize.set(q.map,q.map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}sun.shadow.radius=q.taps;
    if(post)post.size(w,h,{s:Math.min(1,q.s/dprNow),msaa:q.msaa});
    bild=0;rest=null;bew=[];wake();
  }
  function resize(){const b=canvas.parentElement.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);fitCam();build();}
  const werte=()=>{const e=mb*mb*(3-2*mb);return{exp:1-dim,glow:.20,vig:lerp(.18,.32,e),ao:lerp(.62,.55,e),kon:1,px:[1/W,1/H],pr:(t=>[t*H/W,t])(1/Math.tan(camera.fov*Math.PI/360))};};
  function render(){
    renderer.shadowMap.needsUpdate=true;sun.shadow.radius=QUAL[level].taps;
    if(!post){renderer.toneMappingExposure=1-dim;renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
    uPx.value=dprNow*Math.min(1,QUAL[level].s/dprNow);post.render(scene,camera,werte());uPx.value=dprNow;
  }
  /* Steht alles still, wird das Bild in voller Auflösung mehrfach leicht versetzt gezeichnet und gemittelt: glatte Kanten, weiche Schatten */
  const taste=(i,x=0,y=0,w=W,h=H)=>{sun.shadow.radius=Math.max(9,QUAL[level].taps)+(i*.618034)%1*.98;camera.setViewOffset(W,H,vo.x+x+(halton(i%64+1,2)-.5)/dprNow,vo.y+y+(halton(i%64+1,3)-.5)/dprNow,w,h);uBild.value.set(w,h);},ruhig=()=>{camera.setViewOffset(W,H,vo.x,vo.y,W,H);uBild.value.set(W,H);};
  function standbild(raw){
    const n=QUAL[level].n;if(bild>2&&raw>.18&&dMax>1.7){dMax=Math.max(1.7,Math.min(dMax,dprNow)*.78);build();return;}
    const i=bild,p=werte();if(!i)merken();renderer.shadowMap.needsUpdate=!i;taste(i);
    post.sample(scene,camera,i,p,null,!i);bild++;restN++;if(bild>=4)post.zeige(p);ruhig();
  }
  /* Zieht nur eine Figur, wird nur ihr Bereich neu gezeichnet – dafür auch in Bewegung in voller Schärfe */
  const sonne=new THREE.Vector3(),dazu=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
  const punkt=(r,x,y,z)=>{v3.set(x,y,z).project(camera);const a=(v3.x+1)/2*W,b=(1-v3.y)/2*H;r[0]=Math.min(r[0],a);r[1]=Math.min(r[1],b);r[2]=Math.max(r[2],a);r[3]=Math.max(r[3],b);};
  const kiste=(M,x0,y0,z0,x1,y1,z1,g)=>{const r=[1e9,1e9,-1e9,-1e9];for(let i=0;i<8;i++){v3.set(i&1?x1:x0,i&2?y1:y0,i&4?z1:z0).applyMatrix4(M);const{x,y,z}=v3,k=(y-g)/sonne.y;punkt(r,x,y,z);punkt(r,x-sonne.x*k,g,z-sonne.z*k);}return r;}; // samt Schatten
  const bereich=p=>{if(!p.b){const a=p.box.min,b=p.box.max,r=kiste(p.m.matrix,a.x,a.y,a.z,b.x,b.y,b.z,0);return[r[0]-8,r[1]-8,r[2]+8,r[3]+8];}
    const a=set.voll[p.type].boundingBox.min,b=set.voll[p.type].boundingBox.max,r=kiste(p.m.matrix,a.x,a.y,a.z,b.x,b.y,b.z,p.trophy?TABLE:0),q=p.b.position,w=.9*p.s;for(const x of[-w,w])for(const z of[-w,w])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-8,r[1]-8,r[2]+8,r[3]+8];};
  const lage=p=>p.lage?p.lage():[p.x,p.y,p.z,p.rx,p.ry,p.rz,p.s,p.lift,p.m.visible?1:0,p.schnitt?p.schnitt.voll:2,p.schnitt?p.schnitt.draht:0,p.schnitt?p.schnitt.form:0,p.nt||0,p.hub||0],dinge=()=>[...pieces,...trophies,...teile,...draehte,...hi.alle],mk=m=>m.visible?m.material.id:0,feld=m=>{const r=[1e9,1e9,-1e9,-1e9],q=m.position;for(const x of[-.5,.5])for(const z of[-.5,.5])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-3,r[1]-3,r[2]+3,r[3]+3];};
  const uhrR=()=>{const r=kiste(clock.g.matrixWorld,-1.75,0,-1.1,1.75,1.5,1.1,TABLE);return[r[0]-14,r[1]-14,r[2]+14,r[3]+14];};
  let uhrNeu=false;
  function merken(){uhrNeu=false;camera.updateMatrixWorld();sonne.copy(sun.position).applyAxisAngle(ax.set(0,1,0),rigA).normalize();oblique();for(const p of dinge()){p.rk=p.m.visible?bereich(p):null;p.lg=lage(p);}for(const m of marks)m.k0=mk(m);clock.k0=clock.but.w.position.y+'|'+clock.sec;}
  function vergleichen(){for(const p of dinge()){const l=lage(p);if(!p.lg||l.length!==p.lg.length||l.some((v,i)=>Math.abs(v-p.lg[i])>1e-4)){const n=p.m.visible?bereich(p):null,z=dazu(p.rk,n);if(z)bew.push(z);p.rk=n;p.lg=l;}}
    for(const m of marks)if(mk(m)!==m.k0){m.k0=mk(m);bew.push(feld(m));}const u=clock.but.w.position.y+'|'+clock.sec;if(u!==clock.k0){clock.k0=u;uhrNeu=false;if(clock.g.visible)bew.push(uhrR());}}
  const teilbar=()=>post&&bild>=2&&(mb===0||mb===1)&&still<2e-5&&Math.abs(dim)<.002&&!fin;
  function ausschnitt(R,neu,mal,schatten=neu){
    const D=dprNow,x0=Math.max(0,Math.floor(R[0]*D)),y0=Math.max(0,Math.floor(R[1]*D)),x1=Math.min(Math.round(W*D),Math.ceil(R[2]*D)),y1=Math.min(Math.round(H*D),Math.ceil(R[3]*D)),w=x1-x0,h=y1-y0;if(w<4||h<4)return;
    const p=werte(),k=mal||clamp(Math.floor(QUAL[level].mp/(w*h)),1,6);renderer.shadowMap.needsUpdate=schatten;
    for(let i=0;i<k;i++){taste(zz,x0/D,y0/D,w/D,h/D);post.sample(scene,camera,zz,p,[x0,Math.round(H*D)-y1,w,h],neu&&!i);zz++;}ruhig();
  }
  const groesse=R=>Math.max(0,Math.min(W,R[2])-Math.max(0,R[0]))*Math.max(0,Math.min(H,R[3])-Math.max(0,R[1]))*dprNow*dprNow;
  /* Viele kleine veränderte Bereiche zu höchstens drei zusammenfassen, sodass möglichst wenig Fläche neu gezeichnet wird */
  function buendeln(L){L=L.filter(R=>groesse(R)>0);for(;;){let a=-1,b=-1,k=1e12;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const z=groesse(dazu(L[i],L[j]))-groesse(L[i])-groesse(L[j]);if(z<k){k=z;a=i;b=j;}}if(a<0||(k>1.2e5&&L.length<4))return L;const z=dazu(L[a],L[b]);L.splice(b,1);L[a]=z;}}
  function malen(){ // nach jedem Schritt: Teilbilder, wenn möglich, sonst das ganze Bild
    const ganz=()=>{bild=0;rest=null;bew=[];render();};if(!teilbar()){ganz();return;}
    vergleichen();const mp=QUAL[level].mp,B=buendeln(bew);bew=[];if(!B.length&&!rest)return;let g=0;
    if(B.length){g=B.reduce((s,R)=>s+groesse(R),0);if(g>mp*1.4){ganz();return;}B.forEach((R,i)=>{ausschnitt(R,true,clamp(Math.floor(mp/g),1,6),!i);rest=dazu(rest,R);});restN=0;}
    if(rest&&(!g||groesse(rest)+g<mp*1.2)){ausschnitt(rest,false,1);if(!g)restN++;}post.zeige(werte());
  }
  function step(dt){
    dt=Math.min(dt,.05);if(slow.t>0){slow.t-=dt;slow.v+=(slow.k-slow.v)*(1-Math.exp(-dt*40));}else slow.v+=(1-slow.v)*(1-Math.exp(-dt*9));
    const g=dt*slow.v;uTime.value+=g;tickClock(dt);
    for(const t of tweens.slice()){if(!tweens.includes(t))continue;t.t+=g;const q=Math.min(1,t.t/t.d);t.f(q);if(q>=1){tweens.splice(tweens.indexOf(t),1);t.res();}}
    updateCam(dt);oblique();if(trichter.g.visible)achse();let lifting=0;
    for(const p of pieces){const l=p.lift+(p.float-p.lift)*(1-Math.exp(-dt*11));lifting=Math.max(lifting,Math.abs(l-p.lift));p.lift=l;p.m.material.userData.u.uSel.value=l;const an=trichter.g.visible&&!p.frei,u=an?senke(p):0,w=p.hub=u+(wogen.length&&p.r>=0?hub(p.x,p.z):0),f=l*.20+w;if(!an&&p.kipp){p.kipp=null;p.b.rotation.set(0,ob.a,0);}p.b.position.y=.006+u;pose(p,p.x-S_.x*u,p.y+f,p.z-S_.y*u);const h=Math.max(0,p.y+f-u),bs=p.s*Math.max(.001,(1-h*.5)*(1-p.grund));if(!an)p.b.rotation.y=ob.a;p.b.scale.set(bs,bs,bs*ob.flach);}
    for(const p of trophies){p.b.position.y=TABLE+.008;pose(p,p.x,p.y,p.z);p.b.rotation.y=ob.a;const bs=p.s*Math.max(.001,1-p.grund);p.b.scale.set(bs,bs,bs*ob.flach);}
    dim+=(dimT-dim)*(1-Math.exp(-dt*(dimT>dim?5:4)));
    if((menu&&(mb<1||(mt<2.6&&!calm)))||(!menu&&mb>0)||tweens.length||(fin&&!calm&&finT<14)||lifting>.0004||still>2e-5||Math.abs(dim-dimT)>.002)need=3;
  }
  function tickClock(dt){const c=clock;if(c.on&&!menu)c.t[c.on]+=dt;const sec=Math.floor(c.t.w)+'/'+Math.floor(c.t.b)+(c.on||'x');
    if(sec!==c.sec){c.sec=sec;if(c.g.visible||menu){c.anzeige();uhrNeu=true;}}
    for(const s of['w','b']){const y=c.on===s?.985:1.05,b=c.but[s].position;if(Math.abs(y-b.y)>.001){b.y+=(y-b.y)*(1-Math.exp(-dt*14));wake();}}}
  function uhrBild(){uhrNeu=false;clock.k0=clock.but.w.position.y+'|'+clock.sec;if(clock.g.visible){ausschnitt(uhrR(),true,6,false);post.zeige(werte());}} // nur die Ziffern der Uhr neu zeichnen
  let lastT=0,run=true,ab=0,lahm=0;const fr=[];
  function loop(now){
    if(!run)return;requestAnimationFrame(loop);const raw=(now-lastT)/1000;lastT=now;if(raw<=0)return;
    if(need<=0){tickClock(raw>.25?.016:raw);if(need<=0){fr.length=0;if(post){if(bild<QUAL[level].n)standbild(raw);else if(rest){if(restN<QUAL[level].n){ausschnitt(rest,false,1);restN++;post.zeige(werte());}else rest=null;}else if(uhrNeu)uhrBild();}return;}} // steht alles still, ruht auch die Grafik – das schont den Akku
    need--;step(raw>.25?.016:raw);malen();
    // Tempo messen (mittlerer Wert, einzelne Ruckler zählen nicht) und bei Bedarf sparsamer zeichnen
    if(!ab)ab=now+1200;if(now<ab)return;let ms=0;
    if(raw>=.25){if(++lahm>=4)ms=999;}else{lahm=0;if(fr.push(raw)>=48){fr.sort((a,b)=>a-b);ms=fr[28]*1000;fr.length=0;}}
    if(ms>24&&level<QUAL.length-1){level=Math.min(QUAL.length-1,level+(ms>60?2:1));fr.length=lahm=0;ab=now+800;try{localStorage.setItem('ms3d-q2',level);}catch(e){}build();}
  }
  try{const q=+localStorage.getItem('ms3d-q2');if(q>0&&q<QUAL.length)level=Math.max(level,q-1);}catch(e){}
  if(opt.level!==undefined)level=opt.level;
  addEventListener('resize',resize);resize();cam.el=cam.elT=cam.home;clock.anzeige();
  /* Alle Darstellungen einmal unsichtbar hinter dem Ladebild zeichnen: So ruckelt es beim ersten Schlagen nicht */
  {const q=['P','p'].map(c=>{const p=makePiece(c);put(p,2,2);schneide(p,.5,1);return p;});_t.identity();const M=new THREE.Matrix4();hi.ebene.set(M,.3,1);hi.achse.set(M,0,1,1);hi.weg.set(0,0,0,1,1);const g1=drahtbild(set.draht.P,drahtMat('w',{misch:true}),null),g2=drahtbild(GN,linienMat({farbe:'#000',misch:true,welle:true}),null);marks.slice(0,4).forEach((m,i)=>{m.material=MM[['move','hit','sel','last'][i]];m.visible=true;});trichter.auf(0,0);
    updateCam(0);oblique();render();q.forEach(p=>scene.remove(p.m,p.b));scene.remove(g1.m,g2.m);draehte.length=0;raeumen();mark(null);} // die Muster bleiben erhalten, damit die Programme nicht verworfen werden
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;
  if(!opt.manual&&!calm)setInterval(()=>{if(menu&&mb===1&&!tweens.length&&!document.hidden&&schauN<14)schau();},6500);

  return{zeigen,schau,setTurn(s,reset){if(reset)clock.t={w:0,b:0};clock.on=s;clock.sec=-1;wake();},setBoard,animateMove,mark,setSide,resetView,nextView,step,render,resize,cam,scene,THREE,hero:HERO,fertig(){bild=0;rest=null;bew=[];while(post&&bild<QUAL[level].n)standbild(0);if(!post)render();},tick(dt){need--;step(dt);if(need>0)malen();else if(post&&bild<QUAL[level].n)standbild(0);else if(rest&&restN<QUAL[level].n){ausschnitt(rest,false,1);restN++;post.zeige(werte());}else if(uhrNeu&&post)uhrBild();return{bild,need,teil:!!rest,rest};},busy:()=>tweens.length>0,idle:()=>need<=0,grund:()=>({need,tw:tweens.length,still,mb,dim,dimT,fin,slow:slow.v,rest:!!rest,restN}),
    setBg(c){uBg.value.set(c);bild=0;wake();},setPads(p){pads=p;fitCam();},setMenu(on){menu=on;if(on)mt=0;fin=false;if(!on)resetView();fitCam();},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},stelle(r,c,t){const p=at(r,c);camera.updateMatrixWorld();v3.set(0,HEIGHT[p.type]*t,0).applyMatrix4(p.m.matrix).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},info:()=>({level,dpr:dprNow,bild,tiefe:post&&[post.okM,post.okS],calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures,prog:renderer.info.programs.length,obj:scene.children.length,teile:teile.length,draht:draehte.length,wellen:wogen.length,trichter:trichter.g.visible,schnitt:[...pieces,...trophies].filter(p=>p.schnitt).length,netz:pieces.filter(p=>p.n).length,abl:trophies.length,uhr:cam.uhr})};
}
