// Online-Modus: Züge laufen über öffentliche MQTT-Vermittlungsserver (wie im 2D-Spiel, eigener Bereich)
import {N} from './engine.js';
const BROKERS=[['wss://public.cloud.shiftr.io',{username:'public',password:'public'}],['wss://broker.hivemq.com:8884/mqtt',{}]];
const CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode=()=>Array.from({length:5},()=>CH[Math.floor(Math.random()*CH.length)]).join('');
export const cleanCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
export function validState(x){
  if(!x||typeof x!=='object'||!Array.isArray(x.b)||x.b.length!==N)return false;
  const ok=p=>p===null||(typeof p==='string'&&/^[KQRNPkqrnp]$/.test(p));
  if(!x.b.every(r=>Array.isArray(r)&&r.length===N&&r.every(ok)))return false;
  if(x.turn!=='w'&&x.turn!=='b')return false;
  if(![null,'w','b','draw'].includes(x.win))return false;
  if(!Array.isArray(x.capW)||!Array.isArray(x.capB)||x.capW.length>12||x.capB.length>12||![...x.capW,...x.capB].every(p=>p&&ok(p)))return false;
  return x.last===null||(Array.isArray(x.last)&&x.last.length===4&&x.last.every(n=>Number.isInteger(n)&&n>=0&&n<N));
}
let lib=null;
const loadLib=()=>lib||(lib=new Promise((ok,no)=>{const s=document.createElement('script');s.src='../js/mqtt.min.js';s.onload=ok;s.onerror=()=>{lib=null;no();};document.head.append(s);}));

export function createNet({onState,onStatus,onPeer}){
  let clients=[],code=null,host=false,started=false,seq=0,seen=0,timer=null,last=null,gen=0;
  const id=Math.random().toString(36).slice(2,10),base=()=>'mg-minischach3d/'+code;
  const up=()=>clients.some(c=>c.connected);
  const status=t=>onStatus({text:t,code,host,started,up:up(),peer:Date.now()-seen<90000});
  const pub=(sub,o,retain)=>{const m=JSON.stringify({...o,from:id});clients.forEach(c=>{if(c.connected)c.publish(base()+'/'+sub,m,{qos:1,retain:!!retain});});};
  function stop(){gen++;clearInterval(timer);clients.forEach(c=>{try{c.end(true);}catch(e){}});clients=[];code=null;started=false;seq=0;seen=0;last=null;}
  function send(S){seq++;last=S;pub('state',{seq,S},true);}
  function msg(topic,buf){
    if(buf.length>4000)return;let d;try{d=JSON.parse(new TextDecoder().decode(buf));}catch(e){return;}
    if(!d||typeof d!=='object')return;
    const away=Date.now()-seen>90000;
    if(topic.endsWith('/state')){
      if(!Number.isInteger(d.seq)||!validState(d.S)||d.seq<seq||(d.seq===seq&&started))return;
      seq=d.seq;const first=!started;started=true;last=d.S;if(d.from!==id)seen=Date.now();onState(d.S,first);status();return;
    }
    if(d.from===id)return;seen=Date.now();
    if(topic.endsWith('/hello'))pub('hi',{});
    if(away)onPeer();status();
  }
  async function connect(c,isHost,fresh){
    stop();const g=gen;code=c;host=isHost;status('Verbinde …');
    try{await loadLib();}catch(e){if(g===gen)status('Online geht gerade nicht. Prüfe deine Internetverbindung.');return;}
    if(g!==gen)return;let first=true;
    for(const[url,o]of BROKERS){
      let k;try{k=window.mqtt.connect(url,{...o,clientId:'mg3d_'+id+'_'+Math.random().toString(36).slice(2,6),clean:true,reconnectPeriod:3000,connectTimeout:10000,keepalive:30});}catch(e){continue;}
      clients.push(k);
      k.on('connect',()=>k.subscribe(base()+'/#',{qos:1},()=>{
        if(g!==gen)return;pub('hello',{});
        if(first){first=false;if(fresh){started=true;send(fresh);onState(fresh,true);}
          else setTimeout(()=>{if(g===gen&&!started)status('Spiel '+code+' nicht gefunden. Stimmt der Code? Ich warte weiter …');},6000);}
        else setTimeout(()=>{if(g===gen&&started&&last&&k.connected)k.publish(base()+'/state',JSON.stringify({seq,S:last,from:id}),{qos:1,retain:true});},2500);
        status();}));
      k.on('message',(t,b)=>{if(g===gen)msg(t,b);});
      k.on('close',()=>{if(g===gen&&started)status();});k.on('error',()=>{});
    }
    timer=setInterval(()=>{if(started){if(Date.now()-seen>25000)pub('hello',{});status();}},15000);
    setTimeout(()=>{if(g===gen&&first)status('Server nicht erreichbar. Ich versuche es weiter …');},12000);
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')clients.forEach(c=>{if(!c.connected)c.reconnect();});});
  return{host:S=>{const c=newCode();connect(c,true,S);return c;},join:(c,asHost=false)=>connect(c,asHost,null),send,stop,ready:()=>started&&up(),get code(){return code;},get isHost(){return host;}};
}
