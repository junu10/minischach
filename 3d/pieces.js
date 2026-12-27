// Figuren als CAD-Modelle: Volumenkörper mit Konstruktionskanten, Drahtmodell und Einzelteilen für die Explosionszeichnung
import * as THREE from 'three';
import {linien,linienMat,uMaske,uPx,uSpieg,DREH} from './linien.js';
export const HEIGHT={},FOOT={};
/* Den Glanz rechnen Figuren und Brett selbst (Klarlack), der eingebaute entfällt */
export const OHNEGLANZ=THREE.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\([^;]*\)/,'vec3(0.)');
/* Bei steiler Kamera lehnen sich die Figuren zurück, damit man sie von vorne sieht. Licht, Schatten und Spiegelungen werden so gerechnet, wie es aussieht:
   als stünden sie aufrecht. uAuf dreht dafür zurück, uSchub setzt den Fuß wieder aufs Brett. uSchM: Welt nach Schattenbild der Sonne */
export const uAuf={value:new THREE.Matrix3()},uSchub={value:new THREE.Vector3()},uSchM={value:new THREE.Matrix4()},uGrund={value:new THREE.Color('#00463c')},EINS={value:1};
// w: Ort in der Welt, M: Lage der Figur. Mit uKipp = 0 (umgefallen, fliegt) bleibt alles, wie es ist
const AUFRECHT='uniform mat3 uAuf;uniform vec3 uSchub;uniform float uKipp;vec3 aufrecht(vec3 w,mat4 M){if(uKipp<.5)return w;vec3 b=M[3].xyz;return b+uSchub*length(M[1].xyz)+uAuf*(w-b);}\n';
export const FARBE={w:{koerper:'#e8e5dd',kante:'#2f403b',rauh:.34,f0:.065,lack:2.3,sonne:1.2,um:.84},b:{koerper:'#262c30',kante:'#a9bcb6',rauh:.34,f0:.07,lack:1.5,sonne:1,um:1},schnitt:'#ff6f59',schnittF:'#ffe6da',achse:'#e6f5c8',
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
/* Lack: Unterhalb des Horizonts spiegeln sich Felder, Rahmen und Tisch samt Schatten, dicht am Fuß wird es dunkel. Darüber spiegelt sich das Studio */
const LACK=`
varying vec3 vW;varying float vT;uniform mat4 uSchM;uniform vec3 uGrund;
vec3 grund(vec3 P,vec3 R,float auf){float t=max(P.y+(1.-auf)*.62,0.)/max(-R.y,.04);vec2 h=P.xz+R.xz*t;float w=.02+t*.10;vec3 gr=uGrund*(.55+.65*smoothstep(6.,1.5,length(h)));if(auf<.5)return gr*smoothstep(-.05,.5,t);
vec2 q=smoothstep(.5-w,.5+w,abs(fract(h*.5+.25)-.5)*2.);float a=max(abs(h.x),abs(h.y)),sch=1.;vec3 c=mix(vec3(.87,.69,.46),vec3(.46,.245,.125),mix(q.x,1.-q.x,q.y));c=mix(c,vec3(.147,.07,.024),smoothstep(3.-w,3.+w,a));
#ifdef USE_SHADOWMAP
#if NUM_DIR_LIGHT_SHADOWS > 0
vec4 s=uSchM*vec4(h.x,0.,h.y,1.);if(a<3.2&&s.x>0.&&s.y>0.&&s.x<1.&&s.y<1.)sch=mix(.42,1.,step(s.z-.004,unpackRGBAToDepth(texture2D(directionalShadowMap[0],s.xy))));
#endif
#endif
c=mix(vec3(dot(c,vec3(.25,.65,.10))),c,SATT);return mix(c*.92*sch,gr,smoothstep(3.23-w,3.23+w,a))*smoothstep(-.05,.45,t);}
`;
export function flaeche(weiss,schnitt,T){
  const F=weiss?FARBE.w:FARBE.b,u={uSel:{value:0},uEb:{value:new THREE.Vector2(-9,9)},uLa:{value:99},uHu:{value:1},uMaske,uPx,uSpieg,uAuf,uSchub,uKipp:{value:T?0:1},uSchM,uGrund,uWarn:{value:WARN},uFl:{value:FL},uGl:{value:0}},m=new THREE.MeshStandardMaterial({color:F.koerper,roughness:F.rauh,metalness:0,envMapIntensity:weiss?1:1.5,side:schnitt?THREE.DoubleSide:THREE.FrontSide});if(T)u.uT=T;m.userData.u=u;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aDk;varying float vDk;varying vec3 vP,vW;varying float vT;'+AUFRECHT+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;'+LAGE(T):'')).replace('#include <begin_vertex>',(T?'vec3 transformed=dreh(tB,position)*tA.w+tA.xyz;vF=normal;':'#include <begin_vertex>')+'\nvDk=aDk;vP=position;'+(schnitt?'vAu=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;':''));
    sh.vertexShader=sh.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nmat3 AUF=uKipp>.5?uAuf:mat3(1.);transformedNormal=mat3(viewMatrix)*(AUF*inverseTransformDirection(transformedNormal,viewMatrix));')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec3 w=(modelMatrix*vec4(transformed,1.)).xyz;vW=aufrecht(w,modelMatrix);vT=step(modelMatrix[3].y,-.3);vViewPosition=mat3(viewMatrix)*(AUF*(cameraPosition-w));\n#if defined(USE_ENVMAP)||defined(USE_SHADOWMAP)\nworldPosition.xyz=vW;\n#endif\n}');
    if(T)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec4 tA=uT[int(aT)*2],tB=uT[int(aT)*2+1];vec3 objectNormal=dreh(tB,normal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#define SUCH .011\nuniform float uSel,uMaske,uLa,uHu,uPx,uGl,uSpieg;uniform vec2 uEb;uniform vec3 uWarn,uFl;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;':'')).replace('#include <clipping_planes_pars_fragment>','#include <clipping_planes_pars_fragment>\n#define SATT '+(weiss?'1.':'.55')+LACK)
      
      .replace('#include <color_fragment>','#include <color_fragment>\n'+(schnitt?'if(vP.y<uEb.x||vP.y>uEb.y)discard;\n':''))
      .replace('#include <lights_fragment_maps>',OHNEGLANZ).replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.),ao=1.-vDk;reflectedLight.directDiffuse*=${F.sonne.toFixed(2)};reflectedLight.indirectDiffuse*=${F.um.toFixed(2)}*vec3(.97,1.,1.05);
reflectedLight.directDiffuse*=mix(1.,ao,.35);
#ifdef USE_ENVMAP
if(uSpieg<.5){vec3 R=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix),Nw=inverseTransformDirection(geometryNormal,viewMatrix),P=vW;float auf=1.-step(.5,vT);
float unten=smoothstep(.35,-.75,Nw.y)*auf*exp(-max(P.y,0.)*.8);reflectedLight.indirectDiffuse*=ao*mix(vec3(1.),vec3(1.35,.98,.66),unten);
vec3 ob=mix(textureCubeUV(envMap,envMapRotation*R,.09).rgb*envMapIntensity,iblIrradiance*.3183,.35),un=grund(P,R,auf);
reflectedLight.indirectSpecular=mix(un,ob,smoothstep(-.06,.05,R.y))*(${F.f0}+${(1-F.f0).toFixed(3)}*pow(1.-nv,5.))*mix(ao,1.,.25)*${F.lack.toFixed(2)};
}else
#endif
reflectedLight.indirectDiffuse*=ao;
totalEmissiveRadiance+=vec3(.96,.92,.14)*uSel*(${weiss?'.02+fr*.5':'.03+fr*.6'});`)
      .replace('#include <opaque_fragment>',(T?`if(vDk>.995){vec3 n=normalize(vF),t=normalize(cross(n,vec3(.31,.92,.24))),b=cross(n,t);float s=dot(vP,t+b)*7.6,w=max(fwidth(s),1e-4),h=.60+.40*clamp(geometryNormal.z,0.,1.);
outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)))*h;outgoingLight=mix(outgoingLight,uWarn*vec3(1.9,1.5,1.2)*h*h,min(1.,uGl));}
`:schnitt?`if(vDk>.995||!gl_FrontFacing){vec3 Q=vP;if(!gl_FrontFacing){float y=vAu.y>uEb.y?uEb.y:uEb.x;vec3 D=vP-vAu;Q=vAu+D*((y-vAu.y)/D.y);}
float s=(Q.x+Q.z*uHu)*8.6,w=max(fwidth(s),1e-4);outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)));}
else{float px=max(fwidth(vP.y),1e-5)*uPx;outgoingLight=mix(outgoingLight,uWarn,1.-smoothstep(1.,2.,min(uEb.y-vP.y,vP.y-uEb.x)/px));float q=(vP.y-uLa)/px;outgoingLight=mix(outgoingLight,uWarn*2.6,min(1.,exp(-q*q*.8)+.35*exp(-q*q*.05)));}
`:'')+'gl_FragColor=vec4(outgoingLight,mix(mix(1.,'+(weiss?'.85':'.2')+',uMaske),exp(-max(vP.y,0.)*.85),uSpieg));');
  };
  m.customProgramCacheKey=()=>'cad'+weiss+schnitt+!!T;return m;
}
/* Schattenbild einer Figur (u: aufgeschnitten) und der Bruchstücke (T) */
export function schattenMat(u,T){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:u?THREE.DoubleSide:THREE.FrontSide});m.onBeforeCompile=sh=>{
  if(T){sh.uniforms.uT=T;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+LAGE(T)).replace('#include <begin_vertex>','vec4 tA=uT[int(aT)*2],tB=uT[int(aT)*2+1];vec3 transformed=dreh(tB,position)*tA.w+tA.xyz;');return;}
  Object.assign(sh.uniforms,{uAuf,uSchub,uKipp:u?u.uKipp:EINS});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vHo;'+AUFRECHT).replace('#include <begin_vertex>','#include <begin_vertex>\nvHo=position.y;')
    .replace('#include <project_vertex>','vec4 mvPosition=viewMatrix*vec4(aufrecht((modelMatrix*vec4(transformed,1.)).xyz,modelMatrix),1.);gl_Position=projectionMatrix*mvPosition;');
  if(u){sh.uniforms.uEb=u.uEb;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHo;uniform vec2 uEb;').replace('#include <clipping_planes_fragment>','if(vHo<uEb.x||vHo>uEb.y)discard;\n#include <clipping_planes_fragment>');}};m.customProgramCacheKey=()=>'cadschatten'+!!T+!!u;return m;}
export const kantenMat=(weiss,o={})=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,licht:weiss?['#26332e','#0c1512']:['#e3efeb','#4c5b57'],breite:weiss?.94:.82,kenn:weiss?.85:.2,...o});
export const drahtMat=(art,o={})=>linienMat({farbe:FARBE.draht[art][0],rand:FARBE.draht[art][1],breite:1.5,...o});
/* Netz, das sich beim Auswählen über die feste Figur legt */
export const netzMat=weiss=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:.55,kenn:weiss?.85:.2,vor:.0022});
