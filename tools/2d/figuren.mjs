// Rendert die Einzelbilder nach /tmp/f2d (Aufruf im Projektordner mit laufendem Server auf Port 8123: node tools/2d/figuren.mjs, braucht playwright), danach figuren.py
import {createRequire} from 'module';const {chromium}=createRequire(process.env.PW||'/home/claude/dl3/')('playwright');import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});const p=await b.newPage();p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,600));});p.on('pageerror',e=>console.log('FEHLER',e.message));
await p.goto('http://localhost:8123/tools/2d/figuren.html?g=800&el='+(process.env.EL||.34)+'&strich='+(process.env.ST||1));await p.waitForFunction('window.fertig',null,{timeout:60000});
const M={P:[.68,1.22],R:[.74,1.18],N:[.84,1.10],Q:[.88,1.22],K:[.92,1.26]};fs.mkdirSync('/tmp/f2d',{recursive:true});
for(const w of[1,0])for(const t in M){const[h,sx]=M[t];const d=await p.evaluate(([t,w,h,sx])=>male(t,!!w,h,sx,.05),[t,w,h,sx]);fs.writeFileSync(`/tmp/f2d/${w?'w':'b'}${t}.png`,Buffer.from(d.split(',')[1],'base64'));}
await b.close();
