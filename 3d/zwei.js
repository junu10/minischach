// 2D-Ansicht: flaches Brett mit Schachsymbolen. Liegt über dem 3D-Brett, das solange ruht
/* Eigene Symbole, Feld 48×48: Umriss, feine Linien innen, was davor liegt */
const FUSS='M13 38.500h22c1.700 0 3 1.300 3 3v2H10v-2c0-1.700 1.300-3 3-3z',kugel=(x,y,r=2.4)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
const FIG={
  P:['M24 9a6.400 6.400 0 0 0-4.100 11.300c-2 .8-3.400 2.100-3.900 3.700h4.700c-.3 5.600-2.500 9.700-7.200 12.300-.9.500-1.400 1.300-1.500 2.200h24c-.1-.9-.6-1.700-1.500-2.200-4.700-2.600-6.900-6.700-7.200-12.300H32c-.5-1.600-1.900-2.900-3.900-3.700A6.400 6.400 0 0 0 24 9z','M20.700 24h6.600'],
  R:['M11.500 8.500h6v4h3.700v-4h5.600v4h3.700v-4h6V17l-4.200 3.600L33.600 34l2.900 2.300v2.200h-25v-2.200l2.900-2.300 1.300-13.400L11.500 17z','M15.700 20.600h16.600M14.400 34h19.200M11.500 17h25'],
  B:['M24 4.700a2.700 2.700 0 0 0-1.700 4.800C17 13.400 13.700 18 13.700 23c0 3.700 1.800 6.300 4.500 7.800L17 34.600c-2.200.5-3.700 1.800-4.300 3.900h22.600c-.6-2.100-2.100-3.400-4.300-3.900l-1.200-3.800c2.700-1.500 4.500-4.100 4.500-7.800 0-5-3.300-9.600-8.600-13.500A2.700 2.700 0 0 0 24 4.700z','M18.200 30.800h11.600M17 34.600h14M28.200 14.700l-5 6.300'],
  Q:['M12.700 31.800 8.300 15.500 14.300 23.500 15.700 12 20.200 22.300 24 9.500 27.800 22.300 32.300 12 33.700 23.500 39.700 15.500 35.300 31.800 36.500 35.800V38.500H11.500V35.800z','M12.700 31.800h22.600M11.500 35.800h25',kugel(8,13.800)+kugel(15.400,10.300)+kugel(24,7.600)+kugel(32.600,10.300)+kugel(40,13.800)],
  K:['M22.300 3h3.400v3h3v3.300h-3v4.500c1.600 1 2.700 2.600 3.100 4.700 1.800-1.700 3.900-2.600 6.200-2.600 4.400 0 7.500 3.100 7.500 7.100 0 3.700-2.500 6.900-6.900 9.900l.9 2.700v2.900h-25v-2.900l.9-2.700C8 29.900 5.500 26.700 5.500 23c0-4 3.100-7.100 7.500-7.100 2.300 0 4.400.9 6.200 2.600.4-2.100 1.500-3.700 3.100-4.700V9.300h-3V6h3z','M12.400 32.900c7.400-2.300 15.800-2.300 23.200 0M24 30.800v-6.500M11.500 36h25'],
  N:['M21.500 10.200 22 5.500l4.700 3.600C34.800 11 38.300 18.600 37.500 38.500H15.300c-.3-6.600 6.800-8.500 6.600-14.700-1.900 1.500-3.500 1.800-5.300 2.400-1.900.700-2.400 2.800-4.200 3.600-2.600 1.100-5.900-1.300-5.500-4.300.4-2.800 3.600-5.300 4.900-8.800.7-2 1.400-4.500 9.700-6.500z','M18 16.200v.1M10.300 25.600v.1M28.200 13.200c3.900 4.300 5.300 11 5 20.800']};
const weiss=p=>p===p.toUpperCase(),bild=p=>{const[a,l,v]=FIG[p.toUpperCase()];return`<svg viewBox="0 0 48 48" class="${weiss(p)?'w':'b'}" aria-hidden="true"><path d="${a}"/><path d="${FUSS}"/>${v?`<path d="${v}"/>`:''}<path class="l" d="${l}"/></svg>`;};
const RANG='QRBNP';
export function createZwei(el,sfx,{onTap}){
  const B=document.createElement('div'),T=[document.createElement('div'),document.createElement('div')],ruhig=matchMedia('(prefers-reduced-motion: reduce)').matches;B.className='brett2';T.forEach(t=>{t.className='weg2';});el.append(T[0],B,T[1]);
  let N=0,F=[],fig=new Map(),dreh=false,an=false,platz=null; // F: Felder, fig: Figuren nach Feld, dreh: Schwarz sitzt unten
  const k=(r,c)=>r*N+c,ort=(r,c)=>dreh?[N-1-c,N-1-r]:[c,r],stell=(e,r,c)=>{const[x,y]=ort(r,c);e.style.transform=`translate(${x*100}%,${y*100}%)`;};
  function felder(n){
    N=n;B.replaceChildren();F=[];fig.clear();B.style.setProperty('--n',n);
    for(let r=0;r<n;r++)for(let c=0;c<n;c++){const f=document.createElement('i');f.className='f2 '+((r+c)%2?'d':'h');f.style.backgroundPosition=`${(c*37+r*61)%100}% ${(r*43+c*29)%100}%`;B.append(f);F.push(f);}
  }
  /* Buchstaben und Zahlen stehen immer am linken und unteren Rand */
  function lage(){F.forEach((f,i)=>{const r=i/N|0,c=i%N,[x,y]=ort(r,c);stell(f,r,c);f.dataset.z=x?'':N-r;f.dataset.b=y===N-1?'abcdefgh'[c]:'';});for(const[i,e]of fig)stell(e,i/N|0,i%N);}
  function neu(p,r,c){const e=document.createElement('span');e.className='p2';e.innerHTML=bild(p);e.dataset.p=p;stell(e,r,c);B.append(e);fig.set(k(r,c),e);return e;}
  /* Geschlagene Figuren: bei dem, der sie geschlagen hat, nach Wert geordnet */
  function beute(S){const ich=dreh?'b':'w';T.forEach((t,i)=>{const meine=(i===1)===(ich==='w'),L=[...S.capW,...S.capB].filter(p=>weiss(p)!==meine&&p.toUpperCase()!=='K').sort((a,b)=>RANG.indexOf(a.toUpperCase())-RANG.indexOf(b.toUpperCase()));t.innerHTML=L.map(bild).join('');});}
  let stand=null;
  function setBoard(S){stand=S;if(S.b.length!==N)felder(S.b.length);for(const e of B.querySelectorAll('.p2'))e.remove();fig.clear();S.b.forEach((z,r)=>z.forEach((p,c)=>p&&neu(p,r,c)));lage();beute(S);mark(null);masse();}
  function mark(sel,moves=[],last=null,b=null){for(const f of F)f.classList.remove('sel','last','zug','hit');for(const e of fig.values())e.classList.remove('hoch');const on=(r,c,n)=>F[k(r,c)]&&F[k(r,c)].classList.add(n);
    if(last){on(last[0],last[1],'last');on(last[2],last[3],'last');}for(const m of moves)on(m[2],m[3],b&&b[m[2]][m[3]]?'hit':'zug');if(sel){on(sel[0],sel[1],'sel');const e=fig.get(k(...sel));if(e)e.classList.add('hoch');}}
  const lauf=(e,K,o)=>e.animate(K,{fill:'both',...o,duration:ruhig?1:o.duration}).finished.catch(()=>{});
  const weg=(e,ms)=>lauf(e.firstChild,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(.4)'}],{duration:ms,easing:'ease-in'}).then(()=>e.remove());
  /* König fällt: Er zittert, kippt um, und das Brett bebt kurz */
  async function koenigFaellt(e){e.classList.add('vorn');sfx('riss');await lauf(e.firstChild,[0,-5,6,-7,8,0].map(w=>({transform:`rotate(${w}deg)`})),{duration:380});sfx('knall',{v:.5});B.animate([0,-5,5,-3,2,0].map(x=>({transform:`translateX(${x}px)`})),{duration:ruhig?1:320});
    await lauf(e.firstChild,[{transform:'none'},{transform:'rotate(98deg) translate(4%,-6%)'},{transform:'rotate(90deg) translate(6%,-4%)'}],{duration:460,easing:'cubic-bezier(.5,0,.8,.6)'});e.classList.add('tot');}
  /* m: Zug, S: Stand danach, promo: neue Figur, turm: Zug des Turms bei der Rochade, feld: dort steht der en passant geschlagene Bauer */
  async function zug(m,S,promo,{turm,feld}={}){
    const e=fig.get(k(m[0],m[1])),z=k(m[2],m[3]),q=feld?k(...feld):z,v=fig.get(q);stand=S;if(!e)return;mark(null,[],m);fig.delete(k(m[0],m[1]));if(v)fig.delete(q);fig.set(z,e);const koenig=v&&v.dataset.p.toUpperCase()==='K';e.classList.add('vorn');
    const fahr=(x,a,b)=>{const w=Math.hypot(b[0]-a[0],b[1]-a[1]),p=([x,y])=>`translate(${x*100}%,${y*100}%)`;return lauf(x,[{transform:p(a)},{transform:p(b)}],{duration:150+Math.min(4,w)*38,easing:'cubic-bezier(.35,.05,.25,1)'}).then(()=>{for(const n of x.getAnimations())n.cancel();});};
    const L=[fahr(e,ort(m[0],m[1]),ort(m[2],m[3]))];stell(e,m[2],m[3]);
    if(turm){const t=fig.get(k(turm[0],turm[1]));if(t){fig.delete(k(turm[0],turm[1]));fig.set(k(turm[2],turm[3]),t);L.push(fahr(t,ort(turm[0],turm[1]),ort(turm[2],turm[3])));stell(t,turm[2],turm[3]);}}
    await Promise.all(L);e.classList.remove('vorn');sfx(v?'schlag':'zug');
    if(v&&!koenig)weg(v,170);if(koenig){await koenigFaellt(v);await weg(v,420);}
    if(promo){sfx('promote');e.innerHTML=bild(promo);e.dataset.p=promo;lauf(e.firstChild,[{transform:'scale(.3)'},{transform:'scale(1.18)'},{transform:'none'}],{duration:320});}
    beute(S);
  }
  async function matt(r,c){const e=fig.get(k(r,c));if(e)await koenigFaellt(e);}
  /* Platz zwischen Überschrift und Knöpfen. p: [links, oben, rechts, unten], quer: geschlagene Figuren neben statt über dem Brett */
  function masse(p=platz,quer=platz&&platz.quer){if(!p)return;platz=p;p.quer=quer;const b=p[2]-p[0],h=p[3]-p[1],st=quer?0:Math.min(30,Math.max(20,h*.05)),g=Math.floor(Math.min(quer?b-2*26:b,h-2*(st+(st?6:0)),860)/N)*N;
    Object.assign(el.style,{left:p[0]+'px',top:p[1]+'px',width:b+'px',height:h+'px'});el.classList.toggle('quer',!!quer);el.style.setProperty('--g',Math.max(N*20,g)+'px');el.style.setProperty('--st',(quer?24:st)+'px');}
  el.addEventListener('click',e=>{const q=B.getBoundingClientRect(),x=Math.floor((e.clientX-q.left)/q.width*N),y=Math.floor((e.clientY-q.top)/q.height*N);onTap({sq:x<0||y<0||x>=N||y>=N?null:dreh?[N-1-y,N-1-x]:[y,x],pc:null});});
  return{get an(){return an;},zeig(b){an=b;el.hidden=!b;},setBoard,mark,zug,matt,masse,side(b,sofort){if(dreh===b)return;dreh=b;if(!sofort&&!ruhig){B.classList.add('dreht');setTimeout(()=>B.classList.remove('dreht'),520);}if(N)lage();if(stand)beute(stand);},feld(r,c){const q=F[k(r,c)].getBoundingClientRect();return[q.left+q.width/2,q.top+q.height/2];}};
}
