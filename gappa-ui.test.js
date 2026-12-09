import test from 'node:test';
import assert from 'node:assert/strict';
import {createGappaRoom,joinGappa,startGappa,playGappa,challengeGappa,viewGappa} from './gappa.js';

const elements=new Map(),appended=[];
const element=()=>({hidden:false,innerHTML:'',textContent:'',style:{setProperty(){}},dataset:{},classList:{add(){},remove(){}},after(){}});
globalThis.document={body:{append(node){appended.push(node);}},createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},querySelector(){return document.getElementById('table');},querySelectorAll(){return [];}};
const {renderGappa,handleGappaClick,resetGappa,gappaAnnouncement}=await import('./gappa-ui.js');
const $=id=>document.getElementById(id);
const helpers={$ ,safe:x=>x,cardHtml:c=>`<span class="card">${c}</span>`,sound(){},action(){},leaveButton:element(),teamsButton:element()};

test('Gappa shows lobby, hidden card batches, challenge controls, and a revealed card',()=>{
  resetGappa();const room=createGappaRoom('A');for(const name of ['B','C','D'])joinGappa(room,name);const id=room.players[0].id;
  renderGappa(viewGappa(room,id),helpers);assert.match($('controls').innerHTML,/Shuffle & deal/);
  startGappa(room,0);const lead=room.turn;playGappa(room,lead,[room.hands[lead][0]],'A');
  const nextId=room.players[room.turn].id;renderGappa(viewGappa(room,nextId),helpers);
  assert.match($('trick').innerHTML,/gappaBack/);assert.doesNotMatch($('trick').innerHTML,/<span class="card">/);
  assert.match($('controls').innerHTML,/Challenge/);
  challengeGappa(room,room.turn,0);renderGappa(viewGappa(room,nextId),helpers);
  assert.match($('trick').innerHTML,/revealed/);assert.match($('controls').innerHTML,/takes the pile/);
});
test('choosing cards and their positions requires a final play confirmation',()=>{
  resetGappa();const room=createGappaRoom('A');for(const name of ['B','C','D'])joinGappa(room,name);startGappa(room,0);
  const s=viewGappa(room,room.players[room.turn].id),calls=[];
  const h={...helpers,action:(path,data)=>calls.push({path,data})},render=()=>renderGappa(s,h);
  const click=(id,dataset={})=>handleGappaClick({target:{closest:()=>({id,dataset})}},s,{$,action:h.action,render});
  render();click('',{gappaCard:s.hand[0]});click('',{gappaCard:s.hand[1]});
  assert.match($('controls').innerHTML,/Play 2 cards/);
  click('gappaPrepare');assert.match($('controls').innerHTML,/Make my own order/);
  click('gappaOwn');assert.match($('controls').innerHTML,/Confirm & play 2 cards/);
  click('',{shift:'0',direction:'1'});assert.equal(calls.length,0);
  click('gappaConfirmPlay');assert.deepEqual(calls,[{path:'gappaPlay',data:{cards:[s.hand[1],s.hand[0]],claim:'A'}}]);
});
test('card calls use playful English even when a basic Gujarati voice is installed',()=>{
  const voices=[{lang:'gu-IN',name:'Gujarati voice'},{lang:'en-IN',name:'English India'}];
  const call=gappaAnnouncement(5,'A',voices);
  assert.match(call.text,/five aces/i);assert.match(call.text,/Trust me|No peeking|Totally genuine|Nothing suspicious/i);
  assert.equal(call.lang,'en-IN');assert.equal(call.voice,voices[1]);
  assert.match(gappaAnnouncement(1,'6',voices).text,/one six\./i);
});
test('the most recent batch is labeled and shown before older batches',()=>{
  resetGappa();const r=createGappaRoom('A');for(const name of ['B','C','D'])joinGappa(r,name);startGappa(r,0);
  const first=r.turn;playGappa(r,first,[r.hands[first][0]],'A');const second=r.turn;playGappa(r,second,[r.hands[second][0]],'A');
  renderGappa(viewGappa(r,r.players[r.turn].id),helpers);
  const html=$('trick').innerHTML;
  assert.ok(html.indexOf('LATEST PLAY')<html.indexOf('class="gappaBatch older'));
  assert.match(html,new RegExp(`LATEST PLAY[\\s\\S]*${r.players[second].name}`));
});
