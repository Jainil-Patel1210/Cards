import {randomUUID} from 'node:crypto';
import {deck,ranks,suit,rank} from './game.js';

const trumpCycle=['S','D','C','H'];
const handSchedule=[1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1];
const shuffle=cards=>{for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;};
const totalScores=room=>room.scores.reduce((totals,row)=>totals.map((value,i)=>value+row.award[i]),Array(room.playerCount).fill(0));

export function createKachufulRoom(name,withBots=false,playerCount=4,deckCount=playerCount>=7?2:1){
  if(!Number.isInteger(playerCount)||playerCount<3||playerCount>8||deckCount!==(playerCount>=7?2:1))throw Error('Kachuful needs 3–8 players: one deck through six players, two decks for seven or eight.');
  const room={code:randomUUID().slice(0,6).toUpperCase(),game:'kachuful',playerCount,deckCount,players:[],creatorId:null,phase:'lobby',series:1,round:0,handSize:0,trump:null,starter:0,turn:0,bids:[],hands:[],trick:[],tricks:[],trickWins:[],scores:[],winner:[]};
  joinKachuful(room,name);room.creatorId=room.players[0].id;
  if(withBots)for(const botName of ['Mira','Arjun','Tara','Dev','Neha','Ravi','Isha'].slice(0,playerCount-1)){joinKachuful(room,botName);room.players.at(-1).bot=true;}
  return room;
}

export function joinKachuful(room,name){if(room.phase!=='lobby'||room.players.length>=room.playerCount)throw Error('This Kachuful room is full or already playing.');const player={id:randomUUID(),name:(name||'Player').trim().slice(0,24)||'Player'};room.players.push(player);return player;}
export function leaveKachuful(room,i){const player=room.players[i];if(!player)throw Error('Seat not found.');if(room.phase==='lobby'){room.players.splice(i,1);if(room.creatorId===player.id)room.creatorId=room.players[0]?.id||null;return;}player.name=`${player.name} (bot)`;player.bot=true;player.userId=null;if(room.creatorId===player.id)room.creatorId=room.players.find(p=>p.userId)?.id||null;room.botAt=Date.now()+650;}

export function startKachuful(room,i){
  if(room.players[i]?.id!==room.creatorId)throw Error('Only the room creator can deal the next Kachuful hand.');
  if(!['lobby','round_result','game_result'].includes(room.phase))throw Error('Finish the current hand first.');
  if(room.players.length!==room.playerCount)throw Error(`${room.playerCount} players are needed.`);
  if(room.phase==='game_result'){room.series++;room.round=0;room.scores=[];room.winner=[];}
  room.round++;room.handSize=handSchedule[room.round-1];room.trump=trumpCycle[(room.round-1)%4];room.starter=(room.round-1)%room.playerCount;room.turn=room.starter;
  const cards=shuffle(Array.from({length:room.deckCount},()=>deck()).flat());room.hands=Array.from({length:room.playerCount},(_,p)=>cards.slice(p*room.handSize,(p+1)*room.handSize));
  room.bids=Array(room.playerCount).fill(null);room.trickWins=Array(room.playerCount).fill(0);room.trick=[];room.tricks=[];room.phase='bidding';room.resolveAt=null;
}

export function forbiddenBid(room){if(room.bids.filter(x=>x!==null).length!==room.playerCount-1)return null;return room.handSize-room.bids.reduce((sum,x)=>sum+(x??0),0);}
export function bidKachuful(room,i,value){
  if(room.phase!=='bidding'||room.turn!==i)throw Error('It is not your turn to bid.');
  const bid=Number(value);if(!Number.isInteger(bid)||bid<0||bid>room.handSize)throw Error(`Bid from 0 to ${room.handSize} tricks.`);
  if(bid===forbiddenBid(room))throw Error('The last bid cannot make the total equal the number of tricks.');
  room.bids[i]=bid;
  if(room.bids.every(x=>x!==null)){room.phase='playing';room.turn=room.starter;return;}
  room.turn=(i+1)%room.playerCount;
}

export function legalKachuful(room,i){const hand=room.hands[i];if(!room.trick.length)return hand;const led=suit(room.trick[0].card);const matching=hand.filter(c=>suit(c)===led);return matching.length?matching:hand;}

export function playKachuful(room,i,card){
  if(room.phase!=='playing'||room.turn!==i)throw Error('It is not your turn to play.');
  if(!legalKachuful(room,i).includes(card))throw Error('You must follow the led suit.');
  room.hands[i].splice(room.hands[i].indexOf(card),1);room.trick.push({player:i,card});
  if(room.trick.length<room.playerCount){room.turn=(i+1)%room.playerCount;return;}
  const led=suit(room.trick[0].card);const value=x=>(suit(x.card)===room.trump?100:suit(x.card)===led?0:-100)+ranks.indexOf(rank(x.card));
  room.trickWinner=room.trick.reduce((a,b)=>value(b)>=value(a)?b:a).player;
  room.phase='resolving';room.resolveAt=Date.now()+5000;
}

export function resolveKachufulTrick(room){
  if(room.phase!=='resolving'||Date.now()<room.resolveAt)throw Error('The trick is still on the table.');
  room.trickWins[room.trickWinner]++;room.tricks.push({cards:room.trick,winner:room.trickWinner});room.trick=[];room.turn=room.trickWinner;room.phase='playing';room.resolveAt=null;
  if(room.tricks.length!==room.handSize)return;
  const award=room.bids.map((bid,i)=>bid===room.trickWins[i]?10+bid:0);
  room.scores.push({round:room.round,matchKey:(room.series-1)*16+room.round,handSize:room.handSize,trump:room.trump,bids:[...room.bids],trickWins:[...room.trickWins],award});
  room.phase=room.round===16?'game_result':'round_result';
  if(room.phase==='game_result'){const totals=totalScores(room),best=Math.max(...totals);room.winner=totals.map((score,i)=>score===best?i:null).filter(i=>i!==null);}
}

export function viewKachuful(room,id){
  const you=room.players.findIndex(p=>p.id===id);if(you<0)throw Error('Unknown player.');
  return {game:'kachuful',code:room.code,playerCount:room.playerCount,deckCount:room.deckCount,players:room.players.map(p=>p.name),you,creator:room.creatorId===id,phase:room.phase,series:room.series,round:room.round,handSize:room.handSize,trump:room.trump,starter:room.starter,turn:room.turn,bids:room.bids,forbidden:forbiddenBid(room),hand:room.hands[you]||[],legal:room.phase==='playing'&&room.turn===you?legalKachuful(room,you):[],trick:room.trick,trickWinner:room.phase==='resolving'?room.trickWinner:null,resolveAt:room.resolveAt||null,tricks:room.tricks.map(t=>({winner:t.winner})),trickWins:room.trickWins,scores:room.scores,totals:totalScores(room),winner:room.winner};
}
