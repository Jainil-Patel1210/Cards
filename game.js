import {randomUUID} from 'node:crypto';

export const suits=['S','H','D','C'];
export const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
export const suit=card=>card.at(-1);
export const rank=card=>card.slice(0,-1);
export const points=card=>card==='3S'?30:rank(card)==='5'?5:['10','J','Q','K','A'].includes(rank(card))?10:0;
export const deck=()=>suits.flatMap(s=>ranks.map(r=>r+s));
export const totalPoints=room=>250*(room.deckCount||1);
export const minimumBid=room=>150*(room.deckCount||1);
const count=room=>room.playerCount||4;
const shuffle=cards=>{for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;};
const calledCards=room=>Array.isArray(room.called)?room.called:room.called?[room.called]:[];
const partnerIds=room=>room.partners?.length?room.partners:(room.partner===null||room.partner===undefined?[]:[room.partner]);
export function partnerTarget(room){const n=count(room);if(n===5)return room.bid>=200?2:1;if(n===7)return room.bid>=400?3:2;return n/2-1;}
const side=(room,p)=>p===room.bidder||partnerIds(room).includes(p)?0:1;

export function createRoom(name,withBots=false,playerCount=4,deckCount=playerCount>=7?2:1){
  if(!Number.isInteger(playerCount)||playerCount<4||playerCount>8||![1,2].includes(deckCount)||(playerCount<6&&deckCount!==1)||(playerCount>6&&deckCount!==2))throw Error('Choose 4–8 players and a valid deck count.');
  const room={code:randomUUID().slice(0,6).toUpperCase(),playerCount,deckCount,players:[],phase:'lobby',round:0,scores:[],hands:[],trick:[],tricks:[],captured:[0,0],bid:0,bidder:null,turn:0,passes:[],waited:[],trump:null,called:null,partners:[],winner:null};
  join(room,name);
  if(withBots)for(const name of ['Mira','Arjun','Tara','Dev','Neha','Ravi','Isha'].slice(0,playerCount-1)){join(room,name);room.players.at(-1).bot=true;}
  return room;
}
export function join(room,name){if(room.phase!=='lobby'||room.players.length===count(room))throw Error('This room is full or already playing.');const player={id:randomUUID(),name:(name||'Player').trim().slice(0,24)||'Player'};room.players.push(player);return player;}
export function leave(room,i){if(i<0||i>=room.players.length)throw Error('Seat not found.');if(room.phase==='lobby'){room.players.splice(i,1);return;}const player=room.players[i];player.name=`${player.name} (bot)`;player.userId=null;player.bot=true;room.botAt=Date.now()+650;}
export function start(room){
  if(room.phase!=='lobby'&&room.phase!=='result')throw Error('Finish the current match before dealing again.');
  const n=count(room);if(room.players.length!==n)throw Error(`${n} players are needed.`);
  const cards=Array.from({length:room.deckCount||1},()=>deck()).flat();
  for(const rank of ['2','4','6','8'])for(const suit of ['C','D','H','S']){
    while(cards.length%n){const index=cards.indexOf(rank+suit);if(index<0)break;cards.splice(index,1);}
  }
  if(cards.length%n)throw Error('Cannot divide the cards equally.');
  shuffle(cards);room.handSize=cards.length/n;room.hands=Array.from({length:n},(_,i)=>cards.slice(i*room.handSize,(i+1)*room.handSize));
  room.round++;room.phase='bidding';room.bid=0;room.bidder=null;room.passes=[];room.waited=[];room.trump=null;room.called=null;room.partners=[];room.partner=null;room.partnerCalls=[];room.trick=[];room.tricks=[];room.captured=[0,0];room.winner=null;room.turn=(room.round-1)%n;
}
export function bid(room,i,value){
  if(room.phase!=='bidding'||room.turn!==i)throw Error('It is not your turn to bid.');
  const n=count(room);
  if(value==='wait'){if(room.waited.includes(i))throw Error('You already used your one wait.');room.waited.push(i);}
  else if(value==='out'){if(i===room.bidder)throw Error('The current highest bidder cannot go out.');if(room.bid===0&&room.passes.length===n-1)throw Error('The last player must bid.');room.passes.push(i);}
  else{const number=Number(value);if(!Number.isInteger(number)||number%5||number<minimumBid(room)||number>totalPoints(room)||number<room.bid+5)throw Error('Bid must increase by 5 and stay within the game point limit.');room.bid=number;room.bidder=i;}
  const active=room.players.map((_,index)=>index).filter(index=>!room.passes.includes(index));
  if(room.bidder!==null&&active.length===1){room.phase='select';room.turn=room.bidder;return;}
  room.turn=(i+1)%n;while(room.passes.includes(room.turn)||room.turn===room.bidder)room.turn=(room.turn+1)%n;
}
function distinctAssignment(candidates,used=new Set(),at=0){if(at===candidates.length)return [];for(const p of candidates[at])if(!used.has(p)){used.add(p);const rest=distinctAssignment(candidates,used,at+1);if(rest)return [p,...rest];used.delete(p);}return null;}
export function select(room,i,trump,called){
  if(room.phase!=='select'||room.bidder!==i)throw Error('Only the bidder can choose.');
  const calls=Array.isArray(called)?called:[called];
  if(!suits.includes(trump)||calls.length!==partnerTarget(room)||new Set(calls).size!==calls.length||calls.some(c=>!deck().includes(c)))throw Error(`Choose a trump suit and ${partnerTarget(room)} different partner cards.`);
  const candidates=calls.map(card=>room.hands.map((hand,p)=>hand.includes(card)?p:-1).filter(p=>p>=0));
  const assignment=distinctAssignment(candidates);
  if(!assignment)throw Error('These calls cannot select different partners. Choose other cards.');
  room.trump=trump;room.called=calls;room.partnerCalls=calls.map((card,index)=>({card,player:(room.deckCount||1)===1?assignment[index]:null}));
  room.partners=(room.deckCount||1)===1?assignment:[];room.partner=room.partners[0]??null;room.phase='playing';room.turn=i;
}
export function legalCards(room,i){const hand=room.hands[i];if(!room.trick.length)return hand;const led=suit(room.trick[0].card);return hand.some(c=>suit(c)===led)?hand.filter(c=>suit(c)===led):hand;}
export function play(room,i,card){
  if(room.phase!=='playing'||room.turn!==i)throw Error('It is not your turn.');if(!legalCards(room,i).includes(card))throw Error('You must follow the led suit.');
  room.hands[i].splice(room.hands[i].indexOf(card),1);room.trick.push({player:i,card});
  for(const call of room.partnerCalls||[])if(call.card===card&&call.player===null&&!partnerIds(room).includes(i)){call.player=i;room.partners.push(i);room.partner=room.partners[0];break;}
  const n=count(room);if(room.trick.length<n){room.turn=(i+1)%n;return;}
  const led=suit(room.trick[0].card);const value=x=>(suit(x.card)===room.trump?100:suit(x.card)===led?0:-100)+ranks.indexOf(rank(x.card));
  const top=room.trick.reduce((a,b)=>value(b)>=value(a)?b:a);room.trickWinner=top.player;room.trickPoints=room.trick.reduce((sum,x)=>sum+points(x.card),0);room.resolveAt=Date.now()+5000;room.phase='resolving';
}
function completePartners(room){
  if(partnerIds(room).length===partnerTarget(room))return;
  const played=room.tricks.flatMap(t=>t.cards).concat(room.trick);
  const candidates=calledCards(room).map(card=>[...new Set(played.filter(x=>x.card===card).map(x=>x.player))]);
  const assignment=distinctAssignment(candidates);if(!assignment)throw Error('Partner calls could not identify distinct players.');
  room.partners=assignment;room.partner=assignment[0];room.partnerCalls.forEach((call,index)=>call.player=assignment[index]);
}
export function resolveTrick(room){
  if(room.phase!=='resolving'||Date.now()<room.resolveAt)throw Error('Trick is still on the table.');
  room.tricks.push({cards:room.trick,winner:room.trickWinner,points:room.trickPoints});room.trick=[];room.turn=room.trickWinner;room.phase='playing';room.resolveAt=null;
  if(room.tricks.length===(room.handSize||13))completePartners(room);
  if(partnerIds(room).length===partnerTarget(room)){room.captured=[0,0];for(const trick of room.tricks)room.captured[side(room,trick.winner)]+=trick.points;}
  if(room.tricks.length===(room.handSize||13)){room.phase='result';room.winner=room.captured[0]>=room.bid?0:1;const award=room.players.map((_,p)=>room.winner===0?(side(room,p)===0?room.bid:0):(side(room,p)===0?-room.bid:room.bid));room.scores.push({round:room.round,bid:room.bid,bidder:room.bidder,partners:[...partnerIds(room)],captured:[...room.captured],winner:room.winner,award});}
}
export function view(room,id){
  const i=room.players.findIndex(p=>p.id===id);if(i<0)throw Error('Unknown player.');
  const calls=calledCards(room);const revealed=room.phase==='result'?partnerIds(room):partnerIds(room).filter(p=>room.trick.some(x=>x.player===p&&calls.includes(x.card))||room.tricks.some(t=>t.cards.some(x=>x.player===p&&calls.includes(x.card))));
  return {code:room.code,players:room.players.map(p=>p.name),playerCount:count(room),deckCount:room.deckCount||1,handSize:room.handSize||13,totalPoints:totalPoints(room),minimumBid:minimumBid(room),partnerCount:room.phase==='lobby'?null:partnerTarget(room),you:i,phase:room.phase,round:room.round,hand:room.hands[i]||[],turn:room.turn,bid:room.bid,bidder:room.bidder,passes:room.passes,waited:room.waited,trump:room.trump,called:calls,partnerCalls:(room.partnerCalls||[]).map(call=>({card:call.card,player:revealed.includes(call.player)?call.player:null})),partners:revealed,partner:revealed[0]??null,trick:room.trick,trickWinner:room.phase==='resolving'?room.trickWinner:null,trickPoints:room.phase==='resolving'?room.trickPoints:null,resolveAt:room.phase==='resolving'?room.resolveAt:null,tricks:room.tricks.map(t=>({cards:t.cards,winner:t.winner,points:t.points})),captured:room.phase==='result'?room.captured:null,scores:room.scores,winner:room.winner,legal:room.phase==='playing'&&room.turn===i?legalCards(room,i):[]};
}
