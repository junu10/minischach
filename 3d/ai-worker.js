import {aiMove} from './engine.js?v=2';
import {profi} from './profi.js?v=2';
onmessage=e=>{const{id,b,level,remis}=e.data;postMessage({id,m:level==='pro'?profi(b,remis,900):aiMove(b,level,remis)});};
