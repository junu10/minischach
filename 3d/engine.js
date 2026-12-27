// Spielregeln und Computergegner (gleich wie im 2D-Mini-Schach)
export const V={P:100,N:300,R:500,Q:900,K:20000};
export const N=6, START=['rnqknr','pppppp','......','......','PPPPPP','RNQKNR'];
export const isW=p=>!!p&&p===p.toUpperCase();
/* Fingerabdruck einer Stellung samt Zugrecht, damit „dreimal dieselbe Stellung“ auffällt */
export function abdruck(b,turn){let h=turn==='w'?2166136261:84696351,g=turn==='w'?7:11;for(const r of b)for(const p of r){const c=p?p.charCodeAt(0):46;h=Math.imul(h^c,16777619);g=Math.imul(g^c,2654435761)+c|0;}return(h>>>0).toString(36)+(g>>>0).toString(36);}
/* z: Zahl der Züge. seen: Stellungen seit dem letzten Schlagen oder Bauernzug, davor kann sich nichts wiederholen */
export const fresh=mode=>{const b=START.map(r=>r.split('').map(c=>c==='.'?null:c));return{b,turn:'w',mode,win:null,last:null,capW:[],capB:[],z:0,seen:[abdruck(b,'w')]};};
export function gen(b,side){
  const out=[];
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
export function apply(b,[r,c,r2,c2]){
  const n=b.map(x=>x.slice()); let p=n[r][c]; const cap=n[r2][c2];
  if(p==='P'&&r2===0)p='Q'; if(p==='p'&&r2===N-1)p='q';
  n[r2][c2]=p; n[r][c]=null; return {n,cap};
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

/* Neuer Spielstand nach einem Zug. win: 'w' | 'b' | 'draw' | null. why bei Unentschieden: kings = nur noch Könige, none = kein Zug möglich,
   rep = dreimal dieselbe Stellung, long = 50 Züge pro Seite ohne Schlagen und Bauernzug */
export function next(S,m){
  const{n,cap}=apply(S.b,m), side=S.turn, other=side==='w'?'b':'w';
  const k=abdruck(n,other),X={...S,b:n,last:m,turn:other,z:(S.z||0)+1,capW:S.capW.slice(),capB:S.capB.slice(),seen:[...(cap||S.b[m[0]][m[1]].toUpperCase()==='P'?[]:S.seen||[]),k]};
  if(cap){(isW(cap)?X.capB:X.capW).push(cap); if(cap.toUpperCase()==='K')X.win=side;}
  if(!X.win){const why=n.flat().filter(Boolean).length===2?'kings':!gen(n,other).length?'none':X.seen.filter(x=>x===k).length>2?'rep':X.seen.length>100?'long':null;if(why){X.win='draw';X.why=why;}}
  return X;
}
export const legal=(S,m)=>gen(S.b,S.turn).some(x=>x.every((v,i)=>v===m[i]));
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
