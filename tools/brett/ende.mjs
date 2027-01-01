// Bilder für das Ende der Partie: Der König des Siegers steht, der andere liegt daneben. Bei Remis stehen beide. Wie frei.mjs je einmal vor Schwarz und vor Grau, freigestellt wird mit ende.py
import {chromium} from '/home/claude/dl3/node_modules/playwright/index.mjs';
import fs from 'fs';
const ZIEL=process.argv[2]||'/tmp/ent',EL=+(process.env.EL||.62),LAGE={sx:-.55,sz:-.1,x:1.12,z:.44,y:.36,n:6.5,ry:0,g:24,nah:3,...JSON.parse(process.env.LAGE||'{}')};fs.mkdirSync(ZIEL,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const cx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,colorScheme:'light'}),p=await cx.newPage();p.on('pageerror',e=>console.log('Fehler',e.message));
await p.route('**/world.js*',r=>{let s=fs.readFileSync(new URL('../../3d/world.js',import.meta.url),'utf8');const t=(a,c)=>{if(!s.includes(a))throw a;s=s.replace(a,c);};
  t("diffuseColor.rgb=mix(gr,li,ra)*mix(.44,1.,smoothstep(0.,.75,bk));","diffuseColor.rgb=uBg;");t("outgoingLight=mix(outgoingLight,uBg*.62,smoothstep(9.,22.,rd));","");t("vig:.18","vig:0.");t("scene.add(felder);","scene.add(felder);felder.userData.brett=1;");t("renderOrder=-3;scene.add(desk);","renderOrder=-3;desk.userData.tisch=1;scene.add(desk);");
  t("return{zeigen,einig,","return{figuren:()=>pieces,weck:()=>{for(const p of pieces)pose(p,p.x,p.y,p.z);wake();},zeigen,einig,");r.fulfill({contentType:'text/javascript',body:s});});
await p.goto('http://localhost:8123/3d/?debug&manual&q=3');await p.waitForFunction('window.dbg',null,{timeout:60000});
const step=s=>p.evaluate(async s=>{for(let t=0;t<s;t+=.04){dbg.world.step(.04);await new Promise(r=>setTimeout(r,0));}},s);
await p.click('#mTwo');await step(4);const weit=await p.evaluate(()=>dbg.world.cam.fit);
await p.addStyleTag({content:'body>*{visibility:hidden!important}canvas{visibility:visible!important;opacity:1!important}'});await p.setViewportSize({width:624,height:624});await p.waitForTimeout(800);
for(const n of(process.env.NUR||'w,b,draw').split(',')){
  await p.evaluate(()=>dbg.begin({b:['......','......','..K...','...k..','......','......'].map(r=>[...r].map(c=>c==='.'?null:c)),turn:'w',mode:'two',win:null,last:null,capW:[],capB:[],z:2,seen:[]},false));await step(4);
  await p.evaluate(()=>{for(const o of dbg.world.scene.children){if(o.userData.tisch){o.position.y=0;o.updateMatrixWorld();}else if(o.userData.brett||(o.isMesh&&o.renderOrder===-3))o.visible=false;}});
  await p.evaluate(([n,weit,EL,V])=>{const w=dbg.world,c=w.cam;w.setSide(false,true);dbg.clear();c.uhr=false;c.home=c.el=c.elT=EL;c.fov=2*Math.atan(Math.tan(8.5*Math.PI/180)*624/844/V.nah)*180/Math.PI;c.fit=weit;c.offY=0;c.zoom=c.zoomT=1;
    const F=w.figuren(),S=F.find(q=>q.ice===(n!=='b')),L=F.find(q=>q!==S);
    if(n==='draw'){S.x=-.28;S.z=0;L.x=.68;L.z=0;}
    else{const g=+V.g*Math.PI/180;S.x=V.sx;S.z=V.sz;L.x=V.x;L.z=V.z;L.y=V.y;L.k=0;L.rx=0;L.ry=V.ry;L.rz=(90+V.n)*Math.PI/180;L.kipp=L.m.quaternion.clone().set(0,Math.sin(g/2),0,Math.cos(g/2));L.m.material.userData.u.uKipp.value=0;L.b.visible=false;}w.weck();},[n,weit,EL,LAGE]);await step(1.5);
  for(const[k,f]of[['s','#000000'],['g','#a0a0a0']]){await p.evaluate(f=>{dbg.world.setBg(f);dbg.world.weck();},f);await step(.1);await p.evaluate(()=>dbg.world.fertig());await p.screenshot({path:`${ZIEL}/ende_${n}_${k}.png`,timeout:300000});}console.log(n);}
await b.close();
