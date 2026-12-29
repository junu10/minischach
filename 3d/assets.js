// Lädt die CAD-Figuren, die Bruchstücke des Königs und das Studiolicht (Herkunft siehe satz/QUELLEN.txt)
import * as THREE from 'three';
const url=n=>new URL('./satz/'+n+'?v=11',import.meta.url).href;
const get=async n=>{const r=await fetch(url(n));if(!r.ok)throw Error('Datei fehlt: '+n);return r;};
const image=n=>new Promise((ok,no)=>{const i=new Image();i.decoding='async';i.onload=()=>ok(i);i.onerror=()=>no(Error('Bild fehlt: '+n));i.src=url(n);});
export async function loadAssets(progress=()=>{}){
  let n=0;const tick=p=>p.then(x=>{progress(++n/5);return x;});
  const[info,bin,studio,bruch,maser]=await Promise.all([tick(get('figuren.json').then(r=>r.json())),tick(get('figuren.bin').then(r=>r.arrayBuffer())),tick(image('studio.webp')),tick(get('bruch.bin').then(r=>r.arrayBuffer())),tick(image('maser.webp'))]);
  const holz=new THREE.Texture(maser);holz.wrapS=holz.wrapT=THREE.RepeatWrapping;holz.anisotropy=8;holz.needsUpdate=true;
  // Studiolicht: logarithmisch gespeichert, damit auch die hellen Lampen in ein kleines Bild passen
  const c=document.createElement('canvas');c.width=studio.width;c.height=studio.height;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(studio,0,0);
  const d=k.getImageData(0,0,c.width,c.height).data,f=new Uint16Array(c.width*c.height*4),L=Math.log2(1+48*8),h=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const a=(y*c.width+x)*4,b=((c.height-1-y)*c.width+x)*4;for(let i=0;i<3;i++)f[b+i]=h((Math.pow(2,d[a+i]/255*L)-1)/8);f[b+3]=h(1);}
  const env=new THREE.DataTexture(f,c.width,c.height,THREE.RGBAFormat,THREE.HalfFloatType);env.minFilter=env.magFilter=THREE.LinearFilter;env.needsUpdate=true;
  return{info,bin,bruch,studio:env,holz};
}
