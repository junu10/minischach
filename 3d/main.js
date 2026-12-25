// Spielablauf und Oberfläche
import {createWorld} from './world.js';
import {loadAssets} from './assets.js';
import {fresh,gen,next,legal,isW,aiMove} from './engine.js';
import {audio,sfx,unlock,setSfx,setMusic,setFlip,ducken} from './sound.js';
import {createNet,cleanCode} from './net.js';
let vt=0;
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search),dbg=q.has('debug');
const store={get(k){try{return JSON.parse(localStorage.getItem('ms3d-'+k));}catch(e){return null;}},set(k,v){try{v===null?localStorage.removeItem('ms3d-'+k):localStorage.setItem('ms3d-'+k,JSON.stringify(v));}catch(e){}}};

let S=fresh('ai'),hist=[],sel=null,moves=[],lock=false,gid=0,level=store.get('level')||'mid',me='w',dreh=store.get('dreh')!==false,blick=false,inMenu=true,playing=false,net=null,netInfo={},queue=[];
let world;

/* ---------- Computergegner im Hintergrund, damit nichts ruckelt ---------- */
let worker=null,wid=0;const waitW=new Map();
try{worker=new Worker(new URL('ai-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=e=>{const f=waitW.get(e.data.id);waitW.delete(e.data.id);f&&f(e.data.m);};
  worker.onerror=()=>{worker=null;for(const f of waitW.values())f(null);waitW.clear();};}catch(e){worker=null;}
const think=(b,l)=>new Promise(ok=>{if(!worker)return ok(aiMove(b,l));const id=++wid;waitW.set(id,m=>ok(m||aiMove(b,l)));worker.postMessage({id,b,level:l});});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Tipp gegen den Computer: Der Rechner zieht immer Schwarz, für Weiß wird das Brett dafür umgedreht */
const drehen=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse();
async function tipp(){
  if(lock||S.win||S.mode!=='ai'||S.turn!=='w')return;const g=gid,s=S;$('tip').disabled=true;
  const m=await think(drehen(S.b),'hard');$('tip').disabled=false;if(g!==gid||s!==S||lock||!m)return;
  const z=m.map(x=>5-x);sel=[z[0],z[1]];moves=[z];sfx('select',{x:z[1]-2.5});marks();world.zeigen(z);$('sub').textContent='Tipp: Tippe auf das markierte Feld';clearTimeout(vt);vt=setTimeout(draw,2600);
}

/* ---------- Anzeige ---------- */
const NAME={w:'Weiß',b:'Schwarz'},STUFE={easy:'Leicht',mid:'Mittel',hard:'Schwer'};
function draw(){
  const st=$('status'),sub=$('sub');let t='',s='',cls=S.turn;
  if(S.win){cls=S.win==='draw'?'':S.win;t='';}
  else if(S.mode==='ai'){t=S.turn==='w'?'Du bist am Zug':'Computer denkt …';s='Stufe '+STUFE[level];}
  else if(S.mode==='net'){t=S.turn===me?'Du bist am Zug':'Gegner ist am Zug';s=!netInfo.up?'Verbindung wird wiederhergestellt …':!netInfo.peer?'Warte auf deinen Gegner · Code '+(netInfo.code||''):'Du spielst '+NAME[me];}
  else t=NAME[S.turn]+' ist am Zug';
  st.textContent=t;st.className=cls;sub.textContent=s;
  $('undo').disabled=!hist.length||lock||S.mode==='net';$('tip').hidden=S.mode!=='ai';
  {const b=$('drehB');b.hidden=S.mode!=='two';b.setAttribute('aria-pressed',dreh);b.querySelector('use').setAttribute('href','#iDreh'+(dreh?'':'Aus'));}
  $('again').disabled=S.mode==='net'&&!(net&&net.ready());
  for(const[ids,an,n,i]of[[['sfxB','sfxH'],audio.on,'Ton','#iTon'],[['musB','musH'],audio.music,'Musik','#iMusik']])for(const id of ids){const b=$(id);b.lastElementChild.textContent=n+(an?' an':' aus');b.setAttribute('aria-pressed',an);b.querySelector('use').setAttribute('href',i+(an?'':'Aus'));}
  {const n=STUFE[level]||STUFE.mid,b=$('lv');b.firstElementChild.textContent=n;b.setAttribute('aria-label','Stufe: '+n+'. Antippen zum Ändern');}
  $('pMain').classList.toggle('has',!($('resume').hidden=!(playing||store.get('game')||store.get('net'))));
}
const marks=()=>world.mark(sel,moves,S.last,S.b);
function save(){if(S.mode!=='net'&&!q.has('finale'))store.set('game',S.win?null:{S,level});}
const quer=matchMedia('(orientation:landscape) and (max-height:560px)');
function pads(){const q=quer.matches;world.setPads({t:q?10:$('top').offsetHeight+6||84,b:q?10:$('bar').offsetHeight+6||72,links:q,m:!$('pMain').hidden?$('ctl').offsetHeight:document.querySelector('.sheet:not([hidden])')?.offsetHeight,mt:!$('pMain').hidden?$('hd').offsetHeight:0,mr:(document.querySelector('#menu>section:not([hidden])')?.getBoundingClientRect().right)||0});}
/* Wer sitzt unten? Online die eigene Farbe, zu zweit am selben Gerät immer der Spieler am Zug – oder bei ausgeschaltetem „Drehen“ durchgehend Weiß */
const unten=()=>S.mode==='net'?me==='b':S.mode==='two'&&dreh&&S.turn==='b';
function side(snap){blick=unten();world.setSide(blick,snap);setFlip(blick);}

/* ---------- Ablauf ---------- */
function begin(state,intro=true,sanft=false){
  gid++;ducken(false);S=state;sel=null;moves=[];lock=false;queue=[];playing=true;$('end').hidden=true;
  world.setBoard(S,intro,sanft);world.setTurn(S.win?null:S.turn,true);show(null);side(true);marks();draw();save();
  if(S.win)end(false);else ai();
}
function show(p){ // p: null = Brett, sonst Menüseite
  const aus=p==='pMain'&&playing&&S.win&&S.mode!=='net';if(aus){gid++;ducken(false);playing=lock=false;S=fresh(S.mode);hist=[];sel=null;moves=[];} // zu Ende gespielt: Die Startseite zeigt wieder die Grundstellung
  inMenu=!!p;$('hud').hidden=!!p;$('menu').hidden=!p;for(const i of['pMain','pNet','pRules'])$(i).hidden=i!==p;
  if(p)$('end').hidden=true;else if(S.win&&playing)$('end').hidden=false;
  draw();pads();world.setMenu(!!p);if(aus){world.setBoard(S,true);marks();}if(!p)side(true);
}
async function play(m,remote){
  const g=gid,p=S.b[m[0]][m[1]],cap=S.b[m[2]][m[3]],n=next(S,m),ch=n.b[m[2]][m[3]];
  if(S.mode!=='net')hist.push(S);S=n;sel=null;moves=[];lock=true;
  if(S.mode==='net'&&!remote)net.send(S);
  save();draw();
  const brain=S.mode==='ai'&&S.turn==='b'&&!S.win?think(S.b,level):null;
  await world.animateMove(m,cap,ch!==p?ch:null);
  if(g!==gid)return;
  lock=false;marks();world.setTurn(S.win?null:S.turn);
  if(S.win){end(true);return;}
  if(S.mode==='two')setTimeout(()=>{if(g===gid&&!lock&&!inMenu&&unten()!==blick)side(false);},cap?1000:250);
  draw();
  if(brain){lock=true;const[a]=await Promise.all([brain,sleep(460)]);if(g!==gid)return;lock=false;if(a)play(a);}
  else if(queue.length)drain();
}
async function ai(){if(S.mode!=='ai'||S.turn!=='b'||S.win)return;const g=gid;lock=true;const[a]=await Promise.all([think(S.b,level),sleep(500)]);if(g===gid&&a){lock=false;play(a);}}
function end(sound){
  const mine=S.mode==='ai'?'w':S.mode==='net'?me:S.win,w=S.win;
  if(sound){sfx(w==='draw'?'join':w===mine?'win':'lose');const g=gid;setTimeout(()=>{if(g===gid)ducken(false);},4200);} // erst wenn der Schlussklang ausläuft, kommt die Musik zurück
  $('endT').textContent=w==='draw'?'Unentschieden':NAME[w]+' gewinnt';$('end').className=w;$('end').hidden=inMenu;draw();
}
function tap({sq,pc,sd=1,pd=1}){
  unlock();if(lock||S.win||inMenu)return;
  if(S.mode==='ai'&&S.turn!=='w')return;
  if(S.mode==='net'&&(!net||!net.ready()||S.turn!==me))return;
  const mv=a=>a&&moves.find(m=>m[2]===a[0]&&m[3]===a[1]),own=a=>a&&S.b[a[0]][a[1]]&&(S.turn==='w')===isW(S.b[a[0]][a[1]]);
  // Tippt man eine andere eigene Figur an, wird sie gewählt – kein versehentlicher Zug aufs Feld dahinter
  const same=pc&&sel&&pc[0]===sel[0]&&pc[1]===sel[1],m=sel&&(mv(pc)||((!own(pc)||same||sd<pd)&&mv(sq)));
  if(m){play(m);return;}
  const s=own(pc)?pc:own(sq)?sq:null;
  if(s&&!(sel&&s[0]===sel[0]&&s[1]===sel[1])){sel=s;moves=gen(S.b,S.turn).filter(x=>x[0]===s[0]&&x[1]===s[1]);sfx('select',{r:isW(S.b[s[0]][s[1]])?1.2:.85,x:s[1]-2.5});}
  else{sel=null;moves=[];}
  marks();
}

/* ---------- Online ---------- */
function getNet(){
  return net||(net=createNet({
    onStatus(i){netInfo=i;if(i.started){$('nText').textContent=i.peer?'Dein Gegner ist da.':'Schick den Link an deinen Gegner. Du kannst ruhig zu WhatsApp wechseln.';}else if(i.text)$('nText').textContent=i.text;
      $('code').textContent=i.code||'';$('inv').hidden=!(i.host&&i.started);if(i.code){const l=link(i.code);$('wa').href='https://wa.me/?text='+encodeURIComponent('Spiel Mini-Schach mit mir! Einfach öffnen: '+l);}
      if(S.mode==='net')draw();},
    onPeer(){sfx('join');if(inMenu&&!$('pNet').hidden&&S.mode==='net')show(null);},
    onState(n,first){n={...n,mode:'net'};
      if(first){me=net.isHost?'w':'b';store.set('net',{code:net.code,host:net.isHost});const waitHere=net.isHost&&!n.last;gid++;hist=[];S=n;if(waitHere){sel=null;moves=[];lock=false;playing=true;world.setBoard(S,false);draw();}else begin(n);return;}
      queue.push(n);if(!lock)drain();}
  }));
}
function drain(){
  if(lock||!queue.length)return;const n=queue.shift(),m=n.last;
  if(m&&!S.win&&legal(S,m)&&JSON.stringify(next(S,m).b)===JSON.stringify(n.b)){play(m,true);return;}
  if(JSON.stringify(n)!==JSON.stringify(S)){const rest=queue;begin(n,!n.last,true);queue=rest;}
  if(queue.length)drain();
}
const link=c=>location.origin+location.pathname+'#'+c;
function netPage(wait){show('pNet');$('nStart').hidden=wait;$('nWait').hidden=!wait;$('inv').hidden=true;$('nText').textContent='';$('code').textContent='';pads();}
function join(c,asHost){c=cleanCode(c);if(c.length!==5){$('codeIn').focus();return;}playing=false;netPage(true);getNet().join(c,asHost);}
function leaveNet(){if(net)net.stop();store.set('net',null);}

function init(){
  window.belegt=()=>playing||!inMenu||!!(net&&net.code); // dann lädt sich die Seite nicht von selbst neu (siehe index.html)
  const on=(i,f)=>$(i).addEventListener('click',()=>{unlock();sfx('ui');f();});
  on('lv',()=>{const L=Object.keys(STUFE);level=L[(L.indexOf(level)+1)%L.length];store.set('level',level);draw();});
  on('go',()=>{leaveNet();hist=[];begin(fresh('ai'));});
  document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>{sfx('ui');show('pMain');}));
  on('mTwo',()=>{leaveNet();hist=[];begin(fresh('two'));});
  on('mNet',()=>netPage(!!(net&&net.code&&S.mode==='net')&&(getNet(),true)));
  on('host',()=>{playing=false;netPage(true);getNet().host(fresh('net'));});
  on('join',()=>join($('codeIn').value));$('codeIn').addEventListener('keydown',e=>{if(e.key==='Enter')join($('codeIn').value);});
  on('enter',()=>begin(S,!S.last));
  on('copy',async()=>{const l=link(net.code);try{await navigator.clipboard.writeText(l);$('copy').textContent='Kopiert';}catch(e){$('nText').textContent=l;}setTimeout(()=>$('copy').textContent='Link kopieren',2000);});
  on('resume',()=>{if(playing){show(null);marks();return;}const n=store.get('net'),g=store.get('game');if(g&&g.S){level=g.level||level;hist=[];begin(g.S,false);}else if(n)join(n.code,n.host);});
  on('rulesB',()=>show('pRules'));
  for(const i of['sfxB','sfxH'])on(i,()=>{setSfx(!audio.on);draw();});for(const i of['musB','musH'])on(i,()=>{setMusic(!audio.music);draw();});
  on('menuBtn',()=>show('pMain'));on('view',()=>{const v=world.nextView();side(false);$('sub').textContent='Ansicht: '+['Schräg','Von oben','Flach'][v];clearTimeout(vt);vt=setTimeout(draw,1600);});
  on('tip',tipp);
  on('drehB',()=>{dreh=!dreh;store.set('dreh',dreh);draw();if(!S.win){$('sub').textContent=dreh?'Brett dreht sich mit':'Brett bleibt stehen';clearTimeout(vt);vt=setTimeout(draw,2400);if(!lock&&unten()!==blick)side(false);}});
  on('undo',()=>{if(lock||!hist.length)return;let s=hist.pop();if(s.mode==='ai'&&s.turn==='b'&&hist.length)s=hist.pop();begin(s,false,true);});
  const again=()=>{const n=fresh(S.mode);if(S.mode==='net'){if(!net.ready())return;net.send(n);}hist=[];begin(n);};
  on('again',again);on('endB',again);
  addEventListener('resize',pads);if(document.fonts)document.fonts.ready.then(pads);
  addEventListener('pointerdown',()=>unlock(),{capture:true,once:true});
  addEventListener('gesturestart',e=>e.preventDefault()); // iPhone: Seite nicht mit zwei Fingern vergrößern
  const bg=()=>{const c=getComputedStyle(document.body).backgroundColor;world.setBg(c);const t=document.querySelector('meta[name=theme-color]');if(t)t.content=c;};bg();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',bg);
  world.setBoard(S,true);show('pMain');
  $('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);
  const h=cleanCode(location.hash.slice(1));
  if(h.length===5){history.replaceState(null,'',location.pathname+location.search);const n=store.get('net');join(h,!!(n&&n.code===h&&n.host));}
  // Adresse mit ?finale: Probestellung, in der beide Damen sofort den König schlagen können. Gespeicherte Partien bleiben unberührt
  else if(q.has('finale'))begin({...fresh('two'),b:['r..k.r','p.p..p','.n....','.p.Q..','P.P.qP','.N.K.R'].map(r=>[...r].map(c=>c==='.'?null:c))},false);
  if(dbg)window.dbg={world,play,tap,get sel(){return sel;},clear(){sel=null;moves=[];marks();},get S(){return S;},set S(v){S=v;},begin,get lock(){return lock;}};
}

/* ---------- Start: erst laden, dann aufbauen ---------- */
async function start(){
  const c=document.createElement('canvas');if(!c.getContext('webgl2'))throw Object.assign(Error('webgl'),{gl:true});
  const A=await loadAssets(p=>{$('bal').style.transform='scaleX('+p+')';});
  world=createWorld($('cv'),sfx,A,{onTap:tap,leise:ducken,buzz:p=>{if(audio.on&&navigator.vibrate)try{navigator.vibrate(p);}catch(e){}},manual:q.has('manual'),level:q.has('q')?+q.get('q'):undefined});
  init();
}
start().catch(e=>{console.error(e);$('load')?.remove();$('menu').hidden=true;$('fail').hidden=false;if(!e.gl){$('failT').textContent='Das Laden hat nicht geklappt. Prüfe deine Verbindung und lade die Seite neu.';$('failH').textContent='Ups';}});
