import {denke} from './denker.js?v=2';
onmessage=e=>{const{id,S,level}=e.data;postMessage({id,m:denke(S,level)});};
