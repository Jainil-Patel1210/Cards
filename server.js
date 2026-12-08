import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRoom,join,start,bid,select,play,resolveTrick,view,legalCards,deck,suit,points} from './game.js';
const rooms=new Map();
const botTimers=new WeakMap();
function runBots(room){if(room.phase==='resolving'){setTimeout(()=>{try{resolveTrick(room);runBots(room);}catch(e){console.error('Trick resolution failed:',e);}},Math.max(0,room.resolveAt-Date.now()));return;}if(botTimers.has(room)||!room.players[room.turn]?.bot)return;const timer=setTimeout(()=>{botTimers.delete(room);try{const i=room.turn;if(!room.players[i]?.bot)return;if(room.phase==='bidding'){if(!room.bid)bid(room,i,150);else bid(room,i,'out');}else if(room.phase==='select'){const hand=room.hands[i];const trump='SHDC'.split('').sort((a,b)=>hand.filter(c=>suit(c)===b).length-hand.filter(c=>suit(c)===a).length)[0];const called=deck().find(c=>!hand.includes(c)&&c==='AS')||deck().find(c=>!hand.includes(c));select(room,i,trump,called);}else if(room.phase==='playing'){const cards=legalCards(room,i);const card=cards.slice().sort((a,b)=>points(a)-points(b))[0];play(room,i,card);}runBots(room);}catch(e){console.error('Bot turn failed:',e);}},650);botTimers.set(room,timer);}
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/table.css':'table.css'};
const type={'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8'};
const send=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(data));};
const server=http.createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(req.method==='GET'&&path==='/health'){send(res,200,{ok:true});return;}if(req.method==='GET'&&files[path]){const file=files[path];res.writeHead(200,{'content-type':type[file.split('.').at(-1)],'cache-control':'no-store'});res.end(await readFile(new URL(file,import.meta.url)));return;}if(!path.startsWith('/api/')){send(res,404,{error:'Not found'});return;}let data={};if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>10000)throw Error('Request too large.');}data=JSON.parse(body||'{}');}if(path==='/api/create'){const room=createRoom(data.name,!!data.bots);rooms.set(room.code,room);send(res,200,{code:room.code,id:room.players[0].id});return;}const room=rooms.get(String(data.code||new URL(req.url,'http://localhost').searchParams.get('code')||'').toUpperCase());if(!room)throw Error('Room not found.');if(path==='/api/join'){const player=join(room,data.name);send(res,200,{code:room.code,id:player.id});return;}const i=room.players.findIndex(p=>p.id===data.id||p.id===new URL(req.url,'http://localhost').searchParams.get('id'));if(i<0)throw Error('This seat is not recognized.');if(path==='/api/state'){send(res,200,view(room,room.players[i].id));return;}if(path==='/api/start')start(room);else if(path==='/api/bid')bid(room,i,data.value);else if(path==='/api/select')select(room,i,data.trump,data.called);else if(path==='/api/play')play(room,i,data.card);else throw Error('Unknown action.');runBots(room);send(res,200,view(room,room.players[i].id));}catch(e){send(res,400,{error:e.message||'Request failed.'});}});
const requestedPort=Number(process.env.PORT)||3000;
let port=requestedPort;
server.on('listening',()=>console.log(`Kaali Teeri running on http://localhost:${port}`));
server.on('error',error=>{
  if(error.code==='EADDRINUSE'&&!process.env.PORT&&port<3010){
    console.log(`Port ${port} is busy; trying ${port+1}...`);
    server.listen(++port,'0.0.0.0');
  }else{
    console.error(`Could not start Kaali Teeri on port ${port}: ${error.message}`);
    process.exitCode=1;
  }
});
server.listen(port,'0.0.0.0');
