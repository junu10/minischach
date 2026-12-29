// Bretter und einzelne Figuren ohne Untergrund aus dem Spiel: je einmal vor Schwarz und vor Grau. BRETT=5,6,6l,8 wählt die Bretter, FIG=1 die Figuren für die Knöpfe, FIG=wahl die Figuren für die Umwandlung
import {chromium} from '/home/claude/dl3/node_modules/playwright/index.mjs';
import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const cx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,colorScheme:'light'}),p=await cx.newPage();p.on('pageerror',e=>console.log('Fehler',e.message));
await p.route('**/world.js*',r=>{let s=fs.readFileSync('/home/claude/minischach/3d/world.js','utf8');const t=(a,c)=>{if(!s.includes(a))throw a;s=s.replace(a,c);};
  t("diffuseColor.rgb=mix(gr,li,ra)*mix(.44,1.,smoothstep(0.,.75,bk));",process.env.FIG?"diffuseColor.rgb=uBg;":"diffuseColor.rgb=uBg*mix(.44,1.,smoothstep(0.,.75,bk));");t("outgoingLight=mix(outgoingLight,uBg*.62,smoothstep(9.,22.,rd));","");t("vig:.18","vig:0.");t("scene.add(felder);","scene.add(felder);felder.userData.brett=1;");t("renderOrder=-3;scene.add(desk);","renderOrder=-3;desk.userData.tisch=1;scene.add(desk);");r.fulfill({contentType:'text/javascript',body:s});});
await p.goto('http://localhost:8123/3d/?debug&manual&q=3');await p.waitForFunction('window.dbg',null,{timeout:60000});
const step=s=>p.evaluate(async s=>{for(let t=0;t<s;t+=.04){dbg.world.step(.04);await new Promise(r=>setTimeout(r,0));}},s);
await p.click('#mTwo');await step(4);const weit=await p.evaluate(()=>dbg.world.cam.fit);
await p.addStyleTag({content:'body>*{visibility:hidden!important}canvas{visibility:visible!important;opacity:1!important}'});await p.setViewportSize({width:624,height:624});await p.waitForTimeout(800);
const auf=async(n,s,el,g,wt=weit)=>{await p.evaluate(([s,weit,el,g])=>{const w=dbg.world,c=w.cam;w.setSide(s==='b',true);dbg.clear();c.uhr=false;c.home=c.el=c.elT=el;c.fov=2*Math.atan(Math.tan(8.5*Math.PI/180)*624/844/g)*180/Math.PI;c.fit=weit;c.offY=0;c.zoom=c.zoomT=1;},[s,wt,el,g]);await step(2);
  for(const[k,f]of[['s','#000000'],['g','#a0a0a0']]){await p.evaluate(f=>dbg.world.setBg(f),f);await step(.1);await p.evaluate(()=>dbg.world.fertig());await p.screenshot({path:`/tmp/ent/${n}_${k}.png`,timeout:300000});}console.log(n);};
const stelle=(R,z)=>p.evaluate(([R,z])=>dbg.begin({b:R.map(r=>[...r].map(c=>c==='.'?null:c)),turn:'w',mode:'two',win:null,last:null,capW:[],capB:[],z,seen:[]},false),[R,z]);
if(!process.env.FIG){const A={5:['rnbqk','ppppp','.....','PPPPP','RNBQK'],6:['rnqknr','pppppp','......','......','PPPPPP','RNQKNR'],'6l':['rbqkbr','pppppp','......','......','PPPPPP','RBQKBR'],8:['rnbqkbnr','pppppppp','........','........','........','........','PPPPPPPP','RNBQKBNR']};
  for(const v of(process.env.BRETT||'5,6,6l,8').split(',')){await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);await stelle(A[v],0);await step(4);const w=await p.evaluate(()=>dbg.world.cam.fit);await p.setViewportSize({width:624,height:624});await p.waitForTimeout(600);for(const s of['w','b'])await auf('brett_'+(v==='6'?'':v+'_')+s,s,1.2,1,w);}await b.close();process.exit();}
if(process.env.FIG==='wahl'){for(const s of['w','b']){await stelle(['......','Q..R.B','......','......','N.....','......'].map(r=>s==='w'?r:r.toLowerCase()),2);await step(4);
  await p.evaluate(()=>{for(const o of dbg.world.scene.children){if(o.userData.tisch){o.position.y=0;o.updateMatrixWorld();}else if(o.userData.brett||(o.isMesh&&o.renderOrder===-3))o.visible=false;}});await auf('wahl_'+s,'w',.75,1.25);}await b.close();process.exit();}
await p.evaluate(()=>dbg.begin({b:['......','k..K.N','......','......','P.p..q','......'].map(r=>[...r].map(c=>c==='.'?null:c)),turn:'w',mode:'two',win:null,last:null,capW:[],capB:[],z:2,seen:[]},false));await step(4);
await p.evaluate(()=>{for(const o of dbg.world.scene.children){if(o.userData.tisch){o.position.y=0;o.updateMatrixWorld();}else if(o.userData.brett||(o.isMesh&&o.renderOrder===-3))o.visible=false;}});
await auf('fig','w',.75,1.25);await b.close();
