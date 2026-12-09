import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pool,migrate} from './db.js';
import {login,session,logout,cookie} from './auth.js';
import {createRoom,join,leave,start,bid,select,play,resolveTrick,view,legalCards,suit,points,minimumBid,partnerTarget} from './game.js';
import {createMindiRoom,joinMindi,leaveMindi,startMindi,advanceMindi,draftMindi,hideMindi,askMindi,playMindi,legalMindi,viewMindi} from './mindi.js';
import {createKachufulRoom,joinKachuful,leaveKachuful,startKachuful,bidKachuful,playKachuful,legalKachuful,resolveKachufulTrick,viewKachuful,forbiddenBid} from './kachuful.js';
import {createGappaRoom,joinGappa,leaveGappa,startGappa,playGappa,passGappa,challengeGappa,advanceGappa,viewGappa,cardRank} from './gappa.js';

const files={'/':'index.html','/app.js':'app.js','/mindi-ui.js':'mindi-ui.js','/kachuful-ui.js':'kachuful-ui.js','/gappa-ui.js':'gappa-ui.js','/style.css':'style.css','/table.css':'table.css','/mindi.css':'mindi.css','/kachuful.css':'kachuful.css','/gappa.css':'gappa.css'};
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const send=(res,status,data,headers={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers});res.end(JSON.stringify(data));};
const waitMs=650;
const isMindi=room=>room.game==='mindi';
const isKachuful=room=>room.game==='kachuful';
const isGappa=room=>room.game==='gappa';
const roomView=(room,id)=>isMindi(room)?viewMindi(room,id):isKachuful(room)?viewKachuful(room,id):isGappa(room)?viewGappa(room,id):view(room,id);
const coatTotal=async(client,playerId)=>(await client.query('SELECT COALESCE(SUM(coats),0)::integer AS total FROM match_results WHERE player_id=$1 AND game=$2',[playerId,'mindi'])).rows[0].total;

function botMove(room){
  if(isGappa(room)){
    if(room.phase!=='playing')return false;
    const i=room.turn;
    if(room.pile.length){const last=room.batches.at(-1);if(last.player!==i&&Math.random()<.16){challengeGappa(room,i,Math.floor(Math.random()*last.cards.length));room.botAt=Date.now()+waitMs;return true;}}
    const hand=room.hands[i];if(!hand.length){passGappa(room,i);room.botAt=Date.now()+waitMs;return true;}
    if(room.pile.length&&Math.random()<.35){passGappa(room,i);room.botAt=Date.now()+waitMs;return true;}
    const claim=room.claim||cardRank(hand[0]);const cards=hand.filter(c=>cardRank(c)===claim).slice(0,Math.min(3,hand.length));playGappa(room,i,cards.length?cards:[hand[0]],claim);room.botAt=Date.now()+waitMs;return true;
  }
  const i=room.phase==='draft'?room.players.findIndex(p=>p.id===room.teams[room.draftTeam][0]):room.turn;
  if(isKachuful(room)){
    if(room.phase==='bidding')bidKachuful(room,i,forbiddenBid(room)===0?1:0);
    else if(room.phase==='playing')playKachuful(room,i,legalKachuful(room,i)[0]);
    else return false;
  }else if(isMindi(room)){
    if(room.phase==='draft')draftMindi(room,i,room.players.find(p=>!room.teams.flat().includes(p.id)).id);
    else if(room.phase==='hide')hideMindi(room,i,0);
    else if(room.phase==='playing'){
      const cards=legalMindi(room,i).slice().sort((a,b)=>(a.startsWith('10')?1:0)-(b.startsWith('10')?1:0));
      playMindi(room,i,cards[0]);
    }else return false;
  }else{
    if(room.phase==='bidding')bid(room,i,room.bid?'out':minimumBid(room));
    else if(room.phase==='select'){
      const hand=room.hands[i];const trump='SHDC'.split('').sort((a,b)=>hand.filter(c=>suit(c)===b).length-hand.filter(c=>suit(c)===a).length)[0];
      const used=new Set(),calls=[];
      for(const other of room.players.map((_,p)=>p).filter(p=>p!==i).slice(0,partnerTarget(room))){const card=room.hands[other].find(c=>!used.has(c));calls.push(card);used.add(card);}
      select(room,i,trump,calls);
    }else if(room.phase==='playing')play(room,i,legalCards(room,i).slice().sort((a,b)=>points(a)-points(b))[0]);
    else return false;
  }
  room.botAt=Date.now()+waitMs;return true;
}

function progress(room){
  let changed=false;
  if(isMindi(room))changed=advanceMindi(room);
  else if(isGappa(room))changed=advanceGappa(room);
  else if(room.phase==='resolving'&&Date.now()>=room.resolveAt){isKachuful(room)?resolveKachufulTrick(room):resolveTrick(room);changed=true;}
  if(changed)room.botAt=Date.now()+waitMs;
  const bot=room.phase==='draft'?room.players.find(p=>p.id===room.teams[room.draftTeam][0]):room.players[room.turn];
  if(bot?.bot&&Date.now()>=(room.botAt||0))changed=botMove(room)||changed;
  return changed;
}

async function saveResults(client,room,before){
  for(const result of room.scores.slice(before))for(let i=0;i<room.players.length;i++){
    const playerId=room.players[i].userId;if(!playerId)continue;
    if(isGappa(room)){const place=result.order.indexOf(i)+1;await client.query('INSERT INTO match_results(room_code,round,player_id,points,bid,won,game) VALUES($1,$2,$3,$4,0,$5,$6) ON CONFLICT DO NOTHING',[room.code,result.round,playerId,room.playerCount-place,place===1,'gappa']);continue;}
    const won=isKachuful(room)?result.award[i]>0:isMindi(room)?result.winner===i%2:result.winner===(i===result.bidder||(result.partners||[result.partner]).includes(i)?0:1);
    const coat=isMindi(room)&&result.kot&&result.winner!==i%2?1:0;
    await client.query('INSERT INTO match_results(room_code,round,player_id,points,bid,won,game,coats) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',[room.code,result.matchKey||result.round,playerId,result.award[i],isKachuful(room)?result.bids[i]:result.bid||0,won,isKachuful(room)?'kachuful':isMindi(room)?'mindi':'kaali',coat]);
  }
}

async function roomAction(code,player,action,data){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const row=(await client.query('SELECT state FROM rooms WHERE code=$1 FOR UPDATE',[code])).rows[0];if(!row)throw Error('Room not found.');
    const room=row.state;let result,changed=false;const before=room.scores.length;
    if(action==='join'){
      if(room.players.some(p=>p.userId===player.id))throw Error('You are already at this table.');
      const seat=isMindi(room)?joinMindi(room,player.name):isKachuful(room)?joinKachuful(room,player.name):isGappa(room)?joinGappa(room,player.name):join(room,player.name);seat.userId=player.id;if(isMindi(room))room.coats[seat.id]=await coatTotal(client,player.id);result={code,id:seat.id};changed=true;
    }else{
      let i=room.players.findIndex(p=>p.userId===player.id);if(i<0)throw Error('Join this room first.');const seatId=room.players[i].id;
      if(action==='leave'){isMindi(room)?leaveMindi(room,i):isKachuful(room)?leaveKachuful(room,i):isGappa(room)?leaveGappa(room,i):leave(room,i);result={ok:true};changed=true;}
      else{
        changed=progress(room);i=room.players.findIndex(p=>p.id===seatId);
        if(action==='start'){isMindi(room)?startMindi(room,i):isKachuful(room)?startKachuful(room,i):isGappa(room)?startGappa(room,i):start(room);changed=true;}
        else if(action==='gappaPlay'&&isGappa(room)){playGappa(room,i,data.cards,data.claim);changed=true;}
        else if(action==='gappaPass'&&isGappa(room)){passGappa(room,i);changed=true;}
        else if(action==='gappaChallenge'&&isGappa(room)){challengeGappa(room,i,data.position);changed=true;}
        else if(action==='draft'&&isMindi(room)){draftMindi(room,i,data.playerId);changed=true;}
        else if(action==='hide'&&isMindi(room)){hideMindi(room,i,data.position);changed=true;}
        else if(action==='ask'&&isMindi(room)){askMindi(room,i);changed=true;}
        else if(action==='bid'&&!isMindi(room)&&!isGappa(room)){isKachuful(room)?bidKachuful(room,i,data.value):bid(room,i,data.value);changed=true;}
        else if(action==='select'&&!isMindi(room)&&!isKachuful(room)&&!isGappa(room)){select(room,i,data.trump,data.called);changed=true;}
        else if(action==='play'&&!isGappa(room)){isMindi(room)?playMindi(room,i,data.card):isKachuful(room)?playKachuful(room,i,data.card):play(room,i,data.card);changed=true;}
        else if(action!=='state')throw Error('Unknown action.');
        if(changed&&!room.botAt)room.botAt=Date.now()+waitMs;
        result=roomView(room,seatId);
      }
    }
    if(changed){
      if(room.players.length===0)await client.query('DELETE FROM rooms WHERE code=$1',[code]);
      else await client.query('UPDATE rooms SET state=$2,updated_at=now() WHERE code=$1',[code,JSON.stringify(room)]);
      await saveResults(client,room,before);
    }
    await client.query('COMMIT');return result;
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}

async function handle(req,res){
  try{
    const url=new URL(req.url,'http://localhost'),path=url.pathname;
    if(req.method==='GET'&&path==='/health'){await pool.query('SELECT 1');send(res,200,{ok:true});return;}
    if(req.method==='GET'&&files[path]){const f=files[path];res.writeHead(200,{'content-type':types[f.split('.').at(-1)],'cache-control':'no-store'});res.end(await readFile(new URL(f,import.meta.url)));return;}
    if(req.method==='GET'&&path==='/api/config'){send(res,200,{googleClientId:process.env.GOOGLE_CLIENT_ID||null});return;}
    if(req.method==='GET'&&path==='/api/me'){const player=await session(req);if(!player){send(res,401,{error:'Sign in required.'});return;}send(res,200,{player});return;}
    if(req.method==='GET'&&path==='/api/rooms'){
      const player=await session(req);if(!player){send(res,401,{error:'Sign in required.'});return;}
      const rows=(await pool.query("SELECT code,state FROM rooms WHERE state->'players' @> $1::jsonb ORDER BY updated_at DESC LIMIT 12",[JSON.stringify([{userId:player.id}])])).rows;
      send(res,200,{rooms:rows.map(({code,state})=>({code,game:state.game||'kaali',round:state.round,phase:state.phase,id:state.players.find(p=>p.userId===player.id).id}))});return;
    }
    if(!path.startsWith('/api/')||req.method!=='POST'){send(res,404,{error:'Not found.'});return;}
    const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)throw Error('Invalid request origin.');
    let body='';for await(const chunk of req){body+=chunk;if(body.length>10000)throw Error('Request too large.');}const data=JSON.parse(body||'{}');
    if(path==='/api/auth/google'){if(!process.env.GOOGLE_CLIENT_ID)throw Error('Google sign-in is not configured.');const {player,token}=await login(data.credential);send(res,200,{player},{'set-cookie':cookie(token,req)});return;}
    if(path==='/api/auth/logout'){await logout(req);send(res,200,{ok:true},{'set-cookie':'kt_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'});return;}
    const player=await session(req);if(!player){send(res,401,{error:'Sign in required.'});return;}
    if(path==='/api/create'){
      const n=Number(data.playerCount)||4,d=Number(data.deckCount)||1;
      const room=data.game==='mindi'?createMindiRoom(player.name,!!data.bots,n,d,data.mode||'bandh'):data.game==='kachuful'?createKachufulRoom(player.name,!!data.bots,n,d):data.game==='gappa'?createGappaRoom(player.name,!!data.bots,n,d):data.game==='kaali'||!data.game?createRoom(player.name,!!data.bots,n,d):null;
      if(!room)throw Error('Choose a supported game.');
      room.players[0].userId=player.id;if(isMindi(room))room.coats[room.players[0].id]=await coatTotal(pool,player.id);await pool.query('INSERT INTO rooms(code,state) VALUES($1,$2)',[room.code,JSON.stringify(room)]);send(res,200,{code:room.code,id:room.players[0].id});return;
    }
    if(path==='/api/profile'){const rows=(await pool.query("SELECT COUNT(*) FILTER (WHERE game='kaali')::integer AS kaali_matches,COALESCE(SUM(points) FILTER (WHERE game='kaali'),0)::integer AS kaali_points,COUNT(*) FILTER (WHERE game='mindi')::integer AS mindi_matches,COUNT(*) FILTER (WHERE game='mindi' AND won)::integer AS mindi_wins,COALESCE(SUM(coats) FILTER (WHERE game='mindi'),0)::integer AS coats,COUNT(*) FILTER (WHERE game='kachuful')::integer AS kachuful_rounds,COUNT(*) FILTER (WHERE game='kachuful' AND won)::integer AS kachuful_exact,COALESCE(SUM(points) FILTER (WHERE game='kachuful'),0)::integer AS kachuful_points,COUNT(*) FILTER (WHERE game='gappa')::integer AS gappa_games,COUNT(*) FILTER (WHERE game='gappa' AND won)::integer AS gappa_wins FROM match_results WHERE player_id=$1",[player.id])).rows[0];send(res,200,{player,...rows});return;}
    const code=String(data.code||'').toUpperCase();send(res,200,await roomAction(code,player,path.slice(5),data));
  }catch(e){console.error(e);send(res,e.message==='Sign in required.'?401:400,{error:e.message||'Request failed.'});}
}

if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required.');
await migrate();
const server=http.createServer(handle);const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log(`Cards running on port ${port}`));
