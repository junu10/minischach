// Bildaufbau: HDR-Szene → Tiefenunschärfe → Glanz → Farbabstimmung
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const DEP=`uniform sampler2D tDepth;uniform vec2 uNF;uniform float uFocus,uCoc;
float weit(vec2 u){float z=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
float coc(float d){return clamp((d-uFocus)/d*uCoc,-1.,1.);}`;
export class Post{
  constructor(r){
    this.r=r;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
    this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);this.cam=new THREE.Camera();
    const M=(fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;\n'+fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o}),v=x=>({value:x});
    const D=this.D={tDepth:v(null),uNF:v(new THREE.Vector2(1,100)),uFocus:v(10),uCoc:v(0)};
    // Tiefenunschärfe in halber Auflösung: erst Farbe und Unschärfe paarweise verkleinern, dann über eine Scheibe sammeln
    this.mPre=M(`uniform sampler2D tMap;uniform vec2 uPx;${DEP}
void main(){vec3 c[4];float k[4];float b=9.;for(int i=0;i<4;i++){vec2 u=vUv+vec2(i<2?-.5:.5,i==0||i==2?-.5:.5)*uPx;c[i]=min(texture2D(tMap,u).rgb,vec3(5.));k[i]=coc(weit(u));if(abs(k[i])<abs(b))b=k[i];}
vec3 s=vec3(0.);float n=0.;for(int i=0;i<4;i++){float w=1.-smoothstep(.04,.16,abs(k[i]-b));s+=c[i]*w;n+=w;}gl_FragColor=vec4(s/max(n,.001),b);}`,{tMap:v(null),uPx:v(new THREE.Vector2()),...D});
    this.mDof=M(`uniform sampler2D tMap;uniform vec2 uPx;uniform float uMax;
void main(){vec4 z=texture2D(tMap,vUv);float cs=abs(z.a)*uMax,tot=1.;vec3 sum=z.rgb;
for(int i=1;i<56;i++){float f=float(i),r=sqrt(f/56.)*uMax,a=f*2.39996323;vec4 s=texture2D(tMap,vUv+vec2(cos(a),sin(a))*r*uPx);float ss=abs(s.a)*uMax;if(s.a>z.a)ss=min(ss,cs*1.6);
sum+=mix(sum/tot,s.rgb,smoothstep(r-1.2,r+1.2,ss));tot+=1.;}gl_FragColor=vec4(sum/tot,1.);}`,{tMap:v(null),uPx:v(new THREE.Vector2()),uMax:v(9)});
    this.mDown=M(`uniform sampler2D tMap;uniform vec2 uPx;uniform float uHell;void main(){vec3 c=texture2D(tMap,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=min(texture2D(tMap,vUv+o*uPx).rgb,vec3(12.));}c/=8.;
if(uHell>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uHell)/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`,{tMap:v(null),uPx:v(new THREE.Vector2()),uHell:v(0)});
    this.mUp=M(`uniform sampler2D tMap;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=texture2D(tMap,vUv+o*uPx*.5).rgb*2.+texture2D(tMap,vUv+(i<2?vec2(o.y,0.):vec2(0.,o.y))*uPx).rgb;}gl_FragColor=vec4(c/12.,1.);}`,{tMap:v(null),uPx:v(new THREE.Vector2())},{blending:THREE.AdditiveBlending,transparent:true});
    this.mOut=M(`uniform sampler2D tMap,tDof,tGlow;uniform float uExp,uMax,uGlow,uPunch,uVig,uFade;uniform vec2 uMid,uAsp,uHp;${DEP}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<.044?x-x*x*11.36:.022;float s=.84,p=max(c.r,max(c.g,c.b));if(p<s)return c;float d=1.-s,n=1.-d*d/(p+d-s);c*=n/p;return mix(c,vec3(n),1.-1./(.12*(p-n)+1.));}
void main(){vec3 c=texture2D(tMap,vUv).rgb;
if(uPunch>.001){vec2 d=vUv-uMid;float w=smoothstep(.05,.5,length(d*uAsp));vec3 s=c;for(int i=1;i<9;i++)s+=min(texture2D(tMap,vUv-d*uPunch*w*float(i)*.125).rgb,vec3(4.));c=s/9.;}
if(uCoc>0.){vec3 b=vec3(0.);for(int i=0;i<4;i++)b+=texture2D(tDof,vUv+vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)*uHp).rgb*.25;c=mix(c,b,smoothstep(.35,1.5,abs(coc(weit(vUv)))*uMax));}
c+=texture2D(tGlow,vUv).rgb*uGlow;c*=uExp;
c*=1.-uVig*smoothstep(.42,1.05,length((vUv-.5)*uAsp)*1.25);
c=neutral(max(c,0.));c=mix(c,c*c*(3.-2.*c),.10);
c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(c+(n-.5)/255.,1.);}`,
      {tMap:v(null),tDof:v(null),tGlow:v(null),uExp:v(1),uMax:v(9),uGlow:v(.5),uPunch:v(0),uVig:v(.3),uFade:v(0),uMid:v(new THREE.Vector2(.5,.5)),uAsp:v(new THREE.Vector2(1,1)),uHp:v(new THREE.Vector2()),...D});
    this.dofOk=this.test();
  }
  pass(m,t,clear=true){this.q.material=m;const r=this.r,a=r.autoClear;r.autoClear=clear;r.setRenderTarget(t);r.render(this.sc,this.cam);r.autoClear=a;}
  rt(w,h,o={}){return new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});}
  // Liest das Gerät Tiefenwerte richtig zurück? Falls nicht, bleibt die Tiefenunschärfe aus.
  test(){
    try{const t=new THREE.DepthTexture(4,4,THREE.UnsignedIntType),a=new THREE.WebGLRenderTarget(4,4,{samples:4,depthTexture:t,type:THREE.HalfFloatType}),b=new THREE.WebGLRenderTarget(4,4),s=new THREE.Scene(),c=new THREE.OrthographicCamera(-1,1,1,-1,0,10),m=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial());m.position.z=-2.5;s.add(m);
      const k=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).x,0.,0.,1.);}',uniforms:{t:{value:t}},depthTest:false,depthWrite:false,toneMapped:false}),r=this.r;
      r.setRenderTarget(a);r.clear();r.render(s,c);this.pass(k,b);const px=new Uint8Array(64);r.readRenderTargetPixels(b,0,0,4,4,px);r.setRenderTarget(null);a.dispose();b.dispose();t.dispose();k.dispose();m.geometry.dispose();m.material.dispose();
      return Math.abs(px[20]-64)<4;}catch(e){this.r.setRenderTarget(null);return false;}
  }
  size(w,h,{msaa,dof}){
    this.free();this.w=w;this.h=h;this.dof=dof&&this.dofOk;const o={samples:msaa,depthBuffer:true};if(this.dof)o.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
    this.main=this.rt(w,h,o);this.half=this.dof?this.rt(w/2,h/2):null;this.pre=this.dof?this.rt(w/2,h/2,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}):null;this.glow=[4,8,16,32].map(k=>this.rt(w/k,h/k));
    this.D.tDepth.value=this.dof?this.main.depthTexture:null;
  }
  free(){if(!this.main)return;if(this.main.depthTexture)this.main.depthTexture.dispose();this.main.dispose();this.half&&this.half.dispose();this.pre&&this.pre.dispose();this.glow.forEach(t=>t.dispose());this.main=null;}
  render(scene,camera,p){
    const r=this.r,u=this.mOut.uniforms;r.setRenderTarget(this.main);r.clear();r.render(scene,camera);
    const on=this.dof&&p.dof>.01;this.D.uCoc.value=on?p.dof:0;this.D.uFocus.value=p.focus||10;this.D.uNF.value.set(camera.near,camera.far);
    if(on){const a=this.mPre.uniforms,m=this.mDof.uniforms;a.tMap.value=this.main.texture;a.uPx.value.set(1/this.w,1/this.h);this.pass(this.mPre,this.pre);m.tMap.value=this.pre.texture;m.uPx.value.set(2/this.w,2/this.h);m.uMax.value=u.uMax.value=Math.max(4,this.h/2*.0125);this.pass(this.mDof,this.half);u.tDof.value=this.half.texture;u.uHp.value.set(1/this.w,1/this.h);}
    let s=this.main,k=1;for(let i=0;i<this.glow.length;i++){const m=this.mDown.uniforms;m.tMap.value=s.texture;const b=i?2:1.6;m.uPx.value.set(b*(i?.5:1)/s.width,b*(i?.5:1)/s.height);m.uHell.value=i?0:1.02;this.pass(this.mDown,this.glow[i]);s=this.glow[i];}
    for(let i=this.glow.length-1;i>0;i--){const m=this.mUp.uniforms,t=this.glow[i];m.tMap.value=t.texture;m.uPx.value.set(1/t.width,1/t.height);this.pass(this.mUp,this.glow[i-1],false);}
    u.tMap.value=this.main.texture;u.tGlow.value=this.glow[0].texture;u.uExp.value=p.exp;u.uGlow.value=p.glow;u.uPunch.value=p.punch||0;u.uVig.value=p.vig;if(p.mid)u.uMid.value.copy(p.mid);const a=this.w/this.h;u.uAsp.value.set(a>1?1:a,a>1?1/a:1);
    this.pass(this.mOut,null);
  }
}
