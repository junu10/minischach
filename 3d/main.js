// Spielablauf und Oberfläche
import {createWorld} from './world.js';
import {loadAssets} from './assets.js';
import {fresh,gen,next,legal,isW,aiMove} from './engine.js';
import {audio,sfx,unlock,setSfx,setMusic,setFlip} from './sound.js';
import {createNet,cleanCode} from './net.js';
let vt=0;
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search),dbg=q.has('debug');
const store={get(k){try{return JSON.parse(localStorage.getItem('ms3d-'+k));}catch(e){return null;}},set(k,v){try{v===null?localStorage.removeItem('ms3d-'+k):localStorage.setItem('ms3d-'+k,JSON.stringify(v));}catch(e){}}};

let S=fresh('ai'),hist=[],sel=null,moves=[],lock=false,gid=0,level=store.get('level')||'mid',me='w',inMenu=true,playing=false,net=null,netInfo={},queue=[];
let world;

/* ---------- Computergegner im Hintergrund, damit nichts ruckelt ---------- */
let worker=null,wid=0;const waitW=new Map();
try{worker=new Worker(new URL('ai-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=e=>{const f=waitW.get(e.data.id);waitW.delete(e.data.id);f&&f(e.data.m);};
  worker.onerror=()=>{worker=null;for(const f of waitW.values())f(null);waitW.clear();};}catch(e){worker=null;}
const think=(b,l)=>new Promise(ok=>{if(!worker)return ok(aiMove(b,l));const id=++wid;waitW.set(id,m=>ok(m||aiMove(b,l)));worker.postMessage({id,b,level:l});});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Steht der König von side auf einem angegriffenen Feld? Dann dieses Feld, sonst null */
const bedroht=(b,side)=>{const m=gen(b,side==='w'?'b':'w').find(m=>{const q=b[m[2]][m[3]];return q&&q.toUpperCase()==='K';});return m?[m[2],m[3]]:null;};
/* Tipp: Der Computergegner zieht immer Schwarz – für Weiß wird das Brett dafür umgedreht */
const drehen=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse();
async function tipp(){
  if(lock||S.win||S.mode==='net'||(S.mode==='ai'&&S.turn!=='w'))return;const g=gid,s=S,w=S.turn==='w';$('tip').disabled=true;
  const m=await think(w?drehen(S.b):S.b,'hard');$('tip').disabled=false;if(g!==gid||s!==S||lock||!m)return;
  const z=w?m.map(x=>5-x):m;sel=[z[0],z[1]];moves=[z];sfx('select',{x:z[1]-2.5});marks();$('sub').textContent='Tipp: Tippe auf das markierte Feld';clearTimeout(vt);vt=setTimeout(draw,2600);
}

/* Aufstellung nur für das Startbild: Springer greift König an */
const HERO=['......','p.....','.p...p','...k..','..N...','P....P'];
/* ---------- Anzeige ---------- */
const NAME={w:'Weiß',b:'Schwarz'};
function draw(){
  const st=$('status'),sub=$('sub');let t='',s='',cls=S.turn;
  if(S.win){cls=S.win==='draw'?'':S.win;t='';}
  else if(S.mode==='ai'){t=S.turn==='w'?'Du bist am Zug':'Computer denkt …';s='Stufe '+{easy:'Leicht',mid:'Mittel',hard:'Schwer'}[level];}
  else if(S.mode==='net'){t=S.turn===me?'Du bist am Zug':'Gegner ist am Zug';s=!netInfo.up?'Verbindung wird wiederhergestellt …':!netInfo.peer?'Warte auf deinen Gegner · Code '+(netInfo.code||''):'Du spielst '+NAME[me];}
  else t=NAME[S.turn]+' ist am Zug';
  const not=!S.win&&!lock&&bedroht(S.b,S.turn),ich=S.mode==='ai'?S.turn==='w':S.mode==='net'?S.turn===me:true;if(not&&ich)t=S.mode==='two'?NAME[S.turn]+': König bedroht!':'Dein König ist bedroht!';
  st.textContent=t;st.className=cls+(not&&ich?' not':'');sub.textContent=s;
  $('undo').disabled=!hist.length||lock||S.mode==='net';$('tip').hidden=S.mode==='net';
  $('again').disabled=S.mode==='net'&&!(net&&net.ready());
  $('sfxB').lastElementChild.textContent=audio.on?'Ton an':'Ton aus';$('sfxB').setAttribute('aria-pressed',audio.on);
  $('musB').lastElementChild.textContent=audio.music?'Musik an':'Musik aus';$('musB').setAttribute('aria-pressed',audio.music);
  document.querySelectorAll('[data-lv]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lv===level));
  $('pMain').classList.toggle('has',!($('resume').hidden=!(playing||store.get('game')||store.get('net'))));
}
const marks=()=>world.mark(sel,moves,S.last,S.b,S.win||lock?null:bedroht(S.b,S.turn));
function save(){if(S.mode!=='net')store.set('game',S.win?null:{S,level});}
const quer=matchMedia('(orientation:landscape) and (max-height:560px)');
function pads(){const q=quer.matches;world.setPads({t:q?10:$('top').offsetHeight+6||84,b:q?10:$('bar').offsetHeight+6||72,links:q,m:!$('pMain').hidden?$('ctl').offsetHeight:document.querySelector('.sheet:not([hidden])')?.offsetHeight,mt:!$('pMain').hidden?$('hd').offsetHeight:0});}
function side(snap){const b=S.mode==='net'?me==='b':S.mode==='two'?S.turn==='b':false;world.setSide(b,snap);setFlip(b);}

/* ---------- Ablauf ---------- */
function begin(state,intro=true){
  gid++;S=state;sel=null;moves=[];lock=false;queue=[];playing=true;$('end').hidden=true;
  world.setBoard(S,intro);world.setTurn(S.win?null:S.turn,true);show(null);side(true);marks();draw();save();
  if(S.win)end(false);else ai();
}
function show(p){ // p: null = Brett, sonst Menüseite
  inMenu=!!p;$('hud').hidden=!!p;$('menu').hidden=!p;for(const i of['pMain','pNet','pRules'])$(i).hidden=i!==p;
  if(p)$('end').hidden=true;else if(S.win&&playing)$('end').hidden=false;
  draw();pads();world.setMenu(!!p,playing);if(!p)side(true);
}
async function play(m,remote){
  const g=gid,p=S.b[m[0]][m[1]],cap=S.b[m[2]][m[3]],n=next(S,m),ch=n.b[m[2]][m[3]];
  if(S.mode!=='net')hist.push(S);S=n;sel=null;moves=[];lock=true;
  if(S.mode==='net'&&!remote)net.send(S);
  save();draw();
  const brain=S.mode==='ai'&&S.turn==='b'&&!S.win?think(S.b,level):null;
  await world.animateMove(m,cap,ch!==p?ch:null);
  if(g!==gid)return;
  lock=false;marks();world.setTurn(S.win?null:S.turn);if(!S.win&&bedroht(S.b,S.turn))sfx('doom',{v:.4,r:1.25});
  if(S.win){end(true);return;}
  if(S.mode==='two')setTimeout(()=>{if(g===gid&&!lock&&!inMenu)side(false);},cap?650:250);
  draw();
  if(brain){lock=true;const[a]=await Promise.all([brain,sleep(300)]);if(g!==gid)return;lock=false;if(a)play(a);}
  else if(queue.length)drain();
}
async function ai(){if(S.mode!=='ai'||S.turn!=='b'||S.win)return;const g=gid;lock=true;const[a]=await Promise.all([think(S.b,level),sleep(500)]);if(g===gid&&a){lock=false;play(a);}}
function end(sound){
  const mine=S.mode==='ai'?'w':S.mode==='net'?me:S.win,w=S.win;
  if(sound)sfx(w==='draw'?'join':w===mine?'win':'lose');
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
      $('code').textContent=i.code||'';$('inv').hidden=!(i.host&&i.started);if(i.code){const l=link(i.code);$('wa').href='https://wa.me/?text='+encodeURIComponent('Spiel Schach 3D mit mir! Einfach öffnen: '+l);}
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
  if(JSON.stringify(n)!==JSON.stringify(S)){const rest=queue;begin(n,!n.last);queue=rest;}
  if(queue.length)drain();
}
const link=c=>location.origin+location.pathname+'#'+c;
function netPage(wait){show('pNet');$('nStart').hidden=wait;$('nWait').hidden=!wait;$('inv').hidden=true;$('nText').textContent='';$('code').textContent='';pads();}
function join(c,asHost){c=cleanCode(c);if(c.length!==5){$('codeIn').focus();return;}playing=false;netPage(true);getNet().join(c,asHost);}
function leaveNet(){if(net)net.stop();store.set('net',null);}

function init(){
  const on=(i,f)=>$(i).addEventListener('click',()=>{unlock();sfx('ui');f();});
  document.querySelectorAll('[data-lv]').forEach(b=>b.addEventListener('click',()=>{unlock();sfx('ui');level=b.dataset.lv;store.set('level',level);draw();}));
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
  on('sfxB',()=>{setSfx(!audio.on);draw();});on('musB',()=>{setMusic(!audio.music);draw();});
  on('menuBtn',()=>show('pMain'));on('view',()=>{const v=world.nextView();side(false);$('sub').textContent='Ansicht: '+['Schräg','Von oben','Flach'][v];clearTimeout(vt);vt=setTimeout(draw,1600);});
  on('tip',tipp);
  on('undo',()=>{if(lock||!hist.length)return;let s=hist.pop();if(s.mode==='ai'&&s.turn==='b'&&hist.length)s=hist.pop();begin(s,false);});
  const again=()=>{const n=fresh(S.mode);if(S.mode==='net'){if(!net.ready())return;net.send(n);}hist=[];begin(n);};
  on('again',again);on('endB',again);
  addEventListener('resize',pads);if(document.fonts)document.fonts.ready.then(pads);
  addEventListener('pointerdown',()=>unlock(),{capture:true,once:true});
  const bg=()=>{const c=getComputedStyle(document.body).backgroundColor;world.setBg(c);const t=document.querySelector('meta[name=theme-color]');if(t)t.content=c;};bg();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',bg);
  world.setBoard({b:HERO.map(r=>r.split('').map(c=>c==='.'?null:c)),capW:[],capB:[],dreh:{'4,2':-.15}},false);show('pMain');
  $('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);
  const h=cleanCode(location.hash.slice(1));
  if(h.length===5){history.replaceState(null,'',location.pathname+location.search);const n=store.get('net');join(h,!!(n&&n.code===h&&n.host));}
  if(dbg)window.dbg={world,play,tap,get sel(){return sel;},clear(){sel=null;moves=[];marks();},get S(){return S;},set S(v){S=v;},begin,get lock(){return lock;}};
}

/* ---------- Start: erst laden, dann aufbauen ---------- */
async function start(){
  const c=document.createElement('canvas');if(!c.getContext('webgl2'))throw Object.assign(Error('webgl'),{gl:true});
  const klein=(navigator.deviceMemory||8)<=3||Math.min(screen.width,screen.height)*(devicePixelRatio||1)<700;
  const A=await loadAssets(p=>{$('bal').style.transform='scaleX('+p+')';},klein?1024:2048);
  world=createWorld($('cv'),sfx,A,{onTap:tap,buzz:p=>{if(audio.on&&navigator.vibrate)try{navigator.vibrate(p);}catch(e){}},manual:q.has('manual'),level:q.has('q')?+q.get('q'):undefined});
  init();
}
start().catch(e=>{console.error(e);$('load')?.remove();$('menu').hidden=true;$('fail').hidden=false;if(!e.gl){$('failT').textContent='Das Laden hat nicht geklappt. Prüfe deine Verbindung und lade die Seite neu.';$('failH').textContent='Ups';}});
