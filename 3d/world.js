// 3D-Welt: Arena, Kamera, Figuren, Zug-Choreografie
import * as THREE from 'three';
import {EffectComposer} from './lib/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './lib/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './lib/addons/postprocessing/OutputPass.js';
import {RoundedBoxGeometry} from './lib/addons/geometries/RoundedBoxGeometry.js';
import {makeNoise,buildGeometry,makeMaterial,HEIGHT} from './pieces.js';
import {FX} from './fx.js';
import {N,isW} from './engine.js';

const X=c=>c-(N-1)/2, Z=r=>r-(N-1)/2, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), lerp=(a,b,t)=>a+(b-a)*t;
const E={io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,lin:t=>t,back:t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2)};
const QUAL=[{dpr:2,bloom:1,shadow:1,msaa:4,dens:1},{dpr:1.5,bloom:1,shadow:1,msaa:4,dens:.8},{dpr:1.15,bloom:1,shadow:1,msaa:0,dens:.6},{dpr:1,bloom:0,shadow:0,msaa:0,dens:.4}];

export function createWorld(canvas,sfx,opt={}){
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.5,160);
  const uTime={value:0},noise=makeNoise(),uNoise={value:noise};
  noise.anisotropy=4;

  /* ---------- Licht ---------- */
  {const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    s.background=new THREE.Color(0x0b0d12);
    pan(0x8fd0ff,7,0,4,12,14,5);pan(0xff6a22,8,0,1,-12,16,4);pan(0xe8f3ff,9,-6,11,3,6,6);pan(0xffb98a,3,10,5,-4,4,8);pan(0x3a74b8,3,-12,2,4,3,9);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.03).texture;pm.dispose();}
  scene.environmentIntensity=.75;
  const sun=new THREE.DirectionalLight(0xfff1e2,2.5);sun.position.set(-5,9,3.5);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:2,far:20});sun.shadow.bias=-.0006;sun.shadow.normalBias=.025;scene.add(sun);
  const coldL=new THREE.PointLight(0x58b7ff,9,14,1.7);coldL.position.set(2,2.2,5.6);scene.add(coldL);
  const hotL=new THREE.PointLight(0xff5a16,34,14,1.7);hotL.position.set(-2,1.8,-5.6);scene.add(hotL);

  /* ---------- Himmel ---------- */
  const sky=new THREE.Mesh(new THREE.SphereGeometry(90,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uTime,uNoise},
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;uniform sampler2D uNoise;varying vec3 vD;
void main(){vec3 d=normalize(vD);float hot=smoothstep(.55,-.55,d.z);float h=max(0.,d.y);
vec3 c=mix(vec3(.018,.05,.085),vec3(.11,.028,.012),hot)*(1.-h*.7);
c+=mix(vec3(.05,.17,.26),vec3(.55,.13,.02),hot)*exp(-abs(d.y)*7.);
vec2 q=d.xz/(d.y+.35);float n=texture2D(uNoise,q*.11+vec2(uTime*.003,0.)).r,n2=texture2D(uNoise,q*.23-vec2(uTime*.005,.3)).g;
c+=mix(vec3(.02,.05,.07),vec3(.16,.04,.012),hot)*smoothstep(.42,.8,n*.6+n2*.5)*1.4*smoothstep(-.02,.25,d.y);
float a=texture2D(uNoise,vec2(d.x*.5+uTime*.006,.2)).r;float band=exp(-pow((d.y-.34-a*.35)*7.,2.));c+=vec3(.03,.36,.30)*band*(1.-hot)*(.5+.5*texture2D(uNoise,vec2(d.x*4.,uTime*.02)).g);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));sky.renderOrder=-2;scene.add(sky);

  /* ---------- Meer aus Lava und Packeis ---------- */
  const sea=new THREE.Mesh(new THREE.CircleGeometry(80,48).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:{uTime,uNoise},
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform float uTime;uniform sampler2D uNoise;varying vec3 vW;
void main(){vec2 p=vW.xz;float t=uTime;
vec4 big=texture2D(uNoise,p*.022);float edge=p.y+(big.r-.5)*9.+(texture2D(uNoise,p*.07).g-.5)*2.5;
float ice=smoothstep(-.35,.35,edge);
vec2 w=p*.062+vec2(t*.004,-t*.007);vec2 wob=(texture2D(uNoise,p*.03-t*.004).rg-.5)*.35;
vec4 a=texture2D(uNoise,w+wob);vec4 b=texture2D(uNoise,p*.17-vec2(t*.006,0.)+wob*.6);
float heat=smoothstep(.42,1.05,a.b*.8+b.b*.45);float crust=b.r;
vec3 lava=mix(vec3(.020,.011,.010)*(.3+crust*1.8),vec3(.50,.055,.006),heat);lava+=vec3(1.0,.28,.03)*pow(heat,5.)*(.7+.3*sin(t*.8+a.g*12.));
vec4 i1=texture2D(uNoise,p*.05+.31),i2=texture2D(uNoise,p*.13+.7);
float cr=smoothstep(.6,.97,i1.b),cr2=smoothstep(.72,1.,i2.b);
vec3 icec=mix(vec3(.018,.075,.12),vec3(.10,.24,.33),smoothstep(.3,.75,i1.r))+vec3(.02,.04,.05)*i2.g;icec=mix(icec,vec3(.004,.05,.10),cr*.85);icec+=vec3(.10,.17,.2)*cr2*.6;icec+=vec3(0.,.10,.16)*cr*(.6+.4*sin(t+i1.g*9.));
vec3 c=mix(lava,icec,ice);
float rim=exp(-abs(edge)*1.6);c+=vec3(1.1,.42,.12)*rim*(1.-ice)*.7+vec3(.35,.55,.62)*rim*ice*.35;
float dist=length(p);c*=mix(.35,1.,smoothstep(2.,7.,dist));
vec3 fog=mix(vec3(.36,.09,.02),vec3(.045,.13,.19),smoothstep(-20.,20.,p.y));c=mix(c,fog,smoothstep(16.,72.,dist));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));sea.position.y=-6;scene.add(sea);

  /* ---------- Schwebender Fels, Rahmen, Felder ---------- */
  {const g=new THREE.CylinderGeometry(4.7,.5,4.4,26,7).toNonIndexed(),p=g.attributes.position,col=[];
    const h=(x,y,z)=>Math.sin(x*2.3+y*1.7)*Math.cos(z*2.1-y*2.6)+.5*Math.sin(x*5.1-z*4.3+y*3.);
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=y>2.1?1:1+.13*h(x,y,z);p.setXYZ(i,x*k,y+(y>2.1?0:.25*h(z,x,y)),z*k);}
    for(let i=0;i<p.count;i+=3){const z=p.getZ(i),f=smooth(-1.2,1.2,z+Math.sin(p.getX(i)*3)*.5),c=new THREE.Color(0x1d1310).lerp(new THREE.Color(0x1f2f3b),f).multiplyScalar(.75+.5*Math.abs(Math.sin(i*1.7)));for(let j=0;j<3;j++)col.push(c.r,c.g,c.b);}
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}));m.position.y=-2.95;m.receiveShadow=true;scene.add(m);}
  function smooth(a,b,x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);}
  const frame=new THREE.Mesh(new RoundedBoxGeometry(6.9,.55,6.9,3,.09),new THREE.MeshStandardMaterial({color:0x2b2a2d,roughness:.38,metalness:.75}));
  frame.position.y=-.395;frame.receiveShadow=true;scene.add(frame);
  const uPulse={value:0};
  const seam=new THREE.Mesh(new THREE.PlaneGeometry(6.9,6.9).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uPulse},
    vertexShader:'varying vec2 vU;void main(){vU=(uv-.5)*6.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime,uPulse;varying vec2 vU;void main(){vec2 q=abs(vU);float d=max(q.x,q.y);float l=exp(-pow((d-3.2)*28.,2.));float ice=smoothstep(.25,-.25,vU.y);
float an=atan(vU.y,vU.x);float run=.6+.4*sin(an*3.-uTime*1.6);vec3 c=mix(vec3(2.4,.55,.05),vec3(.2,.9,1.9),ice);gl_FragColor=vec4(c*l*run*(1.+uPulse*2.),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));seam.position.y=-.116;scene.add(seam);
  for(const s of[1,-1]){const m=new THREE.Mesh(new RoundedBoxGeometry(6.2,.22,.62,3,.07),frame.material);m.position.set(0,-.52,s*3.92);m.receiveShadow=true;scene.add(m);}
  const tileM=new THREE.MeshStandardMaterial({roughness:.5,metalness:.1,envMapIntensity:.9});
  tileM.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(instanceMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec2 vQ;').replace('#include <color_fragment>','#include <color_fragment>\nvec4 tn=texture2D(uNoise,vQ*.21);float ve=smoothstep(.7,.98,tn.b);diffuseColor.rgb*=.72+.5*tn.r;diffuseColor.rgb*=1.-ve*.35;')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(tn.g-.5)*.7,.12,1.);');};
  const tiles=new THREE.InstancedMesh(new RoundedBoxGeometry(.975,.2,.975,2,.035),tileM,N*N);tiles.receiveShadow=true;tiles.castShadow=false;scene.add(tiles);
  const cL=new THREE.Color(0xa9a39b),cD=new THREE.Color(0x3d3a3e);
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)tiles.setColorAt(r*N+c,(r+c)%2?cD:cL);
  const ripples=[];const mat4=new THREE.Matrix4();
  function tileY(x,z){let y=0;for(const q of ripples){const d=Math.hypot(x-q.x,z-q.z),k=d-q.t*7;y+=q.a*Math.exp(-k*k*2.2)*Math.exp(-q.t*2.4);}return y;}
  let tilesDirty=true;
  function layTiles(){for(let r=0;r<N;r++)for(let c=0;c<N;c++){mat4.makeTranslation(X(c),-.1+tileY(X(c),Z(r)),Z(r));tiles.setMatrixAt(r*N+c,mat4);}tiles.instanceMatrix.needsUpdate=true;}
  const ripple=(x,z,a)=>{if(!calm)ripples.push({x,z,a,t:0});};

  /* ---------- Schnee und Glut in der Luft ---------- */
  {const n=300,p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*20;p[i*3+1]=Math.random()*11;p[i*3+2]=(Math.random()-.5)*20;s[i]=Math.random();}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('sd',new THREE.BufferAttribute(s,1));
    var air=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uPx:{value:600}},
      vertexShader:`attribute float sd;uniform float uTime,uPx;varying vec3 vC;void main(){vec3 p=position;float hot=step(p.z+(sd-.5)*3.,0.);float v=mix(-.35-sd*.4,.5+sd*.9,hot);p.y=mod(p.y+uTime*v,11.)-5.;p.x+=sin(uTime*.6+sd*40.)*.5;p.z+=cos(uTime*.5+sd*70.)*.4;
vC=mix(vec3(.45,.65,.8)*.55,vec3(2.2,.6,.08)*(.6+.4*sin(uTime*5.+sd*90.)),hot)*smoothstep(-5.,-3.5,p.y)*(1.-smoothstep(4.,6.,p.y));vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.035+sd*.05)*uPx/-m.z;}`,
      fragmentShader:'varying vec3 vC;void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vC*a*a*1.4,1.);\n#include <colorspace_fragment>\n}'}));air.frustumCulled=false;scene.add(air);}

  /* ---------- Figuren ---------- */
  const geo={},base={ice:makeMaterial(true,noise,uTime),fire:makeMaterial(false,noise,uTime)};
  const G=(t,ice)=>geo[t+ice]||(geo[t+ice]=buildGeometry(t,ice));
  let pieces=[],trophies=[];
  function makePiece(ch){
    const ice=isW(ch),type=ch.toUpperCase(),m=new THREE.Mesh(G(type,ice),makeMaterial(ice,noise,uTime));
    m.castShadow=m.receiveShadow=true;m.rotation.y=type==='N'?(ice?Math.PI*.5+1.08:-Math.PI*.5+1.08):0;
    scene.add(m);return{m,ch,ice,type,u:m.material.userData.u,x:0,y:0,z:0,s:1,r:0,c:0,float:0};
  }
  const kill=p=>{scene.remove(p.m);p.m.material.dispose();};
  const at=(r,c)=>pieces.find(p=>p.r===r&&p.c===c);
  function put(p,r,c){p.r=r;p.c=c;p.x=X(c);p.z=Z(r);p.y=0;}
  const TR_S=.4;
  function trophySpot(ice,i){return{x:-2.8+i*.56,z:ice?-3.92:3.92};} // geschlagene Figuren liegen vor dem Sieger
  function addTrophy(ch,anim){const ice=isW(ch),i=trophies.filter(t=>t.ice===ice).length,p=makePiece(ch),q=trophySpot(ice,i);p.x=q.x;p.z=q.z;p.y=-.41;p.s=anim?.001:TR_S;p.trophy=true;p.m.castShadow=false;trophies.push(p);
    if(anim)tween(.5,t=>{p.s=TR_S*E.back(t);p.u.uBurn.value=(1-t)*1.2;});}
  function setBoard(S,intro){
    tweens.length=0;scale=1;cine=null;pieces.forEach(kill);trophies.forEach(kill);pieces=[];trophies=[];mark(null);
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(S.b[r][c]){const p=makePiece(S.b[r][c]);put(p,r,c);pieces.push(p);
      if(intro&&!calm){p.y=7;p.s=.001;const d=(c+Math.abs(r-2.5)*1.2)*.075;wait(d).then(()=>{p.s=1;tween(.42,t=>{p.y=7*(1-E.in(t));}).then(()=>{fx.dust(p.x,p.z,p.ice,8,1.5);ripple(p.x,p.z,.05);if(c%2===0)sfx('land',{v:.35,x:p.x});});});}}
    for(const ch of[...S.capW,...S.capB])addTrophy(ch,false);
    tilesDirty=true;
  }

  /* ---------- Markierungen ---------- */
  const markMat=(col,kind)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uC:{value:new THREE.Color(...col)}},
    vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),q=max(abs(vU.x),abs(vU.y)),a=0.;
${kind==='move'?'a=smoothstep(.36,.30,d)*.5+exp(-pow((d-.34)*16.,2.))*(1.1+.5*sin(uTime*4.));':kind==='hit'?'float r=.80+.05*sin(uTime*6.);a=exp(-pow((d-r)*13.,2.))*1.7+smoothstep(1.,.2,d)*.28;':kind==='sel'?'a=smoothstep(.55,.95,q)*(.75+.25*sin(uTime*4.))+.10;':'a=smoothstep(.4,.97,q)*.55+.08;'}
a*=smoothstep(1.,.96,q);gl_FragColor=vec4(uC*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const MM={move:markMat([.35,1.5,.75],'move'),hit:markMat([3,.12,.10],'hit'),sel:markMat([1.6,1.35,.5],'sel'),last:markMat([.75,.62,.28],'last')};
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
    const slide=(t,k=1)=>{p.x=lerp(x0,x1,t);p.z=lerp(z0,z1,t);if(k&&Math.random()<.8)fx.trail(p.x,p.y+.1,p.z,ice);};
    const lean=a=>{p.m.rotation.z=-dir.x*a;p.m.rotation.x=dir.z*a;};
    if(big)await kingFocus(v,ice);
    if(p.type==='N'){
      sfx('whoosh',{x:x0});const h=v?1.9:1.35;
      await tween(v?.5:.46,t=>{const e=t<.5?E.out(t*2)/2:.5+E.in(t*2-1)/2;p.x=lerp(x0,x1,E.io(t));p.z=lerp(z0,z1,E.io(t));p.y=Math.sin(e*Math.PI)*h;lean(Math.sin(t*Math.PI*2)*.3);if(Math.random()<.8)fx.trail(p.x,p.y,p.z,ice);});
      lean(0);if(v)smash(v,dir,p,big);land(p,x1,z1,v?.24:.11,v?1:.7);
    }else if(v&&p.type==='Q'){
      sfx('charge',{x:x0});
      await tween(.42,t=>{p.y=E.out(t)*.7;p.u.uBurn.value=t*.55;if(Math.random()<.7){const a=Math.random()*6.28;fx.part(p.x+Math.cos(a)*.7,p.y+1.5,p.z+Math.sin(a)*.7,-Math.cos(a)*1.6,.1,-Math.sin(a)*1.6,ice?FXC.i:FXC.f,.1,.4,0,1);}});
      fx.bolt(new THREE.Vector3(p.x,p.y+1.6,p.z),new THREE.Vector3(x1,.6,z1),ice);sfx('bolt',{x:x1});fx.flash(x1,1.2,z1,ice,60,.35);
      await wait(.09);smash(v,dir,p,big);
      await tween(.32+.05*d,t=>{slide(E.io(t));p.y=.7*(1-E.in(t));p.u.uBurn.value=.55*(1-t);});land(p,x1,z1,.08,.6);
    }else if(v&&p.type==='K'){
      sfx('whoosh',{x:x0,r:.75});
      await tween(.48,t=>{p.x=lerp(x0,x1,E.io(t));p.z=lerp(z0,z1,E.io(t));p.y=t<.6?E.out(t/.6)*1.3:1.3*(1-E.in((t-.6)/.4));});
      smash(v,dir,p,big);land(p,x1,z1,.26,1.1);
    }else if(v){ // Bauer und Turm: Anlauf, Rammstoß
      const rook=p.type==='R',hit=1-.55/d;
      await tween(.16,t=>{p.x=x0-dir.x*.18*E.out(t);p.z=z0-dir.z*.18*E.out(t);p.y=.12*t;lean(-.22*t);});
      sfx('whoosh',{x:x0,r:rook?.7:1.1});
      await tween(.12+.035*d,t=>{const q=E.in(t);p.x=lerp(x0-dir.x*.18,lerp(x0,x1,hit),q);p.z=lerp(z0-dir.z*.18,lerp(z0,z1,hit),q);lean(lerp(-.22,.32,t));fx.trail(p.x,.1,p.z,ice);fx.trail(p.x,.3,p.z,ice);});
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
    if(big)await collapse(!ice);
    else if(v)await wait(.12);
  }
  const FXC={i:new THREE.Color(.45,1.1,2),f:new THREE.Color(2.6,.75,.1)};
  function land(p,x,z,a,vol){p.x=x;p.z=z;p.y=0;sfx(a>.2?'slam':'land',{v:vol,x,r:p.ice?1.08:.94});ripple(x,z,a);fx.dust(x,z,p.ice,a>.2?26:10,a>.2?4:1.8);if(a>.1)shake(a*.5);if(a>.2)fx.ring(x,z,p.ice,2.6,.6);}
  function smash(v,dir,by,big,k=1){
    pieces=pieces.filter(q=>q!==v);
    fx.shatter(v.m,v.ice,big?150:v.type==='P'?50:78,(big?4.2:2.9)*k,dir);
    fx.burst(v.x,.6,v.z,v.ice,big?320:100,big?8:4.6,1.1);fx.burst(v.x,.4,v.z,by.ice,big?120:28,3.4);
    fx.ring(v.x,v.z,v.ice,big?7:2.3,big?1.2:.55);if(big)fx.ring(v.x,v.z,by.ice,4,.9,.09);
    fx.flash(v.x,1,v.z,v.ice,big?190:75,big?1.1:.5);ripple(v.x,v.z,big?.55:.2*k);shake(big?.6:.17*k);uPulse.value=big?2.5:1;
    sfx(big?'king':v.ice?'ice':'fire',{x:v.x});if(opt.buzz)opt.buzz(big?[60,40,180]:35);
    if(!calm&&!big){scale=.25;setTimeout(()=>{if(scale===.25)scale=1;},90);}
    kill(v);
  }
  async function kingFocus(v,ice){ // Zeitlupe: der König glüht auf, die Kamera fährt heran
    cine={x:v.x,z:v.z,k:.62};sfx('doom');if(calm){await wait(.3);return;}
    await tween(1.25,t=>{v.u.uBurn.value=t*t*1.1;v.x=X(v.c)+(Math.random()-.5)*.05*t;v.z=Z(v.r)+(Math.random()-.5)*.05*t;v.y=t*.22;
      if(Math.random()<.6){const a=Math.random()*6.28,r=1.2;fx.part(v.x+Math.cos(a)*r,.1+Math.random(),v.z+Math.sin(a)*r,-Math.cos(a)*2,.5,-Math.sin(a)*2,v.ice?FXC.i:FXC.f,.12,.55,0,1.2);}});
    scale=.55;setTimeout(()=>{scale=1;},900);
  }
  async function collapse(loserIce){
    await wait(.7);cine={x:0,z:0,k:.92,spin:1};
    const L=pieces.filter(p=>p.ice===loserIce);
    for(const v of L){await wait(.13);pieces=pieces.filter(q=>q!==v);fx.shatter(v.m,v.ice,32,1.7,{x:0,z:0});fx.burst(v.x,.5,v.z,v.ice,34,2.6);ripple(v.x,v.z,.07);sfx(v.ice?'ice':'fire',{x:v.x,v:.4,r:.85+Math.random()*.4});kill(v);}
    await wait(.25);
    pieces.forEach((p,i)=>wait(i*.06).then(()=>tween(.6,t=>{p.y=Math.sin(t*Math.PI)*.6;p.u.uBurn.value=Math.sin(t*Math.PI)*.25;})));
  }
  async function promote(p,ch){
    sfx('promote',{x:p.x});fx.pillar(p.x,p.z,p.ice);fx.flash(p.x,1.4,p.z,p.ice,70,1);fx.ring(p.x,p.z,p.ice,2.6,.9);
    await tween(.45,t=>{p.y=t*.9;p.m.rotation.y=t*6;p.u.uBurn.value=t*1.6;p.s=1-t*.4;});
    const q=makePiece(ch);put(q,p.r,p.c);pieces=pieces.filter(a=>a!==p);kill(p);pieces.push(q);q.y=.9;fx.pillar(q.x,q.z,q.ice,60);
    await tween(.45,t=>{q.y=.9*(1-E.in(t));q.m.rotation.y=(1-t)*-5;q.u.uBurn.value=1.6*(1-t);q.s=.6+.4*E.out(t);});land(q,q.x,q.z,.2,.9);
  }

  /* ---------- Kamera ---------- */
  const cam={az:0,azT:0,el:.96,elT:.96,zoom:1,zoomT:1,fit:14,home:.96,sh:0,tx:0,tz:0,k:1};
  let cine=null,W=1,H=1,menu=true,pads={t:90,b:90},level=0;
  const v3=new THREE.Vector3();
  function place(az,el,dist,tx=0,tz=0,ty=0){camera.position.set(tx+Math.sin(az)*Math.cos(el)*dist,ty+Math.sin(el)*dist,tz+Math.cos(az)*Math.cos(el)*dist);camera.lookAt(tx,ty,tz);}
  function fitCam(){
    const port=H>W;cam.home=port?1.1:.92;camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    const T=menu?(W<760?H*.02:H*.13):pads.t,B=menu?(W<760?Math.min(H*.6,pads.m||H*.55):H*.13):pads.b,av=Math.max(.3,1-(T+B)/H);
    let lo=7,hi=46,y0,y1;
    for(let i=0;i<22;i++){const d=(lo+hi)/2;place(0,cam.home,d);camera.updateMatrixWorld();let mx=0;y0=9;y1=-9;
      for(const x of[-3.45,3.45])for(const[y,z]of[[0,3.45],[0,-3.45],[1.95,-2.5],[-.5,4.2],[0,-4.2]]){v3.set(x,y,z).project(camera);mx=Math.max(mx,Math.abs(v3.x));y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y);}
      if(mx>.985||(y1-y0)/2>av)lo=d;else hi=d;}
    cam.fit=hi;const cy=(y0+y1)/2,want=(B-T)/H;camera.setViewOffset(W,H,menu&&W>=760?-Math.min(W*.2,300):0,(want-cy)*H/2,W,H);camera.updateProjectionMatrix();
  }
  const shake=a=>{if(!calm)cam.sh=Math.min(.7,cam.sh+a);};
  function updateCam(dt){
    if(menu&&!calm)cam.azT+=dt*.11;else if(cine&&cine.spin&&!calm)cam.azT+=dt*.22;
    const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);
    cam.az+=(cam.azT-cam.az)*(menu?1:g);cam.el+=(cam.elT-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;
    const c=cine||{x:0,z:0,k:1};cam.tx+=(c.x*.8-cam.tx)*g;cam.tz+=(c.z*.8-cam.tz)*g;cam.k+=(c.k-cam.k)*g;
    cam.sh*=Math.exp(-dt*5.5);const s=cam.sh*.45,t=uTime.value*42;
    place(cam.az,cam.el-(menu?.28:0),cam.fit*cam.zoom*cam.k*(menu?1.08:1),cam.tx,cam.tz);
    if(s>.001){camera.position.x+=Math.sin(t*1.1)*s;camera.position.y+=Math.sin(t*1.37+1)*s;camera.rotation.z+=Math.sin(t*.9+2)*s*.05;}
  }
  function setSide(b,snap){const base=b?Math.PI:0,two=Math.PI*2;cam.azT=base+Math.round((cam.az-base)/two)*two;cam.side=base;if(snap)cam.az=cam.azT;}
  function resetView(){cine=null;setSide(cam.side>1);cam.elT=cam.home;cam.zoomT=1;}

  /* ---------- Bedienung: Tippen, Drehen, Zoomen ---------- */
  const ptr=new Map();let moved=0,pinch=0,multi=false;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  function pick(px,py){
    camera.updateMatrixWorld();ray.setFromCamera(new THREE.Vector2(px/W*2-1,1-py/H*2),camera);
    let sq=null,pc=null;if(ray.ray.intersectPlane(plane,v3)){const c=Math.floor(v3.x+N/2),r=Math.floor(v3.z+N/2);if(r>=0&&r<N&&c>=0&&c<N)sq=[r,c];}
    let best=1e9;const bx=new THREE.Box3(),hp=new THREE.Vector3();
    for(const p of pieces){const w=.29;bx.min.set(p.x-w,0,p.z-w);bx.max.set(p.x+w,Math.min(1.12,HEIGHT[p.type]*.93),p.z+w);if(ray.ray.intersectBox(bx,hp)){const d=hp.distanceTo(camera.position);if(d<best){best=d;pc=[p.r,p.c];}}}
    return{sq,pc};
  }
  canvas.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch(_){}if(ptr.size===1){moved=0;multi=false;}else{multi=true;pinch=0;}});
  canvas.addEventListener('pointermove',e=>{const q=ptr.get(e.pointerId);if(!q)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;if(menu)return;
    if(ptr.size===1&&!multi){moved+=Math.hypot(dx,dy);if(moved>9){cam.azT-=dx/W*3.2*(W>H?1.4:1);cam.elT=clamp(cam.elT+dy/H*2.6,.32,1.45);if(cine)cine=cine.spin?{x:0,z:0,k:cine.k}:cine;}}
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
      composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new THREE.Vector2(W*dpr/2,H*dpr/2),.38,.45,1.0);composer.addPass(bloom);composer.addPass(new OutputPass());
    }
  }
  function resize(){const b=canvas.parentElement.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);fitCam();build();}
  function step(dt){
    dt=Math.min(dt,.05);const g=dt*scale;uTime.value+=g;uPulse.value*=Math.exp(-dt*2.5);
    for(const t of tweens.slice()){if(!tweens.includes(t))continue;t.t+=g;const q=Math.min(1,t.t/t.d);t.f(q);if(q>=1){tweens.splice(tweens.indexOf(t),1);t.res();}}
    for(let i=ripples.length-1;i>=0;i--){ripples[i].t+=g;if(ripples[i].t>2){ripples.splice(i,1);tilesDirty=true;}}
    if(ripples.length||tilesDirty){layTiles();tilesDirty=false;for(let i=0;i<marks.length;i++)marks[i].position.y=.02+tileY(marks[i].position.x,marks[i].position.z);}
    for(const p of pieces){p.lift=(p.lift||0)+(p.float-(p.lift||0))*(1-Math.exp(-dt*10));const f=p.lift*(.2+.05*Math.sin(uTime.value*3.5));p.u.uSel.value=p.lift;p.m.position.set(p.x,p.y+f+(p.r>=0?tileY(p.x,p.z):0),p.z);p.m.scale.setScalar(p.s);}
    for(const p of trophies){p.m.position.set(p.x,p.y,p.z);p.m.scale.setScalar(p.s);}
    hotL.intensity=34*(.85+.15*Math.sin(uTime.value*7)*Math.sin(uTime.value*3.1));
    fx.update(g,camera);updateCam(dt);
  }
  const render=()=>composer?composer.render():renderer.render(scene,camera);
  let lastT=0,acc=0,cnt=0,run=true;
  function loop(now){
    if(!run)return;requestAnimationFrame(loop);const raw=(now-lastT)/1000;lastT=now;if(raw<=0)return;step(raw>.25?.016:raw);render();
    if(raw<.25){acc+=raw;if(++cnt>=50){const ms=acc/cnt*1000;acc=cnt=0;if(ms>25&&level<QUAL.length-1){level++;try{localStorage.setItem('ms3d-q',level);}catch(e){}build();}}}
  }
  try{const q=+localStorage.getItem('ms3d-q');if(q>0&&q<QUAL.length)level=Math.max(0,q-1);}catch(e){}
  if(opt.level!==undefined)level=opt.level;
  addEventListener('resize',resize);resize();cam.el=cam.elT=cam.home;layTiles();
  if(!opt.manual)requestAnimationFrame(t=>{lastT=t;loop(t);});else run=false;

  return{setBoard,animateMove,mark,setSide,resetView,step,render,resize,cam,busy:()=>tweens.length>0,
    setPads(p){pads=p;fitCam();},setMenu(on){menu=on;cine=null;if(on)cam.elT=cam.home;else{resetView();}fitCam();},
    screen(r,c){camera.updateMatrixWorld();v3.set(X(c),0,Z(r)).project(camera);return[(v3.x+1)/2*W,(1-v3.y)/2*H];},info:()=>({level,calls:renderer.info.render.calls,tris:renderer.info.render.triangles})};
}
