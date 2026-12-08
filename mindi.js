import {randomUUID} from 'node:crypto';
import {deck,points,rank,ranks,suit} from './game.js';

const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
const random=list=>list[Math.floor(Math.random()*list.length)];
const team=i=>i%2;
const playerIndex=(room,id)=>room.players.findIndex(p=>p.id===id);
const requiredCards=room=>room.deckCount*52-(room.deckCount*52)%room.playerCount;

export function createMindiRoom(name,withBots=false,playerCount=4,deckCount=1,mode='bandh'){
  if(![4,6,8].includes(playerCount)||![1,2].includes(deckCount)||(playerCount===4&&deckCount!==1)||(playerCount===8&&deckCount!==2)||!['bandh','cut'].includes(mode))throw Error('Choose 4, 6, or 8 players and a valid Mindi setup.');
  const room={code:randomUUID().slice(0,6).toUpperCase(),game:'mindi',mode,playerCount,deckCount,players:[],phase:'lobby',round:0,scores:[],tricks:[],trick:[],hands:[],mindis:[[],[]],tricksWon:[0,0],coats:{},winner:null,trump:null,trumpRevealed:false};
  joinMindi(room,name);room.creatorId=room.players[0].id;
  if(withBots)for(const botName of ['Mira','Arjun','Tara','Dev','Neha','Ravi','Isha'].slice(0,playerCount-1)){joinMindi(room,botName);room.players.at(-1).bot=true;}
  return room;
}

export function joinMindi(room,name){if(room.phase!=='lobby'||room.players.length>=room.playerCount)throw Error('This Mindi room is full or already playing.');const p={id:randomUUID(),name:(name||'Player').trim().slice(0,24)||'Player'};room.players.push(p);room.coats[p.id]=0;return p;}
export function leaveMindi(room,i){const p=room.players[i];if(!p)throw Error('Seat not found.');if(room.phase==='lobby'){room.players.splice(i,1);if(room.creatorId===p.id)room.creatorId=room.players[0]?.id||null;delete room.coats[p.id];return;}p.name=`${p.name} (bot)`;p.bot=true;p.userId=null;if(room.creatorId===p.id)room.creatorId=room.players.find(x=>x.userId)?.id||null;room.botAt=Date.now()+650;}

export function startMindi(room,i){
  if(room.players[i]?.id!==room.creatorId)throw Error('Only the room creator can start Mindi.');
  if(room.phase==='lobby'){
    if(room.players.length!==room.playerCount)throw Error(`${room.playerCount} players are needed.`);
    const captains=shuffle(room.players.map(p=>p.id)).slice(0,2);const winner=random(captains);
    room.captains=captains;room.tossWinner=winner;room.teams=[[winner],[captains.find(id=>id!==winner)]];room.draftTeam=0;room.phase='toss';room.resolveAt=Date.now()+3200;
    return;
  }
  if(room.phase!=='result')throw Error('Finish the current Mindi hand first.');
  dealMindi(room);
}

export function advanceMindi(room){
  if(room.phase==='toss'&&Date.now()>=room.resolveAt){room.phase='draft';room.resolveAt=null;return true;}
  if(room.phase==='resolving'&&Date.now()>=room.resolveAt){resolveMindiTrick(room);return true;}
  return false;
}

export function draftMindi(room,i,pickId){
  if(room.phase!=='draft')throw Error('Teams are not being chosen now.');
  const captainId=room.teams[room.draftTeam][0];if(room.players[i]?.id!==captainId)throw Error('It is the other captain’s turn.');
  const picked=room.teams.flat();const p=room.players.find(x=>x.id===pickId);
  if(!p||picked.includes(p.id))throw Error('Choose an available player.');
  room.teams[room.draftTeam].push(p.id);
  if(room.teams.flat().length===room.playerCount){
    room.players=Array.from({length:room.playerCount},(_,seat)=>room.teams[seat%2][Math.floor(seat/2)]).map(id=>room.players.find(p=>p.id===id));
    dealMindi(room);return;
  }
  room.draftTeam=1-room.draftTeam;
}

function dealMindi(room){
  const cards=Array.from({length:room.deckCount},()=>deck()).flat();
  for(const r of ['2','4','6','8'])for(const s of ['C','D','H','S'])while(cards.length>requiredCards(room)){const at=cards.indexOf(r+s);if(at<0)break;cards.splice(at,1);}
  if(cards.length%room.playerCount)throw Error('Cannot divide Mindi cards equally.');
  shuffle(cards);room.handSize=cards.length/room.playerCount;room.hands=Array.from({length:room.playerCount},(_,i)=>cards.slice(i*room.handSize,(i+1)*room.handSize));
  room.round++;room.phase=room.mode==='bandh'?'hide':'playing';room.trump=null;room.trumpRevealed=false;room.hiddenCard=null;room.hiddenOrder=room.mode==='bandh'?shuffle(Array.from({length:room.handSize},(_,i)=>i)):[];
  room.trick=[];room.tricks=[];room.tricksWon=[0,0];room.mindis=[[],[]];room.winner=null;room.kot=false;room.resolveAt=null;room.mustTrumpPlayer=null;
  const losingTeam=room.round===1?1:room.winnerBeforeDeal===null?1:1-room.winnerBeforeDeal;
  room.dealer=random(room.players.map((_,i)=>i).filter(i=>team(i)===losingTeam));room.hider=(room.dealer+1)%room.playerCount;room.turn=room.hider;
}

export function hideMindi(room,i,position){
  if(room.phase!=='hide'||i!==room.hider)throw Error('Only the trump holder can hide a card.');
  const n=Number(position);if(!Number.isInteger(n)||n<0||n>=room.hiddenOrder.length)throw Error('Choose one face-down card.');
  room.hiddenCard=room.hands[i].splice(room.hiddenOrder[n],1)[0];room.hiddenOrder=[];room.phase='playing';
}

export function revealMindi(room){
  if(room.mode!=='bandh'||room.trumpRevealed||!room.hiddenCard)throw Error('There is no hidden trump card to reveal.');
  room.trump=suit(room.hiddenCard);room.trumpRevealed=true;room.hands[room.hider].push(room.hiddenCard);room.hiddenCard=null;
}

export function askMindi(room,i){
  if(room.phase!=='playing'||room.mode!=='bandh'||room.trumpRevealed||room.turn!==i||!room.trick.length)throw Error('You cannot ask for trump now.');
  const led=suit(room.trick[0].card);if(room.hands[i].some(c=>suit(c)===led))throw Error('You must follow suit while you have it.');
  revealMindi(room);room.mustTrumpPlayer=i;
}

export function legalMindi(room,i){
  const hand=room.hands[i];if(!room.trick.length)return hand;
  const led=suit(room.trick[0].card);const matching=hand.filter(c=>suit(c)===led);
  if(room.mustTrumpPlayer===i){const trumps=hand.filter(c=>suit(c)===room.trump);return trumps.length?trumps:hand;}
  return matching.length?matching:hand;
}
function ensureLastCard(room){if(room.mode==='bandh'&&!room.trumpRevealed&&room.turn===room.hider&&room.hands[room.hider].length===0)revealMindi(room);}

export function playMindi(room,i,card){
  if(room.phase!=='playing'||room.turn!==i)throw Error('It is not your turn.');
  ensureLastCard(room);
  if(!legalMindi(room,i).includes(card))throw Error('Follow the led suit or play a required trump.');
  if(room.mode==='cut'&&!room.trump&&room.trick.length&&suit(card)!==suit(room.trick[0].card))room.trump=suit(card);
  room.hands[i].splice(room.hands[i].indexOf(card),1);room.trick.push({player:i,card});room.mustTrumpPlayer=null;
  if(room.trick.length<room.playerCount){room.turn=(i+1)%room.playerCount;ensureLastCard(room);return;}
  const led=suit(room.trick[0].card);const value=x=>(room.trump&&suit(x.card)===room.trump?100:suit(x.card)===led?0:-100)+ranks.indexOf(rank(x.card));
  room.trickWinner=room.trick.reduce((a,b)=>value(b)>=value(a)?b:a).player;
  room.trickMindis=room.trick.filter(x=>rank(x.card)==='10').map(x=>x.card);room.phase='resolving';room.resolveAt=Date.now()+5000;
}

export function resolveMindiTrick(room){
  if(room.phase!=='resolving'||Date.now()<room.resolveAt)throw Error('The trick is still on the table.');
  const winningTeam=team(room.trickWinner);room.tricksWon[winningTeam]++;room.mindis[winningTeam].push(...room.trickMindis);room.tricks.push({cards:room.trick,winner:room.trickWinner,mindis:room.trickMindis});room.trick=[];room.turn=room.trickWinner;room.phase='playing';room.resolveAt=null;ensureLastCard(room);
  if(room.tricks.length!==room.handSize)return;
  const a=room.mindis[0].length,b=room.mindis[1].length;
  room.winner=a===b?(room.tricksWon[0]===room.tricksWon[1]?null:room.tricksWon[0]>room.tricksWon[1]?0:1):a>b?0:1;
  room.winnerBeforeDeal=room.winner;room.kot=room.winner!==null&&room.mindis[room.winner].length===room.deckCount*4;
  if(room.kot)for(let i=0;i<room.playerCount;i++)if(team(i)!==room.winner)room.coats[room.players[i].id]=(room.coats[room.players[i].id]||0)+1;
  room.phase='result';room.scores.push({round:room.round,winner:room.winner,kot:room.kot,mindis:room.mindis.map(x=>[...x]),tricksWon:[...room.tricksWon],award:room.players.map((_,i)=>room.winner===team(i)?1:0)});
}

export function viewMindi(room,id){
  const you=playerIndex(room,id);if(you<0)throw Error('Unknown player.');
  const picked=room.teams?.flat()||[];const draftCaptain=room.phase==='draft'?room.teams[room.draftTeam][0]:null;
  return {game:'mindi',mode:room.mode,code:room.code,playerCount:room.playerCount,deckCount:room.deckCount,players:room.players.map(p=>p.name),playerIds:room.players.map(p=>p.id),you,creator:room.creatorId===id,phase:room.phase,round:room.round,handSize:room.handSize||null,hand:room.phase==='hide'&&you===room.hider?[]:room.hands[you]||[],hiddenChoices:room.phase==='hide'&&you===room.hider?room.hiddenOrder.map((_,i)=>i):[],hiddenCardVisible:room.mode==='bandh'&&!room.trumpRevealed&&!!room.hiddenCard,turn:room.turn,dealer:room.dealer??null,hider:room.hider??null,captains:room.captains||[],tossWinner:room.tossWinner||null,draftCaptain,draftChoices:room.players.filter(p=>!picked.includes(p.id)).map(p=>({id:p.id,name:p.name})),teams:room.teams||[],trump:room.trump,trumpRevealed:room.trumpRevealed,trick:room.trick,trickWinner:room.phase==='resolving'?room.trickWinner:null,trickMindis:room.phase==='resolving'?room.trickMindis:[],tricks:room.tricks.map(t=>({winner:t.winner,mindis:t.mindis})),mindis:room.mindis,tricksWon:room.tricksWon,coats:room.players.map(p=>room.coats[p.id]||0),winner:room.winner,kot:!!room.kot,scores:room.scores,legal:room.phase==='playing'&&room.turn===you?legalMindi(room,you):[],canAsk:room.phase==='playing'&&room.mode==='bandh'&&!room.trumpRevealed&&room.turn===you&&room.trick.length>0&&!room.hands[you].some(c=>suit(c)===suit(room.trick[0].card)),mustTrump:room.mustTrumpPlayer===you,resolveAt:room.resolveAt||null};
}
