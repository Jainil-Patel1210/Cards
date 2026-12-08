let chosenCard=null,chosenBid=0,previous=null,shownResult=null;
const result=document.createElement('section');result.className='resultScreen kachufulResult';result.hidden=true;document.body.append(result);
const schedule=[1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1];
const names=['Ka · Spades','Ch · Diamonds','Fu · Clubs','L · Hearts'];
const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const place=(el,offset,n,spread)=>{const angle=Math.PI/2+2*Math.PI*offset/n;el.style.left=`${50+spread*Math.cos(angle)}%`;el.style.top=`${50+spread*Math.sin(angle)}%`;el.style.right='auto';el.style.bottom='auto';el.style.transform='translate(-50%,-50%)';};
export function resetKachuful(){chosenCard=null;chosenBid=0;previous=null;shownResult=null;result.hidden=true;}

export function renderKachuful(s,{$,safe,cardHtml,cardText,symbols,sound,teamsButton,leaveButton}){
  const prior=previous,roundKey=`${s.code}:${s.series}:${s.round}`,n=s.playerCount;
  if(prior?.code===s.code){
    if(s.phase==='game_result'&&prior.phase!=='game_result')sound('kcFinal');
    else if(s.phase==='round_result'&&prior.phase!=='round_result')sound(s.scores.at(-1)?.award[s.you]?'kcExact':'kcMiss');
    else if(s.phase==='resolving'&&prior.phase!=='resolving')sound('trick');
    else if(s.trick.length>prior.trickLength)sound('card');
    else if(s.bids.filter(x=>x!==null).length>prior.bidCount)sound('bid');
  }
  previous={code:s.code,phase:s.phase,trickLength:s.trick.length,bidCount:s.bids.filter(x=>x!==null).length,dealtKey:prior?.dealtKey};
  if(chosenCard&&!s.hand.includes(chosenCard))chosenCard=null;
  if(prior?.dealtKey!==roundKey&&s.round&&['bidding','playing'].includes(s.phase)){
    previous.dealtKey=roundKey;const a=$('dealAnimation');a.innerHTML='<i>♠</i><i>♦</i><i>♣</i><i>♥</i>';a.hidden=false;a.classList.remove('dealing');void a.offsetWidth;a.classList.add('dealing');setTimeout(()=>a.hidden=true,1600);sound('deal');chosenBid=0;
  }
  $('welcome').hidden=true;$('game').hidden=false;$('roomBadge').hidden=false;leaveButton.hidden=false;teamsButton.hidden=true;
  $('roomBadge').textContent=`KACHUFUL · ${s.code}`;
  const table=document.querySelector('.table');table.classList.remove('mindiTable');table.classList.add('kachufulTable');table.dataset.count=n;
  $('players').innerHTML=s.players.map((_,offset)=>{const i=(s.you+offset)%n;return `<div class="player ${s.turn===i&&['bidding','playing'].includes(s.phase)?'active':''} ${s.phase==='resolving'&&s.trickWinner===i?'seatWinner':''}"><strong>${safe(s.players[i])}${i===s.you?' (you)':''}</strong><small>${s.phase==='resolving'&&s.trickWinner===i?'✦ Trick winner':s.bids[i]===null?'Bid pending':`Bid ${s.bids[i]} · ${s.trickWins[i]} won`}</small><span class="kachufulTotal">${s.totals[i]} pts</span></div>`;}).join('');
  document.querySelectorAll('#players .player').forEach((el,offset)=>place(el,offset,n,47));
  let status='',center='',controls='';
  if(s.phase==='lobby'){
    status=`${s.players.length} of ${n} players · ${s.deckCount} deck${s.deckCount===1?'':'s'}`;
    center=`<h2>Kachuful</h2><p>Share room code <strong>${s.code}</strong></p><p>16 hands · exact bids win</p>`;
    controls=s.creator&&s.players.length===n?'<button id="kcStart">Deal first hand</button>':s.creator?'<p>Waiting for everyone to join.</p>':'<p>The creator starts when the table is full.</p>';
  }else{
    const marker=names[(s.round-1)%4],led=s.trick.length?symbols[s.trick[0].card.at(-1)]:null;
    center=`<div class="kachufulRound">HAND ${s.round} / 16 · ${s.handSize} CARD${s.handSize===1?'':'S'}</div><div class="kachufulTrump">${marker} ${symbols[s.trump]}</div><div class="ledSuit">${led?`Led suit: <strong>${led}</strong>`:'Lead any suit'}</div><div>Trick ${Math.min(s.tricks.length+1,s.handSize)} of ${s.handSize}${s.phase==='resolving'?' · Cards clear in 5 seconds':''}</div>`;
    if(s.phase==='bidding'){
      status=s.turn===s.you?'Your turn to bid':`${safe(s.players[s.turn])} is bidding`;
      controls=s.turn===s.you?`<h2>How many tricks will you win?</h2><div class="bidControl"><button id="kcMinus" class="secondary" ${chosenBid<=0?'disabled':''}>−</button><output>${chosenBid}</output><button id="kcPlus" class="secondary" ${chosenBid>=s.handSize?'disabled':''}>+</button></div><button id="kcBid" ${chosenBid===s.forbidden?'disabled':''}>Bid ${chosenBid}</button>${s.forbidden!==null?`<p class="hint">Last bidder: ${s.forbidden} is forbidden because bids cannot total ${s.handSize}.</p>`:''}<p class="hint">The first bidder leads the first trick.</p>`:'<p>Waiting for the next bid. The first bidder leads.</p>';
    }else if(s.phase==='playing'||s.phase==='resolving'){
      status=s.phase==='resolving'?`${safe(s.players[s.trickWinner])} wins this trick`:s.turn===s.you?'Your turn · select a card':`${safe(s.players[s.turn])} is playing`;
      controls=s.phase==='resolving'?'<p>Watch all played cards and the trick winner for five seconds.</p>':s.turn===s.you?`<p>Select a card, then press Play card.</p><button id="kcPlay" ${chosenCard&&s.legal.includes(chosenCard)?'':'disabled'}>Play card${chosenCard?' · '+cardText(chosenCard):''}</button>`:'<p>Waiting for the next card.</p>';
    }else if(s.phase==='round_result'||s.phase==='game_result'){
      const row=s.scores.at(-1),exact=row.award.map((points,i)=>points?i:null).filter(i=>i!==null);
      status=s.phase==='game_result'?`Kachuful complete · ${s.winner.map(i=>safe(s.players[i])).join(', ')} win`:`Hand ${s.round} complete · ${exact.length} exact bid${exact.length===1?'':'s'}`;
      controls=s.creator?`<button id="kcNext">${s.phase==='game_result'?'Play another Kachuful':'Deal next hand'}</button>`:'<p>Waiting for the creator to deal.</p>';
      $('scorePanel').open=true;
      if(shownResult!==roundKey){
        shownResult=roundKey;result.classList.toggle('finalKachuful',s.phase==='game_result');
        result.innerHTML=s.phase==='game_result'?`<div class="resultCard"><div class="kcFireworks">✨ 🏆 ✨</div><span class="eyebrow">16 HANDS COMPLETE</span><h2>${s.winner.length>1?'Shared victory!':'Kachuful champion!'}</h2><p class="winnerNames">${s.winner.map(i=>safe(s.players[i])).join(' · ')}</p><div class="kcFinalTotals">${s.players.map((name,i)=>`<span>${safe(name)} <strong>${s.totals[i]}</strong></span>`).join('')}</div><button id="kcCloseResult">View scoreboard</button></div>`:`<div class="resultCard"><div class="kcFireworks">${exact.length?'✨ ✦ ✨':'🃏'}</div><span class="eyebrow">HAND ${s.round} COMPLETE</span><h2>${exact.length?'Exact bids!':'No exact bids'}</h2><p class="winnerNames">${exact.length?exact.map(i=>safe(s.players[i])).join(' · '):'Next hand can change everything'}</p><div class="kcRoundScores">${s.players.map((name,i)=>`<div><strong>${safe(name)}</strong><span>Bid ${row.bids[i]} · Won ${row.trickWins[i]} · +${row.award[i]}</span></div>`).join('')}</div><button id="kcCloseResult">View scoreboard</button></div>`;
        result.hidden=false;
      }
    }
  }
  $('notice').textContent=status;$('center').innerHTML=center;$('controls').innerHTML=controls;
  $('trick').innerHTML=s.trick.map(x=>{const position=(x.player-s.you+n)%n;return `<div class="played trickSeat${position} ${s.phase==='resolving'&&s.trickWinner===x.player?'trickWinner':''}">${cardHtml(x.card)}<small>${safe(s.players[x.player])}</small></div>`;}).join('');
  document.querySelectorAll('#trick .played').forEach(el=>place(el,Number(el.className.match(/trickSeat(\d+)/)?.[1]||0),n,43));
  $('handCount').textContent=`${s.hand.length} cards`;
  $('hand').innerHTML=s.hand.slice().sort((a,b)=>'SHDC'.indexOf(a.at(-1))-'SHDC'.indexOf(b.at(-1))||ranks.indexOf(a.slice(0,-1))-ranks.indexOf(b.slice(0,-1))).map(c=>`<span class="handChoice ${chosenCard===c?'selectedCard':''}">${cardHtml(c,true,!s.legal.includes(c))}</span>`).join('');
  const scoreRows=Array.from({length:16},(_,index)=>{const row=s.scores[index],current=!row&&s.round===index+1&&s.phase!=='lobby';return `<tr class="${current?'currentKachufulRow':''}"><td>${index+1} · ${schedule[index]} cards</td><td>${symbols[['S','D','C','H'][index%4]]}</td>${s.players.map((_,i)=>`<td>${row?`${row.bids[i]} / <strong>${row.award[i]}</strong>`:current?`${s.bids[i]===null?'—':s.bids[i]} / —`:'—'}</td>`).join('')}</tr>`;}).join('');
  $('scores').innerHTML=`<div class="kachufulScore"><table><thead><tr><th>Hand</th><th>Sir</th>${s.players.map(name=>`<th>${safe(name)}<small>Bid / Score</small></th>`).join('')}</tr></thead><tbody>${scoreRows}</tbody><tfoot><tr><td>Total</td><td></td>${s.totals.map(score=>`<td>${score}</td>`).join('')}</tr></tfoot></table></div>`;
}

export function handleKachufulClick(e,s,{$,action,render}){
  const button=e.target.closest('button');if(!button)return;const id=button.id;
  if(id==='kcStart'||id==='kcNext'){result.hidden=true;chosenCard=null;chosenBid=0;$('scorePanel').open=false;action('start');}
  else if(id==='kcMinus'){chosenBid=Math.max(0,chosenBid-1);render();}
  else if(id==='kcPlus'){chosenBid=Math.min(s.handSize,chosenBid+1);render();}
  else if(id==='kcBid'&&chosenBid!==s.forbidden)action('bid',{value:chosenBid});
  else if(id==='kcPlay'&&chosenCard&&s.legal.includes(chosenCard)){const card=chosenCard;chosenCard=null;action('play',{card});}
  else if(button.dataset.card&&!button.disabled){chosenCard=button.dataset.card;render();}
  else if(id==='kcCloseResult')result.hidden=true;
}
