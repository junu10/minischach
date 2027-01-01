// Spielablauf und Oberfläche
import {createWorld} from './world.js';
import {loadAssets} from './assets.js';
import {fresh,zuege,gen,next,apply,legal,isW,art,echt,schach,koenig} from './engine.js';
import {denke as rechnen} from './denker.js';
import {taugt,loesungen,abwehr,kuerzeste} from './profi.js';
import {RAETSEL} from './raetsel.js';
import {audio,sfx,unlock,setSfx,setMusic,setFlip,ducken} from './sound.js';
import {createNet,cleanCode,ZEITEN} from './net.js';
import {createZwei} from './zwei.js';
let vt=0;
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search),dbg=q.has('debug');
const store={get(k){try{return JSON.parse(localStorage.getItem('ms3d-'+k));}catch(e){return null;}},set(k,v){try{v===null?localStorage.removeItem('ms3d-'+k):localStorage.setItem('ms3d-'+k,JSON.stringify(v));}catch(e){}}};

let brett=art({v:store.get('brett')}),S=fresh('ai',brett),hist=[],sel=null,moves=[],lock=false,gid=0,level=store.get('level')||'mid',farbe=store.get('farbe')==='b'?'b':'w',me='w',dreh=store.get('dreh')!==false,blick=false,inMenu=true,playing=false,net=null,netInfo={},queue=[];
let world,zwei,zeit=ZEITEN.includes(store.get('zeit'))?store.get('zeit'):0,hinweis=0,faehrt=false; // zeit: Minuten pro Spieler, 0 = ohne; hinweis: bis dahin steht ein kurzer Hinweis unter der Überschrift; faehrt: gerade läuft eine Zuganimation

/* ---------- Computergegner im Hintergrund, damit nichts ruckelt ---------- */
let worker=null,wid=0;const waitW=new Map();
try{worker=new Worker(new URL('ai-worker.js?v=6',import.meta.url),{type:'module'});
  worker.onmessage=e=>{const f=waitW.get(e.data.id);waitW.delete(e.data.id);f&&f(e.data.m);};
  worker.onerror=()=>{worker=null;for(const f of waitW.values())f(null);waitW.clear();};}catch(e){worker=null;}
const denke=(S,level)=>new Promise(ok=>{const hier=()=>ok(rechnen(S,level,.28));if(!worker)return hier();const id=++wid;waitW.set(id,m=>m?ok(m):hier());worker.postMessage({id,S,level});}); // ohne Hintergrundrechner denkt er kürzer
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),pan=c=>c-(S.b.length-1)/2; // pan: Ort im Klangbild
async function tipp(){
  if(lock||S.win||(S.mode!=='ai'&&S.mode!=='puz')||S.turn!==me)return;const g=gid,s=S;$('tip').disabled=true;
  const z=S.mode==='puz'?loesungen(S.b,S.rest)[0]:await denke(S,'pro');$('tip').disabled=false;if(g!==gid||s!==S||lock||!z)return;
  sel=[z[0],z[1]];moves=[z];sfx('select',{x:pan(z[1])});marks();if(!zwei.an)world.zeigen(z);melde('Tipp: Tippe auf das markierte Feld',2600);
}

/* ---------- Anzeige ---------- */
const NAME={w:'Weiß',b:'Schwarz'},BRETT={5:'5×5',6:'6×6','6l':'6×6 Läufer',8:'8×8'},GRUND={rep:'Dreimal dieselbe Stellung',long:'50 Züge ohne Schlagen',kings:'Nur noch die Könige übrig',none:'Kein Zug mehr möglich',zeit:'Zeit abgelaufen',matt:'Schachmatt',patt:'Patt: kein Zug möglich, aber kein Schach',wenig:'Zu wenige Figuren zum Mattsetzen',remis:'Remis vereinbart'},STUFE={easy:'Leicht',mid:'Mittel',hard:'Schwer',pro:'Profi'};
const melde=(t,ms=2400)=>{hinweis=Date.now()+ms-20;$('sub').textContent=t;$('sub').className='';clearTimeout(vt);vt=setTimeout(draw,ms);}; // kurzer Hinweis unter der Überschrift
const mmss=s=>{s=Math.max(0,Math.ceil(s));return(s/60|0)+':'+String(s%60).padStart(2,'0');};
/* Zeile unter der Überschrift, wenn mit Zeit gespielt wird */
function uhrzeit(){const on=S.mode==='net';if(!S.zeit||S.win||Date.now()<hinweis||on&&!netzUhr())return;const t=world.zeiten(),r=c=>S.zeit-t[c];$('sub').innerHTML='<span class="zeiten">'+(S.mode!=='two'&&me==='b'?['b','w']:['w','b']).map(c=>'<span class="'+c+(c===S.turn?' an':'')+(c===S.turn&&r(c)<=10.5&&(S.mode==='two'||c===me)?' eilt':'')+'">'+'<i>'+(S.mode==='two'?NAME[c]:c===me?'Du':!on?'Computer':!netInfo.up?'Warte …':!netInfo.peer?'Offline':'Gegner')+'</i><b>'+mmss(r(c))+'</b></span>').join('')+'</span>';$('sub').className='';}
/* Die Partie endet ohne Zug: Zeit abgelaufen oder Remis vereinbart */
function beende(x){gid++;lock=false;zu(null);keineWahl();S={...S,...x};sel=null;moves=[];marks();world.setTurn(null);save();}
/* c hat keine Zeit mehr. Im normalen Schach reicht dem Gegner ein König allein nicht zum Gewinnen */
function schluss(c,t){const g=c==='w'?'b':'w',allein=echt(S)&&S.b.flat().filter(p=>p&&isW(p)===(g==='w')).length===1;beende({t,win:allein?'draw':g,why:'zeit'});end(!inMenu);}
function ablauf(c){if(S.mode==='net'||S.win||!S.zeit||S.turn!==c||faehrt||inMenu)return;schluss(c,world.zeiten());}
/* Online mit Zeit: Die Uhr läuft nach der echten Uhrzeit weiter, auch im Menü oder wenn die Seite im Hintergrund ist. Los geht es, wenn beide einmal gezogen haben.
   Die eigene Zeit überwacht jeder selbst. Meldet sich der Gegner nicht mehr, gilt sein Ablauf nach einer kurzen Zugabe, wenn die Verbindung sicher steht */
const netzUhr=()=>S.mode==='net'&&!!S.zeit&&!S.win&&S.z>1,GNADE=5;let prueft=false;
function stelleUhr(){ // S.ts: Uhrzeit des letzten Zugs auf dem Gerät dessen, der gezogen hat. 700 ms sind für die Zuganimation
  if(S.mode!=='net'||!S.zeit){world.setTurn(S.win?null:S.turn);return;}
  const v=S.turn===me?net.versatz():0,j=Date.now()+700;world.setZeit(S.zeit,S.t);world.setTurn(netzUhr()?S.turn:null,false,S.ts&&v!==null?Math.min(j,S.ts+v+700):j);
}
async function netzAblauf(){
  if(!netzUhr()||faehrt||prueft||!net||queue.length)return;const c=S.turn,t=world.zeiten();if(t[c]<S.zeit+(c===me?0:GNADE))return;
  if(c!==me){if(!net.ready()||document.hidden)return;const g=gid,z=S.z;prueft=true;const ok=await net.lebt();prueft=false;if(!ok||g!==gid||z!==S.z||!netzUhr()||faehrt||queue.length)return;}
  schluss(c,{...S.t,[c]:S.zeit});net.send(S);
}
const zurueck=()=>!lock&&S.mode!=='net'&&hist.some(s=>s.mode!=='ai'||s.turn===me); // gibt es einen eigenen Zug, den man zurücknehmen kann?
function draw(){
  const st=$('status'),sub=$('sub');let t='',s='',cls=S.turn;
  if(S.win){cls=S.win==='draw'?'':S.win;t='';}
  else if(S.mode==='ai'){t=S.turn===me?'Du bist am Zug':'Computer denkt …';s='Stufe '+STUFE[level];}
  else if(S.mode==='net'){t=S.turn===me?'Du bist am Zug':'Gegner ist am Zug';s=!netInfo.up?'Verbindung wird wiederhergestellt …':!netInfo.peer?'Warte auf deinen Gegner · Code '+(netInfo.code||''):'Du spielst '+NAME[me]+(S.zeit&&S.z<2?' · je '+S.zeit/60+' min':'')+(stand.ich+stand.er?' · Stand '+stand.ich+':'+stand.er:'');}
  else if(S.mode==='puz'){t='Rätsel '+(S.puz+1);s='Schlage den König in '+(S.rest>1?S.rest+' Zügen':'1 Zug');}
  else t=NAME[S.turn]+' ist am Zug';
  if(!S.win&&echt(S)&&(S.mode==='two'||S.turn===me)&&schach(S.b,S.turn))t=S.mode==='two'?NAME[S.turn]+' steht im Schach':'Du stehst im Schach';
  if(S.win&&S.mode==='net')$('endB').textContent=netInfo.v2?'Revanche, Farben tauschen':'Neues Spiel'; // ob der Gegner die neue Fassung hat, weiß man nach dem Neuladen erst etwas später
  st.textContent=t;st.className=cls;passend();sub.style.minHeight=S.zeit?'32px':'';if(Date.now()>=hinweis){sub.textContent=s;sub.className='';uhrzeit();}
  $('undo').hidden=S.mode==='net';$('undo').disabled=!zurueck();{const b=$('remB');b.hidden=S.mode==='puz';b.disabled=!bietbar();if(angebot===null)b.removeAttribute('aria-pressed');else b.setAttribute('aria-pressed',true);}
  $('tip').hidden=S.mode!=='ai'&&S.mode!=='puz';$('grB').hidden=S.mode!=='net';if(S.mode!=='net')$('grP').hidden=true;$('again').lastChild.textContent=S.mode==='puz'?'Nächstes':'Neu';
  $('zeitB').lastElementChild.textContent=zeit?zeit+' min':'Zeit aus';$('zeitB').setAttribute('aria-pressed',!!zeit);$('zeitB').setAttribute('aria-label',zeit?'Zeit: '+zeit+' Minuten für jeden':'Ohne Zeit');
  {const b=$('drehB');b.hidden=S.mode!=='two';b.setAttribute('aria-pressed',dreh);b.querySelector('use').setAttribute('href','#iDreh'+(dreh?'':'Aus'));}
  $('again').disabled=S.mode==='net'&&!(net&&net.ready()&&S.last);
  for(const[ids,an,n,i]of[[['sfxB','sfxH'],audio.on,'Ton','#iTon'],[['musB','musH'],audio.music,'Musik','#iMusik']])for(const id of ids){const b=$(id);b.lastElementChild.textContent=n+(an?' an':' aus');b.setAttribute('aria-pressed',an);b.querySelector('use').setAttribute('href',i+(an?'':'Aus'));}
  for(const l in STUFE)$('lv-'+l).setAttribute('aria-pressed',l===level);Held.zeig(farbe,brett);$('brettB').firstElementChild.textContent=BRETT[brett];$('titel').textContent=brett==='8'?'Schach':'Mini-Schach';
  {const b=$('fb');b.dataset.f=farbe;b.lastElementChild.textContent=NAME[farbe];b.setAttribute('aria-label','Du spielst '+NAME[farbe]+'. Antippen zum Ändern');}
  $('pMain').classList.toggle('has',!($('resume').hidden=!(playing||store.get('game')||store.get('net'))));
}
const marks=()=>(zwei.an?zwei:world).mark(sel,moves,S.last,S.b);
function save(){if(S.mode!=='net'&&S.mode!=='puz'&&!q.has('finale'))store.set('game',S.win?null:{S,level});}
const quer=matchMedia('(orientation:landscape) and (max-height:560px)');
const hin=()=>['mid','sfxH','musH','bar'].map(i=>$(i).getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.top,r.right,r.bottom]);
function pads(){passend();const q=quer.matches;world.setPads({t:q?10:$('top').offsetHeight+6||84,b:q?10:$('bar').offsetHeight+6||72,links:q,hin:hin()});platz2();}
/* Platz für das 2D-Brett: unter der Überschrift, am PC nicht über den Knöpfen an der Seite, am Handy quer zwischen Text und Knöpfen */
function platz2(){if(!zwei||!zwei.an||inMenu)return;const q=quer.matches,W=innerWidth,H=innerHeight,R=i=>$(i).getBoundingClientRect(),bar=R('bar');if(q){zwei.masse([Math.max(R('mid').right,R('musH').right)+8,8,bar.left-4,H-8],true);return;}
  const o=Math.round(R('mid').bottom)+8,s=R('sfxH'),rand=s.top>=o?s.right+14:6,oben=s.top>=o?o:Math.max(o,Math.round(s.bottom)+8);zwei.masse([rand,oben,W-rand,Math.round(bar.top)-4],false);}
/* Die Überschrift bleibt einzeilig: Ist sie zu lang, wird sie kleiner */
function passend(){const st=$('status'),m=$('mid').clientWidth;st.style.fontSize='';const w=st.offsetWidth;if(m&&w>m)st.style.fontSize=Math.max(13,Math.floor(parseFloat(getComputedStyle(st).fontSize)*m/w*10)/10)+'px';}
/* Wer sitzt unten? Gegen den Computer und online die eigene Farbe, zu zweit am selben Gerät immer der Spieler am Zug – oder bei ausgeschaltetem „Drehen“ durchgehend Weiß */
const unten=()=>S.mode==='two'?dreh&&S.turn==='b':me==='b';
function side(snap){blick=unten();world.setSide(blick,snap);zwei.side(blick,snap);setFlip(blick);}

/* ---------- Ablauf ---------- */
const mitZeit=S=>zeit?{...S,zeit:zeit*60}:S,neuAi=()=>mitZeit({...fresh('ai',brett),me:farbe}),neuZwei=()=>mitZeit(fresh('two',brett)),rolle=n=>net.isHost===(n.hc!=='b')?'w':'b'; // hc: Farbe dessen, der das Online-Spiel erstellt hat
let endBild=null;
function begin(state,intro=true,sanft=false){
  gid++;faehrt=false;ducken(false);zu(null);keineWahl();S=state;me=S.mode==='net'?rolle(S):S.me==='b'?'b':'w';sel=null;moves=[];lock=false;queue=[];playing=true;angebot=null;sperre=0;$('end').hidden=true;
  world.setBoard(S,intro&&!zwei.an,sanft&&!zwei.an);if(zwei.an)zwei.setBoard(S);world.uhrSeite(S.mode!=='two'&&me==='b');world.setTurn(S.win?null:S.turn,true);world.setZeit(S.zeit,S.t);if(S.mode==='net')stelleUhr();show(null);side(true);marks();draw();save();
  if(S.win)end(false);else ai(intro);
  if(!endBild)endBild=['w','b','draw'].map(n=>{const i=new Image();i.src='start/ende_'+n+'.webp?v=1';return i;}); // damit das Bild am Ende sofort da ist
}
const offen=S=>!S.win&&(S.z===undefined||S.mode==='net'?!!S.last:S.z>(S.me==='b'?1:0)),laeuft=()=>playing&&offen(S); // offen: angefangen und noch nicht zu Ende. Der erste Zug des Computers allein zählt nicht
let blendT=0;
function blende(an){const m=$('menu');clearTimeout(blendT);if(an){if(m.hidden){m.hidden=false;m.offsetWidth;}m.classList.remove('weg');}else{m.classList.add('weg');blendT=setTimeout(()=>{m.hidden=true;},420);}} // Die Startseite blendet über dem Brett ein und aus
function show(p){ // p: null = Brett, sonst Menüseite
  const aus=p==='pMain'&&playing&&(S.win||S.mode==='puz')&&S.mode!=='net';if(aus){gid++;ducken(false);playing=lock=false;S=fresh(S.mode==='puz'?'ai':S.mode,brett);hist=[];sel=null;moves=[];} // zu Ende gespielt: Die Startseite zeigt wieder die Grundstellung
  zu(null);keineWahl();$('zeitP').hidden=$('musP').hidden=true;inMenu=!!p;$('hud').hidden=!!p;blende(!!p);for(const i of['pMain','pNet','pBrett','pRules'])$(i).hidden=i!==p;
  if(p)$('end').hidden=true;else if(S.win&&playing)$('end').hidden=false;
  draw();pads();world.setMenu(!!p);if(aus){world.setBoard(S,false);if(zwei.an)zwei.setBoard(S);marks();}if(!p)side(true);
}
async function play(m,remote){ // remote: der Stand, den der Gegner geschickt hat
  if(!remote&&netzUhr()&&world.zeiten()[me]>=S.zeit){netzAblauf();return;}
  if(!remote&&eingang==='r')zu(false); // wer weiterzieht, lehnt das Remis ab
  const g=gid,p=S.b[m[0]][m[1]],{cap,turm,feld}=apply(S.b,m),n=next(S,m),ch=n.b[m[2]][m[3]];
  if(S.mode==='puz'&&S.turn==='b')n.rest=kuerzeste(n.b,S.rest-1);
  const alt=S;if(S.mode!=='net')hist.push(S);if(S.zeit){n.t=world.zeiten();if(S.mode==='net'){const e=me==='w'?'b':'w';if(remote){n.t={...S.t||{w:0,b:0},[e]:remote.t?remote.t[e]:n.t[e]};n.ts=remote.ts;}else n.ts=Date.now();for(const c in n.t)n.t[c]=Math.round(n.t[c]*100)/100;world.setZeit(S.zeit,n.t);world.setTurn(null);}}S=n;sel=null;moves=[];lock=true;
  if(angebot!==null&&S.z>=angebot)angebot=null;
  if(S.mode==='net'&&!remote)net.send(S);
  save();draw();
  const brain=S.mode==='ai'&&S.turn!==me&&!S.win?denke(S,level):null;
  faehrt=true;if(zwei.an)await zwei.zug(m,S,ch!==p?ch:null,{turm,feld});else await world.animateMove(m,cap,ch!==p?ch:null,{turm,feld});
  if(g!==gid)return;
  if(S.why==='matt'){world.setTurn(null);await sleep(380);if(g!==gid)return;if(zwei.an)await zwei.matt(...koenig(S.b,S.turn));else await world.animateMove([...schach(S.b,S.turn),...koenig(S.b,S.turn)],null,null);if(g!==gid)return;} // Schachmatt: Das Finale zeigt, wie der König fällt
  faehrt=false;
  lock=false;marks();stelleUhr();
  if(S.win){end(true);return;}
  if(S.mode==='puz'&&S.turn==='b'){puzzle(alt,m);return;}
  if(S.mode==='two')setTimeout(()=>{if(g===gid&&!lock&&!inMenu&&unten()!==blick)side(false);},cap?1000:250);
  draw();
  if(brain){lock=true;const[a]=await Promise.all([brain,sleep(460)]);if(g!==gid)return;lock=false;if(a)play(a);}
  else if(queue.length)drain();
}
/* Rätsel: Stimmt der Zug, antwortet Schwarz so zäh wie möglich, sonst geht es zurück */
async function puzzle(alt,m){
  const g=gid;lock=true;await sleep(60);
  if(!taugt(alt.b,m,alt.rest)){melde('So entkommt der König. Versuch es nochmal',2600);await sleep(1100);if(g!==gid)return;hist.pop();begin(alt,false,true);return;}
  const z=abwehr(S.b,S.rest);await sleep(380);if(g!==gid)return;lock=false;if(z)play(z);
}
function raetsel(i){i=((i%RAETSEL.length)+RAETSEL.length)%RAETSEL.length;store.set('raetsel',i);const r=RAETSEL[i],k=+r[0],b=[];for(let j=0;j<6;j++)b.push([...r.slice(1+j*6,7+j*6)].map(c=>c==='.'?null:c));hist=[];begin({...fresh('puz'),b,puz:i,k,rest:k,seen:[]},false);}
async function ai(intro){if(S.mode!=='ai'||S.turn===me||S.win)return;const g=gid;lock=true;const[a]=await Promise.all([denke(S,level),sleep(intro?1700:500)]);if(g===gid&&a){lock=false;play(a);}}
function end(sound){
  const mine=S.mode==='two'?S.win:me,w=S.win;if(S.mode==='net')zaehle();if(S.mode==='puz'&&w==='w')store.set('raetsel',(S.puz+1)%RAETSEL.length);
  if(sound){sfx(w==='draw'?'join':w===mine?'win':'lose');const g=gid;setTimeout(()=>{if(g===gid)ducken(false);},4200);} // erst wenn der Schlussklang ausläuft, kommt die Musik zurück
  const n=Math.ceil((S.z||0)/2),P=S.mode==='puz';$('endI').src='start/ende_'+w+'.webp?v=1';
  $('endT').textContent=P?'Gelöst!':w==='draw'?'Remis':S.mode==='two'?NAME[w]+' gewinnt':w===me?'Gewonnen!':'Verloren';
  $('endP').textContent=P?'Rätsel '+(S.puz+1)+' von '+RAETSEL.length:(GRUND[S.why]||'König geschlagen')+(w!=='draw'&&n?' nach '+n+(n>1?' Zügen':' Zug'):'')+(S.mode==='net'?'\nStand '+stand.ich+':'+stand.er:S.mode==='ai'?'\nStufe '+STUFE[level]:'');
  $('endB').textContent=S.mode==='puz'?'Nächstes Rätsel':S.mode==='net'?'Revanche, Farben tauschen':'Neues Spiel';if(S.mode==='net'&&!netInfo.v2)$('endB').textContent='Neues Spiel';$('end').className=w;$('end').hidden=inMenu;draw();
}
/* Bauer am Ziel im normalen Schach: Welche Figur soll er werden? Antwort null = doch nicht */
let gewaehlt=null;
function keineWahl(t=null){$('wandel').hidden=true;const f=gewaehlt;gewaehlt=null;if(f)f(t);}
const figurWahl=()=>new Promise(ok=>{keineWahl();$('wandel').dataset.f=S.turn;$('wandel').hidden=false;gewaehlt=ok;});
async function tap({sq,pc,sd=1,pd=1}){
  unlock();if(!$('ask').hidden){if(!eingang)zu(false);if(eingang!=='r')return;}if(gewaehlt){keineWahl();return;}for(const i of['grP','musP'])if(!$(i).hidden){$(i).hidden=true;return;}if(lock||S.win||inMenu)return;
  if((S.mode==='ai'||S.mode==='puz')&&S.turn!==me)return;
  if(S.mode==='net'&&(!net||!net.ready()||S.turn!==me))return;
  const mv=a=>a&&moves.find(m=>m[2]===a[0]&&m[3]===a[1]),own=a=>a&&S.b[a[0]][a[1]]&&(S.turn==='w')===isW(S.b[a[0]][a[1]]);
  // Tippt man eine andere eigene Figur an, wird sie gewählt – kein versehentlicher Zug aufs Feld dahinter
  const same=pc&&sel&&pc[0]===sel[0]&&pc[1]===sel[1],m=sel&&(mv(pc)||((!own(pc)||same||sd<pd)&&mv(sq)));
  if(m&&m.length>4){const g=gid,s=S,t=await figurWahl();if(!t||g!==gid||s!==S||lock)return;play([...m.slice(0,4),t]);return;}
  if(m){play(m);return;}
  const s=own(pc)?pc:own(sq)?sq:null;
  if(s&&!(sel&&s[0]===sel[0]&&s[1]===sel[1])){sel=s;const eig=x=>x[0]===s[0]&&x[1]===s[1];moves=zuege(S).filter(eig);sfx('select',{r:isW(S.b[s[0]][s[1]])?1.2:.85,x:pan(s[1])});
    if(!moves.length&&echt(S)&&gen(S.b,S.turn).some(eig))melde(schach(S.b,S.turn)?'Schütze zuerst deinen König':'Dann stünde dein König im Schach');}
  else{sel=null;moves=[];}
  marks();
}

/* ---------- Rückfrage, bevor eine laufende Partie weg ist ---------- */
let antwort=null,eingang=false,gefragt=0; // eingang: Der Gegner fragt (f = neue Partie, r = Remis); gefragt: Zeitpunkt der eigenen Frage
function zu(v){$('ask').hidden=true;const f=antwort;antwort=null;eingang=false;if(f)f(v);}
/* Antwort: true | 'w' | 'b' = ja (mit Farbe), false = nein, null = von selbst geschlossen */
function frage(t,p,{ja='Neu anfangen',nein='Weiterspielen',farben=false,schmal=false}={}){ // schmal: nur eine Leiste über den Knöpfen, das Brett bleibt frei
  zu(null);$('grP').hidden=true;$('ask').classList.toggle('schmal',schmal);$('askT').textContent=t;$('askP').textContent=p;$('askF').hidden=!farben;$('askJ').hidden=farben;$('askJ').textContent=ja;$('askN').textContent=nein;$('ask').hidden=false;return new Promise(ok=>{antwort=ok;});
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
  if(S.mode==='puz'){raetsel(S.win?store.get('raetsel')||0:S.puz+1);return;}
  if(S.mode==='ai'&&!S.win){const v=await frage('Neue Partie',(laeuft()?WEG+' ':'')+'Womit willst du spielen?',{farben:true});if(!v)return;waehle(v);}
  else if(laeuft()&&!await frage('Neue Partie?',WEG))return;
  hist=[];begin(S.mode==='ai'?neuAi():neuZwei());
}
/* Online: nächste Partie mit getauschten Farben. Hat der Gegner noch die alte Fassung, bleiben sie gleich */
function revanche(){if(!net||!net.ready())return;gefragt=0;const hc=S.hc==='b'?'b':'w',n={...fresh('net',art(S)),...(S.zeit?{zeit:S.zeit}:{}),hc:netInfo.v2?(hc==='w'?'b':'w'):hc};net.send(n);hist=[];begin(n);}
/* ---------- Remis anbieten ----------
   Online entscheidet der Gegner, zu zweit fragt das Gerät nach, der Computer schaut sich die Stellung an */
let angebot=null,sperre=0; // angebot: Online steht das eigene Angebot, bis die Partie bei diesem Zug ist. sperre: Nach einer Ablehnung geht es erst ab diesem Zug wieder
const bietbar=()=>S.mode!=='puz'&&laeuft()&&(S.z===undefined||S.z>1)&&(S.mode!=='net'||!!(net&&net.ready())),abgelehnt=t=>{angebot=null;sperre=(S.z||0)+6;draw();melde(t,3200);};
async function remis(){
  if(!$('ask').hidden){if(!eingang)zu(false);return;}if(!bietbar())return;const g=gid,on=S.mode==='net',zwei=S.mode==='two';
  if(on&&!netInfo.peer){melde('Dein Gegner ist gerade nicht da');return;}if(on&&!netInfo.v3){melde('Dein Gegner muss das Spiel erst neu laden',3200);return;}
  if(angebot!==null){melde('Dein Gegner überlegt noch');return;}if(!zwei&&S.z<sperre){const n=Math.ceil((sperre-S.z)/2);melde('Remis geht wieder in '+n+(n>1?' Zügen':' Zug'));return;}
  if(await frage(zwei?'Unentschieden?':'Remis anbieten?',zwei?'Ihr müsst beide einverstanden sein.':'Nimmt '+(on?'dein Gegner':'der Computer')+' an, endet die Partie unentschieden.',{ja:zwei?'Ja, unentschieden':'Remis anbieten'})!==true||g!==gid||S.win)return;
  if(on){if(!net.ready())return;angebot=S.z+3;net.frag('r');draw();melde('Remis angeboten',3200);return;}
  if(!zwei){
    while(lock||S.turn!==me){await sleep(80);if(g!==gid||S.win)return;} // erst zieht der Computer noch fertig
    lock=true;melde('Der Computer überlegt …',4000);const[a]=await Promise.all([denke(S,'remis'),sleep(900)]);if(g!==gid||S.win)return;lock=false;if(a!=='ja'){abgelehnt('Der Computer will weiterspielen');return;}
  }
  einigen();
}
/* Beide sind einverstanden. Läuft gerade noch ein Zug, darf er fertig werden */
async function einigen(){
  const g=gid;while(faehrt||queue.length){await sleep(50);if(g!==gid)return;}if(S.win)return;
  const t=S.zeit?world.zeiten():null;if(t)for(const c in t)t[c]=Math.round(t[c]*100)/100;if(S.mode==='net'){geeinigt(t);net.send(S);}else{hist.push(S);geeinigt(t);}
}
async function geeinigt(t){beende({win:'draw',why:'remis',...(t?{t}:{})});angebot=null;hinweis=0;clearTimeout(vt);draw();const g=gid;if(!inMenu){if(!zwei.an)world.einig();await sleep(zwei.an?500:1150);if(g!==gid)return;}end(!inMenu);}
/* ---------- Ansichten: Schräg, Von oben, Flach, 2D ---------- */
function setze2D(b){if(zwei.an===b)return;store.set('zwei',b||null);world.ruhen(b);zwei.zeig(b);if(b){zwei.setBoard(S);zwei.side(blick,true);}else{world.setBoard(S,false);side(true);}marks();pads();}
let wechselt=false;
async function ansicht(){
  if(wechselt)return;wechselt=true;const in2D=zwei.an,v=in2D?0:world.nextView();if(!in2D)side(false);
  if(in2D||v===0){while(faehrt)await sleep(40);setze2D(!in2D);} // eine laufende Zuganimation darf erst fertig werden
  wechselt=false;if(!inMenu)melde(v<0?'Ansicht gerade gestellt':'Ansicht: '+(v===0&&!in2D?'2D':['Schräg','Von oben','Flach'][v]),1600);
}
const waehle=f=>{farbe=f;store.set('farbe',f);draw();};
/* Startseite: Was geht verloren, wenn man jetzt etwas Neues anfängt? */
async function darf(nurNetz=false){
  const g=store.get('game'),n=S.mode==='net'&&laeuft();if(!n&&nurNetz||!n&&!(playing?laeuft():g&&g.S&&offen(g.S)))return true;
  return await frage('Neue Partie?',n?'Du verlässt dann die Online-Partie.':WEG,{nein:'Abbrechen'})===true;
}

/* ---------- Online ---------- */
/* Spielstand über mehrere Partien mit demselben Code. k: zuletzt gezählte Partie */
let stand={ich:0,er:0},grussT=0,seite=0; // seite: Zeitpunkt, zu dem nur die Seite mit Code und Link gefragt war. Dann bleibt sie stehen, auch wenn die Partie schon läuft
function ladeStand(){const s=store.get('stand');stand=s&&net&&s.code===net.code?s:{code:net&&net.code,ich:0,er:0};}
function zaehle(){ladeStand();const k=(S.hc||'w')+S.z+(S.seen||[]).slice(-1)+stand.n;if(stand.k===k||S.win==='draw')return;stand={...stand,k,[S.win===me?'ich':'er']:stand[S.win===me?'ich':'er']+1};store.set('stand',stand);}
// Neue Reaktionen immer hinten anfügen (und GRUESSE in net.js erhöhen): Verschickt wird nur die Nummer
const GRUSS=[['👍','Daumen hoch'],['😄','Lachen'],['😮','Staunen'],['🤔','Nachdenken'],['👏','Klatschen'],['😂','Tränen lachen'],['😎','Cool'],['😍','Begeistert'],['😭','Weinen'],['😡','Wütend'],['😱','Schreck'],['🤯','Kopf explodiert'],['🙈','Augen zu'],['😴','Schlafen'],['😈','Teufel'],['🔥','Feuer'],['💪','Stark'],['🍀','Viel Glück'],['🤝','Gutes Spiel'],['👋','Winken']];
function zeigGruss(i,ich){const e=document.createElement('div');e.className='gruss'+(ich?' ich':'');e.textContent=GRUSS[i][0];e.setAttribute('role','status');document.body.append(e);setTimeout(()=>e.remove(),2300);if(!ich)sfx('join');}
function getNet(){
  return net||(net=createNet({
    onStatus(i){netInfo=i;if(i.started){$('nText').textContent=i.peer?'Dein Gegner ist da.':S.mode==='net'&&S.last&&!S.win?'Dein Gegner ist gerade nicht da. Mit dem Link kommt er zurück in die Partie.':'Schick den Link an deinen Gegner. Du kannst ruhig zu WhatsApp wechseln.';}else if(i.text)$('nText').textContent=i.text;
      $('code').textContent=i.code||'';$('inv').hidden=!i.started;if(i.code){const l=link(i.code);$('wa').href='https://wa.me/?text='+encodeURIComponent('Spiel '+(echt(S)?'Schach':'Mini-Schach')+' mit mir!'+(S.mode==='net'?' Brett: '+BRETT[art(S)]+'.':'')+(S.mode==='net'&&S.zeit?' '+(S.zeit===60?'1 Minute':S.zeit/60+' Minuten')+' für jeden.':'')+' Einfach öffnen: '+l);}
      if(S.mode==='net')draw();},
    onFrage(a){
      if(S.mode!=='net')return;
      if(a==='n'){gefragt=0;melde('Dein Gegner möchte weiterspielen',3200);return;}
      if(a==='x'){if(angebot!==null&&!S.win)abgelehnt('Dein Gegner möchte weiterspielen');return;}
      if(!S.last||S.win)return;
      if(a==='r'){
        if(angebot!==null){if(net.isHost)einigen();return;} // beide bieten gleichzeitig an
        sfx('join');const g=gid,f=frage('Dein Gegner bietet Remis an','Nimmst du an, endet die Partie unentschieden.',{ja:'Annehmen',schmal:!inMenu});eingang='r';f.then(v=>{if(g!==gid||S.win)return;if(v)einigen();else if(net)net.frag('x');});return;
      }
      if(gefragt&&Date.now()-gefragt<60000){if(net.isHost)revanche();return;} // beide wollen neu anfangen
      sfx('join');const g=gid,f=frage('Neue Partie?','Dein Gegner möchte neu anfangen.',{ja:'Einverstanden',nein:'Nein, weiterspielen'});eingang='f';f.then(v=>{if(g!==gid)return;if(v)revanche();else if(v===false&&net)net.frag('n');});
    },
    onGruss(i){if(S.mode==='net'&&!inMenu)zeigGruss(i);},
    onPeer(){sfx('join');if(Date.now()-seite<5000)return;if(inMenu&&!$('pNet').hidden&&S.mode==='net')show(null);},
    onState(n,first){n={...n,mode:'net'};
      if(first){ladeStand();me=rolle(n);store.set('net',{code:net.code,host:net.isHost});const waitHere=net.isHost&&!n.last||Date.now()-seite<30000;gid++;hist=[];S=n;if(waitHere){sel=null;moves=[];lock=false;playing=true;world.setBoard(S,false);if(zwei.an)zwei.setBoard(S);world.uhrSeite(me==='b');stelleUhr();draw();}else begin(n);return;}
      queue.push(n);if(!lock)drain();}
  }));
}
function drain(){
  if(lock||!queue.length)return;const n=queue.shift(),m=n.last;
  if(m&&!S.win&&legal(S,m)&&JSON.stringify(next(S,m).b)===JSON.stringify(n.b)){play(m,n);return;}
  if(n.why==='zeit'&&!S.win&&n.turn===S.turn&&JSON.stringify(n.b)===JSON.stringify(S.b)){schluss(n.turn,n.t||S.t);if(queue.length)drain();return;}
  if(n.why==='remis'&&!S.win){if(n.z<S.z){geeinigt(S.t);net.send(S);return;}if(JSON.stringify(n.b)===JSON.stringify(S.b)){geeinigt(n.t);return;}} // Ging der eigene Zug zur selben Zeit raus, gilt die Stellung danach. Der Gegner bekommt sie dann noch einmal
  if(JSON.stringify(n)!==JSON.stringify(S)){const rest=queue;begin(n,!n.last,true);queue=rest;}
  if(queue.length)drain();
}
const zeitWahl=()=>{document.querySelectorAll('[data-z]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.z===zeit));document.querySelectorAll('[data-brett]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.brett===brett));};
const link=c=>location.origin+location.pathname+'#'+c;
function netPage(wait){show('pNet');zeitWahl();$('nStart').hidden=wait;$('nWait').hidden=!wait;$('inv').hidden=true;$('nText').textContent='';$('code').textContent='';pads();}
function join(c,asHost){c=cleanCode(c);if(c.length!==5){$('codeIn').focus();return;}playing=false;netPage(true);getNet().join(c,asHost);}
/* Online-Spiel verlassen und gleich ein neues einrichten */
async function neuNetz(){if(!await darf(true))return;seite=0;leaveNet();if(S.mode==='net'){gid++;ducken(false);playing=lock=false;S=fresh('ai',brett);hist=[];queue=[];sel=null;moves=[];me='w';world.setTurn(null);world.setBoard(S,false);if(zwei.an)zwei.setBoard(S);marks();}netPage(false);}
function leaveNet(){if(net)net.stop();store.set('net',null);}

function init(){
  window.belegt=()=>playing||!inMenu||!!(net&&net.code); // dann lädt sich die Seite nicht von selbst neu (siehe index.html)
  const on=(i,f)=>$(i).addEventListener('click',()=>{unlock();sfx('ui');f();});
  for(const l in STUFE)on('lv-'+l,()=>{level=l;store.set('level',l);draw();});
  on('fb',()=>waehle(farbe==='w'?'b':'w'));
  on('go',async()=>{if(!await darf())return;leaveNet();hist=[];begin(neuAi());});
  document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>{sfx('ui');show('pMain');}));
  on('mTwo',async()=>{if(!await darf())return;leaveNet();hist=[];begin(neuZwei());});
  on('mPuz',async()=>{if(S.mode==='net'&&laeuft()&&!await darf())return;leaveNet();raetsel(store.get('raetsel')||0);});
  on('zeitB',()=>{zeitWahl();$('zeitP').hidden=false;});
  let gehalten=false; // Der Musik-Knopf wurde lange gedrückt: Das Loslassen danach zählt nicht als Tippen
  addEventListener('click',e=>{const weg=()=>{e.preventDefault();e.stopPropagation();};if(gehalten){gehalten=false;weg();return;}for(const i of['zeitP','musP']){const z=$(i);if(!z.hidden&&!z.contains(e.target)){z.hidden=true;weg();return;}}},true); // daneben tippen schließt nur
  /* Musik: Auf der Startseite öffnet der Knopf die Auswahl. Im Spiel schaltet er direkt um, gedrückt halten (am PC auch Rechtsklick) öffnet die Auswahl */
  const musWahl=()=>document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===(audio.music?audio.stueck:''))),
    musAuf=()=>{$('musF').hidden=true;musWahl();$('musP').hidden=false;if(!inMenu)store.set('musHalt',9);};
  on('musB',musAuf);on('musOk',()=>{$('musP').hidden=true;});
  on('musH',()=>{setMusic(!audio.music);draw();const n=store.get('musHalt')||0;if(audio.music&&n<3){store.set('musHalt',n+1);melde('Lange drücken: anderes Stück',2600);}});
  document.querySelectorAll('[data-m]').forEach(b=>b.addEventListener('click',()=>{unlock();sfx('ui');$('musF').hidden=true;setMusic(!!b.dataset.m,b.dataset.m||audio.stueck);draw();musWahl();}));
  audio.fehler=()=>{draw();musWahl();$('musF').hidden=false;if(!inMenu)melde('Musik lässt sich gerade nicht laden');};
  {const b=$('musH');let t=0;const los=()=>{clearTimeout(t);if(gehalten)setTimeout(()=>{gehalten=false;},250);};
    b.addEventListener('pointerdown',e=>{clearTimeout(t);if(!e.button)t=setTimeout(()=>{gehalten=true;unlock();sfx('ui');musAuf();},480);});for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,los);
    b.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(t);if($('musP').hidden)musAuf();});}
  on('grB',()=>{$('grP').hidden=!$('grP').hidden;});for(const[e,n]of GRUSS){const b=document.createElement('button');b.textContent=e;b.setAttribute('aria-label',n);$('grP').append(b);}
  document.querySelectorAll('#grP button').forEach((b,i)=>b.addEventListener('click',()=>{$('grP').hidden=true;if(!net||!net.ready()||Date.now()-grussT<1200)return;grussT=Date.now();net.gruss(i);zeigGruss(i,true);}));
  /* Gibt es schon ein Online-Spiel, zeigt die Seite Code und Link wieder an, auch nach dem Neuladen */
  on('mNet',()=>{const n=store.get('net');if(net&&net.code&&S.mode==='net'){netPage(true);net.melden();}else if(n&&n.code&&!(net&&net.code)){seite=Date.now();join(n.code,n.host);}else netPage(false);});on('neuNet',neuNetz);
  on('host',()=>{playing=false;seite=0;S=S.mode==='net'?fresh('ai',brett):S;netPage(true);getNet().host(mitZeit(fresh('net',brett)));});
  document.querySelectorAll('[data-z]').forEach(b=>b.addEventListener('click',()=>{unlock();sfx('ui');zeit=+b.dataset.z;store.set('zeit',zeit);draw();zeitWahl();$('zeitP').hidden=true;}));
  on('brettB',()=>{show('pBrett');zeitWahl();});
  document.querySelectorAll('[data-brett]').forEach(b=>b.addEventListener('click',()=>{unlock();sfx('ui');brett=b.dataset.brett;store.set('brett',brett);draw();zeitWahl();if(b.closest('#pBrett'))show('pMain');}));
  document.querySelectorAll('#wandel button').forEach(b=>b.addEventListener('click',()=>{sfx('ui');keineWahl(b.dataset.t);}));
  setInterval(netzAblauf,400);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(uhrzeit,50);});
  on('join',()=>{seite=0;join($('codeIn').value);});$('codeIn').addEventListener('keydown',e=>{if(e.key==='Enter'){seite=0;join($('codeIn').value);}});
  on('enter',()=>begin(S,!S.last));
  on('copy',async()=>{const l=link(net.code);try{await navigator.clipboard.writeText(l);$('copy').textContent='Kopiert';}catch(e){$('nText').textContent=l;}setTimeout(()=>$('copy').textContent='Link kopieren',2000);});
  on('resume',()=>{if(playing){show(null);marks();return;}const n=store.get('net'),g=store.get('game');if(n){seite=0;join(n.code,n.host);}else if(g&&g.S){level=g.level||level;hist=[];begin(g.S,false);}}); // Das Online-Spiel war zuletzt dran: Wer etwas anderes anfängt, verlässt es
  on('rulesB',()=>show('pRules'));
  for(const i of['sfxB','sfxH'])on(i,()=>{setSfx(!audio.on);draw();});
  on('menuBtn',()=>show('pMain'));on('view',ansicht);
  on('tip',tipp);
  on('drehB',()=>{dreh=!dreh;store.set('dreh',dreh);draw();if(!S.win){melde(dreh?'Brett dreht sich mit':'Brett bleibt stehen');if(!lock&&unten()!==blick)side(false);}});
  on('undo',()=>{if(!zurueck())return;let s=hist.pop();while((s.mode==='ai'||s.mode==='puz')&&s.turn!==me)s=hist.pop();begin(s,false,true);});
  on('again',neu);on('remB',remis);on('endB',neu);on('askJ',()=>zu(true));on('askN',()=>zu(false));document.querySelectorAll('#askF button').forEach(b=>b.addEventListener('click',()=>{sfx('ui');zu(b.dataset.f);}));
  addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('ask').hidden)zu(false);keineWahl();$('zeitP').hidden=$('musP').hidden=true;}});
  addEventListener('resize',pads);if(window.ResizeObserver)new ResizeObserver(()=>{if(!inMenu){world.setHin(hin());platz2();}}).observe($('mid'));if(document.fonts)document.fonts.ready.then(pads);
  addEventListener('pointerdown',()=>unlock(),{capture:true,once:true});
  addEventListener('gesturestart',e=>e.preventDefault()); // iPhone: Seite nicht mit zwei Fingern vergrößern
  const bg=()=>{const c=getComputedStyle(document.body).backgroundColor;world.setBg(c);const t=document.querySelector('meta[name=theme-color]');if(t)t.content=c;};bg();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',bg);
  world.setBoard(S,false);if(zwei.an)zwei.setBoard(S);show('pMain');
  // Brett: Antippen der hinteren Figuren holt diese Farbe nach vorne
  Held.fertig();
  $('held').addEventListener('click',e=>{const i=document.querySelector('#held .halt img').getBoundingClientRect(),hinten=e.clientY<i.top+i.width*.481,f=hinten===(farbe==='w')?'b':'w';if(f===farbe)return;unlock();sfx('select',{r:f==='w'?1.2:.85});waehle(f);});
  $('load').hidden=true;const w=window.wartend;window.wartend=false;if(w&&$(w))setTimeout(()=>$(w).click(),30);
  const h=cleanCode(location.hash.slice(1));
  if(h.length===5){history.replaceState(null,'',location.pathname+location.search);const n=store.get('net');join(h,!!(n&&n.code===h&&n.host));}
  // Adresse mit ?finale: Probestellung, in der beide Damen sofort den König schlagen können. Gespeicherte Partien bleiben unberührt
  else if(q.has('finale'))begin({...fresh('two'),b:['r..k.r','p.p..p','.n....','.p.Q..','P.P.qP','.N.K.R'].map(r=>[...r].map(c=>c==='.'?null:c))},false);
  if(dbg)window.dbg={world,zwei,get net(){return net;},play,tap,get sel(){return sel;},clear(){sel=null;moves=[];marks();},get S(){return S;},set S(v){S=v;},begin,get lock(){return lock;}};
}

/* ---------- Start: erst laden, dann aufbauen ---------- */
async function start(){
  const c=document.createElement('canvas');if(!c.getContext('webgl2'))throw Object.assign(Error('webgl'),{gl:true});
  const A=await loadAssets(p=>{$('bal').style.transform='scaleX('+p+')';});
  world=createWorld($('cv'),sfx,A,{onTap:tap,onUhr:()=>uhrzeit(),onAblauf:c=>ablauf(c),leise:ducken,buzz:p=>{if(audio.on&&navigator.vibrate)try{navigator.vibrate(p);}catch(e){}},manual:q.has('manual'),level:q.has('q')?+q.get('q'):undefined});
  zwei=createZwei($('zwei'),sfx,{onTap:tap});if(store.get('zwei')||q.has('2d')){world.ruhen(true);zwei.zeig(true);}
  init();
}
start().catch(e=>{console.error(e);$('load').hidden=true;$('menu').hidden=true;$('fail').hidden=false;if(!e.gl){$('failT').textContent='Das Laden hat nicht geklappt. Prüfe deine Verbindung und lade die Seite neu.';$('failH').textContent='Ups';}});
