// Kleine Starrkörper-Rechnung für umfallende Figuren und Bruchstücke: Schwerkraft, Aufprall, Reibung, Rollen – auf dem Brett, am Tisch und untereinander
const G=17,H=1/240,kreuz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mal=(M,v)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[3]*v[0]+M[4]*v[1]+M[5]*v[2],M[6]*v[0]+M[7]*v[1]+M[8]*v[2]];
const drehM=q=>{const[x,y,z,w]=q;return[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];};
const umkehr=m=>{const[a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,D=1/(a*A+b*B+c*C);return[A*D,(c*h-b*i)*D,(b*f-c*e)*D,B*D,(a*i-c*g)*D,(c*d-a*f)*D,C*D,(b*g-a*h)*D,(a*e-b*d)*D];};
/* Masse, Schwerpunkt, Trägheit und Tastpunkte aus dem Netz */
export function masse(geo){
  const P=geo.attributes.position.array,I=geo.index.array,C=[0,0,0,0,0,0],S=[0,0,0],Q=[[0,0],[1,1],[2,2],[0,1],[0,2],[1,2]],pt=i=>[P[3*i],P[3*i+1],P[3*i+2]];let V=0;
  for(let i=0;i<I.length;i+=3){const a=pt(I[i]),b=pt(I[i+1]),c=pt(I[i+2]),k=kreuz(b,c),d=a[0]*k[0]+a[1]*k[1]+a[2]*k[2],m=[a[0]+b[0]+c[0],a[1]+b[1]+c[1],a[2]+b[2]+c[2]];V+=d/6;for(let j=0;j<3;j++)S[j]+=m[j]*d/24;Q.forEach(([u,v],q)=>C[q]+=d/120*(m[u]*m[v]+a[u]*a[v]+b[u]*b[v]+c[u]*c[v]));}
  const com=S.map(x=>x/V),[xx,yy,zz,xy,xz,yz]=Q.map(([i,j],q)=>C[q]/V-com[i]*com[j]),T=[yy+zz,-xy,-xz,-xy,xx+zz,-yz,-xz,-yz,xx+yy];
  // Tastpunkte: je Rasterzelle der äußerste Punkt, damit die Figur sauber abrollt und auch an Kanten aufliegt
  const Z=new Map(),f=Math.floor;for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2],k=f(y/.115)+'|'+f((Math.atan2(z,x)+Math.PI)/(Math.PI/8)),r=x*x+z*z,a=Z.get(k);if(!a||r>a[3])Z.set(k,[x,y,z,r]);}
  const T0=[...Z.values()];return{m:V,com,I:umkehr(T),pts:T0.map(p=>[p[0]-com[0],p[1]-com[1],p[2]-com[2]]),r:Math.max(...T0.map(p=>Math.hypot(p[0]-com[0],p[1]-com[1],p[2]-com[2])))};
}
/* geist: so lange stößt der Körper mit keiner anderen Figur zusammen. kugeln: grobe Form für Stöße untereinander [y, Radius] entlang der Achse, ohne Angabe eine Kugel um den Schwerpunkt (Bruchstück, stößt nicht mit seinesgleichen zusammen), hart: feste Quader [x0,y0,z0,x1,y1,z1] */
export function physik({rand=3.23,tisch=-.62,hart=[],klang=()=>{}}={}){
  const L=[],fest=[];let rest=0;
  const koerper=(D,x,q,kugeln)=>{const b={D,x:[0,0,0],q:q.slice(),v:[0,0,0],w:[0,0,0],leicht:!kugeln,kug:kugeln?kugeln.map(([y,r])=>[[-D.com[0],y-D.com[1],-D.com[2]],r]):[[[0,0,0],D.r*.72]],im:1/D.m,geist:0,alt:0,ruhe:0,still:false,stoss:0};const R=drehM(b.q),c=mal(R,D.com);b.x=[x[0]+c[0],x[1]+c[1],x[2]+c[2]];L.push(b);return b;};
  const traeg=b=>{const R=drehM(b.q),I=b.D.I,A=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)A.push(R[3*i]*I[j]+R[3*i+1]*I[3+j]+R[3*i+2]*I[6+j]);const B=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)B.push((A[3*i]*R[3*j]+A[3*i+1]*R[3*j+1]+A[3*i+2]*R[3*j+2])*b.im);b.R=R;b.J=B;};
  const kick=(b,r,j)=>{const t=mal(b.J,kreuz(r,j));for(let i=0;i<3;i++){b.v[i]+=j[i]*b.im;b.w[i]+=t[i];}},vp=(b,r)=>{const c=kreuz(b.w,r);return[b.v[0]+c[0],b.v[1]+c[1],b.v[2]+c[2]];},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],wirk=(b,r,n)=>b.im+dot(kreuz(mal(b.J,kreuz(r,n)),r),n);
  function wand(p){let n=null,t=0;const x=p[0],y=p[1],z=p[2];if(y<tisch){n=[0,1,0];t=tisch-y;}
    if(y<0&&Math.abs(x)<rand&&Math.abs(z)<rand){const a=rand-Math.abs(x),b=rand-Math.abs(z);if(-y<.20||-y<Math.min(a,b))return[[0,1,0],-y];return a<b?[[Math.sign(x),0,0],a]:[[0,0,Math.sign(z)],b];}
    for(const h of hart)if(x>h[0]&&x<h[3]&&y>h[1]&&y<h[4]&&z>h[2]&&z<h[5]){const d=[x-h[0],h[3]-x,z-h[2],h[5]-z,h[4]-y],i=d.indexOf(Math.min(...d));return[[[-1,0,0],[1,0,0],[0,0,-1],[0,0,1],[0,1,0]][i],d[i]];}
    return n?[n,t]:null;}
  const frei=b=>{const y=b.x[1]-b.D.r;return y>0&&!hart.some(h=>y<h[4]&&b.x[0]>h[0]-b.D.r&&b.x[0]<h[3]+b.D.r&&b.x[2]>h[2]-b.D.r&&b.x[2]<h[5]+b.D.r);}; // hoch in der Luft gibt es nichts zu berühren
  function schritt(){
    const K=[];for(const b of L){if(b.geist>0)b.geist-=H;if(b.still)continue;b.v[1]-=G*H;b.R=null;if(frei(b))continue;traeg(b);for(const p of b.D.pts){const r=mal(b.R,p),w=wand([b.x[0]+r[0],b.x[1]+r[1],b.x[2]+r[2]]);if(w){const u=dot(vp(b,r),w[0]);K.push({b,r,n:w[0],t:w[1],k:1/wirk(b,r,w[0]),j:0,z:u<-.7?-u*.30:0});}}}
    // Stöße untereinander und gegen stehende Figuren
    const kug=b=>{if(!b.R)traeg(b);if(!b.K)b.K=b.kug.map(([p,r])=>{const q=mal(b.R,p);return[[b.x[0]+q[0],b.x[1]+q[1],b.x[2]+q[2]],r,q];});return b.K;};for(const b of L)if(!b.still)b.K=null;
    const S=L.filter(b=>!b.leicht),ns=S.length;let sn=0; // Bruchstücke stoßen nur mit Figuren zusammen
    for(const a of L){const ab=a.leicht?0:++sn;if(a.geist>0)continue;for(let k=ab;k<ns+fest.length;k++){const c=k<ns?S[k]:fest[k-ns];if(c.geist>0||(a.still&&(c.still||!c.x)))continue;const m=c.x||c.m,dx=a.x[0]-m[0],dy=a.x[1]-m[1],dz=a.x[2]-m[2],rr=a.D.r+(c.x?c.D.r:c.r);if(dx*dx+dy*dy+dz*dz>rr*rr)continue;
      if(!a.R)traeg(a);if(c.x&&!c.R)traeg(c);for(const p of kug(a))for(const q of c.x?kug(c):c.K){const d=[p[0][0]-q[0][0],p[0][1]-q[0][1],p[0][2]-q[0][2]],l=Math.hypot(...d),t=p[1]+q[1]-l;if(t<=0||l<1e-5)continue;const n=d.map(v=>v/l);for(const b of[a,c])if(b.x&&b.still&&Math.hypot(...(b===a?c.v||[0,0,0]:a.v))>.35){b.still=false;b.ruhe=0;}
        const r=p[2].map((v,i)=>v-n[i]*p[1]),s=c.x?q[2].map((v,i)=>v+n[i]*q[1]):null,u=dot(vp(a,r),n)-(s?dot(vp(c,s),n):0);K.push({b:a,r,c:s?c:null,s,n,t,p:1,k:1/(wirk(a,r,n)+(s?wirk(c,s,n):0)),j:0,z:u<-.5?-u*.25:0});}}}
    for(let it=0;it<7;it++)for(const c of K){if(it>3&&c.b.leicht&&!c.c)continue;const rel=()=>{const a=vp(c.b,c.r);if(c.c){const e=vp(c.c,c.s);return[a[0]-e[0],a[1]-e[1],a[2]-e[2]];}return a;},stoss=j=>{kick(c.b,c.r,j);if(c.c)kick(c.c,c.s,[-j[0],-j[1],-j[2]]);};
      let v=rel();const soll=Math.max(c.z,Math.min(1.1,Math.max(0,c.t-.004)*26)),alt=c.j;c.j=Math.max(0,c.j+(soll-dot(v,c.n))*c.k);const d=c.j-alt;stoss(c.n.map(x=>x*d));
      v=rel();const vn=dot(v,c.n),t=[v[0]-c.n[0]*vn,v[1]-c.n[1]*vn,v[2]-c.n[2]*vn],l=Math.hypot(...t);if(l>1e-5){const e=t.map(x=>x/l),f=Math.min(l/(wirk(c.b,c.r,e)+(c.c?wirk(c.c,c.s,e):0)),(c.p?.12:.42)*Math.max(d,c.j*.5));stoss(e.map(x=>-x*f));}}
    for(const c of K){const s=c.j*c.b.im;if(c.z>0&&s>c.b.stoss)c.b.stoss=s;c.b.da=true;}
    for(const b of L){if(b.still)continue;const wl=Math.hypot(...b.w),zaeh=Math.max(0,(b.alt+=H)-3.2);if(b.da){const f=Math.exp(-H*(1.1+(wl<1.6?2.6:0)+zaeh*4)),k=Math.exp(-H*(.5+zaeh*3));for(let i=0;i<3;i++){b.w[i]*=f;b.v[i]*=k;}} // wer lange zappelt, wird zäher und bleibt sicher liegen
      if(wl>22)for(let i=0;i<3;i++)b.w[i]*=22/wl;for(let i=0;i<3;i++)b.x[i]+=b.v[i]*H;const[x,y,z,w]=b.q,[p,q,r]=b.w.map(v=>v*H*.5),n=[x+p*w+q*z-r*y,y+q*w+r*x-p*z,z+r*w+p*y-q*x,w-p*x-q*y-r*z],l=Math.hypot(...n);b.q=n.map(v=>v/l);
      b.ruhe=b.da&&Math.hypot(...b.v)<.16+zaeh*.2&&wl<.34+zaeh*.4?b.ruhe+H:0;if(b.ruhe>.22){b.still=true;b.v=[0,0,0];b.w=[0,0,0];traeg(b);b.K=null;}b.da=false;}
  }
  return{L,koerper,festLeeren(){fest.length=0;},dazu(x,z,y,s,kugeln){const o=Math.max(...kugeln.map(([h,r])=>h+r));fest.push({m:[x,y+o*s/2,z],r:o*s/2+.12,K:kugeln.map(([h,r])=>[[x,y+h*s,z],r*s,null])});},
    /* Anstoß: Geschwindigkeit v, Drehung w */
    los(b,v,w){b.still=false;b.ruhe=b.alt=0;for(let i=0;i<3;i++){b.v[i]+=v[i];b.w[i]+=w[i];}},
    weiter(dt){rest+=dt;let n=0;while(rest>=H&&n<14){rest-=H;schritt();n++;}for(const b of L)if(b.stoss>.55){klang(b,b.stoss);b.stoss=0;}else b.stoss=0;},
    /* Lage der Figur: Fußpunkt und Drehung, samt dem angebrochenen Rechenschritt, damit auch extreme Zeitlupe weich läuft */
    lage(b){const t=b.still?0:rest,[x,y,z,w]=b.q,[p,q,r]=b.w.map(v=>v*t*.5),n=[x+p*w+q*z-r*y,y+q*w+r*x-p*z,z+r*w+p*y-q*x,w-p*x-q*y-r*z],l=Math.hypot(...n),Q=n.map(v=>v/l),c=mal(drehM(Q),b.D.com);return{x:b.x.map((v,i)=>v+b.v[i]*t-c[i]),q:Q};},ruhig:()=>L.every(b=>b.still)};
}
