// 3D-Welt: Studio, Brett, Figuren, Kamera, Zug-Choreografie
import * as THREE from 'three';
import {RoundedBoxGeometry} from './lib/addons/geometries/RoundedBoxGeometry.js';
import {makeNoise,buildPieces,pieceMaterials,HEIGHT,FOOT} from './pieces.js';
import {FX,GLOW} from './fx.js';
import {Post} from './post.js';
import {N,isW} from './engine.js';
const TABLE=-.62,TAU=Math.PI*2;
const X=c=>c-(N-1)/2,Z=r=>r-(N-1)/2,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const E={io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,back:t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2),weich:t=>t*t*t*(t*(6*t-15)+10)};
// Stufen für Bilder in Bewegung (s = Punkte je Bildpunkt). Im Stand wird immer in voller Auflösung fertig gezeichnet.
const QUAL=[{s:2.2,msaa:4,taps:14,map:2048,refl:.5,fein:1,dens:1,n:16,mp:1.8e6},{s:1.6,msaa:4,taps:9,map:2048,refl:.4,fein:1,dens:.8,n:12,mp:1.1e6},{s:1.25,msaa:2,taps:8,map:2048,refl:0,fein:0,dens:.6,n:10,mp:.7e6},{s:.95,msaa:0,taps:7,map:1024,refl:0,fein:0,dens:.4,n:8,mp:.4e6}];
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0;}return r;};

/* Weiche Schatten: scharf am Fuß, nach außen immer weicher – wie bei einem großen Fenster */
{const C=THREE.ShaderChunk,s=C.shadowmap_pars_fragment,a=s.indexOf('float getShadow('),b=s.indexOf('vec2 cubeToUV(');
C.shadowmap_pars_fragment=s.slice(0,a)+`float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
vec3 q=shadowCoord.xyz/shadowCoord.w;float s=1.;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){q.z+=shadowBias;int n=int(shadowRadius);
float phi=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+fract(shadowRadius))*6.2831853;mat2 R=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
float rr=fract(phi*3.7);float pen=.0035,c=1.;if(n>6){float b=0.;c=0.;for(int i=0;i<10;i++){float f=float(i),r=sqrt((f+rr)*.1)*.034,a=f*2.39996323;float d=unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r));if(d<q.z-r*.02){b+=d;c+=1.;}}
pen=clamp((q.z-b/max(c,1.))*.34,.0014,.034);}
if(c>.5){s=0.;for(int i=0;i<n;i++){float f=float(i),r=sqrt((f+rr)/float(n))*pen,a=f*2.39996323;s+=step(q.z-r*.045,unpackRGBAToDepth(texture2D(shadowMap,q.xy+R*vec2(cos(a),sin(a))*r)));}s/=float(n);}}
vec2 g=vec2(dFdx(s),dFdy(s));s+=dot(step(abs(g),vec2(.45))*g,.5-mod(floor(gl_FragCoord.xy),2.))*step(.001,s)*step(s,.999);
return mix(1.,clamp(s,0.,1.),shadowIntensity);}
`+s.slice(b);}

export function createWorld(canvas,sfx,A,opt={}){
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});
  renderer.toneMapping=THREE.NeutralToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0,0);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,1,200),noise=makeNoise(),uTime={value:0};
  const set=buildPieces(A),mats=pieceMaterials(A,noise);mats.glob.uMaske.value=0;

  /* ---------- Licht: Fotostudio mit großem Schirm links vorne, weichem Deckenlicht und Streiflicht rechts hinten ---------- */
  const licht=()=>{const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    const d=new THREE.Mesh(new THREE.SphereGeometry(40,64,32),new THREE.MeshBasicMaterial({map:A.studio,side:THREE.BackSide}));d.rotation.y=opt.dreh??2.5;s.add(d);s.background=new THREE.Color(0);
    d.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*.8+vec3(.115,.125,.125);');};
    pan(0xfffaf2,5,-6,12,8.5,7,6);pan(0xf2f8ff,5,13,6,-6,2.6,9);pan(0xffffff,1.6,2,5,15,14,4);pan(0xf4f8ff,3.2,-15,5,2,2.2,12);pan(0xfff6ea,3.2,15,5,1,2.2,12);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.008,.1,100).texture;pm.dispose();};licht();
  scene.environmentIntensity=.43;
  const rig=new THREE.Group();scene.add(rig);let rigA=0;
  const sun=new THREE.DirectionalLight(0xfff6ec,2.95);sun.position.set(-4.6,10,4.2);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-5.6,right:5.6,top:5.6,bottom:-5.6,near:3,far:19});sun.shadow.bias=-.0006;sun.shadow.normalBias=.022;rig.add(sun,sun.target);sun.layers.enable(1);

  /* ---------- Tisch: dasselbe Grün wie im 2D-Spiel, nahtlos in den Hintergrund ---------- */
  const uBg={value:new THREE.Color('#00463c')};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(120,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uBg},vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 uBg;varying vec3 vD;void main(){float y=normalize(vD).y;gl_FragColor=vec4(uBg*mix(.62,1.35,smoothstep(0.,.42,y)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));sky.renderOrder=-2;scene.add(sky);
  const deskM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,metalness:0,envMapIntensity:.7});
  deskM.onBeforeCompile=sh=>{sh.uniforms.uNoise={value:noise};sh.uniforms.uBg=uBg;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;uniform vec3 uBg;varying vec2 vQ;')
      .replace('#include <color_fragment>',`#include <color_fragment>
float fz=texture2D(uNoise,vQ*3.1).g*.6+texture2D(uNoise,vQ*7.7).g*.4,rd=length(vQ*vec2(1.,.86)),bk=length(max(abs(vQ)-vec2(3.2),0.));
diffuseColor.rgb=uBg*(.90+.20*fz)*mix(1.42,.58,smoothstep(1.5,11.5,rd))*mix(.42,1.,smoothstep(0.,.75,bk));`)
      .replace('#include <aomap_fragment>','reflectedLight.directSpecular=reflectedLight.indirectSpecular=vec3(0.);')
      .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,uBg*.62,smoothstep(9.,22.,rd));\n#include <opaque_fragment>');};
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;scene.add(desk);

  /* ---------- Brett: Ahorn und Nussbaum in den Farben des 2D-Bretts, seidenmatt lackiert ---------- */
  const refl={rt:null,cam:new THREE.PerspectiveCamera(),m:{value:new THREE.Matrix4()},t:{value:null},k:{value:0}};refl.cam.layers.set(1);
  const LACK=`uniform sampler2D uHolz,uRefl;uniform float uReflK;varying vec4 vRef;varying float vUp;`;
  const SPIEGEL=`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.);if(uReflK>0.&&vUp>.9){vec4 r=textureLod(uRefl,vRef.xy/vRef.w,1.5);float F=.045+.955*pow(1.-nv,5.);reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*(1.-r.a*uReflK)+r.rgb*F*uReflK;}`;
  const lack=(m,inst,code,lokal)=>{m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uHolz:{value:A.holz},uRefl:refl.t,uReflK:refl.k,uReflM:refl.m});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uReflM;varying vec4 vRef;varying float vUp;varying vec3 vQ;varying vec3 vN2;varying vec2 vI;').replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 wq=vec4(position,1.);vI=vec2(0.);${inst?'wq=instanceMatrix*wq;vI=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);vQ=position;':'wq=modelMatrix*wq;vQ='+(lokal?'position':'wq.xyz')+';'}vRef=uReflM*wq;vUp=normal.y;vN2=normal;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+LACK+'varying vec3 vQ;varying vec3 vN2;varying vec2 vI;').replace('#include <color_fragment>','#include <color_fragment>\n'+code).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness+(.46-mas)*.22,.12,1.);').replace('#include <aomap_fragment>',SPIEGEL);};m.customProgramCacheKey=()=>'lack'+inst+!!lokal+code.length;return m;};
  const tileM=lack(new THREE.MeshStandardMaterial({roughness:.36,metalness:0,envMapIntensity:.55}),true,`vec2 zf=floor(vI+20.);float h1=fract(sin(dot(zf,vec2(12.99,78.23)))*4375.85),h2=fract(h1*57.31+.17),dk=mod(zf.x+zf.y,2.);
vec2 wu=(h2>.5?vQ.xz:-vQ.xz)*.31+vec2(.17+.66*h1,.17+.66*h2);float mas=texture2D(uHolz,wu).r;diffuseColor.rgb*=(1.+(mas-.463)*mix(.26,.62,dk))*(.965+.07*h2);`);
  const wal=lack(new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.36,metalness:0,envMapIntensity:.85}),false,`bool qx=abs(vQ.x)>abs(vQ.z);vec2 wu=abs(vN2.y)>.5?(qx?vQ.xz:vQ.zx)*vec2(.42,.27)+(qx?.31:.12):(abs(vN2.x)>.5?vQ.yz:vQ.yx)*vec2(.42,.27)+.55;float mas=texture2D(uHolz,wu).r;diffuseColor.rgb*=.62+.86*mas;
float ma=max(abs(vQ.x),abs(vQ.z));if(vN2.y>.5&&vQ.y>-.1){diffuseColor.rgb*=1.-.55*smoothstep(.012,.0,abs(abs(vQ.x)-abs(vQ.z))-.001)*step(3.,ma);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.62,.40)*(.86+.3*mas),smoothstep(.017,.012,abs(ma-3.065)));}`);
  const dark=new THREE.MeshStandardMaterial({color:0x17130f,roughness:.42,envMapIntensity:.9});
  const bs=(w,h,d,r,mat,x,y,z)=>{const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,5,r),mat);m.position.set(x,y,z);m.receiveShadow=m.castShadow=true;scene.add(m);return m;};
  bs(6.44,.40,6.44,.05,wal,0,-.215,0);bs(5.9,.24,5.9,.02,dark,0,-.51,0);
  const tiles=new THREE.InstancedMesh(new RoundedBoxGeometry(.997,.2,.997,2,.008),tileM,N*N);tiles.receiveShadow=true;tiles.frustumCulled=false;scene.add(tiles);
  const cL=new THREE.Color('#f0d9b5'),cD=new THREE.Color('#b58863');cL.r*=.98;cL.g*=1.035;cL.b*=1.13;cD.r*=.982;cD.g*=1.097;cD.b*=1.265; // so abgestimmt, dass am Bildschirm genau diese Farben ankommen
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)tiles.setColorAt(r*N+c,(r+c)%2?cD:cL);
  const ripples=[],mat4=new THREE.Matrix4();let tilesDirty=true;
  const tileY=(x,z)=>{let y=0;for(const q of ripples){const d=Math.hypot(x-q.x,z-q.z),k=d-q.t*7;y+=q.a*Math.exp(-k*k*2.2)*Math.exp(-q.t*2.4);}return y;};
  function layTiles(){for(let r=0;r<N;r++)for(let c=0;c<N;c++)tiles.setMatrixAt(r*N+c,mat4.makeTranslation(X(c),-.1+tileY(X(c),Z(r)),Z(r)));tiles.instanceMatrix.needsUpdate=true;}
  const ripple=(x,z,a)=>{if(!calm)ripples.push({x,z,a,t:0});};

  /* ---------- Schachuhr: zeigt, wer dran ist, und zählt die Bedenkzeit ---------- */
  const clock=(()=>{const g=new THREE.Group();rig.add(g);const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;};
    const f=document.createElement('canvas');f.width=f.height=256;const k=f.getContext('2d');k.fillStyle='#fffdf6';k.fillRect(0,0,256,256);k.translate(128,128);k.fillStyle='#1a1a1a';for(let i=0;i<60;i++){k.save();k.rotate(i*Math.PI/30);const b=i%5===0,q=i%15===0;k.fillRect(b?-(q?5:3.5):-1,-114,b?(q?10:7):2,b?(q?26:19):8);k.restore();}
    const ft=new THREE.CanvasTexture(f);ft.colorSpace=THREE.SRGBColorSpace;ft.anisotropy=8;const face=new THREE.MeshStandardMaterial({map:ft,roughness:.35}),red=new THREE.MeshStandardMaterial({color:0xff6f59,roughness:.45}),steel=new THREE.MeshStandardMaterial({color:0xd4d8d9,roughness:.22,metalness:1});
    // Gehäuse mit schrägen Seiten, damit man die Zifferblätter von oben sieht
    const sh=new THREE.Shape([[-.95,0],[.95,0],[.95,.14],[.28,1.12],[-.28,1.12],[-.95,.14]].map(([x,y])=>new THREE.Vector2(x,y))),body=new THREE.ExtrudeGeometry(sh,{depth:3.1,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:5});body.translate(0,0,-1.55);body.rotateY(Math.PI/2);
    const cm=lack(new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.36,envMapIntensity:.85}),false,'float mas=texture2D(uHolz,vec2(vQ.y*.5+vQ.z*.42,vQ.x*.27)).r;diffuseColor.rgb*=.46+.74*mas;',true);add(body,cm,0,.06,0);
    const hands={w:[],b:[]},but={},tilt=Math.atan2(.67,.98);
    for(const q of[1,-1])for(const s of[-1,1]){const side=s*q<0?'w':'b',h=new THREE.Group(),o=new THREE.Group();o.rotation.y=q>0?0:Math.PI;g.add(o);h.position.set(s*q*.78,.722,.690);h.rotation.x=-tilt;o.add(h);
      h.add(new THREE.Mesh(new THREE.TorusGeometry(.5,.035,12,56),steel));const d=new THREE.Mesh(new THREE.CircleGeometry(.5,48),face);d.position.z=.012;h.add(d);
      const mk=(l,w,mat,z)=>{const e=new THREE.Mesh(new THREE.BoxGeometry(w,l,.012).translate(0,l*.42,0),mat);e.position.z=z;h.add(e);return e;};hands[side].push(mk(.45,.045,red,.03));}
    for(const s of[-1,1])but[s<0?'w':'b']=add(new THREE.CylinderGeometry(.14,.14,.22,28),steel,s*.78,1.25,0);
    g.position.set(0,TABLE,-5.6);return{g,hands,but,t:{w:0,b:0},on:null,sec:-1};})();

  /* ---------- Figuren ---------- */
  let pieces=[],trophies=[],fine=false,bild=0,rest=null,restN=0,bew=null,zz=0; // bild: wie oft das ganze Standbild schon verfeinert wurde, bew: gerade bewegter Bereich, rest: noch zu verfeinern
  const blobG=new THREE.PlaneGeometry(2.2,2.2).rotateX(-Math.PI/2),blobM={};
  for(const t of'PRNQK'){blobM[t]=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uA:{value:set.ao},uR:{value:(set.row(t)+.5)/5},uS:{value:1.1/1.6}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D uA;uniform float uR,uS;varying vec2 vU;void main(){float d=length(vU),a=1.-texture2D(uA,vec2(d*uS*.97+.0156,uR)).r;gl_FragColor=vec4(.02,.012,.006,min(a,.72)*1.25*smoothstep(1.,.55,d));}'});}
  /* Je steiler die Kamera, desto weiter lehnen sich die Figuren zurück: Das Brett sieht man von oben, die Figuren trotzdem
     von vorne. In der flachen Ansicht stehen sie ganz normal gerade. */
  const BLICK=.60,ob={a:0,flach:1,tilt:0,x:0,z:-1,off:0,yaw:0,cot:0,q:new THREE.Quaternion()};
  const _e=new THREE.Euler(0,0,0,'ZXY'),_q=new THREE.Quaternion(),_t=new THREE.Quaternion(),_o=new THREE.Vector3(),_s=new THREE.Vector3(),v3=new THREE.Vector3(),ax=new THREE.Vector3();
  function oblique(){const d=camera.getWorldDirection(_s),h=Math.hypot(d.x,d.z)||1e-6,el=Math.asin(clamp(-d.y,.02,1));ob.x=d.x/h;ob.z=d.z/h;ob.tilt=Math.max(0,el-BLICK);ob.cot=Math.cos(el)/Math.sin(el);ob.a=Math.atan2(ob.x,ob.z);ob.flach=ob.tilt>0?lerp(1,Math.sin(BLICK)/Math.sin(el),.8):1;ob.off=-.21*clamp((el-.75)/.3,0,1);ob.yaw=cam.az*(1-mb*mb*(3-2*mb));ax.set(ob.z,0,-ob.x);}
  function pose(p,x,y,z){const a=ob.tilt*p.k,lift=FOOT[p.type]*Math.sin(a)*p.s*.94,f=ob.off*p.k*p.s-lift*ob.cot;_e.set(p.rx,p.ry+ob.yaw*p.k+(p.yaw0||0),p.rz,'ZXY');
    p.m.matrix.compose(_o.set(x+ob.x*f,y+lift,z+ob.z*f),_q.setFromAxisAngle(ax,a).multiply(_t.setFromEuler(_e)),_s.setScalar(Math.max(.0001,p.s)));p.m.matrixWorldNeedsUpdate=true;p.b.position.x=x+ob.x*ob.off*p.k*p.s+(p.fq||0)*(p.fx||0);p.b.position.z=z+ob.z*ob.off*p.k*p.s+(p.fq||0)*(p.fz||0);}
  const geoOf=t=>fine?set.hi(t):set.lo[t];
  function makePiece(ch){const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(geoOf(type),mats.make(ice));m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.layers.enable(1);
    const b=new THREE.Mesh(blobG,blobM[type]);b.renderOrder=1;scene.add(b);scene.add(m);return{m,b,ch,ice,type,u:m.material.userData.u,x:0,y:0,z:0,s:1,r:0,c:0,float:0,lift:0,rx:0,ry:type==='N'?Math.PI-.3:0,rz:0,k:1};}
  const kill=p=>{scene.remove(p.m,p.b);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.66;
  function addTrophy(ch,anim){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch);p.x=-2.9+i*.62;p.z=ice?-4.0:3.98;p.y=TABLE;p.s=anim?.001:TR_S;p.trophy=true;p.m.layers.disable(1);trophies.push(p);if(anim)tween(.5,t=>{p.s=TR_S*E.back(t);});}
  function setBoard(S,intro){
    tweens.length=0;slow.t=0;slow.v=1;fin=false;dimT=0;clearFrags();fx.clear();pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];mark(null);bild=0;rest=bew=null;
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);if(S.dreh&&S.dreh[r+','+c]!==undefined)p.ry=S.dreh[r+','+c];pieces.push(p);
      if(intro&&!calm){p.y=7;p.s=.001;const d=(c+Math.abs(r-2.5)*1.2)*.075;wait(d).then(()=>{p.s=1;tween(.42,t=>{p.y=7*(1-E.in(t));}).then(()=>{fx.dust(p.x,p.z,p.ice,6,1.1);ripple(p.x,p.z,.04);if(c%2===0)sfx('land',{v:.35,x:p.x});});});}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch,false);tilesDirty=true;wake();
  }

  /* ---------- Bruchstücke ---------- */
  const frags=[],_m=new THREE.Matrix4(),_c=new THREE.Vector3(),_r=new THREE.Quaternion();
  function burst(v,dir,force,big){
    const q0=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(v.m.matrix)),grp={mat:v.m.material,u:v.u,n:0},h=HEIGHT[v.type]*.35;
    for(const f of set.frag(v.type)){const m=new THREE.Mesh(f.geo,grp.mat);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.frustumCulled=false;m.layers.enable(1);scene.add(m);grp.n++;
      _c.copy(f.c).applyMatrix4(v.m.matrix);const d=new THREE.Vector3(f.c.x,(f.c.y-h)*.75,f.c.z).applyQuaternion(q0).normalize(),a=force*(.7+Math.random()*.6),j=()=>(Math.random()-.5)*force*.3;
      frags.push({m,f,grp,q0,q:new THREE.Quaternion(),s:v.s,x:_c.x,y:_c.y,z:_c.z,d,vx:d.x*a+dir.x*force*.5+j(),vy:Math.max(1.9,d.y*a*.9+force*(.55+Math.random()*.5)),vz:d.z*a+dir.z*force*.5+j(),ax:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize(),w:4+Math.random()*8,t:0,life:big?3.2+Math.random()*1.6:.75+Math.random()*.45});}
  }
  function clearFrags(){for(const f of frags)scene.remove(f.m);frags.length=0;}
  function stepFrags(dt){
    const SW=.05;
    for(let i=frags.length-1;i>=0;i--){const p=frags[i];p.t+=dt;let ox=0,oy=0,oz=0;
      if(p.t<SW){const e=p.t/SW*.05;ox=p.d.x*e;oy=p.d.y*e+e*.3;oz=p.d.z*e;} // kurz aufreißen, dann bersten
      else{p.vy-=11*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;_r.setFromAxisAngle(p.ax,p.w*dt);p.q.premultiply(_r);
        const on=Math.abs(p.x)<3.22&&Math.abs(p.z)<3.22,fl=(on?0:TABLE)+p.f.rad*.42*p.s;
        if(p.y<fl&&p.vy<0&&(!on||p.y>-.35)){p.y=fl;if(p.vy<-2.2){fx.dust(p.x,p.z,1,2,.5);if(Math.random()<.5)ripple(p.x,p.z,.02);}p.vy*=-.28;p.vx*=.6;p.vz*=.6;p.w*=.45;if(Math.abs(p.vy)<.5){p.vy=0;p.w*=.4;}}}
      const dead=p.t-p.life,s=p.s*(dead>0?Math.max(0,1-dead/.35):1);
      if(dead>.35||p.y<-6){scene.remove(p.m);frags.splice(i,1);if(!--p.grp.n)p.grp.mat.dispose();continue;}
      const M=p.m.matrix,e=M.elements;_r.copy(p.q).multiply(p.q0);M.compose(_o.set(0,0,0),_r,_s.setScalar(Math.max(.0001,s)));
      M.multiply(_m.makeTranslation(-p.f.c.x,-p.f.c.y,-p.f.c.z));e[12]+=p.x+ox;e[13]+=p.y+oy;e[14]+=p.z+oz;p.m.matrixWorldNeedsUpdate=true;
      p.grp.u.uBurn.value=p.t<SW?p.t/SW*.8:.8*Math.exp(-(p.t-SW)*9);p.grp.u.uSel.value=0;}
  }

  /* ---------- Markierungen in den Farben des 2D-Bretts ---------- */
  const markMat=(c,al,f)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uC:{value:new THREE.Color(c)}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),p=fwidth(d)*1.2;gl_FragColor=vec4(uC,${al}*(${f}));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  const MM={move:markMat('#000000','.42','smoothstep(.33+p,.33-p,d)'),hit:markMat('#c81e1e','.88','smoothstep(.94+p,.94-p,d)*smoothstep(.79-p,.79+p,d)'),sel:markMat('#f6f669','.80','1.'),last:markMat('#ffdc00','.34','1.')};
  const mg=new THREE.PlaneGeometry(.99,.99).rotateX(-Math.PI/2),marks=[];for(let i=0;i<N*N;i++){const m=new THREE.Mesh(mg,MM.move);m.visible=false;m.position.set(X(i%N),.012,Z(i/N|0));scene.add(m);marks.push(m);}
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
  const fx=new FX(scene,mats.stone);

  /* ---------- Zug-Choreografie ---------- */
  async function animateMove(m,cap,promo){
    const p=at(m[0],m[1]),v=at(m[2],m[3]);if(!p)return;mark(null,[],m);
    const x0=p.x,z0=p.z,x1=X(m[3]),z1=Z(m[2]),d=Math.hypot(x1-x0,z1-z0),dir={x:(x1-x0)/d,z:(z1-z0)/d},ice=p.ice,big=v&&v.type==='K';p.r=p.c=-1;
    const lean=a=>{p.rz=-dir.x*a;p.rx=dir.z*a;},go=(t)=>{p.x=lerp(x0,x1,t);p.z=lerp(z0,z1,t);};
    if(big)await koenigBebt(v);
    if(p.type==='N'){
      sfx('whoosh',{x:x0});const h=v?1.7:1.3;
      let hit=!v;await tween(v?.50:.44,t=>{const e=t<.5?E.out(t*2)/2:.5+E.in(t*2-1)/2;go(E.io(t));p.y=Math.sin(e*Math.PI)*h;lean(Math.sin(t*TAU)*.26);if(v)fx.trail(p.x,p.y,p.z);if(!hit&&t>.6&&p.y<HEIGHT[v.type]*.66){hit=true;smash(v,dir,p,big);}});
      lean(0);if(!hit)smash(v,dir,p,big);land(p,x1,z1,v?.22:.09,v?1:.7);
    }else if(v&&p.type==='Q'){
      sfx('charge',{x:x0});const ry=p.ry; // Dame steigt auf, dreht sich und stürzt herab
      await tween(.34,t=>{p.y=E.out(t)*1.0;p.ry=ry+E.in(t)*6.283;for(let i=0;i<2;i++){const a=Math.random()*6.28;fx.part(p.x+Math.cos(a)*.7,p.y+Math.random()*1.3,p.z+Math.sin(a)*.7,-Math.sin(a)*1.9,.35,Math.cos(a)*1.9,GLOW,.05,.5,0,.7);}});
      const h=Math.min(.8,.70/d);await tween(.19+.022*d,t=>{const q=E.in(t);p.x=lerp(x0,lerp(x1,x0,h),q);p.z=lerp(z0,lerp(z1,z0,h),q);p.y=1.0*(1-q*.75);lean(.32*q);for(let i=0;i<3;i++)fx.trail(p.x,p.y+.1,p.z);});
      const xh=p.x,zh=p.z,yh=p.y;smash(v,dir,p,big,1.2);if(!calm)await wait(.03);await tween(.22,t=>{p.x=lerp(xh,x1,E.out(t));p.z=lerp(zh,z1,E.out(t));p.y=yh*(1-E.in(t));lean(.32*(1-t));});p.ry=ry;land(p,x1,z1,.09,.6);
    }else if(v&&p.type==='K'){
      sfx('whoosh',{x:x0,r:.75});let hit=false;await tween(.48,t=>{go(E.io(t));p.y=t<.6?E.out(t/.6)*1.35:1.35*(1-E.in((t-.6)/.4));if(!hit&&t>.6&&p.y<HEIGHT[v.type]*.6){hit=true;smash(v,dir,p,big);}});if(!hit)smash(v,dir,p,big);land(p,x1,z1,.24,1.1);
    }else if(v){ // Bauer und Turm: Anlauf, Rammstoß
      const rook=p.type==='R',hit=1-(rook?.76:.70)/d;
      await tween(.17,t=>{p.x=x0-dir.x*.18*E.out(t);p.z=z0-dir.z*.18*E.out(t);p.y=.10*t;lean(-.2*t);});sfx('whoosh',{x:x0,r:rook?.7:1.1});
      await tween(.12+.035*d,t=>{const q=E.in(t);p.x=lerp(x0-dir.x*.18,lerp(x0,x1,hit),q);p.z=lerp(z0-dir.z*.18,lerp(z0,z1,hit),q);lean(lerp(-.2,.3,t));if(rook)fx.dust(p.x,p.z,1,1,.5);});
      const xh=p.x,zh=p.z;smash(v,dir,p,big,rook?1.3:1);if(!calm)await wait(.03);await tween(.2,t=>{p.x=lerp(xh,x1,E.out(t));p.z=lerp(zh,z1,E.out(t));p.y=.10*(1-t);lean(.3*(1-t));});land(p,x1,z1,rook?.10:.05,.45);
    }else{
      sfx('slide',{x:x0});const h=.16+.03*d;
      await tween(.1,t=>{p.y=h*E.out(t);});await tween(.2+.045*d,t=>{go(E.io(t));lean(Math.sin(t*Math.PI)*.11);});await tween(.09,t=>{p.y=h*(1-E.in(t));});land(p,x1,z1,p.type==='R'||p.type==='Q'||p.type==='K'?.05:.03,.6);
    }
    lean(0);put(p,m[2],m[3]);if(cap&&!big)addTrophy(cap,true);
    if(promo)await promote(p,promo);if(big)await collapse(!ice);else if(v)await wait(.08);
  }
  function land(p,x,z,a,vol){p.x=x;p.z=z;p.y=0;sfx(a>.2?'slam':'land',{v:vol,x,r:p.ice?1.08:.94});if(a>.2){ripple(x,z,a);fx.dust(x,z,p.ice,20,2.6);shake(a*.5);fx.ring(x,z,2.2,.6,.03,.6);}}
  let dim=0,dimT=0,fin=false,finT=0,finA=0;
  function smash(v,dir,by,big,k=1){
    dimT=0;dim=big?-.22:-.05;if(by.type==='Q')sfx('bolt',{x:v.x,v:.7});
    pieces=pieces.filter(q=>q!==v);v.m.updateMatrixWorld();burst(v,dir,(big?5.4:3.7)*(.9+.1*k),big);fx.shatter(v.m,v.ice,big?90:34,(big?4.6:3.1)*k,dir);
    fx.smoke(v.x,.5,v.z,v.ice,big?70:26,big?4:2.1,big?1.1:.62);fx.spark(v.x,.7,v.z,v.ice,big?200:v.type==='P'?34:64,big?7:4.2);fx.ring(v.x,v.z,big?6:2.1,big?1.2:.5);if(big)fx.ring(v.x,v.z,3.6,.9,.05,.7);
    fx.flash(v.x,1.3,v.z,big?6:3.4,big?.9:.26);ripple(v.x,v.z,big?.42:.13*k);shake(big?.7:.22*k);sfx(big?'king':v.ice?'breakw':'breakb',{x:v.x});if(opt.buzz)opt.buzz(big?[60,40,180]:35);
    if(!calm){slow.t=big?.55:.11;slow.k=big?.35:.30;}
    scene.remove(v.m,v.b);
  }
  async function koenigBebt(v){ // kurzer Moment Spannung, bevor der König fällt
    fallAt={x:v.x,z:v.z};dimT=.16;sfx('doom');if(calm){await wait(.3);return;}
    await tween(.8,t=>{v.u.uBurn.value=t*t*.4;v.x=X(v.c)+(Math.random()-.5)*.05*t*t;v.z=Z(v.r)+(Math.random()-.5)*.05*t*t;if(Math.random()<.35*t)fx.dust(v.x,v.z,v.ice,1,.4);});
  }
  let fallAt={x:0,z:0};const KOPF={P:.2,R:.3,N:.24,Q:.3,K:.24};
  async function collapse(loser){
    await wait(.45);fin=true;finT=0;finA=cam.azT;const L=pieces.filter(p=>p.ice===loser),o=fallAt;
    L.sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z)); // die Armee kippt um wie Dominosteine
    for(const v of L){await wait(.11);const a=Math.atan2(v.x-o.x+.01,v.z-o.z+.02)+(Math.random()-.5)*.8,X0=v.x,Z0=v.z,yw=ob.yaw,R=FOOT[v.type],end=1.571+Math.atan((R-KOPF[v.type])/HEIGHT[v.type]);v.dead=true;v.fx=Math.sin(a)*HEIGHT[v.type]*.45;v.fz=Math.cos(a)*HEIGHT[v.type]*.45;
      tween(.5+Math.random()*.12,t=>{const q=E.in(t),w=q*end;v.fq=q;v.k=1-q;v.yaw0=yw*q;v.rx=Math.cos(a)*w;v.rz=-Math.sin(a)*w;v.y=Math.sin(w)*R;v.x=X0+Math.sin(a)*.2*q;v.z=Z0+Math.cos(a)*.2*q;})
        .then(()=>{sfx('land',{x:v.x,v:.7,r:.85+Math.random()*.3});ripple(v.x,v.z,.04);fx.dust(v.x,v.z,v.ice,5,1.);});}
    await wait(.6);pieces.filter(p=>!p.dead).forEach((p,i)=>wait(i*.06).then(()=>tween(.6,t=>{p.y=Math.sin(t*Math.PI)*.5;})));
  }
  async function promote(p,ch){
    sfx('promote',{x:p.x});fx.pillar(p.x,p.z);fx.flash(p.x,1.4,p.z,4,.9);fx.ring(p.x,p.z,2.2,.9);await tween(.45,t=>{p.y=t*.9;p.ry=t*6;p.u.uBurn.value=t*.5;p.s=1-t*.4;});
    const q=makePiece(ch);put(q,p.r,p.c);pieces=pieces.filter(a=>a!==p);kill(p);pieces.push(q);q.y=.9;fx.pillar(q.x,q.z,60);await tween(.45,t=>{q.y=.9*(1-E.in(t));q.ry=(1-t)*-5;q.u.uBurn.value=.5*(1-t);q.s=.6+.4*E.out(t);});land(q,q.x,q.z,.18,.9);
  }

  /* ---------- Kamera ---------- */
  const cam={az:0,azT:0,el:1,elT:1,zoom:1,zoomT:1,fit:14,home:1,side:0,sh:0,offY:0,fov:24,uhr:true};
  let W=1,H=1,menu=true,pads={t:90,b:90},level=0,mb=1; // mb: 1 = Startbild, 0 = Spiel
  const VIEWS=[[1.2,1.08],[1.48,1.48],[.86,.72]];let view=0;try{view=clamp(+localStorage.getItem('ms3d-view')||0,0,2);}catch(e){}
  const HERO={t:[0,.1,.1],d:40,el:.72,fov:20,az:-.22,x:0,y:0};
  function place(c,az,el,d,x=0,y=0,z=0){c.position.set(x+Math.sin(az)*Math.cos(el)*d,y+Math.sin(el)*d,z+Math.cos(az)*Math.cos(el)*d);c.lookAt(x,y,z);}
  /* Startbild: ganzes Brett so groß wie möglich in den freien Platz neben bzw. über den Knöpfen setzen */
  function fitHero(){
    const wide=W>=760,x0=wide?(pads.mr||W*.4)+W*.01:0,x1=W,y0=wide?H*.03:(pads.mt||H*.15),y1=wide?H*.97:H-(pads.m||H*.42),aw=(x1-x0)*(wide?.95:.985),ah=(y1-y0)*.95;HERO.az=wide?-.34:-.22;let best=1e9,b=null;
    camera.fov=HERO.fov;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const box=(el,d)=>{place(camera,HERO.az,el,d,...HERO.t);camera.updateMatrixWorld();let a=9,c=-9,e=9,f=-9;for(const x of[-3.22,3.22])for(const[y,z]of[[0,3.22],[-.42,3.22],[0,-3.22],[1.45,-2.5],[1.45,2.5]]){v3.set(y>1?x*.72:x,y,z).project(camera);a=Math.min(a,v3.x);c=Math.max(c,v3.x);e=Math.min(e,-v3.y);f=Math.max(f,-v3.y);}return[(a+1)/2*W,(c+1)/2*W,(e+1)/2*H,(f+1)/2*H];};
    for(const el of[.46,.54,.62,.70,.78,.86]){let lo=12,hi=160;for(let i=0;i<20;i++){const d=(lo+hi)/2,q=box(el,d);if(q[1]-q[0]>aw||q[3]-q[2]>ah)lo=d;else hi=d;}const w=hi*(1+Math.abs(el-.72)*.35);if(w<best){best=w;b=[el,hi];}}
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
    v3.set(0,TABLE+1.35,-6.2).project(camera);cam.uhr=!port||(1-v3.y)/2*H-cam.offY>T-2;wake(); // Uhr weglassen, wenn sie unter der Schrift läge
  }
  const shake=a=>{if(!calm)cam.sh=Math.min(.7,cam.sh+a);},vo={x:0,y:0};let pv=[0,0,0,0,0,0,0],still=0,mt=0;
  function updateCam(dt){
    if(fin&&!calm&&finT<14){finT+=dt;cam.azT=finA+Math.sin(finT*.6)*.26*Math.exp(-finT*.16);}const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);
    cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT+(fin&&!calm?Math.min(0,.95-cam.elT):0)-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;
    const rt=cam.side+Math.round((rigA-cam.side)/TAU)*TAU;rigA+=(rt-rigA)*g;rig.rotation.y=rigA;scene.environmentRotation.y=rigA;
    mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);if(menu)mt+=dt;const e=mb*mb*(3-2*mb),L=(a,b)=>lerp(a,b,e),ein=calm?0:Math.exp(-mt*2.4); // Startbild: kurze Bewegung, dann ruhig und scharf
    cam.sh*=Math.exp(-dt*5.5);const ga=e>0?Math.atan2(Math.sin(cam.az),Math.cos(cam.az)):cam.az,hd=HERO.d*(1+ein*.05),d=Math.exp(L(Math.log(cam.fit*cam.zoom*(fin?1.18:1)),Math.log(hd)));
    camera.fov=L(cam.fov,HERO.fov);place(camera,L(ga,HERO.az+ein*.12),Math.max(.1,L(cam.el,HERO.el)),d,L(0,HERO.t[0]),L(0,HERO.t[1]),L(0,HERO.t[2]));
    vo.x=HERO.x*e;vo.y=L(cam.offY,HERO.y);camera.setViewOffset(W,H,vo.x,vo.y,W,H);
    if(cam.sh>.004){const q=cam.sh*.24,n=uTime.value*46;camera.position.x+=Math.sin(n*1.1)*q;camera.position.y+=Math.sin(n*1.37+1)*q;camera.rotation.z+=Math.sin(n*.9+2)*cam.sh*.012;}
    clock.g.visible=e<.96&&cam.uhr;const pt=H>W;clock.g.position.set(pt?0:pads.links?-5.2:5.7,TABLE,(pt?-5.6:0)-e*24);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();fx.uPx.value=H*(post?Math.min(dprNow,QUAL[level].s):dprNow)/(2*Math.tan(camera.fov*Math.PI/360));mats.glob.uKlar.value=1-e;
    const fi=!!QUAL[level].fein;if(fi!==fine){fine=fi;for(const p of pieces)p.m.geometry=geoOf(p.type);}
    const nv=[camera.position.x,camera.position.y,camera.position.z,camera.rotation.x,camera.rotation.y,camera.rotation.z,camera.fov];still=Math.max(...nv.map((v,i)=>Math.abs(v-pv[i])));pv=nv;
  }
  function setSide(b,snap){const base=b?Math.PI:0;cam.azT=base+Math.round((cam.az-base)/TAU)*TAU;cam.side=base;if(snap){cam.az=cam.azT;rigA=base;}wake();}
  function nextView(){const off=Math.abs(cam.elT-cam.home)>.04||Math.abs(cam.zoomT-1)>.04||Math.abs(cam.azT-cam.az)>.04||Math.abs(((cam.az-cam.side)%TAU))>.06;if(!off){view=(view+1)%3;try{localStorage.setItem('ms3d-view',view);}catch(e){}fitCam();}resetView();return view;}
  function resetView(){fin=false;setSide(cam.side>1);cam.elT=cam.home;cam.zoomT=1;}

  /* ---------- Bedienung: Tippen, Drehen, Zoomen ---------- */
  const ptr=new Map();let moved=0,pinch=0,multi=false;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const BREIT={P:.21,R:.31,N:.33,Q:.31,K:.24}; // halbe Breite des Oberteils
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
  canvas.addEventListener('webglcontextrestored',()=>{licht();renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;try{post=new Post(renderer);}catch(e){post=null;level=3;}build();});
  let post=null,dprNow=1,dMax=3;try{post=new Post(renderer);mats.glob.uMaske.value=1;}catch(e){post=null;}
  function build(){
    const q=QUAL[level];dprNow=Math.min(window.devicePixelRatio||1,post?dMax:2,Math.sqrt(4.2e6/(W*H)));renderer.setPixelRatio(dprNow);renderer.setSize(W,H,false);const w=Math.round(W*dprNow),h=Math.round(H*dprNow);
    if(sun.shadow.mapSize.x!==q.map){sun.shadow.mapSize.set(q.map,q.map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}sun.shadow.radius=q.taps;
    fx.density=q.dens*(calm?.4:1);if(post)post.size(w,h,{s:Math.min(1,q.s/dprNow),msaa:q.msaa});
    if(refl.rt){refl.rt.dispose();refl.rt=null;}refl.k.value=0;if(q.refl&&post){refl.rt=new THREE.WebGLRenderTarget(Math.round(w*q.refl),Math.round(h*q.refl),{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});refl.t.value=refl.rt.texture;}
    bild=0;rest=bew=null;wake();
  }
  function resize(){const b=canvas.parentElement.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);fitCam();build();}
  function spiegeln(){ // Figuren von unten gesehen, für die Spiegelung im Lack
    const c=refl.cam,p=camera.position,d=camera.getWorldDirection(_s);c.position.set(p.x,-p.y,p.z);_o.set(0,1,0).applyQuaternion(camera.quaternion);c.up.set(_o.x,-_o.y,_o.z);c.lookAt(p.x+d.x,-p.y-d.y,p.z+d.z);c.projectionMatrix.copy(camera.projectionMatrix);c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();
    refl.m.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pt=fx.points.visible;refl.k.value=0;fx.points.visible=false;renderer.setRenderTarget(refl.rt);renderer.clear();renderer.render(scene,c);renderer.setRenderTarget(null);refl.k.value=.9;fx.points.visible=pt;
  }
  const werte=()=>{const e=mb*mb*(3-2*mb);return{exp:1-dim,glow:.20,vig:lerp(.18,.32,e),ao:lerp(.62,.55,e),kon:1,px:[1/W,1/H],pr:(t=>[t*H/W,t])(1/Math.tan(camera.fov*Math.PI/360))};},flach=()=>refl.rt&&(cam.el<.8||mb>0); // von oben sieht man im Lack keine Spiegelung
  function render(){
    renderer.shadowMap.needsUpdate=true;sun.shadow.radius=QUAL[level].taps;
    if(!post){renderer.toneMappingExposure=1-dim;renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
    if(flach())spiegeln();else refl.k.value=0;post.render(scene,camera,werte());
  }
  /* Steht alles still, wird das Bild in voller Auflösung mehrfach leicht versetzt gezeichnet und gemittelt: glatte Kanten, weiche Schatten */
  const taste=(i,x=0,y=0,w=W,h=H)=>{sun.shadow.radius=Math.max(9,QUAL[level].taps)+(i*.618034)%1*.98;camera.setViewOffset(W,H,vo.x+x+(halton(i%64+1,2)-.5)/dprNow,vo.y+y+(halton(i%64+1,3)-.5)/dprNow,w,h);},ruhig=()=>camera.setViewOffset(W,H,vo.x,vo.y,W,H);
  function standbild(raw){
    const n=QUAL[level].n;if(bild>2&&raw>.18&&dMax>1.7){dMax=Math.max(1.7,Math.min(dMax,dprNow)*.78);build();return;}
    const i=bild,p=werte();if(!i)merken();renderer.shadowMap.needsUpdate=!i;taste(i);if(flach())spiegeln();else refl.k.value=0;
    post.sample(scene,camera,i,p,null,!i);bild++;restN++;if(bild>=4)post.zeige(p);ruhig();
  }
  /* Zieht nur eine Figur, wird nur ihr Bereich neu gezeichnet – dafür auch in Bewegung in voller Schärfe */
  const sonne=new THREE.Vector3(),dazu=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
  const punkt=(r,x,y,z)=>{v3.set(x,y,z).project(camera);const a=(v3.x+1)/2*W,b=(1-v3.y)/2*H;r[0]=Math.min(r[0],a);r[1]=Math.min(r[1],b);r[2]=Math.max(r[2],a);r[3]=Math.max(r[3],b);};
  const kiste=(M,x0,y0,z0,x1,y1,z1,g)=>{const r=[1e9,1e9,-1e9,-1e9];for(let i=0;i<8;i++){v3.set(i&1?x1:x0,i&2?y1:y0,i&4?z1:z0).applyMatrix4(M);const{x,y,z}=v3,k=(y-g)/sonne.y;punkt(r,x,y,z);punkt(r,x-sonne.x*k,g,z-sonne.z*k);}return r;}; // samt Schatten
  const bereich=p=>{const g=p.m.geometry;if(!g.boundingBox)g.computeBoundingBox();const a=g.boundingBox.min,b=g.boundingBox.max,r=kiste(p.m.matrix,a.x,a.y,a.z,b.x,b.y,b.z,p.trophy?TABLE:0),q=p.b.position,w=.9*p.s;for(const x of[-w,w])for(const z of[-w,w])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-10,r[1]-10,r[2]+10,r[3]+10];};
  const lage=p=>[p.x,p.y,p.z,p.rx,p.ry,p.rz,p.s,p.lift],mk=m=>m.visible?m.material.id:0,feld=m=>{const r=[1e9,1e9,-1e9,-1e9],q=m.position;for(const x of[-.5,.5])for(const z of[-.5,.5])punkt(r,q.x+x,q.y,q.z+z);return[r[0]-3,r[1]-3,r[2]+3,r[3]+3];};
  const uhrR=()=>{const r=kiste(clock.g.matrixWorld,-1.75,0,-1.1,1.75,1.5,1.1,TABLE);return[r[0]-14,r[1]-14,r[2]+14,r[3]+14];};
  function merken(){camera.updateMatrixWorld();sonne.copy(sun.position).applyAxisAngle(ax.set(0,1,0),rigA).normalize();oblique();for(const p of[...pieces,...trophies]){p.rk=bereich(p);p.lg=lage(p);}for(const m of marks)m.k0=mk(m);clock.k0=clock.but.w.position.y+clock.sec;}
  function vergleichen(){for(const p of[...pieces,...trophies]){const l=lage(p);if(!p.lg||l.some((v,i)=>Math.abs(v-p.lg[i])>1e-4)){const n=bereich(p);bew=dazu(dazu(bew,p.rk),n);p.rk=n;p.lg=l;}}
    for(const m of marks)if(mk(m)!==m.k0){m.k0=mk(m);bew=dazu(bew,feld(m));}const u=clock.but.w.position.y+clock.sec;if(u!==clock.k0){clock.k0=u;if(clock.g.visible)bew=dazu(bew,uhrR());}}
  const teilbar=()=>post&&bild>=2&&mb===0&&still<2e-5&&cam.sh<.002&&!frags.length&&!fx.busy&&!ripples.length&&Math.abs(dim)<.002&&!fin&&!flach();
  function ausschnitt(R,neu,mal){
    const D=dprNow,x0=Math.max(0,Math.floor(R[0]*D)),y0=Math.max(0,Math.floor(R[1]*D)),x1=Math.min(Math.round(W*D),Math.ceil(R[2]*D)),y1=Math.min(Math.round(H*D),Math.ceil(R[3]*D)),w=x1-x0,h=y1-y0;if(w<2||h<2)return;
    const p=werte(),k=mal||clamp(Math.floor(QUAL[level].mp/(w*h)),1,6);refl.k.value=0;renderer.shadowMap.needsUpdate=neu;
    for(let i=0;i<k;i++){taste(zz,x0/D,y0/D,w/D,h/D);post.sample(scene,camera,zz,p,[x0,Math.round(H*D)-y1,w,h],neu&&!i);zz++;}ruhig();
  }
  const groesse=R=>(R[2]-R[0])*(R[3]-R[1])*dprNow*dprNow;
  function malen(){ // nach jedem Schritt: Teilbild, wenn möglich, sonst das ganze Bild
    if(!teilbar()){bild=0;rest=bew=null;render();return;}
    vergleichen();if(!bew&&!rest)return;const nur=bew;if(bew){ausschnitt(bew,true);rest=dazu(rest,bew);restN=0;bew=null;}
    if(rest&&(!nur||groesse(rest)<QUAL[level].mp*1.2)){ausschnitt(rest,false,1);if(!nur)restN++;}post.zeige(werte());
  }
  function step(dt){
    dt=Math.min(dt,.05);if(slow.t>0){slow.t-=dt;slow.v+=(slow.k-slow.v)*(1-Math.exp(-dt*40));}else slow.v+=(1-slow.v)*(1-Math.exp(-dt*9));
    const g=dt*slow.v;uTime.value+=g;tickClock(dt);
    for(const t of tweens.slice()){if(!tweens.includes(t))continue;t.t+=g;const q=Math.min(1,t.t/t.d);t.f(q);if(q>=1){tweens.splice(tweens.indexOf(t),1);t.res();}}
    for(let i=ripples.length-1;i>=0;i--){ripples[i].t+=g;if(ripples[i].t>2){ripples.splice(i,1);tilesDirty=true;}}
    if(ripples.length||tilesDirty){layTiles();tilesDirty=false;for(const m of marks)m.position.y=.012+tileY(m.position.x,m.position.z);}
    updateCam(dt);oblique();let lifting=0;
    for(const p of pieces){const l=p.lift+(p.float-p.lift)*(1-Math.exp(-dt*11));lifting=Math.max(lifting,Math.abs(l-p.lift));p.lift=l;p.u.uSel.value=l;const f=l*.20,ty=p.r>=0?tileY(p.x,p.z):0;p.b.position.y=.006+ty;pose(p,p.x,p.y+f+ty,p.z);const h=Math.max(0,p.y+f);const bs=p.dead?1-.25*(p.fq||0):p.s*Math.max(.001,1-h*.5);p.b.rotation.y=ob.a;p.b.scale.set(bs,bs,bs*ob.flach);}
    for(const p of trophies){p.b.position.y=TABLE+.008;pose(p,p.x,p.y,p.z);p.b.rotation.y=ob.a;p.b.scale.set(p.s,p.s,p.s*ob.flach);}
    dim+=(dimT-dim)*(1-Math.exp(-dt*(dimT>dim?5:4)));fx.update(g);stepFrags(g);
    if((menu&&(mb<1||(mt<2.6&&!calm)))||(!menu&&mb>0)||tweens.length||frags.length||fx.busy||ripples.length||(fin&&!calm&&finT<14)||cam.sh>.002||lifting>.0004||still>2e-5||Math.abs(dim-dimT)>.002)need=3;
  }
  function tickClock(dt){const c=clock;if(c.on&&!menu)c.t[c.on]+=dt;const sec=Math.floor((c.t.w+c.t.b)/10)+(c.on||'x'); // Zeiger springen nur alle paar Sekunden weiter
    if(sec!==c.sec){c.sec=sec;for(const s of['w','b'])for(const m of c.hands[s])m.rotation.z=-c.t[s]/3600*TAU;if(need<=0)need=1;}
    for(const s of['w','b']){const y=c.on===s?1.28:1.19,b=c.but[s].position;if(Math.abs(y-b.y)>.001){b.y+=(y-b.y)*(1-Math.exp(-dt*14));wake();}}}
  let lastT=0,run=true,ab=0,lahm=0;const fr=[];
  function loop(now){
    if(!run)return;requestAnimationFrame(loop);const raw=(now-lastT)/1000;lastT=now;if(raw<=0)return;
    if(need<=0){tickClock(raw>.25?.016:raw);if(need<=0){fr.length=0;if(post){if(bild<QUAL[level].n)standbild(raw);else if(rest){if(restN<QUAL[level].n){ausschnitt(rest,false,1);restN++;post.zeige(werte());}else rest=null;}}return;}} // steht alles still, ruht auch die Grafik – das schont den Akku
    need--;step(raw>.25?.016:raw);malen();
    // Tempo messen (mittlerer Wert, einzelne Ruckler zählen nicht) und bei Bedarf sparsamer zeichnen
    if(!ab)ab=now+1200;if(now<ab)return;let ms=0;
    if(raw>=.25){if(++lahm>=4)ms=999;}else{lahm=0;if(fr.push(raw)>=48){fr.sort((a,b)=>a-b);ms=fr[28]*1000;fr.length=0;}}
    if(ms>24&&level<QUAL.length-1){level=Math.min(QUAL.length-1,level+(ms>60?2:1));fr.length=lahm=0;ab=now+800;try{localStorage.setItem('ms3d-q2',level);}catch(e){}build();}
  }
  try{const q=+localStorage.getItem('ms3d-q2');if(q>0&&q<QUAL.length)level=Math.max(level,q-1);}catch(e){}
  if(opt.level!==undefined)level=opt.level;
  addEventListener('resize',resize);resize();cam.el=cam.elT=cam.home;layTiles();
  {const nx=()=>{if(set.vor())setTimeout(nx,40);};setTimeout(nx,5200);} // Bruchstücke nach und nach vorbereiten
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;

  return{setTurn(s,reset){if(reset)clock.t={w:0,b:0};clock.on=s;wake();},setBoard,animateMove,mark,setSide,resetView,nextView,step,render,resize,cam,scene,THREE,mats,hero:HERO,fertig(){bild=0;rest=bew=null;while(post&&bild<QUAL[level].n)standbild(0);if(!post)render();},tick(dt){need--;step(dt);if(need>0)malen();else if(post&&bild<QUAL[level].n)standbild(0);else if(rest&&restN<QUAL[level].n){ausschnitt(rest,false,1);restN++;post.zeige(werte());}return{bild,need,teil:!!rest,rest};},busy:()=>tweens.length>0,idle:()=>need<=0,
    setBg(c){uBg.value.set(c);bild=0;wake();},setPads(p){pads=p;fitCam();},setMenu(on){menu=on;if(on)mt=0;fin=false;if(!on)resetView();fitCam();},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},stelle(r,c,t){const p=at(r,c);camera.updateMatrixWorld();v3.set(0,HEIGHT[p.type]*t,0).applyMatrix4(p.m.matrix).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},info:()=>({level,dpr:dprNow,bild,tiefe:post&&[post.okM,post.okS],calls:renderer.info.render.calls,tris:renderer.info.render.triangles})};
}
