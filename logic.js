// Pure event model and scoring functions. No Firebase dependency; easy to test.
export const clone = value => JSON.parse(JSON.stringify(value));
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt = n => Number.isFinite(n) ? String(Number(n.toFixed(2))) : '—';
export const ID = prefix => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;
export const colorSafe = c => /^#[0-9a-fA-F]{6}$/.test(String(c)) ? c : '#17684c';

export function defaultEvent(){
 return {
  schema:2,
  meta:{name:'Christmas Pub Golf',subtitle:'WONDERLAND EDITION · 2026',description:'Five festive teams. Nine pubs. Two bonus challenges.'},
  teams:[
   {id:'trees',name:'Team Christmas Trees',icon:'🎄',color:'#17684c',members:[{id:'sam',name:'Sam'},{id:'eunice',name:'Eunice'}]},
   {id:'snowman',name:'Team Snowman',icon:'⛄',color:'#5b91b7',members:[{id:'catherine',name:'Catherine'},{id:'alfie',name:'Alfie'}]},
   {id:'reindeer',name:'Team Reindeer',icon:'🦌',color:'#a77338',members:[{id:'quinlan',name:'Quinlan'},{id:'maddy',name:'Maddy'}]},
   {id:'santa',name:'Team Santa',icon:'🎅',color:'#ae2f36',members:[{id:'zack',name:'Zack'},{id:'lydia',name:'Lydia'}]},
   {id:'elf',name:'Team Elf',icon:'🧝',color:'#488a51',members:[{id:'callum',name:'Callum'},{id:'grace',name:'Grace'}]}
  ],
  stages:[
   {id:'h1',kind:'hole',number:1,venue:"Grace's",drink:'Treb can',rule:'Drinking game',notes:''},
   {id:'h2',kind:'hole',number:2,venue:'Osbournes',drink:'VK',rule:'Drink with your left hand; swear in every sentence. +2 for using your right hand, +1 for a sentence without swearing.',notes:''},
   {id:'c1',kind:'challenge',title:'Carry Your Partner',rule:'+3 team points if your partner touches the floor.',notes:'Between Holes 2 and 3. All teams must be assigned a score, including 0.'},
   {id:'h3',kind:'hole',number:3,venue:'Bar Blanc',drink:'Red pint',rule:'No laughing. +1 for every laugh.',notes:''},
   {id:'h4',kind:'hole',number:4,venue:'Spy Bar (Hancock if closed)',drink:'Mixer',rule:'If someone says “drink”, everyone must freeze. Last to freeze: +1.',notes:''},
   {id:'h5',kind:'hole',number:5,venue:'Five Swans',drink:'Wine',rule:'No using names. +1 each time.',notes:''},
   {id:'h6',kind:'hole',number:6,venue:'Canny Lad',drink:'Beer',rule:'Hold hands with your teammate. +2 to the team if you let go.',notes:''},
   {id:'c2',kind:'challenge',title:'Pairs Race',rule:'Stay holding hands on the way to the next pub. Placing points: 1st −2, 2nd −1, 3rd 0, 4th +1, 5th +2.',notes:'Between Holes 6 and 7. Enter one signed score per team.'},
   {id:'h7',kind:'hole',number:7,venue:'Mile Castle',drink:'Pitcher + BuzzBall',rule:'No phones. +1 each time someone uses their phone.',notes:''},
   {id:'h8',kind:'hole',number:8,venue:"Katie O'Brien's",drink:'Jägerbomb',rule:'No talking. +10 if Eunice speaks; +2 for anyone else.',notes:''},
   {id:'h9',kind:'hole',number:9,venue:'Cosy Joes',drink:'Mixer',rule:'−5 per team for performing a song.',notes:''}
  ],
  adjustments:[],
  presets:[
   {id:'p0',label:'Throwing up',points:5,target:'person'},
   {id:'p00',label:'Extra shot',points:-1,target:'person'},
   {id:'p1',label:'Falling over',points:3,target:'person'},
   {id:'p2',label:'Spilling a drink',points:2,target:'person'},
   {id:'p3',label:'Arguing',points:2,target:'person'},
   {id:'p4',label:'Swapping clothes (not accessories)',points:-2,target:'team'},
   {id:'p5',label:'Best Dressed',points:-2,target:'team'},
   {id:'p6',label:'Best Team Picture',points:-3,target:'team'}
  ],
  scores:{},completed:[],skipped:[],completedRosters:{},currentStageId:'h1',finished:false,tieOrder:[],history:[],activity:[]
 };
}
export const isCurrentSchema = e => e && e.schema===2 && Array.isArray(e.teams) && Array.isArray(e.stages);
export function normalise(e){
 const x=clone(e);x.scores ||= {};x.adjustments ||= [];x.completed ||= [];x.skipped ||= [];x.completedRosters ||= {};x.history ||= [];x.activity ||= [];x.tieOrder ||= [];x.presets ||= [];x.meta ||= {};x.teams ||= [];x.stages ||= [];
 x.teams.forEach(t=>{t.members ||= [];t.icon ||= '🎄';t.color=colorSafe(t.color)});
 if(!x.stages.some(s=>s.id===x.currentStageId))x.currentStageId=x.stages[0]?.id||null;
 return x;
}
export const getStage = (e,id) => e.stages.find(s=>s.id===id);
export const getTeam = (e,id) => e.teams.find(t=>t.id===id);
export const memberRoster=(e,stage,team)=>e.completedRosters?.[stage.id]?.[team.id] || team.members || [];
export const stageComplete = (e,s) => e.completed.includes(s.id) && !e.skipped.includes(s.id) && e.teams.every(t => teamStageValid(e,s,t));
export function teamStageValid(e,s,t){
 const v=e.scores?.[s.id]?.[t.id]; if(!v)return false;
 if(s.kind==='challenge')return Number.isInteger(v.points);
 const players=memberRoster(e,s,t);return players.length>0 && players.every(p=>Number.isInteger(v.players?.[p.id])&&v.players[p.id]>=0);
}
export function baseScore(e,s,t){
 const v=e.scores?.[s.id]?.[t.id]; if(!teamStageValid(e,s,t)) return null;
 return s.kind==='challenge' ? v.points : memberRoster(e,s,t).reduce((sum,p)=>sum+v.players[p.id],0);
}
export const stageAdj = (e,s,t) => (e.adjustments||[]).filter(a=>a.teamId===t.id && a.stageId===s.id).reduce((v,a)=>v+Number(a.points||0),0);
export const globalAdj=(e,t)=>(e.adjustments||[]).filter(a=>a.teamId===t.id && !a.stageId).reduce((v,a)=>v+Number(a.points||0),0);
export function stageScore(e,s,t){const base=baseScore(e,s,t);return base===null?null:base+stageAdj(e,s,t)}
export function countComplete(e){return e.stages.filter(s=>stageComplete(e,s)).length;}
// Use roster snapshots and stable IDs so a move or rename keeps a player's history.
// The team leaderboard is calculated separately, never by adding these totals back in.
export function individualScores(e){
 const players = new Map();
 const shared = new Map(e.teams.map(t => [t.id, 0]));
 const stages = new Map(e.stages.filter(s => !e.skipped.includes(s.id))
   .map(s => [s.id, stageComplete(e, s)]));
 function player(id){
  if (!players.has(id)) players.set(id, {sips: 0, adjustments: 0, pending: null});
  return players.get(id);
 }
 for (const team of e.teams){
  team.members.forEach(p => player(p.id));
  for (const stage of e.stages){
   if (!stages.has(stage.id) || !teamStageValid(e,stage,team)) continue;
   const counted = stages.get(stage.id);
   const score = e.scores[stage.id][team.id];
   if (stage.kind === 'challenge'){
    if (counted) shared.set(team.id, shared.get(team.id) + score.points);
    continue;
   }
   for (const p of memberRoster(e,stage,team)){
    const stats = player(p.id);
    if (counted) stats.sips += score.players[p.id];
    else stats.pending = (stats.pending ?? 0) + score.players[p.id];
   }
  }
 }
 for (const a of e.adjustments){
  if (!shared.has(a.teamId) || (a.stageId && !stages.has(a.stageId))) continue;
  const points = Number(a.points || 0);
  if (a.stageId && !stages.get(a.stageId)){
   if (a.playerId && teamStageValid(e,getStage(e,a.stageId),getTeam(e,a.teamId))){
    const stats = player(a.playerId);
    stats.pending = (stats.pending ?? 0) + points;
   }
  } else if (a.playerId) {
   player(a.playerId).adjustments += points;
  } else {
   shared.set(a.teamId, shared.get(a.teamId) + points);
  }
 }
 return {players, shared};
}
export function scoreboard(e){
 const counted=e.stages.filter(s=>stageComplete(e,s));
 const arr=e.teams.map((t,i)=>({team:t,points:counted.reduce((v,s)=>v+stageScore(e,s,t),0)+globalAdj(e,t),global:globalAdj(e,t),counted:counted.length,index:i}));
 const tieOrder=e.tieOrder||[];
 arr.sort((a,b)=>a.points-b.points || (tieOrder.includes(a.team.id)&&tieOrder.includes(b.team.id)?tieOrder.indexOf(a.team.id)-tieOrder.indexOf(b.team.id):0) || a.index-b.index);
 return arr;
}
export function nextPendingStageId(e){return e.stages.find(s=>!e.completed.includes(s.id)&&!e.skipped.includes(s.id))?.id || e.stages[e.stages.length-1]?.id || null}
export function progressState(e,s){if(e.skipped.includes(s.id))return 'SKIPPED';if(stageComplete(e,s))return 'COUNTED';if(e.completed.includes(s.id))return 'INCOMPLETE';return s.id===e.currentStageId?'CURRENT':'UPCOMING'}
export function snapshot(e){const x=clone(e);delete x.history;delete x.activity;return x}
export function record(e,label){
 const h=e.history||[];h.push({label,at:Date.now(),before:snapshot(e)});e.history=h.slice(-20);
 e.activity=[{id:ID('action'),label,at:Date.now()},...(e.activity||[])].slice(0,40);
}
