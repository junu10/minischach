// 3D-Welt im CAD-Stil: Zeichenfläche, Brett, Figuren, Kamera, Ablauf der Züge
import * as THREE from 'three';
import {uPl,PLAN,linien,linienMat,strich,kanten,gitter,drahtkugel,uBild,uMaske,uPx,uSpieg,uStrich,uSL} from './linien.js';
import {planMat,buildPieces,flaeche,schattenMat,kantenMat,drahtMat,netzMat,FARBE,HEIGHT,FOOT,uAuf,uSchub,uSchM,uGrund,OHNEGLANZ,FIGN} from './pieces.js';
import {Post} from './post.js';
import {masse,physik} from './physik.js';
import {bruchstuecke} from './bruch.js';
import {N,isW} from './engine.js';
const TABLE=-.62,TAU=Math.PI*2;
const X=c=>c-(N-1)/2,Z=r=>r-(N-1)/2,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const E={io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,back:t=>1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2),weich:t=>t*t*t*(t*(6*t-15)+10)};
// Stufen für Bilder in Bewegung (s = Punkte je Bildpunkt). Im Stand wird immer in voller Auflösung fertig gezeichnet.
const QUAL=[{s:2.2,msaa:4,taps:14,map:2048,n:24,mp:1.8e6},{s:1.6,msaa:4,taps:9,map:2048,n:20,mp:1.1e6},{s:1.25,msaa:2,taps:8,map:2048,n:14,mp:.7e6},{s:.95,msaa:0,taps:7,map:1024,n:10,mp:.4e6}];
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0;}return r;};

/* Weiche Schatten: scharf am Fuß, nach außen immer weicher – wie bei einem großen Fenster */
{const C=THREE.ShaderChunk,s=C.shadowmap_pars_fragment,a=s.indexOf('float getShadow('),b=s.indexOf('vec2 cubeToUV(');
C.shadowmap_pars_fragment=s.slice(0,a)+`
#ifndef SUCH
#define SUCH .020
#endif
float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
vec3 q=shadowCoord.xyz/shadowCoord.w;float s=1.;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){q.z+=shadowBias;int n=int(shadowRadius);
// j: Nummer des Durchgangs. Alle Durchgänge zusammen füllen eine Scheibe gleichmäßig mit Proben, jeder Bildpunkt um einen eigenen Winkel gedreht
float j=floor(fract(shadowRadius)*64.+.5),v=0.,m=j,e=.5;for(int i=0;i<6;i++){v+=e*mod(m,2.);m=floor(m*.5);e*=.5;}if(j<.5)v=.5;
float phi=(j<.5?fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))):fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))*6.2831853;mat2 R=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
float pen=.0035,c=1.;if(n>6){float b=0.;c=0.;{float d=unpackRGBAToDepth(texture2D(shadowMap,q.xy));if(d<q.z){b=d;c=1.;}}for(int i=0;i<7;i++){float f=float(i),r=sqrt((f+v)/7.)*SUCH,a=(f+j*7.)*2.39996323;float d=unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r));if(d<q.z-r*.02){b+=d;c+=1.;}}
pen=clamp((q.z-b/max(c,1.))*.34,.0014,SUCH);}
if(c>.5){s=0.;for(int i=0;i<n;i++){float f=float(i),r=sqrt((f+v)/float(n))*pen,a=(f+j*float(n))*2.39996323;s+=step(q.z-r*.045,unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r)));}s/=float(n);}}
if(fract(shadowRadius)<.001){vec2 g=vec2(dFdx(s),dFdy(s));s+=dot(step(abs(g),vec2(.45))*g,.5-mod(floor(gl_FragCoord.xy),2.))*step(.001,s)*step(s,.999);} // nur in Bewegung
return mix(1.,clamp(s,0.,1.),shadowIntensity)*mix(1.08,.85,smoothstep(.12,.88,shadowCoord.y/shadowCoord.w));} // Das Fenster ist links vorne: Dort ist es am hellsten, nach hinten rechts lässt das Licht nach
`+s.slice(b);}

export function createWorld(canvas,sfx,A,opt={}){
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,preserveDrawingBuffer:true}); // Die Leinwand bleibt stehen, damit Teilbilder nur ihren Bereich neu zeichnen
  renderer.toneMapping=THREE.NeutralToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0,0);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,1,200),uTime={value:0},set=buildPieces(A);

  /* ---------- Licht: gleichmäßiges Studiolicht wie in der Ansicht eines CAD-Programms ---------- */
  const licht=()=>{const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    const d=new THREE.Mesh(new THREE.SphereGeometry(40,64,32),new THREE.MeshBasicMaterial({map:A.studio,side:THREE.BackSide}));d.rotation.y=2.5;s.add(d);s.background=new THREE.Color(0);
    d.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*.55+vec3(.24,.25,.25);');};
    pan(0xffffff,5,-6,12,8.5,7,6);pan(0xf4f8ff,4.5,13,6,-6,2.6,9);pan(0xffffff,2.6,2,5,15,14,4);pan(0xf4f8ff,3.2,-15,5,2,2.2,12);pan(0xffffff,3.2,15,5,1,2.2,12);pan(0xffffff,2.6,-4.4,13,-5.2,5.2,4.6);pan(0xffffff,1.7,-5.5,8.6,-12.5,8,3.4); // großes Deckenlicht: liegt als weicher Schimmer auf dem Lack des Bretts
    
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.008,.1,100).texture;pm.dispose();};licht();
  scene.environmentIntensity=.46;
  const rig=new THREE.Group();scene.add(rig);let rigA=0,heldT=0,heldA=0; // heldT, heldA: Startbild, 0 = Weiß unten, PI = Schwarz unten (Ziel und Stand)
  const sun=new THREE.DirectionalLight(0xfff5e8,2.9);sun.position.set(-5.2,9.3,3.5);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-5.6,right:5.6,top:5.6,bottom:-5.6,near:3,far:19});sun.shadow.bias=-.0006;sun.shadow.normalBias=.022;rig.add(sun,sun.target);uSchM.value=sun.shadow.matrix;

  /* ---------- Zeichenfläche: das Grün des 2D-Spiels mit Konstruktionsraster ---------- */
  const uBg=uGrund,uWeit={value:0}; // uWeit: 1 auf der Startseite. Dort blickt man flacher und weiter, der helle Bereich reicht dann weiter nach hinten, damit alles so grün wirkt wie im Spiel
  const sky=new THREE.Mesh(new THREE.SphereGeometry(120,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uBg},vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 uBg;varying vec3 vD;void main(){float y=normalize(vD).y;gl_FragColor=vec4(uBg*mix(.62,1.35,smoothstep(0.,.42,y)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));sky.renderOrder=-4;scene.add(sky);
  const deskM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,metalness:0,envMapIntensity:.7});
  deskM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uBg,uPx,uWeit});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 uBg;uniform float uPx,uWeit;varying vec2 vQ;
float raster(vec2 q,float b){vec2 d=max(fwidth(q),1e-5),a=abs(fract(q-.5)-.5)/d;b*=uPx*.5;vec2 l=1.-smoothstep(vec2(b-.5),vec2(b+.5),a);return max(l.x,l.y)*(1.-smoothstep(.12,.42,max(d.x,d.y)*uPx));}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
float rd=length(vQ*vec2(1.,.86))*mix(1.,.5,uWeit),bk=length(max(abs(vQ)-vec2(3.2),0.));vec3 gr=uBg*mix(1.46,.52,smoothstep(1.5,11.,length(vQ*vec2(1.,.86)+vec2(1.1,-.5))*mix(1.,.5,uWeit))),li=uBg*1.15+vec3(.10,.125,.10);
float ra=max(raster(vQ*5.,.36)*.36,raster(vQ,.5)*.9)*(1.-smoothstep(6.,15.,rd));diffuseColor.rgb=mix(gr,li,ra)*mix(.44,1.,smoothstep(0.,.75,bk));`)
      .replace('#include <aomap_fragment>','reflectedLight.directSpecular=reflectedLight.indirectSpecular=vec3(0.);')
      .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,uBg*.62,smoothstep(9.,22.,rd));\n#include <opaque_fragment>');};
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;desk.renderOrder=-3;scene.add(desk);

  /* ---------- Brett: glatte Körper mit Fasen, Farben wie im 2D-Spiel ---------- */
  const L_HOLZ=['#f6dcb8','#7d5730'],koerper=(geo,mat,x,y,z,linie=L_HOLZ,ziel=scene)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;m.add(strich(kanten(geo),linienMat({farbe:linie[0],licht:linie,breite:.95})));ziel.add(m);if(ziel===scene)m.renderOrder=m.children[0].renderOrder=-3;return m;};
  /* Quader mit Fase f an allen Kanten, Ursprung in der Mitte */
  const quader=(w,h,d,f)=>{const a=w/2-f,b=d/2-f,s=new THREE.Shape([[-a,-b-f],[a,-b-f],[a+f,-b],[a+f,b],[a,b+f],[-a,b+f],[-a-f,b],[-a-f,-b]].map(([x,y])=>new THREE.Vector2(x,y))),g=new THREE.ExtrudeGeometry(s,{depth:h-2*f,bevelEnabled:true,bevelThickness:f,bevelSize:f,bevelOffset:-f,bevelSegments:1});g.translate(0,0,f-h/2);g.rotateX(-Math.PI/2);return g;};
  /* Gedrehter Körper aus einem Profil [Radius, Höhe] von unten außen nach oben innen, mit scharfen Kanten */
  const gedreht=(P,n=56)=>{const p=[],q=[];for(let i=0;i+1<P.length;i++){const[r0,y0]=P[i],[r1,y1]=P[i+1],l=Math.hypot(r1-r0,y1-y0),a=(y1-y0)/l,b=(r0-r1)/l,v=(r,y,w)=>{p.push(r*Math.cos(w),y,r*Math.sin(w));q.push(a*Math.cos(w),b,a*Math.sin(w));};for(let k=0;k<n;k++){const u=TAU*k/n,w=TAU*(k+1)/n;v(r0,y0,u);v(r1,y1,u);v(r1,y1,w);if(r0>0){v(r0,y0,u);v(r1,y1,w);v(r0,y0,w);}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));return g;};
  /* Holz: Maserung aus einem kleinen Bild (Mittelwert .5). maser(uv,Verlauf) liefert die Abweichung davon, holz färbt: dunkle Fasern werden satter statt nur grauer */
  const tMa={value:A.holz},HOLZ=`uniform sampler2D tMa;float maser(vec2 u,vec2 a,vec2 b){return textureGrad(tMa,u,a,b).r-.5;}vec3 holz(vec3 c,float m,float k){return c*pow(vec3(max(1.+m*1.6,.05)),vec3(.62,.86,1.15)*k);}\n`;
  /* Der Lack des Bretts spiegelt die Figuren, je flacher man schaut, desto mehr. spg: Spiegelbild (Farbe mal Deckkraft, Deckkraft; mit der Höhe der Figur wird es schwächer),
     uM: Welt nach Bild, uSp: Stärke (0 = aus, dann kostet es nichts) */
  const spg={rt:null,kl:null,neu:true,auge:new THREE.PerspectiveCamera(),cam:new THREE.PerspectiveCamera(),leer:new THREE.DataTexture(new Uint8Array(4),1,1),uM:{value:new THREE.Matrix4()},uT:{value:null},uSp:{value:0},uSi:{value:0}};spg.leer.needsUpdate=true;spg.uT.value=spg.leer;
  const spiegelnd=(sh,wo)=>{Object.assign(sh.uniforms,{tSp:spg.uT,uSpM:spg.uM,uSp:spg.uSp});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec4 vSp;uniform mat4 uSpM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSp=uSpM*(modelMatrix*vec4(position,1.));');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tSp;uniform float uSp;varying vec4 vSp;').replace('#include <opaque_fragment>',`if(uSp>0.${wo}){vec2 q=vSp.xy/vSp.w;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){float a=textureLod(tSp,q,1.).a;vec4 sp=textureLod(tSp,q,clamp((1.-a)*2.2,0.,2.5));
float k=uSp*(.52+.46*pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),2.));outgoingLight=outgoingLight*(1.-sp.a*k)+sp.rgb*k;}}\n#include <opaque_fragment>`);};
  /* Klarlack: spiegelt das Studio, rau: wie weich, k: wie stark */
  const lackiert=(sh,rau,k)=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',OHNEGLANZ).replace('#include <aomap_fragment>',`#include <aomap_fragment>
#ifdef USE_ENVMAP
{vec3 R=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);reflectedLight.indirectSpecular=textureCubeUV(envMap,envMapRotation*R,${rau.toFixed(2)}).rgb*envMapIntensity*${k.toFixed(2)}*(.04+.96*pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),5.));}
#endif`);};
  /* Zeichnungsansicht: flache Farbe statt Holz. wo: Ort am Boden, c: Farbe, mehr: Schraffur und Linien */
  const zeichnung=(sh,wo,c,mehr='')=>{Object.assign(sh.uniforms,{uPl,uBg});sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBg;'+PLAN).replace('#include <opaque_fragment>',`if(plan(${wo})){outgoingLight=${c};${mehr}}outgoingLight=planK(outgoingLight,${wo},uPx);\n#include <opaque_fragment>`);};
  const rahmenM=new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.42,metalness:0,envMapIntensity:.9});
  rahmenM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{tMa,uPx});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uPx;varying vec3 vP;'+HOLZ).replace('#include <color_fragment>',`#include <color_fragment>
vec2 a=abs(vP.xz);float laengs=step(a.y,a.x);vec2 u=mix(vP.xz+vec2(0.,vP.y),vP.zx+vec2(0.,vP.y),1.-laengs)*vec2(.55,.13)+vec2(sign(vP.x)*.31*laengs+sign(vP.z)*.17*(1.-laengs),laengs*.4);
diffuseColor.rgb=holz(diffuseColor.rgb,maser(u,dFdx(vP.xz)*vec2(.55,.13),dFdy(vP.xz)*vec2(.55,.13)),.85);
float px=max(fwidth(vP.x)+fwidth(vP.z),1e-5)*uPx*.6;diffuseColor.rgb*=1.-.55*(1.-smoothstep(.25,.9,abs(a.x-a.y)/px))*step(3.,max(a.x,a.y));
float ad=abs(max(a.x,a.y)-3.075)-.017;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.50,.30),(1.-smoothstep(-.4,.6,ad/px))*step(.19,vP.y));`);lackiert(sh,.20,1.5);spiegelnd(sh,'&&vP.y>.19');zeichnung(sh,'vP.xz','uBg*mix(.62,1.15,step(.19,vP.y))');};
  /* Holz mit Klarlack für kleinere Teile, uv: Ort im Holz (vP: Punkt am Körper) */
  const holzM=(farbe,uv)=>{const m=new THREE.MeshStandardMaterial({color:farbe,roughness:.42});m.onBeforeCompile=sh=>{sh.uniforms.tMa=tMa;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;'+HOLZ).replace('#include <color_fragment>',`#include <color_fragment>\nvec2 u=${uv};diffuseColor.rgb=holz(diffuseColor.rgb,maser(u,dFdx(u),dFdy(u)),.85);`);lackiert(sh,.20,1.5);};m.customProgramCacheKey=()=>'holz'+uv;return m;};
  const lackM=(farbe,rau,k,o={})=>{const m=new THREE.MeshStandardMaterial({color:farbe,roughness:.45,...o});m.onBeforeCompile=sh=>lackiert(sh,rau,k);m.customProgramCacheKey=()=>'lack'+rau+k;return m;};
  koerper(quader(6.46,.40,6.46,.055),rahmenM,0,-.206,0);
  koerper(quader(5.9,.24,5.9,.03),new THREE.MeshStandardMaterial({color:0x17231f,roughness:.5,envMapIntensity:.8}),0,-.51,0,['#6d8f83','#2c433b']);
  /* Felder: jedes ein eigenes Stück Furnier in den Farben des 2D-Spiels, dazwischen eine feine Fuge mit Lichtkante */
  const cL=new THREE.Color('#f0d9b5'),cD=new THREE.Color('#b58863');
  const feldM=new THREE.MeshStandardMaterial({roughness:.38,metalness:0,envMapIntensity:.55});
  feldM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uL:{value:cL},uD:{value:cD},uPx,tMa});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position.xz+3.;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uL,uD;uniform float uPx;varying vec2 vQ;'+HOLZ).replace('#include <color_fragment>',`#include <color_fragment>
vec2 zf=clamp(floor(vQ),0.,5.),fw=max(fwidth(vQ),1e-5)*uPx,q=abs(fract(vQ-.5)-.5)/fw;float dk=step(.5,mod(zf.x+zf.y,2.)),los=fract(zf.x*.618+zf.y*.367);
vec2 mk=vec2(.205,.15);float ma=maser(vQ*mk+fract(zf.xx*vec2(.618,.367)+zf.yy*vec2(.253,.741)),dFdx(vQ)*mk,dFdy(vQ)*mk);
diffuseColor.rgb=mix(holz(uL,ma,.34),holz(uD,ma,.62),dk)*(.975+.05*los);
vec2 li=vec2(fract(vQ.x),1.-fract(vQ.y))/fw;diffuseColor.rgb*=1.+.16*max(smoothstep(.3,.9,li.x)*(1.-smoothstep(1.2,2.,li.x)),smoothstep(.3,.9,li.y)*(1.-smoothstep(1.2,2.,li.y)));
diffuseColor.rgb=mix(diffuseColor.rgb,uD*.24,1.-smoothstep(.15,.62,min(q.x,q.y)));`).replace('#include <aomap_fragment>','reflectedLight.directDiffuse*=.99;reflectedLight.indirectDiffuse*=vec3(1.10,1.07,1.04);\n#include <aomap_fragment>');lackiert(sh,.16,2.0);spiegelnd(sh,'');zeichnung(sh,'vQ-3.',`mix(mix(uBg,vec3(.75,.95,.70),.17),uBg*.92,dk)`,`{float s=(vQ.x-vQ.y)*8.,w=max(fwidth(s),1e-4)*uPx;outgoingLight=mix(outgoingLight,vec3(.42,.62,.50),dk*.50*(1.-smoothstep(.2,1.,abs(fract(s)-.5)/w)));outgoingLight=mix(outgoingLight,vec3(.72,.88,.70),1.-smoothstep(.2,1.,min(q.x,q.y)));}`);};
  const felder=new THREE.Mesh(new THREE.PlaneGeometry(6,6).rotateX(-Math.PI/2),feldM);felder.position.y=.0005;felder.receiveShadow=true;scene.add(felder);

  /* ---------- Schachuhr: dunkler Körper zwischen zwei Holzwangen, Ziffernanzeige hinter Glas, zwei Tasten in den Farben der Figuren ---------- */
  const clock=(()=>{const g=new THREE.Group();rig.add(g);const FU=.05,dunkel=lackM(0x1b2825,.24,1.15),nuss=holzM(0x6b4a2b,'vec2(vP.x*.9+vP.y*.35+.3*sign(vP.x),(vP.z-vP.y*.8)*.16)'),taste=[lackM(FARBE.w.koerper,.12,1.7),lackM(0x161c1f,.12,1.9)];
    const profil=o=>new THREE.Shape([[-.60-o,-o*.4],[.72+o,-o*.4],[.72+o,.20+o*.4],[.08+o*.75,1.0+o],[-.60-o,1.0+o]].map(([x,y])=>new THREE.Vector2(x,y+FU))),block=(o,b,f)=>{const e=new THREE.ExtrudeGeometry(profil(o),{depth:b-2*f,bevelEnabled:true,bevelThickness:f,bevelSize:f,bevelOffset:-f,bevelSegments:1});e.translate(0,0,f-b/2);e.rotateY(-Math.PI/2);return e;};
    koerper(block(0,2.78,.02),dunkel,0,0,0,['#7d9c92','#33473f'],g);for(const x of[-1.49,1.49])koerper(block(.05,.22,.035),nuss,x,0,0,L_HOLZ,g);
    const fu=new THREE.CylinderGeometry(.10,.11,FU+.01,20),fm=new THREE.MeshStandardMaterial({color:0x0a100e,roughness:.9});for(const x of[-1.15,1.15])for(const z of[-.42,.52]){const m=new THREE.Mesh(fu,fm);m.position.set(x,FU/2,z);m.castShadow=true;g.add(m);}
    const c=document.createElement('canvas');c.width=1024;c.height=256;const k=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    // Die schräge Vorderseite: Rahmen, darin das Glas mit der leuchtenden Anzeige
    const w=Math.atan2(.8,.64),f=new THREE.Group();f.position.set(0,.6+FU,.40);f.rotation.x=-(Math.PI/2-w);g.add(f);const ra=quader(2.52,.05,.76,.016);ra.rotateX(Math.PI/2);koerper(ra,dunkel,0,0,.012,['#8fb0a5','#3b5249'],f);
    const p=new THREE.Mesh(new THREE.PlaneGeometry(2.40,.60),lackM(0x020403,.05,.24,{emissive:0xffffff,emissiveMap:t,emissiveIntensity:1.0}));p.position.z=.0385;p.receiveShadow=false;f.add(p);
    // Tasten: gedrehte Teile wie die Figuren, jede in einem dunklen Ring
    const but={};for(const[s,x]of[['w',-.72],['b',.72]]){koerper(gedreht([[.36,0],[.36,.03],[.335,.05],[.30,.05],[.30,.02]]),dunkel,x,1+FU,-.255,['#55736a','#26392f'],g);but[s]=koerper(gedreht([[.285,0],[.285,.135],[.245,.165],[0,.165]]),taste[+(s==='b')],x,1+FU,-.255,s==='b'?['#e3efeb','#4c5b57']:['#4d5a55','#17231f'],g);}
    // Ziffern aus sieben Balken wie auf einer echten Schachuhr, nicht leuchtende Balken bleiben schwach sichtbar
    const SEG=['1110111','0010010','1011101','1011011','0111010','1101011','1101111','1010010','1111111','1111011'];
    const zahl=(n,x,y,h,an,aus)=>{const w=h*.52,d=h*.125,o=d*.18,bar=(a,b,c,e)=>{const l=Math.hypot(c-a,e-b),u=(c-a)/l,v=(e-b)/l;k.beginPath();for(const[p,q]of[[o,0],[o+d/2,d/2],[l-o-d/2,d/2],[l-o,0],[l-o-d/2,-d/2],[o+d/2,-d/2]])k.lineTo(x+a+u*p-v*q,y+b+v*p+u*q);k.fill();},A=[[0,0,w,0],[0,0,0,h/2],[w,0,w,h/2],[0,h/2,w,h/2],[0,h/2,0,h],[w,h/2,w,h],[0,h,w,h]];SEG[n].split('').forEach((z,i)=>{k.fillStyle=z==='1'?an:aus;bar(...A[i]);});};
    function anzeige(){k.fillStyle='#020504';k.fillRect(0,0,1024,256);{const q=k.createLinearGradient(120,0,560,256);q.addColorStop(0,'#0c1613');q.addColorStop(.42,'#101d19');q.addColorStop(.425,'#040807');q.addColorStop(1,'#020504');k.fillStyle=q;k.fillRect(0,0,1024,256);} // Lichtkante auf dem Glas
      k.fillStyle='#1d2c27';k.fillRect(510,34,4,188);
      for(const[s,x]of[['w',0],['b',512]]){const n=q.lim?Math.max(0,Math.ceil(q.lim-q.t[s])):Math.floor(q.t[s]),m=Math.min(99,n/60|0),d=n%60,an=q.on===s,h=an?'#e9f8cb':'#6d8c7c',a=an?'#0f1a14':'#0b1310';let i=0;for(const z of[m/10|0,m%10,d/10|0,d%10]){zahl(z,x+62+i*92+(i>1?40:0),58,134,h,a);i++;}k.fillStyle=h;for(const y of[100,150])k.fillRect(x+249,y,14,14);if(an){k.fillStyle='#ff6f59';k.fillRect(x+56,220,400,9);}}t.needsUpdate=true;}
    const q={g,but,hoch:1+FU,anzeige,t:{w:0,b:0},on:null,sec:-1,lim:0,z:0};g.position.set(0,TABLE,-5.6);return q;})();

  /* ---------- Figuren ---------- */
  let pieces=[],trophies=[],bild=0,rest=null,restN=0,bew=[],zz=0; // bild: wie oft das ganze Standbild schon verfeinert wurde, bew: gerade veränderte Bereiche, rest: noch zu verfeinern
  /* Wer gerade fest auf dem Brett steht, spiegelt sich in den Nachbarn: Jede Figur kennt dafür die nächsten sieben. Solange nur eine zieht, bleiben
     die anderen, wie sie sind. Erst wenn alles steht, spiegeln sie die neue Stellung (spNeu). nachbarn(p): Hat sich bei p etwas geändert? */
  const steher=[];let spNeu=false;
  function stehende(){steher.length=0;for(const p of pieces){const v=p.schnitt?p.schnitt.voll:1;p.sh=v>.03&&p.m.visible&&p.y<.6?HEIGHT[p.type]*p.s*Math.min(1,v):0;if(p.sh>.05)steher.push(p);}}
  function nachbarn(p){const u=p.m.material.userData.u,a=u.uFig.value,P=p.b.position;let n=0,neu=false;const w=(i,v)=>{if(Math.abs(a[i]-v)>.002)neu=true;a[i]=v;};for(const q of steher)q.sd=(q.b.position.x-P.x)**2+(q.b.position.z-P.z)**2;
    for(const q of steher.sort((a,b)=>a.sd-b.sd)){if(q===p)continue;if(n>=FIGN||q.sd>9)break;w(n*4,q.b.position.x);w(n*4+1,q.b.position.z);w(n*4+2,q.sh);w(n*4+3,q.ice?1:0);n++;}if(n!==u.uFigN.value){u.uFigN.value=n;neu=true;}return neu;}
  function alleNachbarn(){spNeu=false;stehende();for(const p of pieces)nachbarn(p);}
  const blobG=new THREE.PlaneGeometry(2.2,2.2).rotateX(-Math.PI/2),blobM={},KM=[kantenMat(false),kantenMat(true)],SM=schattenMat();
  for(const t of'PRNQK'){blobM[t]=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uA:{value:set.ao},uR:{value:(set.row(t)+.5)/5},uS:{value:1.1/1.6},uPl},vertexShader:'varying vec2 vU,vW;void main(){vU=uv*2.-1.;vW=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:PLAN+'uniform sampler2D uA;uniform float uR,uS;varying vec2 vU,vW;void main(){float d=length(vU),a=1.-texture2D(uA,vec2(d*uS*.97+.0156,uR)).r;gl_FragColor=vec4(.02,.014,.008,min(a,.72)*1.15*smoothstep(1.,.55,d)*(plan(vW)?.45:1.));}'});}
  const PN=[planMat(false),planMat(true)];let planAn=false,wisch=0; // Zeichnungsansicht: Netze je Farbe, an oder aus, läuft gerade die Abtastlinie?
  const planNetz=p=>{const an=uPl.value.z<uPl.value.w;if(an&&!p.pn){p.pn=new THREE.Mesh(set.draht[p.type],PN[+p.ice]);p.pn.matrixAutoUpdate=false;p.pn.frustumCulled=false;p.pn.visible=!p.schnitt||(p.schnitt.voll>=1&&!(p.d.material.uniforms.uRo.value.x>=0));p.m.add(p.pn);}else if(!an&&p.pn){p.m.remove(p.pn);p.pn=null;}};
  /* Je steiler die Kamera, desto weiter lehnen sich die Figuren zurück: Das Brett sieht man von oben, die Figuren trotzdem
     von vorne. In der flachen Ansicht stehen sie ganz normal gerade. */
  const BLICK=.60,ob={a:0,flach:1,tilt:0,x:0,z:-1,off:0,yaw:0,cot:0,q:new THREE.Quaternion()};
  const ss=new THREE.Vector2(); // Lichtrichtung am Bildschirm
  const _e=new THREE.Euler(0,0,0,'ZXY'),_q=new THREE.Quaternion(),_t=new THREE.Quaternion(),_o=new THREE.Vector3(),_s=new THREE.Vector3(),v3=new THREE.Vector3(),ax=new THREE.Vector3(),_m=new THREE.Matrix4();
  function oblique(){const d=camera.getWorldDirection(_s),h=Math.hypot(d.x,d.z)||1e-6,el=Math.asin(clamp(-d.y,.02,1));ob.x=d.x/h;ob.z=d.z/h;const m=1-mb*mb*(3-2*mb);ob.tilt=Math.max(0,el-BLICK)*m;ob.cot=Math.cos(el)/Math.sin(el);ob.a=Math.atan2(ob.x,ob.z);ob.flach=ob.tilt>0?lerp(1,Math.sin(BLICK)/Math.sin(el),.8):1;ob.off=-.21*clamp((el-.75)/.3,0,1)*m;ob.yaw=cam.az*m;ax.set(ob.z,0,-ob.x);uAuf.value.setFromMatrix4(_m.makeRotationAxis(ax,-ob.tilt));uSchub.value.set(ob.x*ob.cot,-1,ob.z*ob.cot).multiplyScalar(.35*Math.sin(ob.tilt));uSL.value.copy(sun.position).applyAxisAngle(_s.set(0,1,0),rigA).transformDirection(camera.matrixWorldInverse);ss.copy(uSL.value).normalize();}
  function pose(p,x,y,z){const a=ob.tilt*p.k,lift=FOOT[p.type]*Math.sin(a)*p.s*.94,f=ob.off*p.k*p.s-lift*ob.cot;_e.set(p.rx,p.ry+ob.yaw*p.k,p.rz,'ZXY');
    _q.setFromAxisAngle(ax,a).multiply(_t.setFromEuler(_e));if(p.kipp)_q.premultiply(p.kipp);p.m.matrix.compose(_o.set(x+ob.x*f,y+lift,z+ob.z*f),_q,_s.setScalar(Math.max(.0001,p.s)));p.m.matrixWorldNeedsUpdate=true;p.b.position.x=x+ob.x*ob.off*p.k*p.s;p.b.position.z=z+ob.z*ob.off*p.k*p.s;}
  function makePiece(ch){const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(set.voll[type],flaeche(ice)),k=new THREE.Mesh(set.kante[type],KM[+ice]);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=SM;m.matrixAutoUpdate=k.matrixAutoUpdate=false;m.add(k);
    const b=new THREE.Mesh(blobG,blobM[type]);b.renderOrder=1;scene.add(b);scene.add(m);const neuP={m,l:k,b,ch,ice,type,x:0,y:0,z:0,s:1,r:0,c:0,float:0,lift:0,rx:0,ry:type==='N'?Math.PI-.3:0,rz:0,k:1,grund:0,schnitt:null};planNetz(neuP);return neuP;}
  /* Aufgeschnittener Zustand: unter der Schnitthöhe fester Körper, darüber Drahtgeflecht. tw: Verdrehung, bx/bz: Biegung des Drahts */
  function schneide(p,voll,draht,tw=0,bx=0,bz=0,roS=1,roD=1){
    if(voll===null){if(!p.schnitt)return;const c=p.schnitt;p.schnitt=null;p.m.material=c.m0;p.m.customDepthMaterial=p.frei?undefined:SM;p.l.material=KM[+p.ice];p.m.remove(p.d);p.d.material.dispose();c.m.dispose();c.t.dispose();c.k.dispose();p.d=null;if(p.pn)p.pn.visible=true;p.m.castShadow=true;p.grund=0;return;}
    if(!p.schnitt){const m=flaeche(p.ice,true),u=m.userData.u;if(p.frei)u.uKipp.value=0;const t=schattenMat(u),k=kantenMat(p.ice),c={m,t,k,u,m0:p.m.material};p.schnitt=c;p.m.material=m;p.m.customDepthMaterial=t;p.l.material=k;p.d=new THREE.Mesh(set.draht[p.type],drahtMat(p.ice?'w':'b'));p.d.matrixAutoUpdate=false;p.m.add(p.d);}
    const c=p.schnitt,h=HEIGHT[p.type],y=voll>=1?9:voll<=0?-9:voll*h,d=p.d.material.uniforms;c.voll=voll;c.draht=draht;c.m.visible=c.k.visible=voll>0;c.form=tw+bx*7+bz*13+roS*3+roD*5;if(p.pn)p.pn.visible=voll>=1&&roS>=1;const ro=roD<1||roS<1;c.u.uRo.value=roS;c.k.uniforms.uRo.value.set(-1,roS<1?roS:2);c.u.uEb.value.set(-9,y);c.k.uniforms.uE.value.set(-9,y);if(ro)d.uE.value.set(-9,9);else d.uE.value.set(voll*h,draht*h+.001);d.uRo.value.set(ro?roS:-1,ro?Math.min(roD,.9999):2);d.uForm.value.x=tw;d.uBieg.value.set(bx,bz);p.m.castShadow=voll>.02&&roS>.6;p.grund=1-(ro?Math.max(roS,.25*roD):Math.max(voll,.25*draht));
  }
  const neu=p=>p.akt=(p.akt||0)+1; // jede neue Drahtbewegung löst die vorige derselben Figur ab
  const kill=p=>{neu(p);schneide(p,null);if(p.n){p.m.remove(p.n);p.n.material.dispose();p.n=null;}scene.remove(p.m,p.b);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.66;
  function addTrophy(ch,sicht=true){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch);p.x=-2.9+i*.62;p.z=ice?-4.0:3.98;p.y=TABLE;p.s=TR_S;p.trophy=true;p.m.visible=p.b.visible=sicht;trophies.push(p);return p;}
  /* intro: Alle Figuren entstehen aus Draht, sanft: nur die geänderten (beim Zurücknehmen) */
  function setBoard(S,intro,sanft){
    const alt={};if(sanft)for(const p of pieces)alt[p.r+','+p.c]=p.ch;tweens.length=0;planFest();dimT=0;raeumen();mark(null);pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];bild=0;rest=null;bew=[];
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);if(S.dreh&&S.dreh[r+','+c]!==undefined)p.ry=S.dreh[r+','+c];pieces.push(p);if(calm)continue;
      if(intro){const d=.12+(c+Math.abs(r-2.5)*1.2)*.07;schneide(p,0,0);wait(d).then(()=>{if(c%2===0)sfx('klick',{v:.4,x:p.x,r:.8+c*.05});return rotieren(p,1.05);});}
      else if(sanft&&alt[r+','+c]!==p.ch){schneide(p,0,1);aufbauen(p,.5);}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch);if(sanft)sfx('zug');wake();
  }
  /* Drahtgeflecht füllt sich von unten mit Material. ab: so hoch steht der Draht schon, tw: Verdrehung, die sich dabei löst, bg: Nachschwingen in Fahrtrichtung */
  async function aufbauen(p,d,{ab=1,tw=0,bg=null}={}){const id=neu(p);await tween(d,t=>{if(p.akt!==id)return;const q=Math.exp(-5*t)*Math.cos(t*d*24),w=Math.exp(-4*t)*Math.sin(t*d*30),v=ab<1?E.io(clamp((t-.36)/.64,0,1)):E.io(clamp((t-.12)/.88,0,1));schneide(p,v,lerp(ab,1,E.out(Math.min(1,t/.55))),tw*(ab<1?1-E.out(t):q),bg?bg.x*w:0,bg?bg.z*w:0);});if(p.akt===id)schneide(p,null);}
  /* Rotationskörper wie im CAD-Programm: Das Profil dreht sich um die Achse, zuerst entsteht der Draht, dahinter der feste Körper mit schraffierter Schnittfläche */
  async function rotieren(p,d){const id=neu(p);await tween(d,t=>{if(p.akt===id)schneide(p,1,1,0,0,0,E.io(clamp((t-.30)/.70,0,1)),E.io(Math.min(1,t/.62)));});if(p.akt===id)schneide(p,null);}
  /* Material schwindet von oben, das Drahtgeflecht bleibt stehen */
  async function abbauen(p,d,tw=0){const id=neu(p);await tween(d,t=>{if(p.akt===id)schneide(p,1-E.io(t),1,tw*Math.sin(t*Math.PI));});return p.akt===id;}
  /* Das stehende Drahtgeflecht federt nach */
  function schwingen(p,d,tw,b){const id=neu(p);return tween(d,t=>{if(p.akt!==id)return;const q=Math.pow(1-t,1.6),w=t*d*8.5;schneide(p,0,1,tw*q*Math.sin(w),b*q*Math.sin(w*.8+1),b*q*Math.cos(w*.7));});}

  /* ---------- Markierungen in den Farben des 2D-Bretts ---------- */
  const ALFA={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
  /* f setzt Farbe c und Deckkraft a aus d (Abstand zur Mitte), q (Abstand zum Rand des Felds, 1 = Rand) und v (Ort im Feld) */
  const markMat=(c,f)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uC:{value:new THREE.Color(c)}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uC;varying vec2 vU;void main(){vec2 v=vU;float d=length(v),q=max(abs(v.x),abs(v.y)),p=fwidth(d)*1.2,a=0.;vec3 c=uC;${f}gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  const MM={move:markMat('#00463c','a=.90*smoothstep(.35+p,.35-p,d);c=mix(c,vec3(.80,.92,.62),smoothstep(.285-p,.285+p,d));'),
    hit:markMat('#f2412c','float g=smoothstep(.95+p,.95-p,d)*smoothstep(.80-p,.80+p,d);a=max(.95*g,.34*smoothstep(.40,.85,d)*step(d,.9));'),
    sel:markMat('#e6ee3c','float g=smoothstep(.90,.93,q);a=max(.34+.34*smoothstep(.35,.95,q),.95*g);c=mix(c,vec3(.93,.97,.52),g);'),
    last:markMat('#ffd21e','a=.20+.22*smoothstep(.45,1.,q);')};
  const mg=new THREE.PlaneGeometry(.985,.985).rotateX(-Math.PI/2),marks=[];for(let i=0;i<N*N;i++){const m=new THREE.Mesh(mg,MM.move);m.visible=false;m.position.set(X(i%N),.003,Z(i/N|0));scene.add(m);marks.push(m);}
  let selP=null,selA=0,zeigt=null,strahl=null; // selA: Mittelachse der gewählten Figur
  function mark(sel,moves=[],last=null,board=null){
    if(zeigt){zeigt.frei();zeigt=null;}marks.forEach(m=>m.visible=false);const on=(r,c,k)=>{const m=marks[r*N+c];m.material=MM[k];m.visible=true;m.renderOrder=k==='hit'||k==='move'?2:0;};
    if(last){on(last[0],last[1],'last');on(last[2],last[3],'last');}
    for(const m of moves)on(m[2],m[3],board[m[2]][m[3]]?'hit':'move');
    const alt=selP;selP=sel?at(sel[0],sel[1]):null;if(sel)on(sel[0],sel[1],'sel');if(alt&&alt!==selP){alt.float=0;netz(alt,false);selA=0;hi.achse.set(alt.m.matrix,0,1,0);}if(strahl){strahl.frei();strahl=null;}if(selP&&alt!==selP){selP.float=1;netz(selP,true);strahl=strahlen(selP,moves)||null;}wake();
  }

  /* ---------- Zeit ---------- */
  const tweens=[],slow={v:1,z:1,r:30};let need=3;const wake=()=>{need=Math.max(need,3);};
  const tween=(d,f,echt)=>new Promise(res=>{tweens.push({t:0,d:Math.max(.001,d),f,res,echt});f(0);wake();}),wait=(d,echt)=>tween(d,()=>{},echt); // echt: läuft auch weiter, wenn die Zeit im Spiel stillsteht

  /* ---------- Drahtgeflecht: Nachbilder, Wellen durchs Gitter, Netz über der gewählten Figur ---------- */
  const teile=[],draehte=[],wogen=[],weg=d=>{if(d.rk)bew.push(d.rk);d.rk=null;},teileM=M=>{const o={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()};M.decompose(o.p,o.q,o.s);return o;};
  function drahtbild(geo,mat,box,M){const m=new THREE.Mesh(geo,mat);m.matrixAutoUpdate=false;m.frustumCulled=false;m.renderOrder=3;if(M)m.matrix.copy(M);m.matrixWorldNeedsUpdate=true;scene.add(m);
    const g={m,box,a:0,lage(){return[...m.matrix.elements,g.a];},frei(){const i=draehte.indexOf(g);if(i<0)return;draehte.splice(i,1);weg(g);scene.remove(m);mat.dispose();}};draehte.push(g);return g;}
  /* Durchscheinendes Drahtbild an der jetzigen Stelle der Figur, das langsam vergeht */
  function nachbild(p,a,d,steigt=false){if(calm)return;const mat=drahtMat(p.ice?'w':'b',{misch:true}),g=drahtbild(set.draht[p.type],mat,set.voll[p.type].boundingBox,p.m.matrix),u=mat.uniforms,h=HEIGHT[p.type];
    if(p.d){u.uForm.value.copy(p.d.material.uniforms.uForm.value);u.uBieg.value.copy(p.d.material.uniforms.uBieg.value);}tween(d,t=>{g.a=a*(1-t);u.uA.value=g.a;if(steigt)u.uE.value.x=h*E.in(t);}).then(()=>g.frei());}
  /* Drahtlinien, die der Reihe nach aufleuchten und hinten wieder vergehen. L: Strecken in der Reihenfolge, wie sie erscheinen sollen */
  function bahnbild(L,o,box){const m=linienMat({farbe:FARBE.draht.w[0],rand:FARBE.draht.w[1],misch:true,form:'bahn',...o}),k=linien(L),g=drahtbild(k,m,new THREE.Box3(new THREE.Vector3(...box[0]),new THREE.Vector3(...box[1])),_m.identity()),frei=g.frei,u=m.uniforms;u.uLauf.value.z=L.length/6;g.frei=()=>{frei();k.dispose();};g.zeig=(ende,spitze,a=1)=>{u.uLauf.value.x=ende;u.uLauf.value.y=spitze;u.uA.value=a;g.a=ende*3+spitze+a*7;};g.zeig(-1,0);return g;}
  /* Beim Wählen schießen Linien von der Figur zu allen Feldern, auf die sie ziehen kann */
  function strahlen(p,moves){if(calm||!moves.length)return;const L=[],w=[0,0,0,0],n=14;for(let i=0;i<n;i++)for(const m of moves){const x=X(m[3])-p.x,z=Z(m[2])-p.z,l=Math.hypot(x,z),a=(.40+(l-.76)*i/n)/l,b=(.40+(l-.76)*(i+.62)/n)/l;L.push(p.x+x*a,.02,p.z+z*a,p.x+x*b,.02,p.z+z*b);w[0]=Math.min(w[0],x);w[1]=Math.max(w[1],x);w[2]=Math.min(w[2],z);w[3]=Math.max(w[3],z);}
    const g=bahnbild(L,{farbe:FARBE.schnitt,rand:'#ffd9c8',breite:2.0,vor:.0012},[[p.x+w[0]-.05,0,p.z+w[2]-.05],[p.x+w[1]+.05,.04,p.z+w[3]+.05]]);tween(.62,t=>g.zeig(clamp((t-.42)/.58,0,1)*1.35-.31,E.out(Math.min(1,t/.62))*1.03)).then(()=>g.frei());return g;}
  /* Drahtschlauch entlang des Wegs wie bei einem gezogenen Profil. hoch: Bogen des Springers */
  function schlauch(x0,z0,x1,z1,h,hoch,r=.33){if(calm)return null;const d=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/d,dz=(z1-z0)/d,n=Math.max(7,Math.round((d+hoch*1.6)/.21)),K=12,L=[],pt=(i,k)=>{const t=i/n,w=TAU*k/K,s=4*hoch*(1-2*t)/d,l=Math.hypot(1,s),c=Math.cos(w)*r,q=Math.sin(w)*r,y=h+4*t*(1-t)*hoch+.40;return[x0+dx*(d*t-q*s/l)-dz*c,y+q/l,z0+dz*(d*t-q*s/l)+dx*c];};
    for(let i=0;i<=n;i++)for(let k=0;k<K;k++){L.push(...pt(i,k),...pt(i,k+1));if(i<n&&k%3===0)L.push(...pt(i,k),...pt(i+1,k));}
    return bahnbild(L,{breite:1.35},[[Math.min(x0,x1)-r-.1,0,Math.min(z0,z1)-r-.1],[Math.max(x0,x1)+r+.1,h+hoch+.4+r+.1,Math.max(z0,z1)+r+.1]]);}
  /* Drahtkugel, die beim Schlagen kurz aufspringt */
  function funke(x,z,y,weit,a=.8,d=.5){if(calm)return;const mat=linienMat({farbe:'#ffd9c8',rand:FARBE.schnitt,breite:1.3,plus:true,form:'kugel'}),g=drahtbild(KUGEL,mat,new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),null);tween(d,t=>{const r=.25+weit*(1-Math.pow(1-t,2.2));g.m.matrix.makeRotationY(t*1.2).setPosition(x,y,z).scale(_s.set(r,r,r));g.m.matrixWorldNeedsUpdate=true;g.a=a*Math.pow(1-t,1.4);mat.uniforms.uA.value=g.a;}).then(()=>g.frei());}
  /* Eine Welle läuft durch ein Drahtgitter über dem Brett. von: Anfangsradius, weit: Weg, hoch: Höhe */
  const GN=gitter(3,24,40);
  function welle(x,z,{von=.2,weit=4.4,hoch=.17,breit=.42,d=.8,a=1,dick=1.45,hebt=true}={}){if(calm)return;const mat=linienMat({farbe:FARBE.draht.w[0],rand:FARBE.draht.w[1],breite:dick,misch:true,form:'welle',vor:.0009}),box=new THREE.Box3(new THREE.Vector3(-3,0,-3),new THREE.Vector3(3,hoch,3)),g=drahtbild(GN,mat,box,_m.makeTranslation(0,.012,0)),u=mat.uniforms,b=breit*2,w={x,z,r:von,b:breit,h:0};if(hebt)wogen.push(w);
    return tween(d,t=>{const r=von+weit*(1-Math.pow(1-t,1.7));g.a=a*(1-t*t);u.uA.value=g.a;u.uW.value.set(x,z,r,breit);w.r=r;w.h=u.uH.value=hoch*(1-t*.7);box.min.set(Math.max(-3,x-r-b),0,Math.max(-3,z-r-b));box.max.set(Math.min(3,x+r+b),hoch,Math.min(3,z+r+b));}).then(()=>{g.frei();if(hebt)wogen.splice(wogen.indexOf(w),1);});}
  const hub=(x,z)=>{let y=0;for(const w of wogen){const d=Math.hypot(x-w.x,z-w.z),u=(d-w.r)/w.b;y=Math.max(y,w.h*Math.exp(-u*u)*Math.min(1,d/.9));}return y;}; // so hoch hebt die Welle eine Figur
  function netz(p,an){const id=p.nid=(p.nid||0)+1,h=HEIGHT[p.type];if(an&&!p.n){p.n=new THREE.Mesh(set.draht[p.type],netzMat(p.ice));p.n.matrixAutoUpdate=false;p.m.add(p.n);p.nt=0;}if(!p.n)return;const a=p.nt,b=an?1:0;
    tween(calm?.01:an?.42:.18,t=>{if(p.nid!==id||!p.n)return;p.nt=lerp(a,b,E.io(t));p.n.material.uniforms.uE.value.y=p.nt*(h+.22);p.n.material.uniforms.uLas.value=an?1:0;}).then(()=>{if(p.nid===id&&!an&&p.n){p.m.remove(p.n);p.n.material.dispose();p.n=null;}});}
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
      const p={m,auf:true,box:g.g.boundingBox,off:0,weg:0,voll:1,tw:0,lage(){return[...m.matrix.elements,this.voll,u.uLa.value,this.tw];},drehe(t){p.tw=t;dm.uniforms.uForm.value.x=t;},
        fest(t){p.voll=t;const y=t>=1?9:t<=0?-9:lerp(g.y0,g.y1,t);u.uEb.value.y=y;k.uniforms.uE.value.y=y;dl.visible=t<1;dm.uniforms.uE.value.set(clamp(y,g.y0,g.y1),g.y1+.001);m.castShadow=t>.05;},laser(y){u.uLa.value=y;},frei(){weg(p);scene.remove(m);mat.dispose();k.dispose();dm.dispose();ds.dispose();}};
      setze(p);teile.push(p);return p;});
    weg(v);pieces=pieces.filter(q=>q!==v);kill(v);
    /* t von 0 bis 1: Die Schnittebene fährt von oben nach unten, über jedem Schnitt hebt sich alles um einen Spalt */
    D.schnitt=t=>{const y=lerp(h+.10,-.42,t),an=clamp(t*9,0,1)*clamp((y+.10)*9,0,1);let o=.10*E.out(clamp((.05-y)/.40,0,1));D.liste.forEach((p,i)=>{if(i&&!p.los&&y<G[i].y0){p.los=true;sfx('klack',{v:.42,r:1.18-.07*(G.length-i),x:v.x});}if(i)o+=gap*E.back(clamp((G[i].y0-y)/.40,0,1));p.off=o;p.laser(y>-.05?y:99);setze(p);});hi.ebene.set(M,y,an);D.top=h+o;hi.achse.set(M,-.06,D.top+.24*clamp(t*5,0,1),clamp(t*6,0,1));};
    D.setze=setze;D.frei=()=>{for(const p of D.liste)p.frei();for(const p of D.liste){const i=teile.indexOf(p);if(i>=0)teile.splice(i,1);}};return D;
  }
  function raeumen(){for(const p of teile.splice(0))p.frei();for(const g of draehte.slice())g.frei();wogen.length=0;zeigt=null;for(const q of hi.alle){q.m.visible=false;q.a=0;}abraeumen();}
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
    const N=p.type==='N',h=N?.20:.15+.03*d,fahrt=N?.42:.19+.05*d,hoch=N?.85:0,da=()=>{p.x=x1;p.z=z1;p.y=0;sfx('zug');};
    if(calm){await tween(.12,t=>{p.y=h*E.out(t);});await tween(fahrt,t=>go(E.io(t)));await tween(.09,t=>{p.y=h*(1-E.in(t));});da();return;}
    // Figur löst sich in Draht auf, gleitet mit Nachbildern zum Ziel und füllt sich dort wieder
    abbauen(p,.15);await tween(.15,t=>{p.y=h*E.out(t);});const id=neu(p),b=richtung(p,x1-x0,z1-z0,HAUCH);schneide(p,0,1);nachbild(p,.55,.42,true);let n=0;const rohr=schlauch(x0,z0,x1,z1,h,hoch);
    await tween(fahrt,t=>{if(rohr){const e=N?E.weich(t):E.io(t);rohr.zeig(e-.75,e+.03);}hi.weg.set(x0,z0,x1,z1,Math.min(1,t*5));go(N?E.weich(t):E.io(t));p.y=h+4*t*(1-t)*hoch;const f=-Math.sin(t*TAU);if(p.akt===id)schneide(p,0,1,0,b.x*f,b.z*f);if(t>.5&&!n){n++;nachbild(p,.32,.30);}});
    await tween(.07,t=>{p.y=h*(1-E.in(t));});da();if(rohr)tween(.36,t=>rohr.zeig(lerp(.25,1,E.io(t)),1.03,1-t*t)).then(()=>rohr.frei());tween(.32,t=>hi.weg.set(x0,z0,x1,z1,1-t));welle(x1,z1,{von:.25,weit:1.05,hoch:.09,breit:.20,d:.46,a:.8,dick:1.2,hebt:false});aufbauen(p,.40,{bg:b});
  }
  let dim=0,dimT=0;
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
    const xa=p.x,za=p.z;await wait(.05);await tween(.19,t=>{const q=E.io(t);p.x=lerp(xa,x1,q);p.z=lerp(za,z1,q);p.y=N?h*(1-t*t)+Math.sin(Math.PI*t)*.12:h*(1-E.in(t));hi.weg.set(x0,z0,x1,z1,1-t);});hi.weg.set(x0,z0,x1,z1,0);p.x=x1;p.z=z1;p.y=0;sfx('schlag');funke(x1,z1,.5,1.25);
    if(!calm)aufbauen(p,.44,{bg:b});welle(x1,z1);
  }

  /* ---------- Königsschlag: Das Licht geht aus. Der Angreifer steigt als Draht über den König und füllt sich dort mit Material.
     Stille – dann stürzt er herab. Risse schießen durch den König, er zerplatzt, und die Zeit bleibt stehen: Die Kamera kreist um die
     schwebenden Trümmer. Dann läuft die Zeit weiter, alles prasselt aufs Brett, und die Druckwelle fegt die Gegner davon ---------- */
  const KUG={P:[[.17,.24],[.62,.21]],R:[[.18,.27],[.45,.20],[.68,.27]],N:[[.18,.28],[.50,.28],[.85,.30]],Q:[[.18,.28],[.50,.20],[.98,.27]],K:[[.18,.28],[.55,.20],[1.0,.27],[1.33,.14]]},DATEN={},daten=t=>DATEN[t]||(DATEN[t]=masse(set.voll[t]));
  const wrack=[],spot={a:0,aT:0,x:0,z:0,r:1.5},knall={x:0,y:.7,z:0,v:0,ziel:0},ring={x:0,y:.7,z:0,r:0,a:0,v:13},blitz={v:0},beben={a:0,t:0,k:7},neg={v:0,t:0},laute=[],bru=bruchstuecke(A.bruch),KUGEL=drahtkugel(3);
  for(const m of[bru.m,bru.spur,bru.ks])scene.add(m);bru.zeigen(false);let ph=null,st=null,vorne=null,klangT=0,klangN=0;
  const zz1=(a,b)=>a+(b-a)*Math.random(),nah=(x,z)=>(a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z),ton=(...a)=>{const s=sfx(...a);if(s)laute.push(s);};
  function abraeumen(){for(const w of wrack.splice(0))w.frei();ph=st=vorne=null;spot.a=spot.aT=blitz.v=beben.a=knall.v=knall.ziel=ring.a=neg.v=0;slow.v=slow.z=1;for(const s of laute.splice(0))s(.25);regieAus();}
  const quer=(x,z,w)=>new THREE.Quaternion().setFromAxisAngle(_s.set(z,0,-x),w); // kippt eine Figur um den Winkel w in Richtung x,z
  /* Figur der Physik übergeben: Ab jetzt fliegt, fällt und rollt sie frei. draht: Sie bleibt vorerst Drahtgeflecht */
  function fallen(p,v,w,draht){
    if(!pieces.includes(p)||!ph)return;pieces=pieces.filter(q=>q!==p);p.frei=true;p.m.material.userData.u.uKipp.value=0;if(p.schnitt)p.schnitt.m0.userData.u.uKipp.value=0;if(!draht){neu(p);schneide(p,null);}if(!p.schnitt)p.m.customDepthMaterial=undefined;p.b.visible=false;const a=teileM(p.m.matrix),kp=ph.koerper(daten(p.type),a.p.toArray(),a.q.toArray(),KUG[p.type]);kp.ton=1.34-.52*HEIGHT[p.type];ph.los(kp,v,w);
    const W={m:p.m,box:set.voll[p.type].boundingBox,kp,p,lage:()=>[...p.m.matrix.elements,p.schnitt?p.schnitt.voll:2],frei(){weg(W);kill(p);}};wrack.push(W);
  }
  /* Der König wird durch seine Bruchstücke ersetzt, noch stehen alle an ihrem Platz. gluehen(g, spalt): Glut im Inneren, Spalt zwischen den Stücken */
  function zerbrechen(v){
    v.kipp=null;pose(v,v.x,v.y,v.z);const M=teileM(v.m.matrix),q=M.q.toArray(),o=M.p.toArray(),mitte=bru.D.map(d=>v3.set(d.com[0],d.com[1]-.62,d.com[2]).applyQuaternion(M.q).toArray());weg(v);pieces=pieces.filter(x=>x!==v);bru.farbe(v.ice);bru.zeigen(true);bru.riss(0);kill(v);
    st={q,o,mitte,teile:null,licht:1,gluehen(g,s){bru.glut(g);bru.D.forEach((d,i)=>{const m=mitte[i],z=s*(.5+.5*Math.random());bru.lage(i,[o[0]+m[0]*s+(Math.random()-.5)*z*.3,o[1]+m[1]*s*.6+s*.3,o[2]+m[2]*s+(Math.random()-.5)*z*.3],q);});}};
    const W={m:bru.m,box:bru.box,kp:null,lage:()=>Array.from(bru.uT.value),frei(){weg(W);bru.zeigen(false);st=null;}};bru.box.min.set(v.x-.6,0,v.z-.6);bru.box.max.set(v.x+.6,1.7,v.z+.6);wrack.push(W);st.gluehen(0,0);
  }
  /* Jedes Stück bekommt seine Geschwindigkeit: unten flach nach außen, oben steil in die Höhe. Das Kreuz fliegt am höchsten */
  function zerplatzen(vx,vz,S,weit){
    const n=bru.n,helden={};[...Array(n-1).keys()].filter(i=>bru.D[i].m<.0034&&bru.D[i].com[1]>.25).sort(()=>Math.random()-.5).slice(0,6).forEach((i,k)=>{helden[i]=k;}); // sechs Stücke fliegen weit vor und kommen der kreisenden Kamera ganz nah
    st.teile=bru.D.map((D,i)=>{const b=ph.koerper(D,st.o,st.q),m=st.mitte[i],kr=i===n-1,h=clamp(D.com[1]/1.25,0,1),a=Math.atan2(m[2],m[0])+zz1(-.45,.45)*(kr?0:1),el=clamp(.07+1.12*Math.pow(h,1.25)+zz1(-.24,.26),.05,1.42),s=(3.2+7.4*Math.sqrt(Math.random()))*Math.pow(.0038/D.m,.16),w=v3.randomDirection().multiplyScalar(zz1(3.5,14)).toArray();
      const k=helden[i];if(k!==undefined){const w=S.az+S.dir*KREIS*(k+.55)/6+zz1(-.1,.1),e=k%2?zz1(.55,.75):zz1(-.05,.03),f=weit*zz1(.40,.52)/.115;b.geist=.34;b.ton=1;b.weit=true;ph.los(b,[Math.sin(w)*Math.cos(e)*f,Math.sin(e)*f+.8,Math.cos(w)*Math.cos(e)*f],v3.randomDirection().multiplyScalar(6).toArray());return b;}
      b.geist=.34;b.ton=clamp(1.08-50*(D.m-.0033),.72,1.16);b.kr=kr;if(kr)ph.los(b,[vx*2.1,9.6,vz*2.1],[vz*9,3,-vx*9]);else ph.los(b,[Math.cos(a)*Math.cos(el)*s,Math.sin(el)*s,Math.sin(a)*Math.cos(el)*s],w);b.weit=i%5<2;return b;});
    bru.spritzen(st.o[0],st.o[2]);
  }
  function truemmer(g){ // Lage der Stücke, Leuchtspuren und Krümel nachführen
    if(!st||!st.teile)return false;const B=bru.box;B.min.set(9,9,9);B.max.set(-9,-9,-9);st.licht=Math.max(0,st.licht-g*.75);bru.glut(.85*st.licht*st.licht);
    st.teile.forEach((b,i)=>{const l=ph.lage(b),r=b.D.r,[x,y,z]=b.x;bru.lage(i,l.x,l.q);v3.set(x-r,y-r,z-r);B.min.min(v3);v3.set(x+r,y+r,z+r);B.max.max(v3);const k=.075;bru.schweif(i,[x-b.v[0]*k,y-b.v[1]*k,z-b.v[2]*k],b.x);});
    bru.schweifZeigen(Math.pow(st.licht,3)*.85);return bru.kruemeln(g,TABLE,3.23);
  }
  /* Drahtgeflecht, das gerade zwischen Kamera und König steht, löst sich auf und kommt danach wieder */
  function freieSicht(){const c=camera.position,{x,z,L}=vorne,a=c.x-x,b=c.z-z,n=Math.hypot(a,b);for(const q of L)if(q.schnitt&&q.schnitt.voll===0){const e=q.m.matrix.elements,u=e[12]-x,w=e[14]-z;const h=1-E.io(clamp(((u*a+w*b)/(n*(Math.hypot(u,w)||1))-.50)/.34,0,1));schneide(q,0,h);q.d.visible=h>.02;}}
  /* Der zweite Stoß: Die einen Stücke fliegen weit davon, die meisten steigen noch einmal hoch und prasseln dann aufs Brett */
  function regnen(){if(st&&st.teile)for(const b of st.teile){if(b.kr)continue;if(b.weit)for(let i=0;i<3;i++)b.v[i]*=1.15;else{b.v[0]=b.v[0]*.38-st.o[0]*.55;b.v[2]=b.v[2]*.38-st.o[2]*.55;b.v[1]=b.v[1]*.65+zz1(1.6,5.2);}}}
  /* Aufprall hörbar machen, je nach Wucht und Größe: Figuren klingen wie beim Ziehen, Trümmer wie Stein */
  function klang(b,s){const n=uTime.value,l=b.leicht;if(n-klangT<(l?.05:.035)||klangN>64||(l&&s<1.4))return;klangT=n;klangN++;if(b.kr)sfx('klack',{v:clamp(s/6,.1,.6),r:1.05,x:b.x[0]||.01});else if(l)sfx('stein',{v:clamp((s-.8)/13,.04,.42),r:b.ton,x:b.x[0]||.01});else sfx(s>2.6?'schlag':'zug',{v:clamp((s-.3)/4.6,.07,.85),r:b.ton||1,x:b.x[0]||.01});}
  /* Von wo nach wo kreist die Kamera? Am Ende steht sie wieder auf der Seite des Spielers, dazwischen verdecken möglichst wenige Figuren den Blick */
  const KREIS=2.75;
  function schauplatz(x,z,p,v){
    let best=1e9,S=null;for(const dir of[1,-1])for(const ende of[.12,.42,.75]){const az=cam.azT+dir*(ende-KREIS);let k=ende*.5;for(let i=0;i<=10;i++){const w=az+dir*KREIS*i/10,c=[Math.sin(w),Math.cos(w)];for(const q of pieces){if(q===p||q===v)continue;const f=(q.x-x)*c[0]+(q.z-z)*c[1],l=Math.abs((q.x-x)*c[1]-(q.z-z)*c[0]);if(f>.3&&l<.7)k+=HEIGHT[q.type]*(1-l)/(1+f)*.3;}}if(k<best){best=k;S={az,dir};}}
    S.rest=pieces.filter(q=>q!==p&&q!==v);return S;
  }
  async function koenig(p,v,x0,z0,x1,z1,d,go,zug){
    const L=pieces.filter(q=>q.ice===v.ice&&q!==v),a=[(x1-x0)/d,(z1-z0)/d];if(opt.leise)opt.leise(true);mark(null);
    if(calm){sfx('schlag');await Promise.all([anfahrt(p,x0,z0,x1,z1,d,go,.4,clamp(1-.92/d,.04,1)),abbauen(v,.4)]);weg(v);pieces=pieces.filter(q=>q!==v);kill(v);const xa=p.x,za=p.z;await tween(.2,t=>{p.x=lerp(xa,x1,t);p.z=lerp(za,z1,t);p.y=.4*(1-t);hi.weg.set(x0,z0,x1,z1,1-t);});hi.weg.set(x0,z0,x1,z1,0);for(const q of L)abbauen(q,.4);mark(null,[],zug);return;}
    const S=schauplatz(x1,z1,p,v),T=pads.t,B=pads.b,oy=H/2-(T+H-B)/2,sicht=(b,h)=>Math.log(Math.max(b*H/W,h*H/(H-T-B))),K=(az,el,fov,y,b,h)=>({az,el,fov,x:x1,y,z:z1,s:sicht(b,h),ox:0,oy}),ck=clock.g.getWorldPosition(new THREE.Vector3()),HO=2.62,OB=1.46;
    ph=physik({klang,hart:clock.g.visible?[[ck.x-1.66,TABLE,ck.z-.74,ck.x+1.66,.5,ck.z+.74]]:[]});klangT=klangN=0;for(const q of pieces)if(q.ice!==v.ice)ph.dazu(q===p?x1:q.x,q===p?z1:q.z,0,1,KUG[q.type]);for(const q of trophies)ph.dazu(q.x,q.z,TABLE,TR_S,KUG[q.type]);
    [...new Set(L.map(q=>q.type))].forEach((t,i)=>wait(.12+.08*i).then(()=>daten(t))); // Massen in Ruhe vorab rechnen
    // Licht aus, ein Scheinwerfer bleibt auf dem König. Alles andere wird zu Draht
    ton('dunkel');spot.x=knall.x=ring.x=x1;spot.z=knall.z=ring.z=z1;spot.r=1.25;spot.aT=.93;if(!post)dimT=.35;schwenk(H>W?K(S.az,.17,46,1.62,2.7,4.7):K(S.az,.17,46,1.98,2.7,5.0),1.05);for(const q of S.rest)wait(.06*Math.hypot(q.x-x1,q.z-z1)).then(()=>{abbauen(q,.35);q.d.material.uniforms.uB.value=.85;});wait(.62).then(()=>{vorne={x:x1,z:z1,L:S.rest};});
    v.kipp=new THREE.Quaternion();p.kipp=new THREE.Quaternion();abbauen(p,.25);await wait(.12);
    const zittern=k=>{if(v.kipp)v.kipp.setFromAxisAngle(_s.set(Math.random()-.5,0,Math.random()-.5).normalize(),k);};
    await tween(.78,t=>{const e=E.io(t);p.x=lerp(x0,x1,e);p.z=lerp(z0,z1,e);p.y=HO*E.weich(Math.min(1,t*1.12));p.kipp.copy(quer(a[0],a[1],.20*Math.sin(Math.PI*t)));zittern(.010*t);});p.kipp=null;
    aufbauen(p,.34);await tween(.30,t=>zittern(.010+.016*t));await tween(.17,t=>{p.y=HO+.24*E.out(t);zittern(.026);}); // ausholen, kein Laut mehr
    // Der Sturz
    const yo=p.y,bahn=t=>[x1,lerp(yo,OB,t),z1];ton('riss',{direkt:true});await tween(.075,t=>{p.y=bahn(t*t)[1];});p.y=OB;spur(p,bahn);
    zerbrechen(v);neg.v=1;neg.t=.055;beben.a=.55;beben.t=0;beben.k=9;if(opt.buzz)opt.buzz([25,30,140]);schwenk(K(S.az+S.dir*.05,.20,50,.86,2.9,3.1),.13,E.out);
    knall.y=.8;await tween(.17,t=>{bru.riss(1.75*E.out(t));if(st)st.gluehen(.25+.75*t,.006+.050*t*t);knall.v=3.2*t*t;p.y=OB-.10*t+zz1(-.014,.014);});
    // Der Knall
    ton('knall',{direkt:true});blitz.v=1.7;knall.y=.72;knall.v=11;knall.ziel=1.0;ring.y=.72;ring.r=.35;ring.a=.62;beben.a=1.5;beben.k=6;zerplatzen(Math.sin(cam.azT),Math.cos(cam.azT),S,Math.exp(sicht(2.9,3.1))/(2*Math.tan(25*Math.PI/180)));const oben=p.y;tween(.06,t=>{p.y=oben*(1-t*t);}).then(()=>{p.b.visible=true;});
    for(const[w,h,b]of[[0,.42,.5],[.13,.26,.55]])wait(w).then(()=>welle(x1,z1,{hoch:h,breit:b,weit:7.6,d:1.05,dick:1.7}));
    {const mat=linienMat({farbe:'#ffd9c8',rand:FARBE.schnitt,breite:1.25,plus:true,form:'kugel'}),g=drahtbild(KUGEL,mat,new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),null);tween(.62,t=>{const r=.35+7.5*(1-Math.pow(1-t,1.5));g.m.matrix.makeRotationY(t*.8).setPosition(x1,.72,z1).scale(_s.set(r,r,r));g.m.matrixWorldNeedsUpdate=true;g.a=.62*Math.pow(1-t,1.3);mat.uniforms.uA.value=g.a;}).then(()=>g.frei());}
    const fort=q=>{const r=Math.max(.7,Math.hypot(q.x-x1,q.z-z1)),e=[(q.x-x1)/r,(q.z-z1)/r],f=1.22-.075*r;fallen(q,[(e[0]*zz1(2.6,3.9)+zz1(-.4,.4))*f,zz1(3.9,5.4)*f,(e[1]*zz1(2.6,3.9)+zz1(-.4,.4))*f],[e[1]*zz1(4,9)*f+zz1(-2,2),zz1(-3,3),-e[0]*zz1(4,9)*f+zz1(-2,2)],!!q.schnitt);};
    const fern=[];for(const q of L){const r=Math.hypot(q.x-x1,q.z-z1);if(r<2.4)wait((r-.7)/26).then(()=>fort(q));else fern.push([q,r]);}
    // Die Zeit bleibt stehen
    schwenk(K(S.az+S.dir*KREIS,.47,40,.92,3.0,3.2),2.42,t=>.12*Math.min(1,t*6)+.88*E.weich(clamp((t-.02)/.98,0,1)));await wait(.115);if(!menu){slow.z=.014;slow.r=55;}beben.k=16;await wait(2.26,true);
    // Die Zeit läuft weiter
    vorne=null;for(const q of S.rest)if(q.d)q.d.visible=true;regnen();slow.z=1;slow.r=60;ton('regen',{direkt:true});if(opt.buzz)opt.buzz([60,30,90,40,40,40,30]);blitz.v=.95;knall.v=8;knall.ziel=0;ring.r=.9;ring.a=.60;beben.a=1.35;beben.k=4.2;beben.t=0;spot.aT=0;dimT=0;mark(null,[],zug);
    for(const w of wrack)if(w.p&&w.p.schnitt)aufbauen(w.p,.38);for(const q of S.rest)if(pieces.includes(q))aufbauen(q,.4);for(const[q,r]of fern)wait((r-2.2)/12).then(()=>fort(q));
    schwenk(totale(S.az+S.dir*KREIS),2.0,t=>.60*(1-Math.pow(1-Math.min(1,t/.32),3))+.40*E.weich(clamp((t-.20)/.80,0,1)));await wait(1.55); // erst ein Stück zurück, der Trümmerregen bleibt groß im Bild, dann ganz in den Überblick
  }
  /* Nachbilder entlang der Bahn, am Anfang vergehen sie zuerst */
  function spur(p,bahn){const alt=[p.x,p.y,p.z];for(let i=0;i<6;i++){const t=i/6;pose(p,...bahn(t));nachbild(p,.25+.5*t,.16+.26*t);}pose(p,...alt);}
  /* Überblick nach dem Einschlag: flach genug, dass umgefallene Figuren echt wirken, mit Platz für die Tafel am Ende */
  function totale(az0){const heim=cam.azT,az=heim+.20*Math.sign(Math.sin(az0-heim)||1),q=pads.links,pts=[];for(const x of[-3.3,3.3])for(const[y,z]of[[-.4,3.3],[-.4,-3.3],[1.3,-2.6]])pts.push([x,y,z]);
    return passt({az,el:.60,fov:24,x:0,y:0,z:0},pts,q?W*.24:8,q?10:pads.t+4,q?W-150:W-8,q?H-10:H-Math.max(pads.b+168,H*.27));}
  /* Partie vorbei: Die Sieger hüpfen der Reihe nach vor Freude */
  async function ende(sieger){
    R.laeuft=false;R.t=0;if(!calm)pieces.filter(p=>p.ice===sieger).sort(nah(0,0)).forEach((p,i)=>wait(.05+i*.07).then(()=>tween(.36,t=>{p.y=1.9*t*(1-t);})).then(()=>{p.y=0;sfx('zug',{v:.30,r:1.1});}));await wait(.45);
  }
  /* Bauer am Ziel: Das Drahtgeflecht des Bauern verdreht sich, wächst zur Dame und füllt sich mit Material */
  async function umbauen(p,ch){
    wait(.27).then(()=>sfx('promote',{x:p.x}));const id=neu(p);await tween(.32,t=>{if(p.akt===id)schneide(p,1-E.io(t),1,1.8*E.in(t));});const q=makePiece(ch);put(q,p.r,p.c);weg(p);pieces=pieces.filter(x=>x!==p);kill(p);pieces.push(q);
    schneide(q,0,0);pose(q,q.x,q.y,q.z);tween(.9,t=>hi.achse.set(q.m.matrix,-.04,HEIGHT[q.type]+.30,Math.min(1,t*6,(1-t)*5)));await rotieren(q,.86);welle(q.x,q.z,{weit:1.8,hoch:.12,breit:.28,d:.6,hebt:false});
  }
  /* Tipp: Ein Drahtbild der Figur macht den vorgeschlagenen Zug vor */
  async function zeigen(m){const p=at(m[0],m[1]);if(!p)return;const h=HEIGHT[p.type],mat=drahtMat('t',{misch:true}),g=drahtbild(set.draht[p.type],mat,set.voll[p.type].boundingBox,p.m.matrix),u=mat.uniforms,q={type:p.type,k:1,s:1,rx:0,ry:p.ry,rz:0,m:g.m,b:{position:new THREE.Vector3()}},x0=X(m[1]),z0=Z(m[0]),x1=X(m[3]),z1=Z(m[2]),hoch=p.type==='N'?.8:.12,da=()=>draehte.includes(g);zeigt=g;
    for(let i=0;i<3&&da();i++){await tween(.72,t=>{if(!da())return;const e=calm?1:E.io(t);pose(q,lerp(x0,x1,e),.04+4*e*(1-e)*hoch,lerp(z0,z1,e));g.a=Math.min(1,t*5)*.95;u.uA.value=g.a;u.uE.value.set(-99,99);});if(i<2){await wait(.34);await tween(.26,t=>{if(!da())return;g.a=.95*(1-t);u.uA.value=g.a;u.uE.value.x=h*t;});}}
  }
  /* Gelegentlich auf dem Startbild: Eine Welle läuft durch das Brett, die Figuren werden zu Draht und wieder fest */
  const PAUSE=12;let bis=6,dran=0; // bis: Sekunden bis zum nächsten Mal
  function schau(k){if(k===3){if(!calm)abtasten();return;}const weite=k===1?p=>Math.hypot(p.x,p.z)/3.6:k===0?p=>(p.x+3)/6:p=>(3-p.z)/6;
    if(k===1)welle(0,0,{hoch:.34,breit:.5,weit:5.4,d:1.7,a:1});else welle(k===0?-60:0,k===0?0:60,{von:56.4,weit:7.2,hoch:.34,breit:.5,d:1.8,a:1});
    for(const p of pieces.slice()){const w=Math.max(0,weite(p));wait(.12+w*.85).then(()=>abbauen(p,.40)).then(ok=>ok&&schwingen(p,.62,.25,.05)).then(()=>{if(pieces.includes(p)&&p.schnitt&&p.schnitt.voll===0)return aufbauen(p,.62);});}
  }

  /* Zeichnungsansicht an und aus: Eine Abtastlinie läuft von links nach rechts durchs Bild */
  const quer0=()=>{const a=pose0?pose0.az:0;uPl.value.x=Math.cos(a);uPl.value.y=-Math.sin(a);},netze=()=>{for(const p of[...pieces,...trophies])planNetz(p);};
  function planFest(){wisch=0;uPl.value.z=uPl.value.w=-99;if(planAn)uPl.value.w=99;netze();bild=0;}
  function plan(an){if(an===planAn)return;planAn=an;if(calm){planFest();wake();return;}const id=wisch=++wischN;quer0();const u=uPl.value;u.z=an?-99:-6.8;u.w=an?-6.8:99;netze();sfx('schnitt',{v:.4,r:1.2});tween(1.15,t=>{if(wisch===id)u[an?'w':'z']=lerp(-6.8,6.8,E.weich(t));}).then(()=>{if(wisch===id)planFest();});}
  let wischN=0;
  /* Partiebeginn: Das Brett wird zur Zeichnung, die Figuren entstehen darauf, dann macht die Abtastlinie alles echt */
  function auftritt(){if(planAn||calm)return;const id=wisch=++wischN,u=uPl.value,da=()=>wisch===id;quer0();u.z=-99;u.w=-6.8;netze();tween(.42,t=>{if(da())u.w=lerp(-6.8,6.8,t);}).then(()=>wait(.55)).then(()=>{if(!da())return;quer0();u.w=99;sfx('schnitt',{v:.4,r:1.2});return tween(1.25,t=>{if(da())u.z=lerp(-6.8,6.8,E.weich(t));});}).then(()=>{if(da())planFest();});}
  /* Startseite: Ein Streifen Zeichnung wandert über das Brett */
  function abtasten(){const id=wisch=++wischN;quer0();const u=uPl.value;u.z=-9.4;u.w=-6.6;netze();tween(3.0,t=>{if(wisch===id){const x=lerp(-6.6,9.4,E.io(t)*.35+t*.65);u.w=x;u.z=x-2.8;}}).then(()=>{if(wisch===id)planFest();});}

  /* ---------- Kamera ---------- */
  /* Eine Kamerastellung: Winkel az, Neigung el, Bildwinkel fov, Blickpunkt x y z, s = Logarithmus der Bildhöhe in Feldern am Blickpunkt, ox oy = Verschiebung in Bildpunkten */
  const cam={az:0,azT:0,el:1,elT:1,zoom:1,zoomT:1,fit:14,home:1,side:0,offY:0,fov:24,uhr:true};
  let W=1,H=1,menu=true,stufe=0,pads={t:90,b:90},level=0,mb=1; // mb: 1 = Startbild, 0 = Spiel
  const VIEWS=[[1.2,1.08],[1.48,1.48],[.86,.72],[1.2,1.08]]; // die vierte ist die CAD-Zeichnung
  let view=0;try{view=clamp(+localStorage.getItem('ms3d-view')||0,0,3);}catch(e){}
  const HERO={az:-.22,el:.72,fov:20,x:0,y:.1,z:.1,s:3,ox:0,oy:0};
  const gross=(d,fov)=>Math.log(2*d*Math.tan(fov*Math.PI/360)),nahe=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a)),sanft=t=>t*t*(3-2*t);
  const misch=(a,b,e)=>{const p={az:lerp(a.az,nahe(a.az,b.az),e)};for(const k of['el','fov','x','y','z','s','ox','oy'])p[k]=lerp(a[k],b[k],e);return p;};
  function place(c,az,el,d,x=0,y=0,z=0){c.position.set(x+Math.sin(az)*Math.cos(el)*d,y+Math.sin(el)*d,z+Math.cos(az)*Math.cos(el)*d);c.lookAt(x,y,z);}
  /* Kamera wirklich dorthin stellen */
  function stellen(P,wx=0,wy=0,roll=0){camera.fov=P.fov;camera.aspect=W/H;camera.near=mb>0||R.w>0?.4:1;place(camera,P.az,Math.max(.05,P.el),Math.exp(P.s)/(2*Math.tan(P.fov*Math.PI/360)),P.x,P.y,P.z);if(roll)camera.rotateZ(roll);camera.setViewOffset(W,H,vo.x=P.ox+wx,vo.y=P.oy+wy,W,H);camera.updateProjectionMatrix();camera.updateMatrixWorld();}
  /* Größe und Verschiebung, mit denen alle Punkte genau in ein Rechteck am Bildschirm passen */
  function passt(P,pts,x0,y0,x1,y1){
    camera.fov=P.fov;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();let lo=4,hi=220,q;
    const box=d=>{place(camera,P.az,P.el,d,P.x,P.y,P.z);camera.updateMatrixWorld();const r=[1e9,1e9,-1e9,-1e9];for(const[x,y,z]of pts)punkt(r,x,y,z);return r;};
    for(let i=0;i<22;i++){const d=(lo+hi)/2;q=box(d);if(q[2]-q[0]>x1-x0||q[3]-q[1]>y1-y0)lo=d;else hi=d;}q=box(hi);if(pose0)stellen(pose0);return{...P,s:gross(hi,P.fov),ox:(q[0]+q[2])/2-(x0+x1)/2,oy:(q[1]+q[3])/2-(y0+y1)/2};
  }
  /* Startbild: Blick schräg von oben, das ganze Brett so groß wie möglich im freien Platz neben bzw. über den Knöpfen. Hohe Blätter wie die Regeln legen sich einfach davor.
     ECK: Ecken des Bretts und Köpfe der Figuren, frei: dieser Platz mit etwas Rand */
  const ECK=[-1,1].flatMap(a=>[-1,1].flatMap(b=>[[3.22*a,0,3.22*b],[3.22*a,-.42,3.22*b],[2.6*a,HEIGHT.R,2.6*b],[1.5*a,HEIGHT.N,2.6*b],[.5*a,HEIGHT.K,2.6*b]]));let frei=[0,0,1,1];
  function fitHero(){
    const wide=W>H&&W>=540,x=wide?(pads.mr||W*.4)+W*.01:0,y=wide?H*.03:(pads.mt||H*.03),z=wide?H*.97:H-(pads.m>H*.6?H*.42:pads.m||H*.42),mw=(W-x)*(wide?.03:.0175),mh=(z-y)*.025;
    frei=[x+mw,y+mh,W-mw,z-mh];Object.assign(HERO,passt({...HERO,az:wide?-.30:-.16,el:wide?.56:.62,fov:36},ECK,...frei));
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
  /* Startseite: Die Kamera steht still. Mit dem Finger lässt sich das Brett drehen, aber nicht zoomen; kurz nach dem Loslassen kehrt sie zurück */
  const hand={w:0,an:false,ruhe:9,p:null,vaz:0,vel:0},ruck={s:0,ox:0,oy:0,el:0};
  function menuP(dt){
    let P={...HERO,az:HERO.az+heldA};if(heldA!==heldT)P=passt(P,ECK,...frei); // auch beim Umdrehen bleibt das ganze Brett im Bild
    if(hand.w>0){const h=hand.p;
      if(!hand.an){h.az+=hand.vaz*dt;h.el+=hand.vel*dt;const k=Math.exp(-dt*3.1);hand.vaz*=k;hand.vel*=k;}h.el=clamp(h.el,.06,1.5);const z=passt({...HERO,az:h.az,el:h.el},ECK,...frei),q=1-Math.exp(-dt*9);for(const k of['s','ox','oy'])h[k]+=(z[k]-h[k])*q; // auch gedreht bleibt immer das ganze Brett im Bild
      hand.ruhe+=dt;if(hand.an||hand.ruhe<4)hand.w=1;else hand.w=Math.max(0,hand.w-dt/2.4);P=misch(P,h,sanft(hand.w));}
    const k=Math.exp(-dt*4.5);for(const q in ruck){ruck[q]*=k;P={...P,[q]:P[q]+ruck[q]};}return P;
  }
  function greifen(){if(hand.w<1){hand.p={...menuP(0)};hand.vaz=hand.vel=0;}hand.w=1;hand.ruhe=0;wake();}
  /* Regie beim Königsschlag: eigene Kamerafahrt, danach geht es sanft zurück in die Spielansicht */
  const R={w:0,wT:0,p:null,t:0,laeuft:false};
  function schwenk(ziel,d,e=E.weich){if(menu)return wait(d,true);const a={...(R.w>0?R.p:pose0)};R.p=a;R.w=R.wT=1;R.laeuft=true;const id=R.id=(R.id||0)+1;return tween(d,t=>{if(R.id===id)R.p=misch(a,ziel,e(t));},true);}
  function regieAus(behalten){if(R.w>0&&pose0)R.p={...pose0};if(R.wT&&behalten){const P=R.p;cam.az=cam.azT=nahe(cam.az,P.az);cam.el=cam.elT=P.el;cam.zoom=cam.zoomT=clamp(Math.exp(P.s-gross(cam.fit,cam.fov)),.4,1.5);}R.wT=0;R.laeuft=false;R.id=(R.id||0)+1;}
  const vo={x:0,y:0};let pv=[],still=0,pose0=null;
  function updateCam(dt){
    const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;if(Math.abs(cam.azT-cam.az)<6e-4)cam.az=cam.azT;if(Math.abs(cam.elT-cam.el)<6e-4)cam.el=cam.elT;if(Math.abs(cam.zoomT-cam.zoom)<6e-4)cam.zoom=cam.zoomT; // unsichtbaren Rest der Bewegung abschneiden, damit das Bild früher ganz scharf wird
    if(menu&&mb===1&&heldA!==heldT){const t=nahe(heldA,heldT);heldA+=(t-heldA)*g;if(Math.abs(t-heldA)<6e-4)heldA=heldT;}
    const sz=menu?heldT:cam.side,rt=sz+Math.round((rigA-sz)/TAU)*TAU;rigA+=(rt-rigA)*g;if(Math.abs(rt-rigA)<6e-4)rigA=rt;rig.rotation.y=rigA;scene.environmentRotation.y=rigA;
    mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);const e=uWeit.value=sanft(mb);
    let P={az:cam.az,el:cam.el,fov:cam.fov,x:0,y:0,z:0,s:gross(cam.fit*cam.zoom,cam.fov),ox:0,oy:cam.offY};if(e>0)P=misch(P,menuP(dt),e);
    R.w=R.wT?1:Math.max(0,R.w-dt/.95);if(R.w>0){if(!R.laeuft&&R.wT){R.t+=dt;const q=R.p;P={...q,az:q.az+.17*Math.sin(R.t*.55)*Math.exp(-R.t*.16)*(1-sanft(clamp((R.t-9)/6,0,1)))};}else P=misch(P,R.p,sanft(R.w));}pose0=P;
    const wb=beben.a>0?beben.a*Math.max(7,H*.017):0,bt=beben.t;if(wb)P={...P,s:P.s+beben.a*.055}; // der Knall stößt auch die Kamera zurück
    stellen(P,wb*(.7*Math.sin(bt*61)+.4*Math.sin(bt*103+1)),wb*(.7*Math.cos(bt*53)+.4*Math.sin(bt*89)),wb?beben.a*.016*Math.sin(bt*47):0);
    clock.g.visible=e<.96&&cam.uhr&&!(R.wT&&spot.aT>0);const pt=H>W;clock.g.position.set(pt?0:pads.links?-5.2:5.7,TABLE,(pt?cam.uz:pads.links?2.1:0)-e*24);
    const nv=[camera.position.x,camera.position.y,camera.position.z,camera.rotation.x,camera.rotation.y,camera.rotation.z,camera.fov,vo.x*.01,vo.y*.01];still=pv.length?Math.max(...nv.map((v,i)=>Math.abs(v-pv[i]))):1;pv=nv;
  }
  function setSide(b,snap){const base=b?Math.PI:0;cam.azT=base+Math.round((cam.az-base)/TAU)*TAU;cam.side=base;if(snap){cam.az=cam.azT;if(!mb)rigA=base;}wake();}
  /* Startseite: von welcher Seite man aufs Brett schaut. Hat man gerade von Hand gedreht, geht es von dort aus weiter */
  function setHeld(b,snap){if(menu&&hand.w>0){const P=menuP(0);hand.w=0;heldA=P.az-HERO.az;for(const q in ruck)ruck[q]=P[q]-HERO[q];}heldT=b?Math.PI:0;if(snap)heldA=rigA=heldT;wake();}
  function nextView(){const off=R.wT||Math.abs(cam.elT-cam.home)>.04||Math.abs(cam.zoomT-1)>.04||Math.abs(cam.azT-cam.az)>.04||Math.abs(((cam.az-cam.side)%TAU))>.06;if(!off){view=[3,2,0,1][view]; // Schräg, CAD-Zeichnung, Von oben, Flach
    try{localStorage.setItem('ms3d-view',view);}catch(e){}fitCam();}resetView();plan(view===3);return view;}
  function resetView(){regieAus();setSide(cam.side>1);cam.elT=cam.home;cam.zoomT=1;}

  /* ---------- Bedienung: Tippen, Drehen, Zoomen ---------- */
  const ptr=new Map();let moved=0,pinch=0,multi=false,zuletzt=0;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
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
  canvas.addEventListener('pointermove',e=>{const q=ptr.get(e.pointerId);if(!q)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;
    if(ptr.size===1&&!multi){moved+=Math.hypot(dx,dy);if(moved<=9)return;const a=-dx/W*3.2*(W>H?1.4:1),b=dy/H*2.6;canvas.classList.add('zieht');
      if(menu){greifen();hand.an=true;hand.p.az+=a;hand.p.el=clamp(hand.p.el+b,.06,1.5);const n=performance.now(),t=Math.max(.008,(n-zuletzt)/1000);zuletzt=n;if(t<.12){hand.vaz=lerp(hand.vaz,clamp(a/t,-5,5),.4);hand.vel=lerp(hand.vel,clamp(b/t,-2,2),.4);}else hand.vaz=hand.vel=0;}
      else if(!R.laeuft){if(R.wT)regieAus(true);cam.azT+=a;cam.elT=clamp(cam.elT+b,.3,1.5);wake();}}
    else if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch){if(!menu&&!R.laeuft){if(R.wT)regieAus(true);cam.zoomT=clamp(cam.zoomT*pinch/d,.4,1.5);wake();}}pinch=d;}});
  const up=e=>{const had=ptr.delete(e.pointerId);if(!ptr.size){canvas.classList.remove('zieht');if(hand.an){hand.an=false;hand.ruhe=0;if(performance.now()-zuletzt>90)hand.vaz=hand.vel=0;}}
    if(had&&e.type==='pointerup'&&!ptr.size&&!multi&&moved<=9){const b=canvas.getBoundingClientRect(),q=pick(e.clientX-b.left,e.clientY-b.top);if(!menu){if(opt.onTap)opt.onTap(q);}else if(q.sq&&!calm&&wogen.length<4){sfx('select',{x:q.sq[1]-2.5});welle(X(q.sq[1]),Z(q.sq[0]),{von:.1,weit:5.6,hoch:.30,breit:.45,d:1.3});}}}; // auf der Startseite löst Antippen eine Welle aus
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(clamp(e.deltaY*(e.deltaMode?18:1),-160,160)*.0014);if(!menu&&!R.laeuft){if(R.wT)regieAus(true);cam.zoomT=clamp(cam.zoomT*f,.4,1.5);wake();}},{passive:false}); // gezoomt wird nur im Spiel

  /* ---------- Bild ---------- */
  // Zurück aus einer anderen App: neu zeichnen, bei Bedarf Licht und Zwischenbilder neu aufbauen
  for(const e of['visibilitychange','pageshow','focus'])addEventListener(e,()=>{if(post){post.voll=false;bild=Math.min(bild,QUAL[level].n-1);}wake();},true);
  canvas.addEventListener('webglcontextrestored',()=>{licht();spg.rt=null;spg.leer.needsUpdate=true;clock.anzeige();renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;try{post=new Post(renderer);}catch(e){post=null;level=3;}build();});
  let post=null,dprNow=1,dMax=3;try{post=new Post(renderer);uMaske.value=1;}catch(e){post=null;scene.environment=null;scene.add(new THREE.HemisphereLight(0xffffff,0x9aa8a0,1.25));} // sehr alte Geräte: einfacheres Licht
  function build(){
    const q=QUAL[level];dprNow=Math.min(window.devicePixelRatio||1,post?dMax:2,Math.sqrt(4.2e6/(W*H)));renderer.setPixelRatio(dprNow);uPx.value=dprNow;uStrich.value=Math.min(1,.64+.36/dprNow);renderer.setSize(W,H,false);const w=Math.round(W*dprNow),h=Math.round(H*dprNow);
    if(sun.shadow.mapSize.x!==q.map){sun.shadow.mapSize.set(q.map,q.map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}sun.shadow.radius=q.taps;
    if(post)post.size(w,h,{s:Math.min(1,q.s/dprNow),msaa:q.msaa});
    bild=0;rest=null;bew=[];wake();
  }
  function resize(){const b=canvas.parentElement.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);fitCam();build();}
  const effekte=()=>(wisch?1:0)+spot.a+knall.v+ring.a+blitz.v+beben.a+neg.v;
  const werte=()=>{let effekt=null;if(spot.a+knall.v+ring.a+neg.v>.001){const m=camera.projectionMatrix.elements,p=(x,y,z)=>{v3.set(x,y,z).project(camera);return[(v3.x+1)/2,(v3.y+1)/2];},s=Math.exp(pose0.s);
      effekt={spot:[spot.x,spot.z,spot.r,spot.a],schirm:[...p(spot.x,.62,spot.z),clamp(1.3*spot.r/s,.12,.6)],knall:[knall.x,knall.y,knall.z,knall.v],ring:[...p(ring.x,ring.y,ring.z),ring.r/s,ring.a],neg:neg.v,lin:[1/m[0],1/m[5],m[8],m[9]],welt:camera.matrixWorld};}
    return{effekt,exp:(1-dim)*(1+blitz.v),glow:.20,vig:.18,ao:.62,kon:1,px:[1/W,1/H],ss,strich:Math.max(.85,uStrich.value),pr:(t=>[t*H/W,t])(1/Math.tan(camera.fov*Math.PI/360))};};
  /* Spiegelbild der Figuren: dieselbe Szene ohne Brett und Tisch, von unter dem Brett aus gesehen, mit einfacheren Schatten. Danach weichgezeichnet und verkleinert */
  const _u=new THREE.Vector3(),_z=new THREE.Vector3(),_d=new THREE.Matrix4();
  function spiegeln(){
    spg.neu=false;const e=uWeit.value,el=pose0?pose0.el:1;spg.uSp.value=post&&R.w===0?Math.max(e,1-sanft(clamp((el-.62)/.22,0,1))):0;if(spg.uSp.value<.01){spg.uSp.value=0;return;}
    const r=[1e9,1e9,-1e9,-1e9];camera.updateMatrixWorld();for(const x of[-3.25,3.25])for(const z of[-3.25,3.25])punkt(r,x,0,z);const x=Math.max(0,r[0])-8,y=Math.max(0,r[1])-8,w=Math.min(W,r[2])+8-x,h=Math.min(H,r[3])+8-y;if(w<24||h<24){spg.uSp.value=0;return;}
    const b=Math.max(64,Math.ceil(Math.min(post.w,post.h*1.3,1500)*.42)),t=Math.max(64,Math.ceil(b*.62)),a=spg.auge,c=spg.cam;
    if(!spg.rt||spg.rt.width!==b||spg.rt.height!==t){if(spg.rt){spg.rt.dispose();spg.kl.dispose();}spg.rt=new THREE.WebGLRenderTarget(b,t,{type:THREE.HalfFloatType});spg.kl=new THREE.WebGLRenderTarget(b,t,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});}
    a.fov=camera.fov;a.aspect=camera.aspect;a.near=camera.near;a.far=camera.far;a.setViewOffset(W,H,vo.x+x,vo.y+y,w,h);
    // dieselbe Kamera unter dem Brett: Ort und Blick gespiegelt, der Bildausschnitt steht dadurch auf dem Kopf
    _d.extractRotation(camera.matrixWorld);c.position.setFromMatrixPosition(camera.matrixWorld);_z.set(0,0,-1).applyMatrix4(_d).add(c.position);c.position.y*=-1;_z.y*=-1;_u.set(0,1,0).applyMatrix4(_d);c.up.set(-_u.x,_u.y,-_u.z);c.lookAt(_z);c.updateMatrixWorld();
    c.projectionMatrix.copy(a.projectionMatrix);c.projectionMatrix.elements[9]*=-1;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();spg.uM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const B0=uBild.value.x,B1=uBild.value.y,sr=sun.shadow.radius,sm=renderer.shadowMap,neu=sm.needsUpdate,uhr=clock.g.visible,weg=[],fig=new Set([...pieces,...teile,...wrack].map(p=>p.m)),k=spg.uSp.value;
    if(sun.shadow.map)sm.needsUpdate=false; // Schatten macht erst der Hauptdurchgang mit allen Dingen
    for(const o of scene.children)if(o!==rig&&o.visible&&!fig.has(o)){o.visible=false;weg.push(o);}clock.g.visible=false;sun.shadow.radius=5;uBild.value.set(w,h);uSpieg.value=1;spg.uSp.value=0;const st=uStrich.value;uStrich.value=0; // feine Kanten würden im kleinen Spiegelbild nur flimmern
    renderer.setRenderTarget(spg.rt);renderer.clear();renderer.render(scene,c);uSpieg.value=0;uStrich.value=st;spg.uSp.value=k;uBild.value.set(B0,B1);sun.shadow.radius=sr;clock.g.visible=uhr;for(const o of weg)o.visible=true;if(sun.shadow.map)sm.needsUpdate=neu;
    post.weich(spg.rt,spg.kl);spg.uT.value=spg.kl.texture;
  }
  function render(){
    alleNachbarn();renderer.shadowMap.needsUpdate=true;sun.shadow.radius=QUAL[level].taps;spiegeln();
    if(!post){renderer.toneMappingExposure=1-dim;renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
    uPx.value=dprNow*Math.min(1,QUAL[level].s/dprNow);post.render(scene,camera,werte());uPx.value=dprNow;
  }
  /* Steht alles still, wird das Bild in voller Auflösung mehrfach leicht versetzt gezeichnet und gemittelt: glatte Kanten, weiche Schatten */
  const taste=(i,x=0,y=0,w=W,h=H)=>{sun.shadow.radius=Math.max(9,QUAL[level].taps)+(i%63+1)/64;camera.setViewOffset(W,H,vo.x+x+(halton(i%64+1,2)-.5)/dprNow,vo.y+y+(halton(i%64+1,3)-.5)/dprNow,w,h);uBild.value.set(w,h);},ruhig=()=>{camera.setViewOffset(W,H,vo.x,vo.y,W,H);uBild.value.set(W,H);};
  function standbild(raw){
    const n=QUAL[level].n;if(bild>2&&raw>.18&&dMax>1.7){dMax=Math.max(1.7,Math.min(dMax,dprNow)*.78);build();return;}
    const i=bild,p=werte();if(!i){alleNachbarn();merken();}renderer.shadowMap.needsUpdate=!i;if(!i||spg.neu)spiegeln();taste(i);
    post.sample(scene,camera,i,p,null,!i);bild++;restN++;if(bild>=4)post.zeige(p);ruhig();
  }
  /* Zieht nur eine Figur, wird nur ihr Bereich neu gezeichnet – dafür auch in Bewegung in voller Schärfe */
  const sonne=new THREE.Vector3(),dazu=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
  const v4=new THREE.Vector3(),punkt=(r,x,y,z)=>{v4.set(x,y,z).project(camera);const a=(v4.x+1)/2*W,b=(1-v4.y)/2*H;r[0]=Math.min(r[0],a);r[1]=Math.min(r[1],b);r[2]=Math.max(r[2],a);r[3]=Math.max(r[3],b);};
  const kiste=(M,x0,y0,z0,x1,y1,z1,g,auf)=>{const r=[1e9,1e9,-1e9,-1e9],e=M.elements,s=Math.hypot(e[4],e[5],e[6]);for(let i=0;i<8;i++){v3.set(i&1?x1:x0,i&2?y1:y0,i&4?z1:z0).applyMatrix4(M);punkt(r,v3.x,v3.y,v3.z);if(auf){v3.x-=e[12];v3.y-=e[13];v3.z-=e[14];v3.applyMatrix3(uAuf.value).addScaledVector(uSchub.value,s);v3.x+=e[12];v3.y+=e[13];v3.z+=e[14];}const{x,y,z}=v3,k=(y-g)/sonne.y;punkt(r,x-sonne.x*k,g,z-sonne.z*k);}return r;}; // samt Schatten (auf: Schatten der aufrechten Figur)
  const koerperR=(M,a,b)=>{const r=[1e9,1e9,-1e9,-1e9];for(let i=0;i<8;i++){v3.set(i&1?b.x:a.x,i&2?b.y:a.y,i&4?b.z:a.z).applyMatrix4(M);punkt(r,v3.x,v3.y,v3.z);}return[r[0]-6,r[1]-6,r[2]+6,r[3]+6];};
  const spiegelR=(r,M,a,b)=>{if(spg.uSp.value>0)for(let i=0;i<8;i++){v3.set(i&1?b.x:a.x,i&2?b.y:a.y,i&4?b.z:a.z).applyMatrix4(M);punkt(r,v3.x,-Math.max(0,v3.y),v3.z);}}; // Platz fürs Spiegelbild
  const bereich=p=>{if(!p.b){const a=p.box.min,b=p.box.max,r=kiste(p.m.matrix,a.x,a.y,a.z,b.x,b.y,b.z,0,p.auf);spiegelR(r,p.m.matrix,a,b);return[r[0]-8,r[1]-8,r[2]+8,r[3]+8];}
    const a=set.voll[p.type].boundingBox.min,b=set.voll[p.type].boundingBox.max,r=kiste(p.m.matrix,a.x,a.y,a.z,b.x,b.y,b.z,p.trophy?TABLE:0,true),q=p.b.position,w=.9*p.s;if(!p.trophy)spiegelR(r,p.m.matrix,a,b);for(const x of[-w,w])for(const z of[-w,w])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-8,r[1]-8,r[2]+8,r[3]+8];};
  const lage=p=>p.lage?p.lage():[p.x,p.y,p.z,p.rx,p.ry,p.rz,p.s,p.lift,p.m.visible?1:0,p.schnitt?p.schnitt.voll:2,p.schnitt?p.schnitt.draht:0,p.schnitt?p.schnitt.form:0,p.nt||0,p.hub||0],dinge=()=>[...pieces,...trophies,...teile,...wrack,...draehte,...hi.alle],mk=m=>m.visible?m.material.id:0,feld=m=>{const r=[1e9,1e9,-1e9,-1e9],q=m.position;for(const x of[-.5,.5])for(const z of[-.5,.5])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-3,r[1]-3,r[2]+3,r[3]+3];};
  const uhrR=()=>{const r=kiste(clock.g.matrixWorld,-1.75,0,-1.1,1.75,1.5,1.1,TABLE);return[r[0]-14,r[1]-14,r[2]+14,r[3]+14];};
  let uhrNeu=false;
  function merken(){uhrNeu=false;camera.updateMatrixWorld();sonne.copy(sun.position).applyAxisAngle(ax.set(0,1,0),rigA).normalize();oblique();for(const p of dinge()){p.rk=p.m.visible?bereich(p):null;p.lg=lage(p);}for(const m of marks)m.k0=mk(m);clock.k0=clock.but.w.position.y+'|'+clock.sec;}
  function vergleichen(){stehende();for(const p of dinge()){const l=lage(p);if(!p.lg||l.length!==p.lg.length||l.some((v,i)=>Math.abs(v-p.lg[i])>1e-4)){const n=p.m.visible?bereich(p):null,z=dazu(p.rk,n);if(z)bew.push(z);p.rk=n;p.lg=l;spNeu=true;if(p.sh!==undefined&&!p.frei)nachbarn(p);}}
    if(spNeu&&!bew.length){spNeu=false;for(const p of pieces)if(nachbarn(p)&&p.m.visible){const a=set.voll[p.type].boundingBox;bew.push(koerperR(p.m.matrix,a.min,a.max));}}
    for(const m of marks)if(mk(m)!==m.k0){m.k0=mk(m);bew.push(feld(m));}const u=clock.but.w.position.y+'|'+clock.sec;if(u!==clock.k0){clock.k0=u;uhrNeu=false;if(clock.g.visible)bew.push(uhrR());}}
  const teilbar=()=>post&&bild>=2&&(mb===0||mb===1)&&still<2e-5&&Math.abs(dim)<.002&&effekte()<.002;
  function ausschnitt(R,neu,mal,schatten=neu){
    const D=dprNow,x0=Math.max(0,Math.floor(R[0]*D)),y0=Math.max(0,Math.floor(R[1]*D)),x1=Math.min(Math.round(W*D),Math.ceil(R[2]*D)),y1=Math.min(Math.round(H*D),Math.ceil(R[3]*D)),w=x1-x0,h=y1-y0;if(w<4||h<4)return[];
    const F=[x0,Math.round(H*D)-y1,w,h],p=werte(),k=mal||clamp(Math.floor(QUAL[level].mp/(w*h)),1,6);renderer.shadowMap.needsUpdate=schatten;
    for(let i=0;i<k;i++){taste(zz,x0/D,y0/D,w/D,h/D);post.sample(scene,camera,zz,p,F,neu&&!i);zz++;}ruhig();return[F]; // was sich auf der Leinwand ändert
  }
  const groesse=R=>Math.max(0,Math.min(W,R[2])-Math.max(0,R[0]))*Math.max(0,Math.min(H,R[3])-Math.max(0,R[1]))*dprNow*dprNow;
  /* Viele kleine veränderte Bereiche zu höchstens drei zusammenfassen, sodass möglichst wenig Fläche neu gezeichnet wird */
  function buendeln(L){L=L.filter(R=>groesse(R)>0);for(;;){let a=-1,b=-1,k=1e12;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const z=groesse(dazu(L[i],L[j]))-groesse(L[i])-groesse(L[j]);if(z<k){k=z;a=i;b=j;}}if(a<0||(k>1.2e5&&L.length<4))return L;const z=dazu(L[a],L[b]);L.splice(b,1);L[a]=z;}}
  function malen(){ // nach jedem Schritt: Teilbilder, wenn möglich, sonst das ganze Bild
    const ganz=()=>{bild=0;rest=null;bew=[];render();};if(!teilbar()){ganz();return;}
    vergleichen();const mp=QUAL[level].mp,B=buendeln(bew);bew=[];if(!B.length&&!rest)return;let g=0;const L=[];if(B.length)spiegeln();
    if(B.length){g=B.reduce((s,R)=>s+groesse(R),0);if(g>mp*1.4){ganz();return;}B.forEach((R,i)=>{L.push(...ausschnitt(R,true,clamp(Math.floor(mp/g),1,6),!i));rest=dazu(rest,R);});restN=0;}
    if(rest&&(!g||groesse(rest)+g<mp*1.2)){L.push(...ausschnitt(rest,false,1));if(!g)restN++;}post.zeige(werte(),L);
  }
  function step(dt){
    dt=Math.min(dt,.05);slow.v+=(slow.z-slow.v)*(1-Math.exp(-dt*slow.r));
    const g=dt*slow.v;uTime.value+=g;tickClock(dt);
    for(const t of tweens.slice()){if(!tweens.includes(t))continue;t.t+=t.echt?dt:g;const q=Math.min(1,t.t/t.d);t.f(q);if(q>=1){tweens.splice(tweens.indexOf(t),1);t.res();}}
    let fliegt=false;if(ph){ph.weiter(g);for(const w of wrack)if(w.kp){const l=ph.lage(w.kp);w.m.matrix.compose(_o.fromArray(l.x),_q.fromArray(l.q),_s.set(1,1,1));w.m.matrixWorldNeedsUpdate=true;}fliegt=truemmer(g)||!ph.ruhig();}
    {const z=menu?0:spot.aT;spot.a+=(z-spot.a)*(1-Math.exp(-dt*(z?6:9)));if(!z&&spot.a<.002)spot.a=0;}blitz.v*=Math.exp(-dt*11);if(blitz.v<.002)blitz.v=0;beben.a*=Math.exp(-dt*beben.k);beben.t+=dt;if(beben.a<.01)beben.a=0;knall.v+=((menu?0:knall.ziel)-knall.v)*(1-Math.exp(-dt*7));if(!knall.ziel&&knall.v<.004)knall.v=0;
    if(ring.a>0){ring.r+=g*ring.v;ring.a*=Math.exp(-g*2.6-(ring.a>.16?dt*9*(1-slow.v):0));if(ring.a<.01||ring.r>16)ring.a=0;}if(neg.v&&(neg.t-=dt)<=0)neg.v=0;
    updateCam(dt);oblique();if(vorne)freieSicht();let lifting=0;
    for(const p of pieces){const l=p.lift+(p.float-p.lift)*(1-Math.exp(-dt*11));lifting=Math.max(lifting,Math.abs(l-p.lift));p.lift=l;p.m.material.userData.u.uSel.value=l;const w=p.hub=wogen.length&&p.r>=0?hub(p.x,p.z):0,f=l*.20+w;p.b.position.y=.006;pose(p,p.x,p.y+f,p.z);const h=Math.max(0,p.y+f),bs=p.s*Math.max(.001,(1-h*.5)*(1-p.grund));p.b.rotation.y=ob.a;p.b.scale.set(bs,bs,bs*ob.flach);}
    if(selP){const a=Math.min(1,selA+dt*4);if(a!==selA){selA=a;need=3;}hi.achse.set(selP.m.matrix,-.04,HEIGHT[selP.type]+.04+.26*E.out(selA),selA);}
    for(const p of trophies){p.b.position.y=TABLE+.008;pose(p,p.x,p.y,p.z);p.b.rotation.y=ob.a;const bs=p.s*Math.max(.001,1-p.grund);p.b.scale.set(bs,bs,bs*ob.flach);}
    dim+=(dimT-dim)*(1-Math.exp(-dt*(dimT>dim?5:4)));
    if((menu&&(mb<1||hand.w>0||heldA!==heldT))||(!menu&&mb>0)||tweens.length||R.laeuft||(R.wT&&R.t<16)||(R.w>0&&!R.wT)||fliegt||effekte()>.002||lifting>.0004||still>2e-5||Math.abs(dim-dimT)>.002)need=3;
  }
  function tickClock(dt){const c=clock;if(menu&&mb===1&&!calm&&!hand.w&&!document.hidden&&(bis-=dt)<=0){bis=PAUSE;schau((dran+++3)%4);}{const n=performance.now(),d=opt.manual?dt:Math.min(1,(n-c.z)/1000);c.z=n;if(c.on&&!menu){c.t[c.on]+=d;if(c.lim&&c.t[c.on]>=c.lim&&opt.onAblauf)opt.onAblauf(c.on);}}const sec=Math.floor(c.t.w)+'/'+Math.floor(c.t.b)+(c.on||'x');
    if(sec!==c.sec){c.sec=sec;if(c.g.visible||menu){c.anzeige();uhrNeu=true;}if(opt.onUhr)opt.onUhr();}
    for(const s of['w','b']){const y=c.hoch-(c.on===s?.07:0),b=c.but[s].position;if(Math.abs(y-b.y)>.001){b.y+=(y-b.y)*(1-Math.exp(-dt*14));wake();}}}
  function uhrBild(){uhrNeu=false;clock.k0=clock.but.w.position.y+'|'+clock.sec;if(clock.g.visible)post.zeige(werte(),ausschnitt(uhrR(),true,6,false));} // nur die Ziffern der Uhr neu zeichnen
  let lastT=0,run=true,ab=0,lahm=0;const fr=[];
  function loop(now){
    if(!run)return;requestAnimationFrame(loop);const raw=(now-lastT)/1000;lastT=now;if(raw<=0)return;
    if(need<=0){tickClock(raw>.25?.016:raw);if(need<=0){fr.length=0;if(post){if(bild<QUAL[level].n)standbild(raw);else if(rest){if(restN<QUAL[level].n){restN++;post.zeige(werte(),ausschnitt(rest,false,1));}else rest=null;}else if(uhrNeu)uhrBild();}return;}} // steht alles still, ruht auch die Grafik – das schont den Akku
    need--;step(raw>.25?.016:raw);malen();
    // Tempo messen (mittlerer Wert, einzelne Ruckler zählen nicht) und bei Bedarf sparsamer zeichnen
    if(!ab)ab=now+1200;if(now<ab)return;let ms=0;
    if(raw>=.25){if(++lahm>=4)ms=999;}else{lahm=0;if(fr.push(raw)>=48){fr.sort((a,b)=>a-b);ms=fr[28]*1000;fr.length=0;}}
    if(ms>24&&level<QUAL.length-1){level=Math.min(QUAL.length-1,level+(ms>60?2:1));fr.length=lahm=0;ab=now+800;if(!menu)try{localStorage.setItem('ms3d-q2',level);}catch(e){}build();}
  }
  try{const q=+localStorage.getItem('ms3d-q2');if(q>0&&q<QUAL.length)level=Math.max(level,q-1);}catch(e){}
  if(opt.level!==undefined)level=opt.level;stufe=level;
  addEventListener('resize',resize);resize();cam.el=cam.elT=cam.home;clock.anzeige();
  /* Alle Darstellungen einmal unsichtbar hinter dem Ladebild zeichnen: So ruckelt es beim ersten Schlagen nicht */
  {updateCam(0);oblique();render(); // erst ein leeres Bild: Die Schattenprogramme richten sich nach dem Licht des vorigen Bildes
    const q=['P','p','P','p'].map((c,i)=>{const p=makePiece(c);put(p,2,2+(i>>1));if(i<2)schneide(p,.5,1);return p;});_t.identity();const M=new THREE.Matrix4();hi.ebene.set(M,.3,1);hi.achse.set(M,0,1,1);hi.weg.set(0,0,0,1,1);const g1=drahtbild(set.draht.P,drahtMat('w',{misch:true}),null),g2=drahtbild(GN,linienMat({farbe:'#000',misch:true,form:'welle'}),null);marks.slice(0,4).forEach((m,i)=>{m.material=MM[['move','hit','sel','last'][i]];m.visible=true;});
    bru.vorwaermen(true);const g6=bahnbild([0,0,0,0,1,0],{},[[0,0,0],[0,1,0]]);g6.zeig(-1,2);const g5=new THREE.Mesh(set.draht.P,PN[0]);g5.frustumCulled=false;scene.add(g5);const g3=drahtbild(KUGEL,linienMat({farbe:'#000',plus:true,form:'kugel'}),null),g4=drahtbild(set.draht.P,linienMat({farbe:'#000',plus:true}),null);
    updateCam(0);oblique();clock.g.visible=true;clock.g.position.set(0,TABLE,0);render();bru.vorwaermen(false);q.forEach(p=>scene.remove(p.m,p.b));scene.remove(g6.m,g5,g1.m,g2.m,g3.m,g4.m);draehte.length=0;raeumen();mark(null);} // die Muster bleiben erhalten, damit die Programme nicht verworfen werden
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;

  return{zeigen,schau,kamera:()=>pose0,setTurn(s,reset){if(reset)clock.t={w:0,b:0};clock.on=s;clock.sec=-1;wake();},setZeit(l,t){clock.lim=l||0;clock.t=t?{...t}:{w:0,b:0};clock.sec=-1;wake();},zeiten:()=>({...clock.t}),setBoard,animateMove,mark,setSide,setHeld,resetView,nextView,step,render,resize,cam,scene,THREE,hero:HERO,fertig(){bild=0;rest=null;bew=[];while(post&&bild<QUAL[level].n)standbild(0);if(!post)render();},tick(dt){need--;step(dt);if(need>0)malen();else if(post&&bild<QUAL[level].n)standbild(0);else if(rest&&restN<QUAL[level].n){restN++;post.zeige(werte(),ausschnitt(rest,false,1));}else if(uhrNeu&&post)uhrBild();return{bild,need,teil:!!rest,rest};},busy:()=>tweens.length>0,idle:()=>need<=0,grund:()=>({need,tw:tweens.length,still,mb,dim,dimT,regie:R.w,hand:hand.w,slow:slow.v,rest:!!rest,restN}),
    setBg(c){uBg.value.set(c);bild=0;wake();},auftritt,setPads(p){const a=mb===1&&pose0?menuP(0):null;pads=p;fitCam();if(a){for(const q in ruck)ruck[q]=0;const b=menuP(0);for(const q in ruck)ruck[q]=a[q]-b[q];}},
    setMenu(on){if(on!==menu){if(on){regieAus();bis=6;hand.w=0;stufe=level;if(!mb)heldA=heldT;}else if(stufe!==level){level=stufe;build();}}menu=on;if(!on)resetView();fitCam();plan(!on&&view===3);},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},stelle(r,c,t){const p=at(r,c);camera.updateMatrixWorld();v3.set(0,HEIGHT[p.type]*t,0).applyMatrix4(p.m.matrix).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},wrack:()=>wrack,programme:()=>renderer.info.programs.map(p=>p.name+'|'+p.cacheKey.slice(-160)),info:()=>({level,dpr:dprNow,bild,tiefe:post&&[post.okM,post.okS],calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures,prog:renderer.info.programs.length,obj:scene.children.length,teile:teile.length,draht:draehte.length,wellen:wogen.length,wrack:wrack.length,regie:R.w,schnitt:[...pieces,...trophies].filter(p=>p.schnitt).length,netz:pieces.filter(p=>p.n).length,abl:trophies.length,uhr:cam.uhr})};
}
