// Linien und Drähte mit fester Breite am Bildschirm – wie in einem CAD-Programm
import * as THREE from 'three';
/* Zeichnungsansicht: Zwischen uPl.z und uPl.w (gemessen entlang uPl.xy am Boden) erscheint alles als CAD-Zeichnung, an den Grenzen läuft eine Abtastlinie */
export const uPl={value:new THREE.Vector4(1,0,-99,-99)},PLAN=`uniform vec4 uPl;const vec3 KORALL=vec3(1.,.159,.100);bool plan(vec2 q){float d=dot(q,uPl.xy);return d>uPl.z&&d<uPl.w;}
vec3 planK(vec3 c,vec2 q,float px){float d=dot(q,uPl.xy),w=max(fwidth(d),1e-5)*px,e=min(abs(d-uPl.z),abs(d-uPl.w))/w;return mix(c,KORALL*1.5,min(1.,(1.-smoothstep(.8,1.8,e))+.28*exp(-e*.12)));}
`;
export const uBild={value:new THREE.Vector2(390,844)},uMaske={value:0},uPx={value:1},uSpieg={value:0},uStrich={value:1},uSL={value:new THREE.Vector3(0,1,0)}; // uStrich: Kanten an scharfen Bildschirmen feiner, uSL: Richtung zur Lichtquelle, von der Kamera aus. // uSpieg: 1, solange das Spiegelbild im Brett gezeichnet wird. Sonst: Größe des gezeichneten Ausschnitts, Kennung für die Umrisse an/aus, Gerätepunkte je Bildpunkt
const ECK=new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3);
/* arr: je Strecke sechs Zahlen (Anfang, Ende) */
export function linien(arr){
  const g=new THREE.InstancedBufferGeometry(),b=new THREE.InstancedInterleavedBuffer(arr instanceof Float32Array?arr:new Float32Array(arr),6);
  g.setAttribute('position',ECK);g.setIndex([0,1,2,0,2,3]);g.setAttribute('aA',new THREE.InterleavedBufferAttribute(b,3,0));g.setAttribute('aB',new THREE.InterleavedBufferAttribute(b,3,3));g.instanceCount=arr.length/6;return g;
}
export const DREH='vec3 dreh(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}\n'; // dreht v mit der Quaternion q
// Der Draht lässt sich verdrehen und biegen: gerechnet wird ab der Stelle, an der der feste Körper aufhört
const VS=`attribute vec3 aA,aB;uniform vec2 uBild,uE,uBieg;uniform vec3 uForm;uniform float uB,uVor;varying float vY,vS,vQ,vK;
#ifdef RO
varying vec2 vX;
#endif
#ifdef PLANNETZ
varying vec2 vW;
#endif
#ifdef LICHT
uniform float uStrich;uniform vec3 uSL;varying float vL;
#else
#define uStrich 1.
#endif
#ifdef WELLE
uniform vec4 uW;uniform float uH;vec3 form(vec3 p,out float k){float u=(length(p.xz-uW.xy)-uW.z)/uW.w;k=exp(-u*u);p.y+=k*uH;return p;}
#elif defined(BRUCH)
attribute float aT;uniform vec4 uT[BRUCH];uniform float uRi;varying float vR;${DREH}
vec3 form(vec3 p,out float k){int i=int(mod(aT,128.)+.5)*2;k=1.-smoothstep(uRi-.10,uRi,length(p-vec3(0.,1.5,0.)));return uT[i].xyz+dreh(uT[i+1],p)*uT[i].w;}
#elif defined(BAHN)
uniform vec3 uLauf;vec3 form(vec3 p,out float k){float s=float(gl_InstanceID)/uLauf.z;k=smoothstep(uLauf.x,uLauf.x+.30,s)*(1.-smoothstep(uLauf.y-.02,uLauf.y,s));return p;}
#elif defined(KUGEL)
vec3 form(vec3 p,out float k){k=.10+.90*pow(1.-abs(normalize(normalMatrix*p).z),1.6);return p;}
#else
vec3 form(vec3 p,out float k){float h=max(0.,p.y-max(uE.x,0.)),a=uForm.x*h,c=cos(a),s=sin(a);p.xz=mat2(c,s,-s,c)*p.xz*(1.+uForm.y*h);p.xz+=uBieg*h*h;p.y+=(uForm.z-1.)*h;k=1.;return p;}
#endif
void main(){float ka,kb;vec4 a=modelViewMatrix*vec4(form(aA,ka),1.),b=modelViewMatrix*vec4(form(aB,kb),1.);
#ifdef SCHWEIF
ka=0.;
#endif
#ifdef BRUCH
vR=step(127.5,aT);
#endif
a.xyz*=1.-uVor;b.xyz*=1.-uVor;vec4 p=projectionMatrix*a,q=projectionMatrix*b;
vec2 h=uBild*.5,d=(q.xy/q.w-p.xy/p.w)*h;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 c=position.x<.5?p:q;
c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.7)*uB*uStrich*.5/h*c.w;
#ifdef LICHT
vec3 o=mix(aA,aB,position.x);float w=length(o.xz)+1e-4;vL=.5+.5*dot(normalize(normalMatrix*vec3(o.x/w,.45,o.z/w)),uSL);
#endif
#ifdef RO
vX=mix(aA.xz,aB.xz,position.x);
#endif
#ifdef PLANNETZ
vW=(modelMatrix*vec4(mix(aA,aB,position.x),1.)).xz;
#endif
vY=mix(aA.y,aB.y,position.x);vS=position.x*l;vQ=position.y;vK=mix(ka,kb,position.x);gl_Position=c;}`;
/* rand: Farbe am Rand, dann wirkt die Linie wie ein runder Draht. kenn: Kennung der Fläche darunter (für die Umrisse),
   art: 0 durchgezogen, 1 gestrichelt, 2 Strichpunkt, misch: durchscheinend, plus: leuchtet und deckt nicht ab, plan: nur in der Zeichnungsansicht sichtbar, form: 'welle' Gitter, durch das eine Welle läuft,
   licht: [Farbe zum Licht hin, Farbe im Schatten], 'schweif' läuft am Anfang aus, 'kugel' am Umriss kräftiger, bruch: Kanten der Bruchstücke (Lage je Stück), Risse leuchten mit uGl und laufen bis uRi */
export function linienMat({farbe,rand=farbe,breite=1,kenn=1,art=0,misch=false,plus=false,vor=.0006,form='',bruch=null,licht=null,plan=false}){const ro=!form&&!bruch;
  const u={uBild,uMaske,uSpieg,uC:{value:new THREE.Color(farbe)},uR:{value:new THREE.Color(rand)},uB:{value:breite},uVor:{value:vor},uK:{value:kenn},uE:{value:new THREE.Vector2(-99,99)},uRo:{value:new THREE.Vector2(-1,2)},uLas:{value:0},uPl,uForm:{value:new THREE.Vector3(0,0,1)},uBieg:{value:new THREE.Vector2()},uA:{value:1},uArt:{value:art}};
  if(licht)Object.assign(u,{uStrich,uSL,uHe:{value:new THREE.Color(licht[0])},uDu:{value:new THREE.Color(licht[1])}});
  if(form==='bahn')u.uLauf={value:new THREE.Vector3(-1,0,1)}; // Ende und Spitze des sichtbaren Stücks (0 bis 1 in der Reihenfolge der Strecken), Zahl der Strecken
  if(form==='welle')Object.assign(u,{uW:{value:new THREE.Vector4(0,0,0,1)},uH:{value:0}});
  if(bruch)Object.assign(u,{uT:bruch,uRi:{value:9},uGl:{value:0},uG:{value:new THREE.Color('#ff6f59')}});
  const m=new THREE.ShaderMaterial({vertexShader:(ro?'#define RO\n':'')+(plan?'#define PLANNETZ\n':'')+(licht?'#define LICHT\n':'')+(form?'#define '+form.toUpperCase()+'\n':'')+(bruch?'#define BRUCH '+bruch.value.length/4+'\n':'')+VS,uniforms:u,
    fragmentShader:`${plan?PLAN+'varying vec2 vW;':''}${ro?'uniform vec2 uRo;uniform float uLas;varying vec2 vX;':''}uniform vec3 uC,uR;uniform vec2 uE;uniform float uK,uMaske,uSpieg,uA,uArt;varying float vY,vS,vQ,vK;${bruch?'uniform float uGl;uniform vec3 uG;varying float vR;':''}${licht?'uniform vec3 uHe,uDu;varying float vL;':''}
void main(){if(vY<uE.x||vY>uE.y)discard;${plan?'if(!plan(vW))discard;':''}${ro?'float rw=uRo.y<1.?fract(atan(vX.y,vX.x)*.15915494+.25):0.;if(uRo.y<1.&&(rw<uRo.x||rw>uRo.y))discard;':''}if(uArt>.5){float s=uArt>1.5?mod(vS,17.):mod(vS,8.);if(uArt>1.5?(s>10.&&s<12.)||s>14.5:s>5.)discard;}${bruch?'if(vR>.5&&vK<.02)discard;':''}
vec3 c=${licht?'mix(uDu,uHe,smoothstep(.12,.95,vL))':'mix(uC,uR,smoothstep(.30,.80,abs(vQ)))'};${bruch?'c=mix(c,uG*vec3(1.+uGl*2.6,1.+uGl*1.3,1.+uGl),vR*min(1.,uGl*3.));':''}${ro?'if(uRo.y<1.)c=mix(c,vec3(1.,.159,.100)*1.4,smoothstep(.09,.0,uRo.y-rw));if(uLas>0.)c=mix(c,vec3(1.,.159,.100)*1.6,uLas*smoothstep(.20,.03,uE.y-vY));':''}gl_FragColor=vec4(c,${misch||plus?'uA*vK':'mix(mix(1.,uK,uMaske),exp(-max(vY,0.)*.85),uSpieg)'});\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  if(misch||plus)Object.assign(m,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:plus?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  return m;
}
export const strich=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;return m;};
/* Kanten eines Körpers mit deutlichem Knick */
export const kanten=(geo,winkel=20)=>linien(new THREE.EdgesGeometry(geo,winkel).attributes.position.array);
/* Quadratisches Gitter in der Ebene, n Maschen je Richtung, jede Linie in q Stücke geteilt */
export function gitter(r,n,q){const o=[];for(let i=0;i<=n;i++){const a=-r+2*r*i/n;for(let k=0;k<q;k++){const u=-r+2*r*k/q,v=-r+2*r*(k+1)/q;o.push(a,0,u,a,0,v,u,0,a,v,0,a);}}return linien(o);}
/* Drahtkugel aus Dreiecken: die Druckwelle in der Luft */
export const drahtkugel=(n=3)=>kanten(new THREE.IcosahedronGeometry(1,n),.1);
