// Bildaufbau: in Bewegung flott, im Stand Bild für Bild verfeinert bis zur vollen Auflösung des Handys – immer scharf
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
// Dunkelt den Grund direkt neben höheren Dingen ab: Figuren heben sich voneinander und vom Brett ab
const TIEF=n=>`uniform sampler2D tDepth;uniform vec2 uNF,uP;uniform float uAO,uSeed;
float rnd(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float weit(vec2 u){float z=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
float tief(vec2 u){if(uAO<=0.)return 1.;float d=weit(u),p=(rnd()+uSeed)*6.2831853,s=0.;for(int i=0;i<${n};i++){float r=sqrt((float(i)+.5)/${n}.),a=p+float(i)*2.39996323,e=d-weit(u+vec2(cos(a),sin(a))*r*uP/d);s+=smoothstep(.05,.34,e)*(1.-smoothstep(1.5,3.,e))*(1.-r*.5);}return 1.-uAO*min(1.,s/${n}.*1.9);}`;
export class Post{
  constructor(r){
    this.r=r;const x=r.extensions;if(!x.has('EXT_color_buffer_float')&&!x.has('EXT_color_buffer_half_float'))throw Error('hdr');
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
    this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);this.cam=new THREE.Camera();
    const M=(fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;\n'+fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o}),v=x=>({value:x}),V=()=>v(new THREE.Vector2()),PLUS={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor};
    const D=this.D={tDepth:v(null),uNF:v(new THREE.Vector2(1,100)),uP:V(),uAO:v(0),uSeed:v(0)};
    this.mAdd=M(`uniform sampler2D tMap;${TIEF(8)}
void main(){gl_FragColor=vec4(min(texture2D(tMap,vUv).rgb,vec3(6.))*tief(vUv),1.);}`,{tMap:v(null),...D},PLUS);
    this.mDown=M(`uniform sampler2D tMap;uniform vec2 uPx;uniform float uHell,uInv;void main(){vec3 c=texture2D(tMap,vUv).rgb*uInv*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=min(texture2D(tMap,vUv+o*uPx).rgb*uInv,vec3(12.));}c/=8.;
if(uHell>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uHell)/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`,{tMap:v(null),uPx:V(),uHell:v(0),uInv:v(1)});
    this.mUp=M(`uniform sampler2D tMap;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=texture2D(tMap,vUv+o*uPx*.5).rgb*2.+texture2D(tMap,vUv+(i<2?vec2(o.y,0.):vec2(0.,o.y))*uPx).rgb;}gl_FragColor=vec4(c/12.,1.);}`,{tMap:v(null),uPx:V()},PLUS);
    this.mOut=M(`uniform sampler2D tMap,tGlow;uniform float uInv,uExp,uGlow,uVig,uScharf;uniform vec2 uPx,uAsp;${TIEF(10)}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<.044?x-x*x*11.36:.022;float s=.84,p=max(c.r,max(c.g,c.b));if(p<s)return c;float d=1.-s,n=1.-d*d/(p+d-s);c*=n/p;return mix(c,vec3(n),1.-1./(.12*(p-n)+1.));}
vec3 G;float VI;vec3 ton(vec2 u,float k){vec3 c=neutral(max((texture2D(tMap,u).rgb*uInv*k+G)*VI,0.));return sqrt(max(mix(c,c*c*(3.-2.*c),.10),0.));}
void main(){VI=uExp*(1.-uVig*smoothstep(.42,1.05,length((vUv-.5)*uAsp)*1.25));G=texture2D(tGlow,vUv).rgb*uGlow;float k=tief(vUv);vec3 c=ton(vUv,k);
vec3 a=ton(vUv+vec2(uPx.x,0.),k),b=ton(vUv-vec2(uPx.x,0.),k),d=ton(vUv+vec2(0.,uPx.y),k),e=ton(vUv-vec2(0.,uPx.y),k);
c=clamp(c+(c-(a+b+d+e)*.25)*uScharf,min(c,min(min(a,b),min(d,e)))-.02,max(c,max(max(a,b),max(d,e)))+.02);c=max(c,0.);c*=c;
c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(rnd()-.5)/255.,1.);}`,
      {tMap:v(null),tGlow:v(null),uInv:v(1),uExp:v(1),uGlow:v(.2),uVig:v(.2),uScharf:v(.5),uPx:V(),uAsp:v(new THREE.Vector2(1,1)),...D});
    this.okM=this.test(4);this.okS=this.test(0);
  }
  pass(m,t,clear=true){this.q.material=m;const r=this.r,a=r.autoClear;r.autoClear=clear;r.setRenderTarget(t);r.render(this.sc,this.cam);r.autoClear=a;}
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
    this.free();this.w=w;this.h=h;const T=(a,b)=>new THREE.DepthTexture(Math.round(a),Math.round(b),THREE.UnsignedIntType),mw=w*s,mh=h*s;
    this.main=this.rt(mw,mh,{samples:msaa,depthBuffer:true,...(this.okM?{depthTexture:T(mw,mh)}:{})});
    this.one=this.rt(w,h,{depthBuffer:true,...(this.okS?{depthTexture:T(w,h)}:{})});this.acc=this.rt(w,h);
    this.glow=[4,8,16,32].map(k=>this.rt(w/k,h/k));
  }
  free(){if(!this.main)return;for(const t of[this.main,this.one,this.acc,...this.glow]){if(t.depthTexture)t.depthTexture.dispose();t.dispose();}this.main=null;}
  tiefe(t,camera,ao,seed){const D=this.D,e=camera.projectionMatrix.elements;D.tDepth.value=t.depthTexture||null;D.uAO.value=t.depthTexture?ao:0;D.uSeed.value=seed;D.uNF.value.set(camera.near,camera.far);D.uP.value.set(e[0],e[5]).multiplyScalar(.5*.19);}
  zeichne(scene,camera,t){const r=this.r;r.setRenderTarget(t);r.clear();r.render(scene,camera);}
  /* Bild in Bewegung */
  render(scene,camera,p){this.zeichne(scene,camera,this.main);this.tiefe(this.main,camera,p.ao,0);this.ende(this.main,1,p,this.main.width<this.w*.95?.75:.5);}
  /* Standbild Nummer i dazurechnen, zeige() bringt den Mittelwert auf den Schirm */
  sample(scene,camera,i,p){this.zeichne(scene,camera,this.one);this.tiefe(this.one,camera,p.ao,i*.618034);this.mAdd.uniforms.tMap.value=this.one.texture;this.pass(this.mAdd,this.acc,i===0);}
  zeige(n,p){this.D.uAO.value=0;this.ende(this.acc,1/n,p,.55);}
  ende(src,inv,p,scharf){
    const u=this.mOut.uniforms;let s=src;for(let i=0;i<this.glow.length;i++){const m=this.mDown.uniforms;m.tMap.value=s.texture;const b=i?1:1.6;m.uPx.value.set(b/s.width,b/s.height);m.uHell.value=i?0:1.04;m.uInv.value=i?1:inv;this.pass(this.mDown,this.glow[i]);s=this.glow[i];}
    for(let i=this.glow.length-1;i>0;i--){const m=this.mUp.uniforms,t=this.glow[i];m.tMap.value=t.texture;m.uPx.value.set(1/t.width,1/t.height);this.pass(this.mUp,this.glow[i-1],false);}
    u.tMap.value=src.texture;u.tGlow.value=this.glow[0].texture;u.uInv.value=inv;u.uExp.value=p.exp;u.uGlow.value=p.glow;u.uVig.value=p.vig;u.uScharf.value=scharf;u.uPx.value.set(1/src.width,1/src.height);const a=this.w/this.h;u.uAsp.value.set(a>1?1:a,a>1?1/a:1);
    this.pass(this.mOut,null);
  }
}
