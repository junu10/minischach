// Online-Modus: Züge laufen über öffentliche MQTT-Vermittlungsserver
import {ARTEN} from './engine.js';
export const ZEITEN=[1,3,5,10,15,30,60]; // Minuten für jeden
export const GRUESSE=20; // so viele Reaktionen gibt es
const BROKERS=[['wss://public.cloud.shiftr.io',{username:'public',password:'public'}],['wss://broker.hivemq.com:8884/mqtt',{}]];
const CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode=()=>Array.from({length:5},()=>CH[Math.floor(Math.random()*CH.length)]).join('');
export const cleanCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
export function validState(x){
  if(!x||typeof x!=='object'||!Array.isArray(x.b)||![undefined,'5','6l','8'].includes(x.v))return false;const A=ARTEN[x.v||'6'],N=A.n;if(x.b.length!==N)return false;
  const ok=p=>p===null||(typeof p==='string'&&/^[KQRBNPkqrbnp]$/.test(p));
  if(!x.b.every(r=>Array.isArray(r)&&r.length===N&&r.every(ok)))return false;
  if(x.turn!=='w'&&x.turn!=='b')return false;
  if(![null,'w','b','draw'].includes(x.win))return false;
  if(!Array.isArray(x.capW)||!Array.isArray(x.capB)||x.capW.length>16||x.capB.length>16||![...x.capW,...x.capB].every(p=>p&&ok(p)))return false;
  if(x.seen!==undefined&&!(Array.isArray(x.seen)&&x.seen.length<120&&x.seen.every(k=>typeof k==='string'&&k.length<16)))return false;
  if(![undefined,'w','b'].includes(x.hc)||![undefined,'kings','none','rep','long','zeit','matt','patt','wenig','remis'].includes(x.why)||(x.z!==undefined&&!Number.isInteger(x.z)))return false;
  if(x.zeit!==undefined&&!ZEITEN.includes(x.zeit/60)||(x.ts!==undefined&&!Number.isFinite(x.ts)))return false;
  if(x.t!==undefined&&!(x.t&&['w','b'].every(c=>Number.isFinite(x.t[c])&&x.t[c]>=0&&x.t[c]<1e6)))return false;
  const feld=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(n=>Number.isInteger(n)&&n>=0&&n<N);
  if(A.echt?!/^K?Q?k?q?$/.test(typeof x.cr==='string'?x.cr:'?')||!(x.ep===null||feld(x.ep,2)):x.cr!==undefined||x.ep!==undefined)return false;
  return x.last===null||feld(x.last,4)||(A.echt&&Array.isArray(x.last)&&x.last.length===5&&feld(x.last.slice(0,4),4)&&'QRBN'.includes(x.last[4])&&!!x.last[4]);
}
let lib=null;
const loadLib=()=>lib||(lib=new Promise((ok,no)=>{const s=document.createElement('script');s.src='../js/mqtt.min.js';s.onload=ok;s.onerror=()=>{lib=null;no();};document.head.append(s);}));

export function createNet({onState,onStatus,onPeer,onFrage,onGruss}){
  let clients=[],code=null,host=false,started=false,seq=0,seen=0,timer=null,last=null,gen=0,grT=0,frT='',v2=false,v3=false,er=null,vers=null,echo=null; // vers: um so viel geht die eigene Uhr gegenüber der des Gegners vor, samt kürzester Laufzeit; echo: Prüfung, ob die Verbindung wirklich lebt; v2: Der Gegner hat auch die Fassung mit Farbwechsel und Rückfrage, v3: auch die mit Remis
  const id=Math.random().toString(36).slice(2,10),base=()=>'mg-minischach3d/'+code;
  const up=()=>clients.some(c=>c.connected);
  const status=t=>onStatus({text:t,code,host,started,up:up(),peer:Date.now()-seen<90000,v2,v3});
  const pub=(sub,o,retain)=>{const m=JSON.stringify({...o,from:id,ts:Date.now()});clients.forEach(c=>{if(c.connected)c.publish(base()+'/'+sub,m,{qos:1,retain:!!retain});});};
  function stop(){gen++;frT='';clearInterval(timer);clients.forEach(c=>{try{c.end(true);}catch(e){}});clients=[];code=null;started=false;seq=0;seen=0;last=null;v2=v3=false;er=null;vers=null;echo=null;}
  /* Laufzeit und Uhrenunterschied zum Gegner: Die schnellste Nachricht zählt. So erkennt man auch Züge, die erst verspätet angekommen sind */
  function uhren(d,alt){if(alt||!Number.isFinite(d.ts))return;const v=Date.now()-d.ts;if(vers===null||d.from!==er||v<vers){vers=v;try{localStorage.setItem('ms3d-vers',JSON.stringify({code,vers}));}catch(e){}}er=d.from;}
  /* Kommt eine eigene Nachricht über jeden verbundenen Server zurück? Erst dann ist sicher, dass kein Zug des Gegners unterwegs hängt */
  const lebt=()=>new Promise(ok=>{const c=clients.filter(c=>c.connected),w=setTimeout(()=>{echo=null;ok(false);},5000);if(!c.length){clearTimeout(w);ok(false);return;}echo={n:Math.random().toString(36).slice(2),c:new Set(c),fertig(){clearTimeout(w);echo=null;ok(true);}};pub('echo',{n:echo.n});});
  function send(S){seq++;last=S;pub('state',{seq,S},true);}
  const gruss=i=>pub('gruss',{i}); // kurze Reaktion
  const frag=a=>pub('neu',{a}); // f = neue Partie?, n = nein, r = Remis?, x = lieber weiterspielen
  const rang=S=>!S?0:S.why==='remis'?2:S.why==='zeit'?1:0; // Kommen Zug, Zeitablauf und Remis gleichzeitig, gilt für beide zuerst das Remis, dann der Zeitablauf
  function msg(topic,buf,k,alt){
    if(buf.length>4000)return;let d;try{d=JSON.parse(new TextDecoder().decode(buf));}catch(e){return;}
    if(!d||typeof d!=='object')return;
    if(d.from===id){if(topic.endsWith('/echo')&&echo&&d.n===echo.n){echo.c.delete(k);if(!echo.c.size)echo.fertig();}}else uhren(d,alt);
    if(topic.endsWith('/echo'))return;
    const away=Date.now()-seen>90000;
    if(topic.endsWith('/state')){
      if(!Number.isInteger(d.seq)||!validState(d.S)||d.seq<seq||(d.seq===seq&&started&&rang(d.S)<=rang(last)))return;
      seq=d.seq;const first=!started; /* alt: Der Stand lag auf dem Server. Das heißt noch nicht, dass der Gegner gerade da ist */ started=true;last=d.S;if(d.from!==id&&!alt)seen=Date.now();onState(d.S,first);status();return;
    }
    if(d.from===id)return;seen=Date.now();if(d.v>1)v2=true;if(d.v>2)v3=true;
    if(topic.endsWith('/neu')){if(started&&['f','n','r','x'].includes(d.a)&&!frT.includes(d.from+d.ts)){frT=(d.from+d.ts+' '+frT).slice(0,200);onFrage(d.a);}return;} // kommt über beide Server an, zählt aber nur einmal
    if(topic.endsWith('/gruss')){if(started&&Number.isInteger(d.i)&&d.i>=0&&d.i<GRUESSE&&Date.now()-grT>900){grT=Date.now();onGruss(d.i);}return;} // kommt über beide Server an
    if(topic.endsWith('/hello'))pub('hi',{v:3});
    if(away)onPeer();status();
  }
  async function connect(c,isHost,fresh){
    stop();const g=gen;code=c;host=isHost;try{const v=JSON.parse(localStorage.getItem('ms3d-vers'));if(v&&v.code===c&&Number.isFinite(v.vers))vers=v.vers;}catch(e){}status('Verbinde …');
    try{await loadLib();}catch(e){if(g===gen)status('Online geht gerade nicht. Prüfe deine Internetverbindung.');return;}
    if(g!==gen)return;let first=true;
    for(const[url,o]of BROKERS){
      let k;try{k=window.mqtt.connect(url,{...o,clientId:'mg3d_'+id+'_'+Math.random().toString(36).slice(2,6),clean:true,reconnectPeriod:3000,connectTimeout:10000,keepalive:30});}catch(e){continue;}
      clients.push(k);
      k.on('connect',()=>k.subscribe(base()+'/#',{qos:1},()=>{
        if(g!==gen)return;pub('hello',{v:3});
        if(first){first=false;if(fresh){started=true;send(fresh);onState(fresh,true);}
          else setTimeout(()=>{if(g===gen&&!started)status('Spiel '+code+' nicht gefunden. Stimmt der Code? Ich warte weiter …');},6000);}
        else setTimeout(()=>{if(g===gen&&started&&last&&k.connected)k.publish(base()+'/state',JSON.stringify({seq,S:last,from:id,ts:Date.now()}),{qos:1,retain:true});},2500);
        status();}));
      k.on('message',(t,b,p)=>{if(g===gen)msg(t,b,k,!!(p&&p.retain));});
      k.on('close',()=>{if(g===gen&&started)status();});k.on('error',()=>{});
    }
    timer=setInterval(()=>{if(started){if(Date.now()-seen>25000)pub('hello',{v:3});status();}},15000);
    setTimeout(()=>{if(g===gen&&first)status('Server nicht erreichbar. Ich versuche es weiter …');},12000);
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')clients.forEach(c=>{if(!c.connected)c.reconnect();});});
  return{host:S=>{const c=newCode();connect(c,true,S);return c;},join:(c,asHost=false)=>connect(c,asHost,null),send,frag,gruss,lebt,melden:()=>status(),versatz:()=>vers,stop,ready:()=>started&&up(),get code(){return code;},get isHost(){return host;}};
}
