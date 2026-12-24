// Figuren: Geometrie und Materialien (weißer und schwarzer Marmor, Spitzen im Gegenstein)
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

/* ---------- Geometrie: gedrechselte Profile, der Springer kommt fertig modelliert ---------- */
const KNIGHT=await fetch(new URL('./springer.bin?v=5',import.meta.url)).then(r=>{if(!r.ok)throw Error('springer.bin');return r.arrayBuffer();});
function prof(f){const o=[];const P={l:(r,y)=>{o.push([r,y]);return P;},a:(cr,cy,r,a0,a1,n=7)=>{for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;o.push([Math.max(0,cr+Math.cos(a)*r),cy+Math.sin(a)*r]);}return P;},
  b:(a,b,c,d,e,f,g,h,n=11)=>{for(let i=0;i<=n;i++){const t=i/n,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];o.push([Math.max(0,a*w[0]+c*w[1]+e*w[2]+g*w[3]),b*w[0]+d*w[1]+f*w[2]+h*w[3]]);}return P;}};f(P);return o.filter((q,i)=>!i||Math.hypot(q[0]-o[i-1][0],q[1]-o[i-1][1])>.004).map(([x,y])=>new THREE.Vector2(x,y));}
const foot=(p,k=1)=>p.l(0,0).l(.36*k,0).a(.342*k,.05,.05,-90,90,6).l(.328*k,.103).a(.303*k,.131,.026,-80,90,5).l(.29*k,.16);
const S={
  P:[prof(p=>foot(p,.9).b(.258,.163,.25,.27,.12,.27,.098,.49).l(.13,.492).a(.152,.514,.022,-90,90,6).l(.1,.542).l(.088,.56).a(0,.688,.176,-58,90,13))],
  R:[prof(p=>foot(p,1.03).b(.298,.163,.285,.27,.2,.31,.196,.56).l(.228,.565).a(.236,.586,.021,-90,90,6).l(.212,.61).b(.212,.612,.222,.665,.29,.665,.312,.7).l(.318,.715).l(.318,.8).l(.222,.8).l(.216,.765).l(0,.765))],
  N:[prof(p=>foot(p,1.03).l(.292,.165).a(.284,.19,.024,-80,90,6).l(.24,.216).l(0,.23))],
  Q:[prof(p=>foot(p,1.04).b(.3,.163,.265,.27,.125,.31,.106,.72).l(.165,.725).a(.186,.747,.022,-90,90,6).l(.145,.772).a(.146,.788,.016,-90,90,5).l(.122,.806).b(.122,.808,.132,.92,.235,.98,.288,1.11,9).l(.264,1.112).b(.264,1.11,.25,1.055,.21,1.04,.172,1.04,7).b(.17,1.045,.16,1.115,.08,1.135,0,1.14,8)),1],
  K:[prof(p=>foot(p,1.08).b(.312,.163,.275,.28,.135,.33,.120,.78).l(.18,.785).a(.204,.809,.024,-90,90,6).l(.158,.836).a(.16,.854,.018,-90,90,5).l(.136,.874).b(.136,.876,.146,1,.226,1.04,.262,1.15,9).a(.254,1.168,.018,-55,90,5).b(.246,1.187,.215,1.25,.1,1.285,.05,1.295,10).l(0,1.3))]
};
export const HEIGHT={P:.86,R:.92,N:1.27,Q:1.26,K:1.62};
function tag(g,acc=0){
  if(g.index)g=g.toNonIndexed();
  for(const k of Object.keys(g.attributes))if(!['position','normal'].includes(k))g.deleteAttribute(k);
  g.setAttribute('aAcc',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(acc),1));
  return g;
}
function lathe(pts,crown){
  const n=crown?96:44,g=new THREE.LatheGeometry(pts,n);
  if(crown){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<1.005||Math.hypot(x,z)<.2)continue; // Krone: acht Bögen ausgeschnitten
    const w=Math.min(1,(y-1.005)/.1),t=Math.abs((((Math.atan2(z,x)/(Math.PI*2)*8)%1+1)%1)*2-1);p.setY(i,y-.085*w*w*(3-2*w)*Math.sqrt(Math.max(0,1-t*t)));}}
  return tag(toCreasedNormals(g,.6));
}
export function buildGeometry(type){
  const parts=[lathe(S[type][0],S[type][1])];
  if(type==='R')for(let i=0;i<6;i++){ // Zinnen
    const w=.355,g=new THREE.Shape();g.absarc(0,0,.306,-w,w,false);g.absarc(0,0,.234,w,-w,true);
    const e=new THREE.ExtrudeGeometry(g,{depth:.1,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:3,curveSegments:8});e.rotateX(-Math.PI/2);e.rotateY(i/6*Math.PI*2+.3);e.translate(0,.795,0);parts.push(tag(toCreasedNormals(e,.5)));}
  if(type==='Q')parts.push(tag(new THREE.SphereGeometry(.072,22,16).translate(0,1.19,0),1));
  if(type==='K'){ // Kreuz mit geschwungenen Armen
    const s=new THREE.Shape(),L=.145,a=.034,e=.078,R=[[1,0],[0,1],[-1,0],[0,-1]];const P=(k,u,v)=>{const[c,d]=R[k];return[u*c-v*d,u*d+v*c+.18];};
    s.moveTo(...P(0,a,-a));for(let k=0;k<4;k++){s.quadraticCurveTo(...P(k,L*.62,-a*.9),...P(k,L,-e));s.lineTo(...P(k,L,e));s.quadraticCurveTo(...P(k,L*.62,a*.9),...P(k,a,a));}
    const g=new THREE.ExtrudeGeometry(s,{depth:.06,bevelEnabled:true,bevelThickness:.018,bevelSize:.016,bevelSegments:4,curveSegments:8});g.translate(0,1.315,-.03);
    parts.push(tag(toCreasedNormals(g,.5),1),tag(new THREE.SphereGeometry(.056,18,12).scale(1,.8,1).translate(0,1.312,0),1));}
  if(type==='N'){const h=new Uint32Array(KNIGHT,0,2),nv=h[0],nf=h[1],v=new Int16Array(KNIGHT,8,nv*3),f=new Uint16Array(KNIGHT,8+nv*6,nf*3),q=new Int8Array(KNIGHT,8+nv*6+nf*6,nv*3),P=new Float32Array(nf*9),M=new Float32Array(nf*9);
    for(let i=0;i<nf*3;i++)for(let a=0;a<3;a++){P[i*3+a]=v[f[i]*3+a]/20000;M[i*3+a]=q[f[i]*3+a]/127;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(M,3));g.normalizeNormals();parts.push(tag(g));}
  const g=mergeGeometries(parts),P=g.attributes.position,Q=g.attributes.normal,map=new Map(),key=i=>Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500); // geglättete Normalen für die Umrisslinie
  for(let i=0;i<P.count;i++){const k=key(i),a=map.get(k)||[0,0,0];a[0]+=Q.getX(i);a[1]+=Q.getY(i);a[2]+=Q.getZ(i);map.set(k,a);}
  const A=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const a=map.get(key(i)),l=Math.hypot(...a)||1;A[i*3]=a[0]/l;A[i*3+1]=a[1]/l;A[i*3+2]=a[2]/l;}
  g.setAttribute('aN',new THREE.BufferAttribute(A,3));g.computeBoundingBox();return g;
}

/* ---------- Material: polierter Marmor, Spitzen im Gegenstein ---------- */
export function makeMaterial(white,noise,uTime){
  const m=new THREE.MeshStandardMaterial(white?{color:0xf5f1ea,roughness:.24,metalness:0,envMapIntensity:1.1}:{color:0x121417,roughness:.15,metalness:0,envMapIntensity:2.1});
  const u={uTime,uNoise:{value:noise},uSeed:{value:Math.random()},uSel:{value:0},uBurn:{value:0}};
  m.userData.u=u;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aAcc;varying float vG;varying vec3 vP;varying vec3 vON;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aAcc;vP=position;vON=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uTime,uSeed,uSel,uBurn;uniform sampler2D uNoise;varying float vG;varying vec3 vP;varying vec3 vON;
vec4 tri(float s,float o){vec3 w=vON*vON;w*=w;w/=(w.x+w.y+w.z+.001);o+=uSeed;return texture2D(uNoise,vP.zy*s+o)*w.x+texture2D(uNoise,vP.xz*s+o*1.7)*w.y+texture2D(uNoise,vP.xy*s+o*2.3)*w.z;}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
vec4 na=tri(.27,0.),nb=tri(.8,.37);float v1=abs(na.r+(nb.g-.5)*.40-.5),v2=abs(nb.r+(na.g-.5)*.5-.5);
float vk=smoothstep(.38,.60,nb.r),vein=(smoothstep(.030,.0,v1)*.95+smoothstep(.13,.0,v1)*.28)*vk+smoothstep(.022,.0,v2)*.28*${white?'1.':'.3'},isW=${white?'1.-vG':'vG'};
vec3 wS=mix(vec3(.73,.70,.65)*(.92+.14*na.g),vec3(.25,.255,.27),clamp(vein*.62,0.,1.)),bS=mix(vec3(.0085,.0095,.0115)*(.6+1.0*nb.g),vec3(.50,.50,.48),clamp(vein*.24,0.,1.));
diffuseColor.rgb=mix(bS,wS,isW);
diffuseColor.rgb*=mix(.60,1.,smoothstep(0.,.40,vP.y));`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
float fr=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.5);
diffuseColor.rgb*=1.-fr*.42*isW;totalEmissiveRadiance+=vec3(.15,.175,.19)*fr*(1.-isW)+wS*.03*isW;
totalEmissiveRadiance+=vec3(.42,1.,.84)*uSel*(.05+fr*.9)+vec3(1.,.86,.68)*uBurn*(.10+fr*1.5);`);
  };
  m.customProgramCacheKey=()=>white?'weiss':'schwarz';
  return m;
}
