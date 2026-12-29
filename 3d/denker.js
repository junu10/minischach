// Wählt für jedes Brett den passenden Computergegner. Läuft im Hintergrund (ai-worker.js), notfalls direkt im Spiel
import {aiMove,art,isW,next,zuege} from './engine.js';
import {profi} from './profi.js';
import {rechne} from './rechner.js';
/* Der 6×6-Rechner denkt immer als Schwarz. Zieht Weiß, wird das Brett dafür umgedreht und der Zug wieder zurück */
const drehen=b=>b.map(r=>r.map(p=>p&&(isW(p)?p.toLowerCase():p.toUpperCase())).reverse()).reverse();
/* Zug für die Seite am Zug. tempo: Anteil der Bedenkzeit der Stufe „Profi“ */
export function denke(S,stufe,tempo=1){
  const remis=zuege(S).filter(m=>next(S,m).win==='draw'); // danach steht es sofort unentschieden
  if(art(S)!=='6')return rechne(S,stufe,remis,(S.b.length===8?1500:900)*tempo);
  const um=S.turn==='w',f=m=>um?m.map(x=>5-x):m,b=um?drehen(S.b):S.b,r=remis.map(f),m=stufe==='pro'?profi(b,r,900*tempo):aiMove(b,stufe,r);return m&&f(m);
}
