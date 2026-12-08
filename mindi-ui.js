let selectedCard=null,selectedBack=null,previous=null,shownResult=null;
const result=document.createElement('section');result.className='resultScreen mindiResult';result.hidden=true;document.body.append(result);
const hud=document.createElement('div');hud.className='mindiHud';hud.hidden=true;document.querySelector('#game .table').after(hud);

export function resetMindi(){selectedCard=null;selectedBack=null;previous=null;shownResult=null;result.hidden=true;hud.hidden=true;}
const teamOf=i=>i%2;
const seat=(el,offset,count,spread)=>{const angle=Math.PI/2+2*Math.PI*offset/count;el.style.left=`${50+spread*Math.cos(angle)}%`;el.style.top=`${50+spread*Math.sin(angle)}%`;el.style.right='auto';el.style.bottom='auto';el.style.transform='translate(-50%,-50%)';};

export function renderMindi(s,{ $,safe,cardHtml,cardText,symbols,action,sound,teamsButton,teamsDialog,leaveButton}){
  const phase=s.phase,table=document.querySelector('.table'),n=s.playerCount;
  const prior=previous;
  if(prior?.code===s.code){
    if(phase==='result'&&prior.phase!=='result')sound(s.kot?'kot':'game');
    else if(phase==='resolving'&&prior.phase!=='resolving')sound('trick');
    else if(s.trick.length>prior.trickLength)sound('card');
    else if(s.trump&&!prior.trump)sound('trump');
    else if(phase==='draft'&&prior.phase==='toss')sound('toss');
    else if(s.teams?.flat().length>prior.picks)sound('pick');
  }
  previous={code:s.code,phase,trickLength:s.trick.length,trump:s.trump,picks:s.teams?.flat().length||0,dealtRound:prior?.dealtRound};
  if(selectedCard&&!s.hand.includes(selectedCard))selectedCard=null;
  $('welcome').hidden=true;$('game').hidden=false;$('roomBadge').hidden=false;leaveButton.hidden=false;
  $('roomBadge').textContent=`MINDI · ${s.code}`;table.classList.add('mindiTable');table.dataset.count=n;
  teamsButton.hidden=!['hide','playing','resolving','result'].includes(phase);
  const teamNames=[0,1].map(t=>s.players.filter((_,i)=>i%2===t).map(safe));
  if(!teamsButton.hidden)teamsDialog.innerHTML=`<div class="teamsBody"><h2>Mindi teams</h2><div class="teamsGrid">${teamNames.map((names,t)=>`<section><h3>Team ${t===0?'A':'B'}</h3><p>${names.join(', ')}</p><p>${s.tricksWon[t]} tricks · ${s.mindis[t].length} 10s</p></section>`).join('')}</div><p>The losing team gets a coat when the winners capture every 10.</p><button id="closeTeams">Close</button></div>`;
  $('players').innerHTML=s.players.map((name,offset)=>{const i=(s.you+offset)%n;const active=phase==='draft'?s.playerIds[i]===s.draftCaptain:s.turn===i&&['hide','playing'].includes(phase);const winner=phase==='resolving'&&s.trickWinner===i;return `<div class="player ${active?'active':''} ${winner?'seatWinner':''} mindiSeat team${teamOf(i)}"><strong>${safe(s.players[i])}${i===s.you?' (you)':''}</strong><span class="coatCount" title="Coats worn">🧥 ${s.coats[i]}</span><small>${winner?'✦ Trick winner':phase==='draft'&&s.playerIds[i]===s.draftCaptain?'Picking now':i===s.dealer?'Dealer':i===s.hider&&['hide','playing','resolving'].includes(phase)?'First lead / Sir holder':active?'Playing now':`Team ${teamOf(i)===0?'A':'B'}`}</small></div>`;}).join('');
  document.querySelectorAll('#players .player').forEach((el,offset)=>seat(el,offset,n,47));
  if(s.round&&(!previous.dealtRound||previous.dealtRound!==s.round)&&['hide','playing'].includes(phase)){const a=$('dealAnimation');a.innerHTML='<i>♠</i><i>♥</i><i>♣</i><i>♦</i>';a.hidden=false;a.classList.remove('dealing');void a.offsetWidth;a.classList.add('dealing');setTimeout(()=>a.hidden=true,1600);}previous.dealtRound=s.round;

  let center='',controls='',status='';
  if(phase==='lobby'){
    status=`${s.players.length} of ${n} players · ${s.mode==='bandh'?'Bandh Sir':'Cut Sir'} · ${s.deckCount} deck${s.deckCount===1?'':'s'}`;
    center=`<h2>Mindi Kot</h2><p>Share room code <strong>${s.code}</strong></p>`;
    controls=s.creator&&s.players.length===n?'<button id="start">Start captain toss</button>':s.creator?'<p>Waiting for everyone to join.</p>':'<p>The room creator will start when everyone joins.</p>';
  }else if(phase==='toss'){
    const names=[s.tossWinner,s.captains.find(id=>id!==s.tossWinner)].map(id=>safe(s.players[s.playerIds.indexOf(id)]));
    status='Captains selected · Tossing the coin';
    center=`<div class="mindiCoin"><span>${names[0]}</span><span>${names[1]}</span></div><p>${safe(s.players[s.playerIds.indexOf(s.tossWinner)])} wins the toss!</p>`;
    controls='<p>The toss winner picks first, then captains alternate.</p>';
  }else if(phase==='draft'){
    const captain=s.players[s.playerIds.indexOf(s.draftCaptain)];
    status=`${safe(captain)} is choosing a teammate`;
    center=`<h2>Pick the teams</h2><p>${s.teams.map((ids,t)=>`Team ${t===0?'A':'B'}: ${ids.map(id=>safe(s.players[s.playerIds.indexOf(id)])).join(', ')}`).join(' · ')}</p>`;
    const yourTurn=s.playerIds[s.you]===s.draftCaptain;
    controls=yourTurn?`<h2>Choose your next teammate</h2><div class="draftChoices">${s.draftChoices.map(p=>`<button class="secondary" data-pick="${p.id}">${safe(p.name)}</button>`).join('')}</div>`:`<p>Waiting for ${safe(captain)} to pick.</p>`;
  }else if(phase==='hide'){
    status=s.you===s.hider?'Choose one face-down card to hide':'Waiting for the hidden Sir card';
    center=`<h2>Bandh Sir</h2><p>${safe(s.players[s.dealer])} deals. ${safe(s.players[s.hider])} hides a card and leads.</p>`;
    controls=s.you===s.hider?`<p>Cards are in random order. Pick a back; its suit stays secret until Sir is revealed.</p><button id="mindiHide" ${selectedBack===null?'disabled':''}>Hide selected card</button>`:'<p>Cards will be dealt when the Sir holder hides one.</p>';
  }else if(phase==='playing'||phase==='resolving'){
    const led=s.trick.length?symbols[s.trick[0].card.at(-1)]:null;
    status=phase==='resolving'?`${safe(s.players[s.trickWinner])} wins the trick${s.trickMindis.length?' and '+s.trickMindis.length+' Mindi':''}`:s.turn===s.you?'Your turn · select a card':`${safe(s.players[s.turn])} is playing`;
    center=`<div class="mindiCenterTitle">${s.mode==='bandh'?'Bandh Sir':'Cut Sir'}</div><div>Sir: <strong>${s.trump?symbols[s.trump]:s.mode==='bandh'?'Hidden':'Not set'}</strong></div><div class="ledSuit">${led?`Led suit: <strong>${led}</strong>`:'Lead any suit'}</div><div>Trick ${s.tricks.length+1} of ${s.handSize}${phase==='resolving'?' · Cards clear in 5 seconds':''}</div>${s.hiddenCardVisible?'<div class="hiddenTrump" title="Hidden Sir card">🂠</div>':''}`;
    controls=phase==='resolving'?'<p>All played cards stay visible while the trick winner celebrates.</p>':s.turn===s.you?`<p>${s.mustTrump?'Sir was revealed. Play a trump if you hold one.':'Select a card, then press Play card.'}</p><div class="formrow">${s.canAsk?'<button id="mindiAsk" class="secondary">Ask to reveal Sir</button>':''}<button id="mindiPlay" ${selectedCard&&s.legal.includes(selectedCard)?'':'disabled'}>Play card${selectedCard?' · '+cardText(selectedCard):''}</button></div>`:'<p>Waiting for the next card.</p>';
  }else if(phase==='result'){
    const winnerNames=s.winner===null?[]:teamNames[s.winner];status=s.winner===null?'Hand drawn':`${winnerNames.join(', ')} win${s.kot?' · MINDI KOT!':''}`;
    center=`<h2>${s.kot?'🧥 Mindi Kot!':s.winner===null?'Draw':'Team '+(s.winner===0?'A':'B')+' wins'}</h2><p>10s ${s.mindis[0].length}–${s.mindis[1].length} · Tricks ${s.tricksWon[0]}–${s.tricksWon[1]}</p>`;
    controls=s.creator?'<button id="next">Deal next hand</button>':'<p>Waiting for the creator to deal the next hand.</p>';
    if(shownResult!==`${s.code}:${s.round}`){shownResult=`${s.code}:${s.round}`;result.classList.toggle('kotResult',s.kot);result.innerHTML=`<div class="resultCard"><div class="mindiCelebration">${s.kot?'🧥 ✨ 🧥':'✨ ♠ ✨'}</div><span class="eyebrow">MINDI HAND ${s.round}</span><h2>${s.kot?'MINDI KOT!':s.winner===null?'Draw':`Team ${s.winner===0?'A':'B'} wins!`}</h2><p class="winnerNames">${winnerNames.join(' · ')}</p><div class="resultScores"><div><small>Team A · 10s</small><strong>${s.mindis[0].length}</strong></div><div><small>Team B · 10s</small><strong>${s.mindis[1].length}</strong></div><div><small>Tricks</small><strong>${s.tricksWon[0]}–${s.tricksWon[1]}</strong></div></div><p>${s.kot?'The losing team wears a coat.':'Coats are awarded only when a team takes every 10.'}</p><button id="closeMindiResults">View table</button></div>`;result.hidden=false;}
    $('scorePanel').open=true;
  }

  $('notice').textContent=status;$('center').innerHTML=center;$('controls').innerHTML=controls;
  $('trick').innerHTML=s.trick.map(x=>{const pos=(x.player-s.you+n)%n;return `<div class="played trickSeat${pos} ${phase==='resolving'&&s.trickWinner===x.player?'trickWinner':''}">${cardHtml(x.card)}<small>${safe(s.players[x.player])}</small></div>`;}).join('');
  document.querySelectorAll('#trick .played').forEach(el=>seat(el,Number(el.className.match(/trickSeat(\d+)/)?.[1]||0),n,43));
  if(phase==='hide'&&s.you===s.hider){$('handCount').textContent='Pick a card back';$('hand').innerHTML=s.hiddenChoices.map(pos=>`<button class="card cardBack ${selectedBack===pos?'selectedBack':''}" data-back="${pos}" aria-label="Face-down card ${pos+1}">🂠</button>`).join('');}
  else{$('handCount').textContent=`${s.hand.length} cards`;$('hand').innerHTML=s.hand.slice().sort((a,b)=>'SHDC'.indexOf(a.at(-1))-'SHDC'.indexOf(b.at(-1))||['2','3','4','5','6','7','8','9','10','J','Q','K','A'].indexOf(a.slice(0,-1))-['2','3','4','5','6','7','8','9','10','J','Q','K','A'].indexOf(b.slice(0,-1))).map(c=>`<span class="handChoice ${selectedCard===c?'selectedCard':''}">${cardHtml(c,true,!s.legal.includes(c))}</span>`).join('');}
  hud.hidden=!['playing','resolving','result'].includes(phase);
  if(!hud.hidden)hud.innerHTML=[0,1].map(t=>`<section class="teamHud team${t}"><h3>Team ${t===0?'A':'B'}</h3><span>${s.tricksWon[t]} tricks · ${s.mindis[t].length}/${s.deckCount*4} Mindis</span><div class="mindiCards">${s.mindis[t].map(c=>cardHtml(c)).join('')||'<em>No 10s captured</em>'}</div></section>`).join('');
  const totals=s.players.map((_,i)=>s.scores.reduce((sum,row)=>sum+row.award[i],0));
  $('scores').innerHTML=`<table><thead><tr><th>Hand</th>${s.players.map((name,i)=>`<th>${safe(name)} 🧥${s.coats[i]}</th>`).join('')}</tr></thead><tbody>${s.scores.map(row=>`<tr><td>${row.round}${row.kot?' · Kot':''}</td>${row.award.map(a=>`<td>${a?'+1':'0'}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Wins</td>${totals.map(x=>`<td>${x}</td>`).join('')}</tr></tfoot></table>`;
}

export function handleMindiClick(e,s,{$,action,teamsDialog,render}){
  const button=e.target.closest('button');if(!button)return;const id=button.id;
  if(id==='start'||id==='next'){result.hidden=true;selectedCard=null;selectedBack=null;$('scorePanel').open=false;action('start');}
  else if(button.dataset.pick)action('draft',{playerId:button.dataset.pick});
  else if(button.dataset.back!==undefined){selectedBack=Number(button.dataset.back);render();}
  else if(id==='mindiHide'&&selectedBack!==null){action('hide',{position:selectedBack});selectedBack=null;}
  else if(id==='mindiAsk')action('ask');
  else if(id==='mindiPlay'&&selectedCard&&s.legal.includes(selectedCard)){const card=selectedCard;selectedCard=null;action('play',{card});}
  else if(button.dataset.card&&!button.disabled){selectedCard=button.dataset.card;render();}
  else if(id==='closeMindiResults')result.hidden=true;
  else if(id==='closeTeams')teamsDialog.close();
}
