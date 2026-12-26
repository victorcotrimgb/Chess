const Chess = (() => {
 const W='w', B='b', other=c=>c===W?B:W, type=p=>p?p[1]:'', color=p=>p?p[0]:'', row=i=>i>>3,col=i=>i&7, inside=(r,c)=>r>=0&&r<8&&c>=0&&c<8, at=(r,c)=>r*8+c;
 const names={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'}, vals={p:100,n:320,b:335,r:500,q:950,k:0};
 const square=i=>'abcdefgh'[col(i)]+(8-row(i));
 const knight=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]], diag=[[-1,-1],[-1,1],[1,-1],[1,1]], straight=[[-1,0],[1,0],[0,-1],[0,1]], king=[...diag,...straight];
 function initial(){return {board:[...'rnbqkbnr'].map(t=>'b'+t).concat(Array(8).fill('bp'),Array(32).fill(null),Array(8).fill('wp'),[...'rnbqkbnr'].map(t=>'w'+t)),turn:W,castle:'KQkq',ep:-1,half:0,full:1};}
 function attacked(b,i,by){
   if(i<0)return false;
   const r=row(i),c=col(i), dr=by===W?1:-1;
   for(const dc of [-1,1])if(inside(r+dr,c+dc)&&b[at(r+dr,c+dc)]===by+'p')return true;
   for(const [a,z]of knight)if(inside(r+a,c+z)&&b[at(r+a,c+z)]===by+'n')return true;
   for(const [a,z]of king){
     for(let d=1;inside(r+a*d,c+z*d);d++){
       const p=b[at(r+a*d,c+z*d)];if(!p)continue;
       if(color(p)===by&&(type(p)==='q'||(a&&z?type(p)==='b':type(p)==='r')||(d===1&&type(p)==='k')))return true;
       break;
     }
   }
   return false;
 }
 function check(s,c=s.turn){return attacked(s.board,s.board.indexOf(c+'k'),other(c));}
 function pseudo(s){
   const b=s.board,c=s.turn, opp=other(c),out=[];
   function add(f,t,x={}){if(color(b[t])!==c&&type(b[t])!=='k')out.push({f,t,...x});}
   function pawn(f,t,x={}){if(row(t)===0||row(t)===7){for(const promote of ['q','r','b','n'])add(f,t,{...x,promote});}else add(f,t,x);}
   for(let f=0;f<64;f++){
    const p=b[f];if(color(p)!==c)continue;
    const r=row(f),k=col(f),t=type(p);
    if(t==='p'){
     const d=c===W?-1:1,nr=r+d;
     if(inside(nr,k)&&!b[at(nr,k)]){pawn(f,at(nr,k));if(r===(c===W?6:1)&&!b[at(r+d*2,k)])add(f,at(r+d*2,k),{double:true});}
     for(const z of [-1,1])if(inside(nr,k+z)){
       const to=at(nr,k+z);
       if(color(b[to])===opp)pawn(f,to);
       else if(to===s.ep&&!b[to]&&b[at(r,k+z)]===opp+'p')pawn(f,to,{enpassant:true});
     }
    }else if(t==='n'||t==='k'){
      for(const [a,z]of (t==='n'?knight:king))if(inside(r+a,k+z))add(f,at(r+a,k+z));
      if(t==='k'){
        const home=c===W?60:4,short=c===W?'K':'k',long=c===W?'Q':'q';
        if(f===home&&!attacked(b,home,opp)){
          if(s.castle.includes(short)&&b[home+3]===c+'r'&&!b[home+1]&&!b[home+2]&&!attacked(b,home+1,opp)&&!attacked(b,home+2,opp))add(f,home+2,{castle:'short'});
          if(s.castle.includes(long)&&b[home-4]===c+'r'&&!b[home-1]&&!b[home-2]&&!b[home-3]&&!attacked(b,home-1,opp)&&!attacked(b,home-2,opp))add(f,home-2,{castle:'long'});
        }
      }
    }else{
      for(const [a,z]of t==='b'?diag:t==='r'?straight:king){
       for(let d=1;inside(r+a*d,k+z*d);d++){const to=at(r+a*d,k+z*d);if(color(b[to])===c)break;add(f,to);if(b[to])break;}
      }
    }
   }
   return out;
 }
 function play(s,m){
   const b=s.board.slice(),p=b[m.f],c=color(p),t=type(p),cap=b[m.t];
   b[m.f]=null;b[m.t]=m.promote?c+m.promote:p;
   if(m.enpassant)b[m.t+(c===W?8:-8)]=null;
   if(m.castle==='short'){b[m.f+1]=b[m.f+3];b[m.f+3]=null;}
   if(m.castle==='long'){b[m.f-1]=b[m.f-4];b[m.f-4]=null;}
   let castle=s.castle;
   if(t==='k')castle=castle.replace(c===W?/[KQ]/g:/[kq]/g,'');
   const rooks={0:'q',7:'k',56:'Q',63:'K'};
   if(rooks[m.f])castle=castle.replace(rooks[m.f],'');
   if(rooks[m.t])castle=castle.replace(rooks[m.t],'');
   return {board:b,turn:other(c),castle,ep:m.double?(m.t+m.f)/2:-1,half:t==='p'||cap||m.enpassant?0:s.half+1,full:s.full+(c===B?1:0)};
 }
 function legal(s){return pseudo(s).filter(m=>!check(play(s,m),s.turn));}
 function key(s){let ep=s.ep;if(ep>=0&&!legal(s).some(m=>m.enpassant))ep=-1;return s.board.map(p=>p||'--').join('')+s.turn+s.castle+ep;}
 function insufficient(s){const pieces=s.board.map((p,i)=>({p,i})).filter(x=>x.p&&type(x.p)!=='k');if(!pieces.length)return true;if(pieces.length===1)return ['b','n'].includes(type(pieces[0].p));return pieces.every(x=>type(x.p)==='b')&&pieces.every(x=>(row(x.i)+col(x.i))%2===(row(pieces[0].i)+col(pieces[0].i))%2);}
 function result(s,history=[]){
   const moves=legal(s);if(!moves.length)return check(s)?{kind:'mate',winner:other(s.turn)}:{kind:'draw',reason:'Afogamento'};
   if(insufficient(s))return {kind:'draw',reason:'Material insuficiente'};
   if(s.half>=100)return {kind:'draw',reason:'Regra dos 50 lances'};
   if(history.filter(k=>k===key(s)).length>=3)return {kind:'draw',reason:'Tripla repetição'};
   return null;
 }
 function notation(s,m){
   const p=type(s.board[m.f]), cap=!!s.board[m.t]||m.enpassant, letters={n:'C',b:'B',r:'T',q:'D',k:'R'};
   let str='';
   if(m.castle)str=m.castle==='short'?'O-O':'O-O-O';
   else if(p==='p')str=(cap?square(m.f)[0]+'x':'')+square(m.t)+(m.promote?'='+letters[m.promote]:'');
   else{
    const peers=legal(s).filter(x=>x.f!==m.f&&x.t===m.t&&s.board[x.f]===s.board[m.f]);
    const dis=peers.length?(peers.every(x=>col(x.f)!==col(m.f))?square(m.f)[0]:peers.every(x=>row(x.f)!==row(m.f))?square(m.f)[1]:square(m.f)):'';
    str=letters[p]+dis+(cap?'x':'')+square(m.t);
   }
   const next=play(s,m);if(check(next))str+=legal(next).length?'+':'#';return str;
 }
 function evaluate(s){
   let score=0,material=0;for(const p of s.board)if(p&&type(p)!=='p')material+=vals[type(p)];
   const end=material<2300;
   for(let i=0;i<64;i++){
     const p=s.board[i];if(!p)continue;
     const c=color(p),t=type(p),r=c===W?7-row(i):row(i),f=col(i),center=7-(Math.abs(row(i)-3.5)+Math.abs(f-3.5));
     let bonus=0;
     if(t==='p')bonus=r*8+center*4;
     if(t==='n')bonus=center*13;
     if(t==='b')bonus=center*7;
     if(t==='r')bonus=r*3;
     if(t==='q')bonus=center*3;
     if(t==='k')bonus=end?center*10:-center*7+(r===0&&(f===6||f===2)?30:0);
     score+=(vals[t]+bonus)*(c===W?1:-1);
   }
   return score*(s.turn===W?1:-1);
 }
 function order(s,m){return (m.enpassant?100:s.board[m.t]?vals[type(s.board[m.t])]:0)*10-(s.board[m.t]?vals[type(s.board[m.f])]:0)+(m.promote?8000:0)+(m.castle?80:0);}
 function best(s,level=3,hint=false){
   const root=legal(s);if(!root.length)return null;
   if(root.length===1)return root[0];
   if(level===1&&!hint){const weights=root.map(m=>Math.random()*260+order(s,m)*.025);return root[weights.indexOf(Math.max(...weights))];}
   const depth=hint?4:[0,0,1,2,3,5][level]||3,limit=hint?1100:[0,0,100,250,650,1800][level]||650;
   let deadline=Date.now()+limit,nodes=0,stopped=false,chosen=root[0],lastScore=-Infinity;
   function neg(s,d,a,b,ply){
     if((++nodes&127)===0&&Date.now()>deadline){stopped=true;return 0;}
     if(s.half>=100||insufficient(s))return 0;
     if(d===0){
       if(check(s)){const ms=legal(s);if(!ms.length)return -100000+ply;}
       return evaluate(s);
     }
     const ms=legal(s);
     if(!ms.length)return check(s)?-100000+ply:0;
     ms.sort((a,b)=>order(s,b)-order(s,a));
     let high=-Infinity;
     for(const m of ms){let z=-neg(play(s,m),d-1,-b,-a,ply+1);if(stopped)return 0;high=Math.max(high,z);a=Math.max(a,z);if(a>=b)break;}
     return high;
   }
   let ms=root.slice().sort((a,b)=>order(s,b)-order(s,a));
   for(let d=1;d<=depth;d++){
     let scores=[],alpha=-Infinity;
     for(const m of ms){
      const val=-neg(play(s,m),d-1,-Infinity,-alpha,1);
      if(stopped)break;
      scores.push({m,val});alpha=Math.max(alpha,val);
     }
     if(stopped)break;
     scores.sort((a,b)=>b.val-a.val);
     chosen=scores[0].m;lastScore=scores[0].val;
     if(level===2&&!hint){let candidates=scores.filter(x=>x.val>=lastScore-80);chosen=candidates[Math.floor(Math.random()*candidates.length)].m;}
     ms=scores.map(x=>x.m);
     if(lastScore>99000||Date.now()>deadline)break;
   }
   return chosen;
 }
 return {initial,legal,play,check,result,key,notation,best,square,names,vals,color,type,other,insufficient};
})();
if(typeof module!=='undefined')module.exports=Chess;
