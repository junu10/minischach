// Bilder der Startseite direkt aus dem Spiel aufnehmen, gleiche Grafik und gleicher Blick wie auf dem Handy: node aufnahme.mjs <Zielordner> [Adresse]
// Braucht playwright (PW=Pfad) und einen Server für das Repository. Danach webp.py <Zielordner> ../../3d/start
const {chromium}=await import(process.env.PW||'playwright');const [ZIEL,BASE='http://localhost:8123']=process.argv.slice(2);
// Name, Fenster, Bildpunkte, Ausschnitt, Vergrößerung gegenüber dem Handy, Verschiebung nach oben
const FORM={hoch:{n:'',w:624,h:624,d:3,b:624,g:1,y:0},quer:{n:'_q',w:1572,h:744,d:1.88,b:1200,g:1.3,y:-46}};
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
for(const farbe of(process.env.F||'light,dark').split(','))for(const o of Object.values(FORM)){
  const cx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:o.d,colorScheme:farbe}),p=await cx.newPage();p.on('pageerror',e=>console.log('Fehler',e.message));
  await p.goto(BASE+'/3d/?debug&manual&q=3');await p.waitForFunction('window.dbg',null,{timeout:60000});
  const step=s=>p.evaluate(async s=>{for(let t=0;t<s;t+=.04){dbg.world.step(.04);await new Promise(r=>setTimeout(r,0));}},s);
  await p.click('#mTwo');await step(4);const weit=await p.evaluate(()=>dbg.world.cam.fit); // so weit steht die Kamera auf dem Handy weg
  await p.addStyleTag({content:'body>*{visibility:hidden!important}canvas{visibility:visible!important;opacity:1!important}'});await p.setViewportSize({width:o.w,height:o.h});await p.waitForTimeout(800);
  for(const cad of[0,1]){
    if(cad)await p.evaluate(()=>{for(let i=0;i<4&&dbg.world.nextView()!==3;i++);});
    for(const s of['w','b']){
      await p.evaluate(([s,weit,o])=>{const w=dbg.world,c=w.cam;w.setSide(s==='b',true);dbg.clear();c.uhr=false;c.home=c.el=c.elT=1.2;c.fov=2*Math.atan(Math.tan(8.5*Math.PI/180)*o.h/844/o.g)*180/Math.PI;c.fit=weit;c.offY=o.y;c.zoom=c.zoomT=1;},[s,weit,o]);await step(3);
      const m=await p.evaluate(()=>{const w=dbg.world,z=w.stelle(0,3,1);return[w.screen(5,0),w.screen(0,5),w.info().dpr,w.cam.uhr].flat().map(x=>typeof x==='number'?+x.toFixed(2):x);});await p.evaluate(()=>dbg.world.fertig());
      await p.screenshot({path:`${ZIEL}/${s}${cad?'_draht':''}${o.n}${farbe==='dark'?'_d':''}.png`,clip:{x:0,y:0,width:o.b,height:o.h},timeout:300000});console.log(farbe,o.n||'hoch',s,cad,JSON.stringify(m));
    }
  }
  await cx.close();
}
await b.close();
