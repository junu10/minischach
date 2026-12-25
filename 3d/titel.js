// Schriftzug „MINI 6×6“ als CAD-Körper: feste Zeichen mit Fase, dazu Kanten und Drahtnetz wie bei den Figuren
import * as THREE from 'three';
import {linien} from './linien.js';
import {ZEICHEN,PLATTE,MASS} from './schrift.js';
export {PLATTE,MASS};
const FASE=.028,KNICK=Math.cos(.56);
/* Körper aus den Umrissen: Vorder- und Rückseite, Seitenwände und Fasen. Runde Wände bekommen weiche, Ecken harte Übergänge */
function form(z){
  const P=[],N=[],D=[],ke=[],dr=[],t=z.t/2,R=z.r.map(r=>{const o=[];for(let i=0;i<r.length;i+=3)o.push({x:r[i]/1000,y:r[i+1]/1000,d:r[i+2]/9*.72});return o;});
  const ecke=(x,y,h,nx,ny,nz,d)=>{P.push(x,y,h);N.push(nx,ny,nz);D.push(d*255);},drei=(a,b,c)=>{ecke(...a);ecke(...b);ecke(...c);},vier=(a,b,c,d)=>{drei(a,b,c);drei(a,c,d);};
  for(const r of R){const n=r.length;
    r.forEach((p,i)=>{const q=r[(i+1)%n],l=Math.hypot(q.x-p.x,q.y-p.y)||1;p.nx=(q.y-p.y)/l;p.ny=(p.x-q.x)/l;p.l=l;}); // Richtung nach außen
    r.forEach((p,i)=>{const v=r[(i+n-1)%n],c=v.nx*p.nx+v.ny*p.ny;p.eck=c<KNICK;const k=1/(1+Math.max(c,-.6));p.mx=(v.nx+p.nx)*k;p.my=(v.ny+p.ny)*k;const m=Math.hypot(v.nx+p.nx,v.ny+p.ny)||1;p.wx=(v.nx+p.nx)/m;p.wy=(v.ny+p.ny)/m;});
    r.forEach((p,i)=>{const q=r[(i+1)%n],a=p.eck?[p.nx,p.ny]:[p.wx,p.wy],b=q.eck?[p.nx,p.ny]:[q.wx,q.wy],W=.7071,f=FASE;
      const px=p.x-p.mx*f,py=p.y-p.my*f,qx=q.x-q.mx*f,qy=q.y-q.my*f;
      vier([p.x,p.y,t-f,...a,0,p.d*.55],[p.x,p.y,f-t,...a,0,p.d],[q.x,q.y,f-t,...b,0,q.d],[q.x,q.y,t-f,...b,0,q.d*.55]);
      vier([px,py,t,a[0]*W,a[1]*W,W,p.d*.2],[p.x,p.y,t-f,a[0]*W,a[1]*W,W,p.d*.4],[q.x,q.y,t-f,b[0]*W,b[1]*W,W,q.d*.4],[qx,qy,t,b[0]*W,b[1]*W,W,q.d*.2]);
      vier([p.x,p.y,f-t,a[0]*W,a[1]*W,-W,p.d],[px,py,-t,a[0]*W,a[1]*W,-W,p.d],[qx,qy,-t,b[0]*W,b[1]*W,-W,q.d],[q.x,q.y,f-t,b[0]*W,b[1]*W,-W,q.d]);
      ke.push(p.x,p.y,t-f,q.x,q.y,t-f,p.x,p.y,f-t,q.x,q.y,f-t);if(p.eck)ke.push(p.x,p.y,t-f,p.x,p.y,f-t);dr.push(p.x,p.y,t,q.x,q.y,t,p.x,p.y,-t,q.x,q.y,-t);});
    // Streben von vorne nach hinten: an jeder Ecke und dazwischen gleichmäßig verteilt
    let weg=0;r.forEach((p,i)=>{const q=r[(i+1)%n];if(p.eck){dr.push(p.x,p.y,t,p.x,p.y,-t);weg=0;}for(let s=.26-weg;s<p.l;s+=.26){const k=s/p.l,x=p.x+(q.x-p.x)*k,y=p.y+(q.y-p.y)*k;dr.push(x,y,t,x,y,-t);}weg=(weg+p.l)%.26;});}
  // Netz auf Vorder- und Rückseite: waagrechte und senkrechte Linien im Abstand einer halben Masche des Tischrasters
  const netz=(quer)=>{const g=quer?z.h:z.b,a0=quer?0:-z.b/2,m=Math.max(2,Math.round(g/.25));for(let i=1;i<m;i++){const w=a0+g*i/m,S=[];for(const r of R)r.forEach((p,j)=>{const q=r[(j+1)%r.length],a=quer?p.y:p.x,b=quer?q.y:q.x;if((a<=w)!==(b<=w)){const k=(w-a)/(b-a);S.push(quer?p.x+(q.x-p.x)*k:p.y+(q.y-p.y)*k);}});S.sort((a,b)=>a-b);for(let j=0;j+1<S.length;j+=2)for(const h of[t,-t])quer?dr.push(S[j],w,h,S[j+1],w,h):dr.push(w,S[j],h,w,S[j+1],h);}};netz(true);netz(false);
  // Deckflächen
  const alle=R.flat(),V=R.map(r=>r.map(p=>new THREE.Vector2(p.x-p.mx*FASE,p.y-p.my*FASE)));for(const F of THREE.ShapeUtils.triangulateShape(V[0],V.slice(1))){let[a,b,c]=F.map(i=>({x:alle[i].x-alle[i].mx*FASE,y:alle[i].y-alle[i].my*FASE}));if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<0)[b,c]=[c,b];
    drei([a.x,a.y,t,0,0,1,0],[b.x,b.y,t,0,0,1,0],[c.x,c.y,t,0,0,1,0]);drei([a.x,a.y,-t,0,0,-1,0],[c.x,c.y,-t,0,0,-1,0],[b.x,b.y,-t,0,0,-1,0]);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(N),3));g.setAttribute('aDk',new THREE.BufferAttribute(Uint8Array.from(D),1,true));
  g.boundingBox=new THREE.Box3(new THREE.Vector3(-z.b/2,0,-t),new THREE.Vector3(z.b/2,z.h,t));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,z.h/2,0),z.h+z.b);
  const k=linien(ke),d=linien(dr);k.boundingSphere=d.boundingSphere=g.boundingSphere;return{voll:g,kante:k,draht:d,x:z.x,y:z.y,h:z.h,b:z.b,t:z.t};
}
export const zeichen=()=>ZEICHEN.map(form);
