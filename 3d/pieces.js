// Figuren in offizieller Staunton-Form, weißer und schwarzer Marmor
// Modell: „Chess Set“ von Riley Queen, polyhaven.com, CC0
import * as THREE from 'three';
import {buildFragments} from './frag.js';
export const HEIGHT={},FOOT={};
const SCALE={P:1.20,R:1.12,N:1.10,Q:1.06,K:1.06}; // etwas kräftiger als das Original, damit man am Handy alles sieht
const KREUZ=1.405*SCALE.K; // hier sitzt das Kreuz auf der Krone
const PARTS={P:8,R:11,N:11,Q:12,K:17};

/* ---------- kachelbare Rausch-Textur ---------- */
export function makeNoise(size=256){
  const data=new Uint8Array(size*size*4),layer=(per,seed)=>{const g=new Float32Array(per*per);let s=seed;for(let i=0;i<g.length;i++){s=(s*16807)%2147483647;g[i]=s/2147483647;}
    return(x,y)=>{const X=x*per,Y=y*per,a=Math.floor(X),b=Math.floor(Y);let u=X-a,v=Y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);const q=(i,j)=>g[((b+j)%per)*per+(a+i)%per];return(q(0,0)+(q(1,0)-q(0,0))*u)*(1-v)+(q(0,1)+(q(1,1)-q(0,1))*u)*v;};};
  const A=[4,8,16,32,64].map((p,i)=>layer(p,101+i*77)),B=[24,48,96,128].map((p,i)=>layer(p,907+i*53));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size,v=y/size;let a=0,b=0,w=.5;for(const f of A){a+=f(u,v)*w;w*=.5;}w=.5;for(const f of B){b+=f(u,v)*w;w*=.5;}const i=(y*size+x)*4;data[i]=a/.97*255;data[i+1]=b/.94*255;data[i+2]=128;data[i+3]=255;}
  const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}

/* ---------- Feinere Fassung für Nahaufnahmen: jedes Dreieck vierteln und nach außen wölben ---------- */
function refine(g){
  const P=g.attributes.position.array,M=g.attributes.normal.array,U=g.attributes.uv.array,I=g.index.array,p=[...P],m=[...M],u=[...U],idx=[],mids=new Map();
  const at=new Map(),hard=new Uint8Array(P.length/3);
  for(let i=0;i<P.length/3;i++){const k=Math.round(P[i*3]*4000)+','+Math.round(P[i*3+1]*4000)+','+Math.round(P[i*3+2]*4000),l=at.get(k);if(!l){at.set(k,[i]);continue;}
    for(const j of l)if(M[i*3]*M[j*3]+M[i*3+1]*M[j*3+1]+M[i*3+2]*M[j*3+2]<.996)hard[i]=hard[j]=1;l.push(i);}
  const mid=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let r=mids.get(k);if(r!==undefined)return r;r=p.length/3;mids.set(k,r);const c=[0,1,2].map(i=>(P[a*3+i]+P[b*3+i])/2),q=c.slice();
    if(!hard[a]&&!hard[b])for(const v of[a,b]){const d=(c[0]-P[v*3])*M[v*3]+(c[1]-P[v*3+1])*M[v*3+1]+(c[2]-P[v*3+2])*M[v*3+2];for(let i=0;i<3;i++)q[i]-=.375*d*M[v*3+i];}
    p.push(...q);const n=[0,1,2].map(i=>M[a*3+i]+M[b*3+i]),l=Math.hypot(...n)||1;m.push(n[0]/l,n[1]/l,n[2]/l);u.push((U[a*2]+U[b*2])/2,(U[a*2+1]+U[b*2+1])/2);return r;};
  for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],x=mid(a,b),y=mid(b,c),z=mid(c,a);idx.push(a,x,z,x,b,y,z,y,c,x,y,z);}
  return pack(new Float32Array(p),new Float32Array(m),new Float32Array(u),new Uint32Array(idx));
}
function pack(p,n,u,i){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setAttribute('aIn',new THREE.BufferAttribute(new Uint8Array(p.length/3),1));g.setIndex(new THREE.BufferAttribute(i,1));g.computeBoundingSphere();return g;}

export function buildPieces(A){
  const lo={},hi={},fr={};let o=0;
  for(const f of A.info.fig){const p=new Int16Array(A.bin,o,f.v*3),n=new Int16Array(A.bin,o+f.v*6,f.v*3),u=new Uint16Array(A.bin,o+f.v*12,f.v*2),i=new Uint16Array(A.bin,o+f.v*16,f.i),k=SCALE[f.t],kr=f.t==='K';o+=f.v*16+f.i*2;o+=(4-o%4)%4;
    const P=Float32Array.from(p,x=>x/16000*k);if(kr)for(let j=0,y0=KREUZ;j<P.length;j+=3)if(P[j+1]>y0){P[j]*=1.3;P[j+2]*=1.15;P[j+1]=y0+(P[j+1]-y0)*1.22;} // Kreuz etwas größer: am Handy gut zu sehen
    lo[f.t]=pack(P,Float32Array.from(n,x=>x/32767),Float32Array.from(u,x=>x/65535),new Uint16Array(i));HEIGHT[f.t]=f.h*k+(kr?.05:0);FOOT[f.t]=f.r*k;}
  /* Boden-Abdunklung ringsum, vorab je Figur berechnet */
  const n=A.info.boden[0].length,d=new Uint8Array(n*5*4);A.info.boden.forEach((r,y)=>r.forEach((v,x)=>{const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v*255;d[i+3]=255;}));
  const ao=new THREE.DataTexture(d,n,5);ao.minFilter=ao.magFilter=THREE.LinearFilter;ao.needsUpdate=true;
  return{lo,ao,row:t=>A.info.fig.findIndex(f=>f.t===t),k:t=>SCALE[t],hi:t=>hi[t]||(hi[t]=refine(lo[t])),frag:t=>fr[t]||(fr[t]=buildFragments(lo[t],PARTS[t]))};
}

/* ---------- Material: polierter Marmor ---------- */
export function pieceMaterials(A,noise){
  const glob={uArm:{value:A.rauh},uNoise:{value:noise},uKlar:{value:1},uKreuz:{value:0}};
  const NEIG=n=>'float kb=uKreuz*smoothstep('+(KREUZ-.03).toFixed(3)+','+(KREUZ+.05).toFixed(3)+',position.y);'+(n?'objectNormal.yz=mat2(cos(kb),-sin(kb),sin(kb),cos(kb))*objectNormal.yz;':'')
    ,NEIG2='{vec2 q=transformed.yz-vec2('+KREUZ.toFixed(3)+',0.);transformed.yz=vec2('+KREUZ.toFixed(3)+',0.)+mat2(cos(kb),-sin(kb),sin(kb),cos(kb))*q;}';
  const tiefe=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});tiefe.onBeforeCompile=sh=>{sh.uniforms.uKreuz=glob.uKreuz;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uKreuz;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+NEIG(0)+NEIG2);};
  const make=(white,type)=>{
    const m=new THREE.MeshStandardMaterial({map:white?A.weiss:A.schwarz,normalMap:A.relief,normalScale:new THREE.Vector2(1,-1),roughness:1,metalness:0,envMapIntensity:white?1:1.7});
    const u={uSel:{value:0},uBurn:{value:0}};m.userData.u=u;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,glob,u);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aIn;uniform float uKreuz;varying float vIn;varying vec3 vP;')
        // Das Königskreuz neigt sich in der Übersicht zum Betrachter, sonst sähe man von oben nur einen Strich
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(type==='K'?NEIG(1):'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvIn=aIn;vP=position;'+(type==='K'?NEIG2:''));
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uArm,uNoise;uniform float uSel,uBurn,uKlar;varying float vIn;varying vec3 vP;')
        .replace('#include <color_fragment>',`#include <color_fragment>
vec2 arm=texture2D(uArm,vMapUv).rg;float inn=step(.5,vIn);vec4 k1=texture2D(uNoise,vP.xy*1.9+vP.z*.8),k2=texture2D(uNoise,vP.zy*2.3+vP.x*.9);float korn=k1.r*.5+k2.g*.5;
diffuseColor.rgb=mix(diffuseColor.rgb,${white?'vec3(.80,.79,.765)*(.78+.40*korn)':'vec3(.050,.052,.056)*(.35+1.5*korn)'},inn);arm.r=mix(arm.r,1.,inn);${white?'diffuseColor.rgb*=.84;':''}`)
        .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(clamp(arm.g*${white?'.58+.06':'.78+.04'},.10,1.),.88,inn);`)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(nonPerturbedNormal+(vec3(k1.r,k2.r,k1.g+k2.g-.5)-.5)*vec3(1.5,1.5,1.3)),inn));')
        .replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
          white?'float wl=clamp((dot(geometryNormal,directLight.direction)+.22)/1.22,0.,1.);reflectedLight.directDiffuse+=mix(vec3(wl*wl),vec3(wl),vec3(1.,.93,.84))*directLight.color*BRDF_Lambert(material.diffuseColor);':'reflectedLight.directDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor);')) // Licht dringt etwas in weißen Marmor ein
        .replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.);
reflectedLight.indirectDiffuse*=arm.r;reflectedLight.directDiffuse*=mix(1.,arm.r,.35);reflectedLight.indirectSpecular*=computeSpecularOcclusion(nv,arm.r,material.roughness);
${white?'reflectedLight.indirectDiffuse*=1.-fr*.55*uKlar;reflectedLight.directDiffuse*=1.-fr*.55*uKlar;':'totalEmissiveRadiance+=vec3(.12,.128,.132)*fr*uKlar;'}
totalEmissiveRadiance+=vec3(.92,.92,.14)*uSel*fr*.55+vec3(1.,.95,.82)*uBurn*(.03+fr*.45);`);
    };
    m.customProgramCacheKey=()=>'marmor'+white+(type==='K');return m;};
  const stone=white=>new THREE.MeshStandardMaterial({color:white?0xdedbd4:0x38393c,roughness:.8,metalness:0});
  return{make,stone,glob,tiefe};
}
