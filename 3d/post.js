// Bildaufbau: in Bewegung flott, im Stand Bild für Bild verfeinert bis zur vollen Auflösung des Handys – immer scharf
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
// Dunkelt den Grund direkt neben höheren Dingen ab und zieht die Umrisse der Figuren als Linie nach: hell auf Schwarz, dunkel auf Weiß
const TIEF=n=>`uniform sampler2D tDepth;uniform vec2 uNF,uP,uKp;uniform float uAO,uSeed,uKon;uniform vec2 uSS;
float rnd(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float streu(){return uSeed<.5?rnd():fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);}
float weit(vec2 u){float z=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
vec3 form(vec2 u,vec4 m){vec3 c=m.rgb;if(uAO<=0.)return c;float d=weit(u),p=streu()*6.2831853,s=0.,v=0.,q=uSeed,h=.5;for(int i=0;i<6;i++){v+=h*mod(q,2.);q=floor(q*.5);h*=.5;}if(uSeed<.5)v=.5; // uSeed: Nummer des Durchgangs, zusammen füllen sie eine Scheibe gleichmäßig
for(int i=0;i<${n};i++){float r=sqrt((float(i)+v)/${n}.),a=p+(float(i)+uSeed*${n}.)*2.39996323,e=d-weit(u+vec2(cos(a),sin(a))*r*uP/d);s+=smoothstep(.05,.34,e)*(1.-smoothstep(1.5,3.,e))*(1.-r*.5);}c*=1.-uAO*min(1.,s/${n}.*1.9);
bool sw=m.a<.4,we=m.a>.75&&m.a<.95;if(sw||we){float k=0.;vec2 g=vec2(0.);for(int i=0;i<8;i++){float a=p+(float(i)+v)*.7853982;vec2 w=vec2(cos(a),sin(a));float e=smoothstep(.030,.13,weit(u+w*uKp)-d);k+=e;g+=w*e;}k=min(1.,k*.27)*uKon;float l=.5+.5*dot(g/max(length(g),1e-4),uSS);l*=l;c=mix(c,sw?mix(vec3(.105,.140,.128),vec3(.56,.68,.64),l):mix(vec3(.022,.040,.034),vec3(.060,.075,.066),l),k*(sw?.82:.86));}
return c;}`;
export class Post{
  constructor(r){
    this.r=r;const x=r.extensions;if(!x.has('EXT_color_buffer_float')&&!x.has('EXT_color_buffer_half_float'))throw Error('hdr');
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
    this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);this.cam=new THREE.Camera();
    const M=(fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;\n'+fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o}),v=x=>({value:x}),V=()=>v(new THREE.Vector2()),PLUS={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor};
    const D=this.D={tDepth:v(null),uNF:v(new THREE.Vector2(1,100)),uP:V(),uKp:V(),uAO:v(0),uSeed:v(0),uKon:v(1),uSS:V()};
    this.mAdd=M(`uniform sampler2D tMap;${TIEF(8)}
void main(){vec4 m=texture2D(tMap,vUv);m.rgb=min(m.rgb,vec3(6.));gl_FragColor=vec4(form(vUv,m),1.);}`,{tMap:v(null),...D},PLUS);
    this.mDown=M(`uniform sampler2D tMap;uniform vec2 uPx;uniform float uHell,uAcc;vec3 M(vec2 u){vec4 t=texture2D(tMap,u);return uAcc>0.?t.rgb/max(t.a,1.):t.rgb;}void main(){vec3 c=M(vUv)*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=min(M(vUv+o*uPx),vec3(12.));}c/=8.;
if(uHell>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uHell)/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`,{tMap:v(null),uPx:V(),uHell:v(0),uAcc:v(0)});
    this.mUp=M(`uniform sampler2D tMap;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=texture2D(tMap,vUv+o*uPx*.5).rgb*2.+texture2D(tMap,vUv+(i<2?vec2(o.y,0.):vec2(0.,o.y))*uPx).rgb;}gl_FragColor=vec4(c/12.,1.);}`,{tMap:v(null),uPx:V()},PLUS);
    // Spiegelbild weichzeichnen, Farbe mal Deckkraft
    this.mWeich=M(`uniform sampler2D tMap;uniform vec2 uPx;void main(){vec4 c=vec4(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec4 t=texture2D(tMap,vUv+vec2(float(i),float(j))*uPx*1.2);c+=vec4(min(t.rgb,vec3(1.1))*t.a,t.a)*(i==0?2.:1.)*(j==0?2.:1.);}gl_FragColor=c/16.;}`,{tMap:v(null),uPx:V()});
    /* uSpot: Scheinwerfer von oben (x, z, Radius, wie dunkel es ringsum wird), uKn: Feuerball aus Licht (Ort, Stärke), uRing: Druckwelle, die das Bild verzerrt (Mitte, Radius, Stärke), uNeg: Negativbild beim Treffer */
    this.mOut=M(`uniform sampler2D tMap,tGlow;uniform float uAcc,uExp,uGlow,uVig,uScharf,uSeit,uTf,uNeg;uniform vec2 uPx,uAsp;uniform vec4 uSpot,uKn,uRing,uPr;uniform vec3 uSs;uniform mat4 uWelt;${TIEF(10)}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<.044?x-x*x*11.36:.022;float s=.84,p=max(c.r,max(c.g,c.b));if(p<s)return c;float d=1.-s,n=1.-d*d/(p+d-s);c*=n/p;return mix(c,vec3(n),1.-1./(.12*(p-n)+1.));}
vec2 U;vec3 G,VI;vec3 ton(vec3 h){vec3 c=neutral(max((h+G)*VI,0.));return sqrt(max(mix(c,c*c*(3.-2.*c),.10),0.));}vec4 M(vec2 u){vec4 t=texture2D(tMap,u);return uAcc>0.?vec4(t.rgb/max(t.a,1.),1.):t;}vec3 hol(vec2 o){return M(U+o).rgb;}
void main(){U=vUv;vec2 rv=vec2(0.);if(uRing.w>0.){vec2 v=(vUv-uRing.xy)*vec2(uSeit,1.);float r=length(v),b=.035+.13*uRing.z,q=(r-uRing.z)/b;rv=v/max(r,1e-4)/vec2(uSeit,1.)*q*exp(-q*q)*uRing.w*b*smoothstep(0.,.08,r);U=clamp(vUv-rv,0.,1.);}
VI=vec3(uExp*(1.-uVig*smoothstep(.42,1.05,length((vUv-.5)*uAsp)*1.25)));vec3 plus=vec3(0.);float lit=1.;
if(uSpot.w+uKn.w>0.){vec3 kn=vec3(0.);if(uTf>.5){vec3 o=uWelt[3].xyz,w=(uWelt*vec4(((U*2.-1.)+uPr.zw)*uPr.xy*weit(U),-weit(U),1.)).xyz,d=w-o,q=w-uKn.xyz;lit=1.-smoothstep(uSpot.z*.74,uSpot.z*1.42,length(w.xz-uSpot.xy)/max(1.-w.y*.13,.2));
  float t=clamp(dot(uSpot.xy-o.xz,d.xz)/max(dot(d.xz,d.xz),1e-4),0.,1.),y=o.y+d.y*t,R=uSpot.z*max(1.-y*.13,.15),a=length(o.xz+d.xz*t-uSpot.xy)/R;plus=vec3(.80,1.,.93)*uSpot.w*.055*exp(-a*a*2.2)*smoothstep(-.1,1.3,y);
  t=clamp(dot(uKn.xyz-o,d)/max(dot(d,d),1e-4),0.,1.);vec3 e=o+d*t-uKn.xyz;kn=uKn.w*vec3(1.,.50,.34)/(1.+dot(q,q)*1.7);plus+=vec3(1.,.36,.24)*uKn.w*.16*exp(-dot(e,e)*3.4);}
 else{float l=length((vUv-uSs.xy)*vec2(uSeit,1.12));lit=1.-smoothstep(uSs.z*.55,uSs.z*1.45,l);kn=uKn.w*vec3(.5,.25,.17)*exp(-l*l*14.);plus=vec3(1.,.36,.24)*uKn.w*.14*exp(-l*l*20.);}
 VI*=1.-uSpot.w*(1.-lit)+kn;}
G=texture2D(tGlow,U).rgb*uGlow;vec4 m=M(U);if(uRing.w>0.){m.r=M(U-rv*.10).r;m.b=M(U+rv*.10).b;}vec3 f=form(U,m),dz=f-m.rgb,c=ton(f);
vec3 a=ton(max(hol(vec2(uPx.x,0.))+dz,0.)),b=ton(max(hol(-vec2(uPx.x,0.))+dz,0.)),d=ton(max(hol(vec2(0.,uPx.y))+dz,0.)),e=ton(max(hol(-vec2(0.,uPx.y))+dz,0.));
c=clamp(c+(c-(a+b+d+e)*.25)*uScharf,min(c,min(min(a,b),min(d,e)))-.02,max(c,max(max(a,b),max(d,e)))+.02);c=max(c,0.);c*=c;c+=plus*(1.-c);
if(uNeg>0.){bool fig=m.a<.4||(m.a>.75&&m.a<.95);c=mix(c,fig?vec3(.018,.010,.010):mix(vec3(.86,.15,.085),vec3(1.,.80,.66),lit*lit),uNeg);}
c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(rnd()-.5)/255.,1.);}`,
      {tMap:v(null),tGlow:v(null),uAcc:v(0),uExp:v(1),uGlow:v(.2),uVig:v(.2),uScharf:v(.5),uPx:V(),uAsp:v(new THREE.Vector2(1,1)),uSeit:v(1),uTf:v(0),uNeg:v(0),uSpot:v(new THREE.Vector4()),uKn:v(new THREE.Vector4()),uRing:v(new THREE.Vector4()),uPr:v(new THREE.Vector4()),uSs:v(new THREE.Vector3(.5,.5,1)),uWelt:v(new THREE.Matrix4()),...D});
    this.okM=this.test(4);this.okS=this.test(0);
  }
  pass(m,t,clear=true){this.q.material=m;const r=this.r,a=r.autoClear;r.autoClear=clear;r.setRenderTarget(t);r.render(this.sc,this.cam);r.autoClear=a;}
  weich(a,b){const u=this.mWeich.uniforms;u.tMap.value=a.texture;u.uPx.value.set(1/a.width,1/a.height);this.pass(this.mWeich,b);}
  rt(w,h,o={}){return new THREE.WebGLRenderTarget(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)),{type:THREE.HalfFloatType,depthBuffer:false,...o});}
  // Liest das Gerät Tiefenwerte richtig zurück? Falls nicht, entfällt nur die Abdunklung.
  test(n){
    try{const t=new THREE.DepthTexture(4,4,THREE.UnsignedIntType),a=new THREE.WebGLRenderTarget(4,4,{samples:n,depthTexture:t,type:THREE.HalfFloatType}),b=new THREE.WebGLRenderTarget(4,4),s=new THREE.Scene(),c=new THREE.OrthographicCamera(-1,1,1,-1,0,10),m=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial());m.position.z=-2.5;s.add(m);
      const k=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).x,0.,0.,1.);}',uniforms:{t:{value:t}},depthTest:false,depthWrite:false,toneMapped:false}),r=this.r;
      r.setRenderTarget(a);r.clear();r.render(s,c);this.pass(k,b);const px=new Uint8Array(64);r.readRenderTargetPixels(b,0,0,4,4,px);r.setRenderTarget(null);a.dispose();b.dispose();t.dispose();k.dispose();m.geometry.dispose();m.material.dispose();
      return Math.abs(px[20]-64)<4;}catch(e){this.r.setRenderTarget(null);return false;}
  }
  /* w,h: volle Bildgröße, s: Anteil davon in Bewegung */
  size(w,h,{s,msaa}){
    this.voll=false;this.free();this.w=w;this.h=h;const T=(a,b)=>new THREE.DepthTexture(Math.round(a),Math.round(b),THREE.UnsignedIntType),mw=w*s,mh=h*s;
    this.main=this.rt(mw,mh,{samples:msaa,depthBuffer:true,...(this.okM?{depthTexture:T(mw,mh)}:{})});
    this.one=this.rt(w,h,{depthBuffer:true,...(this.okS?{depthTexture:T(w,h)}:{})});this.acc=this.rt(w,h);
    this.glow=[4,8,16,32].map(k=>this.rt(w/k,h/k));
  }
  free(){if(!this.main)return;for(const t of[this.main,this.one,this.acc,...this.glow]){if(t.depthTexture)t.depthTexture.dispose();t.dispose();}this.main=null;}
  tiefe(t,camera,p,seed){const D=this.D;D.tDepth.value=t.depthTexture||null;D.uAO.value=t.depthTexture?p.ao:0;D.uSeed.value=seed;D.uNF.value.set(camera.near,camera.far);D.uP.value.set(p.pr[0],p.pr[1]).multiplyScalar(.5*.19);D.uKon.value=p.kon;D.uKp.value.set(p.px[0],p.px[1]).multiplyScalar(1.05*p.strich);D.uSS.value.copy(p.ss);}
  zeichne(scene,camera,t){const r=this.r;r.setRenderTarget(t);r.clear();r.render(scene,camera);}
  /* Bild in Bewegung */
  render(scene,camera,p){this.voll=false;this.zeichne(scene,camera,this.main);this.tiefe(this.main,camera,p,0);this.ende(this.main,0,p,this.main.width<this.w*.95?.75:.5);}
  /* Ein Teilbild dazurechnen. R: Ausschnitt [x,y,b,h] in Bildpunkten (von unten gezählt) oder null fürs ganze Bild, neu: vorher leeren */
  sample(scene,camera,i,p,R,neu){
    const a=this.one,b=this.acc,r=this.r;if(R){a.viewport.set(...R);a.scissor.set(...R);b.scissor.set(...R);}a.scissorTest=b.scissorTest=!!R;
    this.zeichne(scene,camera,a);this.tiefe(a,camera,p,i%63+1);this.mAdd.uniforms.tMap.value=a.texture;if(neu){r.setRenderTarget(b);r.clear();}this.pass(this.mAdd,b,false);
    if(R){a.viewport.set(0,0,a.width,a.height);a.scissorTest=b.scissorTest=false;}
  }
  /* Fertig gemitteltes Bild auf die Leinwand. L: nur diese Ausschnitte haben sich geändert – geht nur, wenn dort schon das ganze Bild steht (voll) */
  zeige(p,L){this.D.uAO.value=0;this.ende(this.acc,1,p,.55,this.voll?L:null);this.voll=true;}
  ende(src,acc,p,scharf,L){
    const u=this.mOut.uniforms;let s=src;for(let i=0;i<this.glow.length;i++){const m=this.mDown.uniforms;m.tMap.value=s.texture;const b=i?1:1.6;m.uPx.value.set(b/s.width,b/s.height);m.uHell.value=i?0:1.04;m.uAcc.value=i?0:acc;this.pass(this.mDown,this.glow[i]);s=this.glow[i];}
    for(let i=this.glow.length-1;i>0;i--){const m=this.mUp.uniforms,t=this.glow[i];m.tMap.value=t.texture;m.uPx.value.set(1/t.width,1/t.height);this.pass(this.mUp,this.glow[i-1],false);}
    u.tMap.value=src.texture;u.tGlow.value=this.glow[0].texture;u.uAcc.value=acc;u.uExp.value=p.exp;u.uGlow.value=p.glow;u.uVig.value=p.vig;u.uScharf.value=scharf;u.uPx.value.set(1/src.width,1/src.height);const a=this.w/this.h;u.uAsp.value.set(a>1?1:a,a>1?1/a:1);u.uSeit.value=a;
    const e=p.effekt;u.uTf.value=acc||!this.D.tDepth.value?0:1;u.uNeg.value=e?e.neg:0;if(e){u.uSpot.value.set(...e.spot);u.uSs.value.set(...e.schirm);u.uKn.value.set(...e.knall);u.uRing.value.set(...e.ring);u.uPr.value.set(...e.lin);u.uWelt.value.copy(e.welt);}else u.uSpot.value.w=u.uKn.value.w=u.uRing.value.w=0;
    if(!L){this.pass(this.mOut,null);return;}
    const r=this.r,k=r.getPixelRatio();r.setScissorTest(true);for(const[x,y,w,h]of L){r.setScissor(Math.max(0,x-3)/k,Math.max(0,y-3)/k,(w+6)/k,(h+6)/k);this.pass(this.mOut,null,false);}r.setScissorTest(false);
  }
}
