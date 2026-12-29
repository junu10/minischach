// Spielregeln aller Bretter und die Computergegner bis „Schwer“ für das 6×6-Brett
export const V={P:100,N:300,B:310,R:500,Q:900,K:20000};
/* v im Spielstand: welches Brett. Fehlt es, ist es das 6×6-Brett. echt: normales Schach mit allen Regeln, sonst gewinnt, wer den König schlägt */
export const ARTEN={
  5:{n:5,start:['rnbqk','ppppp','.....','PPPPP','RNBQK']},
  6:{n:6,start:['rnqknr','pppppp','......','......','PPPPPP','RNQKNR']},
  '6l':{n:6,start:['rbqkbr','pppppp','......','......','PPPPPP','RBQKBR']},
  8:{n:8,echt:true,start:['rnbqkbnr','pppppppp','........','........','........','........','PPPPPPPP','RNBQKBNR']}};
export const art=S=>S&&['5','6l','8'].includes(S.v)?S.v:'6',echt=S=>!!ARTEN[art(S)].echt;
const N=6;
export const isW=p=>!!p&&p===p.toUpperCase();
/* Fingerabdruck einer Stellung samt Zugrecht (im normalen Schach auch Rochade- und En-passant-Recht: r), damit „dreimal dieselbe Stellung“ auffällt */
export function abdruck(b,turn,r=''){let h=turn==='w'?2166136261:84696351,g=turn==='w'?7:11;const w=c=>{h=Math.imul(h^c,16777619);g=Math.imul(g^c,2654435761)+c|0;};for(const r of b)for(const p of r)w(p?p.charCodeAt(0):46);for(const c of r)w(c.charCodeAt(0));return(h>>>0).toString(36)+(g>>>0).toString(36);}
const recht=S=>S.cr===undefined?'':S.cr+(S.ep?S.ep.join(''):'');
/* z: Zahl der Züge. seen: Stellungen seit dem letzten Schlagen oder Bauernzug, davor kann sich nichts wiederholen. cr: Rochaderechte, ep: Feld, auf dem man en passant schlagen darf */
export const fresh=(mode,v='6')=>{const A=ARTEN[v]||ARTEN[6],b=A.start.map(r=>r.split('').map(c=>c==='.'?null:c)),S={b,turn:'w',mode,win:null,last:null,capW:[],capB:[],z:0};if(v!=='6'&&A!==ARTEN[6])S.v=v;if(A.echt){S.cr='KQkq';S.ep=null;}S.seen=[abdruck(b,'w',recht(S))];return S;};
/* Züge nach den einfachen Regeln: Bauern gehen ein Feld, der König darf geschlagen werden */
export function gen(b,side){
  const out=[],N=b.length;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
    const p=b[r][c]; if(!p||(side==='w')!==isW(p))continue;
    const t=p.toUpperCase(), add=(r2,c2)=>{
      if(r2<0||r2>=N||c2<0||c2>=N)return false;
      const q=b[r2][c2]; if(q&&isW(q)===isW(p))return false;
      out.push([r,c,r2,c2]); return !q;
    };
    if(t==='P'){
      const d=isW(p)?-1:1;
      if(r+d>=0&&r+d<N&&!b[r+d][c])out.push([r,c,r+d,c]);
      for(const dc of[-1,1]){const r2=r+d,c2=c+dc;if(r2>=0&&r2<N&&c2>=0&&c2<N){const q=b[r2][c2];if(q&&isW(q)!==isW(p))out.push([r,c,r2,c2]);}}
    }else if(t==='N'||t==='K'){
      const D=t==='N'?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for(const[a,e]of D)add(r+a,c+e);
    }else{
      const D=[];if(t!=='B')D.push([1,0],[-1,0],[0,1],[0,-1]);if(t!=='R')D.push([1,1],[1,-1],[-1,1],[-1,-1]);
      for(const[a,e]of D){let r2=r+a,c2=c+e;while(add(r2,c2)){r2+=a;c2+=e;}}
    }
  }
  return out;
}
/* Greift die Seite von („w“ oder „b“) das Feld r,c an? Liefert das Feld einer angreifenden Figur */
export function angriff(b,r,c,von){
  const N=b.length,f=(y,x)=>y>=0&&y<N&&x>=0&&x<N?b[y][x]:undefined,ist=(p,T)=>p&&(von==='w')===isW(p)&&T.includes(p.toUpperCase());
  for(const[a,e]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])if(ist(f(r+a,c+e),'N'))return[r+a,c+e];
  const d=von==='w'?1:-1;for(const e of[-1,1])if(ist(f(r+d,c+e),'P'))return[r+d,c+e];
  for(const a of[-1,0,1])for(const e of[-1,0,1]){if(!a&&!e)continue;if(ist(f(r+a,c+e),'K'))return[r+a,c+e];let y=r+a,x=c+e;while(f(y,x)===null){y+=a;x+=e;}if(ist(f(y,x),a&&e?'BQ':'RQ'))return[y,x];}
  return null;
}
const gegen=s=>s==='w'?'b':'w',koenigsfeld=(b,s)=>{const k=s==='w'?'K':'k';for(let r=0;r<b.length;r++){const c=b[r].indexOf(k);if(c>=0)return[r,c];}return null;};
export{koenigsfeld as koenig};
/* Normales Schach: Steht die Seite s im Schach? Liefert das Feld der Figur, die es gibt */
export const schach=(b,s)=>{const k=koenigsfeld(b,s);return k&&angriff(b,k[0],k[1],gegen(s));};
/* Alle erlaubten Züge [von Reihe, von Spalte, nach Reihe, nach Spalte, neue Figur]. Die fünfte Angabe gibt es nur bei der Umwandlung im normalen Schach */
export function zuege(S){
  if(!echt(S))return gen(S.b,S.turn);
  const b=S.b,w=S.turn==='w',d=w?-1:1,x=gegen(S.turn),out=[];
  for(const m of gen(b,S.turn)){const[r,c,r2,c2]=m;
    if(b[r][c]!==(w?'P':'p')){out.push(m);continue;}
    if(r2===0||r2===7)for(const t of'QRBN')out.push([r,c,r2,c2,t]);else out.push(m);
    if(c===c2&&r===(w?6:1)&&!b[r2+d][c])out.push([r,c,r2+d,c]);}
  if(S.ep){const[r,c]=S.ep;for(const e of[-1,1])if(b[r-d][c+e]===(w?'P':'p'))out.push([r-d,c+e,r,c]);}
  const z=w?7:0,frei=(...L)=>L.every(c=>!b[z][c]),ruhig=(...L)=>L.every(c=>!angriff(b,z,c,x));
  if(S.cr.includes(w?'K':'k')&&frei(5,6)&&ruhig(4,5,6))out.push([z,4,z,6]);
  if(S.cr.includes(w?'Q':'q')&&frei(1,2,3)&&ruhig(4,3,2))out.push([z,4,z,2]);
  return out.filter(m=>!schach(apply(b,m).n,S.turn));
}
/* Zug ausführen. turm: So zieht der Turm bei der Rochade mit. feld: Dort stand der Bauer, der en passant geschlagen wurde */
export function apply(b,[r,c,r2,c2,t]){
  const n=b.map(x=>x.slice()),X={n,cap:n[r2][c2]};let p=n[r][c];const w=isW(p),P=p.toUpperCase();
  if(P==='P'){if(r2===(w?0:b.length-1))p=w?t||'Q':(t||'Q').toLowerCase();else if(c!==c2&&!X.cap){X.feld=[r,c2];X.cap=n[r][c2];n[r][c2]=null;}}
  else if(P==='K'&&Math.abs(c2-c)===2){X.turm=c2>c?[r,7,r,5]:[r,0,r,3];n[r][X.turm[3]]=n[r][X.turm[1]];n[r][X.turm[1]]=null;}
  n[r2][c2]=p; n[r][c]=null; return X;
}
function evalB(b){
  let s=0;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const p=b[r][c];if(!p)continue;
    const t=p.toUpperCase(); let v=V[t];
    if(t!=='K')v+=(2.5-Math.abs(2.5-c))*5+(2.5-Math.abs(2.5-r))*5;
    if(t==='P')v+=(isW(p)?4-r:r-1)*12;
    s+=isW(p)?v:-v;}
  return s;
}

/* Reichen die Figuren im normalen Schach noch zum Mattsetzen? Nicht bei König gegen König, auch nicht mit nur einem Springer oder nur Läufern auf einer Feldfarbe */
function wenig(b){const L=[];b.forEach((z,r)=>z.forEach((p,c)=>{if(p&&!'Kk'.includes(p))L.push([p.toUpperCase(),(r+c)%2]);}));return !L.length||L.length===1&&L[0][0]==='N'||L.every(([t,f])=>t==='B'&&f===L[0][1]);}
/* Neuer Spielstand nach einem Zug. win: 'w' | 'b' | 'draw' | null. why bei Unentschieden: kings = nur noch Könige, none = kein Zug möglich,
   rep = dreimal dieselbe Stellung, long = 50 Züge pro Seite ohne Schlagen und Bauernzug. Im normalen Schach auch matt, patt und wenig = zu wenig Figuren */
export function next(S,m){
  const{n,cap}=apply(S.b,m),side=S.turn,other=gegen(side),bauer=S.b[m[0]][m[1]].toUpperCase()==='P',E=echt(S);
  const X={...S,b:n,last:m,turn:other,z:(S.z||0)+1,capW:S.capW.slice(),capB:S.capB.slice()};
  if(E){const weg={'7,4':'KQ','7,0':'Q','7,7':'K','0,4':'kq','0,0':'q','0,7':'k'},w=(weg[m[0]+','+m[1]]||'')+(weg[m[2]+','+m[3]]||'');X.cr=[...S.cr].filter(c=>!w.includes(c)).join('');
    const r=m[2],f=side==='w'?'p':'P';X.ep=bauer&&Math.abs(r-m[0])===2&&(n[r][m[3]-1]===f||n[r][m[3]+1]===f)?[(r+m[0])/2,m[3]]:null;}
  const k=abdruck(n,other,recht(X));X.seen=[...(cap||bauer?[]:S.seen||[]),k];
  if(cap){(isW(cap)?X.capB:X.capW).push(cap); if(cap.toUpperCase()==='K')X.win=side;}
  if(E&&!zuege(X).length){const s=!!schach(n,other);X.win=s?side:'draw';X.why=s?'matt':'patt';}
  if(!X.win){const why=E?wenig(n)?'wenig':null:n.flat().filter(Boolean).length===2?'kings':!gen(n,other).length?'none':null,w=why||(X.seen.filter(x=>x===k).length>2?'rep':X.seen.length>100?'long':null);if(w){X.win='draw';X.why=w;}}
  return X;
}
export const legal=(S,m)=>zuege(S).some(x=>x.length===m.length&&x.every((v,i)=>v===m[i]));
const LEVELS={easy:{depth:1,noise:120,rand:0.22,q:false},mid:{depth:2,noise:33,rand:0.03,q:false},hard:{depth:3,noise:6,rand:0,q:true}};
let useQ=false;
const capVal=(b,m)=>b[m[2]][m[3]]?V[b[m[2]][m[3]].toUpperCase()]:0;
function quies(b,side,a,bt,qd){
  const stand=evalB(b);
  if(side==='w'){if(stand>=bt||qd===0)return stand;if(stand>a)a=stand;}
  else{if(stand<=a||qd===0)return stand;if(stand<bt)bt=stand;}
  const ms=gen(b,side).filter(m=>b[m[2]][m[3]]).sort((x,y)=>capVal(b,y)-capVal(b,x));
  for(const m of ms){
    const{n,cap}=apply(b,m);
    if(cap.toUpperCase()==='K')return side==='w'?1e6:-1e6;
    const v=quies(n,side==='w'?'b':'w',a,bt,qd-1);
    if(side==='w'){if(v>a)a=v;}else{if(v<bt)bt=v;}
    if(a>=bt)break;
  }
  return side==='w'?a:bt;
}
function search(b,side,depth,a,bt){
  if(depth===0)return useQ?quies(b,side,a,bt,4):evalB(b);
  const ms=gen(b,side); if(!ms.length)return evalB(b);
  ms.sort((x,y)=>(b[y[2]][y[3]]?V[b[y[2]][y[3]].toUpperCase()]:0)-(b[x[2]][x[3]]?V[b[x[2]][x[3]].toUpperCase()]:0));
  if(side==='w'){let best=-1e9;for(const m of ms){const{n,cap}=apply(b,m);const v=cap&&cap.toUpperCase()==='K'?1e6+depth:search(n,'b',depth-1,a,bt);if(v>best)best=v;if(best>a)a=best;if(a>=bt)break;}return best;}
  let best=1e9;for(const m of ms){const{n,cap}=apply(b,m);const v=cap&&cap.toUpperCase()==='K'?-1e6-depth:search(n,'w',depth-1,a,bt);if(v<best)best=v;if(best<bt)bt=best;if(a>=bt)break;}return best;
}
/* Rechnet für Schwarz. remis: Züge, nach denen es sofort unentschieden steht – gut, wenn man schlechter steht, sonst nicht */
export function aiMove(board,level,remis=[]){
  const S={b:board}, L=LEVELS[level]||LEVELS.mid; useQ=L.q;
  const ms=gen(S.b,'b'); if(!ms.length)return null;
  const kc=ms.find(m=>S.b[m[2]][m[3]]&&S.b[m[2]][m[3]].toUpperCase()==='K');
  if(kc)return kc;
  if(L.rand&&Math.random()<L.rand)return ms[Math.floor(Math.random()*ms.length)];
  let best=1e9, pick=ms[0];
  for(const m of ms){const{n}=apply(S.b,m);
    const v=(remis.some(x=>x.every((y,i)=>y===m[i]))?0:search(n,'w',L.depth,-1e9,1e9))+Math.random()*L.noise;
    if(v<best){best=v;pick=m;}}
  return pick;
}
