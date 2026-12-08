import test from 'node:test';
import assert from 'node:assert/strict';
import {createMindiRoom,joinMindi,startMindi,advanceMindi,draftMindi,viewMindi} from './mindi.js';

const elements=new Map(),appended=[];
const element=()=>({hidden:false,innerHTML:'',textContent:'',open:false,style:{},dataset:{},offsetWidth:1,classList:{add(){},remove(){},toggle(){}},after(){}});
globalThis.document={body:{append(node){appended.push(node);}},createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},querySelector(){return document.getElementById('table');},querySelectorAll(){return [];}};
const {renderMindi,resetMindi}=await import('./mindi-ui.js');
const $=id=>document.getElementById(id);
const helpers={$ ,safe:x=>x,cardHtml:c=>`<span>${c}</span>`,cardText:c=>c,symbols:{S:'♠',H:'♥',D:'♦',C:'♣'},action(){},sound(){},teamsButton:element(),teamsDialog:element(),leaveButton:element()};

test('Mindi renders lobby, toss, draft, hidden card, and result screens',()=>{
  resetMindi();const room=createMindiRoom('A',false,4,1,'bandh');for(const name of ['B','C','D'])joinMindi(room,name);const id=room.players[0].id;
  renderMindi(viewMindi(room,id),helpers);assert.match($('controls').innerHTML,/Start captain toss/);
  startMindi(room,0);renderMindi(viewMindi(room,id),helpers);assert.match($('center').innerHTML,/mindiCoin/);
  room.resolveAt=Date.now()-1;advanceMindi(room);renderMindi(viewMindi(room,id),helpers);assert.match($('center').innerHTML,/Pick the teams/);
  while(room.phase==='draft'){const captain=room.teams[room.draftTeam][0],i=room.players.findIndex(p=>p.id===captain);draftMindi(room,i,room.players.find(p=>!room.teams.flat().includes(p.id)).id);}
  renderMindi(viewMindi(room,id),helpers);assert.match($('center').innerHTML,/Bandh Sir/);if(room.hider===room.players.findIndex(p=>p.id===id))assert.match($('hand').innerHTML,/cardBack/);else assert.match($('handCount').textContent,/13 cards/);
  room.phase='result';room.winner=0;room.kot=true;room.mindis=[['10S','10H','10D','10C'],[]];room.tricksWon=[9,4];room.scores=[{round:1,kot:true,award:[1,0,1,0]}];
  renderMindi(viewMindi(room,id),helpers);assert.match($('center').innerHTML,/Mindi Kot/);assert.match(appended[0].innerHTML,/MINDI KOT!/);assert.match($('scores').innerHTML,/🧥/);
});
