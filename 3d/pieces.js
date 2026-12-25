// Figuren als CAD-Modelle: Volumenkörper mit Konstruktionskanten, Drahtmodell und Einzelteilen für die Explosionszeichnung
import * as THREE from 'three';
import {linien,linienMat,uMaske,uPx} from './linien.js';
export const HEIGHT={},FOOT={};
export const FARBE={w:{koerper:'#e9e6dd',kante:'#2f403b',rauh:.42},b:{koerper:'#2a3034',kante:'#a9bcb6',rauh:.40},schnitt:'#ff6f59',schnittF:'#ffe6da',achse:'#e6f5c8',
  draht:{w:['#fbf8ef','#2b4039'],b:['#1b2427','#93aaa3'],s:['#ff7a62','#9a3322'],t:['#f8f774','#55520f']}}; // Draht: Mitte und Rand, je für Weiß, Schwarz, geschlagene Teile und Tipp

export function buildPieces(A){
  const voll={},kante={},draht={},teile={};let o=0;const lies=(T,n)=>{const a=new T(A.bin,o,n);o+=n*T.BYTES_PER_ELEMENT;o+=(4-o%4)%4;return a;},F=(a,k)=>Float32Array.from(a,x=>x/k);
  for(const f of A.info.fig){
    const at={position:new THREE.BufferAttribute(F(lies(Int16Array,f.v*3),16000),3),normal:new THREE.BufferAttribute(F(lies(Int16Array,f.v*3),32767),3),aDk:new THREE.BufferAttribute(Uint8Array.from(lies(Uint8Array,f.v),x=>255-x),1,true)};
    const I=lies(Uint16Array,f.i),K=F(lies(Int16Array,f.k*6),16000),D=F(lies(Int16Array,f.d*6),16000),geo=(...q)=>{const g=new THREE.BufferGeometry();for(const n in at)g.setAttribute(n,at[n]);const a=new Uint16Array(q.reduce((s,x)=>s+x.length,0));let i=0;for(const x of q){a.set(x,i);i+=x.length;}g.setIndex(new THREE.BufferAttribute(a,1));return g;};
    const box=(y0,y1,r)=>new THREE.Box3(new THREE.Vector3(-r,y0,-r),new THREE.Vector3(r,y1,r)),R=f.t==='N'?.62:.42,S=f.p.reduce((s,x)=>s+x[0],0);HEIGHT[f.t]=f.h;FOOT[f.t]=f.r;
    const g=voll[f.t]=geo(I.subarray(0,S));g.boundingBox=box(0,f.h,R);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,f.h/2,0),f.h);kante[f.t]=linien(K.slice(0,f.l*6));draht[f.t]=linien(D);kante[f.t].boundingSphere=draht[f.t].boundingSphere=g.boundingSphere;
    let s=0,c=S,l=f.l;teile[f.t]=f.p.map(([a,b,k],i)=>{const g=geo(I.subarray(s,s+a),I.subarray(c,c+b)),y0=i?f.s[i-1]:0,y1=i<f.s.length?f.s[i]:f.h;s+=a;c+=b;g.boundingBox=box(y0,y1,R);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,(y0+y1)/2,0),1);const q={g,k:linien(K.slice(l*6,(l+k)*6)),y0,y1};l+=k;return q;});
  }
  /* Boden-Abdunklung ringsum, vorab je Figur berechnet */
  const n=A.info.boden[0].length,d=new Uint8Array(n*5*4);A.info.boden.forEach((r,y)=>r.forEach((v,x)=>{const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v*255;d[i+3]=255;}));
  const ao=new THREE.DataTexture(d,n,5);ao.minFilter=ao.magFilter=THREE.LinearFilter;ao.needsUpdate=true;
  return{voll,kante,draht,teile,ao,row:t=>A.info.fig.findIndex(f=>f.t===t)};
}

/* ---------- Oberfläche: glatter, seidenmatter Kunststoff ohne Muster. Mit schnitt=true lässt sich der Körper waagrecht aufschneiden,
   mit 'schraeg' an einer beliebigen Ebene uPl: Alles darüber fällt weg, die Schnittfläche ist schraffiert. uRi: Richtung und Fortschritt der Schnittlinie, uGl: Glut ---------- */
const WARN=new THREE.Color(FARBE.schnitt),FL=new THREE.Color(FARBE.schnittF);
export function flaeche(weiss,schnitt){
  const F=weiss?FARBE.w:FARBE.b,u={uSel:{value:0},uEb:{value:new THREE.Vector2(-9,9)},uLa:{value:99},uHu:{value:1},uMaske,uPx,uWarn:{value:WARN},uFl:{value:FL},uPl:{value:new THREE.Vector4(0,1,0,99)},uRi:{value:new THREE.Vector4(1,0,0,-9)},uGl:{value:0}},SR=schnitt==='schraeg',m=new THREE.MeshStandardMaterial({color:F.koerper,roughness:F.rauh,metalness:0,envMapIntensity:weiss?1:1.5,side:schnitt?THREE.DoubleSide:THREE.FrontSide});m.userData.u=u;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aDk;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvDk=aDk;vP=position;'+(schnitt?'vAu=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;':''));
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#define SUCH .011\nuniform float uSel,uMaske,uLa,uHu,uPx;uniform vec2 uEb;'+(SR?'uniform vec4 uPl,uRi;uniform float uGl;':'')+'uniform vec3 uWarn,uFl;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':''))
      .replace('#include <color_fragment>','#include <color_fragment>\n'+(SR?'float pl=dot(uPl.xyz,vP)-uPl.w;if(pl>0.)discard;\n':schnitt?'if(vP.y<uEb.x||vP.y>uEb.y)discard;\n':''))
      .replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.),ao=1.-vDk;
reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.35);reflectedLight.indirectSpecular*=computeSpecularOcclusion(nv,ao,material.roughness);
totalEmissiveRadiance+=vec3(.96,.92,.14)*uSel*(${weiss?'.02+fr*.5':'.03+fr*.6'});`)
      .replace('#include <opaque_fragment>',(SR?`if(!gl_FrontFacing){vec3 D=vP-vAu;vec3 Q=vAu+D*((uPl.w-dot(uPl.xyz,vAu))/dot(uPl.xyz,D));
float s=(Q.x+Q.y*.9+Q.z*uHu)*7.4,w=max(fwidth(s),1e-4);outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)))*(1.+uGl*.5);}
else{float px=max(fwidth(pl),1e-5)*uPx;outgoingLight=mix(outgoingLight,uWarn*(1.+uGl*3.),step(dot(uRi.xyz,vP),uRi.w)*(1.-smoothstep(1.2,2.4,-pl/px)));}
`:schnitt?`if(vDk>.995||!gl_FrontFacing){vec3 Q=vP;if(!gl_FrontFacing){float y=vAu.y>uEb.y?uEb.y:uEb.x;vec3 D=vP-vAu;Q=vAu+D*((y-vAu.y)/D.y);}
float s=(Q.x+Q.z*uHu)*8.6,w=max(fwidth(s),1e-4);outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)));}
else{float px=max(fwidth(vP.y),1e-5)*uPx;outgoingLight=mix(outgoingLight,uWarn,1.-smoothstep(1.,2.,min(uEb.y-vP.y,vP.y-uEb.x)/px));float q=(vP.y-uLa)/px;outgoingLight=mix(outgoingLight,uWarn*2.6,min(1.,exp(-q*q*.8)+.35*exp(-q*q*.05)));}
`:'')+'gl_FragColor=vec4(outgoingLight,mix(1.,'+(weiss?'.85':'.2')+',uMaske));');
  };
  m.customProgramCacheKey=()=>'cad'+weiss+schnitt;return m;
}
/* Schatten eines aufgeschnittenen Körpers */
export function schattenMat(u,SR){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.onBeforeCompile=sh=>{sh.uniforms.uEb=u.uEb;sh.uniforms.uPl=u.uPl;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vHo;uniform vec4 uPl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHo='+(SR?'dot(uPl.xyz,position)-uPl.w':'position.y')+';');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHo;uniform vec2 uEb;').replace('#include <clipping_planes_fragment>','if(vHo<uEb.x||vHo>uEb.y)discard;\n#include <clipping_planes_fragment>');};m.customProgramCacheKey=()=>'cadschatten'+!!SR;return m;}
export const kantenMat=(weiss,o={})=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:weiss?.80:.74,kenn:weiss?.85:.2,...o});
export const drahtMat=(art,o={})=>linienMat({farbe:FARBE.draht[art][0],rand:FARBE.draht[art][1],breite:1.5,...o});
/* Netz, das sich beim Auswählen über die feste Figur legt */
export const netzMat=weiss=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:.55,kenn:weiss?.85:.2,vor:.0022});
