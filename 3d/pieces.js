// Figuren: Geometrie und Materialien (modernes Holz-Set: heller Ahorn und dunkle Räuchereiche)
import * as THREE from 'three';
import {RoundedBoxGeometry} from './lib/addons/geometries/RoundedBoxGeometry.js';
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

/* ---------- Geometrie: eine Formensprache – gerader Fuß, eine durchgehende Schwungkurve, klarer Kopf ---------- */
const KNIGHT=await fetch(new URL('./springer.bin?v=6',import.meta.url)).then(r=>{if(!r.ok)throw Error('springer.bin');return r.arrayBuffer();});
function prof(f){const o=[];const P={l:(r,y)=>{o.push([r,y]);return P;},a:(cr,cy,r,a0,a1,n=5)=>{for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;o.push([Math.max(0,cr+Math.cos(a)*r),cy+Math.sin(a)*r]);}return P;},
  b:(a,b,c,d,e,f,g,h,n=14)=>{for(let i=0;i<=n;i++){const t=i/n,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];o.push([Math.max(0,a*w[0]+c*w[1]+e*w[2]+g*w[3]),b*w[0]+d*w[1]+f*w[2]+h*w[3]]);}return P;}};f(P);return o.filter((q,i)=>!i||Math.hypot(q[0]-o[i-1][0],q[1]-o[i-1][1])>.004).map(([x,y])=>new THREE.Vector2(x,y));}
const foot=(p,R)=>p.l(0,0).l(R-.016,0).a(R-.016,.016,.016,-90,0,3).a(R-.022,.064,.022,0,90,4).l(R-.040,.087);
const S={
  P:[prof(p=>foot(p,.315).b(.272,.088,.245,.23,.115,.27,.092,.475).a(0,.625,.178,-57,90,15))],
  R:[prof(p=>foot(p,.35).b(.307,.088,.285,.25,.195,.29,.183,.50).b(.183,.505,.183,.555,.205,.585,.250,.592,6).a(.252,.612,.020,-80,0,4).l(.272,.762).l(.165,.762).l(.158,.752).l(0,.752))],
  N:[prof(p=>foot(p,.35).l(.30,.088).b(.30,.09,.295,.115,.27,.125,.25,.128,5).l(0,.128))],
  Q:[prof(p=>foot(p,.36).b(.317,.088,.285,.29,.125,.33,.100,.735).b(.100,.738,.103,.87,.200,.93,.262,1.075,12).a(.249,1.082,.013,-10,170,5).b(.236,1.082,.215,1.005,.13,.985,0,.985,9)),1],
  K:[prof(p=>foot(p,.37).b(.327,.088,.295,.31,.140,.35,.112,.83).b(.112,.833,.116,.945,.172,.99,.212,1.120,11).a(.194,1.128,.020,-15,80,5).b(.188,1.150,.13,1.182,.06,1.190,0,1.190,6))]
};
export const HEIGHT={P:.80,R:.88,N:1.17,Q:1.13,K:1.44};
const NS=.97,NY=.112,NX=.012; // Größe und Sitz des Springers auf seinem Fuß
function tag(g,acc=0){
  if(g.index)g=g.toNonIndexed();
  for(const k of Object.keys(g.attributes))if(!['position','normal','aAcc'].includes(k))g.deleteAttribute(k);
  if(!g.attributes.aAcc)g.setAttribute('aAcc',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(acc),1));
  return g;
}
function lathe(pts,crown){
  const n=crown?72:48,g=new THREE.LatheGeometry(pts,n);
  if(crown){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<.90||Math.hypot(x,z)<.15)continue; // Krone: sechs weiche Wellen
    const w=Math.min(1,(y-.90)/.17),c=.5-.5*Math.cos(Math.atan2(z,x)*6);p.setY(i,y-.085*w*w*(3-2*w)*c);}}
  return tag(toCreasedNormals(g,.55));
}
export function buildGeometry(type){
  const parts=[lathe(S[type][0],S[type][1])];
  if(type==='R')for(let i=0;i<4;i++){ // vier breite Zinnen
    const g=new THREE.Shape(),o=.2622,q=.172,h=.055,a=Math.asin(h/o),b=Math.asin(h/q);g.absarc(0,0,o,a,Math.PI/2-a,false);g.absarc(0,0,q,Math.PI/2-b,b,true);
    const e=new THREE.ExtrudeGeometry(g,{depth:.125,bevelEnabled:true,bevelThickness:.010,bevelSize:.010,bevelSegments:3,curveSegments:10});e.rotateX(-Math.PI/2);e.rotateY(i*Math.PI/2+Math.PI/4);e.translate(0,.747,0);parts.push(tag(toCreasedNormals(e,.5)));}
  if(type==='Q')parts.push(tag(new THREE.SphereGeometry(.092,24,18).translate(0,1.055,0),1));
  if(type==='K')parts.push(tag(new RoundedBoxGeometry(.082,.29,.082,3,.014).translate(0,1.300,0),1),tag(new RoundedBoxGeometry(.235,.082,.0815,3,.014).translate(0,1.335,0),1));
  if(type==='N'){const h=new Uint32Array(KNIGHT,0,2),nv=h[0],nf=h[1],v=new Int16Array(KNIGHT,8,nv*3),f=new Uint16Array(KNIGHT,8+nv*6,nf*3),q=new Int8Array(KNIGHT,8+nv*6+nf*6,nv*3),mf=new Int8Array(KNIGHT,8+nv*9+nf*6,nv),P=new Float32Array(nf*9),M=new Float32Array(nf*9),A=new Float32Array(nf*3);
    for(let i=0;i<nf*3;i++){for(let a=0;a<3;a++){P[i*3+a]=v[f[i]*3+a]/20000*NS+[NX,NY,0][a];M[i*3+a]=q[f[i]*3+a]/127;}A[i]=.5+mf[f[i]]/127*.5;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(M,3));g.setAttribute('aAcc',new THREE.BufferAttribute(A,1));g.normalizeNormals();parts.push(tag(g));}
  const g=mergeGeometries(parts),P=g.attributes.position,Q=g.attributes.normal,map=new Map(),key=i=>Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500); // geglättete Normalen für die Umrisslinie
  for(let i=0;i<P.count;i++){const k=key(i),a=map.get(k)||[0,0,0];a[0]+=Q.getX(i);a[1]+=Q.getY(i);a[2]+=Q.getZ(i);map.set(k,a);}
  const A=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const a=map.get(key(i)),l=Math.hypot(...a)||1;A[i*3]=a[0]/l;A[i*3+1]=a[1]/l;A[i*3+2]=a[2]/l;}
  g.setAttribute('aN',new THREE.BufferAttribute(A,3));g.computeBoundingBox();return g;
}

/* ---------- Material: massives Holz, die Maserung läuft durch den Körper ---------- */
export function makeMaterial(white,noise,uTime){
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.46,metalness:0,envMapIntensity:white?.85:1.15});
  const u={uTime,uNoise:{value:noise},uSeed:{value:Math.random()},uSel:{value:0},uBurn:{value:0}};
  m.userData.u=u;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aAcc;varying float vG;varying vec3 vP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aAcc;vP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uTime,uSeed,uSel,uBurn;uniform sampler2D uNoise;varying float vG;varying vec3 vP;float hz;
// x = Jahresring (0 hell, 1 dunkel), y = feine Faser, z = Poren
vec3 holz(vec3 p){float a=uSeed*6.283;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
vec2 q=p.xz+vec2(.62+uSeed*.25,.18)+(vec2(texture2D(uNoise,vec2(p.x*.35+p.z*.2+uSeed,p.y*.16)).r,texture2D(uNoise,vec2(p.z*.35-p.x*.2,p.y*.16+uSeed)).g)-.5)*.30;
float s=fract(length(q)*8.5+uSeed*3.),ring=smoothstep(.05,.80,s)*(1.-smoothstep(.88,1.,s));
float f1=texture2D(uNoise,vec2((p.x+p.z*.6)*2.6+uSeed,p.y*.11)).g,f2=texture2D(uNoise,vec2((p.z-p.x*.6)*5.5,p.y*.20+uSeed)).r;
return vec3(ring,f1*.6+f2*.4,smoothstep(.60,.78,texture2D(uNoise,vec2((p.x*.8+p.z)*7.,p.y*.55+uSeed)).r));}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
vec3 w=holz(vP);float acc=smoothstep(.44,.56,vG),hell=${white?'1.-acc':'acc'};
vec3 ah=mix(vec3(.690,.480,.270),vec3(.470,.272,.125),w.x*.66)*(.82+.36*w.y),ei=mix(vec3(.066,.038,.024),vec3(.024,.0135,.0095),w.x*.75)*(.70+.62*w.y)*(1.-.35*w.z);
diffuseColor.rgb=mix(ei,ah,hell);hz=w.y;
diffuseColor.rgb*=mix(.66,1.,smoothstep(0.,.34,vP.y));`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.40,.50,hell)+(hz-.5)*.22;')
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
float fr=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.5);
diffuseColor.rgb*=1.-fr*.30*hell;totalEmissiveRadiance+=vec3(.105,.090,.078)*fr*(1.-hell);
totalEmissiveRadiance+=vec3(.45,1.,.72)*uSel*(.02+fr*.5)+vec3(.95,.40,.12)*uBurn*(.07+fr*.9);`);
  };
  m.customProgramCacheKey=()=>white?'ahorn':'eiche';
  return m;
}
