// Computergegner für 5×5, 6×6 mit Läufern und normales Schach: rechnet schrittweise tiefer, merkt sich Stellungen und verfolgt Schlagfolgen bis zum Ende
import {echt,isW} from './engine.js?v=3';
/* Brett als 12×12 Zahlen mit Rand: 0 leer, 1–6 = P N B R Q K für Weiß, negativ für Schwarz, 9 = Rand. Feld = (Reihe+2)*12 + Spalte+2.
   Zug: von | nach<<8 | neue Figur<<16 | Art<<19 (1 Doppelschritt, 2 en passant, 3 Rochade) */
const NR={P:1,N:2,B:3,R:4,Q:5,K:6},BU='.PNBRQK',MATT=30000,OFF=[[],[],[10,14,23,25,-10,-14,-23,-25],[11,13,-11,-13],[1,-1,12,-12],[1,-1,12,-12,11,13,-11,-13],[1,-1,12,-12,11,13,-11,-13]];
const zuf=(()=>{let s=20261229;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s|0;};})(),Z1=Array.from({length:13*144},zuf),Z2=Array.from({length:13*144},zuf),ZS1=zuf(),ZS2=zuf(),ZR1=Array.from({length:16},zuf),ZR2=Array.from({length:16},zuf);
const TN=1<<18,T1=new Int32Array(TN),TZ=new Int32Array(TN),TW=new Int32Array(TN); // Merkspeicher: Prüfzahl, Zug, Wert und Tiefe
const B=new Int8Array(144),WERT=[0,100,320,330,500,950,0],KERN=[0,0,1,1,2,4,0];
let n=8,E=true,F=[],MG=[],EG=[],mg=0,eg=0,ph=0,phMax=24,h1=0,h2=0,ep=0,cr=0,kw=0,kb=0,stopp=0,knoten=0,aus=false,ruhe=true;
const REI=i=>(i/12|0)-2,SPA=i=>i%12-2;
/* Wert je Figur und Feld, einmal für die Partie mit vielen Figuren und einmal fürs Endspiel, aus Sicht von Weiß (Reihe 0 ist die Umwandlungsreihe) */
function tafeln(){
  const m=(n-1)/2;MG=[];EG=[];F=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++)F.push((r+2)*12+c+2);
  for(let t=0;t<7;t++){const a=new Int16Array(144),e=new Int16Array(144);for(const i of F){const r=REI(i),c=SPA(i),z=1-(Math.abs(r-m)+Math.abs(c-m))/(2*m),v=n-2-r,sp=1-Math.abs(c-m)/m;let x=0,y=0; // z: Nähe zur Mitte, v: Schritte des Bauern
      if(t===1){x=v>0?v*4+(sp>.6?(v<4?v*9:12):0)-(v===0&&sp>.8?8:0):0;y=[0,6,14,28,52,90,0][Math.round(v*5/(n-3))]||0;if(r===0)y=x=0;}
      else if(t===2){x=Math.round(z*62-38);y=Math.round(z*44-28);}
      else if(t===3){x=Math.round(z*34-14)-(r===n-1?12:0);y=Math.round(z*24-12);}
      else if(t===4){x=(r===1?18:0)+Math.round(sp*8);y=r===1?16:0;}
      else if(t===5){x=Math.round(z*8)-4;y=Math.round(z*34-16);}
      else if(t===6){x=r===n-1?(n===8?(c===6||c===2?34:c===7||c===1||c===0?22:c===5?-6:-4):sp<.7?20:0):-(n-1-r)*22;y=Math.round(z*56-30);}
      a[i]=x+WERT[t];e[i]=y+(t===1?WERT[t]+15:WERT[t]);}MG.push(a);EG.push(e);}
}
const spiegel=i=>(n+3-(i/12|0))*12+i%12;
function setz(i,p){B[i]=p;const t=p<0?-p:p,j=p<0?spiegel(i):i,s=p<0?-1:1,k=(p+6)*144+i;mg+=s*MG[t][j];eg+=s*EG[t][j];ph+=KERN[t];h1^=Z1[k];h2^=Z2[k];if(p===6)kw=i;else if(p===-6)kb=i;}
function weg(i){const p=B[i],t=p<0?-p:p,j=p<0?spiegel(i):i,s=p<0?-1:1,k=(p+6)*144+i;B[i]=0;mg-=s*MG[t][j];eg-=s*EG[t][j];ph-=KERN[t];h1^=Z1[k];h2^=Z2[k];return p;}
function lade(S){
  const N=S.b.length,e=echt(S);if(N!==n||!MG.length||e!==E){n=N;E=e;tafeln();T1.fill(0);TZ.fill(0);}
  B.fill(9);for(const i of F)B[i]=0;mg=eg=ph=h1=h2=kw=kb=0;S.b.forEach((r,y)=>r.forEach((p,x)=>{if(p)setz((y+2)*12+x+2,isW(p)?NR[p]:-NR[p.toUpperCase()]);}));phMax=n===8?24:n===5?14:20;
  ep=S.ep?(S.ep[0]+2)*12+S.ep[1]+2:0;cr=0;if(S.cr)for(const c of S.cr)cr|={K:1,Q:2,k:4,q:8}[c];if(S.turn==='b'){h1^=ZS1;h2^=ZS2;}
}
/* Wird Feld i von der Seite s (1 oder -1) angegriffen? */
function bedroht(i,s){
  for(const o of OFF[2])if(B[i+o]===2*s)return true;if(B[i+(s>0?11:-11)]===s||B[i+(s>0?13:-13)]===s)return true;
  for(let k=0;k<8;k++){const o=OFF[5][k];let j=i+o,p=B[j];if(p===6*s)return true;while(p===0){j+=o;p=B[j];}if(p===5*s||p===(k<4?4*s:3*s))return true;}return false;
}
const L=Array.from({length:80},()=>new Int32Array(260)),G=Array.from({length:80},()=>new Int32Array(260)),killer=new Int32Array(160),gut=new Int32Array(144*144*2);
/* Züge der Seite s aufschreiben. nur: nur Schlagen und Umwandeln */
function zuege(s,l,nur){
  let k=0;const letzte=s>0?0:n-1;
  for(const i of F){const p=B[i]*s;if(p<=0||p>6)continue;
    if(p===1){const v=i-12*s,r=REI(v);if(B[v]===0){if(r===letzte){l[k++]=i|v<<8|5<<16;if(E&&!nur){l[k++]=i|v<<8|2<<16;l[k++]=i|v<<8|4<<16;l[k++]=i|v<<8|3<<16;}}else if(!nur){l[k++]=i|v<<8;if(E&&REI(i)===(s>0?6:1)&&B[v-12*s]===0)l[k++]=i|(v-12*s)<<8|1<<19;}}
      for(const x of[v-1,v+1]){const q=B[x]*s;if(q<0&&q>-7){if(r===letzte){l[k++]=i|x<<8|5<<16;if(E&&!nur){l[k++]=i|x<<8|2<<16;l[k++]=i|x<<8|4<<16;l[k++]=i|x<<8|3<<16;}}else l[k++]=i|x<<8;}else if(ep&&x===ep&&r===(s>0?2:5))l[k++]=i|x<<8|2<<19;}continue;}
    const O=OFF[p],lang=p>2&&p<6;for(let a=0;a<O.length;a++){let j=i+O[a];for(;;){const q=B[j];if(q===0){if(!nur)l[k++]=i|j<<8;}else{if(q!==9&&q*s<0)l[k++]=i|j<<8;break;}if(!lang)break;j+=O[a];}}
    if(p===6&&E&&!nur&&cr&(s>0?3:12)&&!bedroht(i,-s)){if(cr&(s>0?1:4)&&B[i+1]===0&&B[i+2]===0&&!bedroht(i+1,-s))l[k++]=i|(i+2)<<8|3<<19;if(cr&(s>0?2:8)&&B[i-1]===0&&B[i-2]===0&&B[i-3]===0&&!bedroht(i-1,-s))l[k++]=i|(i-2)<<8|3<<19;}}
  return k;
}
/* Rochaderechte, die verfallen, wenn auf diesem Feld gezogen oder geschlagen wird */
const VERLUST=new Uint8Array(144);VERLUST[9*12+6]=3;VERLUST[9*12+2]=2;VERLUST[9*12+9]=1;VERLUST[2*12+6]=12;VERLUST[2*12+2]=8;VERLUST[2*12+9]=4;
const st=[];let sp=0;for(let i=0;i<400;i++)st.push({c:0,ep:0,cr:0,h1:0,h2:0});
function zieh(m){const u=st[sp++],v=m&255,z=m>>8&255,a=m>>19&3;u.ep=ep;u.cr=cr;u.h1=h1;u.h2=h2;const p=weg(v),s=p<0?-1:1;u.c=B[z]?weg(z):0;setz(z,m>>16&7?(m>>16&7)*s:p);ep=0;
  if(a){if(a===1){const e=z+12*s;if(B[z-1]===-s||B[z+1]===-s)ep=e;}else if(a===2)u.c=weg(z+12*s);else if(z>v){weg(v+3);setz(v+1,4*s);}else{weg(v-4);setz(v-1,4*s);}}
  if(E)cr&=~(VERLUST[v]|VERLUST[z]);h1^=ZS1;h2^=ZS2;}
function zurueck(m){const u=st[--sp],v=m&255,z=m>>8&255,a=m>>19&3,q=weg(z),s=q<0?-1:1;setz(v,m>>16&7?s:q);if(u.c){if(a===2)setz(z+12*s,u.c);else setz(z,u.c);}if(a===3){if(z>v){weg(v+1);setz(v+3,4*s);}else{weg(v-1);setz(v-4,4*s);}}ep=u.ep;cr=u.cr;h1=u.h1;h2=u.h2;}
/* Bewertung aus Sicht der Seite s: Material und Felder, Bauernaufbau, Türme auf offenen Linien, Läuferpaar, Schutz des Königs */
const bw=new Int8Array(12),bb=new Int8Array(12),vw=new Int8Array(12),vb=new Int8Array(12),tu=new Int16Array(24);
function wert(s){
  knoten++;let x=mg,y=eg,lw=0,lb=0,t=0;bw.fill(0);bb.fill(0);vw.fill(-1);vb.fill(99); // vw: hinterster weißer Bauer je Linie (große Reihe), vb: hinterster schwarzer (kleine Reihe)
  for(const i of F){const p=B[i];if(p===0)continue;if(p===1){const c=i%12-1,r=REI(i);bw[c]++;if(r>vw[c])vw[c]=r;}else if(p===-1){const c=i%12-1,r=REI(i);bb[c]++;if(r<vb[c])vb[c]=r;}else if(p!==9&&p!==6&&p!==-6&&p!==2&&p!==-2){ // Läufer, Turm, Dame: Beweglichkeit und Druck auf die Felder um den gegnerischen König
      const w=p>0,q=w?p:-p,O=OFF[q],kg=w?kb:kw;let z=0,k=0;if(q===3)w?lw++:lb++;else if(q===4)tu[t++]=i;for(let a=0;a<O.length;a++){const o=O[a];let j=i+o;while(B[j]===0){z++;j+=o;}const d=j>kg?j-kg:kg-j;if(d<2||d>10&&d<14)k++;}
      const a=z*(q===3?4:q===4?3:1)+k*9,e=z*(q===3?4:q===4?4:3)+k*3;if(w){x+=a;y+=e;}else{x-=a;y-=e;}}}
  for(let c=1;c<=n;c++){const a=bw[c],b=bb[c];if(a>1){x-=9*(a-1);y-=16*(a-1);}if(b>1){x+=9*(b-1);y+=16*(b-1);}if(a&&!bw[c-1]&&!bw[c+1]){x-=11;y-=9;}if(b&&!bb[c-1]&&!bb[c+1]){x+=11;y+=9;}}
  for(const i of F){const p=B[i];if(p===1){const c=i%12-1,r=REI(i);if(vb[c]>=r&&vb[c-1]>=r&&vb[c+1]>=r){const v=(n-2-r)/(n-3);x+=(E?16:44)*v;y+=70*v*v+10;}}else if(p===-1){const c=i%12-1,r=REI(i);if(vw[c]<=r&&vw[c-1]<=r&&vw[c+1]<=r){const v=(r-1)/(n-3);x-=(E?16:44)*v;y-=70*v*v+10;}}}
  // vb[c]>=r heißt: kein schwarzer Bauer steht mehr vor dem weißen, weder auf der Linie noch daneben
  while(t){const i=tu[--t],c=i%12-1;if(B[i]>0){if(!bw[c])x+=bb[c]?9:17;}else if(!bb[c])x-=bw[c]?9:17;}
  if(lw>1){x+=26;y+=38;}if(lb>1){x-=26;y-=38;}
  if(kw&&REI(kw)>=n-2)for(const o of[-13,-12,-11]){if(B[kw+o]===1)x+=11;else if(B[kw+o-12]===1)x+=5;}if(kb&&REI(kb)<=1)for(const o of[13,12,11]){if(B[kb+o]===-1)x-=11;else if(B[kb+o+12]===-1)x-=5;}
  const f=Math.min(1,ph/phMax);return s*(x*f+y*(1-f))+8|0;
}
function werteZuege(l,g,k,t1,ply,s){const a=killer[ply*2],b=killer[ply*2+1],hs=s>0?0:144*144;for(let i=0;i<k;i++){const m=l[i],z=B[m>>8&255],q=z<0?-z:z;g[i]=m===t1?1e9:q||m>>19===2?1e8+(q===6?1e8:WERT[q||1]*10-WERT[Math.abs(B[m&255])]/10)+(m>>16&7?4000:0):(m>>16&7)===5?9.5e7:m===a?9e7:m===b?8e7:gut[hs+(m&255)*144+(m>>8&255)];}}
function beste(l,g,i,k){let b=i;for(let j=i+1;j<k;j++)if(g[j]>g[b])b=j;if(b!==i){const m=l[i],w=g[i];l[i]=l[b];g[i]=g[b];l[b]=m;g[b]=w;}return l[i];}
const zeit=()=>{if((knoten&1023)===0&&stopp&&performance.now()>stopp)aus=true;};
/* Schlagfolgen zu Ende rechnen */
function schlagen(s,a,b,ply){
  const w=wert(s);zeit();if(aus)return 0;if(w>=b||ply>=78)return w;if(w>a)a=w;
  const l=L[ply],g=G[ply],k=zuege(s,l,true);werteZuege(l,g,k,0,0,s);let best=w;
  for(let i=0;i<k;i++){const m=beste(l,g,i,k),z=B[m>>8&255],q=z<0?-z:z;if(q===6)return MATT-ply;if(w+WERT[q||1]+(m>>16&7?800:0)+140<a&&ph>4)continue;
    zieh(m);if(E&&bedroht(s>0?kw:kb,-s)){zurueck(m);continue;}const v=-schlagen(-s,-b,-a,ply+1);zurueck(m);if(aus)return 0;if(v>best){best=v;if(v>a)a=v;if(a>=b)break;}}
  return best;
}
/* Suche mit Fenster a…b. Im normalen Schach fallen Züge weg, die den eigenen König stehen lassen. Sonst schlägt ihn der Gegner einfach */
function suche(s,d,a,b,ply,nullOk){
  for(let i=sp-2;i>=0&&i>=sp-60;i-=2)if(st[i].h1===h1&&st[i].h2===h2)return 0;
  if(!E&&bedroht(s>0?kb:kw,s))return MATT-ply; // der gegnerische König steht zum Schlagen
  const im=bedroht(s>0?kw:kb,-s);if(im&&ruhe)d++;if(d<=0)return ruhe?schlagen(s,a,b,ply):wert(s);if(ply>=76)return wert(s);
  knoten++;zeit();if(aus)return 0;
  const x=(h1&TN-1),pruef=h2^ep^cr<<20;let t1=0;if(T1[x]===pruef&&ruhe){t1=TZ[x];const e=TW[x],td=e&127,art=e>>7&3;if(td>=d&&ply){let v=(e>>9);if(v>MATT-200)v-=ply;else if(v<-MATT+200)v+=ply;if(art===0||art===1&&v>=b||art===2&&v<=a)return v;}}
  if(!im&&nullOk&&ruhe&&d>=3&&ph>(E?3:5)&&b<MATT-200&&wert(s)>=b){const u=st[sp++];u.h1=h1;u.h2=h2;const e=ep;ep=0;h1^=ZS1;h2^=ZS2;const v=-suche(-s,d-3-(d>6),-b,-b+1,ply+1,false);sp--;h1=u.h1;h2=u.h2;ep=e;if(aus)return 0;if(v>=b)return v>MATT-200?b:v;}
  const l=L[ply],g=G[ply],k=zuege(s,l,false);werteZuege(l,g,k,t1,ply,s);const a0=a;let best=-MATT*2,bm=0,da=0;
  for(let i=0;i<k;i++){const m=beste(l,g,i,k),z=B[m>>8&255],still=z===0&&m>>16===0;if(z===6||z===-6)return MATT-ply;
    zieh(m);if(E&&bedroht(s>0?kw:kb,-s)){zurueck(m);continue;}da++;let v;
    if(da===1)v=-suche(-s,d-1,-b,-a,ply+1,true);else{const r=still&&!im&&ruhe&&d>=3&&da>3?da>10?2:1:0;v=-suche(-s,d-1-r,-a-1,-a,ply+1,true);if(v>a&&r)v=-suche(-s,d-1,-a-1,-a,ply+1,true);if(v>a&&v<b)v=-suche(-s,d-1,-b,-a,ply+1,true);}
    zurueck(m);if(aus)return 0;
    if(v>best){best=v;bm=m;if(v>a)a=v;if(a>=b){if(still){if(killer[ply*2]!==m){killer[ply*2+1]=killer[ply*2];killer[ply*2]=m;}const q=(s>0?0:144*144)+(m&255)*144+(m>>8&255);gut[q]=Math.min(5e7,gut[q]+d*d);}break;}}}
  if(!da)return E&&im?-MATT+ply:0;
  if(ruhe){let v=best;if(v>MATT-200)v+=ply;else if(v<-MATT+200)v-=ply;T1[x]=pruef;TZ[x]=bm;TW[x]=v<<9|(best>=b?1:best<=a0?2:0)<<7|Math.min(127,d);}
  return best;
}
const STUFEN={easy:{d:2,rausch:110,patzer:.20,ruhe:false},mid:{d:3,rausch:34,patzer:.03,ruhe:false},hard:{d:4,rausch:8,patzer:0,ruhe:true},pro:{d:40,rausch:0,patzer:0,ruhe:true}};
/* Besten Zug für die Seite am Zug suchen. remis: Züge, nach denen es sofort unentschieden steht. ms: Bedenkzeit der Stufe „Profi“, die anderen rechnen immer gleich tief */
export function rechne(S,stufe='mid',remis=[],ms=900,info){
  const Q=STUFEN[stufe]||STUFEN.mid;lade(S);sp=0;knoten=0;aus=false;ruhe=Q.ruhe;killer.fill(0);gut.fill(0);const s=S.turn==='w'?1:-1,l=new Int32Array(260),k=zuege(s,l,false),W=[],ab=performance.now();
  const aussen=m=>{const v=m&255,z=m>>8&255,t=m>>16&7,r=[REI(v),SPA(v),REI(z),SPA(z)];if(t&&E)r.push(BU[t]);return r;};
  for(let i=0;i<k;i++){const m=l[i],z=B[m>>8&255];if(z===6||z===-6)return aussen(m);zieh(m);const ok=!E||!bedroht(s>0?kw:kb,-s);zurueck(m);if(!ok)continue;const a=aussen(m);W.push({m,a,v:0,r:remis.some(x=>x.length===a.length&&x.every((y,i)=>y===a[i])),bon:(Math.random()-.5)*2*(Q.rausch||(S.z<10?14:3))|0});}
  if(!W.length)return null;if(Q.patzer&&Math.random()<Q.patzer)return W[Math.random()*W.length|0].a;if(W.length===1)return W[0].a;
  let best=W[0],tief=0;
  for(let d=1;d<=Q.d;d++){let a=-MATT*2,bz=null;stopp=stufe==='pro'&&d>2?ab+ms:0;
    for(const z of W){let v;if(z.r)v=0;else{zieh(z.m);const o=z.bon;v=a===-MATT*2?-suche(-s,d-1,-MATT*2,MATT*2,1,true):-suche(-s,d-1,-(a-o)-1,-(a-o),1,true);if(a!==-MATT*2&&v>a-o&&!aus)v=-suche(-s,d-1,-MATT*2,-(a-o),1,true);zurueck(z.m);}if(aus)break;if(Math.abs(v)<MATT-200)v+=z.bon;z.v=v;if(v>a||!bz){a=v;bz=z;}}
    if(bz&&(!aus||bz!==W[0]||W[0].v>-MATT*2)){best=bz;}if(aus)break;tief=d;W.splice(W.indexOf(best),1);W.unshift(best);if(Math.abs(a)>MATT-200&&d>2)break;if(stufe==='pro'&&performance.now()-ab>ms*.62)break;}
  if(info)info({tief,knoten,ms:performance.now()-ab,v:best.v});return best.a;
}
/* Wert der Stellung für die Seite am Zug in Hundertstel Bauern, mit kurzer Vorausschau */
export function stand(S,ms=400){
  lade(S);sp=0;knoten=0;aus=false;ruhe=true;killer.fill(0);gut.fill(0);const s=S.turn==='w'?1:-1,ab=performance.now();let w=wert(s);
  for(let d=1;d<31;d++){stopp=d>2?ab+ms:0;const v=suche(s,d,-MATT*2,MATT*2,0,false);if(aus)break;w=v;if(Math.abs(v)>MATT-200||performance.now()-ab>ms*.6)break;}
  return w;
}
/* Nur für die Prüfung: Zahl der möglichen Zugfolgen */
export function zaehle(S,d){lade(S);sp=0;const f=(s,d,ply)=>{if(!d)return 1;const l=new Int32Array(260),k=zuege(s,l,false);let c=0;for(let i=0;i<k;i++){const x=h1,y=h2,a=mg,b=eg;zieh(l[i]);if(!E||!bedroht(s>0?kw:kb,-s))c+=f(-s,d-1);zurueck(l[i]);if(h1!==x||h2!==y||a!==mg||b!==eg)throw Error('Zurücknehmen stimmt nicht');}return c;};return f(S.turn==='w'?1:-1,d);}
