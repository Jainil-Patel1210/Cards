import test from 'node:test';
import assert from 'node:assert/strict';
import {createGappaRoom,joinGappa,startGappa,playGappa,challengeGappa,viewGappa} from './gappa.js';

const elements=new Map(),appended=[];
const element=()=>({hidden:false,innerHTML:'',textContent:'',style:{setProperty(){}},dataset:{},attributes:{},classList:{add(){},remove(){}},after(node){elements.set(node.id,node);},setAttribute(name,value){this.attributes[name]=value;}});
globalThis.document={body:{append(node){appended.push(node);}},createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},querySelector(){return document.getElementById('table');},querySelectorAll(){return [];}};
const storage=new Map();globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
const {renderGappa,handleGappaClick,resetGappa,gappaCall}=await import('./gappa-ui.js');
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
test('card calls use the original Gujarati-style number and rank names',()=>{
  assert.equal(gappaCall(5,'A'),'Paanch Ekka');
  assert.equal(gappaCall(2,'3'),'Be Teeri');
  assert.equal(gappaCall(15,'K'),'Pandar Raja');
});
test('the most recent batch is labeled and shown before older batches',()=>{
  resetGappa();const r=createGappaRoom('A');for(const name of ['B','C','D'])joinGappa(r,name);startGappa(r,0);
  const first=r.turn;playGappa(r,first,[r.hands[first][0]],'A');const second=r.turn;playGappa(r,second,[r.hands[second][0]],'A');
  renderGappa(viewGappa(r,r.players[r.turn].id),helpers);
  const html=$('trick').innerHTML;
  assert.ok(html.indexOf('LATEST PLAY')<html.indexOf('class="gappaBatch older'));
  assert.match(html,new RegExp(`LATEST PLAY[\\s\\S]*${r.players[second].name}`));
});
test('each player can mute Gappa voice locally without muting sound effects',()=>{
  resetGappa();const spoken=[],sounds=[];globalThis.window={speechSynthesis:{cancel(){},speak(utterance){spoken.push(utterance.text);}}};
  globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  const room=createGappaRoom('A');for(const name of ['B','C','D'])joinGappa(room,name);
  const h={...helpers,sound:kind=>sounds.push(kind)},id=room.players[0].id;
  renderGappa(viewGappa(room,id),h);
  const toggle=$('gappaVoiceToggle');assert.equal(toggle.hidden,false);toggle.onclick();
  assert.equal(storage.get('gappa-voice-muted'),'1');assert.equal(toggle.attributes['aria-pressed'],'true');
  startGappa(room,0);const first=room.turn;playGappa(room,first,[room.hands[first][0]],'A');
  renderGappa(viewGappa(room,id),h);assert.equal(spoken.length,0);assert.ok(sounds.includes('card'));
  toggle.onclick();assert.equal(storage.get('gappa-voice-muted'),'0');
  const second=room.turn;playGappa(room,second,[room.hands[second][0]],'A');room.event.at+=1;
  renderGappa(viewGappa(room,id),h);assert.equal(spoken.length,1);
  resetGappa();assert.equal(toggle.hidden,true);
});
