// Figuren: Geometrie und Materialien (Eis = Weiß, Feuer = Schwarz)
import * as THREE from 'three';
import {mergeGeometries} from './lib/addons/utils/BufferGeometryUtils.js';

/* ---------- kachelbare Rausch-Textur, wird überall benutzt ---------- */
export function makeNoise(size=256){
  const data=new Uint8Array(size*size*4);
  const layer=(per,seed)=>{
    const g=new Float32Array(per*per); let s=seed;
    for(let i=0;i<g.length;i++){s=(s*16807)%2147483647;g[i]=s/2147483647;}
    return(x,y)=>{
      const X=x*per,Y=y*per,x0=Math.floor(X),y0=Math.floor(Y);let fx=X-x0,fy=Y-y0;
      fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
      const a=g[(y0%per)*per+x0%per],b=g[(y0%per)*per+(x0+1)%per],c=g[((y0+1)%per)*per+x0%per],d=g[((y0+1)%per)*per+(x0+1)%per];
      return(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
    };
  };
  const A=[4,8,16,32,64].map((p,i)=>layer(p,101+i*77)),B=[6,12,24,48].map((p,i)=>layer(p,907+i*53));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;let a=0,b=0,w=.5;
    for(const f of A){a+=f(u,v)*w;w*=.5;} w=.5;
    for(const f of B){b+=f(u,v)*w;w*=.5;}
    a=a/.97;b=b/.94;
    const ridge=1-Math.abs(2*a-1);
    const i=(y*size+x)*4;data[i]=a*255;data[i+1]=b*255;data[i+2]=Math.pow(ridge,6)*255;data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

/* ---------- Geometrie ---------- */
const v2=a=>a.map(([x,y])=>new THREE.Vector2(x,y));
function ball(cy,r,from=-.8,steps=7){const o=[];for(let i=0;i<=steps;i++){const a=from*Math.PI/2+(1-from)*Math.PI/2*i/steps;o.push([Math.max(0,Math.cos(a)*r),cy+Math.sin(a)*r]);}return o;}
const BASE=[[0,0],[.37,0],[.385,.05],[.36,.11],[.3,.14],[.31,.19],[.27,.24]];
const PROFILE={
  P:[...BASE,[.17,.34],[.125,.52],[.12,.6],[.22,.64],[.22,.68],[.12,.71],...ball(.87,.195)],
  R:[...BASE,[.22,.34],[.19,.6],[.2,.76],[.3,.82],[.3,1.0],[.2,1.0],[.19,.93],[0,.93]],
  N:[...BASE,[.26,.3],[.0,.32]],
  Q:[...BASE,[.2,.36],[.145,.7],[.14,1.0],[.25,1.05],[.25,1.09],[.15,1.13],[.17,1.22],[.27,1.42],[.2,1.42],[.14,1.38],...ball(1.44,.12,-.3,5)],
  K:[...BASE,[.21,.36],[.16,.7],[.155,1.05],[.28,1.1],[.28,1.15],[.16,1.19],[.18,1.27],[.255,1.45],[.23,1.5],[.09,1.58],[0,1.6]]
};
const HORSE=[[-.2,.24],[-.25,.45],[-.25,.68],[-.19,.9],[-.09,1.06],[-.05,1.22],[.03,1.1],[.12,1.03],[.24,.88],[.37,.72],[.4,.62],[.35,.54],[.26,.55],[.17,.62],[.08,.62],[.05,.55],[.1,.44],[.19,.36],[.21,.24]];
export const HEIGHT={P:1.07,R:1.05,N:1.24,Q:1.56,K:1.9};

function tag(g,glow=0){
  if(g.index)g=g.toNonIndexed();
  for(const k of Object.keys(g.attributes))if(!['position','normal'].includes(k))g.deleteAttribute(k);
  g.setAttribute('aGlow',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(glow),1));
  return g;
}
const at=(g,x,y,z,ry=0,rx=0,rz=0)=>{g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);return g;};

export function buildGeometry(type,ice){
  const seg=ice?8:26, parts=[tag(new THREE.LatheGeometry(v2(PROFILE[type]),seg))];
  if(type==='R'){
    const n=ice?4:6;
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2+(ice?Math.PI/4:0);parts.push(tag(at(new THREE.BoxGeometry(ice?.2:.15,.15,.11),Math.sin(a)*.245,1.07,Math.cos(a)*.245,a)));}
    parts.push(tag(at(new THREE.OctahedronGeometry(.09,0),0,1.0,0),1));
  }
  if(type==='Q'){
    const n=8;
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2;
      parts.push(tag(at(new THREE.ConeGeometry(.05,.17,ice?4:8),Math.sin(a)*.25,1.47,Math.cos(a)*.25,a,.25)));}
    parts.push(tag(at(ice?new THREE.OctahedronGeometry(.1,0):new THREE.SphereGeometry(.085,14,10),0,1.62,0),1));
  }
  if(type==='K'){
    parts.push(tag(at(new THREE.BoxGeometry(.09,.36,.08),0,1.74,0),.9));
    parts.push(tag(at(new THREE.BoxGeometry(.27,.09,.08),0,1.77,0),.9));
  }
  if(type==='N'){
    const s=new THREE.Shape(v2(HORSE));
    const g=new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelThickness:.065,bevelSize:.035,bevelSegments:ice?1:3,steps:1});
    g.translate(0,0,-.08);parts.push(tag(g));
    for(let i=0;i<5;i++){const t=i/4;parts.push(tag(at(new THREE.ConeGeometry(.065,.2,ice?4:7),-.13-.15*Math.sin(t*2.4),1.1-t*.62,0,0,0,1.0+t*.45)));} // Mähne
    for(const z of[-.15,.15])parts.push(tag(at(ice?new THREE.OctahedronGeometry(.036,0):new THREE.SphereGeometry(.034,8,6),.09,.92,z),1));
  }
  let g=mergeGeometries(parts);
  if(!ice){ // Vulkangestein leicht unregelmäßig
    const p=g.attributes.position,q=g.attributes.aGlow;
    for(let i=0;i<p.count;i++){if(q.getX(i)>0)continue;const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=1+.035*Math.sin(x*17+y*11)*Math.cos(z*19-y*7);p.setX(i,x*k);p.setZ(i,z*k);}
  }
  if(ice||type==='N')g.computeVertexNormals();
  g.scale(.93,1,.93);g.computeBoundingBox();
  return g;
}

/* ---------- Material ---------- */
export function makeMaterial(ice,noise,uTime){
  const m=new THREE.MeshStandardMaterial(ice
    ?{color:0x7db0cf,roughness:.16,metalness:.08,envMapIntensity:1.05}
    :{color:0x1b1412,roughness:.42,metalness:.25,envMapIntensity:1.1});
  const u={uTime,uNoise:{value:noise},uSeed:{value:Math.random()},uSel:{value:0},uBurn:{value:0}};
  m.userData.u=u;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aGlow;varying float vG;varying vec3 vP;varying vec3 vON;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aGlow;vP=position;vON=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uTime,uSeed,uSel,uBurn;uniform sampler2D uNoise;varying float vG;varying vec3 vP;varying vec3 vON;
vec4 tri(float s){vec3 w=abs(vON);w/=(w.x+w.y+w.z+.001);return texture2D(uNoise,vP.zy*s+uSeed)*w.x+texture2D(uNoise,vP.xz*s+uSeed)*w.y+texture2D(uNoise,vP.xy*s+uSeed)*w.z;}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
vec4 nz=tri(${ice?'.55':'.5'});
float fr=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),${ice?'2.2':'2.6'});
${ice?`
float vein=smoothstep(.62,.95,nz.b);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.13,.27),(1.-smoothstep(.05,1.15,vP.y))*.9);
diffuseColor.rgb+=vein*.16;
vec3 em=vec3(.14,.5,.9)*fr*.75+vec3(.3,.65,.9)*vein*.16;
em+=vec3(.0,.02,.045);
em+=vG*vec3(.2,1.0,1.9)*(.8+.2*sin(uTime*2.+uSeed*9.));
em+=uSel*(vec3(.1,.45,.8)*(.35+fr*1.6)+vein*vec3(.4,.9,1.2));
em+=uBurn*vec3(.7,1.6,2.4);
`:`
float crack=smoothstep(.55,.95,nz.b);
float flow=.55+.45*sin(uTime*1.7+nz.g*14.+vP.y*5.);
float low=1.-smoothstep(0.,1.1,vP.y);
vec3 em=vec3(2.6,.55,.06)*crack*(.35+flow*.75)*(.65+low*.9);
em+=vec3(.95,.2,.04)*fr*.62;
em+=vG*vec3(3.6,1.1,.16)*(.75+.25*sin(uTime*3.+uSeed*9.));
em+=uSel*(vec3(1.,.28,.05)*(.25+fr*1.4)+crack*vec3(1.6,.6,.1));
em+=uBurn*vec3(3.,1.,.2);
`}
totalEmissiveRadiance+=em;`);
  };
  m.customProgramCacheKey=()=>ice?'ice':'fire';
  return m;
}
