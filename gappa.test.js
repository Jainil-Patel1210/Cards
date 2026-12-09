import test from 'node:test';
import assert from 'node:assert/strict';
import {createGappaRoom,joinGappa,startGappa,playGappa,passGappa,challengeGappa,advanceGappa,viewGappa,cardRank} from './gappa.js';

const make=(n=4)=>{const r=createGappaRoom('P0',false,n,n>=6?2:1);for(let i=1;i<n;i++)joinGappa(r,`P${i}`);startGappa(r,0);return r;};
test('Gappa uses one deck up to five players and two for six to eight',()=>{
  for(const n of [2,3,4,5,6,7,8]){const r=make(n);assert.equal(r.hands.flat().length,n>=6?104:52);assert.ok(Math.max(...r.hands.map(h=>h.length))-Math.min(...r.hands.map(h=>h.length))<=1);}
  assert.throws(()=>createGappaRoom('P',false,6,1),/one deck/);
});
test('played order is kept, cards remain hidden and cannot be selected twice',()=>{
  const r=make(),i=r.turn,hand=r.hands[i].slice(0,3),claim=cardRank(hand[0]);
  assert.throws(()=>playGappa(r,i,[hand[0],hand[0]],claim),/different/);
  playGappa(r,i,[hand[2],hand[0],hand[1]],claim);
  assert.deepEqual(r.batches[0].cards,[hand[2],hand[0],hand[1]]);
  const v=viewGappa(r,r.players[r.turn].id);assert.equal(v.batches[0].cards[0].face,null);assert.equal(v.pileCount,3);
  assert.throws(()=>playGappa(r,r.turn,[r.hands[r.turn][0]],'K'===claim?'Q':'K'),/current pile rank/);
});
test('challenge chooses latest batch only and the wrong side picks up the whole pile',()=>{
  for(const caught of [true,false]){
    const r=make(),first=r.turn,second=(first-1+r.playerCount)%r.playerCount,card=r.hands[second][0],claim=caught?(cardRank(card)==='A'?'K':'A'):cardRank(card),firstCard=r.hands[first][0];playGappa(r,first,[firstCard],claim);
    playGappa(r,second,[card],claim);const challenger=r.turn;
    assert.throws(()=>challengeGappa(r,challenger,1),/most recent/);
    challengeGappa(r,challenger,0);assert.equal(r.event.caught,caught);
    const loser=caught?second:challenger,before=r.hands[loser].length;
    r.resolveAt=Date.now()-1;advanceGappa(r);assert.equal(r.hands[loser].length,before+2);assert.equal(r.pile.length,0);
  }
});
test('all players passing discards pile, returns lead to last player and crowns first finish',()=>{
  const r=make(3),first=r.turn;const cards=r.hands[first].slice();
  // Exercise finishing with a one-card hand while retaining the other dealt cards.
  r.hands[first]=[cards[0]];playGappa(r,first,[cards[0]],cardRank(cards[0]));
  for(let x=0;x<3;x++)passGappa(r,r.turn);
  assert.equal(r.pile.length,0);assert.equal(r.finished[0],first);assert.equal(r.turn,(first-1+3)%3);
});
test('turns and passes move anticlockwise, including after a skipped finished seat',()=>{
  const r=make(5),first=r.turn;
  playGappa(r,first,[r.hands[first][0]],'A');
  assert.equal(r.turn,(first-1+5)%5);
  const second=r.turn;passGappa(r,second);assert.equal(r.turn,(second-1+5)%5);
  r.finished=[(r.turn-1+5)%5];
  const third=r.turn;passGappa(r,third);assert.equal(r.turn,(third-2+5)%5);
});
test('complete games reach a crown and a last-place result across table sizes',()=>{
  for(const n of [2,3,4,5,6,7,8]){
    const r=make(n);
    for(let moves=0;r.phase!=='result'&&moves<3000;moves++){
      const i=r.turn,matching=r.hands[i].filter(c=>cardRank(c)===(r.claim||cardRank(r.hands[i][0]))).slice(0,15);
      if(matching.length)playGappa(r,i,matching,r.claim||cardRank(matching[0]));else passGappa(r,i);
    }
    assert.equal(r.phase,'result',`unfinished ${n}-player game`);
    assert.equal(new Set(r.finished).size,n);
    assert.equal(r.scores.length,1);
  }
});
