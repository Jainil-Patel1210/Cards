import test from 'node:test';
import assert from 'node:assert/strict';
import {deck} from './game.js';
import {createMindiRoom,joinMindi,startMindi,advanceMindi,draftMindi,hideMindi,askMindi,playMindi,legalMindi,resolveMindiTrick,viewMindi} from './mindi.js';

function ready(n=4,d=1,mode='bandh'){
  const room=createMindiRoom('P0',false,n,d,mode);for(let i=1;i<n;i++)joinMindi(room,`P${i}`);
  startMindi(room,0);assert.equal(room.phase,'toss');room.resolveAt=Date.now()-1;advanceMindi(room);assert.equal(room.phase,'draft');
  while(room.phase==='draft'){const captain=room.teams[room.draftTeam][0],i=room.players.findIndex(p=>p.id===captain),pick=room.players.find(p=>!room.teams.flat().includes(p.id));draftMindi(room,i,pick.id);}
  for(let i=0;i<n;i++)assert.ok(room.teams[i%2].includes(room.players[i].id));
  return room;
}

test('Mindi allows 4, 6, or 8 players with valid deck choices',()=>{
  for(const [n,d] of [[4,1],[6,1],[6,2],[8,2]])assert.equal(createMindiRoom('A',false,n,d).playerCount,n);
  for(const [n,d] of [[4,2],[5,1],[7,2],[8,1]])assert.throws(()=>createMindiRoom('A',false,n,d),/Choose 4, 6, or 8/);
});

test('toss winner picks first and teams sit alternately',()=>{
  const room=ready(8,2,'cut');assert.equal(room.phase,'playing');assert.equal(room.players[room.dealer].id!==room.tossWinner,true);assert.equal(room.hider,(room.dealer+1)%8);
  assert.equal(room.teams[0][0],room.tossWinner);assert.equal(room.teams[0].length,4);assert.equal(room.teams[1].length,4);
});

test('the next dealer is from the previous losing team',()=>{
  const room=ready(6,1,'cut'),creator=room.players.findIndex(p=>p.id===room.creatorId);room.phase='result';room.winnerBeforeDeal=0;startMindi(room,creator);assert.equal(room.dealer%2,1);assert.equal(room.hider%2,0);
});

test('Mindi deals equally and preserves every ten',()=>{
  for(const [n,d,size,removed] of [[4,1,13,[]],[6,1,8,['2C','2D','2H','2S']],[6,2,17,['2C','2C']],[8,2,13,[]]]){
    const room=ready(n,d,'cut'),all=room.hands.flat();assert.ok(room.hands.every(h=>h.length===size));assert.equal(all.filter(c=>c.startsWith('10')).length,4*d);
    const missing=Array.from({length:d},()=>deck()).flat();for(const card of all)missing.splice(missing.indexOf(card),1);assert.deepEqual(missing.sort(),removed.sort());
  }
});

test('Bandh Sir hides a random-order face-down choice and reveals on request',()=>{
  const room=ready();assert.equal(room.phase,'hide');const h=room.hider,id=room.players[h].id;
  assert.equal(viewMindi(room,id).hand.length,0);assert.equal(viewMindi(room,id).hiddenChoices.length,13);
  hideMindi(room,h,0);assert.equal(room.hands[h].length,12);assert.equal(viewMindi(room,id).hand.length,12);assert.equal(viewMindi(room,id).hiddenCardVisible,true);
  room.hider=0;room.hiddenCard='2S';room.hands=[['3C'],['4C','AS'],['5D'],['6D']];room.turn=1;room.trick=[{player:0,card:'2H'}];
  askMindi(room,1);assert.equal(room.trump,'S');assert.equal(room.trumpRevealed,true);assert.deepEqual(legalMindi(room,1),['AS']);assert.throws(()=>playMindi(room,1,'4C'),/Follow/);playMindi(room,1,'AS');
});

test('Bandh Sir automatically reveals before the holder must play the hidden last card',()=>{
  const room=ready();hideMindi(room,room.hider,0);const h=room.hider,hidden=room.hiddenCard;room.hands[h]=[];room.turn=h;room.trick=[];
  playMindi(room,h,hidden);assert.equal(room.trumpRevealed,true);assert.equal(room.trump,hidden.at(-1));
});

test('Cut Sir uses the first off-suit play as trump',()=>{
  const room=ready(4,1,'cut');room.hands=[['2H'],['3S'],['4C'],['5D']];room.turn=0;playMindi(room,0,'2H');assert.equal(room.trump,null);playMindi(room,1,'3S');assert.equal(room.trump,'S');playMindi(room,2,'4C');playMindi(room,3,'5D');assert.equal(room.trickWinner,1);
});

test('full Mindi hands finish for every table and trump mode',()=>{
  for(let repeat=0;repeat<8;repeat++)for(const [n,d,mode] of [[4,1,'bandh'],[4,1,'cut'],[6,1,'bandh'],[6,2,'cut'],[8,2,'bandh']]){
    const room=ready(n,d,mode);if(mode==='bandh')hideMindi(room,room.hider,0);
    let moves=0;while(room.phase!=='result'){
      if(room.phase==='resolving'){room.resolveAt=Date.now()-1;resolveMindiTrick(room);}
      else{const cards=legalMindi(room,room.turn);assert.ok(cards.length,`No legal card for ${n} players, ${mode}`);playMindi(room,room.turn,cards[0]);}
      if(++moves>500)throw Error('Mindi hand did not finish.');
    }
    assert.equal(room.tricks.length,room.handSize);assert.equal(room.mindis[0].length+room.mindis[1].length,4*d);assert.equal(room.tricksWon[0]+room.tricksWon[1],room.handSize);assert.equal(room.scores.length,1);
  }
});

test('equal tens use tricks as tiebreaker; all tens give opponents coats',()=>{
  const room=ready(6,1,'cut');room.phase='resolving';room.tricks=Array.from({length:room.handSize-1},()=>({cards:[],winner:0,mindis:[]}));room.trick=[{player:0,card:'2C'}];room.trickWinner=0;room.trickMindis=[];room.resolveAt=Date.now()-1;room.mindis=[['10C','10D'],['10H','10S']];room.tricksWon=[3,4];resolveMindiTrick(room);assert.equal(room.winner,null);
  const kot=ready(4,1,'cut');kot.phase='resolving';kot.tricks=Array.from({length:kot.handSize-1},()=>({cards:[],winner:0,mindis:[]}));kot.trick=[{player:0,card:'2C'}];kot.trickWinner=0;kot.trickMindis=[];kot.resolveAt=Date.now()-1;kot.mindis=[['10C','10D','10H','10S'],[]];kot.tricksWon=[7,5];resolveMindiTrick(kot);assert.equal(kot.kot,true);assert.equal(kot.coats[kot.players[1].id],1);assert.equal(kot.coats[kot.players[3].id],1);
});
