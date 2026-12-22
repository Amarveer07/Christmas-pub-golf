import {eventRef} from './config.js?v=3';
import {defaultEvent,isCurrentSchema,normalise,escapeHtml as E,fmt,scoreboard,individualScores,stageComplete,countComplete,progressState,nextPendingStageId,teamStageValid,baseScore,stageScore,stageAdj,globalAdj,memberRoster,getStage,getTeam} from './logic.js?v=4';
import {onValue} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';
const $=s=>document.querySelector(s),page=document.body.dataset.page;
const time=ts=>Number.isFinite(ts)?new Date(ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
const badge=(txt,kind='')=>`<span class="chip ${kind}">${E(txt)}</span>`;
const target=a=>a.playerId?(a.playerName||'Player'):(a.teamName||'Team');
const stageName=s=>s.kind==='hole'?`Hole ${s.number} · ${s.venue}`:`Challenge · ${s.title}`;
function stageBox(e,s){
 const state=progressState(e,s);
 return `<article class="stage-row ${state==='CURRENT'?'is-current':''} ${state==='COUNTED'?'is-done':''}">
 <div class="stage-icon">${s.kind==='challenge'?'🎯':s.number}</div>
 <div class="stage-main"><div class="stage-upper"><strong>${E(stageName(s))}</strong>${badge(state,state==='COUNTED'?'green':state==='SKIPPED'?'muted':state==='CURRENT'?'gold':'')}</div>
 ${s.kind==='hole'?`<div class="stage-drink">${E(s.drink||'Drink TBC')}</div>`:''}
 <p>${E(s.rule||'No special rule added.')}</p>${s.notes?`<p class="stage-notes">${E(s.notes)}</p>`:''}</div></article>`;
}
function tableRank(e){
 const entries=scoreboard(e);return `<div class="rank-list">${entries.map((r,i)=>`<a href="teams.html#${encodeURIComponent(r.team.id)}" class="rank-item" style="--team:${E(r.team.color)}">
 <span class="rank-num ${i===0?'first':''}">${i+1}</span><span class="team-emoji">${E(r.team.icon)}</span><div class="rank-label"><strong>${E(r.team.name)}</strong><small>${r.team.members.map(p=>E(p.name)).join(' & ')}</small></div><span class="rank-points">${fmt(r.points)}</span></a>`).join('')}</div>`;
}
function latest(e,limit=6){
 const list=(e.adjustments||[]).slice().reverse().slice(0,limit);
 return list.length?`<div class="adjustments">${list.map(a=>`<div class="adjustment"><span class="points-pill ${a.points<0?'negative':'positive'}">${a.points>0?'+':''}${fmt(a.points)}</span><div class="grow"><strong>${E(a.playerName||a.teamName||getTeam(e,a.teamId)?.name||'Team')}</strong><span>${E(a.reason)}${a.stageId?` · ${E(stageName(getStage(e,a.stageId)||{kind:'challenge',title:'Stage'}))}`:' · Overall bonus / penalty'}</span></div></div>`).join('')}</div>`:'<p class="subtle">Nothing awarded yet.</p>';
}
function card(title,children,tag='') {return `<section class="panel"><div class="panel-heading"><h2>${title}</h2>${tag}</div>${children}</section>`}
function home(e){
 const n=countComplete(e),max=e.stages.length, cur=getStage(e,e.currentStageId)||getStage(e,nextPendingStageId(e)),done=e.finished;
 return `<div class="home-grid"><div>
 ${card('🏆 Live leaderboard',tableRank(e)+`<div class="panel-bottom"><span>Lowest total wins · ${n} of ${max} stages counted</span><a href="scorecard.html">Full scorecard ›</a></div>`,badge(done?'EVENT FINISHED':'● LIVE',done?'gold':'green'))}
 ${card('⚠ Penalties & bonuses',latest(e,5)+`<div class="panel-bottom"><span>Every adjustment shows who and why.</span><a href="scorecard.html#adjustments">All adjustments ›</a></div>`)}
 </div><div>
 ${card('📍 Current stage',cur?`<div class="current-stage"><div class="current-icon">${cur.kind==='hole'?'⛳':'🎯'}</div><span class="eyebrow">${E(cur.kind==='hole'?`HOLE ${cur.number}`:'BETWEEN-PUB CHALLENGE')}</span><h3>${E(cur.kind==='hole'?cur.venue:cur.title)}</h3>${cur.kind==='hole'?`<p class="featured-drink">${E(cur.drink)}</p>`:''}<p>${E(cur.rule)}</p></div>`:'<p>No stages added.</p>',badge(done?'FINAL':'IN PROGRESS','gold'))}
 ${card('❄️ Night progress',`<div class="progress-top"><strong>${n} / ${max}</strong><span>scoring stages counted</span></div><div class="progress-track"><span style="width:${max?Math.round(n/max*100):0}%"></span></div><div class="compact-route">${e.stages.map(s=>`<span title="${E(stageName(s))}" class="progress-dot ${stageComplete(e,s)?'counted':e.skipped.includes(s.id)?'skipped':s.id===e.currentStageId?'selected':''}">${s.kind==='challenge'?'★':s.number}</span>`).join('')}</div><a class="text-link" href="route.html">See the full route ›</a>`)}
 </div></div>`;
}
function signed(n){
 return n < 0 ? `−${fmt(-n)}` : n > 0 ? `+${fmt(n)}` : '0';
}
function memberRow(person, stats){
 const {sips, adjustments, pending} = stats;
 const total = sips + adjustments;
 const notes = [];
 if (adjustments) notes.push(`${fmt(sips)} ${sips === 1 ? 'sip' : 'sips'} ${signed(adjustments)}`);
 if (pending !== null) notes.push(`${fmt(pending)} pending`);
 return `<div class="member">
   <span aria-hidden="true">⛄</span>
   <div class="member-label"><strong>${E(person.name)}</strong>
    ${notes.length ? `<small>${notes.join(' · ')}</small>` : ''}
   </div>
   <span class="member-score">${fmt(total)} <small>${Math.abs(total)===1?'pt':'pts'}</small></span>
  </div>`;
}
function teams(e){
 const {players,shared} = individualScores(e);
 const totals = new Map(scoreboard(e).map(r => [r.team.id,r.points]));
 return `<div class="team-grid">${e.teams.map(t=>{
  const sharedPoints = shared.get(t.id);
  return `<article class="panel team-panel" id="${E(t.id)}" style="--team:${E(t.color)}">
    <div class="team-icon">${E(t.icon)}</div>
    <p class="eyebrow">${t.members.length===2?'FESTIVE DUO':'FESTIVE TEAM'}</p>
    <h2>${E(t.name)}</h2>
    <div class="team-members">${t.members.map(p=>memberRow(p,players.get(p.id))).join('')}</div>
    ${sharedPoints ? `<div class="team-shared"><span>Team-only points</span><strong>${signed(sharedPoints)}</strong></div>` : ''}
    <div class="team-scoreline"><span>Team total</span><strong>${fmt(totals.get(t.id))}</strong></div>
   </article>`;
 }).join('')}</div>`;
}
function stagesTable(e){
 // Each stage is a separate COLUMN, including the two between-pub challenges.
 // This keeps the requested 9 holes + 2 challenge stages in a single timeline.
 let challengeNo=0;
 const cols=e.stages.map(s=>({stage:s,short:s.kind==='challenge'?`C${++challengeNo}`:`H${s.number}`}));
 const header=cols.map(({stage:s,short})=>`<th title="${E(s.kind==='challenge'?s.title:s.venue)}"><div>${E(short)}</div><small>${E(s.kind==='challenge'?s.title:s.venue)}</small></th>`).join('');
 const ranking=scoreboard(e);
 const rows=e.teams.map(t=>{
  const total=ranking.find(r=>r.team.id===t.id)?.points||0;
  return `<tr><th class="scorecard-team" style="--team:${E(t.color)}"><span>${E(t.icon)}</span><strong>${E(t.name)}</strong></th>${cols.map(({stage:s})=>{
   const score=stageScore(e,s,t),eligible=stageComplete(e,s),skipped=e.skipped.includes(s.id);
   return `<td class="${skipped?'cell-skipped':eligible?'cell-counted':'cell-pending'}">${skipped?'<span class="pending">SKIP</span>':score===null?'<span class="pending">—</span>':`<strong>${fmt(score)}</strong>${!eligible?'<small>pending</small>':''}`}</td>`;
  }).join('')}<td class="scorecard-total"><strong>${fmt(total)}</strong></td></tr>`;
 }).join('');
 const status=cols.map(({stage:s})=>`<td class="${e.skipped.includes(s.id)?'cell-skipped':stageComplete(e,s)?'cell-counted':'cell-pending'}">${E(e.skipped.includes(s.id)?'SKIP':stageComplete(e,s)?'✓ DONE':'PENDING')}</td>`).join('');
 const width=Math.max(810,230+cols.length*88);
 return `<div class="table-scroll"><table class="score-table scorecard-wide" style="min-width:${width}px"><thead><tr><th>TEAM</th>${header}<th>TOTAL</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th>STAGE STATUS</th>${status}<td>—</td></tr></tfoot></table></div>`;
}
function playerBreakdown(e){
 return e.teams.map(t=>`<details class="breakdown"><summary><span>${E(t.icon)} ${E(t.name)}</span><span>View player scores ▾</span></summary><div class="breakdown-table-wrap"><table class="person-table"><thead><tr><th>Stage</th><th>Player scores</th><th>Team</th></tr></thead><tbody>${e.stages.map(s=>{
 const v=e.scores?.[s.id]?.[t.id],roster=memberRoster(e,s,t),score=stageScore(e,s,t);
 return `<tr><td>${E(s.kind==='challenge'?s.title:`H${s.number}`)}</td><td>${s.kind==='challenge'?'Team challenge':roster.map(p=>`${E(p.name)}: ${v?.players?.[p.id]??'—'}`).join(' · ')}</td><td>${score===null?'—':fmt(score)}</td></tr>`;}).join('')}</tbody></table></div></details>`).join('');
}
function scorecard(e){return `${card('📊 Full scorecard',`<p class="subtle">Swipe sideways to see all nine hole columns and two challenge columns. An incomplete stage is visible but does not count towards the leaderboard.</p>${stagesTable(e)}`)}
 ${card('👥 Individual sip counts',`<p class="subtle">Tap any team to see both players’ recorded sips at each hole.</p>${playerBreakdown(e)}`)}
 <div id="adjustments">${card('⚠ All penalties & bonuses',latest(e,999))}</div>`}
function route(e){return `${card('🗺️ The Christmas route',`<p class="subtle">Nine pubs, two additional scoring challenges. All venue, drink and challenge rules can be edited by the referee.</p><div class="route-list">${e.stages.map(s=>stageBox(e,s)).join('')}</div>`)}`}
function render(e,message=''){
 $('#mast-kicker').textContent=e.meta?.subtitle||'CHRISTMAS EDITION';
 $('#mast-title').textContent=page==='home'?'Christmas Pub Golf':({teams:'The Festive Teams',scorecard:'Full Scorecard',route:'Our Christmas Route'}[page]);
 $('#mast-subtitle').textContent=e.meta?.description||'Live scores, nine stops and two challenges';
 $('#mast-progress').textContent=e.finished?'🏆 EVENT FINISHED':`${countComplete(e)} / ${e.stages.length} STAGES`;
 $('#content').innerHTML=(message?`<div class="notice">${E(message)}</div>`:'')+({home,teams,scorecard,route}[page]?.(e)||'');
}
render(defaultEvent(),'Preview data. The referee can initialise the event after deployment.');
onValue(eventRef,snap=>{const v=snap.val();if(isCurrentSchema(v))render(normalise(v));else if(v)render(defaultEvent(),'A previous event schema exists here. Sign in as referee to initialise the new Christmas edition.');else render(defaultEvent(),'The Christmas event is not live yet. Sign in as referee to start it.');},err=>{console.error(err);render(defaultEvent(),'Live scores are unavailable. Check the Firebase rules for events/christmas-2026.');});
