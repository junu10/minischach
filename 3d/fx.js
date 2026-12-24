// Effekte: Steinsplitter mit Physik, Marmorstaub, Funkeln, Druckwellen, Lichtblitze
import * as THREE from 'three';
const R=(a=1,b)=>b===undefined?(Math.random()*2-1)*a:a+Math.random()*(b-a);
export const GLOW=new THREE.Color(1.25,1.3,1.1);
const DUSTW=new THREE.Color(.80,.79,.75),DUSTB=new THREE.Color(.20,.205,.215),EDGE=3.22,TABLE=-.62;
export class FX{
  constructor(scene,stone){
    this.scene=scene;this.density=1;
    /* Splitter */
    this.sh={};
    for(const k of['w','b']){const n=220,g=new THREE.DodecahedronGeometry(.9,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),j=1+.35*Math.sin(x*5+y*7+z*3);p.setXYZ(i,x*j*1.15,y*j*.7,z*j*.9);}
      g.deleteAttribute('uv');g.computeVertexNormals();const m=new THREE.InstancedMesh(g,stone(k==='w'),n);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;const z=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<n;i++)m.setMatrixAt(i,z);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.visible=false;scene.add(m);this.sh[k]={m,i:0,n,list:[]};}
    /* Partikel */
    const n=this.n=1400;this.pi=0;this.alive=false;for(const[k,s]of[['P',3],['C',3],['S',1],['L',1],['D',1],['V',3],['G',1],['S0',1],['A',1],['Al',1]])this[k]=new Float32Array(n*s);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.P,3));g.setAttribute('color',new THREE.BufferAttribute(this.C,3));g.setAttribute('size',new THREE.BufferAttribute(this.S,1));g.setAttribute('al',new THREE.BufferAttribute(this.Al,1));this.uPx={value:600};
    this.points=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uPx:this.uPx},
      vertexShader:'attribute vec3 color;attribute float size,al;uniform float uPx;varying vec3 vC;varying float vA;void main(){vC=color;vA=al;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*uPx/-m.z;}',
      fragmentShader:'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);float s=a*a*(3.-2.*a)*vA;gl_FragColor=vA>0.?vec4(vC*s,s):vec4(vC*(a*a*.9),0.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));this.points.frustumCulled=false;this.points.visible=false;scene.add(this.points);
    /* Druckwellen */
    this.rings=[];for(let i=0;i<5;i++){const u={uT:{value:1},uK:{value:1}},m=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float uT,uK;varying vec2 vU;void main(){float d=length(vU),w=.05+.14*(1.-uT),r=uT*.93,a=smoothstep(r-w*2.2,r,d)*(1.-smoothstep(r,r+w*.35,d));gl_FragColor=vec4(vec3(1.,.99,.94),a*pow(1.-uT,1.2)*uK*.6);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));m.visible=false;m.renderOrder=4;scene.add(m);this.rings.push({m,u,t:0,d:1});}
    /* Lichtblitze: feste Anzahl, damit kein Shader neu gebaut wird */
    this.lights=[0,1].map(()=>{const l=new THREE.PointLight(0xfff3df,0,9,1.6);scene.add(l);return{l,t:9,d:1,p:0};});this._o=new THREE.Object3D();this._v=new THREE.Vector3();
  }
  get busy(){return this.alive||this.sh.w.list.length>0||this.sh.b.list.length>0||this.rings.some(r=>r.m.visible)||this.lights.some(l=>l.t<l.d);}
  part(x,y,z,vx,vy,vz,c,size,life,grav=0,k=1,a=0){const i=this.pi;this.pi=(i+1)%this.n;const j=i*3;this.P[j]=x;this.P[j+1]=y;this.P[j+2]=z;this.V[j]=vx;this.V[j+1]=vy;this.V[j+2]=vz;this.D[i]=this.L[i]=life;this.S0[i]=this.S[i]=size;this.G[i]=grav;this.C[j]=c.r*k;this.C[j+1]=c.g*k;this.C[j+2]=c.b*k;this.A[i]=this.Al[i]=a;this.alive=true;}
  smoke(x,y,z,white,n,speed=1.5,size=.55){n=Math.round(n*this.density);const c=white?DUSTW:DUSTB;for(let i=0;i<n;i++){const a=Math.random()*6.283,s=speed*Math.random();this.part(x+R(.2),y+R(.25),z+R(.2),Math.cos(a)*s,R(.1,.9),Math.sin(a)*s,c,R(.5,1)*size,R(.6,1.5),.15,R(.85,1.1),R(.20,.42));}}
  spark(x,y,z,white,n,speed=3){n=Math.round(n*this.density);const c=white?DUSTW:DUSTB;for(let i=0;i<n;i++){const a=Math.random()*6.283,s=Math.pow(Math.random(),.6)*speed,e=R(.1,1);this.part(x+R(.2),y+R(.3),z+R(.2),Math.cos(a)*s*(1-e*.5),e*s,Math.sin(a)*s*(1-e*.5),c,R(.03,.075),R(.5,1.3),-5.5,R(.8,1.25),.95);}}
  dust(x,z,white,n,speed){n=Math.round(n*this.density);for(let i=0;i<n;i++){const a=i/n*6.283+R(.2),s=speed*R(.6,1.1);this.part(x+Math.cos(a)*.34,.05,z+Math.sin(a)*.34,Math.cos(a)*s,R(.05,.3),Math.sin(a)*s,DUSTW,R(.16,.32),R(.35,.8),.1,.9,.15);}}
  trail(x,y,z){if(Math.random()>this.density)return;this.part(x+R(.2),y+R(0,.9),z+R(.2),R(.15),R(-.1,.25),R(.15),GLOW,R(.03,.07),R(.3,.7),-.4,.8);}
  pillar(x,z,n=90){n=Math.round(n*this.density);for(let i=0;i<n;i++){const a=Math.random()*6.283,r=R(.25,.55);this.part(x+Math.cos(a)*r,R(0,.5),z+Math.sin(a)*r,-Math.sin(a)*1.6,R(1.2,4),Math.cos(a)*1.6,GLOW,R(.03,.08),R(.7,1.5),0,.9);}}
  ring(x,z,size=1.6,dur=.6,y=.03,k=1){const r=this.rings.reduce((a,b)=>(a.m.visible?a.t/a.d:9)>(b.m.visible?b.t/b.d:9)?a:b);r.t=0;r.d=dur;r.m.position.set(x,y,z);r.m.scale.setScalar(size);r.u.uK.value=k;r.u.uT.value=0;r.m.visible=true;}
  flash(x,y,z,power=8,dur=.5){const f=this.lights.reduce((a,b)=>a.t/a.d>b.t/b.d?a:b);f.t=0;f.d=dur;f.p=power;f.l.position.set(x,y,z);}
  shatter(mesh,white,n,force,dir){
    const S=this.sh[white?'w':'b'],p=mesh.geometry.attributes.position,v=this._v,c=new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);n=Math.round(n*(.5+.5*this.density));
    for(let i=0;i<n;i++){v.fromBufferAttribute(p,Math.random()*p.count|0).applyMatrix4(mesh.matrixWorld);const h=v.y-c.y,k=R(.4,1);v.x=c.x+(v.x-c.x)*k;v.z=c.z+(v.z-c.z)*k;const ox=v.x-c.x,oz=v.z-c.z,l=Math.hypot(ox,oz)+.05,f=force*R(.5,1.3),id=S.i;S.i=(id+1)%S.n;
      const o={id,x:v.x,y:Math.max(.05,v.y),z:v.z,vx:ox/l*f+dir.x*force*.9+R(.5),vy:R(.5,1.5)*force*(.45+h*.35),vz:oz/l*f+dir.z*force*.9+R(.5),rx:R(3),ry:R(3),rz:R(3),wx:R(9),wy:R(9),wz:R(9),s:R(.022,.06)*(i%6?1:1.6),t:0,life:R(1.4,3)};S.list=S.list.filter(q=>q.id!==id);S.list.push(o);}
    S.m.visible=true;
  }
  clear(){for(const k in this.sh)for(const p of this.sh[k].list)p.life=0;}
  update(dt){
    const o=this._o;
    for(const k in this.sh){const S=this.sh[k];if(!S.list.length)continue;
      S.list=S.list.filter(p=>{p.t+=dt;p.vy-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const on=Math.abs(p.x)<EDGE&&Math.abs(p.z)<EDGE,fl=(on?0:TABLE)+p.s*.55;
        if(p.y<fl&&p.vy<0&&(!on||p.y>-.4)){p.y=fl;p.vy*=-.34;p.vx*=.6;p.vz*=.6;p.wx*=.5;p.wy*=.5;p.wz*=.5;if(Math.abs(p.vy)<.35)p.vy=0;}
        p.rx+=p.wx*dt;p.ry+=p.wy*dt;p.rz+=p.wz*dt;const dead=p.t>p.life+.5||p.y<-9,s=dead?0:p.s*(p.t>p.life?1-(p.t-p.life)/.5:1);o.position.set(p.x,p.y,p.z);o.rotation.set(p.rx,p.ry,p.rz);o.scale.setScalar(Math.max(0,s));o.updateMatrix();S.m.setMatrixAt(p.id,o.matrix);return!dead;});
      S.m.instanceMatrix.needsUpdate=true;if(!S.list.length)S.m.visible=false;}
    if(this.alive){let any=false;const g=this.points.geometry.attributes;
      for(let i=0;i<this.n;i++){if(this.L[i]<=0){if(this.S[i])this.S[i]=0;continue;}any=true;this.L[i]-=dt;const j=i*3,q=Math.max(0,this.L[i]/this.D[i]),dr=Math.exp(-1.6*dt);
        this.V[j]*=dr;this.V[j+2]*=dr;this.V[j+1]=this.V[j+1]*dr+this.G[i]*dt;this.P[j]+=this.V[j]*dt;this.P[j+1]+=this.V[j+1]*dt;this.P[j+2]+=this.V[j+2]*dt;if(this.A[i]){this.S[i]=this.G[i]>0?this.S0[i]*(1.7-q*1.1):this.S0[i];this.Al[i]=this.A[i]*Math.min(1,q*1.5);}else this.S[i]=this.S0[i]*Math.sqrt(q);}
      g.position.needsUpdate=g.color.needsUpdate=g.size.needsUpdate=g.al.needsUpdate=true;this.alive=this.points.visible=any;}
    for(const r of this.rings)if(r.m.visible){r.t+=dt;const q=r.t/r.d;if(q>=1)r.m.visible=false;else r.u.uT.value=1-Math.pow(1-q,2.2);}
    for(const f of this.lights){if(f.t<f.d){f.t+=dt;f.l.intensity=f.p*Math.pow(Math.max(0,1-f.t/f.d),1.8);}else f.l.intensity=0;}
  }
}
