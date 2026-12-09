let selected=[],order=[],stage='choose',pick=null,prior=null,shownResult=null,chosenRank='A';
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const names={A:'Ekka','2':'Doori','3':'Teeri','4':'Chogga','5':'Panja','6':'Chakka','7':'Satta','8':'Attha','9':'Navva','10':'Dassa',J:'Galla',Q:'Rani',K:'Raja'};
const englishCounts=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen'];
const englishRanks={A:'aces','2':'twos','3':'threes','4':'fours','5':'fives','6':'sixes','7':'sevens','8':'eights','9':'nines','10':'tens',J:'jacks',Q:'queens',K:'kings'};
const englishSingle={A:'ace','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten',J:'jack',Q:'queen',K:'king'};
export function gappaAnnouncement(count,rank,voices=[]){
  const englishVoice=voices.find(v=>/^en[-_]IN$/i.test(v.lang||''))||voices.find(v=>/^en([-_]|$)/i.test(v.lang||''));
  const phrase=['Trust me!','No peeking!','Totally genuine!','Nothing suspicious here!'][(count+ranks.indexOf(rank))%4];
  return {text:`${englishCounts[count]} ${count===1?englishSingle[rank]:englishRanks[rank]}. ${phrase}`,lang:englishVoice?.lang||'en-IN',voice:englishVoice};
}
const result=document.createElement('section');result.className='resultScreen gappaResult';result.hidden=true;document.body.append(result);
const face=id=>id.split('#')[0];
const place=(el,offset,n)=>{const angle=Math.PI/2+2*Math.PI*offset/n;el.style.left=`${50+47*Math.cos(angle)}%`;el.style.top=`${50+47*Math.sin(angle)}%`;el.style.right='auto';el.style.bottom='auto';el.style.transform='translate(-50%,-50%)';};
export function resetGappa(){selected=[];order=[];stage='choose';pick=null;prior=null;shownResult=null;chosenRank='A';result.hidden=true;}
function speak(text){try{if(!('speechSynthesis' in window))return;window.speechSynthesis.cancel();const voice=new SpeechSynthesisUtterance(text);voice.lang='gu-IN';voice.rate=.9;window.speechSynthesis.speak(voice);}catch{}}
function speakPlay(count,rank){try{if(!('speechSynthesis' in window))return;const call=gappaAnnouncement(count,rank,window.speechSynthesis.getVoices());const utterance=new SpeechSynthesisUtterance(call.text);utterance.lang=call.lang;if(call.voice)utterance.voice=call.voice;utterance.rate=.9;window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);}catch{}}
const cardBack='<span class="gappaBack">♠</span>';

export function renderGappa(s,{$,safe,cardHtml,sound,action,leaveButton,teamsButton}){
  if(prior?.code===s.code&&s.event?.at!==prior.eventAt){
    if(s.event?.type==='play'){sound('card');speakPlay(s.event.count,s.event.claim);}
    else if(s.event?.type==='challenge'){sound(s.event.caught?'gappu':'popat');speak(s.event.caught?'Gappu!':'A Popat!');}
    else if(s.event?.type==='discard')sound('trick');
    else if(s.event?.type==='deal')sound('deal');
  }
  prior={code:s.code,eventAt:s.event?.at};
  selected=selected.filter(id=>s.hand.includes(id));order=order.filter(id=>selected.includes(id));
  if(s.phase!=='playing'||s.turn!==s.you)stage='choose';
  $('welcome').hidden=true;$('game').hidden=false;$('roomBadge').hidden=false;leaveButton.hidden=false;teamsButton.hidden=true;
  $('roomBadge').textContent=`GAPPA · ${s.code}`;
  const table=document.querySelector('.table');table.classList.remove('mindiTable','kachufulTable');table.classList.add('gappaTable');table.dataset.count=s.playerCount;
  $('players').innerHTML=s.players.map((_,offset)=>{const i=(s.you+offset)%s.playerCount,place=s.finished.indexOf(i);return `<div class="player ${s.turn===i&&s.phase==='playing'?'active':''} ${place===0?'gappaCrown':''} ${s.phase==='result'&&place===s.playerCount-1?'gappaPotty':''}"><strong>${place===0?'👑 ':''}${safe(s.players[i])}${i===s.you?' (you)':''}${s.phase==='result'&&place===s.playerCount-1?' 💩':''}</strong><small>${place>=0?`Place ${place+1}`:`${s.counts[i]||0} cards`}</small></div>`;}).join('');
  document.querySelectorAll('#players .player').forEach((el,offset)=>place(el,offset,s.playerCount));
  const latest=s.batches.at(-1),myTurn=s.phase==='playing'&&s.turn===s.you&&!s.finished.includes(s.you);
  $('notice').textContent=s.phase==='lobby'?`${s.players.length} of ${s.playerCount} players at the table`:s.phase==='resolving'?`${safe(s.players[s.event.winner])} wins the challenge · ${safe(s.players[s.event.loser])} picks up ${s.event.count} cards`:s.phase==='result'?'Gappa finished!':myTurn?'Your turn':`${safe(s.players[s.turn])} is deciding`;
  $('center').innerHTML=s.phase==='lobby'?`Share room code ${safe(s.code)} with friends.`:s.phase==='result'?'👑 Game complete':`<span class="bidLabel">CALLED RANK</span><strong class="gappaClaim">${s.claim?names[s.claim]:'New pile'}</strong><span>${s.pileCount} cards on table · ${s.passes} consecutive passes</span>`;
  const loserOffset=s.phase==='resolving'?(s.event.loser-s.you+s.playerCount)%s.playerCount:0,angle=Math.PI/2+2*Math.PI*loserOffset/s.playerCount;
  $('trick').style.setProperty('--gappa-x',`${Math.round(350*Math.cos(angle))}px`);$('trick').style.setProperty('--gappa-y',`${Math.round(250*Math.sin(angle))}px`);
  $('trick').innerHTML=s.batches.slice().reverse().map((batch,index)=>`<div class="gappaBatch ${index===0?'latest':'older'} ${s.phase==='resolving'?'gappaCollect':''}" ${index===0?'aria-label="Latest play"':''}>${index===0?'<strong class="gappaLatestLabel">LATEST PLAY · CHALLENGE THESE CARDS</strong>':''}<small>${safe(s.players[batch.player])} · ${batch.count} ${names[batch.claim]}</small><div class="gappaGrid">${batch.cards.map(c=>`<span class="gappaTableCard ${s.phase==='resolving'&&s.event?.position===c.position&&index===0?'revealed':''}">${c.face?cardHtml(c.face):cardBack}</span>`).join('')}</div></div>`).join('');
  let controls='';
  if(s.phase==='lobby')controls=s.creator&&s.players.length===s.playerCount?'<button id="gappaStart">Shuffle & deal</button>':'<p>Waiting for everyone to join.</p>';
  else if(s.phase==='result')controls=s.creator?'<button id="gappaStart">Play again</button>':'<p>Waiting for the room creator.</p>';
  else if(s.phase==='resolving')controls=`<div class="gappaOutcome ${s.event.caught?'caught':'popat'}"><strong>${s.event.caught?'Gappu!':'A Popat!'}</strong><p>${safe(s.players[s.event.loser])} takes the pile</p></div>`;
  else if(myTurn){
    const actionLabel=s.pileCount?'Choose an action':'Start a new pile';
    controls=`<h2>${actionLabel}</h2><div class="formrow gappaChoices"><button id="gappaChoosePlay" class="${stage==='play'?'':'secondary'}">Play cards</button>${s.pileCount?`<button id="gappaChooseChallenge" class="${stage==='challenge'?'':'secondary'}">Challenge</button><button id="gappaChoosePass" class="${stage==='pass'?'':'secondary'}">Pass</button>`:''}</div>`;
    if(['play','orderChoice','arrange','random'].includes(stage)||!s.pileCount)controls+=`<div class="gappaPlayControls"><p>Select up to 15 cards. The next player must call ${s.claim?names[s.claim]:'the rank you choose'}.</p>${s.claim?'':`<label>Call rank <select id="gappaRank">${ranks.map(r=>`<option value="${r}" ${r===chosenRank?'selected':''}>${names[r]}</option>`).join('')}</select></label>`}${stage==='play'||stage==='choose'?`<div class="formrow"><button id="gappaPrepare" ${selected.length?'':'disabled'}>Play ${selected.length} cards</button></div>`:''}${stage==='orderChoice'?`<p>Choose how to place the selected cards.</p><div class="formrow"><button id="gappaRandom">Randomize order</button><button id="gappaOwn" class="secondary">Make my own order</button></div>`:''}${['arrange','random'].includes(stage)?`<h3>${stage==='arrange'?'Set the card positions':'Randomized card positions'}</h3><div class="gappaOrder">${order.map((id,i)=>`<div><span>${i+1}</span>${cardHtml(face(id))}${stage==='arrange'?`<button data-shift="${i}" data-direction="-1" class="secondary" ${i===0?'disabled':''} aria-label="Move card left">←</button><button data-shift="${i}" data-direction="1" class="secondary" ${i===order.length-1?'disabled':''} aria-label="Move card right">→</button>`:''}</div>`).join('')}</div><button id="gappaConfirmPlay">Confirm & play ${order.length} cards</button>`:''}</div>`;
    if(stage==='challenge')controls+=`<p>Choose one card from ${safe(s.players[latest.player])}'s latest play, then press Reveal card.</p><div class="gappaPickGrid">${latest.cards.map(c=>`<button class="gappaPick ${pick===c.position?'chosen':''}" data-pick="${c.position}" aria-label="Choose card ${c.position+1}">${cardBack}</button>`).join('')}</div><button id="gappaReveal" ${pick===null?'disabled':''}>Reveal card</button>`;
    if(stage==='pass')controls+='<p>Pass this turn. You may play or challenge when your turn returns.</p><button id="gappaConfirmPass">Confirm pass</button>';
  }else controls='<p>Watch the pile and wait for your turn.</p>';
  $('controls').innerHTML=controls;
  $('handCount').textContent=`${s.hand.length} cards`;
  $('hand').innerHTML=s.hand.slice().sort((a,b)=>ranks.indexOf(face(a).slice(0,-1))-ranks.indexOf(face(b).slice(0,-1))||'SHDC'.indexOf(face(a).at(-1))-'SHDC'.indexOf(face(b).at(-1))).map(id=>`<span class="handChoice ${selected.includes(id)?'selectedCard':''}"><button class="gappaHandCard" data-gappa-card="${safe(id)}" ${!myTurn||stage==='challenge'||stage==='pass'?'disabled':''}>${cardHtml(face(id))}</button></span>`).join('');
  $('scores').innerHTML=`<table><thead><tr><th>Game</th>${s.players.map(n=>`<th>${safe(n)}</th>`).join('')}</tr></thead><tbody>${s.scores.map(row=>`<tr><td>${row.round}</td>${s.players.map((_,i)=>`<td>${row.order.indexOf(i)===0?'👑':row.order.indexOf(i)===s.playerCount-1?'💩':`${row.order.indexOf(i)+1}th`}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  if(s.phase==='result'&&shownResult!==`${s.code}:${s.round}`){shownResult=`${s.code}:${s.round}`;sound('game');result.innerHTML=`<div class="resultCard"><div class="resultIcon">🎉 👑 🎉</div><h2>${safe(s.players[s.finished[0]])} wins Gappa!</h2><p class="winnerNames">💩 ${safe(s.players[s.finished.at(-1)])} gets the potty</p><p>${s.finished.map((i,p)=>`${p+1}. ${safe(s.players[i])}`).join(' · ')}</p><button id="gappaCloseResult">View table</button></div>`;result.hidden=false;}
}

export function handleGappaClick(e,s,{$,action,render}){
  const button=e.target.closest('button');if(!button)return;
  if(button.id==='gappaCloseResult'){result.hidden=true;return;}
  if(button.id==='gappaStart'){resetGappa();action('start');return;}
  if(button.dataset.gappaCard){chosenRank=$('gappaRank')?.value||chosenRank;const id=button.dataset.gappaCard;if(selected.includes(id))selected=selected.filter(x=>x!==id);else if(selected.length<15)selected.push(id);order=[...selected];stage='play';render();return;}
  if(button.id==='gappaChoosePlay'){stage='play';pick=null;render();return;}
  if(button.id==='gappaChooseChallenge'){stage='challenge';pick=null;render();return;}
  if(button.id==='gappaChoosePass'){stage='pass';render();return;}
  if(button.dataset.pick!==undefined){pick=Number(button.dataset.pick);render();return;}
  if(button.id==='gappaReveal'&&pick!==null){action('gappaChallenge',{position:pick});pick=null;return;}
  if(button.id==='gappaConfirmPass'){action('gappaPass');return;}
  if(button.id==='gappaPrepare'){chosenRank=$('gappaRank')?.value||chosenRank;stage='orderChoice';render();return;}
  if(button.id==='gappaOwn'){order=[...selected];stage='arrange';render();return;}
  if(button.id==='gappaRandom'){order=[...selected];for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}stage='random';render();return;}
  if(button.dataset.shift!==undefined){const i=Number(button.dataset.shift),j=i+Number(button.dataset.direction);[order[i],order[j]]=[order[j],order[i]];render();return;}
  if(button.id==='gappaConfirmPlay'){
    const cards=[...order],claim=s.claim||chosenRank;selected=[];order=[];stage='choose';action('gappaPlay',{cards,claim});
  }
}
