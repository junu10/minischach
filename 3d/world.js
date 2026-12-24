// 3D-Welt: Arena, Kamera, Figuren, Zug-Choreografie
import * as THREE from 'three';
import {EffectComposer} from './lib/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './lib/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './lib/addons/postprocessing/OutputPass.js';
import {RoundedBoxGeometry} from './lib/addons/geometries/RoundedBoxGeometry.js';
import {makeNoise,buildGeometry,makeMaterial,HEIGHT} from './pieces.js';
import {FX} from './fx.js';
import {buildFragments} from './frag.js';
import {N,isW} from './engine.js';
const TABLE=-.62;

const X=c=>c-(N-1)/2, Z=r=>r-(N-1)/2, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), lerp=(a,b,t)=>a+(b-a)*t;
const E={io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,lin:t=>t,back:t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2)};
const QUAL=[{dpr:2,bloom:1,shadow:1,msaa:4,dens:1},{dpr:1.5,bloom:1,shadow:1,msaa:4,dens:.8},{dpr:1.15,bloom:1,shadow:1,msaa:0,dens:.6},{dpr:1,bloom:0,shadow:0,msaa:0,dens:.4}];

export function createWorld(canvas,sfx,opt={}){
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,1,260);
  const uTime={value:0},noise=makeNoise(),uNoise={value:noise};
  noise.anisotropy=4;

  /* ---------- Licht: hohes Fenster links, warme Lampen im Raum ---------- */
  {const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    s.background=new THREE.Color(0x171b1c);
    for(const i of[-1,0,1])pan(0xfff6ec,15,-11,7,i*4.2-1,3.3,8);
    pan(0xffd9b0,7,8,5,-9,3,3);pan(0xd6ecf2,7,10,4,7,2.5,2.5);pan(0xfff4e6,5,1,13,0,7,5);pan(0xfff1e0,3.4,1,3.2,13,11,3.2);pan(0x3c332b,1.4,0,-9,0,30,30);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.02).texture;pm.dispose();}
  scene.environmentIntensity=.42;
  const sun=new THREE.DirectionalLight(0xfff0dd,2.6);sun.position.set(-3.6,10.5,1.6);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:2,far:22});sun.shadow.bias=-.0005;sun.shadow.normalBias=.02;scene.add(sun);
  const lamp=new THREE.PointLight(0xffd2a0,15,16,1.6);lamp.position.set(5.6,3.6,-5);scene.add(lamp);

  /* ---------- Raum im Hintergrund, unscharfe Lichter ---------- */
  const sky=new THREE.Mesh(new THREE.SphereGeometry(130,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uTime},
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;varying vec3 vD;
float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec3 d=normalize(vD);float a=atan(d.x,-d.z);vec3 c=mix(vec3(.022,.032,.036),vec3(.009,.012,.014),smoothstep(0.,.7,d.y));
c+=vec3(.060,.078,.082)*exp(-abs(d.y-.05)*5.);
for(int k=0;k<2;k++){float s=k==0?5.:9.;vec2 q=vec2(a*s,d.y*s*1.3)+float(k)*7.3;vec2 id=floor(q),f=fract(q)-.5;float r=h1(id+float(k));f+=(vec2(h1(id+3.),h1(id+5.))-.5)*.45;
float b=smoothstep(.30,.26,length(f))*step(.62,r)*smoothstep(.62,.1,abs(d.y-.12));c+=mix(vec3(.50,.38,.26),vec3(.26,.40,.42),h1(id+9.))*b*(k==0?.42:.26)*(.85+.15*sin(uTime*.7+r*30.));}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));sky.renderOrder=-2;scene.add(sky);

  /* ---------- Schreibtisch: Nussbaum mit petrolfarbener Lederauflage und Blindprägung ---------- */
  const WOOD=`float woodg(sampler2D t,vec2 q){float n=texture2D(t,q*vec2(.21,.035)).r;float ring=sin((q.x*2.6+n*7.)*6.2832)*.5+.5;float fib=texture2D(t,q*vec2(1.9,.06)).g;float por=texture2D(t,q*vec2(3.1,.17)+.4).r;return ring*.36+fib*.5+por*.22;}`;
  const deskM=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,envMapIntensity:.7});
  deskM.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec2 vQ;float gLea;\n'+WOOD).replace('#include <color_fragment>',`#include <color_fragment>
vec2 aq=abs(vQ);float bx=max(aq.x-7.6,aq.y-7.6);gLea=smoothstep(.01,-.01,bx);
float li=smoothstep(.035,.02,abs(bx+.32))+smoothstep(.02,.01,abs(bx+.44));vec2 cr=aq-vec2(6.75);float ro=length(cr);li+=smoothstep(.02,.008,abs(ro-.2))+smoothstep(.02,.008,abs(ro-.1))*step(0.,.2-ro);li=clamp(li,0.,1.)*gLea;
float lg=texture2D(uNoise,vQ*.9).r*.55+texture2D(uNoise,vQ*2.3).g*.45;float big=texture2D(uNoise,vQ*.045).r;
vec3 lea=vec3(.0125,.034,.040)*(.62+.60*lg)*(.72+.6*big);
vec3 wd=mix(vec3(.020,.011,.007),vec3(.090,.047,.026),woodg(uNoise,vQ.yx*.55));
diffuseColor.rgb=mix(wd,lea,gLea);diffuseColor.rgb*=1.-.55*li;
diffuseColor.rgb*=smoothstep(.0,.05,abs(bx))*.45+.55;
float po=length(vQ*vec2(.85,.75));diffuseColor.rgb*=mix(1.25,.22,smoothstep(2.5,11.5,po));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.3,.60+.2*lg,gLea);');};
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;scene.add(desk);
  const steel=new THREE.MeshStandardMaterial({color:0xc4c8cb,roughness:.3,metalness:1,envMapIntensity:1.1}),maple=new THREE.MeshStandardMaterial({color:0xd8bd94,roughness:.4,metalness:0,envMapIntensity:.8});
  const walnut=new THREE.MeshStandardMaterial({roughness:.26,metalness:0,envMapIntensity:.85});
  walnut.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;varying vec3 vQN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;vQN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec3 vQ;varying vec3 vQN;\n'+WOOD).replace('#include <color_fragment>',`#include <color_fragment>
vec2 wq=abs(vQN.y)>.5?(abs(vQ.x)>abs(vQ.z)?vQ.xz:vQ.zx):vec2(vQ.y,vQ.x+vQ.z);diffuseColor.rgb=mix(vec3(.020,.0105,.0065),vec3(.098,.050,.027),woodg(uNoise,wq*.8));`);};
  const bs=(w,h,d,r,mat,x,y,z,sh=true)=>{const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,4,r),mat);m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=sh;scene.add(m);return m;};
  bs(6.7,.3,6.7,.1,walnut,0,-.45,0);bs(6.42,.32,6.42,.06,walnut,0,-.21,0);
  for(const s of[-1,1]){bs(6.13,.05,.05,.01,maple,0,-.045,s*3.05,false);bs(.05,.05,6.13,.01,maple,s*3.05,-.045,0,false);}
  const tileM=new THREE.MeshStandardMaterial({roughness:.3,metalness:0,envMapIntensity:.9});
  tileM.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec2 vI;').replace('#include <begin_vertex>','#include <begin_vertex>\nvI=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);vQ=position.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec2 vQ;varying vec2 vI;float wg;\n'+WOOD).replace('#include <color_fragment>',`#include <color_fragment>
float hs=fract(sin(dot(floor(vI+20.),vec2(12.99,78.23)))*4375.85);wg=woodg(uNoise,vQ*.62+vec2(hs*9.,hs*31.));diffuseColor.rgb*=.78+.38*wg;diffuseColor.rgb*=.95+.10*hs;`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(wg-.5)*.25,.14,1.);');};
  const tiles=new THREE.InstancedMesh(new RoundedBoxGeometry(1.0,.2,1.0,2,.012),tileM,N*N);tiles.receiveShadow=true;scene.add(tiles);
  const cL=new THREE.Color(.47,.305,.165),cD=new THREE.Color(.128,.064,.034);
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)tiles.setColorAt(r*N+c,(r+c)%2?cD:cL);
  const ripples=[];const mat4=new THREE.Matrix4();
  function tileY(x,z){let y=0;for(const q of ripples){const d=Math.hypot(x-q.x,z-q.z),k=d-q.t*7;y+=q.a*Math.exp(-k*k*2.2)*Math.exp(-q.t*2.4);}return y;}
  let tilesDirty=true;
  function layTiles(){for(let r=0;r<N;r++)for(let c=0;c<N;c++){mat4.makeTranslation(X(c),-.1+tileY(X(c),Z(r)),Z(r));tiles.setMatrixAt(r*N+c,mat4);}tiles.instanceMatrix.needsUpdate=true;}
  const ripple=(x,z,a)=>{if(!calm)ripples.push({x,z,a,t:0});};

  /* ---------- Staub im Fensterlicht ---------- */
  const air=(()=>{const n=130,p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*15;p[i*3+1]=Math.random()*7;p[i*3+2]=(Math.random()-.5)*15;s[i]=Math.random();}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('sd',new THREE.BufferAttribute(s,1));
    const a=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uPx:{value:600}},
      vertexShader:`attribute float sd;uniform float uTime,uPx;varying float vK;void main(){vec3 p=position;p.y=mod(p.y+uTime*(.04+sd*.06),7.);p.x+=sin(uTime*.2+sd*40.)*.6;p.z+=cos(uTime*.17+sd*70.)*.6;vK=(.3+.7*pow(.5+.5*sin(uTime*.9+sd*90.),3.))*smoothstep(0.,.8,p.y)*(1.-smoothstep(5.,7.,p.y));vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.02+sd*.03)*uPx/-m.z;}`,
      fragmentShader:'varying float vK;void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(1.,.94,.84)*a*a*vK*.4,1.);\n#include <colorspace_fragment>\n}'}));a.frustumCulled=false;scene.add(a);return a;})();

  /* ---------- Schachuhr: zeigt, wer dran ist, und zählt die Bedenkzeit ---------- */
  const clock=(()=>{const g=new THREE.Group();scene.add(g);const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;};
    const face=document.createElement('canvas');face.width=face.height=256;const k=face.getContext('2d');k.fillStyle='#f6ecd6';k.fillRect(0,0,256,256);k.translate(128,128);k.fillStyle='#2a1a10';for(let i=0;i<60;i++){k.save();k.rotate(i*Math.PI/30);k.fillRect(i%5?-1.5:-4,-116,i%5?3:8,i%5?9:24);k.restore();}
    const ft=new THREE.CanvasTexture(face);ft.colorSpace=THREE.SRGBColorSpace;ft.anisotropy=4;const fm=new THREE.MeshStandardMaterial({map:ft,roughness:.5}),ink=new THREE.MeshStandardMaterial({color:0x1b120c,roughness:.5}),red=new THREE.MeshStandardMaterial({color:0xb02a1c,roughness:.5});
    // Gehäuse mit schrägen Vorder- und Rückseiten, damit man die Zifferblätter von oben sieht
    const sh=new THREE.Shape([[-.95,0],[.95,0],[.95,.14],[.28,1.12],[-.28,1.12],[-.95,.14]].map(([x,y])=>new THREE.Vector2(x,y)));
    const body=new THREE.ExtrudeGeometry(sh,{depth:3.1,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:3});body.translate(0,0,-1.55);body.rotateY(Math.PI/2);add(body,walnut,0,.06,0);
    const hands={w:[],b:[]},but={},tilt=Math.atan2(.67,.98);
    for(const f of[1,-1])for(const s of[-1,1]){const side=s*f<0?'w':'b',h=new THREE.Group(),o=new THREE.Group();o.rotation.y=f>0?0:Math.PI;g.add(o);h.position.set(s*f*.78,.715,.665);h.rotation.x=-tilt;o.add(h);
      h.add(new THREE.Mesh(new THREE.TorusGeometry(.5,.045,12,40),steel));const d=new THREE.Mesh(new THREE.CircleGeometry(.5,40),fm);d.position.z=.012;h.add(d);
      const mk=(l,w,mat,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,l,.012).translate(0,l*.42,0),mat);q.position.z=z;h.add(q);return q;};hands[side].push([mk(.33,.045,ink,.03),mk(.45,.022,red,.045)]);}
    for(const s of[-1,1]){const side=s<0?'w':'b';but[side]=add(new THREE.CylinderGeometry(.13,.13,.26,20),steel,s*.78,1.25,0);}
    g.position.set(0,TABLE,-5.75);return{g,hands,but,t:{w:0,b:0},on:null};})();

  /* ---------- Figuren ---------- */
  const geo={},base={w:makeMaterial(true,noise,uTime),b:makeMaterial(false,noise,uTime)};
  const G=t=>geo[t]||(geo[t]=buildGeometry(t));
  let pieces=[],trophies=[];
  const blobG=new THREE.PlaneGeometry(1.25,1.25).rotateX(-Math.PI/2),blobM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vU;void main(){float d=length(vU);gl_FragColor=vec4(0.,0.,0.,.78*pow(max(0.,1.-smoothstep(.38,.95,d)),1.3));}'});
  /* Feine Umrisslinie: dunkel um Weiß, hell um Schwarz – trennt Figuren von Brett und Nachbarn */
  const uW={value:.02},outline=(col,alt)=>{const o=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide,toneMapped:false});o.onBeforeCompile=sh=>{sh.uniforms.uW=uW;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aN;attribute float aAcc;varying float vA;uniform float uW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aAcc;transformed+=aN*uW*(1.-smoothstep(.085,.1,position.y)*(1.-smoothstep(.26,.42,position.y)));').replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=projectionMatrix*vec4(mvPosition.xy,mvPosition.z,1.);{vec4 zb=projectionMatrix*(mvPosition+vec4(0.,0.,-.30*smoothstep(.12,.40,position.y),0.));gl_Position.z=zb.z/zb.w*gl_Position.w;}');sh.uniforms.uAlt={value:new THREE.Color(alt)};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vA;uniform vec3 uAlt;').replace('#include <color_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,uAlt,step(.5,vA));');};return o;},outW=outline(0x1d1713,0xe9e4da),outB=outline(0xc3cbcb,0x1d1713);
  /* Schrägbild: Je steiler die Kamera, desto mehr werden Figuren nach hinten geschert. Der Fuß bleibt flach auf dem Feld,
     aber man sieht immer das volle Profil – das Brett von oben, die Figuren von der Seite. */
  // sichtbare Höhe je Figur im Bild: Springer braucht sein Profil, die anderen bleiben niedrig und verdecken nichts
  const TALL={P:.50,R:.44,N:.74,Q:.52,K:.64},shear=t=>clamp((TALL[t]-ob.cos)/ob.sin,0,.85);
  const ob={sin:1,cos:0,x:0,z:-1,off:0,yaw:0},_e=new THREE.Euler(0,0,0,'ZXY'),_q=new THREE.Quaternion(),_o=new THREE.Vector3(),_s=new THREE.Vector3();
  function oblique(){const d=camera.getWorldDirection(_s),h=Math.hypot(d.x,d.z)||1e-6,el=Math.asin(clamp(-d.y,.02,1));ob.sin=Math.sin(el);ob.cos=Math.cos(el);ob.x=d.x/h;ob.z=d.z/h;ob.off=-.2*clamp((el-.8)/.3,0,1);ob.yaw=Math.atan2(-d.x,-d.z);}
  function pose(p,x,y,z){const m=p.m.matrix,e=m.elements,k=shear(p.type)*p.k;_e.set(p.rx,p.ry+ob.yaw*p.k+(p.yaw0||0),p.rz,'ZXY');m.compose(_o.set(0,0,0),_q.setFromEuler(_e),_s.setScalar(Math.max(.0001,p.s)));
    for(let c=0;c<12;c+=4){e[c]+=ob.x*k*e[c+1];e[c+2]+=ob.z*k*e[c+1];}
    const f=ob.off*p.k*p.s;e[12]=x+ob.x*f+ob.x*k*y;e[13]=y;e[14]=z+ob.z*f+ob.z*k*y;p.m.matrixWorldNeedsUpdate=true;p.b.position.x=x+ob.x*f;p.b.position.z=z+ob.z*f;}
  function makePiece(ch){
    const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(G(type,ice),makeMaterial(ice,noise,uTime));
    m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;const ol=new THREE.Mesh(m.geometry,ice?outW:outB);ol.renderOrder=1;m.add(ol);
    const b=new THREE.Mesh(blobG,blobM);b.renderOrder=1;scene.add(b);scene.add(m);return{m,b,ch,ice,type,u:m.material.userData.u,x:0,y:0,z:0,s:1,r:0,c:0,float:0,rx:0,ry:type==='N'?Math.PI-.28:0,rz:0,k:1};
  }
  const kill=p=>{scene.remove(p.m);scene.remove(p.b);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.62;
  function trophySpot(ice,i){return{x:-3.1+i*.62,z:ice?-4.12:4.02};} // geschlagene Figuren liegen vor dem Sieger
  function addTrophy(ch,anim){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch),q=trophySpot(ice,i);p.x=q.x;p.z=q.z;p.y=TABLE;p.s=anim?.001:TR_S;p.trophy=true;trophies.push(p);
    if(anim)tween(.5,t=>{p.s=TR_S*E.back(t);p.u.uBurn.value=(1-t)*.5;});}
  function setBoard(S,intro){
    tweens.length=0;scale=1;cine=null;dimT=0;clearFrags();pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];mark(null);
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);pieces.push(p);
      if(intro&&!calm){p.y=7;p.s=.001;const d=(c+Math.abs(r-2.5)*1.2)*.075;wait(d).then(()=>{p.s=1;tween(.42,t=>{p.y=7*(1-E.in(t));}).then(()=>{fx.dust(p.x,p.z,p.ice,7,1.2);ripple(p.x,p.z,.05);if(c%2===0)sfx('land',{v:.35,x:p.x});});});}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch,false);
    tilesDirty=true;
  }

  /* ---------- Bruchstücke fliegen ---------- */
  const FN={P:6,R:8,N:8,Q:9,K:15},fragG={},frags=[],FG=t=>fragG[t]||(fragG[t]=buildFragments(G(t),FN[t]));
  const _m=new THREE.Matrix4(),_c=new THREE.Vector3(),_r=new THREE.Quaternion(),_ax=new THREE.Vector3();
  function burst(v,dir,force,big){
    const k=shear(v.type)*v.k,q0=new THREE.Quaternion().setFromEuler(new THREE.Euler(v.rx,v.ry+ob.yaw*v.k,v.rz,'ZXY')),grp={mat:v.m.material,u:v.u,n:0,t:0},h=HEIGHT[v.type]*.35;
    for(const f of FG(v.type)){const m=new THREE.Mesh(f.geo,grp.mat);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.frustumCulled=false;scene.add(m);grp.n++;
      _c.copy(f.c).applyMatrix4(v.m.matrix);const d=new THREE.Vector3(f.c.x,(f.c.y-h)*.75,f.c.z).applyQuaternion(q0).normalize();
      const a=force*(.75+Math.random()*.6),j=()=>(Math.random()-.5)*force*.35;
      frags.push({m,f,grp,q0,q:new THREE.Quaternion(),k,s:v.s,x:_c.x,y:_c.y,z:_c.z,d,vx:d.x*a+dir.x*force*.45+j(),vy:Math.max(2.2,d.y*a*.9+force*(.62+Math.random()*.5)),vz:d.z*a+dir.z*force*.45+j(),
        ax:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize(),w:4+Math.random()*9,t:0,life:big?3.2+Math.random()*1.6:1.15+Math.random()*.7});}
  }
  function clearFrags(){for(const f of frags)scene.remove(f.m);frags.length=0;}
  function stepFrags(dt){
    const SW=.075;
    for(let i=frags.length-1;i>=0;i--){const p=frags[i];p.t+=dt;let ox=0,oy=0,oz=0;
      if(p.t<SW){const e=p.t/SW*.07;ox=p.d.x*e;oy=p.d.y*e+e*.3;oz=p.d.z*e;} // kurz aufreißen, dann bersten
      else{p.vy-=11*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;_r.setFromAxisAngle(p.ax,p.w*dt);p.q.premultiply(_r);
        const on=Math.abs(p.x)<3.2&&Math.abs(p.z)<3.2,fl=(on?0:TABLE)+p.f.rad*.42*p.s;
        if(p.y<fl&&p.vy<0&&(!on||p.y>-.35)){p.y=fl;if(p.vy<-2.2){fx.dust(p.x,p.z,1,2,.5);if(Math.random()<.5)ripple(p.x,p.z,.025);}p.vy*=-.3;p.vx*=.62;p.vz*=.62;p.w*=.5;if(Math.abs(p.vy)<.5){p.vy=0;p.w*=.5;}}}
      const dead=p.t-p.life,s=p.s*(dead>0?Math.max(0,1-dead/.35):1);
      if(dead>.35||p.y<-6){scene.remove(p.m);frags.splice(i,1);if(!--p.grp.n)p.grp.mat.dispose();continue;}
      const M=p.m.matrix,e=M.elements;_r.copy(p.q).multiply(p.q0);M.compose(_o.set(0,0,0),_r,_s.setScalar(Math.max(.0001,s)));for(let c=0;c<12;c+=4){e[c]+=ob.x*p.k*e[c+1];e[c+2]+=ob.z*p.k*e[c+1];}
      M.multiply(_m.makeTranslation(-p.f.c.x,-p.f.c.y,-p.f.c.z));e[12]+=p.x+ox;e[13]+=p.y+oy;e[14]+=p.z+oz;p.m.matrixWorldNeedsUpdate=true;
      p.grp.u.uBurn.value=p.t<SW?p.t/SW*1.3:1.3*Math.exp(-(p.t-SW)*7);p.grp.u.uSel.value=0;}
  }

  /* ---------- Markierungen ---------- */
  const markMat=(col,kind)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uC:{value:new THREE.Color(...col)}},
    vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),q=max(abs(vU.x),abs(vU.y)),a=0.;
${kind==='move'?'a=smoothstep(.44,.38,d)*.75+exp(-pow((d-.42)*16.,2.))*(1.2+.5*sin(uTime*4.));':kind==='hit'?'float r=.80+.05*sin(uTime*6.);a=exp(-pow((d-r)*11.,2.))*1.9+.34;':kind==='sel'?'a=smoothstep(.55,.95,q)*(.75+.25*sin(uTime*4.))+.10;':'a=smoothstep(.55,.95,q)*.9+.20;'}
a*=smoothstep(1.,.96,q);gl_FragColor=vec4(uC*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const MM={move:markMat([.28,1.75,1.15],'move'),hit:markMat([3.2,.10,.06],'hit'),sel:markMat([.35,1.45,1.12],'sel'),last:markMat([.10,.46,.38],'last')};
  const mg=new THREE.PlaneGeometry(.95,.95).rotateX(-Math.PI/2),marks=[];
  for(let i=0;i<N*N;i++){const m=new THREE.Mesh(mg,MM.move);m.visible=false;m.position.set(X(i%N),.02,Z(i/N|0));m.renderOrder=2;scene.add(m);marks.push(m);}
  let selP=null;
  function mark(sel,moves=[],last=null,board=null){
    marks.forEach(m=>m.visible=false);const on=(r,c,k)=>{const m=marks[r*N+c];m.material=MM[k];m.visible=true;};
    if(last){on(last[0],last[1],'last');on(last[2],last[3],'last');}
    for(const m of moves)on(m[2],m[3],board[m[2]][m[3]]?'hit':'move');
    if(selP)selP.float=0;selP=sel?at(sel[0],sel[1]):null;
    if(sel)on(sel[0],sel[1],'sel');if(selP)selP.float=1;
  }

  /* ---------- Zeit, Tweens ---------- */
  const tweens=[];let scale=1;
  const tween=(d,f)=>new Promise(res=>{tweens.push({t:0,d:Math.max(.001,d),f,res});f(0);});
  const wait=d=>tween(d,()=>{});
  const fx=new FX(scene,base,uTime);

  /* ---------- Zug-Choreografie ---------- */
  async function animateMove(m,cap,promo){
    const p=at(m[0],m[1]),v=at(m[2],m[3]);if(!p)return;
    mark(null,[],m);
    const x0=p.x,z0=p.z,x1=X(m[3]),z1=Z(m[2]),d=Math.hypot(x1-x0,z1-z0),dir={x:(x1-x0)/d,z:(z1-z0)/d},ice=p.ice,big=v&&v.type==='K';
    p.r=p.c=-1;
    const slide=(t,k=1)=>{p.x=lerp(x0,x1,t);p.z=lerp(z0,z1,t);};
    const lean=a=>{p.rz=-dir.x*a;p.rx=dir.z*a;};
    if(big)await kingFocus(v,ice);
    if(p.type==='N'){
      sfx('whoosh',{x:x0});const h=v?1.9:1.35;
      await tween(v?.5:.46,t=>{const e=t<.5?E.out(t*2)/2:.5+E.in(t*2-1)/2;p.x=lerp(x0,x1,E.io(t));p.z=lerp(z0,z1,E.io(t));p.y=Math.sin(e*Math.PI)*h;lean(Math.sin(t*Math.PI*2)*.3);if(v)fx.trail(p.x,p.y,p.z,1);});
      lean(0);if(v)smash(v,dir,p,big);land(p,x1,z1,v?.24:.11,v?1:.7);
    }else if(v&&p.type==='Q'){
      dimT=.42;sfx('charge',{x:x0});const ry=p.ry; // Dame steigt auf, dreht sich, stürzt als Goldschweif herab
      await tween(.46,t=>{p.y=E.out(t)*1.15;p.ry=ry+E.in(t)*7;p.u.uBurn.value=t*.55;for(let i=0;i<2;i++){const a=Math.random()*6.28;fx.part(p.x+Math.cos(a)*.7,p.y+Math.random()*1.3,p.z+Math.sin(a)*.7,-Math.sin(a)*1.9,.35,Math.cos(a)*1.9,FXC,.055,.5,0,.8);}});
      const h=.5/d;await tween(.13+.03*d,t=>{const q=E.in(t);p.x=lerp(x0,lerp(x1,x0,h),q);p.z=lerp(z0,lerp(z1,z0,h),q);p.y=1.15*(1-q*.8);p.ry=ry+7+t*3;lean(.35*q);for(let i=0;i<4;i++)fx.trail(p.x,p.y+.1,p.z,1);});
      const xh=p.x,zh=p.z,yh=p.y;smash(v,dir,p,big,1.25);
      await tween(.24,t=>{p.x=lerp(xh,x1,E.out(t));p.z=lerp(zh,z1,E.out(t));p.y=yh*(1-E.in(t));p.ry=ry+lerp(10,12.566,E.out(t));p.u.uBurn.value=.55*(1-t);lean(.35*(1-t));});p.ry=ry;land(p,x1,z1,.1,.6);
    }else if(v&&p.type==='K'){
      sfx('whoosh',{x:x0,r:.75});
      await tween(.48,t=>{p.x=lerp(x0,x1,E.io(t));p.z=lerp(z0,z1,E.io(t));p.y=t<.6?E.out(t/.6)*1.3:1.3*(1-E.in((t-.6)/.4));});
      smash(v,dir,p,big);land(p,x1,z1,.26,1.1);
    }else if(v){ // Bauer und Turm: Anlauf, Rammstoß
      const rook=p.type==='R',hit=1-.55/d;
      await tween(.16,t=>{p.x=x0-dir.x*.18*E.out(t);p.z=z0-dir.z*.18*E.out(t);p.y=.12*t;lean(-.22*t);});
      sfx('whoosh',{x:x0,r:rook?.7:1.1});
      await tween(.12+.035*d,t=>{const q=E.in(t);p.x=lerp(x0-dir.x*.18,lerp(x0,x1,hit),q);p.z=lerp(z0-dir.z*.18,lerp(z0,z1,hit),q);lean(lerp(-.22,.32,t));if(rook){fx.trail(p.x,.1,p.z,1);fx.dust(p.x,p.z,1,1,.5);}});
      const xh=p.x,zh=p.z;smash(v,dir,p,big,rook?1.35:1);
      await tween(.2,t=>{p.x=lerp(xh,x1,E.out(t));p.z=lerp(zh,z1,E.out(t));p.y=.12*(1-t);lean(.32*(1-t));});land(p,x1,z1,rook?.12:.05,.45);
    }else{
      sfx('slide',{x:x0});const h=.2+.03*d;
      await tween(.1,t=>{p.y=h*E.out(t);});
      await tween(.2+.045*d,t=>{slide(E.io(t));lean(Math.sin(t*Math.PI)*.13);});
      await tween(.09,t=>{p.y=h*(1-E.in(t));});land(p,x1,z1,p.type==='R'||p.type==='Q'||p.type==='K'?.07:.04,.6);
    }
    lean(0);put(p,m[2],m[3]);
    if(cap&&!big)addTrophy(cap,true);
    if(promo)await promote(p,promo);
    dimT=0;if(big)await collapse(!ice);
    else if(v)await wait(.12);
  }
  const FXC=new THREE.Color(2.2,1.15,.32);
  function land(p,x,z,a,vol){p.x=x;p.z=z;p.y=0;sfx(a>.2?'slam':'land',{v:vol,x,r:p.ice?1.08:.94});ripple(x,z,a);fx.dust(x,z,p.ice,a>.2?24:8,a>.2?3:1.2);if(a>.1)shake(a*.5);if(a>.2)fx.ring(x,z,2.4,.6,.05,.7);}
  let dim=0,dimT=0,punch=0,slowT=0;
  function smash(v,dir,by,big,k=1){
    dimT=0;dim=big?-.5:-.16;if(!calm)punch=big?.10:.055;if(by.type==='Q')sfx('bolt',{x:v.x,v:.8});
    pieces=pieces.filter(q=>q!==v);
    v.m.updateMatrixWorld();burst(v,dir,(big?5.6:4.1)*(.9+.1*k),big);fx.shatter(v.m,v.ice,big?60:16,(big?4.6:3.4)*k,dir);
    fx.smoke(v.x,.5,v.z,v.ice,big?80:32,big?4.2:2.6,big?1.1:.75);fx.spark(v.x,.7,v.z,big?240:v.type==='P'?30:75,big?7.5:4.6);
    fx.ring(v.x,v.z,big?6:2.2,big?1.2:.5);if(big)fx.ring(v.x,v.z,3.6,.9,.09,.7);
    fx.flash(v.x,1.1,v.z,big?190:85,big?1.1:.4);ripple(v.x,v.z,big?.5:.17*k);shake(big?.7:.24*k);
    sfx(big?'king':v.ice?'breakw':'breakb',{x:v.x});if(opt.buzz)opt.buzz(big?[60,40,180]:35);
    if(!calm&&!big){scale=.32;clearTimeout(slowT);slowT=setTimeout(()=>{if(scale===.32)scale=1;},300);}
    scene.remove(v.m);scene.remove(v.b);
  }
  async function kingFocus(v,ice){ // Zeitlupe: der König glüht auf, die Kamera fährt heran
    fallAt={x:v.x,z:v.z};cine={x:v.x,z:v.z,k:.62};dimT=.62;sfx('doom');if(calm){await wait(.3);return;}
    await tween(1.25,t=>{v.u.uBurn.value=t*t*.75;v.x=X(v.c)+(Math.random()-.5)*.05*t;v.z=Z(v.r)+(Math.random()-.5)*.05*t;v.y=t*.22;
      if(Math.random()<.6){const a=Math.random()*6.28,r=1.2;fx.part(v.x+Math.cos(a)*r,.1+Math.random(),v.z+Math.sin(a)*r,-Math.cos(a)*2,.5,-Math.sin(a)*2,FXC,.06,.55,0,1.);}});
    scale=.55;setTimeout(()=>{scale=1;},900);
  }
  let fallAt={x:0,z:0};
  async function collapse(loserIce){
    await wait(.7);cine={x:0,z:0,k:.92,spin:1};
    const L=pieces.filter(p=>p.ice===loserIce);
    const o={x:fallAt.x,z:fallAt.z};L.sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z)); // die Armee kippt um wie Dominosteine
    for(const v of L){await wait(.11);const a=Math.atan2(v.x-o.x+.01,v.z-o.z+.02)+(Math.random()-.5)*.8,X0=v.x,Z0=v.z,yw=ob.yaw;v.dead=true;
      tween(.5+Math.random()*.12,t=>{const q=E.in(t),w=q*1.5;v.k=1-q;v.yaw0=yw*q;v.rx=Math.cos(a)*w;v.rz=-Math.sin(a)*w;v.y=Math.sin(Math.min(1.57,w))*.27;v.x=X0+Math.sin(a)*.2*q;v.z=Z0+Math.cos(a)*.2*q;})
        .then(()=>{sfx('land',{x:v.x,v:.7,r:.85+Math.random()*.3});ripple(v.x,v.z,.05);fx.dust(v.x,v.z,v.ice,6,1.);});}
    await wait(.6);
    pieces.filter(p=>!p.dead).forEach((p,i)=>wait(i*.06).then(()=>tween(.6,t=>{p.y=Math.sin(t*Math.PI)*.6;p.u.uBurn.value=Math.sin(t*Math.PI)*.25;})));
  }
  async function promote(p,ch){
    sfx('promote',{x:p.x});fx.pillar(p.x,p.z);fx.flash(p.x,1.4,p.z,60,1);fx.ring(p.x,p.z,2.4,.9);
    await tween(.45,t=>{p.y=t*.9;p.ry=t*6;p.u.uBurn.value=t*1.1;p.s=1-t*.4;});
    const q=makePiece(ch);put(q,p.r,p.c);pieces=pieces.filter(a=>a!==p);kill(p);pieces.push(q);q.y=.9;fx.pillar(q.x,q.z,60);
    await tween(.45,t=>{q.y=.9*(1-E.in(t));q.ry=(1-t)*-5;q.u.uBurn.value=1.1*(1-t);q.s=.6+.4*E.out(t);});land(q,q.x,q.z,.2,.9);
  }

  /* ---------- Kamera ---------- */
  const cam={az:0,azT:0,el:.96,elT:.96,zoom:1,zoomT:1,fit:14,home:.96,sh:0,tx:0,tz:0,k:1,ec:0};
  let cine=null,W=1,H=1,menu=true,pads={t:90,b:90},level=0;
  const v3=new THREE.Vector3();
  function place(az,el,dist,tx=0,tz=0,ty=0){camera.position.set(tx+Math.sin(az)*Math.cos(el)*dist,ty+Math.sin(el)*dist,tz+Math.cos(az)*Math.cos(el)*dist);camera.lookAt(tx,ty,tz);}
  const VIEWS=[[1.2,1.08],[1.48,1.48],[.86,.72]];let view=0;try{view=clamp(+localStorage.getItem('ms3d-view')||0,0,2);}catch(e){}
  function fitCam(){
    const port=H>W;cam.port=port;camera.fov=port?24:30;cam.home=VIEWS[view][port?0:1];camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const T=pads.t,B=pads.b,av=Math.max(.3,1-(T+B)/H);
    let lo=7,hi=90,y0,y1;
    for(let i=0;i<22;i++){const d=(lo+hi)/2;place(0,cam.home,d);camera.updateMatrixWorld();let mx=0;y0=9;y1=-9;
      for(const x of[-3.34,3.34])for(const[y,z]of[[0,3.45],[0,-3.45],[1.5,-2.7],[-.6,4.3],[.2,-4.3]]){v3.set(x,y,z).project(camera);mx=Math.max(mx,Math.abs(v3.x));y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y);}
      if(mx>.985||(y1-y0)/2>av)lo=d;else hi=d;}
    cam.fit=hi;cam.uw=clamp(1.1*2*Math.tan(camera.fov*Math.PI/360)*hi/H,.012,.034);const cy=(y0+y1)/2,want=(B-T)/H-(port?Math.max(0,av-(y1-y0)/2)*.5:0);cam.offY=(want-cy)*H/2;cam.gf=camera.fov;lens();
  }
  let mb=1; // 1 = Startbild, 0 = Spielansicht
  const HERO={t:[.32,1.0,.6],d:9.9,el:.20,fov:27};
  function lens(){const e=mb*mb*(3-2*mb),wide=W>=760,mt=pads.mt||0,mm=pads.m||H*.45;camera.fov=lerp(cam.gf||30,HERO.fov*(W>H?1:1),e);
    camera.setViewOffset(W,H,wide?-Math.min(W*.25,380)*e:0,lerp(cam.offY||0,wide?H*.03:(mm-mt)/2,e),W,H);camera.updateProjectionMatrix();uW.value=(cam.uw||.02)*(1-e);outW.visible=outB.visible=e<.97;
    const pt=H>W;clock.g.visible=e<.96;clock.g.position.set(pt?0:5.75,TABLE,(pt?-5.75:0)-e*24);}
  const shake=a=>{if(!calm)cam.sh=Math.min(.7,cam.sh+a);};
  function updateCam(dt){
    if(cine&&cine.spin&&!calm)cam.azT+=dt*.22;
    const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);
    cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;
    const c=cine||{x:0,z:0,k:1};cam.tx+=(c.x*.8-cam.tx)*g;cam.tz+=(c.z*.8-cam.tz)*g;cam.k+=(c.k-cam.k)*g;
    cam.sh*=Math.exp(-dt*5.5);const s=cam.sh*.45,t=uTime.value*42;
    cam.ec+=((cine&&!calm?Math.min(.8,cam.elT)-cam.elT:0)-cam.ec)*g;const m0=mb;mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);if(m0!==mb)lens();
    const E1=mb*mb*(3-2*mb),L1=(a,b)=>lerp(a,b,E1),ht=uTime.value,haz=calm?-.1:-.1+Math.sin(ht*.18)*.17;
    let ga=cam.az;if(mb>0)ga=Math.atan2(Math.sin(ga),Math.cos(ga));
    place(L1(ga,haz),Math.max(.12,L1(cam.el+cam.ec,HERO.el+Math.sin(ht*.11)*.035)),L1(cam.fit*cam.zoom*cam.k*(1-punch),HERO.d*(W>H?1.12:1)),L1(cam.tx,HERO.t[0]),L1(cam.tz,HERO.t[2]),L1(0,HERO.t[1]));
    if(s>.001){camera.position.x+=Math.sin(t*1.1)*s;camera.position.y+=Math.sin(t*1.37+1)*s;camera.rotation.z+=Math.sin(t*.9+2)*s*.05;}
  }
  function setSide(b,snap){const base=b?Math.PI:0,two=Math.PI*2;cam.azT=base+Math.round((cam.az-base)/two)*two;cam.side=base;if(snap)cam.az=cam.azT;}
  function nextView(){const off=Math.abs(cam.elT-cam.home)>.04||Math.abs(cam.zoomT-1)>.04||Math.abs(cam.azT-cam.az)>.04||Math.abs(((cam.az-cam.side)%(Math.PI*2)))>.06;if(!off){view=(view+1)%3;try{localStorage.setItem('ms3d-view',view);}catch(e){}fitCam();}resetView();return view;}
  function resetView(){cine=null;setSide(cam.side>1);cam.elT=cam.home;cam.zoomT=1;}

  /* ---------- Bedienung: Tippen, Drehen, Zoomen ---------- */
  const ptr=new Map();let moved=0,pinch=0,multi=false;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  function pick(px,py){
    camera.updateMatrixWorld();ray.setFromCamera(new THREE.Vector2(px/W*2-1,1-py/H*2),camera);
    let sq=null,pc=null;if(ray.ray.intersectPlane(plane,v3)){const c=Math.floor(v3.x+N/2),r=Math.floor(v3.z+N/2);if(r>=0&&r<N&&c>=0&&c<N)sq=[r,c];}
    // Strahl zurückscheren, dann gegen eine einfache Box je Figur prüfen
    let best=1e9;const bx=new THREE.Box3(),hp=new THREE.Vector3(),lr=new THREE.Ray(),o=ray.ray.origin,d=ray.ray.direction;
    for(const p of pieces){const w=.3,f=ob.off,k=shear(p.type);lr.direction.set(d.x-ob.x*k*d.y,d.y,d.z-ob.z*k*d.y);lr.origin.set(o.x-p.x-ob.x*f-ob.x*k*o.y,o.y,o.z-p.z-ob.z*f-ob.z*k*o.y);bx.min.set(-w,0,-w);bx.max.set(w,Math.min(1.05,HEIGHT[p.type]*.9),w);
      if(lr.intersectBox(bx,hp)){const q=hp.distanceTo(lr.origin);if(q<best){best=q;pc=[p.r,p.c];}}}
    return{sq,pc};
  }
  canvas.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch(_){}if(ptr.size===1){moved=0;multi=false;}else{multi=true;pinch=0;}});
  canvas.addEventListener('pointermove',e=>{const q=ptr.get(e.pointerId);if(!q)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;if(menu)return;
    if(ptr.size===1&&!multi){moved+=Math.hypot(dx,dy);if(moved>9){cam.azT-=dx/W*3.2*(W>H?1.4:1);cam.elT=clamp(cam.elT+dy/H*2.6,.32,1.5);if(cine)cine=cine.spin?{x:0,z:0,k:cine.k}:cine;}}
    else if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)cam.zoomT=clamp(cam.zoomT*pinch/d,.45,1.5);pinch=d;}});
  const up=e=>{const had=ptr.delete(e.pointerId);if(had&&e.type==='pointerup'&&!ptr.size&&!multi&&moved<=9&&!menu&&opt.onTap){const b=canvas.getBoundingClientRect();opt.onTap(pick(e.clientX-b.left,e.clientY-b.top));}};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(!menu)cam.zoomT=clamp(cam.zoomT*Math.exp(e.deltaY*.001),.45,1.5);},{passive:false});

  /* ---------- Bild ---------- */
  let composer=null,bloom=null;
  function build(){
    const q=QUAL[level],dpr=Math.min(window.devicePixelRatio||1,q.dpr);
    renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);
    if(sun.castShadow!==!!q.shadow){sun.castShadow=!!q.shadow;}
    fx.density=q.dens*(calm?.4:1);fx.uPx.value=air.material.uniforms.uPx.value=H*dpr/(2*Math.tan(camera.fov*Math.PI/360));
    if(composer){composer.renderTarget1.dispose();composer.renderTarget2.dispose();bloom&&bloom.dispose();composer=null;}
    if(q.bloom){
      const rt=new THREE.WebGLRenderTarget(W*dpr,H*dpr,{type:THREE.HalfFloatType,samples:q.msaa});
      composer=new EffectComposer(renderer,rt);composer.setPixelRatio(1);composer.setSize(Math.round(W*dpr),Math.round(H*dpr));
      composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new THREE.Vector2(W*dpr/2,H*dpr/2),.22,.5,1.0);composer.addPass(bloom);composer.addPass(new OutputPass());
    }
  }
  function resize(){const b=canvas.parentElement.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);fitCam();build();}
  function step(dt){
    dt=Math.min(dt,.05);const g=dt*scale;uTime.value+=g;tickClock(dt);
    for(const t of tweens.slice()){if(!tweens.includes(t))continue;t.t+=g;const q=Math.min(1,t.t/t.d);t.f(q);if(q>=1){tweens.splice(tweens.indexOf(t),1);t.res();}}
    for(let i=ripples.length-1;i>=0;i--){ripples[i].t+=g;if(ripples[i].t>2){ripples.splice(i,1);tilesDirty=true;}}
    if(ripples.length||tilesDirty){layTiles();tilesDirty=false;for(let i=0;i<marks.length;i++)marks[i].position.y=.02+tileY(marks[i].position.x,marks[i].position.z);}
    updateCam(dt);oblique();
    for(const p of pieces){p.lift=(p.lift||0)+(p.float-(p.lift||0))*(1-Math.exp(-dt*10));const f=p.lift*(.2+.05*Math.sin(uTime.value*3.5));p.u.uSel.value=p.lift;const ty=p.r>=0?tileY(p.x,p.z):0;p.b.position.y=.012+ty;pose(p,p.x,p.y+f+ty,p.z);const h=Math.max(0,p.y+f);p.b.scale.setScalar(p.dead?1.15:p.s*Math.max(.001,1-h*.45));}
    for(const p of trophies){p.b.position.y=TABLE+.008;pose(p,p.x,p.y,p.z);p.b.scale.setScalar(p.s);}
    dim+=(dimT-dim)*(1-Math.exp(-dt*(dimT>dim?5:3.2)));punch*=Math.exp(-dt*4.5);renderer.toneMappingExposure=.92*(1-dim)*(1-.12*mb);
    lamp.intensity=22*(.96+.04*Math.sin(uTime.value*6)*Math.sin(uTime.value*2.3));
    fx.update(g,camera);stepFrags(g);
  }
  const render=()=>composer?composer.render():renderer.render(scene,camera);
  function tickClock(dt){const c=clock;if(c.on&&!menu)c.t[c.on]+=dt;
    for(const s of['w','b']){const a=c.t[s];for(const[m,q]of c.hands[s]){m.rotation.z=-a/3600*Math.PI*2;q.rotation.z=-Math.floor(a)/60*Math.PI*2;}const y=c.on===s?1.29:1.19;c.but[s].position.y+=(y-c.but[s].position.y)*(1-Math.exp(-dt*14));}}
  let lastT=0,acc=0,cnt=0,run=true;
  function loop(now){
    if(!run)return;requestAnimationFrame(loop);const raw=(now-lastT)/1000;lastT=now;if(raw<=0)return;step(raw>.25?.016:raw);render();
    if(raw<.25){acc+=raw;if(++cnt>=50){const ms=acc/cnt*1000;acc=cnt=0;if(ms>25&&level<QUAL.length-1){level++;try{localStorage.setItem('ms3d-q',level);}catch(e){}build();}}}
  }
  try{const q=+localStorage.getItem('ms3d-q');if(q>0&&q<QUAL.length)level=Math.max(0,q-1);}catch(e){}
  if(opt.level!==undefined)level=opt.level;
  addEventListener('resize',resize);resize();cam.el=cam.elT=cam.home;layTiles();
  {const L=Object.keys(FN);const nx=()=>{const t=L.shift();if(t){FG(t);setTimeout(nx,120);}};setTimeout(nx,opt.manual?0:900);}
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;

  return{setTurn(s,reset){if(reset)clock.t={w:0,b:0};clock.on=s;},setBoard,animateMove,mark,setSide,resetView,nextView,step,render,resize,cam,busy:()=>tweens.length>0,
    setPads(p){pads=p;fitCam();},setMenu(on){menu=on;cine=null;if(!on)resetView();fitCam();},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},info:()=>({level,calls:renderer.info.render.calls,tris:renderer.info.render.triangles})};
}
