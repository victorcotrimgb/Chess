importScripts('engine.js');
onmessage=e=>{const {state,level,hint,id}=e.data;let move=Chess.best(state,level,hint);postMessage({move,id,hint});};
