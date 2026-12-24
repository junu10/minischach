// Figuren in offizieller Staunton-Form, weißer und schwarzer Marmor
// Modell: „Chess Set“ von Riley Queen, polyhaven.com, CC0
import * as THREE from 'three';
import {brechen} from './frag.js';
export const HEIGHT={},FOOT={};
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
  const P=g.attributes.position.array,M=g.attributes.normal.array,U=g.attributes.uv.array,D=g.attributes.aDk.array,I=g.index.array,p=[...P],m=[...M],u=[...U],dk=[...D],idx=[],mids=new Map();
  const at=new Map(),hard=new Uint8Array(P.length/3);
  for(let i=0;i<P.length/3;i++){const k=Math.round(P[i*3]*4000)+','+Math.round(P[i*3+1]*4000)+','+Math.round(P[i*3+2]*4000),l=at.get(k);if(!l){at.set(k,[i]);continue;}
    for(const j of l)if(M[i*3]*M[j*3]+M[i*3+1]*M[j*3+1]+M[i*3+2]*M[j*3+2]<.996)hard[i]=hard[j]=1;l.push(i);}
  const mid=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let r=mids.get(k);if(r!==undefined)return r;r=p.length/3;mids.set(k,r);const c=[0,1,2].map(i=>(P[a*3+i]+P[b*3+i])/2),q=c.slice();
    if(!hard[a]&&!hard[b])for(const v of[a,b]){const d=(c[0]-P[v*3])*M[v*3]+(c[1]-P[v*3+1])*M[v*3+1]+(c[2]-P[v*3+2])*M[v*3+2];for(let i=0;i<3;i++)q[i]-=.375*d*M[v*3+i];}
    p.push(...q);const n=[0,1,2].map(i=>M[a*3+i]+M[b*3+i]),l=Math.hypot(...n)||1;m.push(n[0]/l,n[1]/l,n[2]/l);u.push((U[a*2]+U[b*2])/2,(U[a*2+1]+U[b*2+1])/2);dk.push((D[a]+D[b])/2);return r;};
  for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],x=mid(a,b),y=mid(b,c),z=mid(c,a);idx.push(a,x,z,x,b,y,z,y,c,x,y,z);}
  return pack(new Float32Array(p),new Float32Array(m),new Float32Array(u),new Uint32Array(idx),new Uint8Array(dk));
}
function pack(p,n,u,i,d){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setAttribute('aIn',new THREE.BufferAttribute(new Uint8Array(p.length/3),1));g.setAttribute('aDk',new THREE.BufferAttribute(d,1,true));g.setIndex(new THREE.BufferAttribute(i,1));g.computeBoundingSphere();return g;}

export function buildPieces(A){
  const lo={},hi={},fr={};let o=0;const pad=()=>{o+=(4-o%4)%4;};
  for(const f of A.info.fig){const p=new Int16Array(A.bin,o,f.v*3),n=new Int16Array(A.bin,o+f.v*6,f.v*3),u=new Uint16Array(A.bin,o+f.v*12,f.v*2),d=new Uint8Array(A.bin,o+f.v*16,f.v);o+=f.v*17;pad();const i=new Uint16Array(A.bin,o,f.i);o+=f.i*2;pad();
    lo[f.t]=pack(Float32Array.from(p,x=>x/16000),Float32Array.from(n,x=>x/32767),Float32Array.from(u,x=>x/65535),new Uint16Array(i),Uint8Array.from(d,x=>255-x));HEIGHT[f.t]=f.h;FOOT[f.t]=f.r;}
  /* Boden-Abdunklung ringsum, vorab je Figur berechnet */
  const n=A.info.boden[0].length,d=new Uint8Array(n*5*4);A.info.boden.forEach((r,y)=>r.forEach((v,x)=>{const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v*255;d[i+3]=255;}));
  const ao=new THREE.DataTexture(d,n,5);ao.minFilter=ao.magFilter=THREE.LinearFilter;ao.needsUpdate=true;
  const bruch=t=>fr[t]||(fr[t]={it:brechen(lo[t],PARTS[t]),out:null}),weiter=l=>{const r=l.it.next();if(r.done)l.out=r.value;};
  return{lo,ao,row:t=>A.info.fig.findIndex(f=>f.t===t),hi:t=>hi[t]||(hi[t]=t==='N'||t==='Q'?lo[t]:refine(lo[t])),
    frag:t=>{const l=bruch(t);while(!l.out)weiter(l);return l.out;},vor(){for(const t of'PNRQK'){const l=bruch(t);if(!l.out){weiter(l);return true;}}return false;}};
}

/* ---------- Material: polierter Marmor ---------- */
export function pieceMaterials(A,noise){
  const glob={uArm:{value:A.rauh},uNoise:{value:noise},uKlar:{value:1},uMaske:{value:1}};
  const make=white=>{
    const m=new THREE.MeshStandardMaterial({map:white?A.weiss:A.schwarz,normalMap:A.relief,normalScale:new THREE.Vector2(1.25,-1.25),roughness:1,metalness:0,envMapIntensity:white?1:2.0});
    const u={uSel:{value:0},uBurn:{value:0}};m.userData.u=u;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,glob,u);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aIn,aDk;varying float vIn,vDk;varying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvIn=aIn;vDk=aDk;vP=position;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uArm,uNoise;uniform float uSel,uBurn,uKlar,uMaske;varying float vIn,vDk;varying vec3 vP;')
        .replace('#include <color_fragment>',`#include <color_fragment>
vec2 arm=texture2D(uArm,vMapUv).rg;arm.r*=1.-vDk;float inn=step(.5,vIn);vec4 k1=texture2D(uNoise,vP.xy*1.9+vP.z*.8),k2=texture2D(uNoise,vP.zy*2.3+vP.x*.9);float korn=k1.r*.5+k2.g*.5;
diffuseColor.rgb=mix(diffuseColor.rgb,${white?'vec3(.80,.79,.765)*(.78+.40*korn)':'vec3(.050,.052,.056)*(.35+1.5*korn)'},inn);arm.r=mix(arm.r,1.,inn);${white?'diffuseColor.rgb*=.84;':'diffuseColor.rgb=diffuseColor.rgb*1.35+vec3(.021,.0222,.0242)*(1.-inn);'}`)
        .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(clamp(arm.g*${white?'.58+.06':'.55+.05'},.10,1.),.88,inn);`)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat ritz=mix(smoothstep(.30,.97,mapN.z),1.,inn);diffuseColor.rgb*=mix('+(white?'.42':'.55')+',1.,ritz);normal=normalize(mix(normal,normalize(nonPerturbedNormal+(vec3(k1.r,k2.r,k1.g+k2.g-.5)-.5)*vec3(1.5,1.5,1.3)),inn));')
        .replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
          white?'float wl=clamp((dot(geometryNormal,directLight.direction)+.22)/1.22,0.,1.);reflectedLight.directDiffuse+=mix(vec3(wl*wl),vec3(wl),vec3(1.,.93,.84))*directLight.color*BRDF_Lambert(material.diffuseColor);':'reflectedLight.directDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor);')) // Licht dringt etwas in weißen Marmor ein
        .replace('#include <opaque_fragment>','gl_FragColor=vec4(outgoingLight,mix(1.,'+(white?'.85':'.2')+',uMaske));') // Kennung für die Konturen
        .replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.);
float aoK=arm.r*arm.r;reflectedLight.indirectDiffuse*=aoK;reflectedLight.directDiffuse*=mix(1.,aoK,.45);reflectedLight.indirectSpecular*=computeSpecularOcclusion(nv,arm.r,material.roughness);
${white?'reflectedLight.indirectDiffuse*=1.-fr*.55*uKlar;reflectedLight.directDiffuse*=1.-fr*.55*uKlar;':'totalEmissiveRadiance+=vec3(.20,.212,.225)*pow(1.-nv,2.4)*arm.r;'}
totalEmissiveRadiance+=vec3(.92,.92,.14)*uSel*fr*.55+vec3(1.,.95,.82)*uBurn*(.03+fr*.45);`);
    };
    m.customProgramCacheKey=()=>'marmor'+white;return m;};
  const stone=white=>new THREE.MeshStandardMaterial({color:white?0xdedbd4:0x38393c,roughness:.8,metalness:0});
  return{make,stone,glob};
}
