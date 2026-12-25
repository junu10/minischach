// Figuren als CAD-Modelle: Volumenkörper mit Konstruktionskanten, Drahtmodell und Einzelteilen für die Explosionszeichnung
import * as THREE from 'three';
import {linien,linienMat,uMaske,uPx,DREH} from './linien.js';
export const HEIGHT={},FOOT={},uGlanz={value:new THREE.Vector2(.22,0)}; // uGlanz: Rauheit im Studio und wie stark sie gilt (Startseite)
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

/* ---------- Oberfläche: glatter, seidenmatter Kunststoff ohne Muster. Mit schnitt=true lässt sich der Körper waagrecht aufschneiden.
   Mit T (Lage je Stück: Ort und Größe, Drehung) zeichnet sie alle Bruchstücke des Königs auf einmal, innen glüht das Material (uGl) ---------- */
const WARN=new THREE.Color(FARBE.schnitt),FL=new THREE.Color(FARBE.schnittF),LAGE=T=>`attribute float aT;uniform vec4 uT[${T.value.length/4}];${DREH}`;
export function flaeche(weiss,schnitt,T){
  const F=weiss?FARBE.w:FARBE.b,u={uSel:{value:0},uEb:{value:new THREE.Vector2(-9,9)},uLa:{value:99},uHu:{value:1},uMaske,uPx,uGlanz,uWarn:{value:WARN},uFl:{value:FL},uGl:{value:0}},m=new THREE.MeshStandardMaterial({color:F.koerper,roughness:F.rauh,metalness:0,envMapIntensity:weiss?1:1.5,side:schnitt?THREE.DoubleSide:THREE.FrontSide});if(T)u.uT=T;m.userData.u=u;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aDk;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;'+LAGE(T):'')).replace('#include <begin_vertex>',(T?'vec3 transformed=dreh(tB,position)*tA.w+tA.xyz;vF=normal;':'#include <begin_vertex>')+'\nvDk=aDk;vP=position;'+(schnitt?'vAu=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;':''));
    if(T)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec4 tA=uT[int(aT)*2],tB=uT[int(aT)*2+1];vec3 objectNormal=dreh(tB,normal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#define SUCH .011\nuniform float uSel,uMaske,uLa,uHu,uPx,uGl;uniform vec2 uEb,uGlanz;uniform vec3 uWarn,uFl;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;':''))
      .replace('#include <color_fragment>','#include <color_fragment>\n'+(schnitt?'if(vP.y<uEb.x||vP.y>uEb.y)discard;\n':''))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,uGlanz.x,uGlanz.y);')
      .replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.),ao=1.-vDk;
reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.35);reflectedLight.indirectSpecular*=computeSpecularOcclusion(nv,ao,material.roughness);
totalEmissiveRadiance+=vec3(.96,.92,.14)*uSel*(${weiss?'.02+fr*.5':'.03+fr*.6'});`)
      .replace('#include <opaque_fragment>',(T?`if(vDk>.995){vec3 n=normalize(vF),t=normalize(cross(n,vec3(.31,.92,.24))),b=cross(n,t);float s=dot(vP,t+b)*7.6,w=max(fwidth(s),1e-4),h=.60+.40*clamp(geometryNormal.z,0.,1.);
outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)))*h;outgoingLight=mix(outgoingLight,uWarn*vec3(1.9,1.5,1.2)*h*h,min(1.,uGl));}
`:schnitt?`if(vDk>.995||!gl_FrontFacing){vec3 Q=vP;if(!gl_FrontFacing){float y=vAu.y>uEb.y?uEb.y:uEb.x;vec3 D=vP-vAu;Q=vAu+D*((y-vAu.y)/D.y);}
float s=(Q.x+Q.z*uHu)*8.6,w=max(fwidth(s),1e-4);outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)));}
else{float px=max(fwidth(vP.y),1e-5)*uPx;outgoingLight=mix(outgoingLight,uWarn,1.-smoothstep(1.,2.,min(uEb.y-vP.y,vP.y-uEb.x)/px));float q=(vP.y-uLa)/px;outgoingLight=mix(outgoingLight,uWarn*2.6,min(1.,exp(-q*q*.8)+.35*exp(-q*q*.05)));}
`:'')+'gl_FragColor=vec4(outgoingLight,mix(1.,'+(weiss?'.85':'.2')+',uMaske));');
  };
  m.customProgramCacheKey=()=>'cad'+weiss+schnitt+!!T;return m;
}
/* Schatten eines aufgeschnittenen Körpers und der Bruchstücke */
export function schattenMat(u,T){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:T?THREE.FrontSide:THREE.DoubleSide});m.onBeforeCompile=sh=>{
  if(T){sh.uniforms.uT=T;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+LAGE(T)).replace('#include <begin_vertex>','vec4 tA=uT[int(aT)*2],tB=uT[int(aT)*2+1];vec3 transformed=dreh(tB,position)*tA.w+tA.xyz;');return;}
  sh.uniforms.uEb=u.uEb;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vHo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHo=position.y;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHo;uniform vec2 uEb;').replace('#include <clipping_planes_fragment>','if(vHo<uEb.x||vHo>uEb.y)discard;\n#include <clipping_planes_fragment>');};m.customProgramCacheKey=()=>'cadschatten'+!!T;return m;}
export const kantenMat=(weiss,o={})=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:weiss?.80:.74,kenn:weiss?.85:.2,...o});
export const drahtMat=(art,o={})=>linienMat({farbe:FARBE.draht[art][0],rand:FARBE.draht[art][1],breite:1.5,...o});
/* Netz, das sich beim Auswählen über die feste Figur legt */
export const netzMat=weiss=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:.55,kenn:weiss?.85:.2,vor:.0022});
