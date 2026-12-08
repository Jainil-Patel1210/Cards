import test from 'node:test';
import assert from 'node:assert/strict';
import {createKachufulRoom,joinKachuful,startKachuful,bidKachuful,forbiddenBid,legalKachuful,playKachuful,resolveKachufulTrick,viewKachuful} from './kachuful.js';

const make=(n=4,d=n>=7?2:1)=>{const room=createKachufulRoom('P0',false,n,d);for(let i=1;i<n;i++)joinKachuful(room,`P${i}`);return room;};
const finishHand=room=>{while(room.phase==='bidding')bidKachuful(room,room.turn,0);while(room.phase==='playing'||room.phase==='resolving'){if(room.phase==='resolving'){room.resolveAt=Date.now()-1;resolveKachufulTrick(room);}else playKachuful(room,room.turn,legalKachuful(room,room.turn)[0]);}};

test('Kachuful player and deck limits match the eight-card hand',()=>{
  for(const [n,d] of [[3,1],[4,1],[5,1],[6,1],[7,2],[8,2]])assert.equal(make(n,d).playerCount,n);
  for(const [n,d] of [[2,1],[6,2],[7,1],[8,1],[9,2]])assert.throws(()=>createKachufulRoom('A',false,n,d),/Kachuful needs/);
});

test('sixteen hands run 1 to 8 and 8 to 1 with Ka Ch Fu L trump cycle',()=>{
  const room=make(5);const sizes=[1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1],suits=['S','D','C','H'];
  for(let round=1;round<=16;round++){
    startKachuful(room,0);assert.equal(room.round,round);assert.equal(room.handSize,sizes[round-1]);assert.equal(room.trump,suits[(round-1)%4]);assert.equal(room.starter,(round-1)%5);assert.equal(room.turn,room.starter);assert.ok(room.hands.every(h=>h.length===sizes[round-1]));
    finishHand(room);assert.equal(room.scores.length,round);assert.equal(room.scores.at(-1).round,round);
  }
  assert.equal(room.phase,'game_result');assert.equal(room.winner.length>=1,true);
  assert.deepEqual(room.scores.map(r=>r.handSize),sizes);
  startKachuful(room,0);assert.equal(room.series,2);assert.equal(room.scores.length,0);assert.equal(room.round,1);
});

test('the last bidder cannot make the bid sum equal the hand size',()=>{
  const room=make(5);startKachuful(room,0);room.handSize=4;room.bids=[1,0,2,0,null];room.turn=4;
  assert.equal(forbiddenBid(room),1);assert.throws(()=>bidKachuful(room,4,1),/cannot make the total/);bidKachuful(room,4,0);assert.equal(room.phase,'playing');assert.equal(room.turn,room.starter);
});

test('a successful zero bid scores ten, successful two scores twelve, misses score zero',()=>{
  const room=make(3);startKachuful(room,0);room.phase='resolving';room.handSize=2;room.bids=[2,1,0];room.tricks=[{cards:[],winner:0}];room.trickWins=[1,0,0];room.trick=[{player:0,card:'AS'}];room.trickWinner=0;room.resolveAt=Date.now()-1;
  resolveKachufulTrick(room);assert.deepEqual(room.trickWins,[2,0,0]);assert.deepEqual(room.scores[0].award,[12,0,10]);assert.deepEqual(viewKachuful(room,room.players[0].id).totals,[12,0,10]);
});

test('players follow suit and later identical trump wins with two decks',()=>{
  const room=make(7,2);startKachuful(room,0);room.phase='playing';room.trump='S';room.hands=[['2H'],['3H','AS'],['AH'],['AS'],['AS'],['5H'],['6H']];room.turn=0;
  playKachuful(room,0,'2H');assert.deepEqual(legalKachuful(room,1),['3H']);assert.throws(()=>playKachuful(room,1,'AS'),/follow/);
  playKachuful(room,1,'3H');playKachuful(room,2,'AH');playKachuful(room,3,'AS');playKachuful(room,4,'AS');playKachuful(room,5,'5H');playKachuful(room,6,'6H');assert.equal(room.trickWinner,4);
});
