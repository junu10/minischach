// Wählt für jedes Brett den passenden Computergegner. Läuft im Hintergrund (ai-worker.js), notfalls direkt im Spiel
import {aiMove,art,isW,next,zuege} from './engine.js?v=3'; // mit Nummer, weil im Hintergrundrechner die Zuordnung aus index.html nicht gilt
import {profi} from './profi.js?v=2';
import {rechne,stand} from './rechner.js?v=2';
/* Der 6×6-Rechner denkt immer als Schwarz. Zieht Weiß, wird das Brett dafür umgedreht und der Zug wieder zurück */
const drehen=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse();
/* Nimmt der Computer ein Remis an? Steht er schlechter, ja. Steht er besser, nein. Ist es ausgeglichen, erst wenn die Partie schon länger läuft oder nur noch wenig auf dem Brett steht */
const WERT={P:1,N:3,B:3,R:5,Q:9,K:0};
function remis(S,tempo){
  const v=stand(S,450*tempo)*(S.turn===(S.me==='b'?'b':'w')?-1:1),rest=S.b.flat().reduce((a,p)=>a+(p?WERT[p.toUpperCase()]:0),0),gross=S.b.length===8;
  return v<=-70||v<45&&(S.z>=(gross?60:36)||rest<=(gross?16:10));
}
/* Zug für die Seite am Zug, bei Stufe „remis“ stattdessen „ja“ oder „nein“. tempo: Anteil der Bedenkzeit der Stufe „Profi“ */
export function denke(S,stufe,tempo=1){
  if(stufe==='remis')return remis(S,tempo)?'ja':'nein';
  const gleich=zuege(S).filter(m=>next(S,m).win==='draw'); // danach steht es sofort unentschieden
  if(art(S)!=='6')return rechne(S,stufe,gleich,(S.b.length===8?1500:900)*tempo);
  const um=S.turn==='w',f=m=>um?m.map(x=>5-x):m,b=um?drehen(S.b):S.b,r=gleich.map(f),m=stufe==='pro'?profi(b,r,900*tempo):aiMove(b,stufe,r);return m&&f(m);
}
