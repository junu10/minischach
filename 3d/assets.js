// Lädt Figuren, Oberflächen und Studiolicht (alle Vorlagen CC0, siehe satz/QUELLEN.txt)
import * as THREE from 'three';
const url=n=>new URL('./satz/'+n+'?v=8',import.meta.url).href;
const get=async n=>{const r=await fetch(url(n));if(!r.ok)throw Error('Datei fehlt: '+n);return r;};
const image=n=>new Promise((ok,no)=>{const i=new Image();i.decoding='async';i.onload=()=>ok(i);i.onerror=()=>no(Error('Bild fehlt: '+n));i.src=url(n);});
const small=(img,s)=>{if(img.width<=s)return img;const c=document.createElement('canvas');c.width=c.height=s;c.getContext('2d').drawImage(img,0,0,s,s);return c;};
export async function loadAssets(progress=()=>{},max=2048){
  let n=0;const total=8,tick=p=>p.then(x=>{progress(++n/total);return x;});
  const[info,bin,weiss,schwarz,relief,rauh,holz,studio]=await Promise.all([
    tick(get('figuren.json').then(r=>r.json())),tick(get('figuren.bin').then(r=>r.arrayBuffer())),
    ...['weiss.webp','schwarz.webp','relief.jpg','rauh.webp','holz.webp','studio.webp'].map(f=>tick(image(f)))]);
  const tex=(img,srgb,size=max)=>{const t=new THREE.Texture(small(img,size));t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;};
  const wood=tex(holz,false,1024);wood.wrapS=wood.wrapT=THREE.MirroredRepeatWrapping;
  // Studiolicht: logarithmisch gespeichert, damit auch die hellen Lampen in ein kleines Bild passen
  const c=document.createElement('canvas');c.width=studio.width;c.height=studio.height;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(studio,0,0);
  const d=k.getImageData(0,0,c.width,c.height).data,f=new Uint16Array(c.width*c.height*4),L=Math.log2(1+48*8),h=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const a=(y*c.width+x)*4,b=((c.height-1-y)*c.width+x)*4;for(let i=0;i<3;i++)f[b+i]=h((Math.pow(2,d[a+i]/255*L)-1)/8);f[b+3]=h(1);}
  const env=new THREE.DataTexture(f,c.width,c.height,THREE.RGBAFormat,THREE.HalfFloatType);env.minFilter=env.magFilter=THREE.LinearFilter;env.needsUpdate=true;
  return{info,bin,weiss:tex(weiss,true),schwarz:tex(schwarz,true),relief:tex(relief,false),rauh:tex(rauh,false,1024),holz:wood,studio:env};
}
