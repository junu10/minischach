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

  /* ---------- Licht: helles Studio, großes weiches Fenster links ---------- */
  {const s=new THREE.Scene(),pan=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
    s.background=new THREE.Color(.10,.10,.10);
    pan(0xfff8f0,11,-10,7,1,8,8);pan(0xf0f6ff,4,10,5,4,5,6);pan(0xffffff,4,0,13,0,8,6);pan(0xfff4e8,3,1,3,13,11,3);pan(0x6a5a48,1,0,-9,0,30,30);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.03).texture;pm.dispose();}
  scene.environmentIntensity=.44;
  const sun=new THREE.DirectionalLight(0xfff0de,2.75);sun.position.set(-4.4,10,3);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:2,far:22});sun.shadow.bias=-.0005;sun.shadow.normalBias=.02;scene.add(sun);

  /* ---------- Hohlkehle: Tisch und Hintergrund gehen nahtlos ineinander über ---------- */
  const SKY='vec3(.42,.405,.365)';
  const sky=new THREE.Mesh(new THREE.SphereGeometry(130,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=mix(${SKY},vec3(.60,.59,.555),smoothstep(0.,.45,d.y));c*=1.+.16*d.x*-1.;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));sky.renderOrder=-2;scene.add(sky);
  const deskM=new THREE.MeshStandardMaterial({color:new THREE.Color(.30,.292,.265),roughness:.92,metalness:0,envMapIntensity:.8});
  deskM.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec2 vQ;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.965+.07*texture2D(uNoise,vQ*.9).g;')
      .replace('#include <opaque_fragment>',`outgoingLight=mix(outgoingLight,${SKY}*(1.+.16*-normalize(vQ+.001).x),smoothstep(7.,19.,length(vQ)));\n#include <opaque_fragment>`);};
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-Math.PI/2),deskM);desk.position.y=TABLE;desk.receiveShadow=true;scene.add(desk);

  /* ---------- Brett: massive Eiche, Felder aus Eiche und Nussbaum ---------- */
  const WOOD=`vec2 eiche(sampler2D t,vec2 q){float w=texture2D(t,q*vec2(.13,.03)).r,f=texture2D(t,vec2(q.x*2.3+w*.9,q.y*.075)).g*.6+texture2D(t,vec2(q.x*5.1,q.y*.13)+.3).r*.4,r=sin((q.x*3.1+w*6.)*6.2832)*.5+.5;
float p=smoothstep(.57,.72,texture2D(t,vec2(q.x*7.3,q.y*.42)+.6).r);return vec2(f*.8+r*.2,p);}`;
  const oak=(col,o={})=>{const m=new THREE.MeshStandardMaterial({color:col,roughness:.55,metalness:0,envMapIntensity:.8,...o});m.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;varying vec3 vQN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;vQN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec3 vQ;varying vec3 vQN;\n'+WOOD).replace('#include <color_fragment>',`#include <color_fragment>
vec2 wq=abs(vQN.y)>.5?vQ.zx:vec2(vQ.y,vQ.x+vQ.z);vec2 wo=eiche(uNoise,wq);diffuseColor.rgb*=(.74+.52*wo.x)*(1.-.16*wo.y);`);};return m;};
  const oakL=oak(new THREE.Color(.30,.186,.094)),dark=new THREE.MeshStandardMaterial({color:0x2b221c,roughness:.5,envMapIntensity:.9});
  const bs=(w,h,d,r,mat,x,y,z,sh=true)=>{const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,5,r),mat);m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=sh;scene.add(m);return m;};
  bs(6.72,.43,6.72,.07,oakL,0,-.265,0);bs(6.2,.16,6.2,.02,dark,0,-.55,0);
  const tileM=new THREE.MeshStandardMaterial({roughness:.52,metalness:0,envMapIntensity:.8});
  tileM.onBeforeCompile=sh=>{sh.uniforms.uNoise=uNoise;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec2 vI;').replace('#include <begin_vertex>','#include <begin_vertex>\nvI=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);vQ=position.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uNoise;varying vec2 vQ;varying vec2 vI;\n'+WOOD).replace('#include <color_fragment>',`#include <color_fragment>
float hs=fract(sin(dot(floor(vI+20.),vec2(12.99,78.23)))*4375.85);vec2 wo=eiche(uNoise,vQ+vec2(hs*9.,hs*31.));diffuseColor.rgb*=(.78+.44*wo.x)*(1.-.14*wo.y)*(.96+.08*hs);`);};
  const tiles=new THREE.InstancedMesh(new RoundedBoxGeometry(.996,.2,.996,2,.010),tileM,N*N);tiles.receiveShadow=true;scene.add(tiles);
  const cL=new THREE.Color(.43,.283,.152),cD=new THREE.Color(.138,.071,.037);
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)tiles.setColorAt(r*N+c,(r+c)%2?cD:cL);
  const ripples=[];const mat4=new THREE.Matrix4();
  function tileY(x,z){let y=0;for(const q of ripples){const d=Math.hypot(x-q.x,z-q.z),k=d-q.t*7;y+=q.a*Math.exp(-k*k*2.2)*Math.exp(-q.t*2.4);}return y;}
  let tilesDirty=true;
  function layTiles(){for(let r=0;r<N;r++)for(let c=0;c<N;c++){mat4.makeTranslation(X(c),-.1+tileY(X(c),Z(r)),Z(r));tiles.setMatrixAt(r*N+c,mat4);}tiles.instanceMatrix.needsUpdate=true;}
  const ripple=(x,z,a)=>{if(!calm)ripples.push({x,z,a,t:0});};

  /* ---------- Schachuhr: zeigt, wer dran ist, und zählt die Bedenkzeit ---------- */
  const clock=(()=>{const g=new THREE.Group();scene.add(g);const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;};
    const face=document.createElement('canvas');face.width=face.height=256;const k=face.getContext('2d');k.fillStyle='#faf7f0';k.fillRect(0,0,256,256);k.translate(128,128);k.fillStyle='#2b221c';for(let i=0;i<12;i++){k.save();k.rotate(i*Math.PI/6);k.fillRect(i%3?-2.5:-4.5,-112,i%3?5:9,i%3?16:26);k.restore();}
    const ft=new THREE.CanvasTexture(face);ft.colorSpace=THREE.SRGBColorSpace;ft.anisotropy=4;const fm=new THREE.MeshStandardMaterial({map:ft,roughness:.5}),red=new THREE.MeshStandardMaterial({color:0xb8482e,roughness:.5});
    // Gehäuse mit schrägen Vorder- und Rückseiten, damit man die Zifferblätter von oben sieht
    const sh=new THREE.Shape([[-.95,0],[.95,0],[.95,.14],[.28,1.12],[-.28,1.12],[-.95,.14]].map(([x,y])=>new THREE.Vector2(x,y)));
    const body=new THREE.ExtrudeGeometry(sh,{depth:3.1,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:5});body.translate(0,0,-1.55);body.rotateY(Math.PI/2);add(body,oakL,0,.06,0);
    const hands={w:[],b:[]},but={},tilt=Math.atan2(.67,.98);
    for(const f of[1,-1])for(const s of[-1,1]){const side=s*f<0?'w':'b',h=new THREE.Group(),o=new THREE.Group();o.rotation.y=f>0?0:Math.PI;g.add(o);h.position.set(s*f*.78,.722,.690);h.rotation.x=-tilt;o.add(h);
      h.add(new THREE.Mesh(new THREE.TorusGeometry(.5,.022,10,48),dark));const d=new THREE.Mesh(new THREE.CircleGeometry(.5,40),fm);d.position.z=.012;h.add(d);
      const mk=(l,w,mat,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,l,.012).translate(0,l*.42,0),mat);q.position.z=z;h.add(q);return q;};hands[side].push([mk(.33,.05,dark,.03),mk(.45,.024,red,.045)]);}
    for(const s of[-1,1]){const side=s<0?'w':'b';but[side]=add(new THREE.CylinderGeometry(.15,.15,.22,28),dark,s*.78,1.25,0);}
    g.position.set(0,TABLE,-5.75);return{g,hands,but,t:{w:0,b:0},on:null};})();

  /* ---------- Figuren ---------- */
  const geo={},base={w:makeMaterial(true,noise,uTime),b:makeMaterial(false,noise,uTime)};
  const G=t=>geo[t]||(geo[t]=buildGeometry(t));
  let pieces=[],trophies=[];
  const blobG=new THREE.PlaneGeometry(1.25,1.25).rotateX(-Math.PI/2),blobM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vU;void main(){float d=length(vU);gl_FragColor=vec4(0.10,.07,.05,.62*pow(max(0.,1.-smoothstep(.38,.95,d)),1.3));}'});
  /* Feine Umrisslinie: dunkel um Weiß, hell um Schwarz – trennt Figuren von Brett und Nachbarn */
  const uW={value:.02},outline=(col,alt)=>{const o=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide,toneMapped:false});o.onBeforeCompile=sh=>{sh.uniforms.uW=uW;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aN;attribute float aAcc;varying float vA;uniform float uW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aAcc;transformed+=aN*uW*(1.-smoothstep(.085,.1,position.y)*(1.-smoothstep(.26,.42,position.y)));').replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=projectionMatrix*vec4(mvPosition.xy,mvPosition.z,1.);{vec4 zb=projectionMatrix*(mvPosition+vec4(0.,0.,-.30*smoothstep(.12,.40,position.y),0.));gl_Position.z=zb.z/zb.w*gl_Position.w;}');sh.uniforms.uAlt={value:new THREE.Color(alt)};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vA;uniform vec3 uAlt;').replace('#include <color_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,uAlt,step(.5,vA));');};return o;},outW=outline(0x3b2a1d,0xd9c6a6),outB=outline(0xcdbb9e,0x3b2a1d);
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
  const markMat=(col,al,kind)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime,uC:{value:new THREE.Color(...col)}},
    vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU),a=1.;
${kind==='move'?'a=smoothstep(.36,.33,d);':kind==='hit'?'a=smoothstep(.97,.94,d)*smoothstep(.76,.79,d)+.20*smoothstep(.76,.72,d);':''}
gl_FragColor=vec4(uC,a*${al});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const MM={move:markMat([.055,.30,.19],'(.82+.10*sin(uTime*3.5))','move'),hit:markMat([.72,.10,.045],'.95','hit'),sel:markMat([.10,.42,.27],'.72','sel'),last:markMat([.33,.44,.16],'.50','last')};
  const mg=new THREE.PlaneGeometry(.996,.996).rotateX(-Math.PI/2),marks=[];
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
      dimT=.20;sfx('charge',{x:x0});const ry=p.ry; // Dame steigt auf, dreht sich, stürzt als Goldschweif herab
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
    dimT=0;dim=big?-.14:-.05;if(!calm)punch=big?.10:.055;if(by.type==='Q')sfx('bolt',{x:v.x,v:.8});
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
    fallAt={x:v.x,z:v.z};cine={x:v.x,z:v.z,k:.62};dimT=.32;sfx('doom');if(calm){await wait(.3);return;}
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
    cam.fit=hi;cam.uw=clamp(.9*2*Math.tan(camera.fov*Math.PI/360)*hi/H,.010,.034);const cy=(y0+y1)/2,want=(B-T)/H-(port?Math.max(0,av-(y1-y0)/2)*.5:0);cam.offY=(want-cy)*H/2;cam.gf=camera.fov;
    v3.set(0,TABLE+1.35,-6.35).project(camera);cam.uhr=!port||(1-v3.y)/2*H-cam.offY>pads.t-2;lens(); // Uhr weglassen, wenn sie unter der Schrift läge
  }
  let mb=1; // 1 = Startbild, 0 = Spielansicht
  const HERO={t:[.10,.80,.55],d:11.6,el:.23,fov:27};
  function lens(){const e=mb*mb*(3-2*mb),wide=W>=760,mt=pads.mt||0,mm=pads.m||H*.45;camera.fov=lerp(cam.gf||30,HERO.fov*(W>H?1:1),e);
    camera.setViewOffset(W,H,wide?-Math.min(W*.25,380)*e:0,lerp(cam.offY||0,wide?H*.03:(mm-mt)/2,e),W,H);camera.updateProjectionMatrix();uW.value=(cam.uw||.02)*(1-e);outW.visible=outB.visible=e<.97;
    const pt=H>W;clock.g.visible=e<.96&&cam.uhr!==false;clock.g.position.set(pt?0:5.75,TABLE,(pt?-5.75:0)-e*24);}
  const shake=a=>{if(!calm)cam.sh=Math.min(.7,cam.sh+a);};
  function updateCam(dt){
    if(cine&&cine.spin&&!calm)cam.azT+=dt*.22;
    const f=1-Math.exp(-dt*5),g=1-Math.exp(-dt*3.2);
    cam.az+=(cam.azT-cam.az)*g;cam.el+=(cam.elT-cam.el)*f;cam.zoom+=(cam.zoomT-cam.zoom)*f;
    const c=cine||{x:0,z:0,k:1};cam.tx+=(c.x*.8-cam.tx)*g;cam.tz+=(c.z*.8-cam.tz)*g;cam.k+=(c.k-cam.k)*g;
    cam.sh*=Math.exp(-dt*5.5);const s=cam.sh*.45,t=uTime.value*42;
    cam.ec+=((cine&&!calm?Math.min(.8,cam.elT)-cam.elT:0)-cam.ec)*g;const m0=mb;mb=clamp(mb+(menu?dt/1.1:-dt/(calm?.01:1.25)),0,1);if(m0!==mb)lens();
    const E1=mb*mb*(3-2*mb),L1=(a,b)=>lerp(a,b,E1),ht=uTime.value,haz=calm?-.12:-.12+Math.sin(ht*.18)*.11;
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
    fx.density=q.dens*(calm?.4:1);fx.uPx.value=H*dpr/(2*Math.tan(camera.fov*Math.PI/360));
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
    dim+=(dimT-dim)*(1-Math.exp(-dt*(dimT>dim?5:3.2)));punch*=Math.exp(-dt*4.5);renderer.toneMappingExposure=.95*(1-dim);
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
