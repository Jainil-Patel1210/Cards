import test from 'node:test';
import assert from 'node:assert/strict';
import {createKachufulRoom,joinKachuful,startKachuful,bidKachuful,viewKachuful} from './kachuful.js';

const elements=new Map(),appended=[];
const element=()=>({hidden:false,innerHTML:'',textContent:'',open:false,style:{},dataset:{},offsetWidth:1,classList:{add(){},remove(){},toggle(){}},after(){}});
globalThis.document={body:{append(node){appended.push(node);}},createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},querySelector(){return document.getElementById('table');},querySelectorAll(){return [];}};
const {renderKachuful,resetKachuful}=await import('./kachuful-ui.js');
const $=id=>document.getElementById(id);
const helpers={$ ,safe:x=>x,cardHtml:c=>`<span>${c}</span>`,cardText:c=>c,symbols:{S:'♠',H:'♥',D:'♦',C:'♣'},sound(){},teamsButton:element(),leaveButton:element()};

test('Kachuful renders the bidding, hand, full scoreboard, and celebrations',()=>{
  resetKachuful();const room=createKachufulRoom('A');for(const name of ['B','C','D'])joinKachuful(room,name);const id=room.players[0].id;
  renderKachuful(viewKachuful(room,id),helpers);assert.match($('controls').innerHTML,/Deal first hand/);
  startKachuful(room,0);renderKachuful(viewKachuful(room,id),helpers);assert.match($('controls').innerHTML,/How many tricks/);assert.match($('center').innerHTML,/Ka · Spades/);
  assert.equal(($('scores').innerHTML.match(/<tr/g)||[]).length,18);
  for(let i=0;i<4;i++)bidKachuful(room,room.turn,0);
  renderKachuful(viewKachuful(room,id),helpers);assert.match($('center').innerHTML,/HAND 1 \/ 16/);
  room.phase='round_result';room.trickWins=[0,0,0,1];room.scores=[{round:1,bids:[0,0,0,0],trickWins:[0,0,0,1],award:[10,10,10,0]}];
  renderKachuful(viewKachuful(room,id),helpers);assert.match(appended[0].innerHTML,/Exact bids/);assert.match($('scores').innerHTML,/0 \/ <strong>10/);
  room.phase='game_result';room.winner=[0];room.round=16;room.scores=Array.from({length:16},(_,i)=>({round:i+1,bids:[0,0,0,0],trickWins:[0,0,0,1],award:[10,0,0,0]}));
  renderKachuful(viewKachuful(room,id),helpers);assert.match(appended[0].innerHTML,/Kachuful champion/);
});
