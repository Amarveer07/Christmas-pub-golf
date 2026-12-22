import {app,eventRef,REF_UID} from './config.js?v=3';
import {defaultEvent,normalise,isCurrentSchema,clone,escapeHtml as E,ID,fmt,colorSafe,scoreboard,stageComplete,teamStageValid,baseScore,stageScore,getTeam,getStage,memberRoster,nextPendingStageId,record,snapshot,countComplete} from './logic.js?v=4';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {onValue,get,runTransaction,set} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';
const $=id=>document.getElementById(id);
const auth=getAuth(app);
const state={event:null,authed:false,tab:'scores',stageId:'h1',teamId:'trees',teamDraft:null,stageDraft:null,presetDraft:null,unsubscribe:null,busy:false};
const message=(text,isError=false)=>{$('admin-message').textContent=text||'';$('admin-message').className=isError?'banner-message error-msg':'banner-message success-msg';$('admin-message').hidden=!text;};
const radioStage=e=>e.stages.find(s=>s.id===state.stageId)||e.stages[0];
const radioTeam=e=>e.teams.find(t=>t.id===state.teamId)||e.teams[0];
const selectOpt=(v,label,selected)=>`<option value="${E(v)}" ${String(v)===String(selected)?'selected':''}>${E(label)}</option>`;
const stageTitle=s=>s?.kind==='challenge'?`🎯 ${s.title}`:`⛳ Hole ${s?.number} — ${s?.venue}`;
const mayEdit=()=>state.event && !state.event.finished;
const numbers=()=>({min:-99,max:999});
function validateInteger(raw,min,max,label){const x=Number(raw);if(raw===''||!Number.isInteger(x)||x<min||x>max)throw Error(`${label} must be a whole number from ${min} to ${max}.`);return x;}
function allTies(e){const ranks=scoreboard(e);const groups=new Map();for(const r of ranks){const k=String(r.points);groups.set(k,[...(groups.get(k)||[]),r.team.id]);}return [...groups].filter(([,ids])=>ids.length>1);}
function announce(error){console.error(error);message(`${error.code?`${error.code}: `:''}${error.message||String(error)}`,true);}
async function commit(label,mutate,{allowFinished=false}={}){
 if(!state.authed)throw Error('Please sign in first.');
 if(!state.event || !isCurrentSchema(state.event))throw Error('Christmas event is not initialised.');
 if(state.busy)throw Error('Another change is being saved.');
 state.busy=true;
 try{
  const result=await runTransaction(eventRef,raw=>{
   if(!isCurrentSchema(raw))return;
   const e=normalise(raw);
   if(e.finished&&!allowFinished)return;
   record(e,label);
   mutate(e);
   return e;
  },{applyLocally:false});
  if(!result.committed)throw Error('Save was not applied. The event may be locked or changed; refresh and try again.');
  state.event=normalise(result.snapshot.val());
  message(`✓ ${label}`);
  render();
 }finally{state.busy=false;}
}
async function undo(){
 if(state.busy||!mayEdit())return;
 state.busy=true;
 try{
  const result=await runTransaction(eventRef,raw=>{
   if(!isCurrentSchema(raw)||raw.finished||!raw.history?.length)return;
   const h=clone(raw.history);const last=h.pop();
   const restored=normalise(last.before);restored.history=h;
   restored.activity=[{id:ID('undo'),label:`Undid: ${last.label}`,at:Date.now()},...(raw.activity||[])].slice(0,40);
   return restored;
  },{applyLocally:false});
  if(!result.committed)throw Error('There is no action to undo, or the event is locked.');
  state.event=normalise(result.snapshot.val());message('✓ Last action undone');render();
 }finally{state.busy=false;}
}
function showTab(tab){state.tab=tab;document.querySelectorAll('[data-admin-tab]').forEach(n=>n.classList.toggle('active',n.dataset.adminTab===tab));document.querySelectorAll('[data-admin-view]').forEach(n=>n.hidden=n.dataset.adminView!==tab);if(state.event){if(tab==='teams')state.teamDraft=clone(state.event.teams);if(tab==='stages')state.stageDraft=clone(state.event.stages);if(tab==='settings')state.presetDraft=clone(state.event.presets);render();}}
function meta(e){
 $('mast-kicker').textContent=e.meta?.subtitle||'CHRISTMAS EDITION';
 $('mast-title').textContent='Referee Control';
 $('mast-subtitle').textContent=e.meta?.description||'';
 $('mast-progress').textContent=e.finished?'🏆 EVENT FINISHED':`${countComplete(e)} / ${e.stages.length} STAGES`;
 $('status-chip').textContent=e.finished?'🔒 Event finished':'● Live event';
 $('status-chip').className=e.finished?'chip gold':'chip green';
}
function render(){
 const e=state.event;if(!isCurrentSchema(e))return;
 meta(e);
 if(!e.stages.some(s=>s.id===state.stageId))state.stageId=e.currentStageId||e.stages[0]?.id;
 if(!e.teams.some(t=>t.id===state.teamId))state.teamId=e.teams[0]?.id;
 $('locked-warning').hidden=!e.finished;
 $('scores-controls').disabled=e.finished;
 $('adjust-controls').disabled=e.finished;
 $('teams-controls').disabled=e.finished;
 $('stages-controls').disabled=e.finished;
 $('settings-controls').disabled=false; // Keep Reopen Event accessible when scoring is locked.
 for(const id of ['event-name','event-subtitle','event-description','presets-add','presets-save','reset-scores'])$(id).disabled=e.finished;
 $('edit-presets').querySelectorAll('input,select,button').forEach(el=>el.disabled=e.finished);
 renderScore(e);
 renderAdjust(e);
 if(state.tab==='teams')renderTeamsEditor();
 if(state.tab==='stages')renderStagesEditor();
 if(state.tab==='settings'){renderSettings();$('edit-presets').querySelectorAll('input,select,button').forEach(el=>el.disabled=e.finished);}
 $('undo').disabled=e.finished||!(e.history||[]).length;
 $('finish').hidden=e.finished;$('reopen').hidden=!e.finished;
 $('admin-activity').innerHTML=(e.activity||[]).slice(0,8).map(a=>`<div class="action-row"><span>${E(a.label)}</span><small>${new Date(a.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</small></div>`).join('')||'<p class="subtle">No changes yet.</p>';
}
const racePlaces = [
 {name:'1st', points:-2}, {name:'2nd', points:-1}, {name:'3rd', points:0},
 {name:'4th', points:1}, {name:'5th', points:2}
];
const challengeMin = -99, challengeMax = 999;
function challengeEditor(stage,team,score){
 const race = /\bpairs?['’]?\s+race\b/i.test(stage.title?.trim() || '');
 const places = race ? `<div class="race-places" role="group" aria-label="Pairs Race finishing place">
  ${racePlaces.map(({name,points})=>`<button type="button" data-place-points="${points}" aria-pressed="${points===score}">
   <span>${name}</span><strong>${points>0?'+':''}${String(points).replace('-', '−')}</strong>
  </button>`).join('')}
 </div>` : '';
 return `<div class="challenge-entry">
   <label for="challenge-points">${E(team.name)} · Challenge points</label>
   ${places}
   <div class="stepper challenge-stepper">
    <button type="button" data-challenge-step="-1" aria-label="Subtract one point">−</button>
    <input id="challenge-points" type="text" inputmode="text" autocomplete="off" spellcheck="false"
     autocapitalize="off" placeholder="—" aria-describedby="challenge-hint" value="${Number.isInteger(score) ? score : ''}">
    <button type="button" data-challenge-step="1" aria-label="Add one point">+</button>
   </div>
   <small id="challenge-hint">${race?'Tap a place or enter points, then save.':'Use − or +, or type a score. Enter 0 for no points.'}</small>
  </div>`;
}
// A missing entry must stay distinct from an explicitly confirmed zero.
function readChallenge(input){
 const text = input.value.trim().replace(/^−/,'-');
 if (!/^[+-]?\d+$/.test(text)) return null;
 const score = Number(text);
 return score >= challengeMin && score <= challengeMax ? score : null;
}
function syncChallenge(input){
 const score = readChallenge(input);
 input.setCustomValidity(score===null ? `Enter a whole number from ${challengeMin} to ${challengeMax}, including 0 for no points.` : '');
 for (const button of $('score-editor').querySelectorAll('[data-place-points]')){
  button.setAttribute('aria-pressed',String(Number(button.dataset.placePoints)===score));
 }
}
function renderScore(e){
 const s=radioStage(e), t=radioTeam(e); if(!s||!t){$('score-editor').innerHTML='<p>Add a team and stage first.</p>';return;}
 $('stage-jump').innerHTML=e.stages.map(x=>selectOpt(x.id,stageTitle(x),s.id)).join('');
 $('stage-view-name').textContent=stageTitle(s);
 $('stage-view-rule').textContent=s.rule||'';
 $('stage-view-drink').textContent=s.kind==='hole'?s.drink:'Team challenge';
 $('stage-status').textContent=e.skipped.includes(s.id)?'SKIPPED':stageComplete(e,s)?'✓ COUNTED':e.completed.includes(s.id)?'INCOMPLETE':s.id===e.currentStageId?'CURRENT':'NOT COMPLETED';
 $('stage-status').className=`chip ${stageComplete(e,s)?'green':e.skipped.includes(s.id)?'muted':'gold'}`;
 $('official-stage').textContent=stageTitle(getStage(e,e.currentStageId)||s);
 $('team-pills').innerHTML=e.teams.map(x=>`<button type="button" data-pick-team="${E(x.id)}" class="team-tab ${x.id===t.id?'active':''}" style="--team:${E(colorSafe(x.color))}">${E(x.icon)} ${E(x.name.replace(/^Team /,''))}</button>`).join('');
 const row=e.scores?.[s.id]?.[t.id];
 const roster=memberRoster(e,s,t);
 $('score-editor').innerHTML=s.kind==='hole'?`<div class="sip-grid">${roster.map(p=>`<label class="sip-box"><strong>${E(p.name)}</strong><span>SIPS</span><div class="stepper"><button type="button" data-step="-1" data-person="${E(p.id)}">−</button><input data-sip="${E(p.id)}" type="number" min="0" max="999" step="1" inputmode="numeric" placeholder="—" value="${row?.players?.[p.id]??''}" aria-label="${E(p.name)} sips"><button type="button" data-step="1" data-person="${E(p.id)}">+</button></div></label>`).join('')}</div><p class="subtle">Enter both players' sips. A blank box means not recorded; zero is a valid score.</p>`:
 challengeEditor(s,t,row?.points);
 $('score-live-total').textContent=teamStageValid(e,s,t)?fmt(stageScore(e,s,t)):'—';
 $('clear-score').disabled=!row||e.finished;
 $('stage-mark').disabled=e.finished||stageComplete(e,s)||e.skipped.includes(s.id);
 $('stage-mark').textContent=e.completed.includes(s.id)?'✓ Stage marked complete':'✓ Complete stage & move on';
 $('stage-skip').disabled=e.finished||e.skipped.includes(s.id);
 $('stage-restore').hidden=!e.skipped.includes(s.id);
 $('stage-restore').disabled=e.finished;
 $('stage-jump-current').disabled=e.finished||s.id===e.currentStageId;
 $('stage-review-hint').textContent=s.id===e.currentStageId?'You are viewing the official current stage.':'You are reviewing a different stage. This does not change official progress unless you press Set as current.';
 const stats=e.teams.map(x=>`${x.icon} ${x.name.replace(/^Team /,'')}: ${teamStageValid(e,s,x)?fmt(stageScore(e,s,x)):'PENDING'}`).join('  ·  ');
 $('score-stage-summary').textContent=stats;
}
function renderAdjust(e){
 const t=radioTeam(e);
 const teamSelect=$('adjust-team');const value=teamSelect.value || t?.id;
 teamSelect.innerHTML=e.teams.map(x=>selectOpt(x.id,`${x.icon} ${x.name}`,value)).join('');
 updatePlayerSelect();
 const stageValue=$('adjust-stage').value||e.currentStageId;
 $('adjust-stage').innerHTML=selectOpt('','✨ Overall (counts immediately)',stageValue)+e.stages.map(s=>selectOpt(s.id,stageTitle(s),stageValue)).join('');
 const preset=$('adjust-preset');const current=preset.value;
 preset.innerHTML='<option value="">Custom adjustment</option>'+e.presets.map(p=>selectOpt(p.id,`${p.label} (${p.points>0?'+':''}${p.points})`,current)).join('');
 $('adjust-list').innerHTML=(e.adjustments||[]).slice().reverse().map(a=>`<div class="adjust-row"><span class="points-pill ${a.points<0?'negative':'positive'}">${a.points>0?'+':''}${fmt(a.points)}</span><div class="grow"><strong>${E(a.playerName||a.teamName||getTeam(e,a.teamId)?.name||'Team')}</strong><span>${E(a.reason)} · ${a.stageId?E(stageTitle(getStage(e,a.stageId)||{kind:'challenge',title:'Previous stage'})):'Overall'}</span></div><button type="button" data-delete-adjust="${E(a.id)}" class="tiny-btn" title="Remove adjustment" ${e.finished?'disabled':''}>×</button></div>`).join('')||'<p class="subtle">No penalties or bonuses recorded.</p>';
}
function updatePlayerSelect(){
 const e=state.event;const t=getTeam(e,$('adjust-team').value)||e.teams[0];const select=$('adjust-person');const v=select.value;
 select.innerHTML=selectOpt('','Entire team',v)+(t?.members||[]).map(p=>selectOpt(p.id,p.name,v));
}
async function saveScore(nextTeam=false){
 const e=state.event,s=radioStage(e),t=radioTeam(e);if(!mayEdit())throw Error('Reopen the event before editing.');
 let recordData;
 if(s.kind==='challenge'){
  const input = $('challenge-points');
  syncChallenge(input);
  if (!input.reportValidity()) return;
  recordData = {points:readChallenge(input)};
 }
 else{
  recordData={players:{}};
  for(const p of memberRoster(e,s,t)){
   const el=document.querySelector(`[data-sip="${CSS.escape(p.id)}"]`);
   if(!el)throw Error(`Missing input for ${p.name}`);
   recordData.players[p.id]=validateInteger(el.value,0,999,`${p.name}'s sips`);
  }
  if(!memberRoster(e,s,t).length)throw Error('This team has no players. Add players first.');
 }
 await commit(`Saved ${t.name} · ${stageTitle(s)}`,d=>{d.scores[s.id] ||= {};d.scores[s.id][t.id]=recordData;});
 if(nextTeam){const idx=e.teams.findIndex(x=>x.id===t.id);state.teamId=e.teams[(idx+1)%e.teams.length].id;render();}
}
function selectNextStage(e,s){const i=e.stages.findIndex(x=>x.id===s.id);return e.stages.slice(i+1).find(x=>!e.completed.includes(x.id)&&!e.skipped.includes(x.id))?.id||e.stages.slice(i+1)[0]?.id||s.id;}
async function completeStage(){const e=state.event,s=radioStage(e);if(e.skipped.includes(s.id))throw Error('Restore the skipped stage before completing it.');
 const missing=e.teams.filter(t=>!teamStageValid(e,s,t)).map(t=>t.name);
 if(missing.length)throw Error(`Still missing scores for: ${missing.join(', ')}. You can leave them blank and move elsewhere, or skip the entire stage.`);
 const next=selectNextStage(e,s);
 await commit(`Completed ${stageTitle(s)}`,d=>{
  d.completed=[...new Set([...d.completed,s.id])];d.skipped=d.skipped.filter(id=>id!==s.id);
  d.completedRosters[s.id] ||= {};
  for(const t of d.teams)d.completedRosters[s.id][t.id] ||= clone(t.members);
  d.currentStageId=next;
 });state.stageId=next;render();
}
async function skipStage(){const e=state.event,s=radioStage(e);if(!window.confirm(`Skip ${stageTitle(s)} for all teams? It won't count, and you can restore it or Undo.`))return;
 const next=selectNextStage(e,s);
 await commit(`Skipped ${stageTitle(s)}`,d=>{d.skipped=[...new Set([...d.skipped,s.id])];d.completed=d.completed.filter(id=>id!==s.id);d.currentStageId=next;});state.stageId=next;render();}
function renderTeamsEditor(){const e=state.event;if(!state.teamDraft)state.teamDraft=clone(e.teams);
 $('edit-teams').innerHTML=state.teamDraft.map((t,ti)=>`<div class="edit-card" data-team-index="${ti}"><div class="edit-team-head"><label class="field">Team name<input class="input" data-team-field="name" value="${E(t.name)}"></label><label class="field">Icon<input class="input" data-team-field="icon" maxlength="8" value="${E(t.icon)}"></label><label class="field">Theme<input class="color-input" type="color" data-team-field="color" value="${E(colorSafe(t.color))}"></label></div><div class="edit-player-list">${t.members.map((p,pi)=>`<div class="edit-player" data-player-index="${pi}"><input class="input" data-player-name value="${E(p.name)}" aria-label="Player name"><select data-move-player aria-label="Move player to team"><option value="">Move to team…</option>${state.teamDraft.filter(x=>x.id!==t.id).map(x=>selectOpt(x.id,x.name,'')).join('')}</select><button type="button" class="tiny-btn" data-remove-player title="Remove player">×</button></div>`).join('')}</div><div class="edit-actions"><button type="button" class="btn subtle-btn" data-add-player>+ Player</button><button type="button" class="btn muted-btn" data-remove-team>Remove team</button></div></div>`).join('');
}
function renderStagesEditor(){const e=state.event;if(!state.stageDraft)state.stageDraft=clone(e.stages);
 $('edit-stages').innerHTML=state.stageDraft.map((s,i)=>`<div class="edit-card stage-edit" data-stage-index="${i}"><div class="edit-stage-head"><span class="stage-step">${s.kind==='challenge'?'🎯':`⛳ ${s.number}`}</span><select data-stage-kind><option value="hole" ${s.kind==='hole'?'selected':''}>Drinking hole</option><option value="challenge" ${s.kind==='challenge'?'selected':''}>Between-pub challenge</option></select><div class="edit-move"><button type="button" data-move-stage="-1" aria-label="Move up" ${i===0?'disabled':''}>↑</button><button type="button" data-move-stage="1" aria-label="Move down" ${i===state.stageDraft.length-1?'disabled':''}>↓</button><button type="button" data-remove-stage title="Remove stage">×</button></div></div><div class="stage-edit-fields"><label class="field">${s.kind==='hole'?'Pub / venue':'Challenge title'}<input class="input" data-stage-field="${s.kind==='hole'?'venue':'title'}" value="${E(s.kind==='hole'?s.venue:s.title)}"></label>${s.kind==='hole'?`<label class="field">Drink<input class="input" data-stage-field="drink" value="${E(s.drink||'')}"></label>`:''}<label class="field wide">Rule / instructions<textarea class="input" data-stage-field="rule" rows="2">${E(s.rule||'')}</textarea></label><label class="field wide">Additional notes (optional)<input class="input" data-stage-field="notes" value="${E(s.notes||'')}"></label></div></div>`).join('');
}
function renumberStages(){let n=0;state.stageDraft.forEach(s=>{if(s.kind==='hole')s.number=++n;else delete s.number;});}
function renderSettings(){const e=state.event;
 $('event-name').value=e.meta?.name||'Christmas Pub Golf';$('event-subtitle').value=e.meta?.subtitle||'';$('event-description').value=e.meta?.description||'';
 if(!state.presetDraft)state.presetDraft=clone(e.presets);
 $('edit-presets').innerHTML=state.presetDraft.map((p,i)=>`<div class="preset-row" data-preset-index="${i}"><input class="input" data-preset-field="label" value="${E(p.label)}" aria-label="Rule name"><input class="input" data-preset-field="points" type="number" min="-99" max="999" step="1" value="${E(p.points)}" aria-label="Points"><select data-preset-field="target"><option value="person" ${p.target==='person'?'selected':''}>Player</option><option value="team" ${p.target==='team'?'selected':''}>Team</option></select><button type="button" data-remove-preset class="tiny-btn">×</button></div>`).join('');
 $('finish').disabled=e.finished;$('reopen').disabled=!e.finished;
 const ranks=scoreboard(e);const ties=allTies(e);
 $('tie-editor').innerHTML=ties.length?`<div class="notice"><strong>Tied scores:</strong> use the ↑ buttons to manually decide the order before finishing.</div>${ties.map(([pts,ids])=>`<div class="tie-group"><strong>${E(fmt(Number(pts)))} points</strong>${ids.map((id,i)=>{const t=getTeam(e,id);return `<div class="tie-entry"><span>${E(t?.icon)} ${E(t?.name)}</span><button class="btn subtle-btn" type="button" data-tie-up="${E(id)}" ${i===0||e.finished?'disabled':''}>↑ Rank higher</button></div>`}).join('')}</div>`).join('')}`:'<p class="subtle">No tied teams at present.</p>';
}
function updateScoreTotalPreview(){const e=state.event,s=radioStage(e);if(!s)return;const t=radioTeam(e);let val=null;
 if(s.kind==='challenge'){
  const input = $('challenge-points');
  syncChallenge(input);
  val = readChallenge(input);
 }
 else{const arr=[...document.querySelectorAll('[data-sip]')];if(arr.length&&arr.every(x=>x.value!==''&&Number.isInteger(Number(x.value))&&Number(x.value)>=0))val=arr.reduce((a,x)=>a+Number(x.value),0);}
 $('score-live-total').textContent=val===null?'—':fmt(val+(e.adjustments||[]).filter(a=>a.stageId===s.id&&a.teamId===t.id).reduce((v,a)=>v+a.points,0));
}
function initClicks(){
 $('login-form').addEventListener('submit',async ev=>{ev.preventDefault();$('login-error').hidden=true;$('signin').disabled=true;
  try{const c=await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);if(c.user.uid!==REF_UID){await signOut(auth);throw Error('This account is not the authorised referee.');}$('password').value='';}
  catch(error){$('login-error').textContent=`Sign-in failed: ${error.code||error.message}. Check the email, password and Firebase Authentication settings.`;$('login-error').hidden=false;console.error(error);}
  finally{$('signin').disabled=false;}
 });
 $('signout').addEventListener('click',()=>signOut(auth));
 document.querySelectorAll('[data-admin-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.adminTab)));
 $('stage-jump').addEventListener('change',ev=>{state.stageId=ev.target.value;render();});
 $('team-pills').addEventListener('click',ev=>{const b=ev.target.closest('[data-pick-team]');if(b){state.teamId=b.dataset.pickTeam;render();}});
 $('stage-prev').addEventListener('click',()=>{const e=state.event,i=e.stages.findIndex(s=>s.id===state.stageId);state.stageId=e.stages[Math.max(0,i-1)]?.id;render();});
 $('stage-next').addEventListener('click',()=>{const e=state.event,i=e.stages.findIndex(s=>s.id===state.stageId);state.stageId=e.stages[Math.min(e.stages.length-1,i+1)]?.id;render();});
 $('score-editor').addEventListener('click',ev=>{
  const button = ev.target.closest('button');
  if (!button || !mayEdit()) return;
  const challenge = $('challenge-points');
  if (challenge){
   if (button.hasAttribute('data-place-points')){
    challenge.value = button.dataset.placePoints;
   } else if (button.hasAttribute('data-challenge-step')){
    const current = readChallenge(challenge);
    if (current===null && challenge.value.trim()!==''){
     syncChallenge(challenge);
     challenge.reportValidity();
     return;
    }
    const next = (current ?? 0) + Number(button.dataset.challengeStep);
    challenge.value = Math.max(challengeMin,Math.min(challengeMax,next));
   }
  } else {
   const input = button.closest('.stepper')?.querySelector('[data-sip]');
   if (!input) return;
   input.value = Math.max(0,(Number(input.value)||0)+Number(button.dataset.step));
  }
  updateScoreTotalPreview();
 });
 $('score-editor').addEventListener('input',updateScoreTotalPreview);
 $('score-save').addEventListener('click',()=>saveScore().catch(announce));
 $('score-save-next').addEventListener('click',()=>saveScore(true).catch(announce));
 $('clear-score').addEventListener('click',async()=>{const e=state.event,s=radioStage(e),t=radioTeam(e);if(!window.confirm(`Clear ${t.name}'s score for ${stageTitle(s)}?`))return;try{await commit(`Cleared ${t.name} · ${stageTitle(s)}`,d=>{if(d.scores[s.id])delete d.scores[s.id][t.id];d.completed=d.completed.filter(id=>id!==s.id);});}catch(err){announce(err)}});
 $('stage-mark').addEventListener('click',()=>completeStage().catch(announce));
 $('stage-skip').addEventListener('click',()=>skipStage().catch(announce));
 $('stage-restore').addEventListener('click',()=>{const s=radioStage(state.event);commit(`Restored ${stageTitle(s)}`,e=>{e.skipped=e.skipped.filter(id=>id!==s.id);}).catch(announce);});
 $('stage-jump-current').addEventListener('click',()=>{const s=radioStage(state.event);commit(`Current stage: ${stageTitle(s)}`,e=>{e.currentStageId=s.id;}).catch(announce);});
 $('jump-back-current').addEventListener('click',()=>{state.stageId=state.event.currentStageId;render();});
 $('adjust-team').addEventListener('change',updatePlayerSelect);
 $('adjust-preset').addEventListener('change',()=>{const p=state.event.presets.find(x=>x.id===$('adjust-preset').value);if(!p)return;$('adjust-reason').value=p.label;$('adjust-points').value=p.points;$('adjust-person').value=p.target==='team'?'':$('adjust-person').options[1]?.value||'';if(['Best Dressed','Best Team Picture'].includes(p.label))$('adjust-stage').value='';});
 $('adjust-form').addEventListener('submit',async ev=>{ev.preventDefault();if(!mayEdit())return;
  try{const e=state.event,t=getTeam(e,$('adjust-team').value),p=t?.members.find(m=>m.id===$('adjust-person').value),stageId=$('adjust-stage').value||null,points=validateInteger($('adjust-points').value,-99,999,'Penalty/bonus points'),reason=$('adjust-reason').value.trim();if(!t||!reason)throw Error('Select a team and enter a reason.');if(points===0)throw Error('An adjustment cannot be 0. Use a challenge score of 0 instead.');
   const adj={id:ID('adj'),teamId:t.id,teamName:t.name,playerId:p?.id||null,playerName:p?.name||null,stageId,points,reason,at:Date.now()};
   await commit(`${points>0?'+':''}${points} ${reason} — ${p?.name||t.name}`,d=>{d.adjustments.push(adj);});$('adjust-reason').value='';$('adjust-points').value='';$('adjust-preset').value='';
  }catch(err){announce(err)}
 });
 $('adjust-list').addEventListener('click',ev=>{const b=ev.target.closest('[data-delete-adjust]');if(!b)return;const a=state.event.adjustments.find(x=>x.id===b.dataset.deleteAdjust);if(!a||!window.confirm(`Remove ${a.reason} (${a.points>0?'+':''}${a.points})?`))return;commit(`Removed adjustment: ${a.reason}`,e=>{e.adjustments=e.adjustments.filter(x=>x.id!==a.id);}).catch(announce);});
 $('undo').addEventListener('click',()=>undo().catch(announce));
 $('finish').addEventListener('click',()=>finish().catch(announce));
 $('reopen').addEventListener('click',()=>{if(window.confirm('Reopen the event and unlock editing?'))commit('Reopened event',e=>{e.finished=false;},{allowFinished:true}).catch(announce);});
 $('event-form').addEventListener('submit',ev=>{ev.preventDefault();const meta={name:$('event-name').value.trim(),subtitle:$('event-subtitle').value.trim(),description:$('event-description').value.trim()};if(!meta.name)return announce(Error('Give your event a name.'));commit('Updated event details',e=>{e.meta=meta;}).catch(announce);});
 $('reset-scores').addEventListener('click',()=>{if(!window.confirm('Reset ALL scores, bonuses, penalties and event progress? The five teams, route and rules will stay. This can be undone once.'))return;commit('Reset event scores',e=>{e.scores={};e.adjustments=[];e.completed=[];e.skipped=[];e.completedRosters={};e.currentStageId=e.stages[0]?.id;e.tieOrder=[];e.finished=false;}).catch(announce);});
 $('team-save').addEventListener('click',()=>{const teams=clone(state.teamDraft||[]);if(!teams.length)return announce(Error('Keep at least one team.'));if(teams.some(t=>!t.name.trim()))return announce(Error('All teams need names.'));if(new Set(teams.flatMap(t=>t.members.map(p=>p.id))).size!==teams.reduce((v,t)=>v+t.members.length,0))return announce(Error('The same player cannot be on multiple teams.'));commit('Updated teams and players',e=>{e.teams=teams.map(t=>({...t,name:t.name.trim(),color:colorSafe(t.color),members:t.members.map(p=>({...p,name:p.name.trim()}))}));}).then(()=>state.teamDraft=clone(state.event.teams)).catch(announce);});
 $('team-add').addEventListener('click',()=>{state.teamDraft||=clone(state.event.teams);state.teamDraft.push({id:ID('team'),name:`Team ${state.teamDraft.length+1}`,color:'#147347',icon:'🎄',members:[]});renderTeamsEditor();});
 $('edit-teams').addEventListener('input',ev=>{const card=ev.target.closest('[data-team-index]');if(!card)return;const t=state.teamDraft[Number(card.dataset.teamIndex)];if(ev.target.dataset.teamField)t[ev.target.dataset.teamField]=ev.target.value;else if(ev.target.matches('[data-player-name]'))t.members[Number(ev.target.closest('[data-player-index]').dataset.playerIndex)].name=ev.target.value;});
 $('edit-teams').addEventListener('change',ev=>{const select=ev.target.closest('[data-move-player]');if(!select?.value)return;const row=select.closest('[data-player-index]'),teamIndex=Number(select.closest('[data-team-index]').dataset.teamIndex),personIndex=Number(row.dataset.playerIndex),destination=state.teamDraft.find(t=>t.id===select.value);if(destination){destination.members.push(state.teamDraft[teamIndex].members.splice(personIndex,1)[0]);renderTeamsEditor();}});
 $('edit-teams').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const box=b.closest('[data-team-index]');const i=Number(box.dataset.teamIndex);if(b.matches('[data-add-player]'))state.teamDraft[i].members.push({id:ID('person'),name:'New player'});else if(b.matches('[data-remove-player]')){const j=Number(b.closest('[data-player-index]').dataset.playerIndex);if(!window.confirm(`Remove ${state.teamDraft[i].members[j].name}? Previously completed stage snapshots will remain.`))return;state.teamDraft[i].members.splice(j,1);}else if(b.matches('[data-remove-team]')){if(!window.confirm(`Remove ${state.teamDraft[i].name} from the event?`))return;state.teamDraft.splice(i,1);}else return;renderTeamsEditor();});
 $('stages-add-hole').addEventListener('click',()=>{state.stageDraft||=clone(state.event.stages);state.stageDraft.push({id:ID('h'),kind:'hole',venue:'New pub',drink:'Drink TBC',rule:'',notes:''});renumberStages();renderStagesEditor();});
 $('stages-add-challenge').addEventListener('click',()=>{state.stageDraft||=clone(state.event.stages);state.stageDraft.push({id:ID('c'),kind:'challenge',title:'New challenge',rule:'',notes:''});renumberStages();renderStagesEditor();});
 $('edit-stages').addEventListener('input',ev=>{const card=ev.target.closest('[data-stage-index]');if(card&&ev.target.dataset.stageField)state.stageDraft[Number(card.dataset.stageIndex)][ev.target.dataset.stageField]=ev.target.value;});
 $('edit-stages').addEventListener('change',ev=>{if(!ev.target.matches('[data-stage-kind]'))return;const s=state.stageDraft[Number(ev.target.closest('[data-stage-index]').dataset.stageIndex)];s.kind=ev.target.value;if(s.kind==='hole'){s.venue||=s.title||'New pub';s.drink||='Drink TBC';}else s.title||=s.venue||'New challenge';renumberStages();renderStagesEditor();});
 $('edit-stages').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const box=b.closest('[data-stage-index]');const i=Number(box.dataset.stageIndex);if(b.matches('[data-remove-stage]')){if(!window.confirm(`Remove ${stageTitle(state.stageDraft[i])}? Existing scores will be excluded.`))return;state.stageDraft.splice(i,1);}else if(b.matches('[data-move-stage]')){const j=i+Number(b.dataset.moveStage);if(j<0||j>=state.stageDraft.length)return;[state.stageDraft[i],state.stageDraft[j]]=[state.stageDraft[j],state.stageDraft[i]];}else return;renumberStages();renderStagesEditor();});
 $('stages-save').addEventListener('click',()=>{const stages=clone(state.stageDraft||[]);if(!stages.length||stages.some(s=>!(s.kind==='challenge'?s.title:s.venue)?.trim()))return announce(Error('Each stage needs a venue or challenge title.'));commit('Updated route and stage rules',e=>{e.stages=stages;e.currentStageId=stages.some(s=>s.id===e.currentStageId)?e.currentStageId:stages[0].id;}).then(()=>state.stageDraft=clone(state.event.stages)).catch(announce);});
 $('presets-add').addEventListener('click',()=>{state.presetDraft||=clone(state.event.presets);state.presetDraft.push({id:ID('rule'),label:'New penalty',points:1,target:'person'});renderSettings();});
 $('edit-presets').addEventListener('input',ev=>{const box=ev.target.closest('[data-preset-index]');if(!box||!ev.target.dataset.presetField)return;const p=state.presetDraft[Number(box.dataset.presetIndex)];p[ev.target.dataset.presetField]=ev.target.dataset.presetField==='points'?Number(ev.target.value):ev.target.value;});
 $('edit-presets').addEventListener('change',ev=>{const box=ev.target.closest('[data-preset-index]');if(box&&ev.target.dataset.presetField)state.presetDraft[Number(box.dataset.presetIndex)][ev.target.dataset.presetField]=ev.target.value;});
 $('edit-presets').addEventListener('click',ev=>{const b=ev.target.closest('[data-remove-preset]');if(!b)return;state.presetDraft.splice(Number(b.closest('[data-preset-index]').dataset.presetIndex),1);renderSettings();});
 $('presets-save').addEventListener('click',()=>{const p=clone(state.presetDraft||[]);if(p.some(x=>!x.label.trim()||!Number.isInteger(x.points)))return announce(Error('Every preset needs a name and a whole-number point value.'));commit('Updated penalty / bonus presets',e=>{e.presets=p;}).then(()=>state.presetDraft=clone(state.event.presets)).catch(announce);});
 $('tie-editor').addEventListener('click',ev=>{const b=ev.target.closest('[data-tie-up]');if(!b)return;const e=state.event,ties=allTies(e);const group=ties.find(([,ids])=>ids.includes(b.dataset.tieUp));if(!group)return;const ids=group[1];const idx=ids.indexOf(b.dataset.tieUp);if(idx<1)return;const order=e.tieOrder?.length?clone(e.tieOrder):scoreboard(e).map(x=>x.team.id);const p=order.indexOf(ids[idx]),q=order.indexOf(ids[idx-1]);if(p<0||q<0)return;[order[p],order[q]]=[order[q],order[p]];commit('Referee changed tied-team order',d=>{d.tieOrder=order;}).catch(announce);});
 $('legacy-init').addEventListener('click',async()=>{if(!window.confirm('Replace any previous Christmas event stored under this path with the new five-team Christmas setup? This will NOT affect Broadgate scores.'))return;try{await set(eventRef,defaultEvent());message('✓ Christmas event initialised');}catch(err){announce(err)}});
}
async function finish(){const e=state.event;if(!mayEdit())throw Error('Event already finished.');
 const ties=allTies(e);if(ties.length && !e.tieOrder?.length){showTab('settings');throw Error('Some teams are tied. Use the manual tie-break controls under Event settings before finishing.');}
 if(!window.confirm(`Finish the event now? ${countComplete(e)} stages will count, and any skipped or incomplete stages will be excluded. You can reopen later.`))return;
 await commit('Finished Christmas Pub Golf',d=>{d.finished=true;});
}
initClicks();
onAuthStateChanged(auth,async user=>{
 state.authed=!!(user&&user.uid===REF_UID);if(state.unsubscribe){state.unsubscribe();state.unsubscribe=null;}
 $('login-panel').hidden=state.authed;$('admin-panel').hidden=!state.authed;
 if(!state.authed){if(user&&user.uid!==REF_UID){await signOut(auth);$('login-error').textContent='This Firebase account is not an authorised referee.';$('login-error').hidden=false;}return;}
 try{
  const got=await get(eventRef);
  if(!got.exists()){await set(eventRef,defaultEvent());}
  else if(!isCurrentSchema(got.val())){$('legacy-notice').hidden=false;$('admin-main').hidden=true;return;}
  $('legacy-notice').hidden=true;$('admin-main').hidden=false;
  state.unsubscribe=onValue(eventRef,snap=>{
   if(!isCurrentSchema(snap.val()))return;
   state.event=normalise(snap.val());
   if(!state.teamDraft)state.teamDraft=clone(state.event.teams);
   if(!state.stageDraft)state.stageDraft=clone(state.event.stages);
   if(!state.presetDraft)state.presetDraft=clone(state.event.presets);
   render();
  },err=>announce(err));
 }catch(err){announce(err);$('login-error').hidden=false;$('login-error').textContent=`Could not initialise the Christmas event: ${err.code||err.message}. Check Firebase Realtime Database permissions.`;}
});
