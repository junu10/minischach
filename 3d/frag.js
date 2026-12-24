// Zerbersten: eine Figur wie echten Stein in massive Brocken schneiden, mit geschlossenen, welligen Bruchflächen
import * as THREE from 'three';
// Leicht verbogener Raum: gerade Schnitte werden darin zu unregelmäßigen Bruchkanten
const W=(x,y,z)=>[x+.045*Math.sin(y*11+z*7+1.3)+.018*Math.sin(y*24-x*17+.7),y+.05*Math.sin(x*10-z*9+2.1)+.02*Math.sin(z*22+x*19+1.9),z+.045*Math.sin(y*12-x*8+4.2)+.018*Math.sin(x*22+y*18+3.1)];
const key=v=>Math.round(v[0]*2e4)+','+Math.round(v[1]*2e4)+','+Math.round(v[2]*2e4);
function mix(a,b,t){const o=new Array(11);for(let i=0;i<11;i++)o[i]=a[i]+(b[i]-a[i])*t;return o;}
function grad(v,n){const e=.004,f=(x,y,z)=>{const w=W(x,y,z);return w[0]*n[0]+w[1]*n[1]+w[2]*n[2];},x=v[3],y=v[4],z=v[5],g=[f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)],l=Math.hypot(...g)||1;return[g[0]/l,g[1]/l,g[2]/l];}
/* Alles jenseits der Ebene n·w=d abschneiden und die Schnittfläche schließen */
function cut(T,n,d){
  const out=[],seg=new Map(),list=[];
  for(const t of T){
    const s=[0,1,2].map(i=>t[i][0]*n[0]+t[i][1]*n[1]+t[i][2]*n[2]-d),c=(s[0]<=0)+(s[1]<=0)+(s[2]<=0);
    if(c===3){out.push(t);continue;}if(!c)continue;
    const poly=[];let E,R;
    for(let i=0;i<3;i++){const j=(i+1)%3,a=t[i],b=t[j];if(s[i]<=0)poly.push(a);
      if((s[i]<=0)!==(s[j]<=0)){const q=s[i]<=0?mix(a,b,s[i]/(s[i]-s[j])):mix(b,a,s[j]/(s[j]-s[i]));poly.push(q);if(s[i]<=0)E=q;else R=q;}}
    for(let i=1;i<poly.length-1;i++)out.push([poly[0],poly[i],poly[i+1],t[3]]);
    const kr=key(R),g={a:R,b:E,kb:key(E),u:false};if(kr===g.kb)continue;list.push(g);const l=seg.get(kr);l?l.push(g):seg.set(kr,[g]);
  }
  if(!list.length)return out;
  // Schnittkanten zu Ringen verketten
  let u=Math.abs(n[1])<.9?[-n[2],0,n[0]]:[0,n[2],-n[1]];const ul=Math.hypot(...u);u=u.map(x=>x/ul);const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],pos=[],neg=[];
  for(const g of list){if(g.u)continue;const L=[];let q=g;while(q&&!q.u){q.u=true;L.push(q.a);const nx=seg.get(q.kb);const e=q.b;q=nx&&nx.find(x=>!x.u);if(!q)L.push(e);}
    if(L.length>3&&key(L[0])===key(L[L.length-1]))L.pop();if(L.length<3)continue;
    const c=L.map(p=>new THREE.Vector2(p[0]*u[0]+p[1]*u[1]+p[2]*u[2],p[0]*v[0]+p[1]*v[1]+p[2]*v[2])),A=THREE.ShapeUtils.area(c);if(Math.abs(A)<1e-5)continue;(A>0?pos:neg).push({L,c,A});}
  const inside=(p,c)=>{let r=false;for(let i=0,j=c.length-1;i<c.length;j=i++)if((c[i].y>p.y)!==(c[j].y>p.y)&&p.x<(c[j].x-c[i].x)*(p.y-c[i].y)/(c[j].y-c[i].y)+c[i].x)r=!r;return r;};
  for(const o of pos){const h=neg.filter(q=>-q.A<o.A&&inside(q.c[0],o.c)),X=[...o.L,...h.flatMap(q=>q.L)].map(p=>[...p.slice(0,6),...grad(p,n),0,0]),C=[...o.c,...h.flatMap(q=>q.c)];
    let F=[];try{F=THREE.ShapeUtils.triangulateShape(o.c.slice(),h.map(q=>q.c.slice()));}catch(e){}
    for(const[a,b,c]of F){const w=(C[b].x-C[a].x)*(C[c].y-C[a].y)-(C[b].y-C[a].y)*(C[c].x-C[a].x);out.push(w>0?[X[a],X[b],X[c],1]:[X[a],X[c],X[b],1]);}}
  return out;
}
/* Liefert nach jedem fertigen Brocken kurz die Kontrolle zurück, damit beim Vorbereiten nichts ruckelt */
export function* brechen(geo,k){
  const P=geo.attributes.position.array,M=geo.attributes.normal.array,U=geo.attributes.uv.array,I=geo.index.array;
  let s=k*7919+I.length;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
  const V=[];for(let i=0;i<P.length/3;i++){const a=P[i*3],b=P[i*3+1],c=P[i*3+2];V.push([...W(a,b,c),a,b,c,M[i*3],M[i*3+1],M[i*3+2],U[i*2],U[i*2+1]]);}
  const all=[];for(let t=0;t<I.length;t+=3)all.push([V[I[t]],V[I[t+1]],V[I[t+2]],0]);
  // Kerne im Inneren verteilen: möglichst weit auseinander, aber ungleich, damit große und kleine Brocken entstehen
  const cand=[];for(let i=0;i<260;i++){const v=V[(rnd()*V.length)|0],f=.25+.7*rnd();cand.push([v[0]*f,v[1],v[2]*f]);}
  const seeds=[cand[0]];while(seeds.length<k){let best=-1,bc;for(const c of cand){let m=9;for(const q of seeds)m=Math.min(m,Math.hypot(c[0]-q[0],(c[1]-q[1])*.8,c[2]-q[2]));m*=.55+.45*rnd();if(m>best){best=m;bc=c;}}seeds.push(bc);}
  const out=[];
  for(const a of seeds){let T=all;
    for(const b of seeds.filter(q=>q!==a).sort((x,y)=>Math.hypot(x[0]-a[0],x[1]-a[1],x[2]-a[2])-Math.hypot(y[0]-a[0],y[1]-a[1],y[2]-a[2]))){
      const n=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...n);if(l<1e-6)continue;for(let i=0;i<3;i++)n[i]/=l;T=cut(T,n,((a[0]+b[0])*n[0]+(a[1]+b[1])*n[1]+(a[2]+b[2])*n[2])/2);if(!T.length)break;}
    if(T.length<4)continue;
    const m=T.length*9,p=new Float32Array(m),nn=new Float32Array(m),uv=new Float32Array(T.length*6),q=new Uint8Array(T.length*3),c=new THREE.Vector3();let i=0;
    for(const t of T)for(let j=0;j<3;j++,i++){const v=t[j];p.set([v[3],v[4],v[5]],i*3);nn.set([v[6],v[7],v[8]],i*3);uv.set([v[9],v[10]],i*2);q[i]=t[3];c.x+=v[3];c.y+=v[4];c.z+=v[5];}
    c.divideScalar(i);let rad=0;for(let j=0;j<p.length;j+=3)rad=Math.max(rad,Math.hypot(p[j]-c.x,p[j+1]-c.y,p[j+2]-c.z));if(rad<.05)continue;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aIn',new THREE.BufferAttribute(q,1));out.push({geo:g,c,rad});yield;}
  return out;
}
