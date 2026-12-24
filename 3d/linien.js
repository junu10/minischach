// Linien und Drähte mit fester Breite am Bildschirm – wie in einem CAD-Programm
import * as THREE from 'three';
export const uBild={value:new THREE.Vector2(390,844)},uMaske={value:0},uPx={value:1}; // Größe des gezeichneten Ausschnitts, Kennung für die Umrisse an/aus, Gerätepunkte je Bildpunkt
const ECK=new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3);
/* arr: je Strecke sechs Zahlen (Anfang, Ende) */
export function linien(arr){
  const g=new THREE.InstancedBufferGeometry(),b=new THREE.InstancedInterleavedBuffer(arr instanceof Float32Array?arr:new Float32Array(arr),6);
  g.setAttribute('position',ECK);g.setIndex([0,1,2,0,2,3]);g.setAttribute('aA',new THREE.InterleavedBufferAttribute(b,3,0));g.setAttribute('aB',new THREE.InterleavedBufferAttribute(b,3,3));g.instanceCount=arr.length/6;return g;
}
/* Trichter: zieht die Ebene des Bretts um einen Punkt in die Tiefe. uTr: Mitte x, Mitte z, Tiefe, Drall, uTs: Neigung der Achse */
export const TRICHTER=`uniform vec4 uTr;uniform vec2 uTs;
float trG(vec2 q){float r=length(q-uTr.xy)/.38,g=max(0.,(inversesqrt(1.+r*r)-.0995)/.9005);vec2 e=smoothstep(vec2(0.),vec2(.45),3.-abs(q));return g*e.x*e.y;}
vec3 trP(vec2 q){float g=trG(q),w=uTr.w*g*g,c=cos(w),s=sin(w);vec2 p=uTr.xy+mat2(c,s,-s,c)*(q-uTr.xy)+uTs*(uTr.z*g);return vec3(p.x,-uTr.z*g,p.y);}`;
export const trG=(x,z,cx,cz)=>{const r=Math.hypot(x-cx,z-cz)/.38,s=u=>{const t=Math.min(1,Math.max(0,u/.45));return t*t*(3-2*t);};return Math.max(0,(1/Math.sqrt(1+r*r)-.0995)/.9005)*s(3-Math.abs(x))*s(3-Math.abs(z));};
// Der Draht lässt sich verdrehen und biegen: gerechnet wird ab der Stelle, an der der feste Körper aufhört
const VS=`
#ifdef TRICHTERNETZ
#define STOSS .05
#else
#define STOSS .7
#endif
attribute vec3 aA,aB;uniform vec2 uBild,uE,uBieg;uniform vec3 uForm;uniform float uB,uVor;varying float vY,vS,vQ,vK;
#ifdef WELLE
uniform vec4 uW;uniform float uH;vec3 form(vec3 p,out float k){float u=(length(p.xz-uW.xy)-uW.z)/uW.w;k=exp(-u*u);p.y+=k*uH;return p;}
#elif defined(TRICHTERNETZ)
${TRICHTER}
vec3 form(vec3 p,out float k){vec3 q=trP(p.xz);k=mix(1.,.10,smoothstep(0.,3.,-q.y));return q+.018*normalize(cross(trP(p.xz+vec2(0.,.02))-q,trP(p.xz+vec2(.02,0.))-q));}
#else
vec3 form(vec3 p,out float k){float h=max(0.,p.y-max(uE.x,0.)),a=uForm.x*h,c=cos(a),s=sin(a);p.xz=mat2(c,s,-s,c)*p.xz*(1.+uForm.y*h);p.xz+=uBieg*h*h;p.y+=(uForm.z-1.)*h;k=1.;return p;}
#endif
void main(){float ka,kb;vec4 a=modelViewMatrix*vec4(form(aA,ka),1.),b=modelViewMatrix*vec4(form(aB,kb),1.);a.xyz*=1.-uVor;b.xyz*=1.-uVor;vec4 p=projectionMatrix*a,q=projectionMatrix*b;
vec2 h=uBild*.5,d=(q.xy/q.w-p.xy/p.w)*h;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 c=position.x<.5?p:q;
c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*STOSS)*uB*.5/h*c.w;vY=mix(aA.y,aB.y,position.x);vS=position.x*l;vQ=position.y;vK=mix(ka,kb,position.x);gl_Position=c;}`;
/* rand: Farbe am Rand, dann wirkt die Linie wie ein runder Draht. kenn: Kennung der Fläche darunter (für die Umrisse),
   art: 0 durchgezogen, 1 gestrichelt, 2 Strichpunkt, misch: durchscheinend, welle: Gitter, durch das eine Welle läuft, trichter: Gitter, das zum Trichter wird */
export function linienMat({farbe,rand=farbe,breite=1,kenn=1,art=0,misch=false,vor=.0006,welle=false,trichter=null}){
  const u={uBild,uMaske,uC:{value:new THREE.Color(farbe)},uR:{value:new THREE.Color(rand)},uB:{value:breite},uVor:{value:vor},uK:{value:kenn},uE:{value:new THREE.Vector2(-99,99)},uForm:{value:new THREE.Vector3(0,0,1)},uBieg:{value:new THREE.Vector2()},uA:{value:1},uArt:{value:art}};
  if(welle)Object.assign(u,{uW:{value:new THREE.Vector4(0,0,0,1)},uH:{value:0}});
  if(trichter)Object.assign(u,trichter);
  const m=new THREE.ShaderMaterial({vertexShader:(welle?'#define WELLE\n':trichter?'#define TRICHTERNETZ\n':'')+VS,uniforms:u,
    fragmentShader:`uniform vec3 uC,uR;uniform vec2 uE;uniform float uK,uMaske,uA,uArt;varying float vY,vS,vQ,vK;
void main(){if(vY<uE.x||vY>uE.y)discard;if(uArt>.5){float s=uArt>1.5?mod(vS,17.):mod(vS,8.);if(uArt>1.5?(s>10.&&s<12.)||s>14.5:s>5.)discard;}
gl_FragColor=vec4(mix(uC,uR,smoothstep(.30,.80,abs(vQ))),${misch?'uA*vK':'mix(1.,uK,uMaske)'});\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  if(misch)Object.assign(m,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  return m;
}
export const strich=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;return m;};
/* Kanten eines Körpers mit deutlichem Knick */
export const kanten=(geo,winkel=20)=>linien(new THREE.EdgesGeometry(geo,winkel).attributes.position.array);
/* Quadratisches Gitter in der Ebene, n Maschen je Richtung, jede Linie in q Stücke geteilt */
export function gitter(r,n,q){const o=[];for(let i=0;i<=n;i++){const a=-r+2*r*i/n;for(let k=0;k<q;k++){const u=-r+2*r*k/q,v=-r+2*r*(k+1)/q;o.push(a,0,u,a,0,v,u,0,a,v,0,a);}}return linien(o);}
