(()=>{
const C=Chess,$=id=>document.getElementById(id);
const glyphs={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const levels=['Iniciante','Fácil','Médio','Difícil','Expert'];
const desc=['Joga com mais liberdade e comete erros frequentes.','Reconhece boas capturas, mas ainda deixa oportunidades.','Avalia as consequências imediatas dos lances.','Planeja combinações e antecipações mais profundas.','Pesquisa variantes com maior profundidade e precisão.'];
const defaults={mode:'cpu',level:3,human:'w'};
let config={...defaults},pending={...defaults},state=C.initial(),moves=[],keys=[C.key(state)],selected=-1,hinted=null,last=null,flip=false,turnMoves=[],end=null,worker=null,request=0,busy=false,promotionMoves=null,thinkingHint=false;
let animating=false,gesture=null;
const storeKey='xadrez-cotrim-v1';
try{const saved=JSON.parse(localStorage.getItem(storeKey));if(saved&&saved.state&&Array.isArray(saved.moves)&&saved.config){config={...defaults,...saved.config};pending={...config};state=saved.state;moves=saved.moves;keys=saved.keys||[C.key(state)];last=moves.at(-1)?.move||null;flip=!!saved.flip;}}catch(e){}
try{if(localStorage.getItem('xadrez-theme')==='light')document.body.classList.add('light')}catch(e){}
function persist(){try{localStorage.setItem(storeKey,JSON.stringify({config,state,moves,keys,flip}))}catch(e){}}
function pc(p){return '<span class="piece '+(C.color(p)==='w'?'white':'black')+'" aria-hidden="true">'+glyphs[C.type(p)]+'</span>'}
function isHuman(){return config.mode==='local'||state.turn===config.human}
function colorName(c){return c==='w'?'Brancas':'Pretas'}
function playerName(c){return config.mode==='cpu'?(c===config.human?'Você':'Computador'):(c==='w'?'Jogador 1':'Jogador 2')}
function renderPlayer(id,c){
 const captures=moves.filter(x=>x.captured&&C.color(x.captured)!==c).map(x=>x.captured).sort((a,b)=>C.vals[C.type(b)]-C.vals[C.type(a)]);
 const otherCaptures=moves.filter(x=>x.captured&&C.color(x.captured)===c).map(x=>x.captured);
 const diff=captures.reduce((a,p)=>a+C.vals[C.type(p)],0)-otherCaptures.reduce((a,p)=>a+C.vals[C.type(p)],0);
 const num=diff>0?'<span class="material">+'+Math.round(diff/100)+'</span>':'';
 $(id).classList.toggle('active-player',state.turn===c&&!end);
 $(id).innerHTML='<div class="player-main"><div class="avatar">'+(c==='w'?'♔':'♚')+'</div><div><div class="player-title">'+playerName(c)+'</div><div class="player-sub">'+colorName(c)+(config.mode==='cpu'&&c!==config.human?' · '+levels[config.level-1]:'')+'</div></div></div><div class="captured" aria-label="Peças capturadas">'+captures.map(p=>'<span class="mini">'+glyphs[C.type(p)]+'</span>').join('')+num+'</div>';
}
function refreshSettings(){
 $('cpuSettings').hidden=pending.mode!=='cpu';
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===pending.mode);b.setAttribute('aria-pressed',b.dataset.mode===pending.mode)});
 document.querySelectorAll('[data-color]').forEach(b=>{b.classList.toggle('active',b.dataset.color===pending.human);b.setAttribute('aria-pressed',b.dataset.color===pending.human)});
 document.querySelectorAll('[data-level]').forEach(b=>{b.classList.toggle('active',Number(b.dataset.level)===pending.level);b.setAttribute('aria-pressed',Number(b.dataset.level)===pending.level)});
 $('levelDesc').textContent=desc[pending.level-1];
 const changed=JSON.stringify(pending)!==JSON.stringify(config);
 $('newGame').textContent=changed?'Aplicar e iniciar':'Nova partida';
}
function render(){
 turnMoves=C.legal(state);end=C.result(state,keys);
 const board=$('board');board.innerHTML='';
 const checked=C.check(state)?state.board.indexOf(state.turn+'k'):-1;
 const possible=selected>=0?turnMoves.filter(m=>m.f===selected):[];
 for(let visual=0;visual<64;visual++){
  const i=flip?63-visual:visual,p=state.board[i],r=i>>3,c=i&7;
  const b=document.createElement('button');b.className='sq'+((r+c)%2?' dark':'');
  b.dataset.square=C.square(i);b.setAttribute('aria-label',C.square(i)+(p?' '+C.names[C.type(p)]+' '+(C.color(p)==='w'?'branco':'preto'):''));
  if(last&&(i===last.f||i===last.t))b.classList.add('last');
  if(i===selected)b.classList.add('selected');
  if(i===checked)b.classList.add('incheck');
  if(hinted&&i===hinted.f)b.classList.add('hint-from');if(hinted&&i===hinted.t)b.classList.add('hint-to');
  if(possible.some(m=>m.t===i))b.classList.add(p||possible.some(m=>m.t===i&&m.enpassant)?'capture':'legal');
  b.innerHTML=(visual%8===0?'<span class="coord rank">'+(8-r)+'</span>':'')+(visual>=56?'<span class="coord file">'+'abcdefgh'[c]+'</span>':'')+(p?pc(p):'');
  b.dataset.index=i;
  b.addEventListener('click',e=>{if(e.detail===0)clickSquare(i)});
  board.appendChild(b);
 }
 renderPlayer('topPlayer',flip?'w':'b');renderPlayer('bottomPlayer',flip?'b':'w');
 $('modeTag').textContent=config.mode==='cpu'?'vs. máquina':'local';
 let title,sub;
 if(end){title=end.kind==='mate'?'Xeque-mate!':'Empate';sub=end.kind==='mate'?colorName(end.winner)+' venceram.':end.reason;}
 else if(animating){title='Movimento em andamento';sub='';}
 else if(busy){title='Computador pensando…';sub='Nível '+levels[config.level-1]+' · avaliando a posição';}
 else if(thinkingHint){title='Calculando dica…';sub='Analisando os lances possíveis';}
 else{title=config.mode==='cpu'?'Sua vez':colorName(state.turn)+' jogam';sub=C.check(state)?'Xeque! Proteja o rei.':colorName(state.turn)+' · '+(state.full===1?'início da partida':'lance '+state.full);}
 $('statusTitle').textContent=title;$('statusSubtitle').textContent=sub;
 const locked=animating||!!gesture?.dragging;
 $('undo').disabled=moves.length===0||locked;$('hint').disabled=!!end||!isHuman()||busy||thinkingHint||locked;
 $('flip').disabled=locked;$('restart').disabled=locked;$('newGame').disabled=locked;
 document.querySelectorAll('[data-mode],[data-color],[data-level]').forEach(b=>b.disabled=locked);
 $('hint').innerHTML='<span class="icon">✧</span> '+(thinkingHint?'Aguarde':'Dica');
 $('moveCount').textContent=moves.length+' '+(moves.length===1?'lance':'lances');
 const hist=$('history');hist.innerHTML=moves.length?Array.from({length:Math.ceil(moves.length/2)},(_,i)=>'<div class="move-row"><span>'+(i+1)+'.</span><span>'+moves[i*2].san+'</span><span>'+(moves[i*2+1]?.san||'—')+'</span></div>').join(''):'<div class="empty">Os lances aparecerão aqui.</div>';
 hist.scrollTop=hist.scrollHeight;
 $('hintBox').hidden=!hinted;
 if(hinted)$('hintBox').textContent='Dica: mova '+C.names[C.type(state.board[hinted.f])]+' de '+C.square(hinted.f)+' para '+C.square(hinted.t)+'. '+(state.board[hinted.t]||hinted.enpassant?'O lance captura uma peça adversária.':'As casas estão destacadas no tabuleiro.');
 persist();
}
function stopWork(){request++;if(worker)worker.terminate();worker=null;busy=false;thinkingHint=false;}
function squareEl(i){return $('board').querySelector('[data-index="'+i+'"]');}
function squareRect(i){return squareEl(i)?.getBoundingClientRect();}
function pointSquare(e){const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq');return target&&$('board').contains(target)?Number(target.dataset.index):-1;}
function ghost(piece,r,kind=''){
 const el=document.createElement('div');el.className='motion-piece '+kind;
 el.setAttribute('aria-hidden','true');el.innerHTML=pc(piece);
 Object.assign(el.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 el.firstElementChild.style.fontSize=(r.width*.84)+'px';document.body.append(el);return el;
}
function reduceMotion(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches}
function animateMove(prior,m,dragRect){
 const from=dragRect||squareRect(m.f),to=squareRect(m.t);
 if(!from||!to||reduceMotion()||!Element.prototype.animate)return Promise.resolve();
 const tasks=[],els=[];
 function slide(piece,a,b,duration){
  if(!a||!b)return;
  const el=ghost(piece,a,'flying-piece');els.push(el);squareEl(b.index)?.classList.add('motion-hidden');
  const x=b.left-a.left,y=b.top-a.top;
  const anim=el.animate([{transform:'translate3d(0,0,0) scale(1.04)'},{transform:'translate3d('+x+'px,'+y+'px,0) scale(1)'}],{duration,easing:'cubic-bezier(.2,.72,.25,1)',fill:'forwards'});
  tasks.push(anim.finished);
 }
 function destination(i){const r=squareRect(i);return r?{left:r.left,top:r.top,width:r.width,height:r.height,index:i}:null}
 const duration=dragRect?145:Math.min(330,155+Math.hypot(to.left-from.left,to.top-from.top)/to.width*34);
 const victim=m.enpassant?m.t+(prior.turn==='w'?8:-8):m.t;
 if(prior.board[victim]){
  const r=squareRect(victim);if(r){const el=ghost(prior.board[victim],r,'vanishing-piece');els.push(el);
  tasks.push(el.animate([{opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(1)',offset:.35},{opacity:0,transform:'scale(.55)'}],{duration:duration*.9,easing:'ease-out',fill:'forwards'}).finished);}
 }
 slide(prior.board[m.f],from,destination(m.t),duration);
 if(m.castle){const rookFrom=m.f+(m.castle==='short'?3:-4),rookTo=m.f+(m.castle==='short'?1:-1);slide(prior.board[rookFrom],squareRect(rookFrom),destination(rookTo),duration)}
 return Promise.allSettled(tasks).then(()=>{els.forEach(el=>el.remove());$('board').querySelectorAll('.motion-hidden').forEach(el=>el.classList.remove('motion-hidden'));});
}
function apply(m,dragRect=null){
 if(animating)return false;
 const valid=C.legal(state).find(x=>x.f===m.f&&x.t===m.t&&x.promote===m.promote);
 if(!valid)return false;
 if(thinkingHint)stopWork();
 const prior=state;
 const captured=valid.enpassant?C.other(state.turn)+'p':state.board[valid.t];
 moves.push({state,move:valid,san:C.notation(state,valid),captured});
 state=C.play(state,valid);keys.push(C.key(state));last=valid;selected=-1;hinted=null;thinkingHint=false;
 animating=!reduceMotion();render();
 if(!animating){maybeCPU();return true}
 animateMove(prior,valid,dragRect).catch(()=>{}).finally(()=>{
  animating=false;render();if(captured&&!reduceMotion()){const dest=squareEl(valid.t);if(dest)dest.classList.add('capture-flash')}
  maybeCPU();
 });
 return true;
}
function chooseMove(opts,dragRect=null){
 if(opts.length>1){
  promotionMoves=opts;$('promoChoices').innerHTML='';
  for(const m of opts){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',C.names[m.promote]);b.innerHTML=pc(state.turn+m.promote);b.onclick=()=>{$('promotion').close();promotionMoves=null;apply(m,dragRect)};$('promoChoices').appendChild(b)}
  $('promotion').showModal();
 }else if(opts.length)apply(opts[0],dragRect);
}
function clickSquare(i){
 if(end||busy||animating||!isHuman())return;
 const opts=turnMoves.filter(m=>m.f===selected&&m.t===i);
 if(opts.length){chooseMove(opts);return}
 selected=i===selected?-1:C.color(state.board[i])===state.turn?i:-1;
 render();
}
const board=$('board');
board.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary||gesture||end||busy||animating||!isHuman())return;
 const node=e.target.closest('.sq');if(!node)return;
 const i=Number(node.dataset.index);
 gesture={id:e.pointerId,i,x:e.clientX,y:e.clientY,dragging:false,own:C.color(state.board[i])===state.turn,visual:null};
 try{board.setPointerCapture(e.pointerId)}catch(_){}
 e.preventDefault();
});
board.addEventListener('pointermove',e=>{
 const g=gesture;if(!g||g.id!==e.pointerId||!g.own)return;
 if(!g.dragging&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>6){
  if(thinkingHint)stopWork();
  g.dragging=true;selected=g.i;render();
  const r=squareRect(g.i);if(!r)return;
  g.size=r.width;g.visual=ghost(state.board[g.i],r,'held-piece');squareEl(g.i)?.classList.add('motion-hidden');
  board.classList.add('drag-active');
 }
 if(g.dragging&&g.visual){
  g.visual.style.left=(e.clientX-g.size/2)+'px';g.visual.style.top=(e.clientY-g.size/2)+'px';
  board.querySelector('.drop-target')?.classList.remove('drop-target');
  const dest=pointSquare(e);if(turnMoves.some(m=>m.f===g.i&&m.t===dest))squareEl(dest)?.classList.add('drop-target');
 }
});
function settleGesture(e,cancel=false){
 const g=gesture;if(!g||g.id!==e.pointerId)return;
 const dest=cancel?-1:pointSquare(e);
 let release=null;
 if(g.visual){const r=g.visual.getBoundingClientRect();release={left:r.left,top:r.top,width:r.width,height:r.height};g.visual.remove()}
 gesture=null;board.classList.remove('drag-active');
 try{if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)}catch(_){}
 if(g.dragging){
  const opts=turnMoves.filter(m=>m.f===g.i&&m.t===dest);
  if(opts.length){render();chooseMove(opts,opts.length===1?release:null)}
  else{
   if(!cancel&&release&&!reduceMotion()&&Element.prototype.animate){
    animating=true;render();
    const home=squareRect(g.i);const el=ghost(state.board[g.i],release,'flying-piece');squareEl(g.i)?.classList.add('motion-hidden');
    el.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d('+(home.left-release.left)+'px,'+(home.top-release.top)+'px,0)'}],{duration:150,easing:'ease-out',fill:'forwards'}).finished.catch(()=>{}).finally(()=>{el.remove();animating=false;render()});
   }else render();
  }
 }else if(!cancel&&g.i===dest)clickSquare(g.i);
}
board.addEventListener('pointerup',e=>settleGesture(e));
board.addEventListener('pointercancel',e=>settleGesture(e,true));
board.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)settleGesture(e,true)});
function runSearch(hint){
 const id=++request;const snapshot=state;
 if(hint)thinkingHint=true;else busy=true;render();
 const finish=m=>{
  if(id!==request)return;
  if(worker)worker.terminate();worker=null;busy=false;thinkingHint=false;
  if(hint){if(m)hinted=m;render();}
  else if(m){apply(m);}else render();
 };
 try{worker=new Worker('worker.js');worker.onmessage=e=>finish(e.data.move);worker.onerror=()=>setTimeout(()=>{if(id===request)finish(C.best(snapshot,hint?4:config.level,hint))},15);worker.postMessage({state:snapshot,level:config.level,hint,id})}
 catch(e){setTimeout(()=>{if(id===request)finish(C.best(snapshot,hint?4:config.level,hint))},30)}
}
function maybeCPU(){if(!end&&!busy&&!animating&&config.mode==='cpu'&&!isHuman()){runSearch(false)}}
function start(usePending){
 stopWork();if(usePending)config={...pending};else pending={...config};
 state=C.initial();moves=[];keys=[C.key(state)];last=null;selected=-1;hinted=null;flip=config.mode==='cpu'&&config.human==='b';
 refreshSettings();render();maybeCPU();
}
function confirmStart(usePending){
 if(!moves.length){start(usePending);return}
 const d=$('confirm');d.returnValue='';d.onclose=()=>{if(d.returnValue==='yes')start(usePending)};d.showModal();
}
$('levels').innerHTML=levels.map((l,i)=>'<button data-level="'+(i+1)+'" aria-label="'+l+'"><span class="bars">'+Array.from({length:5},(_,n)=>'<i class="'+(n<=i?'on':'')+'" style="height:'+(5+n*3)+'px"></i>').join('')+'</span><span>'+l+'</span></button>').join('');
document.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{pending.level=Number(b.dataset.level);refreshSettings();if(!moves.length&&!busy){config.level=pending.level;render();refreshSettings()}});
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{pending.mode=b.dataset.mode;refreshSettings();if(!moves.length&&!busy)start(true)});
document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{pending.human=b.dataset.color;refreshSettings();if(!moves.length&&!busy)start(true)});
$('hint').onclick=()=>{if(!end&&isHuman()&&!busy&&!thinkingHint&&!animating)runSearch(true)};
$('undo').onclick=()=>{
 if(!moves.length||animating)return;stopWork();
 const pop=()=>{const x=moves.pop();state=x.state;keys.pop()};
 pop();if(config.mode==='cpu'&&state.turn!==config.human&&moves.length)pop();
 last=moves.at(-1)?.move||null;selected=-1;hinted=null;render();maybeCPU();
};
$('restart').onclick=()=>confirmStart(false);$('newGame').onclick=()=>confirmStart(true);
$('flip').onclick=()=>{flip=!flip;render()};
$('theme').onclick=()=>{const light=document.body.classList.toggle('light');$('theme').textContent=light?'☀':'☾';try{localStorage.setItem('xadrez-theme',light?'light':'dark')}catch(e){}};
if(document.body.classList.contains('light'))$('theme').textContent='☀';
refreshSettings();render();maybeCPU();
})();
