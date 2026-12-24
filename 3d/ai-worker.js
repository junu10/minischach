import {aiMove} from './engine.js';
onmessage=e=>postMessage({id:e.data.id,m:aiMove(e.data.b,e.data.level)});
