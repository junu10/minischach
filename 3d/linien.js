// Linien mit fester Breite am Bildschirm und eine Normschrift aus Strichen – wie in einem CAD-Programm
import * as THREE from 'three';
export const uBild={value:new THREE.Vector2(390,844)},uMaske={value:0},uPx={value:1}; // Größe des gezeichneten Ausschnitts, Kennung für die Umrisse an/aus, Gerätepunkte je Bildpunkt
const ECK=new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3);
/* arr: je Strecke sechs Zahlen (Anfang, Ende) */
export function linien(arr){
  const g=new THREE.InstancedBufferGeometry(),b=new THREE.InstancedInterleavedBuffer(arr instanceof Float32Array?arr:new Float32Array(arr),6);
  g.setAttribute('position',ECK);g.setIndex([0,1,2,0,2,3]);g.setAttribute('aA',new THREE.InterleavedBufferAttribute(b,3,0));g.setAttribute('aB',new THREE.InterleavedBufferAttribute(b,3,3));g.instanceCount=arr.length/6;return g;
}
const VS=`attribute vec3 aA,aB;uniform vec2 uBild;uniform float uB,uVor;varying float vY,vS;
void main(){vec4 a=modelViewMatrix*vec4(aA,1.),b=modelViewMatrix*vec4(aB,1.);a.xyz*=1.-uVor;b.xyz*=1.-uVor;vec4 p=projectionMatrix*a,q=projectionMatrix*b;
vec2 h=uBild*.5,d=(q.xy/q.w-p.xy/p.w)*h;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 c=position.x<.5?p:q;
c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.7)*uB*.5/h*c.w;vY=mix(aA.y,aB.y,position.x);vS=position.x*l;gl_Position=c;}`;
/* kenn: Kennung der Fläche darunter (für die Umrisse), art: 0 durchgezogen, 1 gestrichelt, 2 Strichpunkt, misch: durchscheinend */
export function linienMat({farbe,breite=1,kenn=1,art=0,misch=false,vor=.0006,licht=1}){
  const m=new THREE.ShaderMaterial({vertexShader:VS,uniforms:{uBild,uMaske,uC:{value:new THREE.Color(farbe).multiplyScalar(licht)},uB:{value:breite},uVor:{value:vor},uK:{value:kenn},uE:{value:new THREE.Vector2(-99,99)},uA:{value:1},uArt:{value:art}},
    fragmentShader:`uniform vec3 uC;uniform vec2 uE;uniform float uK,uMaske,uA,uArt;varying float vY,vS;
void main(){if(vY<uE.x||vY>uE.y)discard;if(uArt>.5){float s=uArt>1.5?mod(vS,17.):mod(vS,8.);if(uArt>1.5?(s>10.&&s<12.)||s>14.5:s>5.)discard;}
gl_FragColor=vec4(uC,${misch?'uA':'mix(1.,uK,uMaske)'});\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  if(misch)Object.assign(m,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  return m;
}
export const strich=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;return m;};
/* Kanten eines Körpers mit deutlichem Knick */
export const kanten=(geo,winkel=20)=>linien(new THREE.EdgesGeometry(geo,winkel).attributes.position.array);

/* ---------- Normschrift: Ziffern und die Feldnamen als einfache Striche, Höhe 1 ---------- */
const bogen=(x,y,rx,ry,a,b,n=10)=>Array.from({length:n+1},(_,i)=>{const w=(a+(b-a)*i/n)*Math.PI/180;return[x+rx*Math.cos(w),y+ry*Math.sin(w)];}),rund=(x,y,rx,ry)=>bogen(x,y,rx,ry,0,360,18);
const Z={'0':[[...bogen(.29,.7,.29,.3,0,180),...bogen(.29,.3,.29,.3,180,360),[.58,.7]]],'1':[[[.08,.76],[.36,1],[.36,0]]],'2':[[...bogen(.29,.71,.28,.29,165,-35),[0,0],[.6,0]]],'3':[bogen(.28,.755,.25,.245,150,-90),bogen(.28,.26,.29,.26,90,-150)],
  '4':[[[.45,0],[.45,1],[0,.28],[.62,.28]]],'5':[[[.54,1],[.07,1],[.03,.53],...bogen(.28,.32,.3,.32,125,-145)]],'6':[rund(.29,.3,.29,.3),[[0,.3],[.04,.56],[.2,.85],[.46,1]]],'7':[[[0,1],[.6,1],[.2,0]]],'8':[rund(.29,.755,.235,.245),rund(.29,.26,.29,.26)],'9':[rund(.29,.7,.29,.3),[[.58,.7],[.54,.44],[.38,.15],[.12,0]]],
  a:[rund(.27,.31,.27,.31),[[.54,.62],[.54,0]]],b:[[[0,1],[0,0]],rund(.27,.31,.27,.31)],c:[bogen(.29,.31,.29,.31,48,312)],d:[rund(.27,.31,.27,.31),[[.54,1],[.54,0]]],e:[[[0,.31],...bogen(.29,.31,.29,.31,0,310,14)]],f:[[...bogen(.4,.78,.22,.22,70,180,6),[.18,0]],[[0,.6],[.4,.6]]],
  '×':[[[.04,.12],[.48,.56]],[[.04,.56],[.48,.12]]],'=':[[[0,.26],[.5,.26]],[[0,.48],[.5,.48]]],' ':[]};
/* Liefert Strecken [x,y,x,y] mit dem Ursprung in der Mitte unten */
export function schrift(t,h){let x=0;const o=[];for(const c of t){for(const l of Z[c]||[])for(let i=1;i<l.length;i++)o.push([l[i-1][0]+x,l[i-1][1],l[i][0]+x,l[i][1]]);x+=c===' '?.42:c==='1'?.66:.86;}const w=(x-.28)/2;return o.map(s=>[(s[0]-w)*h,s[1]*h,(s[2]-w)*h,s[3]*h]);}
