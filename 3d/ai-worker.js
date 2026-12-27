import {aiMove} from './engine.js?v=2';
onmessage=e=>postMessage({id:e.data.id,m:aiMove(e.data.b,e.data.level,e.data.remis)});
