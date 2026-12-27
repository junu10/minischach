// Spielablauf und Oberfläche
import {createWorld} from './world.js';
import {loadAssets} from './assets.js';
import {fresh,gen,next,legal,isW,aiMove} from './engine.js';
import {profi} from './profi.js';
import {audio,sfx,unlock,setSfx,setMusic,setFlip,ducken} from './sound.js';
import {createNet,cleanCode} from './net.js';
let vt=0;
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search),dbg=q.has('debug');
const store={get(k){try{return JSON.parse(localStorage.getItem('ms3d-'+k));}catch(e){return null;}},set(k,v){try{v===null?localStorage.removeItem('ms3d-'+k):localStorage.setItem('ms3d-'+k,JSON.stringify(v));}catch(e){}}};

let S=fresh('ai'),hist=[],sel=null,moves=[],lock=false,gid=0,level=store.get('level')||'mid',farbe=store.get('farbe')==='b'?'b':'w',me='w',dreh=store.get('dreh')!==false,blick=false,inMenu=true,playing=false,net=null,netInfo={},queue=[];
let world;

/* ---------- Computergegner im Hintergrund, damit nichts ruckelt ---------- */
let worker=null,wid=0;const waitW=new Map();
try{worker=new Worker(new URL('ai-worker.js?v=3',import.meta.url),{type:'module'});
  worker.onmessage=e=>{const f=waitW.get(e.data.id);waitW.delete(e.data.id);f&&f(e.data.m);};
  worker.onerror=()=>{worker=null;for(const f of waitW.values())f(null);waitW.clear();};}catch(e){worker=null;}
const hier=(b,l,remis)=>l==='pro'?profi(b,remis,250):aiMove(b,l,remis); // ohne Hintergrundrechner
const think=(b,l,remis)=>new Promise(ok=>{if(!worker)return ok(hier(b,l,remis));const id=++wid;waitW.set(id,m=>ok(m||hier(b,l,remis)));worker.postMessage({id,b,level:l,remis});});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Der Rechner denkt immer als Schwarz. Zieht Weiß, wird das Brett dafür umgedreht und der Zug wieder zurück */
const drehen=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse();
async function denke(S,l){const um=S.turn==='w',f=m=>um?m.map(x=>5-x):m,m=await think(um?drehen(S.b):S.b,l,gen(S.b,S.turn).filter(m=>next(S,m).win==='draw').map(f));return m&&f(m);}
async function tipp(){
  if(lock||S.win||S.mode!=='ai'||S.turn!==me)return;const g=gid,s=S;$('tip').disabled=true;
  const z=await denke(S,'pro');$('tip').disabled=false;if(g!==gid||s!==S||lock||!z)return;
  sel=[z[0],z[1]];moves=[z];sfx('select',{x:z[1]-2.5});marks();world.zeigen(z);melde('Tipp: Tippe auf das markierte Feld',2600);
}

/* ---------- Anzeige ---------- */
const NAME={w:'Weiß',b:'Schwarz'},GRUND={rep:'Dreimal dieselbe Stellung',long:'50 Züge ohne Schlagen',kings:'Nur noch die Könige übrig',none:'Kein Zug mehr möglich'},STUFE={easy:'Leicht',mid:'Mittel',hard:'Schwer',pro:'Profi'};
const melde=(t,ms=2400)=>{$('sub').textContent=t;clearTimeout(vt);vt=setTimeout(draw,ms);}; // kurzer Hinweis unter der Überschrift
const zurueck=()=>!lock&&S.mode!=='net'&&hist.some(s=>s.mode!=='ai'||s.turn===me); // gibt es einen eigenen Zug, den man zurücknehmen kann?
function draw(){
  const st=$('status'),sub=$('sub');let t='',s='',cls=S.turn;
  if(S.win){cls=S.win==='draw'?'':S.win;t='';}
  else if(S.mode==='ai'){t=S.turn===me?'Du bist am Zug':'Computer denkt …';s='Stufe '+STUFE[level];}
  else if(S.mode==='net'){t=S.turn===me?'Du bist am Zug':'Gegner ist am Zug';s=!netInfo.up?'Verbindung wird wiederhergestellt …':!netInfo.peer?'Warte auf deinen Gegner · Code '+(netInfo.code||''):'Du spielst '+NAME[me];}
  else t=NAME[S.turn]+' ist am Zug';
  st.textContent=t;st.className=cls;sub.textContent=s;
  $('undo').disabled=!zurueck();$('tip').hidden=S.mode!=='ai';
  {const b=$('drehB');b.hidden=S.mode!=='two';b.setAttribute('aria-pressed',dreh);b.querySelector('use').setAttribute('href','#iDreh'+(dreh?'':'Aus'));}
  $('again').disabled=S.mode==='net'&&!(net&&net.ready()&&S.last);
  for(const[ids,an,n,i]of[[['sfxB','sfxH'],audio.on,'Ton','#iTon'],[['musB','musH'],audio.music,'Musik','#iMusik']])for(const id of ids){const b=$(id);b.lastElementChild.textContent=n+(an?' an':' aus');b.setAttribute('aria-pressed',an);b.querySelector('use').setAttribute('href',i+(an?'':'Aus'));}
  {const n=STUFE[level]||STUFE.mid,b=$('lv');b.firstElementChild.textContent=n;b.setAttribute('aria-label','Stufe: '+n+'. Antippen zum Ändern');}
  {const b=$('fb');b.dataset.f=farbe;b.lastElementChild.textContent=NAME[farbe];b.setAttribute('aria-label','Du spielst '+NAME[farbe]+'. Antippen zum Ändern');}
  $('pMain').classList.toggle('has',!($('resume').hidden=!(playing||store.get('game')||store.get('net'))));
}
const marks=()=>world.mark(sel,moves,S.last,S.b);
function save(){if(S.mode!=='net'&&!q.has('finale'))store.set('game',S.win?null:{S,level});}
const quer=matchMedia('(orientation:landscape) and (max-height:560px)');
function pads(){const q=quer.matches;world.setPads({t:q?10:$('top').offsetHeight+6||84,b:q?10:$('bar').offsetHeight+6||72,links:q,m:!$('pMain').hidden?$('ctl').offsetHeight:document.querySelector('.sheet:not([hidden])')?.offsetHeight,mt:!$('pMain').hidden?$('hd').offsetHeight:0,mr:(document.querySelector('#menu>section:not([hidden])')?.getBoundingClientRect().right)||0});}
/* Wer sitzt unten? Gegen den Computer und online die eigene Farbe, zu zweit am selben Gerät immer der Spieler am Zug – oder bei ausgeschaltetem „Drehen“ durchgehend Weiß */
const unten=()=>S.mode==='two'?dreh&&S.turn==='b':me==='b';
function side(snap){blick=unten();world.setSide(blick,snap);setFlip(blick);}

/* ---------- Ablauf ---------- */
const neuAi=()=>({...fresh('ai'),me:farbe}),rolle=n=>net.isHost===(n.hc!=='b')?'w':'b'; // hc: Farbe dessen, der das Online-Spiel erstellt hat
function begin(state,intro=true,sanft=false){
  gid++;ducken(false);zu(null);S=state;me=S.mode==='net'?rolle(S):S.me==='b'?'b':'w';sel=null;moves=[];lock=false;queue=[];playing=true;$('end').hidden=true;
  world.setBoard(S,intro,sanft);world.setTurn(S.win?null:S.turn,true);show(null);side(true);marks();draw();save();
  if(S.win)end(false);else ai(intro);
}
const offen=S=>!S.win&&(S.z===undefined||S.mode==='net'?!!S.last:S.z>(S.me==='b'?1:0)),laeuft=()=>playing&&offen(S); // offen: angefangen und noch nicht zu Ende. Der erste Zug des Computers allein zählt nicht
function show(p){ // p: null = Brett, sonst Menüseite
  const aus=p==='pMain'&&playing&&S.win&&S.mode!=='net';if(aus){gid++;ducken(false);playing=lock=false;S=fresh(S.mode);hist=[];sel=null;moves=[];} // zu Ende gespielt: Die Startseite zeigt wieder die Grundstellung
  zu(null);inMenu=!!p;$('hud').hidden=!!p;$('menu').hidden=!p;for(const i of['pMain','pNet','pRules'])$(i).hidden=i!==p;
  if(p)$('end').hidden=true;else if(S.win&&playing)$('end').hidden=false;
  draw();pads();world.setMenu(!!p);if(aus){world.setBoard(S,true);marks();}if(!p)side(true);
}
async function play(m,remote){
  const g=gid,p=S.b[m[0]][m[1]],cap=S.b[m[2]][m[3]],n=next(S,m),ch=n.b[m[2]][m[3]];
  if(S.mode!=='net')hist.push(S);S=n;sel=null;moves=[];lock=true;
  if(S.mode==='net'&&!remote)net.send(S);
  save();draw();
  const brain=S.mode==='ai'&&S.turn!==me&&!S.win?denke(S,level):null;
  await world.animateMove(m,cap,ch!==p?ch:null);
  if(g!==gid)return;
  lock=false;marks();world.setTurn(S.win?null:S.turn);
  if(S.win){end(true);return;}
  if(S.mode==='two')setTimeout(()=>{if(g===gid&&!lock&&!inMenu&&unten()!==blick)side(false);},cap?1000:250);
  draw();
  if(brain){lock=true;const[a]=await Promise.all([brain,sleep(460)]);if(g!==gid)return;lock=false;if(a)play(a);}
  else if(queue.length)drain();
}
async function ai(intro){if(S.mode!=='ai'||S.turn===me||S.win)return;const g=gid;lock=true;const[a]=await Promise.all([denke(S,level),sleep(intro?1700:500)]);if(g===gid&&a){lock=false;play(a);}}
function end(sound){
  const mine=S.mode==='two'?S.win:me,w=S.win;
  if(sound){sfx(w==='draw'?'join':w===mine?'win':'lose');const g=gid;setTimeout(()=>{if(g===gid)ducken(false);},4200);} // erst wenn der Schlussklang ausläuft, kommt die Musik zurück
  $('endT').textContent=w==='draw'?'Unentschieden':NAME[w]+' gewinnt';$('endP').textContent=w==='draw'&&GRUND[S.why]||'';$('endB').textContent=S.mode==='net'?'Revanche, Farben tauschen':'Neues Spiel';if(S.mode==='net'&&!netInfo.v2)$('endB').textContent='Neues Spiel';$('end').className=w;$('end').hidden=inMenu;draw();
}
function tap({sq,pc,sd=1,pd=1}){
  unlock();if(!$('ask').hidden){if(!eingang)zu(false);return;}if(lock||S.win||inMenu)return;
  if(S.mode==='ai'&&S.turn!==me)return;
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

/* ---------- Rückfrage, bevor eine laufende Partie weg ist ---------- */
let antwort=null,eingang=false,gefragt=0; // eingang: Der Gegner fragt; gefragt: Zeitpunkt der eigenen Frage
function zu(v){$('ask').hidden=true;const f=antwort;antwort=null;eingang=false;if(f)f(v);}
/* Antwort: true | 'w' | 'b' = ja (mit Farbe), false = nein, null = von selbst geschlossen */
function frage(t,p,{ja='Neu anfangen',nein='Weiterspielen',farben=false}={}){
  zu(null);$('askT').textContent=t;$('askP').textContent=p;$('askF').hidden=!farben;$('askJ').hidden=farben;$('askJ').textContent=ja;$('askN').textContent=nein;$('ask').hidden=false;return new Promise(ok=>{antwort=ok;});
}
const WEG='Die laufende Partie ist dann weg.';
async function neu(){
  if(!$('ask').hidden){if(!eingang)zu(false);return;}
  if(S.mode==='net'){
    if(!net||!net.ready())return;if(S.win){revanche();return;}if(!S.last)return;
    if(!netInfo.peer){melde('Dein Gegner ist gerade nicht da');return;}
    const g=gid,alt=!netInfo.v2;if(await frage('Neue Partie?',alt?'Die laufende Partie ist dann für euch beide weg.':'Dein Gegner muss zustimmen.',{ja:alt?'Neu anfangen':'Gegner fragen'})!==true||g!==gid||!net.ready())return;
    if(alt||S.win)revanche();else{gefragt=Date.now();net.frag('f');melde('Dein Gegner wird gefragt …',6000);}
    return;
  }
  if(S.mode==='ai'&&!S.win){const v=await frage('Neue Partie',(laeuft()?WEG+' ':'')+'Womit willst du spielen?',{farben:true});if(!v)return;waehle(v);}
  else if(laeuft()&&!await frage('Neue Partie?',WEG))return;
  hist=[];begin(S.mode==='ai'?neuAi():fresh('two'));
}
/* Online: nächste Partie mit getauschten Farben. Hat der Gegner noch die alte Fassung, bleiben sie gleich */
function revanche(){if(!net||!net.ready())return;gefragt=0;const hc=S.hc==='b'?'b':'w',n={...fresh('net'),hc:netInfo.v2?(hc==='w'?'b':'w'):hc};net.send(n);hist=[];begin(n);}
const waehle=f=>{farbe=f;store.set('farbe',f);world.setHeld(f==='b');draw();};
/* Startseite: Was geht verloren, wenn man jetzt etwas Neues anfängt? */
async function darf(){
  const g=store.get('game'),n=S.mode==='net'&&laeuft();if(!n&&!(playing?laeuft():g&&g.S&&offen(g.S)))return true;
  return await frage('Neue Partie?',n?'Du verlässt dann die Online-Partie.':WEG,{nein:'Abbrechen'})===true;
}

/* ---------- Online ---------- */
function getNet(){
  return net||(net=createNet({
    onStatus(i){netInfo=i;if(i.started){$('nText').textContent=i.peer?'Dein Gegner ist da.':'Schick den Link an deinen Gegner. Du kannst ruhig zu WhatsApp wechseln.';}else if(i.text)$('nText').textContent=i.text;
      $('code').textContent=i.code||'';$('inv').hidden=!(i.host&&i.started);if(i.code){const l=link(i.code);$('wa').href='https://wa.me/?text='+encodeURIComponent('Spiel Mini-Schach mit mir! Einfach öffnen: '+l);}
      if(S.mode==='net')draw();},
    onFrage(a){
      if(S.mode!=='net')return;
      if(a==='n'){gefragt=0;melde('Dein Gegner möchte weiterspielen',3200);return;}
      if(!S.last||S.win)return;
      if(gefragt&&Date.now()-gefragt<60000){if(net.isHost)revanche();return;} // beide wollen neu anfangen
      sfx('join');const g=gid,f=frage('Neue Partie?','Dein Gegner möchte neu anfangen.',{ja:'Einverstanden',nein:'Nein, weiterspielen'});eingang=true;f.then(v=>{if(g!==gid)return;if(v)revanche();else if(v===false&&net)net.frag('n');});
    },
    onPeer(){sfx('join');if(inMenu&&!$('pNet').hidden&&S.mode==='net')show(null);},
    onState(n,first){n={...n,mode:'net'};
      if(first){me=rolle(n);store.set('net',{code:net.code,host:net.isHost});const waitHere=net.isHost&&!n.last;gid++;hist=[];S=n;if(waitHere){sel=null;moves=[];lock=false;playing=true;world.setBoard(S,false);draw();}else begin(n);return;}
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
  on('fb',()=>waehle(farbe==='w'?'b':'w'));
  on('go',async()=>{if(!await darf())return;leaveNet();hist=[];begin(neuAi());});
  document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>{sfx('ui');show('pMain');}));
  on('mTwo',async()=>{if(!await darf())return;leaveNet();hist=[];begin(fresh('two'));});
  on('mNet',()=>netPage(!!(net&&net.code&&S.mode==='net')&&(getNet(),true)));
  on('host',()=>{playing=false;netPage(true);getNet().host(fresh('net'));});
  on('join',()=>join($('codeIn').value));$('codeIn').addEventListener('keydown',e=>{if(e.key==='Enter')join($('codeIn').value);});
  on('enter',()=>begin(S,!S.last));
  on('copy',async()=>{const l=link(net.code);try{await navigator.clipboard.writeText(l);$('copy').textContent='Kopiert';}catch(e){$('nText').textContent=l;}setTimeout(()=>$('copy').textContent='Link kopieren',2000);});
  on('resume',()=>{if(playing){show(null);marks();return;}const n=store.get('net'),g=store.get('game');if(g&&g.S){level=g.level||level;hist=[];begin(g.S,false);}else if(n)join(n.code,n.host);});
  on('rulesB',()=>show('pRules'));
  for(const i of['sfxB','sfxH'])on(i,()=>{setSfx(!audio.on);draw();});for(const i of['musB','musH'])on(i,()=>{setMusic(!audio.music);draw();});
  on('menuBtn',()=>show('pMain'));on('view',()=>{const v=world.nextView();side(false);melde('Ansicht: '+['Schräg','Von oben','Flach','CAD-Zeichnung'][v],1600);});
  on('tip',tipp);
  on('drehB',()=>{dreh=!dreh;store.set('dreh',dreh);draw();if(!S.win){melde(dreh?'Brett dreht sich mit':'Brett bleibt stehen');if(!lock&&unten()!==blick)side(false);}});
  on('undo',()=>{if(!zurueck())return;let s=hist.pop();while(s.mode==='ai'&&s.turn!==me)s=hist.pop();begin(s,false,true);});
  on('again',neu);on('endB',neu);on('askJ',()=>zu(true));on('askN',()=>zu(false));document.querySelectorAll('#askF button').forEach(b=>b.addEventListener('click',()=>{sfx('ui');zu(b.dataset.f);}));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('ask').hidden)zu(false);});
  addEventListener('resize',pads);if(document.fonts)document.fonts.ready.then(pads);
  addEventListener('pointerdown',()=>unlock(),{capture:true,once:true});
  addEventListener('gesturestart',e=>e.preventDefault()); // iPhone: Seite nicht mit zwei Fingern vergrößern
  const bg=()=>{const c=getComputedStyle(document.body).backgroundColor;world.setBg(c);const t=document.querySelector('meta[name=theme-color]');if(t)t.content=c;};bg();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',bg);
  world.setHeld(farbe==='b',true);world.setBoard(S,true);show('pMain');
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
