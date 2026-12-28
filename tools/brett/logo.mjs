// Logo: der Springer steht im echten Spiel allein auf dem grünen Boden mit den Linien. logo.mjs <Ziel.png>
// Einstellungen des jetzigen Logos: R=1.1 V=220 G=2.03 Y=.6 EL=.5 AZ=-.05 BG=#005e52
import {chromium} from '/home/claude/dl3/node_modules/playwright/index.mjs';import fs from 'fs';
const V=+(process.env.V||280),K=+(process.env.K||3),G=+(process.env.G||1),ST=1,EL=+(process.env.EL||.62),AZ=+(process.env.AZ||.12),BG=process.env.BG||'#00665a',D=1960/V;
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']}),cx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:D,colorScheme:'light'}),p=await cx.newPage();p.on('pageerror',e=>console.log('Fehler',e.message));
await p.route('**/world.js*',r=>{let s=fs.readFileSync('/home/claude/minischach/3d/world.js','utf8');const t=(a,c)=>{if(!s.includes(a))throw a;s=s.replaceAll(a,c);};
  t("dMax=3","dMax=9");t("b*=uPx*.5;","b*=uPx*.5*"+(process.env.R||.8)+";");t("fov:cam.fov,x:0,y:0,z:0,","fov:cam.fov,x:-.585,y:"+(process.env.Y||.55)+",z:-.5,");t("raster(vQ*5.,.36)*.36","0.");t("*mix(.44,1.,smoothstep(0.,.75,bk));",";");t("vig:.18","vig:0.");
  t("scene.add(felder);","scene.add(felder);felder.userData.brett=1;");t("renderOrder=-3;scene.add(desk);","renderOrder=-3;desk.userData.tisch=1;scene.add(desk);");r.fulfill({contentType:'text/javascript',body:s});});
await p.goto('http://localhost:8123/3d/?debug&manual&q=3');await p.waitForFunction('window.dbg',null,{timeout:60000});
const step=s=>p.evaluate(async s=>{for(let t=0;t<s;t+=.04){dbg.world.step(.04);await new Promise(r=>setTimeout(r,0));}},s);
await p.click('#mTwo');await step(4);const weit=await p.evaluate(()=>dbg.world.cam.fit);
await p.addStyleTag({content:'body>*{visibility:hidden!important}canvas{visibility:visible!important;opacity:1!important}'});await p.setViewportSize({width:V,height:V});await p.waitForTimeout(800);
await p.evaluate(()=>dbg.begin({b:['......','......','..N...','......','......','k....K'].map(r=>[...r].map(c=>c==='.'?null:c)),turn:'w',mode:'two',win:null,last:null,capW:[],capB:[],z:2,seen:[]},false));await step(4);
await p.evaluate(()=>{for(const o of dbg.world.scene.children){if(o.userData.tisch){o.position.y=0;o.updateMatrixWorld();}else if(o.userData.brett||(o.isMesh&&o.renderOrder===-3))o.visible=false;}});
await p.evaluate(([weit,EL,AZ,BG,V,K,G])=>{const w=dbg.world,c=w.cam;w.setSide(false,true);dbg.clear();c.uhr=false;c.home=c.el=c.elT=EL;c.az=c.azT=AZ;c.fov=2*Math.atan(Math.tan(8.5*Math.PI/180)*V/844/G*K)*180/Math.PI;c.fit=weit/K;c.offY=0;c.zoom=c.zoomT=1;w.setBg(BG);},[weit,EL,AZ,BG,V,K,G]);await step(1);
await p.evaluate(()=>dbg.world.fertig());await p.screenshot({path:process.argv[2],timeout:300000});await b.close();
