import {randomUUID} from 'node:crypto';
import {deck} from './game.js';

const shuffle=cards=>{for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;};
export const cardFace=id=>id.split('#')[0];
export const cardRank=id=>cardFace(id).slice(0,-1);
const next=(room,i)=>{for(let step=1;step<=room.playerCount;step++){const p=(i-step+room.playerCount)%room.playerCount;if(!room.finished.includes(p))return p;}return i;};
const active=room=>room.players.map((_,i)=>i).filter(i=>!room.finished.includes(i));
const checkTurn=(room,i)=>{if(room.phase!=='playing'||room.turn!==i||room.finished.includes(i))throw Error('It is not your turn.');};
const finish=(room,i)=>{if(room.hands[i].length===0&&!room.finished.includes(i))room.finished.push(i);if(room.finished.length===room.playerCount-1){room.finished.push(active(room)[0]);room.phase='result';room.turn=null;room.scores.push({round:room.round,order:[...room.finished]});}};
const finalizeEmpty=(room,preferred)=>{finish(room,preferred);if(room.phase==='result')return;for(const i of active(room)){if(room.hands[i].length===0)finish(room,i);if(room.phase==='result')return;}};

export function createGappaRoom(name,withBots=false,playerCount=4,deckCount=playerCount>=6?2:1){
  if(!Number.isInteger(playerCount)||playerCount<2||playerCount>8||deckCount!==(playerCount>=6?2:1))throw Error('Gappa needs 2–8 players: one deck for up to five, two decks for six to eight.');
  const room={code:randomUUID().slice(0,6).toUpperCase(),game:'gappa',playerCount,deckCount,players:[],creatorId:null,phase:'lobby',round:0,turn:0,hands:[],pile:[],batches:[],claim:null,passes:0,finished:[],scores:[],event:null};
  joinGappa(room,name);room.creatorId=room.players[0].id;
  if(withBots)for(const botName of ['Mira','Arjun','Tara','Dev','Neha','Ravi','Isha'].slice(0,playerCount-1)){joinGappa(room,botName);room.players.at(-1).bot=true;}
  return room;
}
export function joinGappa(room,name){if(room.phase!=='lobby'||room.players.length>=room.playerCount)throw Error('This Gappa room is full or already playing.');const p={id:randomUUID(),name:(name||'Player').trim().slice(0,24)||'Player'};room.players.push(p);return p;}
export function leaveGappa(room,i){const p=room.players[i];if(!p)throw Error('Seat not found.');if(room.phase==='lobby'){room.players.splice(i,1);if(room.creatorId===p.id)room.creatorId=room.players[0]?.id||null;return;}p.name=`${p.name} (bot)`;p.bot=true;p.userId=null;if(room.creatorId===p.id)room.creatorId=room.players.find(x=>x.userId)?.id||null;room.botAt=Date.now()+650;}
export function startGappa(room,i){
  if(room.players[i]?.id!==room.creatorId)throw Error('Only the room creator can start Gappa.');
  if(!['lobby','result'].includes(room.phase))throw Error('Finish the current game first.');
  if(room.players.length!==room.playerCount)throw Error(`${room.playerCount} players are needed.`);
  room.round++;const cards=shuffle(Array.from({length:room.deckCount},()=>deck()).flat().map((c,i)=>`${c}#${i}`));
  room.hands=Array.from({length:room.playerCount},()=>[]);cards.forEach((c,i)=>room.hands[i%room.playerCount].push(c));
  room.turn=Math.floor(Math.random()*room.playerCount);room.phase='playing';room.pile=[];room.batches=[];room.claim=null;room.passes=0;room.finished=[];room.event={type:'deal',at:Date.now()};room.resolveAt=null;
}
export function playGappa(room,i,cards,claim){
  checkTurn(room,i);
  if(!Array.isArray(cards)||cards.length<1||cards.length>15||cards.some(c=>typeof c!=='string')||new Set(cards).size!==cards.length)throw Error('Select 1 to 15 different cards.');
  if(cards.some(c=>!room.hands[i].includes(c)))throw Error('One or more selected cards are not in your hand.');
  if(!['A','2','3','4','5','6','7','8','9','10','J','Q','K'].includes(claim)||room.claim&&claim!==room.claim)throw Error('Call the current pile rank.');
  room.hands[i]=room.hands[i].filter(c=>!cards.includes(c));
  room.claim=claim;room.pile.push(...cards);room.batches.push({player:i,cards:[...cards],claim});room.passes=0;room.turn=next(room,i);room.event={type:'play',player:i,count:cards.length,claim,at:Date.now()};
}
export function passGappa(room,i){
  checkTurn(room,i);if(!room.pile.length)throw Error('Play cards to start a new pile.');
  room.passes++;room.event={type:'pass',player:i,at:Date.now()};
  if(room.passes>=active(room).length){const last=room.batches.at(-1).player;room.pile=[];room.batches=[];room.claim=null;room.passes=0;room.event={type:'discard',player:last,at:Date.now()};finalizeEmpty(room,last);if(room.phase==='playing')room.turn=room.finished.includes(last)?next(room,last):last;}
  else room.turn=next(room,i);
}
export function challengeGappa(room,i,position){
  checkTurn(room,i);const last=room.batches.at(-1);if(!last||last.player===i)throw Error('There is no other player to challenge.');
  if(!Number.isInteger(position)||position<0||position>=last.cards.length)throw Error('Choose one card from the most recent play.');
  const card=last.cards[position];
  const caught=cardRank(card)!==room.claim,loser=caught?last.player:i,winner=caught?i:last.player;
  room.phase='resolving';room.resolveAt=Date.now()+3500;room.event={type:'challenge',challenger:i,player:last.player,card,position,caught,loser,winner,count:room.pile.length,at:Date.now()};
}
export function advanceGappa(room){
  if(room.phase!=='resolving'||Date.now()<room.resolveAt)return false;
  const {loser,winner}=room.event;room.hands[loser].push(...room.pile);room.pile=[];room.batches=[];room.claim=null;room.passes=0;room.resolveAt=null;room.phase='playing';room.turn=winner;
  finalizeEmpty(room,winner);if(room.phase==='playing'&&room.finished.includes(winner))room.turn=next(room,winner);
  return true;
}
export function viewGappa(room,id){
  const you=room.players.findIndex(p=>p.id===id);if(you<0)throw Error('Unknown player.');
  return {game:'gappa',code:room.code,playerCount:room.playerCount,deckCount:room.deckCount,players:room.players.map(p=>p.name),you,creator:room.creatorId===id,phase:room.phase,round:room.round,turn:room.turn,hand:room.hands[you]||[],counts:room.hands.map(h=>h.length),pileCount:room.pile.length,claim:room.claim,passes:room.passes,finished:room.finished,batches:room.batches.map((b,index)=>({player:b.player,count:b.cards.length,claim:b.claim,index,cards:b.cards.map((id,position)=>({face:room.phase==='resolving'&&id===room.event.card?cardFace(id):null,position}))})),event:room.event,resolveAt:room.resolveAt,scores:room.scores};
}
