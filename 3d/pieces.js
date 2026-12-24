// Figuren: Geometrie und Materialien (weißer und schwarzer Marmor mit Gold)
import * as THREE from 'three';
import {mergeGeometries,toCreasedNormals} from './lib/addons/utils/BufferGeometryUtils.js';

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

/* ---------- Geometrie: gedrechselte Profile, klare Umrisse ---------- */
function prof(f){const o=[];const P={l:(r,y)=>{o.push([r,y]);return P;},a:(cr,cy,r,a0,a1,n=7)=>{for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;o.push([Math.max(0,cr+Math.cos(a)*r),cy+Math.sin(a)*r]);}return P;},
  c:(r0,y0,r1,y1,b,n=9)=>{for(let i=0;i<=n;i++){const t=i/n,m=Math.sin(t*Math.PI)*b;o.push([r0+(r1-r0)*t+m,y0+(y1-y0)*t]);}return P;}};f(P);return o.map(([x,y])=>new THREE.Vector2(x,y));}
const base=(p,k=1)=>p.l(0,0).l(.39*k,0).a(.355*k,.06,.045,-70,80,6).l(.325*k,.125).a(.3*k,.165,.035,-60,75,5);
const S={
  P:[prof(p=>base(p,.88).c(.235,.21,.1,.5,-.045).l(.1,.52)), null,prof(p=>p.l(.09,.5).a(.17,.535,.03,-90,90,6).l(.1,.57).a(0,.735,.185,-58,90,14))],
  R:[prof(p=>base(p).c(.27,.21,.2,.7,-.03).l(.2,.72)),prof(p=>p.l(.18,.7).a(.235,.735,.033,-90,90,6).l(.18,.77)),prof(p=>p.l(.19,.765).c(.21,.77,.315,.88,-.02,5).l(.325,.89).l(.325,1.0).l(.215,1.0).l(.205,.92).l(0,.92))],
  N:[prof(p=>base(p).c(.28,.21,.25,.27,0,2).l(0,.3)),prof(p=>p.l(.2,.235).a(.265,.265,.03,-90,90,6).l(.2,.295))],
  Q:[prof(p=>base(p).c(.255,.21,.12,.98,-.06).l(.12,1.0)),prof(p=>p.l(.1,.97).a(.2,1.01,.034,-90,90,6).l(.1,1.045)),prof(p=>p.l(.12,1.04).c(.13,1.05,.3,1.36,-.045).l(.3,1.375).l(.24,1.36).a(0,1.27,.2,25,90,7))],
  K:[prof(p=>base(p,1.04).c(.27,.21,.14,1.06,-.06).l(.14,1.08)),prof(p=>p.l(.11,1.05).a(.225,1.09,.037,-90,90,6).l(.11,1.13)),prof(p=>p.l(.14,1.12).c(.145,1.13,.27,1.4,-.025).a(.235,1.425,.035,-40,80,4).c(.225,1.465,.07,1.56,.03,6).l(0,1.57))]
};
export const HEIGHT={P:.92,R:1.06,N:1.24,Q:1.6,K:1.98};
// Pferdekopf im Profil: Hals hinten, Mähnenkamm, Ohren, Stirn, Nase, Maul, Ganasche, Brust
const HORSE=[[-.23,.25],[-.275,.42],[-.28,.62],[-.23,.83],[-.14,1.0],[-.06,1.09],[.03,1.08],[.13,1.0],[.24,.87],[.355,.735],[.4,.655],[.385,.58],[.32,.545],[.25,.57],[.17,.635],[.09,.645],[.045,.6],[.06,.52],[.14,.42],[.2,.33],[.215,.25]];
function tag(g,gold=0){
  if(g.index)g=g.toNonIndexed();
  for(const k of Object.keys(g.attributes))if(!['position','normal'].includes(k))g.deleteAttribute(k);
  g.setAttribute('aGold',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(gold),1));
  return g;
}
const at=(g,x,y,z,ry=0,rx=0,rz=0)=>{g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);return g;};
const turn=(pts,gold)=>tag(toCreasedNormals(new THREE.LatheGeometry(pts,44),.62),gold);

export function buildGeometry(type){
  const s=S[type],parts=[];
  s.forEach((p,i)=>{if(p)parts.push(turn(p,i===1?1:0));});
  if(type==='R')for(let i=0;i<6;i++){ // Zinnen
    const w=.36,g=new THREE.Shape();g.absarc(0,0,.325,-w,w,false);g.absarc(0,0,.215,w,-w,true);
    const e=new THREE.ExtrudeGeometry(g,{depth:.12,bevelEnabled:true,bevelThickness:.012,bevelSize:.01,bevelSegments:2,curveSegments:5});e.rotateX(-Math.PI/2);e.rotateY(i/6*Math.PI*2+.3);e.translate(0,.99,0);parts.push(tag(e));}
  if(type==='Q'){
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;parts.push(tag(at(new THREE.SphereGeometry(.052,14,10),Math.sin(a)*.275,1.405,Math.cos(a)*.275),1));}
    parts.push(tag(at(new THREE.SphereGeometry(.075,18,12),0,1.53,0),1));
  }
  if(type==='K'){const o={depth:.075,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelSegments:2};
    const c=new THREE.Shape([[-.045,0],[-.03,.13],[-.15,.115],[-.15,.225],[-.03,.21],[-.045,.33],[.045,.33],[.03,.21],[.15,.225],[.15,.115],[.03,.13],[.045,0]].map(([x,y])=>new THREE.Vector2(x,y)));
    const g=new THREE.ExtrudeGeometry(c,o);g.scale(1.3,1.22,1.5);g.translate(0,1.58,-.056);parts.push(tag(g,1));parts.push(tag(at(new THREE.SphereGeometry(.07,14,10),0,1.58,0),1));}
  if(type==='N'){
    const c=new THREE.CatmullRomCurve3(HORSE.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'centripetal'),sh=new THREE.Shape(c.getPoints(64).map(v=>new THREE.Vector2(v.x,v.y)));
    let g=new THREE.ExtrudeGeometry(sh,{depth:.1,bevelEnabled:true,bevelThickness:.085,bevelSize:.05,bevelOffset:-.03,bevelSegments:6,steps:1});g.translate(0,0,-.05);g.deleteAttribute('uv');g.deleteAttribute('normal');
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);const neck=1.25-.55*Math.min(1,Math.max(0,(y-.25)/.8)),muz=1-.42*Math.min(1,Math.max(0,(x-.08)/.3));p.setZ(i,p.getZ(i)*neck*muz*1.12);}
    parts.push(tag(toCreasedNormals(g,.7)));
    for(const z of[-1,1]){parts.push(tag(at(new THREE.ConeGeometry(.05,.19,12),-.015,1.165,z*.062,0,z*.16,.12)));parts.push(tag(at(new THREE.SphereGeometry(.03,12,8),.115,.885,z*.098),1));}
    // goldene Mähne: macht den Springer von oben sofort erkennbar
    for(let i=0;i<7;i++){const t=i/6;parts.push(tag(at(new THREE.SphereGeometry(.058,12,8).scale(1,1.15,.62),-.085-.205*Math.sin(t*1.75),1.075-t*.6,0),1));}
  }
  const g=mergeGeometries(parts);g.computeBoundingBox();return g;
}

/* ---------- Material: Marmor, Gold über Attribut ---------- */
export function makeMaterial(white,noise,uTime){
  const m=new THREE.MeshStandardMaterial(white?{color:0xf6efe4,roughness:.22,metalness:0,envMapIntensity:1.15}:{color:0x17171b,roughness:.17,metalness:0,envMapIntensity:2.0});
  const u={uTime,uNoise:{value:noise},uSeed:{value:Math.random()},uSel:{value:0},uBurn:{value:0}};
  m.userData.u=u;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aGold;varying float vG;varying vec3 vP;varying vec3 vON;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aGold;vP=position;vON=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uTime,uSeed,uSel,uBurn;uniform sampler2D uNoise;varying float vG;varying vec3 vP;varying vec3 vON;
vec4 tri(float s){vec3 w=abs(vON);w/=(w.x+w.y+w.z+.001);return texture2D(uNoise,vP.zy*s+uSeed)*w.x+texture2D(uNoise,vP.xz*s+uSeed)*w.y+texture2D(uNoise,vP.xy*s+uSeed)*w.z;}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
vec4 nz=tri(.42);float vein=smoothstep(.5,.98,nz.b),cloud=nz.g;
${white?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.38,.35),vein*.62);diffuseColor.rgb*=.90+.16*cloud;':'diffuseColor.rgb=mix(diffuseColor.rgb*(.6+.9*cloud),vec3(.55,.47,.36),vein*.4);'}
diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.42,vP.y));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.56,.17),vG);`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.2,vG);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,1.,vG);')
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
float fr=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.5);
${white?'diffuseColor.rgb*=1.-fr*.7*(1.-vG);':'totalEmissiveRadiance+=vec3(.24,.24,.27)*fr*(1.-vG);'}
totalEmissiveRadiance+=vec3(1.,.62,.2)*(uSel*(.05+fr*.9)+uBurn*(.10+fr*1.5))+vG*vec3(.26,.135,.03);`);
  };
  m.customProgramCacheKey=()=>white?'weiss':'schwarz';
  return m;
}
