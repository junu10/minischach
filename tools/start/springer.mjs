// Rendert die vier Einzelbilder nach /tmp/spr (im Projektordner, Server auf Port 8123, braucht playwright), danach springer.py
import {createRequire} from 'module';const {chromium}=createRequire(process.env.PW||'/home/claude/dl3/')('playwright');import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});const p=await b.newPage();p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,600));});p.on('pageerror',e=>console.log('FEHLER',e.message));
await p.goto('http://localhost:8123/tools/start/springer.html');await p.waitForFunction('window.fertig',null,{timeout:60000});fs.mkdirSync('/tmp/spr',{recursive:true});
const D={w:+(process.env.DW??-.42),b:+(process.env.DB??3.56)},o=JSON.parse(process.env.O||'{}');
for(const f of'wb')for(const d of[0,1]){const u=await p.evaluate(([w,d,r,o])=>male(w,d,r,o),[f==='w',!!d,D[f],o]);fs.writeFileSync(`/tmp/spr/${f}${d?'_draht':''}.png`,Buffer.from(u.split(',')[1],'base64'));}
await b.close();
