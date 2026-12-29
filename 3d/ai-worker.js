import {denke} from './denker.js?v=1';
onmessage=e=>{const{id,S,level}=e.data;postMessage({id,m:denke(S,level)});};
