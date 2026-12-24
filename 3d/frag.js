// Zerbersten: Figur in große, dickwandige Bruchstücke ihrer echten Form zerlegen
import * as THREE from 'three';
export function buildFragments(geo,k){
  const P=geo.attributes.position.array,Nn=geo.attributes.normal.array,G=geo.attributes.aGold.array,tri=P.length/9;
  const rnd=(()=>{let s=k*7919+tri;return()=>((s=(s*16807)%2147483647)/2147483647);})();
  const cen=new Float32Array(tri*3);
  for(let t=0;t<tri;t++)for(let a=0;a<3;a++)cen[t*3+a]=(P[t*9+a]+P[t*9+3+a]+P[t*9+6+a])/3;
  // gleichmäßig verteilte Kerne (immer der am weitesten entfernte Punkt)
  const seeds=[],step=Math.max(1,tri/500|0),near=new Float32Array(tri).fill(1e9);let cur=(rnd()*tri)|0;
  for(let i=0;i<k;i++){const s=[cen[cur*3],cen[cur*3+1],cen[cur*3+2]];seeds.push(s);let far=-1;
    for(let t=0;t<tri;t+=step){const d=Math.hypot(cen[t*3]-s[0],(cen[t*3+1]-s[1])*.8,cen[t*3+2]-s[2]);if(d<near[t])near[t]=d;const q=near[t]*(.8+.4*rnd());if(q>far){far=q;cur=t;}}}
  const lists=seeds.map(()=>[]);
  for(let t=0;t<tri;t++){const x=cen[t*3],y=cen[t*3+1],z=cen[t*3+2],w=.05*Math.sin(x*31+z*17)*Math.cos(y*27-z*13);let b=0,bd=1e9;
    seeds.forEach((s,i)=>{const d=Math.hypot(x-s[0]+w,(y-s[1])*.8+w,z-s[2]);if(d<bd){bd=d;b=i;}});lists[b].push(t);}
  const out=[],key=(x,y,z)=>Math.round(x*400)+','+Math.round(y*400)+','+Math.round(z*400);
  for(const L of lists){if(L.length<4)continue;
    const p=[],n=[],g=[],edge=new Map(),c=new THREE.Vector3();
    const inner=i=>{const x=P[i],y=P[i+1],z=P[i+2],r=Math.hypot(x,z),th=Math.min(.13,r*.7+.02);return[x-Nn[i]*th,y-Nn[i+1]*th*.7,z-Nn[i+2]*th];};
    for(const t of L){const o=t*9,q=[0,3,6].map(a=>[P[o+a],P[o+a+1],P[o+a+2]]),h=[0,3,6].map(a=>inner(o+a));
      for(let a=0;a<3;a++){p.push(...q[a]);n.push(Nn[o+a*3],Nn[o+a*3+1],Nn[o+a*3+2]);g.push(G[t*3+a]);c.x+=q[a][0];c.y+=q[a][1];c.z+=q[a][2];}
      for(const a of[0,2,1]){p.push(...h[a]);n.push(-Nn[o+a*3],-Nn[o+a*3+1],-Nn[o+a*3+2]);g.push(0);}
      for(let a=0;a<3;a++){const b=(a+1)%3,A=key(...q[a]),B=key(...q[b]);if(A===B)continue;const id=A<B?A+'|'+B:B+'|'+A;if(edge.has(id))edge.set(id,null);else edge.set(id,[q[a],q[b],h[b],h[a]]);}}
    for(const e of edge.values()){if(!e)continue;const[a,b,d,f]=e,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[f[0]-a[0],f[1]-a[1],f[2]-a[2]]; // Bruchkante
      let m=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]];const l=Math.hypot(...m)||1;m=m.map(x=>x/l);
      for(const q of[a,f,b,b,f,d]){p.push(...q);n.push(...m);g.push(0);}}
    c.divideScalar(L.length*3);
    const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(p,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));o.setAttribute('aGold',new THREE.Float32BufferAttribute(g,1));
    let rad=0;for(let i=0;i<p.length;i+=9)rad=Math.max(rad,Math.hypot(p[i]-c.x,p[i+1]-c.y,p[i+2]-c.z));
    out.push({geo:o,c,rad});}
  return out;
}
