// Prüft jedes Rätsel mit den Spielregeln aus engine.js (unabhängig vom schnellen Rechner): genau ein erster Zug führt in k Zügen sicher zum König, kürzer geht es nicht
import {RAETSEL} from '../../3d/raetsel.js';import {gen,apply} from '../../3d/engine.js';import {loesungen,taugt,abwehr,kuerzeste} from '../../3d/profi.js';
const K=c=>c&&c.toUpperCase()==='K';
const verliert=(b,k)=>{const M=gen(b,'b');if(!M.length)return false;for(const m of M){const{n,cap}=apply(b,m);if(K(cap))return false;}for(const m of M)if(!siegt(apply(b,m).n,k))return false;return true;};
const siegt=(b,k)=>{const M=gen(b,'w');if(M.some(m=>K(b[m[2]][m[3]])))return true;if(k<2)return false;return M.some(m=>verliert(apply(b,m).n,k-1));};
let gut=0,lang=0,erste={};for(const r of RAETSEL){const k=+r[0],b=[];for(let j=0;j<6;j++)b.push([...r.slice(1+j*6,7+j*6)].map(c=>c==='.'?null:c));
  const L=gen(b,'w').filter(m=>verliert(apply(b,m).n,k-1)),S=loesungen(b,k);let ok=L.length===1&&S.length===1&&L[0].join()===S[0].join()&&!siegt(b,k-1);
  let s=b,t=performance.now();let soll=k;for(let j=k;j>1&&ok;){if(j!==soll){ok=false;break;}const m=loesungen(s,j)[0];if(!m||!taugt(s,m,j)){ok=false;break;}s=apply(s,m).n;const z=abwehr(s,j-1);if(!z){ok=false;break;}s=apply(s,z).n;soll--;j=kuerzeste(s,j-1);}if(ok&&!loesungen(s,1).length)ok=false;lang=Math.max(lang,performance.now()-t);if(ok)gut++;else console.log('SCHLECHT',r,L.length,S.length);}
console.log('Rätsel',RAETSEL.length,'in Ordnung',gut,'längste Rechnung ms',lang.toFixed(0),'Reihenfolge',RAETSEL.map(r=>r[0]).join(''));
