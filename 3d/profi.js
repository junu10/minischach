// Stufe „Profi“: rechnet so tief, wie es in der gegebenen Zeit geht (schrittweise tiefer, merkt sich Stellungen, verfolgt Schlagfolgen bis zum Ende)
/* Brett als 36 Zahlen: 0 leer, 1–5 = P N R Q K für Weiß, negativ für Schwarz. Zug: von | nach<<6. Wer den König schlägt, gewinnt */
const NR={P:1,N:2,R:3,Q:4,K:5},W=[0,100,310,520,980,0],MATT=30000,ZIEL={N:[],K:[],S:[]};
for(let i=0;i<36;i++){const r=i/6|0,c=i%6,drin=(a,b)=>a>=0&&a<6&&b>=0&&b<6;
  ZIEL.N.push([[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].filter(([a,b])=>drin(r+a,c+b)).map(([a,b])=>(r+a)*6+c+b));
  ZIEL.K.push([[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].filter(([a,b])=>drin(r+a,c+b)).map(([a,b])=>(r+a)*6+c+b));
  ZIEL.S.push([[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>{const l=[];let y=r+a,x=c+b;while(drin(y,x)){l.push(y*6+x);y+=a;x+=b;}return l;}));}
/* Wert je Figur und Feld, aus Sicht von Weiß (Reihe 0 ist die Umwandlungsreihe) */
const mitte=i=>{const r=i/6|0,c=i%6;return 2.5-Math.abs(2.5-c)+(2.5-Math.abs(2.5-r));},FELD=[0,1,2,3,4,5].map(t=>Array.from({length:36},(_,i)=>{const r=i/6|0,c=i%6,m=mitte(i);return t===1?[0,120,62,28,6,0][r]+(c>0&&c<5?6:0)+(r===3&&c>0&&c<5?6:0):t===2?m*13-18:t===3?(r===1?16:0)+(c>1&&c<4?6:0):t===4?m*4:t===5?(r===5?(c===0||c===5?22:c===1||c===4?18:4):-(5-r)*16):0;}));
const zuf=(()=>{let s=20251217;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s|0;};})(),Z1=Array.from({length:11*36},zuf),Z2=Array.from({length:11*36},zuf),ZS1=zuf(),ZS2=zuf();
const GR=1<<18,tK=new Int32Array(GR),tZ=new Int32Array(GR),tW=new Int16Array(GR),tT=new Int8Array(GR),tA=new Uint8Array(GR);
const B=new Int8Array(36),killer=new Int32Array(128),gesch=new Int32Array(2*4096),pfad1=new Int32Array(256),pfad2=new Int32Array(256),puffer=Array.from({length:96},()=>new Int32Array(160)),wert=Array.from({length:96},()=>new Int32Array(160));
let h1=0,h2=0,figur=0,knoten=0,ende=0,aus=false; // figur: Material und Felder aus Sicht von Weiß
const setze=(i,p,v)=>{const k=(p+5)*36+i;h1^=Z1[k];h2^=Z2[k];const t=p>0?p:-p;figur+=v*(p>0?W[t]+FELD[t][i]:-(W[t]+FELD[t][35-i]));}; // Schwarz: Brett um 180° gedreht
function zuege(s,L,nurSchlag){let n=0;for(let i=0;i<36;i++){const p=B[i]*s;if(p<=0)continue;
  if(p===1){const v=i-6*s,c=i%6;if(v>=0&&v<36){if(!B[v]&&(!nurSchlag||v<6||v>29))L[n++]=i|v<<6;if(c>0&&B[v-1]*s<0)L[n++]=i|v-1<<6;if(c<5&&B[v+1]*s<0)L[n++]=i|v+1<<6;}}
  else if(p===2||p===5){const Q=p===2?ZIEL.N[i]:ZIEL.K[i];for(let k=0;k<Q.length;k++){const z=Q[k],q=B[z]*s;if(q<0||(!nurSchlag&&q===0))L[n++]=i|z<<6;}}
  else{const S=ZIEL.S[i],m=p===3?4:8;for(let d=0;d<m;d++){const l=S[d];for(let k=0;k<l.length;k++){const z=l[k],q=B[z]*s;if(q>0)break;if(q<0||!nurSchlag)L[n++]=i|z<<6;if(q)break;}}}}
  return n;}
/* Zug ausführen; liefert die geschlagene Figur. zurueck macht ihn rückgängig */
function zieh(m,s){const a=m&63,z=m>>6,p=B[a],q=B[z],n=(p===1&&z<6)?4:(p===-1&&z>29)?-4:p;if(q)setze(z,q,-1);setze(a,p,-1);setze(z,n,1);B[a]=0;B[z]=n;h1^=ZS1;h2^=ZS2;return q;}
function zurueck(m,p,q){const a=m&63,z=m>>6,n=B[z];setze(z,n,-1);setze(a,p,1);if(q)setze(z,q,1);B[a]=p;B[z]=q;h1^=ZS1;h2^=ZS2;}
function bedroht(i,s){ // greift Seite s das Feld i an?
  const N=ZIEL.N[i],K=ZIEL.K[i],S=ZIEL.S[i];for(let k=0;k<N.length;k++)if(B[N[k]]*s===2)return true;for(let k=0;k<K.length;k++)if(B[K[k]]*s===5)return true;
  for(let d=0;d<8;d++){const l=S[d];for(let k=0;k<l.length;k++){const q=B[l[k]]*s;if(q){if(q===4||(q===3&&d<4))return true;break;}}}
  const v=i+6*s,c=i%6;if(v>=0&&v<36){if(c>0&&B[v-1]*s===1)return true;if(c<5&&B[v+1]*s===1)return true;}return false;}
const koenig=s=>{for(let i=0;i<36;i++)if(B[i]===5*s)return i;return -1;};
/* Beweglichkeit und Freibauern zählen zusätzlich */
function bewerte(s){let v=figur;for(let i=0;i<36;i++){const p=B[i],t=p>0?p:-p;if(t<1||t===5)continue;const f=p>0?1:-1;
  if(t===3||t===4){const S=ZIEL.S[i],m=t===3?4:8;let n=0;for(let d=0;d<m;d++){const l=S[d];for(let k=0;k<l.length;k++){n++;if(B[l[k]])break;}}v+=f*n*(t===3?3:2);}
  else if(t===1){let frei=true;const c=i%6;for(let j=i-6*f;j>=0&&j<36&&frei;j-=6*f)for(let e=-1;e<2;e++)if(c+e>=0&&c+e<6&&B[j+e]===-f)frei=false;if(frei)v+=f*[0,70,46,26,12,0][f>0?i/6|0:5-(i/6|0)];}}
  return v*s+8;}
function ordne(L,V,n,k){let b=k;for(let i=k+1;i<n;i++)if(V[i]>V[b])b=i;if(b!==k){const a=L[k],c=V[k];L[k]=L[b];V[k]=V[b];L[b]=a;V[b]=c;}return L[k];}
function ruhe(s,a,b,ply){
  if((++knoten&1023)===0&&performance.now()>ende)aus=true;if(aus)return 0;
  const L=puffer[ply],V=wert[ply],n=zuege(s,L,true);for(let i=0;i<n;i++){const q=Math.abs(B[L[i]>>6]);if(q===5)return MATT-ply;V[i]=W[q]*8-W[Math.abs(B[L[i]&63])]+(q?0:4000);}
  const still=bewerte(s);if(still>=b||ply>90)return still;if(still>a)a=still;let best=still;
  for(let k=0;k<n;k++){const m=ordne(L,V,n,k),p=B[m&63],q0=Math.abs(B[m>>6]);if(q0&&still+W[q0]+140<a&&p!==s)continue;const q=zieh(m,s),v=-ruhe(-s,-b,-a,ply+1);zurueck(m,p,q);if(aus)return 0;if(v>best){best=v;if(v>a)a=v;if(a>=b)break;}}
  return best;}
function suche(s,tief,a,b,ply,null0){
  if((++knoten&1023)===0&&performance.now()>ende)aus=true;if(aus)return 0;
  for(let i=ply-2;i>=0;i-=2)if(pfad1[i]===h1&&pfad2[i]===h2)return 0;pfad1[ply]=h1;pfad2[ply]=h2; // Stellung wiederholt sich
  const ki=koenig(s),kg=koenig(-s);if(bedroht(kg,s))return MATT-ply; // der gegnerische König steht zum Schlagen
  const schach=bedroht(ki,-s);if(schach)tief++;if(tief<=0||ply>80)return ruhe(s,a,b,ply);
  const x=h1&GR-1;let tz=0;if(tK[x]===h2&&tA[x]){tz=tZ[x];if(tT[x]>=tief){let v=tW[x];if(v>29000)v-=ply;else if(v<-29000)v+=ply;if(tA[x]===1||(tA[x]===2&&v>=b)||(tA[x]===3&&v<=a))return v;}}
  if(null0&&!schach&&tief>2&&bewerte(s)>=b){let off=0;for(let i=0;i<36;i++){const p=B[i]*s;if(p>1&&p<5)off++;}if(off>1){h1^=ZS1;h2^=ZS2;const v=-suche(-s,tief-3,-b,-b+1,ply+1,false);h1^=ZS1;h2^=ZS2;if(aus)return 0;if(v>=b&&v<29000)return v;}}
  const L=puffer[ply],V=wert[ply],n=zuege(s,L,false),g=s>0?0:4096;if(!n)return 0;
  for(let i=0;i<n;i++){const m=L[i],q=Math.abs(B[m>>6]);V[i]=m===tz?1e9:q?1e7+W[q]*16-W[Math.abs(B[m&63])]:m===killer[ply]?9e6:gesch[g+m];}
  let best=-1e6,bz=0;const a0=a;
  for(let k=0;k<n;k++){const m=ordne(L,V,n,k),p=B[m&63],q=zieh(m,s);let v;
    if(!k)v=-suche(-s,tief-1,-b,-a,ply+1,true);
    else{const r=k>3&&tief>2&&!q&&!schach&&(p!==s)?(k>9?2:1):0;v=-suche(-s,tief-1-r,-a-1,-a,ply+1,true);if(r&&v>a&&!aus)v=-suche(-s,tief-1,-a-1,-a,ply+1,true);if(v>a&&v<b&&!aus)v=-suche(-s,tief-1,-b,-a,ply+1,true);}
    zurueck(m,p,q);if(aus)return 0;
    if(v>best){best=v;bz=m;if(v>a)a=v;if(a>=b){if(!q){killer[ply]=m;gesch[g+m]+=tief*tief;}break;}}}
  let w=best;if(w>29000)w+=ply;else if(w<-29000)w-=ply;tK[x]=h2;tZ[x]=bz;tW[x]=w;tT[x]=tief;tA[x]=best>=b?2:best>a0?1:3;return best;}
/* Bester Zug für Schwarz. remis: Züge, nach denen es sofort unentschieden steht. ms: Bedenkzeit */
export function profi(brett,remis=[],ms=900,info){
  h1=h2=figur=knoten=0;aus=false;B.fill(0);killer.fill(0);gesch.fill(0);for(let i=0;i<36;i++){const p=brett[i/6|0][i%6];if(p){const w=p===p.toUpperCase();B[i]=NR[p.toUpperCase()]*(w?1:-1);setze(i,B[i],1);}}
  h1^=ZS1;h2^=ZS2;const s=-1,t0=performance.now();ende=t0+ms;const L=new Int32Array(160),n=zuege(s,L,false);if(!n)return null;const R=remis.map(x=>x[0]*6+x[1]|x[2]*6+x[3]<<6);
  let Z=[...L.slice(0,n)].map(m=>({m,v:-1e6}));for(const z of Z)if(B[z.m>>6]===5)return zug(z.m);
  pfad1[0]=h1;pfad2[0]=h2;let gut=Z[0].m,wertung=0,erreicht=0;
  for(let t=1;t<40;t++){let a=-1e6,bz=0;for(let k=0;k<Z.length;k++){const m=Z[k].m,p=B[m&63],q=zieh(m,s);let v;if(R.includes(m))v=0;else if(!k)v=-suche(-s,t-1,-1e6,-a,1,true);else{v=-suche(-s,t-1,-a-1,-a,1,true);if(v>a&&!aus)v=-suche(-s,t-1,-1e6,-a,1,true);}zurueck(m,p,q);if(aus)break;Z[k].v=v;if(v>a){a=v;bz=m;gut=m;}}
    if(bz){wertung=a;Z.sort((x,y)=>(y.m===gut)-(x.m===gut)||y.v-x.v);}if(aus)break;erreicht=t;if(Math.abs(a)>29000||Z.length===1||performance.now()-t0>ms*.55)break;}
  if(info)Object.assign(info,{tiefe:erreicht,wert:wertung,knoten});return zug(gut);}
/* ---------- Rätsel: genaue Rechnung ohne Schätzen. k: so viele eigene Züge, der letzte schlägt den König ---------- */
function lade(brett){h1=h2=figur=0;B.fill(0);for(let i=0;i<36;i++){const p=brett[i/6|0][i%6];if(p){B[i]=NR[p.toUpperCase()]*(p===p.toUpperCase()?1:-1);setze(i,B[i],1);}}}
function alleVerlieren(s,k,ply){ // s ist am Zug, der Gegner schlägt danach in höchstens k Zügen den König
  if(bedroht(koenig(-s),s))return false;const L=puffer[ply],n=zuege(s,L,false);if(!n)return false;const e=killer[ply];for(let i=0;i<n;i++)if(L[i]===e){L[i]=L[0];L[0]=e;}
  for(let i=0;i<n;i++){const m=L[i],p=B[m&63],q=zieh(m,s),ok=erzwingt(-s,k,ply+1);zurueck(m,p,q);if(!ok){killer[ply]=m;return false;}}return true;}
function erzwingt(s,k,ply){if(bedroht(koenig(-s),s))return true;if(k<2)return false;const L=puffer[ply],n=zuege(s,L,false);
  for(let i=0;i<n;i++){const m=L[i],p=B[m&63],q=zieh(m,s),ok=alleVerlieren(-s,k-1,ply+1);zurueck(m,p,q);if(ok)return true;}return false;}
/* Alle ersten Züge von Weiß, mit denen der König sicher in k Zügen fällt */
export function loesungen(brett,k){lade(brett);killer.fill(0);const L=new Int32Array(160),n=zuege(1,L,false),o=[];if(k<2||bedroht(koenig(-1),1)){for(let i=0;i<n;i++)if(B[L[i]>>6]===-5)o.push(zug(L[i]));return o;}
  for(let i=0;i<n;i++){const m=L[i],p=B[m&63],q=zieh(m,1);if(alleVerlieren(-1,k-1,1))o.push(zug(m));zurueck(m,p,q);}return o;}
/* Führt dieser eine Zug sicher in k Zügen zum Ziel? */
export function taugt(brett,m,k){lade(brett);killer.fill(0);const z=m[0]*6+m[1]|m[2]*6+m[3]<<6;if(B[z>>6]===-5)return true;if(k<2)return false;zieh(z,1);return alleVerlieren(-1,k-1,1);}
/* So viele Züge braucht Weiß jetzt noch */
export function kuerzeste(brett,k){lade(brett);killer.fill(0);let j=1;while(j<k&&!erzwingt(1,j,1))j++;return j;}
/* Schwarz wehrt sich so lange wie möglich. k: so viele Züge braucht Weiß höchstens noch */
export function abwehr(brett,k){lade(brett);const L=new Int32Array(160),n=zuege(-1,L,false);let best=null,w=-1;for(let i=0;i<n;i++){const m=L[i],p=B[m&63],q=zieh(m,-1);killer.fill(0);let j=1;while(j<k&&!erzwingt(1,j,1))j++;zurueck(m,p,q);const v=j*1000+W[Math.abs(q)]+(p===-5?40:0);if(v>w){w=v;best=m;}}return best===null?null:zug(best);}
const zug=m=>[(m&63)/6|0,(m&63)%6,(m>>6)/6|0,(m>>6)%6];
