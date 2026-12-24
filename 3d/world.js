// 3D-Welt im CAD-Stil: Zeichenfläche, Brett, Figuren, Kamera, Ablauf der Züge
import * as THREE from 'three';
import {linien,linienMat,strich,kanten,schrift,uBild,uMaske,uPx} from './linien.js';
import {buildPieces,flaeche,schattenMat,kantenMat,drahtMat,FARBE,HEIGHT,FOOT} from './pieces.js';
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
    fragmentShader:'uniform vec3 uBg;varying vec3 vD;void main(){float y=normalize(vD).y;gl_FragColor=vec4(uBg*mix(.62,1.35,smoothstep(0.,.42,y)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));sky.renderOrder=-2;scene.add(sky);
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
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;scene.add(desk);

  /* ---------- Brett: glatte Körper mit Fasen, Farben wie im 2D-Spiel ---------- */
  const L_HOLZ='#d9b48c',koerper=(geo,mat,x,y,z,linie=L_HOLZ,ziel=scene)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;m.add(strich(kanten(geo),linie.isMaterial?linie:linienMat({farbe:linie,breite:.9})));ziel.add(m);return m;};
  /* Quader mit Fase f an allen Kanten, Ursprung in der Mitte */
  const quader=(w,h,d,f)=>{const a=w/2-f,b=d/2-f,s=new THREE.Shape([[-a,-b-f],[a,-b-f],[a+f,-b],[a+f,b],[a,b+f],[-a,b+f],[-a-f,b],[-a-f,-b]].map(([x,y])=>new THREE.Vector2(x,y))),g=new THREE.ExtrudeGeometry(s,{depth:h-2*f,bevelEnabled:true,bevelThickness:f,bevelSize:f,bevelOffset:-f,bevelSegments:1});g.translate(0,0,f-h/2);g.rotateX(-Math.PI/2);return g;};
  koerper(quader(6.46,.40,6.46,.055),new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.5,metalness:0,envMapIntensity:.8}),0,-.206,0);
  koerper(quader(5.9,.24,5.9,.03),new THREE.MeshStandardMaterial({color:0x17231f,roughness:.5,envMapIntensity:.8}),0,-.51,0,'#4c6a60');
  const cL=new THREE.Color('#f0d9b5'),cD=new THREE.Color('#b58863');
  const feldM=new THREE.MeshStandardMaterial({roughness:.62,metalness:0,envMapIntensity:.5});
  feldM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uL:{value:cL},uD:{value:cD},uPx});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position.xz+3.;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uL,uD;uniform float uPx;varying vec2 vQ;').replace('#include <color_fragment>',`#include <color_fragment>
vec2 zf=floor(vQ),q=abs(fract(vQ-.5)-.5)/max(fwidth(vQ),1e-5)/uPx;diffuseColor.rgb=mix(uL,uD,step(.5,mod(zf.x+zf.y,2.)));diffuseColor.rgb=mix(diffuseColor.rgb,uD*.34,1.-smoothstep(.10,.50,min(q.x,q.y)));`);};
  const felder=new THREE.Mesh(new THREE.PlaneGeometry(6,6).rotateX(-Math.PI/2),feldM);felder.position.y=.0005;felder.receiveShadow=true;scene.add(felder);
  /* Feldnamen klein in den Ecken der Felder, immer aus Sicht des Spielers */
  const namen=[linienMat({farbe:'#8d6239',breite:1.05}),linienMat({farbe:'#f0d9b5',breite:1.05})].map(m=>{const l=strich(linien(new Float32Array(6)),m);scene.add(l);return l;});
  function beschriften(b){const o=[[],[]],k=b?-1:1,h=.15,setz=(t,x,z,dunkel)=>{for(const[a,c,d,e]of schrift(t,h))o[dunkel].push(k*(x+a),.004,k*(z-c),k*(x+d),.004,k*(z-e));};
    for(let i=0;i<N;i++){setz('abcdef'[b?N-1-i:i],X(i)+.40,2.94,(N-1+i)%2);setz('654321'[b?N-1-i:i],-2.905,Z(i)-.30,i%2);}
    namen.forEach((l,i)=>{l.geometry.dispose();l.geometry=linien(o[i]);});}beschriften(false);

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
    p.m.matrix.compose(_o.set(x+ob.x*f,y+lift,z+ob.z*f),_q.setFromAxisAngle(ax,a).multiply(_t.setFromEuler(_e)),_s.setScalar(Math.max(.0001,p.s)));p.m.matrixWorldNeedsUpdate=true;p.b.position.x=x+ob.x*ob.off*p.k*p.s;p.b.position.z=z+ob.z*ob.off*p.k*p.s;}
  function makePiece(ch){const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(set.voll[type],flaeche(ice)),k=new THREE.Mesh(set.kante[type],KM[+ice]);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=k.matrixAutoUpdate=false;m.add(k);
    const b=new THREE.Mesh(blobG,blobM[type]);b.renderOrder=1;scene.add(b);scene.add(m);return{m,l:k,b,ch,ice,type,x:0,y:0,z:0,s:1,r:0,c:0,float:0,lift:0,rx:0,ry:type==='N'?Math.PI-.3:0,rz:0,k:1,grund:0,schnitt:null};}
  /* Aufgeschnittener Zustand: unter der Schnitthöhe fester Körper, darüber Drahtmodell */
  function schneide(p,voll,draht){
    if(voll===null){if(!p.schnitt)return;const c=p.schnitt;p.schnitt=null;p.m.material=c.m0;p.m.customDepthMaterial=undefined;p.l.material=KM[+p.ice];p.m.remove(p.d);p.d.material.dispose();c.m.dispose();c.t.dispose();c.k.dispose();p.d=null;return;}
    if(!p.schnitt){const m=flaeche(p.ice,true),u=m.userData.u,t=schattenMat(u),k=kantenMat(p.ice),c={m,t,k,u,m0:p.m.material};p.schnitt=c;p.m.material=m;p.m.customDepthMaterial=t;p.l.material=k;p.d=new THREE.Mesh(set.draht[p.type],drahtMat());p.d.matrixAutoUpdate=false;p.m.add(p.d);}
    const c=p.schnitt,h=HEIGHT[p.type];c.voll=voll;c.draht=draht;const y=voll>=1?9:voll<=0?-9:voll*h;c.u.uEb.value.set(-9,y);c.k.uniforms.uE.value.set(-9,y);p.d.material.uniforms.uE.value.set(voll*h,draht*h+.001);p.m.castShadow=voll>.02;p.b.visible=true;p.grund=1-Math.max(voll,.25*draht);
  }
  const kill=p=>{schneide(p,null);scene.remove(p.m,p.b);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.66;
  function addTrophy(ch,sicht=true){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch);p.x=-2.9+i*.62;p.z=ice?-4.0:3.98;p.y=TABLE;p.s=TR_S;p.trophy=true;p.m.visible=p.b.visible=sicht;trophies.push(p);return p;}
  function setBoard(S,intro){
    tweens.length=0;slow.t=0;slow.v=1;fin=false;dimT=0;raeumen();pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];mark(null);bild=0;rest=null;bew=[];
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);if(S.dreh&&S.dreh[r+','+c]!==undefined)p.ry=S.dreh[r+','+c];pieces.push(p);
      if(intro&&!calm){const d=.12+(c+Math.abs(r-2.5)*1.2)*.07;schneide(p,0,0);wait(d).then(()=>{if(c%2===0)sfx('klick',{v:.4,x:p.x,r:.8+c*.05});return aufbauen(p,.62);});}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch);wake();
  }
  /* Erst wächst das Drahtmodell, dann füllt es sich von unten mit Material */
  async function aufbauen(p,d){await tween(d,t=>schneide(p,E.io(clamp((t-.34)/.66,0,1)),E.out(Math.min(1,t/.5))));schneide(p,null);}
  async function abbauen(p,d){await tween(d,t=>schneide(p,1-E.io(t),1));}

  /* ---------- Markierungen in den Farben des 2D-Bretts ---------- */
  const ALFA={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
  const markMat=(c,al,f)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uC:{value:new THREE.Color(c)}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),p=fwidth(d)*1.2;gl_FragColor=vec4(uC,${al}*(${f}));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  const MM={move:markMat('#000000','.42','smoothstep(.33+p,.33-p,d)'),hit:markMat('#c81e1e','.88','smoothstep(.94+p,.94-p,d)*smoothstep(.79-p,.79+p,d)'),sel:markMat('#f6f669','.80','1.'),last:markMat('#ffdc00','.34','1.')};
  const mg=new THREE.PlaneGeometry(.985,.985).rotateX(-Math.PI/2),marks=[];for(let i=0;i<N*N;i++){const m=new THREE.Mesh(mg,MM.move);m.visible=false;m.position.set(X(i%N),.003,Z(i/N|0));scene.add(m);marks.push(m);}
  let selP=null;
  function mark(sel,moves=[],last=null,board=null){
    marks.forEach(m=>m.visible=false);const on=(r,c,k)=>{const m=marks[r*N+c];m.material=MM[k];m.visible=true;m.renderOrder=k==='hit'||k==='move'?2:0;};
    if(last){on(last[0],last[1],'last');on(last[2],last[3],'last');}
    for(const m of moves)on(m[2],m[3],board[m[2]][m[3]]?'hit':'move');
    if(selP)selP.float=0;selP=sel?at(sel[0],sel[1]):null;if(sel)on(sel[0],sel[1],'sel');if(selP)selP.float=1;wake();
  }

  /* ---------- Zeit ---------- */
  const tweens=[],slow={t:0,k:.2,v:1};let need=3;const wake=()=>{need=Math.max(need,3);};
  const tween=(d,f)=>new Promise(res=>{tweens.push({t:0,d:Math.max(.001,d),f,res});f(0);}),wait=d=>tween(d,()=>{});

  /* ---------- Einzelteile: Schnittebene, Explosionszeichnung, Drahtmodell ---------- */
  const teile=[],weg=d=>{if(d.rk)bew.push(d.rk);d.rk=null;},teileM=M=>{const o={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()};M.decompose(o.p,o.q,o.s);return o;};
  /* Hilfsgeometrie einer Schnittdarstellung: Rahmen der Schnittebene, Mittellinie, Werkzeugweg am Boden */
  const hilfe=(m,box,mat)=>{m.matrixAutoUpdate=false;m.frustumCulled=false;m.visible=false;scene.add(m);return{m,box:new THREE.Box3(new THREE.Vector3(...box[0]),new THREE.Vector3(...box[1])),mat,a:0,lage(){return m.visible?[...m.matrix.elements,this.a]:[0];}};};
  function hilfen(){const r=.60,e=.16,q=[];for(const[x,z]of[[1,1],[1,-1],[-1,-1],[-1,1]]){q.push(x*r,0,z*r,x*(r-e),0,z*r,x*r,0,z*r,x*r,0,z*(r-e));}
    const fl=new THREE.MeshBasicMaterial({color:FARBE.schnitt,side:THREE.DoubleSide,...ALFA}),li=linienMat({farbe:FARBE.schnitt,breite:1.7,misch:true}),eb=new THREE.Mesh(new THREE.PlaneGeometry(2*r,2*r).rotateX(-Math.PI/2),fl);eb.renderOrder=5;const l=strich(linien(q),li);l.renderOrder=6;l.matrixAutoUpdate=false;eb.add(l);
    const am=linienMat({farbe:FARBE.draht,breite:1.15,misch:true,art:2}),ac=strich(linien([0,0,0,0,1,0]),am);ac.renderOrder=5;
    const wm=linienMat({farbe:FARBE.schnitt,breite:1.6,misch:true,art:1}),wg=strich(linien([0,0,0,0,0,1]),wm);wg.renderOrder=4;
    const E1=hilfe(eb,[[-r,-.01,-r],[r,.01,r]]),A1=hilfe(ac,[[-.02,0,-.02],[.02,1,.02]]),W1=hilfe(wg,[[-.02,0,0],[.02,.01,1]]);
    E1.set=(M,y,a)=>{E1.a=a;fl.opacity=a*.16;li.uniforms.uA.value=a;eb.visible=a>.01;eb.matrix.copy(M).multiply(_m.makeTranslation(0,y,0));eb.matrixWorldNeedsUpdate=true;};
    A1.set=(M,y0,y1,a)=>{A1.a=a;am.uniforms.uA.value=a*.9;ac.visible=a>.01;ac.matrix.copy(M).multiply(_m.makeTranslation(0,y0,0)).multiply(_m.makeScale(1,Math.max(.01,y1-y0),1));ac.matrixWorldNeedsUpdate=true;};
    W1.set=(x0,z0,x1,z1,a)=>{W1.a=a;wm.uniforms.uA.value=a*.95;wg.visible=a>.01;const l=Math.hypot(x1-x0,z1-z0);wg.matrix.makeRotationY(Math.atan2(x1-x0,z1-z0)).setPosition(x0,.02,z0).multiply(_m.makeScale(1,1,l));wg.matrixWorldNeedsUpdate=true;};
    return{ebene:E1,achse:A1,weg:W1,alle:[E1,A1,W1]};}
  const hi=hilfen();
  function zerlegen(v,weite){
    oblique();pose(v,v.x,v.y,v.z);const M=v.m.matrix.clone(),h=HEIGHT[v.type],G=set.teile[v.type],gap=weite/(G.length-1),a=teileM(M),D={v,M,h,a,b:a,bogen:0,dreh:0,liste:null,top:h};
    const setze=p=>{const e=E.io(p.weg);if(D.ziel&&p.weg>0)D.b=teileM(D.ziel.m.matrix);_o.lerpVectors(D.a.p,D.b.p,e);_o.y+=Math.sin(Math.PI*e)*D.bogen;_q.slerpQuaternions(D.a.q,D.b.q,e);_s.lerpVectors(D.a.s,D.b.s,e);p.m.matrix.compose(_o,_q,_s).multiply(_m.makeTranslation(0,p.off,0));if(D.dreh)p.m.matrix.multiply(_m.makeRotationY(D.dreh));p.m.matrixWorldNeedsUpdate=true;};
    D.liste=G.map((g,i)=>{const mat=flaeche(v.ice,true),u=mat.userData.u,k=kantenMat(v.ice),dm=drahtMat(FARBE.schnitt),ds=schattenMat(u),m=new THREE.Mesh(g.g,mat),kl=strich(g.k,k),dl=strich(set.draht[v.type],dm);
      u.uHu.value=i%2?1:-1;m.customDepthMaterial=ds;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;for(const o of[m,kl,dl])o.matrixAutoUpdate=false;m.add(kl,dl);dl.visible=false;scene.add(m);
      const p={m,box:g.g.boundingBox,off:0,weg:0,voll:1,lage(){return[...m.matrix.elements,this.voll,u.uLa.value];},
        fest(t){p.voll=t;const y=t>=1?9:t<=0?-9:lerp(g.y0,g.y1,t);u.uEb.value.y=y;k.uniforms.uE.value.y=y;dl.visible=t<1;dm.uniforms.uE.value.set(clamp(y,g.y0,g.y1),g.y1+.001);m.castShadow=t>.05;},laser(y){u.uLa.value=y;},frei(){weg(p);scene.remove(m);mat.dispose();k.dispose();dm.dispose();ds.dispose();}};
      setze(p);teile.push(p);return p;});
    weg(v);pieces=pieces.filter(q=>q!==v);scene.remove(v.m,v.b);v.m.material.dispose();
    /* t von 0 bis 1: Die Schnittebene fährt von oben nach unten, über jedem Schnitt hebt sich alles um einen Spalt */
    D.schnitt=t=>{const y=lerp(h+.10,-.42,t),an=clamp(t*9,0,1)*clamp((y+.10)*9,0,1);let o=.10*E.out(clamp((.05-y)/.40,0,1));D.liste.forEach((p,i)=>{if(i&&!p.los&&y<G[i].y0){p.los=true;sfx('klack',{v:.62,r:1.18-.07*(G.length-i),x:v.x});}if(i)o+=gap*E.back(clamp((G[i].y0-y)/.40,0,1));p.off=o;p.laser(y>-.05?y:99);setze(p);});hi.ebene.set(M,y,an);D.top=h+o;hi.achse.set(M,-.06,D.top+.24*clamp(t*5,0,1),clamp(t*6,0,1));};
    D.setze=()=>D.liste.forEach(setze);D.setzeEins=setze;D.frei=()=>{for(const p of D.liste)p.frei();for(const p of D.liste){const i=teile.indexOf(p);if(i>=0)teile.splice(i,1);}};return D;
  }
  function raeumen(){for(const p of teile.splice(0))p.frei();for(const q of hi.alle){q.m.visible=false;q.a=0;}finale=null;}
  /* Teile wandern als Drahtmodell auf die Ablage und werden dort wieder zusammengesetzt */
  async function ablegen(D,ziel){
    oblique();pose(ziel,ziel.x,ziel.y,ziel.z);D.ziel=ziel;D.bogen=1.0;const off=D.liste.map(p=>p.off),x=ziel.x;tween(.22,t=>hi.achse.set(D.M,-.06,D.top+.24,1-t));
    await Promise.all(D.liste.map(async(p,i)=>{await wait(i*.032);await tween(.13,t=>p.fest(1-t));await tween(.46,t=>{p.weg=t;p.off=off[i]*(1-E.io(t));D.setzeEins(p);});sfx('klick',{v:.5,r:.82+i*.08,x});}));
    schneide(ziel,0,1);ziel.m.visible=ziel.b.visible=true;D.frei();await tween(.26,t=>schneide(ziel,E.io(t),1));schneide(ziel,null);
  }

  /* ---------- Zug-Ablauf ---------- */
  async function animateMove(m,cap,promo){
    const p=at(m[0],m[1]),v=at(m[2],m[3]);if(!p)return;mark(null,[],m);
    const x0=p.x,z0=p.z,x1=X(m[3]),z1=Z(m[2]),d=Math.hypot(x1-x0,z1-z0),big=!!v&&v.type==='K';p.r=p.c=-1;const go=t=>{p.x=lerp(x0,x1,t);p.z=lerp(z0,z1,t);};
    if(v)await schlagen(p,v,cap,x0,z0,x1,z1,d,go,big);
    else if(p.type==='N'){sfx('heben',{x:x0});await tween(.44,t=>{go(E.weich(t));p.y=4*t*(1-t)*.95;});setzen(p,x1,z1,.7);}
    else{sfx('slide',{x:x0});const h=.16+.03*d;await tween(.1,t=>{p.y=h*E.out(t);});await tween(.2+.045*d,t=>go(E.io(t)));await tween(.09,t=>{p.y=h*(1-E.in(t));});setzen(p,x1,z1,.6);}
    put(p,m[2],m[3]);if(promo)await umbauen(p,promo);if(big)await ende(!p.ice);
  }
  function setzen(p,x,z,v,ton='land'){p.x=x;p.z=z;p.y=0;sfx(ton,{v,x,r:p.ice?1.06:.95});}
  let dim=0,dimT=0,fin=false,finT=0,finA=0,finale=null;
  async function schlagen(p,v,cap,x0,z0,x1,z1,d,go,big){
    const springer=p.type==='N',h=springer?.62:.30,halt=clamp(1-.92/d,.04,1),D=zerlegen(v,big?1.6:.32+.46*HEIGHT[v.type]);
    // Angreifer hebt ab und fährt bis vor das Feld, gleichzeitig läuft die Schnittebene durch die gegnerische Figur
    sfx('heben',{x:x0});const fahrt=(async()=>{tween(.12,t=>hi.weg.set(x0,z0,x1,z1,t));
      if(springer)await tween(.36,t=>{const e=E.weich(t);go(halt*e);p.y=h*e+Math.sin(Math.PI*t)*.5;});else{await tween(.12,t=>{p.y=h*E.out(t);});await tween(.14+.045*d,t=>go(halt*E.io(t)));}})();
    if(big){dimT=.13;sfx('doom');await Promise.all([fahrt,tween(1.05,t=>D.schnitt(t))]);sfx('king',{x:v.x});if(!calm){slow.t=.4;slow.k=.4;}await wait(.35);}
    else{sfx('schnitt',{x:v.x,r:v.ice?1.06:.94});if(opt.buzz)opt.buzz([14,50,14,50,14]);await Promise.all([fahrt,tween(calm?.2:.42,t=>D.schnitt(t))]);await wait(calm?.05:.18);}
    if(big){D.b=teileM(_m.compose(_o.set(-ob.x*.9,1.3,-ob.z*.9),D.a.q,_s.setScalar(1.5)));D.bogen=.7;const A0=D.M.clone();tween(.95,t=>{for(const q of D.liste)q.weg=t;D.setze();const e=teileM(D.liste[0].m.matrix);hi.achse.set(A0.compose(e.p,e.q,e.s),-.12-D.liste[0].off*0,D.top+.24,1);});finale=D;}
    else ablegen(D,addTrophy(cap,false));
    const xa=p.x,za=p.z;await wait(.05);await tween(.19,t=>{const q=E.io(t);p.x=lerp(xa,x1,q);p.z=lerp(za,z1,q);p.y=springer?h*(1-t*t)+Math.sin(Math.PI*t)*.12:h*(1-E.in(t));hi.weg.set(x0,z0,x1,z1,1-t);});hi.weg.set(x0,z0,x1,z1,0);setzen(p,x1,z1,big?.7:.95,'stoss');dimT=0;
  }
  /* Partie vorbei: Die Figuren des Verlierers werden der Reihe nach zu Drahtmodellen */
  async function ende(loser){
    await wait(.35);fin=true;finT=0;finA=cam.azT;const o=finale?finale.v:{x:0,z:0},L=pieces.filter(p=>p.ice===loser).sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z));
    for(const v of L){await wait(.09);sfx('klick',{x:v.x,v:.5,r:.7+Math.random()*.2});abbauen(v,.55);}
    await wait(.6);
  }
  /* Bauer am Ziel: Drahtmodell des Bauern wächst zur Dame und füllt sich mit Material */
  async function umbauen(p,ch){
    wait(.27).then(()=>sfx('promote',{x:p.x}));await tween(.32,t=>schneide(p,1-E.io(t),1));const q=makePiece(ch),a=HEIGHT[p.type]/HEIGHT[q.type];put(q,p.r,p.c);weg(p);pieces=pieces.filter(x=>x!==p);kill(p);pieces.push(q);
    await tween(.62,t=>schneide(q,E.io(clamp((t-.36)/.64,0,1)),lerp(a,1,E.io(Math.min(1,t/.5)))));schneide(q,null);
  }

  /* ---------- Bemaßung wie auf einer Konstruktionszeichnung, nur auf dem Startbild ---------- */
  const masse=(()=>{const y=TABLE+.012,z=4.0,q=[],p=(a,b,c,d)=>q.push(a,y,b,c,y,d),m=linienMat({farbe:FARBE.draht,breite:1.05,misch:true});
    for(const s of[-1,1]){p(s*3,3.36,s*3,z+.14);p(s*3,z,s*2.74,z-.045);p(s*3,z,s*2.74,z+.045);p(s*2.74,z-.045,s*2.74,z+.045);}p(-3,z,3,z);
    for(const[a,b,c,d]of schrift('6 × 50 = 300',.27))p(a,z-.12-b,c,z-.12-d);
    const l=strich(linien(q),m);l.renderOrder=3;scene.add(l);return{zeige(e){l.visible=e>.01;m.uniforms.uA.value=e*.95;}};})();

  /* ---------- Kamera ---------- */
  const cam={az:0,azT:0,el:1,elT:1,zoom:1,zoomT:1,fit:14,home:1,side:0,offY:0,fov:24,uhr:true};
  let W=1,H=1,menu=true,pads={t:90,b:90},level=0,mb=1; // mb: 1 = Startbild, 0 = Spiel
  let seite=false;const VIEWS=[[1.2,1.08],[1.48,1.48],[.86,.72]];let view=0;try{view=clamp(+localStorage.getItem('ms3d-view')||0,0,2);}catch(e){}
  const HERO={t:[0,.1,.1],d:40,el:.72,fov:20,az:-.22,x:0,y:0};
  function place(c,az,el,d,x=0,y=0,z=0){c.position.set(x+Math.sin(az)*Math.cos(el)*d,y+Math.sin(el)*d,z+Math.cos(az)*Math.cos(el)*d);c.lookAt(x,y,z);}
  /* Startbild: ganzes Brett so groß wie möglich in den freien Platz neben bzw. über den Knöpfen setzen */
  function fitHero(){
    const wide=W>H&&W>=540,x0=wide?(pads.mr||W*.4)+W*.01:0,x1=W,y0=wide?H*.03:(pads.mt||H*.15),y1=wide?H*.97:H-(pads.m||H*.42),aw=(x1-x0)*(wide?.95:.965),ah=(y1-y0)*.95;HERO.az=wide?-.34:-.22;let best=1e9,b=null;
    camera.fov=HERO.fov;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const box=(el,d)=>{place(camera,HERO.az,el,d,...HERO.t);camera.updateMatrixWorld();let a=9,c=-9,e=9,f=-9;for(const x of[-3.22,3.22])for(const[y,z]of[[0,3.22],[TABLE,4.18],[0,-3.22],[1.45,-2.5],[1.45,2.5]]){v3.set(y>1?x*.72:z>4?x*.94:x,y,z).project(camera);a=Math.min(a,v3.x);c=Math.max(c,v3.x);e=Math.min(e,-v3.y);f=Math.max(f,-v3.y);}return[(a+1)/2*W,(c+1)/2*W,(e+1)/2*H,(f+1)/2*H];};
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
    if(fin&&!calm&&finT<14){finT+=dt;cam.azT=finA+Math.sin(finT*.6)*.26*Math.exp(-finT*.16);}const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);
    cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT+(fin&&!calm?Math.min(0,.95-cam.elT):0)-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;if(!fin){if(Math.abs(cam.azT-cam.az)<6e-4)cam.az=cam.azT;if(Math.abs(cam.elT-cam.el)<6e-4)cam.el=cam.elT;if(Math.abs(cam.zoomT-cam.zoom)<6e-4)cam.zoom=cam.zoomT;} // unsichtbaren Rest der Bewegung abschneiden, damit das Bild früher ganz scharf wird
    const rt=cam.side+Math.round((rigA-cam.side)/TAU)*TAU;rigA+=(rt-rigA)*g;if(Math.abs(rt-rigA)<6e-4)rigA=rt;rig.rotation.y=rigA;scene.environmentRotation.y=rigA;
    mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);if(menu)mt+=dt;const e=mb*mb*(3-2*mb),L=(a,b)=>lerp(a,b,e),ein=calm?0:Math.exp(-mt*2.4); // Startbild: kurze Bewegung, dann ruhig und scharf
    const ga=e>0?Math.atan2(Math.sin(cam.az),Math.cos(cam.az)):cam.az,hd=HERO.d*(1+ein*.05),d=Math.exp(L(Math.log(cam.fit*cam.zoom*(fin?1.18:1)),Math.log(hd)));
    camera.fov=L(cam.fov,HERO.fov);place(camera,L(ga,HERO.az+ein*.12),Math.max(.1,L(cam.el,HERO.el)),d,L(0,HERO.t[0]),L(0,HERO.t[1]),L(0,HERO.t[2]));
    vo.x=HERO.x*e;vo.y=L(cam.offY,HERO.y);camera.setViewOffset(W,H,vo.x,vo.y,W,H);
    clock.g.visible=e<.96&&cam.uhr;masse.zeige(e);const pt=H>W;clock.g.position.set(pt?0:pads.links?-5.2:5.7,TABLE,(pt?cam.uz:pads.links?2.1:0)-e*24);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const nv=[camera.position.x,camera.position.y,camera.position.z,camera.rotation.x,camera.rotation.y,camera.rotation.z,camera.fov];still=Math.max(...nv.map((v,i)=>Math.abs(v-pv[i])));pv=nv;
  }
  function setSide(b,snap){if(b!==seite){seite=b;beschriften(b);bild=0;}const base=b?Math.PI:0;cam.azT=base+Math.round((cam.az-base)/TAU)*TAU;cam.side=base;if(snap){cam.az=cam.azT;rigA=base;}wake();}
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
  const lage=p=>p.lage?p.lage():[p.x,p.y,p.z,p.rx,p.ry,p.rz,p.s,p.lift,p.m.visible?1:0,p.schnitt?p.schnitt.voll:2,p.schnitt?p.schnitt.draht:0],dinge=()=>[...pieces,...trophies,...teile,...hi.alle],mk=m=>m.visible?m.material.id:0,feld=m=>{const r=[1e9,1e9,-1e9,-1e9],q=m.position;for(const x of[-.5,.5])for(const z of[-.5,.5])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-3,r[1]-3,r[2]+3,r[3]+3];};
  const uhrR=()=>{const r=kiste(clock.g.matrixWorld,-1.75,0,-1.1,1.75,1.5,1.1,TABLE);return[r[0]-14,r[1]-14,r[2]+14,r[3]+14];};
  let uhrNeu=false;
  function merken(){uhrNeu=false;camera.updateMatrixWorld();sonne.copy(sun.position).applyAxisAngle(ax.set(0,1,0),rigA).normalize();oblique();for(const p of dinge()){p.rk=p.m.visible?bereich(p):null;p.lg=lage(p);}for(const m of marks)m.k0=mk(m);clock.k0=clock.but.w.position.y+'|'+clock.sec;}
  function vergleichen(){for(const p of dinge()){const l=lage(p);if(!p.lg||l.length!==p.lg.length||l.some((v,i)=>Math.abs(v-p.lg[i])>1e-4)){const n=p.m.visible?bereich(p):null,z=dazu(p.rk,n);if(z)bew.push(z);p.rk=n;p.lg=l;}}
    for(const m of marks)if(mk(m)!==m.k0){m.k0=mk(m);bew.push(feld(m));}const u=clock.but.w.position.y+'|'+clock.sec;if(u!==clock.k0){clock.k0=u;uhrNeu=false;if(clock.g.visible)bew.push(uhrR());}}
  const teilbar=()=>post&&bild>=2&&mb===0&&still<2e-5&&Math.abs(dim)<.002&&!fin;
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
    updateCam(dt);oblique();let lifting=0;
    for(const p of pieces){const l=p.lift+(p.float-p.lift)*(1-Math.exp(-dt*11));lifting=Math.max(lifting,Math.abs(l-p.lift));p.lift=l;p.m.material.userData.u.uSel.value=l;const f=l*.20;p.b.position.y=.006;pose(p,p.x,p.y+f,p.z);const h=Math.max(0,p.y+f),bs=p.s*Math.max(.001,(1-h*.5)*(1-p.grund));p.b.rotation.y=ob.a;p.b.scale.set(bs,bs,bs*ob.flach);}
    for(const p of trophies){p.b.position.y=TABLE+.008;pose(p,p.x,p.y,p.z);p.b.rotation.y=ob.a;const bs=p.s*Math.max(.001,1-p.grund);p.b.scale.set(bs,bs,bs*ob.flach);}
    if(finale&&fin&&!calm&&finT<14){finale.dreh+=dt*.9*Math.min(1,(14-finT)*.5);finale.setze();}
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
  {const q=['P','p'].map(c=>{const p=makePiece(c);put(p,2,2);schneide(p,.5,1);return p;});_t.identity();const M=new THREE.Matrix4();hi.ebene.set(M,.3,1);hi.achse.set(M,0,1,1);hi.weg.set(0,0,0,1,1);marks.slice(0,4).forEach((m,i)=>{m.material=MM[['move','hit','sel','last'][i]];m.visible=true;});
    updateCam(0);oblique();render();q.forEach(p=>scene.remove(p.m,p.b));raeumen();mark(null);} // die Muster bleiben erhalten, damit die Programme nicht verworfen werden
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;

  return{setTurn(s,reset){if(reset)clock.t={w:0,b:0};clock.on=s;clock.sec=-1;wake();},setBoard,animateMove,mark,setSide,resetView,nextView,step,render,resize,cam,scene,THREE,hero:HERO,fertig(){bild=0;rest=null;bew=[];while(post&&bild<QUAL[level].n)standbild(0);if(!post)render();},tick(dt){need--;step(dt);if(need>0)malen();else if(post&&bild<QUAL[level].n)standbild(0);else if(rest&&restN<QUAL[level].n){ausschnitt(rest,false,1);restN++;post.zeige(werte());}else if(uhrNeu&&post)uhrBild();return{bild,need,teil:!!rest,rest};},busy:()=>tweens.length>0,idle:()=>need<=0,grund:()=>({need,tw:tweens.length,still,mb,dim,dimT,fin,slow:slow.v,rest:!!rest,restN}),
    setBg(c){uBg.value.set(c);bild=0;wake();},setPads(p){pads=p;fitCam();},setMenu(on){menu=on;if(on)mt=0;fin=false;if(!on)resetView();fitCam();},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},stelle(r,c,t){const p=at(r,c);camera.updateMatrixWorld();v3.set(0,HEIGHT[p.type]*t,0).applyMatrix4(p.m.matrix).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},info:()=>({level,dpr:dprNow,bild,tiefe:post&&[post.okM,post.okS],calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures,prog:renderer.info.programs.length,obj:scene.children.length,teile:teile.length,abl:trophies.length,uhr:cam.uhr})};
}
