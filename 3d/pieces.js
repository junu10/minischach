// Figuren als CAD-Modelle: Volumenkörper mit Konstruktionskanten, Drahtmodell und Einzelteilen für die Explosionszeichnung
import * as THREE from 'three';
import {linien,linienMat,uMaske,uPx,uSpieg,uPl,PLAN,DREH} from './linien.js';
export const HEIGHT={},FOOT={};
/* Den Glanz rechnen Figuren und Brett selbst (Klarlack), der eingebaute entfällt */
export const OHNEGLANZ=THREE.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\([^;]*\)/,'vec3(0.)');
/* Bei steiler Kamera lehnen sich die Figuren zurück, damit man sie von vorne sieht. Licht, Schatten und Spiegelungen werden so gerechnet, wie es aussieht:
   als stünden sie aufrecht. uAuf dreht dafür zurück, uSchub setzt den Fuß wieder aufs Brett. uSchM: Welt nach Schattenbild der Sonne */
export const uAuf={value:new THREE.Matrix3()},uSchub={value:new THREE.Vector3()},uSchM={value:new THREE.Matrix4()},uGrund={value:new THREE.Color('#00463c')},EINS={value:1},FIGN=7,uHb={value:3}; // uHb: halbe Breite der Spielfläche in Feldern
// w: Ort in der Welt, M: Lage der Figur. Mit uKipp = 0 (umgefallen, fliegt) bleibt alles, wie es ist
const AUFRECHT='uniform mat3 uAuf;uniform vec3 uSchub;uniform float uKipp;vec3 aufrecht(vec3 w,mat4 M){if(uKipp<.5)return w;vec3 b=M[3].xyz;return b+uSchub*length(M[1].xyz)+uAuf*(w-b);}\n';
export const FARBE={w:{koerper:'#e8e5dd',kante:'#2f403b',rauh:.34,f0:.065,lack:2.3,sonne:1.44,um:.64},b:{koerper:'#262c30',kante:'#a9bcb6',rauh:.34,f0:.07,lack:1.5,sonne:1.1,um:.9},schnitt:'#ff6f59',schnittF:'#ffe6da',achse:'#e6f5c8',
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
  const n=A.info.boden[0].length,d=new Uint8Array(n*A.info.boden.length*4);A.info.boden.forEach((r,y)=>r.forEach((v,x)=>{const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v*255;d[i+3]=255;}));
  const ao=new THREE.DataTexture(d,n,A.info.boden.length);ao.minFilter=ao.magFilter=THREE.LinearFilter;ao.needsUpdate=true;
  return{voll,kante,draht,teile,ao,row:t=>A.info.fig.findIndex(f=>f.t===t)};
}

/* ---------- Oberfläche: glatter, seidenmatter Kunststoff ohne Muster. Mit schnitt=true lässt sich der Körper waagrecht aufschneiden.
   Mit T (Lage je Stück: Ort und Größe, Drehung) zeichnet sie alle Bruchstücke des Königs auf einmal, innen glüht das Material (uGl) ---------- */
const WARN=new THREE.Color(FARBE.schnitt),FL=new THREE.Color(FARBE.schnittF),LAGE=T=>`attribute float aT;uniform vec4 uT[${T.value.length/4}];${DREH}`;
/* Lack: Unterhalb des Horizonts spiegeln sich Felder, Rahmen und Tisch samt Schatten, dicht am Fuß wird es dunkel. Darüber spiegelt sich das Studio */
const LACK=`
varying vec3 vW;varying float vT;uniform mat4 uSchM;uniform vec4 uFig[${FIGN}];uniform int uFigN;uniform vec3 uGrund;uniform float uHb;
/* Die nächsten Nachbarn (uFig: Ort x und z, Höhe, 1 = weiß), vereinfacht als gedrehte Körper. Spiegelstrahl von P in Richtung R: rgb = Farbe, a = Deckung. ao: wie viel Licht sie wegnehmen, bis t = Weg bis zum Treffer */
vec4 nachbar(vec3 P,vec3 R,vec3 N,vec3 L,out float ao,inout float t){vec4 f=vec4(0.);ao=0.;float a=max(dot(R.xz,R.xz),1e-4);
for(int i=0;i<${FIGN};i++){if(i>=uFigN)break;vec4 q=uFig[i];vec2 d=q.xy-P.xz;float D=max(length(d),.2);ao+=clamp((q.z-P.y)*1.6+.25,0.,1.)*max(0.,dot(N.xz,d)/D+.25)*min(.5,.085/(D*D));
float b=dot(d,R.xz)/a;if(b<=0.||b>t)continue;float u=(P.y+R.y*b)/q.z,w=.012+.03*b;vec2 k=d-R.xz*b;float e=length(k);if(u<-.05||u>1.05||e>.38+w)continue;float r=(.17+.19*exp(-u*u*22.)+.085*exp(-(u-.80)*(u-.80)*38.))*smoothstep(1.04,.93,u);
float g=smoothstep(r+w,r-w,e);if(g>.02){t=b;float h=sqrt(max(r*r-e*e,0.));vec2 n=normalize(-k-normalize(R.xz)*h+1e-4);float l=.34+.66*max(0.,dot(normalize(vec3(n.x,.35,n.y)),L));f=vec4(q.w>.5?vec3(.80,.78,.73)*l:vec3(.022,.026,.029)*(1.+2.*l),g);}}
return f;}
vec3 grund(vec3 P,vec3 R,float auf){float t=max(P.y+(1.-auf)*.62,0.)/max(-R.y,.04);vec2 h=P.xz+R.xz*t;float w=.02+t*.10;vec3 gr=uGrund*(.55+.65*smoothstep(6.,1.5,length(h)));if(auf<.5)return gr*smoothstep(-.05,.5,t);
vec2 q=smoothstep(.5-w,.5+w,abs(fract((h+uHb-3.)*.5+.25)-.5)*2.);float a=max(abs(h.x),abs(h.y)),sch=1.;vec3 c=mix(vec3(.87,.69,.46),vec3(.46,.245,.125),mix(q.x,1.-q.x,q.y));c=mix(c,vec3(.147,.07,.024),smoothstep(uHb-w,uHb+w,a));
#ifdef USE_SHADOWMAP
#if NUM_DIR_LIGHT_SHADOWS > 0
vec4 s=uSchM*vec4(h.x,0.,h.y,1.);if(a<uHb+.2&&s.x>0.&&s.y>0.&&s.x<1.&&s.y<1.)sch=mix(.42,1.,step(s.z-.004,unpackRGBAToDepth(texture2D(directionalShadowMap[0],s.xy))));
#endif
#endif
c=mix(vec3(dot(c,vec3(.25,.65,.10))),c,SATT);return mix(c*.92*sch,gr,smoothstep(uHb+.23-w,uHb+.23+w,a))*smoothstep(-.05,.45,t);}
`;
export function flaeche(weiss,schnitt,T){
  const F=weiss?FARBE.w:FARBE.b,u={uSel:{value:0},uEb:{value:new THREE.Vector2(-9,9)},uRo:{value:1},uPl,uLa:{value:99},uHu:{value:1},uMaske,uPx,uSpieg,uAuf,uSchub,uKipp:{value:T?0:1},uSchM,uGrund,uHb,uFig:{value:new Float32Array(FIGN*4)},uFigN:{value:0},uWarn:{value:WARN},uFl:{value:FL},uGl:{value:0}},m=new THREE.MeshStandardMaterial({color:F.koerper,roughness:F.rauh,metalness:0,envMapIntensity:weiss?1:1.5,side:schnitt?THREE.DoubleSide:THREE.FrontSide});if(T)u.uT=T;m.userData.u=u;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aDk;varying float vDk;varying vec3 vP,vW;varying float vT;'+AUFRECHT+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;'+LAGE(T):'')).replace('#include <begin_vertex>',(T?'vec3 transformed=dreh(tB,position)*tA.w+tA.xyz;vF=normal;':'#include <begin_vertex>')+'\nvDk=aDk;vP=position;'+(schnitt?'vAu=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;':''));
    sh.vertexShader=sh.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nmat3 AUF=uKipp>.5?uAuf:mat3(1.);transformedNormal=mat3(viewMatrix)*(AUF*inverseTransformDirection(transformedNormal,viewMatrix));')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec3 w=(modelMatrix*vec4(transformed,1.)).xyz;vW=aufrecht(w,modelMatrix);vT=step(modelMatrix[3].y,-.3);vViewPosition=mat3(viewMatrix)*(AUF*(cameraPosition-w));\n#if defined(USE_ENVMAP)||defined(USE_SHADOWMAP)\nworldPosition.xyz=vW;\n#endif\n}');
    if(T)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','vec4 tA=uT[int(aT)*2],tB=uT[int(aT)*2+1];vec3 objectNormal=dreh(tB,normal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#define SUCH .011\nuniform float uSel,uMaske,uLa,uHu,uPx,uGl,uSpieg,uRo;'+PLAN+'uniform vec2 uEb;uniform vec3 uWarn,uFl;varying float vDk;varying vec3 vP;'+(schnitt?'varying vec3 vAu;':'')+(T?'varying vec3 vF;':'')).replace('#include <clipping_planes_pars_fragment>','#include <clipping_planes_pars_fragment>\n#define SATT '+(weiss?'1.':'.55')+LACK)
      
      .replace('#include <color_fragment>','#include <color_fragment>\n'+(schnitt?'if(vP.y<uEb.x||vP.y>uEb.y)discard;\nfloat rw=uRo<1.?fract(atan(vP.z,vP.x)*.15915494+.25):0.;if(rw>uRo)discard;\n':''))
      .replace('#include <lights_fragment_maps>',OHNEGLANZ).replace('#include <aomap_fragment>',`float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),fr=pow(1.-nv,3.),ao=1.-vDk;reflectedLight.directDiffuse*=${F.sonne.toFixed(2)};reflectedLight.indirectDiffuse*=${F.um.toFixed(2)}*vec3(.97,1.,1.05);
reflectedLight.directDiffuse*=mix(1.,ao,.35);reflectedLight.indirectDiffuse*=1.-.34*fr;
#ifdef USE_ENVMAP
if(uSpieg<.5){vec3 R=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix),Nw=inverseTransformDirection(geometryNormal,viewMatrix),P=vW;float auf=1.-step(.5,vT);
float unten=smoothstep(.35,-.75,Nw.y)*auf*exp(-max(P.y,0.)*.8);reflectedLight.indirectDiffuse*=ao*mix(vec3(1.),vec3(1.35,.98,.66),unten);
vec3 ob=mix(textureCubeUV(envMap,envMapRotation*R,.09).rgb*envMapIntensity,iblIrradiance*.3183,.35),un=grund(P,R,auf);
float na=0.,nt=R.y<-.02?max(P.y,0.)/-R.y:99.;vec4 nf=auf>.5?nachbar(P,R,Nw,normalize(vec3(-.47,.84,.32)),na,nt):vec4(0.);reflectedLight.indirectDiffuse*=1.-min(.55,na);
reflectedLight.indirectSpecular=mix(mix(un,ob,smoothstep(-.06,.05,R.y)),nf.rgb,nf.a)*(${F.f0}+${(1-F.f0).toFixed(3)}*pow(1.-nv,5.))*mix(ao,1.,.25)*${F.lack.toFixed(2)};
}else
#endif
reflectedLight.indirectDiffuse*=ao;
totalEmissiveRadiance+=vec3(.96,.92,.14)*uSel*(${weiss?'.02+fr*.5':'.03+fr*.6'});`)
      .replace('#include <opaque_fragment>',`if(plan(vW.xz)&&uSpieg<.5)outgoingLight=${weiss?'vec3(.80,.88,.70)':'uGrund*.20'}*(.80+.24*clamp(geometryNormal.z,0.,1.))+uSel*vec3(.10,.10,.0);
outgoingLight=planK(outgoingLight,vW.xz,uPx);
`+(T?`if(vDk>.995){vec3 n=normalize(vF),t=normalize(cross(n,vec3(.31,.92,.24))),b=cross(n,t);float s=dot(vP,t+b)*7.6,w=max(fwidth(s),1e-4),h=.60+.40*clamp(geometryNormal.z,0.,1.);
outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)))*h;outgoingLight=mix(outgoingLight,uWarn*vec3(1.9,1.5,1.2)*h*h,min(1.,uGl));}
`:schnitt?`if(vDk>.995||!gl_FrontFacing){vec3 Q=vP;if(!gl_FrontFacing){float y=vAu.y>uEb.y?uEb.y:uEb.x;vec3 D=vP-vAu;Q=vAu+D*((y-vAu.y)/D.y);}
if(uRo<1.&&!gl_FrontFacing){vec3 D=vP-vAu;float tb=2.;for(int i=0;i<2;i++){float a=((i==0?0.:uRo)-.25)*6.2831853;vec2 e=vec2(cos(a),sin(a)),n=vec2(-e.y,e.x);float t=-dot(n,vAu.xz)/dot(n,D.xz);vec3 q=vAu+D*t;if(t>0.&&t<1.02&&t<tb&&dot(q.xz,e)>-.01){tb=t;Q=vec3(dot(q.xz,e),0.,q.y);}}}
float s=(Q.x+Q.z*uHu)*8.6,w=max(fwidth(s),1e-4);outgoingLight=mix(uFl*.92,uWarn,1.-smoothstep(.17-w*.5,.17+w*.5,abs(fract(s)-.5)));}
else{if(uRo<1.){float rp=max(length(vec2(dFdx(vP.x),dFdy(vP.x)))+length(vec2(dFdx(vP.z),dFdy(vP.z))),1e-5)*uPx*.6;outgoingLight=mix(outgoingLight,uWarn*1.6,1.-smoothstep(1.2,2.4,(uRo-rw)*6.2831853*length(vP.xz)/rp));}float px=max(fwidth(vP.y),1e-5)*uPx;outgoingLight=mix(outgoingLight,uWarn,1.-smoothstep(1.,2.,min(uEb.y-vP.y,vP.y-uEb.x)/px));float q=(vP.y-uLa)/px;outgoingLight=mix(outgoingLight,uWarn*2.6,min(1.,exp(-q*q*.8)+.35*exp(-q*q*.05)));}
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
export const kantenMat=(weiss,o={})=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,licht:weiss?['#1d2a25','#080f0d']:['#eaf5f1','#71857f'],breite:weiss?1.12:.99,kenn:weiss?.85:.2,...o});
export const drahtMat=(art,o={})=>linienMat({farbe:FARBE.draht[art][0],rand:FARBE.draht[art][1],breite:1.5,...o});
/* Netz, das sich beim Auswählen über die feste Figur legt */
/* Netz der Zeichnungsansicht: liegt über jeder Figur, sichtbar nur innerhalb der Zeichnung */
export const planMat=weiss=>linienMat({farbe:weiss?'#3d5a50':'#8fb5a6',breite:.5,kenn:weiss?.85:.2,vor:.0022,plan:true});
export const netzMat=weiss=>linienMat({farbe:weiss?FARBE.w.kante:FARBE.b.kante,breite:.55,kenn:weiss?.85:.2,vor:.0022});
