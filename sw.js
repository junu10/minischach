// Läuft auch ohne Internet. Seiten: immer zuerst aus dem Netz, damit neue Fassungen sofort ankommen, sonst aus dem Speicher.
// Dateien mit ?v=…: aus dem Speicher, die Nummer ändert sich mit dem Inhalt. Alles andere: aus dem Speicher und nebenbei auffrischen.
const C='mini-schach-1',seite=u=>/\/$|\.html$/.test(u.pathname),ohne=u=>u.origin+u.pathname;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith('mini-schach-')&&n!==C)await caches.delete(n);const c=await caches.open(C);for(const k of await c.keys())if(/^(audio\/|app\.webmanifest)/.test(k.url.slice(self.registration.scope.length)))await c.delete(k); // Reste des früheren 2D-Spiels
  await self.clients.claim();})()));
async function merke(url,antwort){
  if(!antwort||antwort.status!==200||antwort.type!=='basic')return;const u=new URL(url),c=await caches.open(C);
  if(seite(u)){await c.put(ohne(u),antwort);return;}
  if(u.search)for(const k of await c.keys()){const a=new URL(k.url);if(a.pathname===u.pathname&&a.search!==u.search)await c.delete(k);} // alte Fassung wegräumen
  await c.put(u.href,antwort);
}
const frist=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(no,ms);p.then(v=>{clearTimeout(t);ok(v);},no);});
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope)||q.headers.has('range'))return;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    if(seite(u)){const alt=await c.match(ohne(u)),netz=fetch(q).then(a=>{e.waitUntil(merke(q.url,a.clone()).catch(()=>{}));return a;});if(!alt)return netz;try{return await frist(netz,5000);}catch(x){netz.catch(()=>{});return alt;}}
    const da=await c.match(u.href);if(da){if(!u.search)e.waitUntil(fetch(q).then(a=>merke(q.url,a)).catch(()=>{}));return da;}
    const a=await fetch(q);e.waitUntil(merke(q.url,a.clone()).catch(()=>{}));return a;
  })());
});
/* Die Seite meldet, was sie geladen hat. Was noch fehlt, wird geholt */
self.addEventListener('message',e=>{if(!Array.isArray(e.data))return;e.waitUntil((async()=>{const c=await caches.open(C);for(const x of e.data){try{const u=new URL(x,location.href);if(u.origin!==location.origin||!u.href.startsWith(self.registration.scope))continue;if(!await c.match(seite(u)?ohne(u):u.href))await merke(u.href,await fetch(u.href));}catch(_){}}})());});
