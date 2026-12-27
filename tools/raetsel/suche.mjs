// Sucht Rätsel: Stellungen aus gespielten Partien, in denen Weiß den König in genau k Zügen erzwingen kann und nur ein erster Zug dafür taugt. suche.mjs <Sekunden> <Startzahl>
import {gen,next,fresh,isW,aiMove} from '../../3d/engine.js';import {loesungen,profi} from '../../3d/profi.js';import fs from 'fs';
const um=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse(),SEK=+process.argv[2]||60,W={P:1,N:3,R:5,Q:9,K:0},ende=Date.now()+SEK*1000,O={2:[],3:[],4:[]},da=new Set();
const wert=(b,w)=>b.flat().reduce((s,p)=>s+(p&&isW(p)===w?W[p.toUpperCase()]:0),0),schl=(b,m)=>b[m[2]][m[3]];
while(Date.now()<ende){let S=fresh('two');const st=()=>Math.random()<.5?'mid':'hard';
  for(let z=0;z<90&&!S.win;z++){const w=S.turn==='w';
    if(z>7){const b=w?S.b:um(S.b),t=b.map(r=>r.map(p=>p||'.').join('')).join('');
      if(!da.has(t)){da.add(t);const d=wert(b,true)-wert(b,false);const I={};if(d<=4&&b.flat().filter(Boolean).length>=5&&(profi(um(b),[],22,I),I.wert>29000)&&loesungen(b,1).length===0){
        for(const k of[2,3,4]){if(k===4&&b.flat().filter(Boolean).length>17)break;const L=loesungen(b,k);if(L.length>1)break;if(L.length===1){const m=L[0],q=schl(b,m),f=b[m[0]][m[1]].toUpperCase();
          const g=b.map(x=>x.slice());g[m[2]][m[3]]=g[m[0]][m[1]];g[m[0]][m[1]]=null;const opfer=gen(g,'b').some(x=>x[2]===m[2]&&x[3]===m[3]);
          O[k].push({t,k,m,q,f,opfer,d,n:b.flat().filter(Boolean).length,note:(q?-3:2)+(opfer?3:0)-Math.max(0,d)*.4+(f==='Q'?0:1.5)});break;}}}}}
    const f=m=>w?m.map(x=>5-x):m;const m=Math.random()<.12?gen(S.b,S.turn)[Math.floor(Math.random()*gen(S.b,S.turn).length)]:f(aiMove(w?um(S.b):S.b,st()));S=next(S,m);}
}
fs.writeFileSync(`/tmp/raetsel_${process.argv[3]||1}.json`,JSON.stringify(O));console.log(Object.entries(O).map(([k,v])=>k+': '+v.length+' (Opfer '+v.filter(x=>x.opfer).length+')').join(' | '));
