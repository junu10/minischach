// Klang: Effekte mit Stereo-Position, Hintergrundgrollen, Musik
const FILES=['land','slam','slide','whoosh','select','ui','breakw','breakb','bolt','charge','doom','king','promote','join','win','lose','ambient'];
const A={on:true,music:false,ctx:null,buf:{},el:null,amb:null};
try{const p=JSON.parse(localStorage.getItem('ms3d-audio')||'{}');if(typeof p.on==='boolean')A.on=p.on;}catch(e){}
export const audio=A;
export function unlock(){
  if(!A.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;A.ctx=new C();
    A.out=A.ctx.createDynamicsCompressor();A.out.threshold.value=-10;A.out.ratio.value=5;A.out.connect(A.ctx.destination);
    for(const n of FILES)fetch('audio/'+n+'.mp3?v=4').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(a=>new Promise((ok,no)=>A.ctx.decodeAudioData(a,ok,no))).then(b=>{A.buf[n]=b;if(n==='ambient')ambient();}).catch(()=>{});}
  if(A.ctx.state==='suspended')A.ctx.resume();
  return true;
}
function ambient(){
  if(!A.ctx||!A.buf.ambient)return;
  if(!A.amb){const s=A.ctx.createBufferSource();A.amb=A.ctx.createGain();A.amb.gain.value=0;s.buffer=A.buf.ambient;s.loop=true;s.connect(A.amb);A.amb.connect(A.out);s.start();}
  A.amb.gain.setTargetAtTime(A.on?.16:0,A.ctx.currentTime,.6);
}
let flip=1;export const setFlip=b=>{flip=b?-1:1;};
export function sfx(name,{x=0,v=1,r=1}={}){
  if(!A.on||!A.ctx||!A.buf[name])return;
  try{const c=A.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=A.buf[name];g.gain.value=v;s.playbackRate.value=r*(.96+Math.random()*.08);s.connect(g);
    if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=Math.max(-.7,Math.min(.7,x*flip*.24));g.connect(p);p.connect(A.out);}else g.connect(A.out);s.start();}catch(e){}
}
export function setSfx(on){A.on=on;try{localStorage.setItem('ms3d-audio',JSON.stringify({on}));}catch(e){}if(on)unlock();ambient();}
export function setMusic(on){
  A.music=on;if(!A.el){A.el=new Audio('audio/music.mp3?v=4');A.el.loop=true;A.el.volume=.75;}
  if(on){const p=A.el.play();if(p&&p.catch)p.catch(()=>{});}else A.el.pause();
}
document.addEventListener('visibilitychange',()=>{const h=document.visibilityState==='hidden';if(A.el){if(h)A.el.pause();else if(A.music)setMusic(true);}if(A.ctx){if(h)A.ctx.suspend();else A.ctx.resume();}});
