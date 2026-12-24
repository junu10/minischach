// Effekte: Splitter mit Physik, Partikel, Druckwellen, Blitze, Lichtblitze
import * as THREE from 'three';
const R=(a=1,b)=>b===undefined?(Math.random()*2-1)*a:a+Math.random()*(b-a);
export const ICE=new THREE.Color(.45,1.1,2.0), FIRE=new THREE.Color(2.6,.75,.1);
const EDGE=3.3;

export class FX{
  constructor(scene,mats,uTime){
    this.scene=scene;this.uTime=uTime;this.density=1;
    /* Splitter */
    this.sh={};
    for(const k of['ice','fire']){
      const n=170,g=new THREE.TetrahedronGeometry(1,0);
      const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*(k==='ice'?1.7:1));
      g.deleteAttribute('uv');g.computeVertexNormals();
      g.setAttribute('aGlow',new THREE.BufferAttribute(new Float32Array(p.count).fill(k==='ice'?.12:.1),1));
      const m=new THREE.InstancedMesh(g,mats[k],n);m.frustumCulled=false;m.castShadow=true;
      const z=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<n;i++)m.setMatrixAt(i,z);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);
      this.sh[k]={m,i:0,n,list:[]};
    }
    /* Partikel */
    const n=this.n=1600;this.pi=0;this.alive=false;
    this.P=new Float32Array(n*3);this.C=new Float32Array(n*3);this.S=new Float32Array(n);this.L=new Float32Array(n);this.D=new Float32Array(n);this.Vel=new Float32Array(n*3);this.G=new Float32Array(n);this.S0=new Float32Array(n);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(this.P,3));g.setAttribute('color',new THREE.BufferAttribute(this.C,3));g.setAttribute('size',new THREE.BufferAttribute(this.S,1));
    this.uPx={value:600};
    this.points=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uPx:this.uPx},
      vertexShader:'attribute vec3 color;attribute float size;uniform float uPx;varying vec3 vC;void main(){vC=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*uPx/-m.z;}',
      fragmentShader:'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(vC*(a*a*.85),1.);\n#include <colorspace_fragment>\n}'}));
    this.points.frustumCulled=false;scene.add(this.points);
    /* Druckwellen */
    this.rings=[];
    for(let i=0;i<6;i++){
      const u={uT:{value:1},uC:{value:new THREE.Color()}};
      const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float uT;uniform vec3 uC;varying vec2 vU;void main(){float d=length(vU);float w=.05+.16*(1.-uT);float r=uT*.93;float a=smoothstep(r-w*2.2,r,d)*(1.-smoothstep(r,r+w*.35,d));a+=(1.-smoothstep(0.,r+.01,d))*.12;gl_FragColor=vec4(uC*a*pow(1.-uT,1.3)*1.1,1.);\n#include <colorspace_fragment>\n}'}));
      m.visible=false;m.renderOrder=4;scene.add(m);this.rings.push({m,u,t:0,d:1});
    }
    /* Lichtblitze: feste Anzahl, damit kein Shader neu gebaut wird */
    this.lights=[0,1].map(()=>{const l=new THREE.PointLight(0xffffff,0,9,1.6);scene.add(l);return{l,t:9,d:1,p:0};});
    /* Blitze */
    this.bolts=[];
    for(let i=0;i<4;i++){
      const seg=14,bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array((seg+1)*6),3));
      const idx=[];for(let j=0;j<seg;j++){const a=j*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}bg.setIndex(idx);
      const m=new THREE.Mesh(bg,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
      m.frustumCulled=false;m.visible=false;scene.add(m);this.bolts.push({m,seg,t:9,d:0});
    }
    this._o=new THREE.Object3D();this._v=new THREE.Vector3();this._a=new THREE.Vector3();this._b=new THREE.Vector3();
  }
  part(x,y,z,vx,vy,vz,col,size,life,grav=0,k=1){
    const i=this.pi;this.pi=(i+1)%this.n;const j=i*3;
    this.P[j]=x;this.P[j+1]=y;this.P[j+2]=z;this.Vel[j]=vx;this.Vel[j+1]=vy;this.Vel[j+2]=vz;
    this.D[i]=this.L[i]=life;this.S0[i]=size;this.G[i]=grav;
    this.C[j]=col.r*k;this.C[j+1]=col.g*k;this.C[j+2]=col.b*k;this.S[i]=size;this.alive=true;
  }
  burst(x,y,z,ice,n,speed=3,up=1){
    n=Math.round(n*this.density);const c=ice?ICE:FIRE;
    for(let i=0;i<n;i++){const a=Math.random()*6.283,s=Math.pow(Math.random(),.6)*speed,e=R(.1,1);
      this.part(x+Math.cos(a)*R(.05,.4),y+R(.4),z+Math.sin(a)*R(.05,.4),Math.cos(a)*s*(1-e*.5),e*s*up,Math.sin(a)*s*(1-e*.5),c,R(.035,.11),R(.4,1.3),ice?-3.5:(Math.random()<.35?1.2:-4),R(.5,1.2));}
  }
  dust(x,z,ice,n,speed){n=Math.round(n*this.density);const c=ice?ICE:FIRE;for(let i=0;i<n;i++){const a=i/n*6.283+R(.2),s=speed*R(.6,1.1);this.part(x+Math.cos(a)*.3,.06,z+Math.sin(a)*.3,Math.cos(a)*s,R(.1,.7),Math.sin(a)*s,c,R(.06,.13),R(.3,.7),-.6,.45);}}
  trail(x,y,z,ice){if(Math.random()>this.density)return;this.part(x+R(.16),y+R(0,.5),z+R(.16),R(.2),R(0,.4),R(.2),ice?ICE:FIRE,R(.05,.12),R(.35,.8),ice?-.5:.8,.7);}
  pillar(x,z,ice,n=90){n=Math.round(n*this.density);for(let i=0;i<n;i++){const a=Math.random()*6.283,r=R(.25,.5);this.part(x+Math.cos(a)*r,R(0,.5),z+Math.sin(a)*r,-Math.sin(a)*1.4,R(1.5,5),Math.cos(a)*1.4,ice?ICE:FIRE,R(.05,.14),R(.6,1.3),0,.9);}}
  ring(x,z,ice,size=1.6,dur=.6,y=.05){const r=this.rings.reduce((a,b)=>(a.m.visible?a.t/a.d:9)>(b.m.visible?b.t/b.d:9)?a:b);r.t=0;r.d=dur;r.m.position.set(x,y,z);r.m.scale.setScalar(size);r.u.uC.value.copy(ice?ICE:FIRE);r.u.uT.value=0;r.m.visible=true;}
  flash(x,y,z,ice,power=40,dur=.5){const f=this.lights.reduce((a,b)=>a.t/a.d>b.t/b.d?a:b);f.t=0;f.d=dur;f.p=power*.3;f.l.position.set(x,y,z);f.l.color.set(ice?0x7fd4ff:0xff7a26);}
  bolt(a,b,ice,dur=.28){for(let i=0;i<3;i++){const o=this.bolts[i];o.t=0;o.d=dur*(1-i*.2);o.a=a.clone();o.b=b.clone();o.w=i?.022:.05;o.j=i?.32:.17;o.m.material.color.copy(ice?ICE:FIRE).multiplyScalar(i?.8:1.6);o.m.visible=true;}}
  /* Figur in Splitter zerlegen: Startpunkte liegen auf der echten Oberfläche */
  shatter(mesh,ice,n,force,dir){
    const S=this.sh[ice?'ice':'fire'],p=mesh.geometry.attributes.position,v=this._v;n=Math.round(n*(.5+.5*this.density));
    mesh.updateWorldMatrix(true,false);const c=mesh.getWorldPosition(new THREE.Vector3());
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(p,Math.random()*p.count|0).applyMatrix4(mesh.matrixWorld);
      const h=v.y-c.y,k=R(.4,1);v.x=c.x+(v.x-c.x)*k;v.z=c.z+(v.z-c.z)*k;
      const ox=v.x-c.x,oz=v.z-c.z,l=Math.hypot(ox,oz)+.05,f=force*R(.5,1.3);
      const id=S.i;S.i=(id+1)%S.n;
      const o={id,x:v.x,y:Math.max(.05,v.y),z:v.z,vx:ox/l*f+dir.x*force*.9+R(.5),vy:R(.5,1.5)*force*(.45+h*.35),vz:oz/l*f+dir.z*force*.9+R(.5),
        rx:R(3),ry:R(3),rz:R(3),wx:R(9),wy:R(9),wz:R(9),s:R(.05,.135)*(i%7?1:1.5),t:0,life:R(1.5,3)};
      S.list=S.list.filter(q=>q.id!==id);S.list.push(o);
    }
  }
  update(dt,camera){
    const o=this._o;
    for(const k in this.sh){const S=this.sh[k];if(!S.list.length)continue;
      S.list=S.list.filter(p=>{
        p.t+=dt;p.vy-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
        const on=Math.abs(p.x)<EDGE&&Math.abs(p.z)<EDGE,fl=p.s*.6;
        if(on&&p.y<fl&&p.y>-.5&&p.vy<0){p.y=fl;p.vy*=-.34;p.vx*=.6;p.vz*=.6;p.wx*=.5;p.wy*=.5;p.wz*=.5;if(Math.abs(p.vy)<.35)p.vy=0;}
        p.rx+=p.wx*dt;p.ry+=p.wy*dt;p.rz+=p.wz*dt;
        const dead=p.t>p.life+.5||p.y<-9,s=dead?0:p.s*(p.t>p.life?1-(p.t-p.life)/.5:1);
        o.position.set(p.x,p.y,p.z);o.rotation.set(p.rx,p.ry,p.rz);o.scale.setScalar(Math.max(0,s));o.updateMatrix();S.m.setMatrixAt(p.id,o.matrix);
        return!dead;});
      S.m.instanceMatrix.needsUpdate=true;}
    if(this.alive){let any=false;const g=this.points.geometry.attributes;
      for(let i=0;i<this.n;i++){if(this.L[i]<=0){if(this.S[i])this.S[i]=0;continue;}
        any=true;this.L[i]-=dt;const j=i*3,q=Math.max(0,this.L[i]/this.D[i]),dr=Math.exp(-1.6*dt);
        this.Vel[j]*=dr;this.Vel[j+2]*=dr;this.Vel[j+1]=this.Vel[j+1]*dr+this.G[i]*dt;
        this.P[j]+=this.Vel[j]*dt;this.P[j+1]+=this.Vel[j+1]*dt;this.P[j+2]+=this.Vel[j+2]*dt;this.S[i]=this.S0[i]*Math.sqrt(q);}
      g.position.needsUpdate=g.color.needsUpdate=g.size.needsUpdate=true;this.alive=any;}
    for(const r of this.rings)if(r.m.visible){r.t+=dt;const q=r.t/r.d;if(q>=1)r.m.visible=false;else r.u.uT.value=1-Math.pow(1-q,2.2);}
    for(const f of this.lights){if(f.t<f.d){f.t+=dt;f.l.intensity=f.p*Math.pow(Math.max(0,1-f.t/f.d),1.8);}else f.l.intensity=0;}
    for(const b of this.bolts)if(b.m.visible){b.t+=dt;if(b.t>=b.d){b.m.visible=false;continue;}
      const A=b.m.geometry.attributes.position,d=this._a.subVectors(b.b,b.a),sd=this._b.copy(camera.position).sub(b.a).cross(d).normalize();
      for(let i=0;i<=b.seg;i++){const q=i/b.seg,j=(i&&i<b.seg)?b.j:0,x=b.a.x+d.x*q+R(j),y=b.a.y+d.y*q+R(j),z=b.a.z+d.z*q+R(j);
        A.setXYZ(i*2,x-sd.x*b.w,y-sd.y*b.w,z-sd.z*b.w);A.setXYZ(i*2+1,x+sd.x*b.w,y+sd.y*b.w,z+sd.z*b.w);}
      A.needsUpdate=true;}
  }
}
