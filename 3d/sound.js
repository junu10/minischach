// Klang: Effekte mit Stereo-Position, Hintergrundgrollen, Musik
const FILES=['zug1','zug2','zug3','schlag','schnitt','klack','klick','select','ui','dunkel','riss','knall','regen','stein1','stein2','stein3','promote','join','win','lose','ambient'];
const A={on:true,music:false,ctx:null,buf:{},el:null,amb:null};
try{const p=JSON.parse(localStorage.getItem('ms3d-audio')||'{}');if(typeof p.on==='boolean')A.on=p.on;}catch(e){}
export const audio=A;
export function unlock(){
  if(!A.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;A.ctx=new C();
    A.alle=A.ctx.createGain();A.alle.gain.value=A.on?1:0;A.alle.connect(A.ctx.destination);A.out=A.ctx.createDynamicsCompressor();A.out.threshold.value=-10;A.out.ratio.value=5;A.out.connect(A.alle);
    for(const n of FILES)fetch('audio/'+n+'.mp3?v=13').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(a=>new Promise((ok,no)=>A.ctx.decodeAudioData(a,ok,no))).then(b=>{A.buf[n]=b;if(n==='ambient')ambient();}).catch(()=>{});}
  if(A.ctx.state==='suspended')A.ctx.resume();
  return true;
}
function ambient(){
  if(!A.ctx||!A.buf.ambient)return;
  if(!A.amb){const s=A.ctx.createBufferSource();A.amb=A.ctx.createGain();A.amb.gain.value=0;s.buffer=A.buf.ambient;s.loop=true;s.connect(A.amb);A.amb.connect(A.out);s.start();}
  A.amb.gain.setTargetAtTime(A.on?.16:0,A.ctx.currentTime,.6);
}
let flip=1;export const setFlip=b=>{flip=b?-1:1;};
/* direkt: am Kompressor vorbei, damit der große Knall seine Wucht behält */
export function sfx(name,{x=0,v=1,r=1,direkt=false}={}){
  const klick=name==='zug'||name==='schlag';if(name==='zug'||name==='stein')name+=1+Math.random()*3|0;
  if(!A.on||!A.ctx||!A.buf[name])return;
  try{const c=A.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=A.buf[name];g.gain.value=v;s.playbackRate.value=direkt?r:r*(.96+Math.random()*.08);s.connect(g);
    if(klick&&!x){g.connect(A.alle);s.start();return;} // Ziehen und Schlagen klingen genau wie im 2D-Spiel: derselbe trockene Holzklick, ohne Raum und ohne Stereo
    if(direkt)g.connect(A.alle);else if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=Math.max(-.7,Math.min(.7,x*flip*.24));g.connect(p);p.connect(A.out);}else g.connect(A.out);s.start();
    return d=>{try{g.gain.setTargetAtTime(0,c.currentTime,d/4);s.stop(c.currentTime+d*1.5);}catch(e){}}; // zum vorzeitigen Ausblenden
  }catch(e){}
}
export function setSfx(on){A.on=on;try{localStorage.setItem('ms3d-audio',JSON.stringify({on}));}catch(e){}if(on)unlock();if(A.alle)A.alle.gain.setTargetAtTime(on?1:0,A.ctx.currentTime,.03);ambient();} // auch laufende Klänge verstummen sofort
/* Lautstärke der Musik. Auf dem iPhone lässt sich ein Audio-Element nicht regeln, dort läuft die Musik über einen eigenen Regler */
const LAUT=.75,LEISE=.13;
function pegel(dauer){
  if(!A.el)return;const z=A.duck?LEISE:LAUT;clearInterval(A.iv);
  if(A.regler){A.regler.gain.setTargetAtTime(z,A.ctx.currentTime,dauer/3);return;}
  const a=A.el.volume,t0=performance.now();A.iv=setInterval(()=>{const q=Math.min(1,(performance.now()-t0)/1000/dauer);A.el.volume=a+(z-a)*q;if(q>=1)clearInterval(A.iv);},40);
}
/* Beim Königsschlag tritt die Musik zurück und kommt danach langsam wieder */
export function ducken(an){if(!!A.duck===an)return;A.duck=an;pegel(an?.4:2.4);}
export function setMusic(on){
  A.music=on;if(!A.el){A.el=new Audio('audio/music.mp3?v=13');A.el.loop=true;A.el.volume=.5;
    if(A.el.volume!==.5&&A.ctx)try{const q=A.ctx.createMediaElementSource(A.el);A.regler=A.ctx.createGain();A.regler.gain.value=LAUT;q.connect(A.regler);A.regler.connect(A.ctx.destination);}catch(e){}
    A.el.volume=A.duck?LEISE:LAUT;}
  if(on){const p=A.el.play();if(p&&p.catch)p.catch(()=>{});}else A.el.pause();
}
document.addEventListener('visibilitychange',()=>{const h=document.visibilityState==='hidden';if(A.el){if(h)A.el.pause();else if(A.music)setMusic(true);}if(A.ctx){if(h)A.ctx.suspend();else A.ctx.resume();}});
