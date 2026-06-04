const BLUEFOCUS_APP_BUILD = "37.0.0-persistent-memory-backup";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const KEY = 'pomodoriStudioLocalV11'; // NON cambiare: mantiene la memoria tra aggiornamenti
const localDateKey = (d=new Date()) => { const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; };
const todayKey = () => localDateKey();
const minToText = m => `${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`;
const formatDateIt = d => { if(!d) return ''; const x = d instanceof Date ? d : new Date(String(d).includes('T') ? d : String(d)+'T00:00:00'); return Number.isNaN(x.getTime()) ? String(d) : x.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'}); };
const friendlyDateIt = d => {
  if(!d) return '';
  const x = d instanceof Date ? d : new Date(String(d).includes('T') ? d : String(d)+'T00:00:00');
  if(Number.isNaN(x.getTime())) return String(d);
  const base = new Date(todayKey()+'T00:00:00');
  const day = new Date(localDateKey(x)+'T00:00:00');
  const diff = Math.round((day-base)/86400000);
  if(diff===0) return 'oggi';
  if(diff===1) return 'domani';
  if(diff===2) return 'dopodomani';
  return formatDateIt(x);
};
const formatDateTimeIt = d => `${formatDateIt(d)} ${d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}`;
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const defaultState = {
  dailyGoal: 8,
  autoStartNext:false,
  customPresets: [],
  selectedPreset: '25',
  mvpItems: [
    {id: uid(), type:'focus', text:'3h focus', done:false},
    {id: uid(), type:'task', text:'Terminare task principale', done:false},
    {id: uid(), type:'review', text:'20 min ripasso', done:false}
  ],
  projects: [
    {id:'p1', name:'Diritto Privato', date:'2026-06-15', totalPomodoros:110, manualDone:0},
    {id:'p2', name:'Programmazione', date:'2026-07-01', totalPomodoros:80, manualDone:0}
  ],
  activeProjectId:'p1', activeTaskId:'t1',
  tasks: [
    {id:'t1', title:'Servitù prediali', projectId:'p1', estimated:8, done:0, priority:'Alta', deadline:'2026-06-08', notes:'', status:'in corso'},
    {id:'t2', title:'Diritti reali', projectId:'p1', estimated:12, done:2, priority:'Alta', deadline:'2026-06-10', notes:'', status:'da fare'},
    {id:'t3', title:'Frontend timer', projectId:'p2', estimated:6, done:1, priority:'Media', deadline:'2026-06-20', notes:'', status:'da fare'}
  ],
  sessions: [],
  corrections: [],
  timer:{phase:'focus', mode:'timer', isRunning:false, startedAt:null, remaining:25*60, elapsed:0, stopwatchPomodorosCounted:0, focusMinutes:25, breakMinutes:5, longBreakMinutes:15, pomodoroRound:0},
  selectedRank:'week', selectedQuality:'buona',
  friends:[
    {name:'Albi', today:210, week:1560, month:4700, all:18000},
    {name:'Luca', today:160, week:1040, month:3300, all:12200},
    {name:'Laura', today:95, week:860, month:2500, all:9000}
  ],
  challenges:[{id:'c1', name:'Sfida 7 giorni', opponent:'Albi', opponentMin:1450}],
};
let state = load();
let interval;

function load(){
  let raw = localStorage.getItem(KEY);
  if(!raw) raw = localStorage.getItem(KEY + '_backup');
  if(!raw) return structuredClone(defaultState);
  let s;
  try { s = JSON.parse(raw); }
  catch(err){
    const backup = localStorage.getItem(KEY + '_backup');
    if(backup){ try { s = JSON.parse(backup); } catch(e){} }
    if(!s) return structuredClone(defaultState);
  }
  // migrations from older local versions
  s.projects = (s.projects || s.exams || defaultState.projects).map(p => ({manualDone:0, ...p}));
  s.activeProjectId = s.activeProjectId || s.projects?.[0]?.id || null;
  s.activeTaskId = s.activeTaskId || s.timer?.activeTaskId || null;
  s.openProjectTasksId = s.openProjectTasksId || s.activeProjectId || s.projects?.[0]?.id || null;
  s.mvpItems = s.mvpItems || [
    {id: uid(), type:'focus', text:s.mvpLabels?.hours || '3h focus', done:s.mvp?.hours || false},
    {id: uid(), type:'task', text:s.mvpLabels?.mainTask || 'Terminare task principale', done:s.mvp?.mainTask || false},
    {id: uid(), type:'review', text:s.mvpLabels?.review || '20 min ripasso', done:s.mvp?.review || false}
  ];
  s.sessions = s.sessions || [];
  s.corrections = s.corrections || [];
  s.tasks = (s.tasks || []).map(t => ({...t, projectId:t.projectId || t.examId || t.subject || s.activeProjectId}));
  s.timer = {...defaultState.timer, ...(s.timer || {})};
  s.timer.mode = s.timer.mode || 'timer';
  s.timer.elapsed = s.timer.elapsed || 0;
  s.timer.stopwatchPomodorosCounted = s.timer.stopwatchPomodorosCounted || 0;
  s.friends = s.friends || defaultState.friends;
  s.challenges = s.challenges || [];
  s.autoStartNext = s.autoStartNext ?? false;
  s.customPresets = Array.isArray(s.customPresets) ? s.customPresets : [];
  s.selectedPreset = s.selectedPreset || '25';
  return s;
}
function save(){
  const payload = JSON.stringify(state);
  localStorage.setItem(KEY, payload);
  localStorage.setItem(KEY + '_backup', payload);
  localStorage.setItem(KEY + '_backupAt', new Date().toISOString());
}

function exportAppData(){
  const payload = { app:'BlueFocus', build:BLUEFOCUS_APP_BUILD, storageKey:KEY, exportedAt:new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(payload,null,2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bluefocus-backup-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  showToast('Backup scaricato.');
}
function importAppData(file){
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const parsed = JSON.parse(reader.result);
      const importedState = parsed.state || parsed;
      if(!importedState || typeof importedState !== 'object') throw new Error('Backup non valido');
      state = importedState;
      save();
      render();
      showToast('Memoria importata.');
    }catch(err){ showToast('File backup non valido.', 'error'); }
  };
  reader.readAsText(file);
}
function activeProject(){ return state.projects.find(p=>p.id===state.activeProjectId); }
function activeTask(){ return state.tasks.find(t=>t.id===state.activeTaskId); }
function projectName(id){ return state.projects.find(p=>p.id===id)?.name || 'Senza progetto'; }
function todaySessions(){ return state.sessions.filter(s=>s.date===todayKey()); }
function isThisWeek(s){ let d=new Date(s.date), n=new Date(); let start=new Date(n); start.setDate(n.getDate()-((n.getDay()+6)%7)); start.setHours(0,0,0,0); return d>=start; }
function isThisMonth(s){ let d=new Date(s.date), n=new Date(); return d.getMonth()===n.getMonth() && d.getFullYear()===n.getFullYear(); }
function sessionPomodoros(sessionOrMinutes){
  const minutes = typeof sessionOrMinutes === 'number' ? sessionOrMinutes : Number(sessionOrMinutes?.minutes || 25);
  const stored = typeof sessionOrMinutes === 'object' && sessionOrMinutes?.units !== undefined;
  if(stored) return Number(sessionOrMinutes.units) || 0;
  return minutes >= 50 ? 2 : 1;
}
function sumPomodoros(list){ return list.reduce((a,s)=>a+sessionPomodoros(s),0); }
function correctionPomodoros(filter=()=>true){ return (state.corrections||[]).filter(filter).reduce((a,c)=>a+(Number(c.units)||0),0); }
function correctionMinutes(filter=()=>true){ return correctionPomodoros(filter)*25; }
function totalMinutes(filter=()=>true){ return state.sessions.filter(filter).reduce((a,s)=>a+s.minutes,0) + correctionMinutes(filter); }
function totalPomodoros(filter=()=>true){ return sumPomodoros(state.sessions.filter(filter)) + correctionPomodoros(filter); }
function todayPomodoros(){ return Math.max(0,totalPomodoros(s=>s.date===todayKey())); }
function xp(){ return Math.max(0, state.sessions.reduce((a,s)=>a+(25*sessionPomodoros(s))+(s.quality==='deep'?5*sessionPomodoros(s):0),0) + correctionPomodoros()*25); }
function level(){ return Math.max(1, Math.floor((Math.sqrt(625+24*xp())-25)/12)+1); }
function xpForLevel(l){ return Math.max(0, Math.round((l-1)*(100+(l-2)*75/2))); }
function streak(){
  const byDay={};
  state.sessions.forEach(s=>byDay[s.date]=(byDay[s.date]||0)+sessionPomodoros(s));
  (state.corrections||[]).forEach(c=>byDay[c.date]=(byDay[c.date]||0)+(Number(c.units)||0));
  const days = Object.entries(byDay).filter(([,v])=>v>0).map(([d])=>d);
  let count=0, cursor=new Date(todayKey());
  for(;;){ const k=cursor.toISOString().slice(0,10); if(days.includes(k)){count++; cursor.setDate(cursor.getDate()-1)} else break; }
  return count;
}
function streakLabel(){ const s=streak(); return s===0?'No streak':s===1?'1 giorno':`${s} giorni`; }
function qualityScore(q){ return q==='deep'?100:q==='buona'?70:35; }
function momentumScore(){ const sess=state.sessions.filter(s=>s.momentum!==false).slice(-30); if(!sess.length) return 0; return Math.round(sess.reduce((a,s)=>a+qualityScore(s.quality),0)/sess.length); }
function focusScore(){ return Math.min(100, Math.round(todayPomodoros()/Math.max(1,state.dailyGoal)*50 + Math.min(20,streak()*4) + momentumScore()*0.3)); }
const leagues=[['Bronzo',0,'bronze'],['Argento',600,'silver'],['Oro',1200,'gold'],['Platino',2100,'platinum'],['Diamante',3300,'diamond']];
function leagueFor(minutes){ let current=leagues[0]; for(const l of leagues) if(minutes>=l[1]) current=l; return current; }
function nextLeague(minutes){ return leagues.find(l=>l[1]>minutes); }
function leaguePill(minutes){ const l=leagueFor(minutes); return `<span class="league-pill ${l[2]}">${l[0]}</span>`; }
function friendLeague(f){ return leaguePill(f.week || 0); }
function projectDone(projectId){ const p=state.projects.find(x=>x.id===projectId); const taskDone=state.tasks.filter(t=>t.projectId===projectId).reduce((a,t)=>a+(t.done||0),0); return taskDone + (p?.manualDone || 0); }
function projectMinutes(projectId){ return totalMinutes(s=>s.projectId===projectId); }
function taskCompletion(projectId){ const tasks=state.tasks.filter(t=>t.projectId===projectId); if(!tasks.length) return {done:0,total:0}; return {done:tasks.filter(t=>t.status==='completata' || (t.done||0)>=(t.estimated||1)).length,total:tasks.length}; }

function projectSessions(projectId){ return state.sessions.filter(s=>s.projectId===projectId); }
function projectDailyAverage(projectId, days=14){
  const cutoff=new Date(todayKey()); cutoff.setDate(cutoff.getDate()-days+1);
  const total=totalPomodoros(s=>s.projectId===projectId && new Date(s.date+'T00:00:00')>=cutoff);
  return total/days;
}
function projectStatusText(project){
  if(!project?.date) return 'Aggiungi una deadline per confrontare ritmo attuale e piano.';
  const done=projectDone(project.id);
  const total=project.totalPomodoros||1;
  const remaining=Math.max(0,total-done);
  if(!remaining) return 'Completato: hai raggiunto il goal di pomodori.';
  const today=new Date(todayKey()+'T00:00:00');
  const deadline=new Date(project.date+'T00:00:00');
  const rawDaysLeft=Math.ceil((deadline-today)/86400000);
  if(rawDaysLeft < 0) return `Deadline superata da ${Math.abs(rawDaysLeft)} giorno${Math.abs(rawDaysLeft)===1?'':'i'}: restano ${remaining} pomodori.`;
  const daysLeft=Math.max(1, rawDaysLeft || 1);
  const avg=projectDailyAverage(project.id);
  if(avg < 0.15) return `Restano ${remaining} pomodori entro ${formatDateIt(project.date)}. Inizia a registrare sessioni per stimare il ritmo.`;
  const projectedDays=Math.ceil(remaining/avg);
  const dailyNeed=(remaining/daysLeft).toFixed(1).replace('.',',');
  const avgText=avg.toFixed(1).replace('.',',');
  const diff=daysLeft-projectedDays;
  if(diff>0) return `In anticipo: al ritmo medio (${avgText}/giorno) finisci circa ${diff} giorno${diff===1?'':'i'} prima. Ti servono ${dailyNeed}/giorno.`;
  if(diff<0) return `Da recuperare: al ritmo medio (${avgText}/giorno) arrivi circa ${Math.abs(diff)} giorno${Math.abs(diff)===1?'':'i'} dopo. Ti servono ${dailyNeed}/giorno.`;
  return `In linea: ti servono ${dailyNeed} pomodori/giorno fino al ${formatDateIt(project.date)}.`;
}
function nextTaskList(limit=3){
  const pid=state.activeProjectId;
  const tasks=state.tasks.filter(t=>t.projectId===pid && t.status!=='completata')
    .sort((a,b)=>(a.id===state.activeTaskId?-1:0)-(b.id===state.activeTaskId?-1:0) || (a.deadline||'9999').localeCompare(b.deadline||'9999'));
  const active=activeTask();
  const ordered=[];
  if(active && active.projectId===pid && active.status!=='completata') ordered.push(active);
  tasks.forEach(t=>{ if(!ordered.some(x=>x.id===t.id)) ordered.push(t); });
  return ordered.slice(0,limit);
}
function renderNextSteps(targetId){
  const el=$('#'+targetId); if(!el) return;
  const steps=nextTaskList(3);
  if(!steps.length){ el.innerHTML='<div class="next-step empty">Nessuna task attiva. Apri Progetti e scegli cosa studiare.</div>'; return; }
  el.innerHTML=steps.map((t,i)=>`<div class="next-step ${i===0?'current':''}"><span>${i===0?'Adesso':'Poi'}</span><b>${t.title}</b><small>${projectName(t.projectId)} · ${Math.max(0,(t.estimated||0)-(t.done||0))} pomodori rimasti</small></div>`).join('');
}
function todayRemainingMinutes(){
  // Forecast giornaliero = obiettivo pomodori rimasti x 25 minuti di focus puro.
  // I preset del timer/cronometro non devono cambiare l'orario di fine della giornata.
  const remaining=Math.max(0,state.dailyGoal-todayPomodoros());
  return remaining*25;
}
function todayEndTimeText(){
  const mins=todayRemainingMinutes();
  if(!mins) return 'Completato';
  const end=new Date(Date.now()+mins*60000);
  const time=end.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  const label = friendlyDateIt(end);
  return label==='oggi' ? time : `${label} · ${time}`;
}
function bestProjectByMomentum(){
  const buckets={};
  state.sessions.filter(s=>s.momentum!==false).forEach(s=>{
    const name=projectName(s.projectId); const units=sessionPomodoros(s);
    buckets[name]=buckets[name]||{score:0,total:0}; buckets[name].score+=qualityScore(s.quality)*units; buckets[name].total+=units;
  });
  const best=Object.entries(buckets).sort((a,b)=>b[1].score/b[1].total-a[1].score/a[1].total)[0];
  return best?.[0] || activeProject()?.name || 'Progetto attivo';
}
function renderToday(){
  const done=todayPomodoros(), goal=state.dailyGoal, pct=Math.min(100,done/Math.max(1,goal)*100);
  const set=(id,val)=>{ const el=$('#'+id); if(el) el.textContent=val; };
  set('todayPageDone',done); set('todayPageGoal',goal); const bar=$('#todayPageGoalBar'); if(bar) bar.style.width=pct+'%';
  set('todayMomentum', momentumScore()+'%');
  set('todayEndTime', todayEndTimeText());
  set('todayTimeRemaining', minToText(todayRemainingMinutes()));
  set('todayFocusScore', focusScore()+'/100');
  set('focusEndTime', todayEndTimeText());
  set('focusTimeRemaining', minToText(todayRemainingMinutes()));

  const best=bestHourBuckets()[0];
  const html = best ? `<div class="advice-main"><b>${best.label}</b><span>Probabilità Deep Focus: ${best.score}%</span></div><p>Consigliato per: <b>${bestProjectByMomentum()}</b></p>` : '<p class="muted">Valuta qualche pomodoro: qui apparirà il consiglio più utile della giornata.</p>';
  ['todayForecastAdvice','focusForecastAdvice'].forEach(id=>{ const advice=$('#'+id); if(advice) advice.innerHTML = html; });
}
function projectTimeline(projectId){
  const items=state.sessions.filter(s=>s.projectId===projectId).slice(-12).reverse();
  if(!items.length) return '<div class="timeline-empty">Nessuna sessione ancora.</div>';
  return items.map(s=>`<div class="timeline-item"><span>${formatDateIt(s.date)}</span><b>${s.taskId?(state.tasks.find(t=>t.id===s.taskId)?.title||'Task eliminata'):'Studio progetto'}</b><small>${sessionPomodoros(s)} pomodori</small></div>`).join('');
}


let pendingConfirmAction=null;
function updateModalState(){ document.body.classList.toggle('modal-open', $$('.modal').some(m=>!m.classList.contains('hidden'))); }
function openAppModal(id){ const el=$('#'+id); if(el){ el.classList.remove('hidden'); updateModalState(); } }
function closeAppModal(id){ const el=$('#'+id); if(el){ el.classList.add('hidden'); updateModalState(); } }
function closeTopModal(){ const open=$$('.modal').find(m=>!m.classList.contains('hidden')); if(open){ if(open.id==='mvpModal') mvpDraft=null; open.classList.add('hidden'); updateModalState(); } }

function askConfirm(message, action){ pendingConfirmAction=action; const txt=$('#confirmText'); if(txt) txt.textContent=message; openAppModal('confirmModal'); }
function showToast(message, type='info'){
  let c=$('#toast-container');
  if(!c){ c=document.createElement('div'); c.id='toast-container'; document.body.appendChild(c); }
  const t=document.createElement('div'); t.className=`toast ${type}`; t.textContent=message; c.appendChild(t);
  setTimeout(()=>{ t.classList.add('removing'); setTimeout(()=>t.remove(),220); },2200);
}
function adjustProjectTaskCounts(session, direction){
  const units=sessionPomodoros(session)*direction;
  if(session.taskId){
    const t=state.tasks.find(x=>x.id===session.taskId);
    if(t){ t.done=Math.max(0,(t.done||0)+units); t.status=t.done>=(t.estimated||1)?'completata':(t.done>0?'in corso':'da fare'); }
  } else if(session.projectId){
    const pr=state.projects.find(x=>x.id===session.projectId);
    if(pr) pr.manualDone=Math.max(0,(pr.manualDone||0)+units);
  }
}
function deleteSessionById(id){
  const s=state.sessions.find(x=>x.id===id);
  if(!s) return;
  adjustProjectTaskCounts(s,-1);
  state.sessions=state.sessions.filter(x=>x.id!==id);
  save(); render(); showToast('Sessione eliminata.');
}

function bestHourBuckets(){
  const sessions=state.sessions.filter(s=>s.momentum!==false);
  const buckets={};
  sessions.forEach(s=>{ const h=s.hour??12; const label=`${String(h).padStart(2,'0')}:00-${String(h+1).padStart(2,'0')}:00`; const units=sessionPomodoros(s); buckets[label]=buckets[label]||{total:0,score:0}; buckets[label].total+=units; buckets[label].score+=qualityScore(s.quality)*units; });
  return Object.entries(buckets).map(([label,v])=>({label,total:v.total,score:Math.round(v.score/v.total)})).sort((a,b)=>b.score-a.score || b.total-a.total);
}


function renderTimer(){
  const t=state.timer, task=activeTask();
  const displaySeconds = t.mode==='stopwatch' ? (t.elapsed||0) : t.remaining;
  $('#timeLeft').textContent = `${String(Math.floor(displaySeconds/60)).padStart(2,'0')}:${String(displaySeconds%60).padStart(2,'0')}`;
  $('#libraryTime').textContent = $('#timeLeft').textContent;
  $('#phaseLabel').textContent = t.mode==='stopwatch'?'CRONOMETRO':(t.phase==='focus'?'FOCUS':t.phase==='long'?'PAUSA LUNGA':'PAUSA');
  const libTask=$('#libraryTask'); if(libTask) libTask.textContent = '';
  $('#startPauseBtn').textContent = t.isRunning ? 'Pausa' : 'Start';
  const autoToggle=$('#autoStartToggle'); if(autoToggle) autoToggle.checked=!!state.autoStartNext;
  const total=(t.phase==='focus'?t.focusMinutes:t.phase==='long'?t.longBreakMinutes:t.breakMinutes)*60;
  const pct = t.mode==='stopwatch' ? ((t.elapsed||0)%1500)/1500 : (total ? 1 - t.remaining/total : 0);
  $('#ringProgress').style.strokeDashoffset = 603*(1-pct);
}
function startPause(){
  const t=state.timer;
  if(t.isRunning){ syncTimer(); t.isRunning=false; t.startedAt=null; }
  else{ t.isRunning=true; t.startedAt=Date.now(); }
  save(); renderTimer();
}
function resetTimer(){ state.timer.isRunning=false; state.timer.startedAt=null; state.timer.phase='focus'; state.timer.remaining=state.timer.focusMinutes*60; state.timer.elapsed=0; state.timer.stopwatchPomodorosCounted=0; save(); render(); }
function skipTimer(){ if(state.timer.mode==='stopwatch'){ state.timer.isRunning=false; state.timer.startedAt=null; save(); render(); return; } if(state.timer.phase==='focus') openAppModal('qualityModal'); else advancePhase(); }
function softSkipTimer(){
  const t=state.timer;
  t.isRunning=false;
  t.startedAt=null;
  if(t.phase==='focus'){
    t.phase=(t.pomodoroRound||0)%4===3?'long':'break';
    t.remaining=(t.phase==='long'?t.longBreakMinutes:t.breakMinutes)*60;
  } else {
    t.phase='focus';
    t.remaining=t.focusMinutes*60;
  }
  if(state.autoStartNext){ t.isRunning=true; t.startedAt=Date.now(); }
  save();
  render();
  showToast('Step saltato senza salvare.');
}

function builtInPresets(){ return [
  {id:'25', name:'25/5', focus:25, brk:5, mode:'timer'},
  {id:'50', name:'50/10', focus:50, brk:10, mode:'timer'},
  {id:'stopwatch', name:'Cronometro', focus:25, brk:0, mode:'stopwatch'},
  {id:'new-custom', name:'+ Nuovo custom', focus:25, brk:5, mode:'timer'}
]; }
function allPresets(){ return [...builtInPresets().filter(p=>p.id!=='new-custom'), ...(state.customPresets||[]), builtInPresets().find(p=>p.id==='new-custom')]; }
function renderPresetOptions(){
  const sel=$('#presetSelect'); if(!sel) return;
  const current=state.selectedPreset || '25';
  sel.innerHTML = allPresets().map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
  sel.value = allPresets().some(p=>p.id===current) ? current : '25';
  const del=$('#deletePresetBtn'); if(del) del.classList.toggle('hidden', !sel.value.startsWith('custom-'));
}
function applyPresetObject(p){
  const t=state.timer;
  t.mode = p.mode==='stopwatch' ? 'stopwatch' : 'timer';
  t.focusMinutes = Number(p.focus)||25;
  t.breakMinutes = Number(p.brk)||0;
  t.longBreakMinutes = Math.max(15, Math.round(t.focusMinutes*.6));
  t.isRunning=false; t.startedAt=null; t.remaining=t.focusMinutes*60; t.elapsed=0; t.stopwatchPomodorosCounted=0;
}
function setPreset(){
  const sel=$('#presetSelect'); if(!sel) return;
  const v=sel.value;
  const editor=$('#customPresetEditor');
  if(v==='new-custom'){
    if(editor) editor.classList.remove('hidden');
    state.timer.isRunning=false; state.timer.startedAt=null; save(); renderTimer(); return;
  }
  if(editor) editor.classList.add('hidden');
  const p=allPresets().find(x=>x.id===v) || allPresets()[0];
  state.selectedPreset=p.id; applyPresetObject(p); save(); render();
}
function saveCustomPreset(){
  const name=($('#customPresetName')?.value||'Custom').trim() || 'Custom';
  const focus=Math.max(1, Number($('#customFocusMinutes')?.value)||25);
  const brk=Math.max(0, Number($('#customBreakMinutes')?.value)||5);
  const preset={id:'custom-'+uid(), name:`${name} · ${focus}/${brk}`, focus, brk, mode:'timer'};
  state.customPresets = [...(state.customPresets||[]), preset];
  state.selectedPreset=preset.id; applyPresetObject(preset); save(); render(); showToast('Preset custom salvato.');
}
function deleteSelectedPreset(){
  const id=$('#presetSelect')?.value; if(!id || !id.startsWith('custom-')) return;
  state.customPresets=(state.customPresets||[]).filter(p=>p.id!==id);
  state.selectedPreset='25'; applyPresetObject(allPresets().find(p=>p.id==='25')); save(); render(); showToast('Preset eliminato.');
}

function syncTimer(){ const t=state.timer; if(!t.isRunning || !t.startedAt) return; const elapsed=Math.floor((Date.now()-t.startedAt)/1000); t.startedAt=Date.now(); if(t.mode==='stopwatch'){ t.elapsed=(t.elapsed||0)+elapsed; const shouldHave=Math.floor(t.elapsed/1500); const counted=t.stopwatchPomodorosCounted||0; if(shouldHave>counted){ for(let i=counted;i<shouldHave;i++) saveCompletedSession('buona','cronometro',25,state.activeProjectId,state.activeTaskId,true); t.stopwatchPomodorosCounted=shouldHave; showToast(`Cronometro: ${shouldHave} pomodoro${shouldHave===1?'':'i'} contati.`); } save(); renderTimer(); renderDaily(); renderToday(); renderAnalytics(); return; } t.remaining=Math.max(0,t.remaining-elapsed); if(t.remaining<=0){ t.isRunning=false; t.startedAt=null; if(t.phase==='focus') openAppModal('qualityModal'); else advancePhase(); } save(); renderTimer(); }
function advancePhase(){ const t=state.timer; if(t.phase==='focus'){ t.pomodoroRound=(t.pomodoroRound||0)+1; t.phase=t.pomodoroRound%4===0?'long':'break'; t.remaining=(t.phase==='long'?t.longBreakMinutes:t.breakMinutes)*60; } else { t.phase='focus'; t.remaining=t.focusMinutes*60; } if(state.autoStartNext){ t.isRunning=true; t.startedAt=Date.now(); } else { t.isRunning=false; t.startedAt=null; } save(); render(); }
function saveCompletedSession(quality=state.selectedQuality, note=$('#sessionNote')?.value || '', minutes=state.timer.focusMinutes, projectId=state.activeProjectId, taskId=state.activeTaskId, momentum=true){
  const now=new Date();
  const units=sessionPomodoros(minutes);
  const s={id:uid(), date:todayKey(), hour:now.getHours(), time:now.toTimeString().slice(0,5), minutes, units, projectId, taskId, quality, note, momentum};
  state.sessions.push(s);
  const task=state.tasks.find(t=>t.id===taskId);
  if(task){ task.done=(task.done||0)+units; if(task.done>=task.estimated) task.status='completata'; }
  else { const p=state.projects.find(x=>x.id===projectId); if(p) p.manualDone=(p.manualDone||0)+units; }
  save();
}

let pendingCorrection=null;
function applyCorrection({projectId, taskId=null, units=1, date=todayKey()}){
  units = Number(units)||1;
  let effectiveUnits = units;
  if(taskId){
    const task=state.tasks.find(t=>t.id===taskId);
    if(!task) return;
    if(units<0) effectiveUnits = -Math.min(Math.abs(units), task.done||0);
    if(effectiveUnits===0){ showToast('Non ci sono pomodori da togliere.'); return; }
    task.done=Math.max(0,(task.done||0)+effectiveUnits);
    if(task.done>=task.estimated) task.status='completata';
    else if(task.status==='completata') task.status='in corso';
  } else if(projectId){
    const p=state.projects.find(x=>x.id===projectId);
    if(!p) return;
    if(units<0) effectiveUnits = -Math.min(Math.abs(units), p.manualDone||0);
    if(effectiveUnits===0){ showToast('Non ci sono pomodori manuali da togliere.'); return; }
    p.manualDone=Math.max(0,(p.manualDone||0)+effectiveUnits);
  }
  const correction={id:uid(), date, projectId, taskId, units:effectiveUnits, minutes:25*Math.abs(effectiveUnits)};
  state.corrections = state.corrections || [];
  state.corrections.push(correction);
  save();
}
function openCorrectionModal(projectId, taskId, direction){
  pendingCorrection={projectId, taskId:taskId||null, direction:direction>=0?1:-1};
  const label = taskId ? (state.tasks.find(t=>t.id===taskId)?.title || 'task') : (state.projects.find(p=>p.id===projectId)?.name || 'progetto');
  $('#correctionTitle').textContent = (direction>=0 ? 'Aggiungi pomodoro' : 'Togli pomodoro');
  $('#correctionText').textContent = `${label} · entra in Focus Bank e Heatmap, non nel Momentum.`;
  $('#correctionDate').value = todayKey();
  $('#correctionAmount').value = 1;
  openAppModal('correctionModal');
}

function addManualSessions(count, projectId, taskId, date){
  const n=Math.max(1, Number(count)||1);
  for(let i=0;i<n;i++){
    const s={id:uid(), date:date||todayKey(), hour:null, time:'', minutes:25, units:1, projectId, taskId:taskId||null, quality:'manuale', note:'sessione manuale', momentum:false, manualEntry:true};
    state.sessions.push(s);
    if(taskId){
      const t=state.tasks.find(x=>x.id===taskId);
      if(t){ t.done=(t.done||0)+1; if(t.done>=(t.estimated||1)) t.status='completata'; else if(t.done>0) t.status='in corso'; }
    } else if(projectId){
      const p=state.projects.find(x=>x.id===projectId);
      if(p) p.manualDone=(p.manualDone||0)+1;
    }
  }
  save();
  showToast(`${n} pomodoro${n===1?'':'i'} aggiunto${n===1?'':'i'}.`);
}
function removeManualSessions(count, projectId, taskId, date=null){
  let remaining=Math.max(1, Number(count)||1), removed=0;
  const list=[...state.sessions].reverse();
  for(const s of list){
    if(remaining<=0) break;
    const matchProject = !projectId || s.projectId===projectId;
    const matchTask = (taskId||'') === (s.taskId||'');
    const matchDate = !date || s.date===date;
    const isManual = s.manualEntry===true || s.quality==='manuale' || s.momentum===false;
    if(matchProject && matchTask && matchDate && isManual){
      state.sessions=state.sessions.filter(x=>x.id!==s.id);
      remaining--; removed++;
      if(s.taskId){ const t=state.tasks.find(x=>x.id===s.taskId); if(t){ t.done=Math.max(0,(t.done||0)-1); t.status=t.done>0?'in corso':'da fare'; } }
      else if(s.projectId){ const p=state.projects.find(x=>x.id===s.projectId); if(p) p.manualDone=Math.max(0,(p.manualDone||0)-1); }
    }
  }
  if(!removed){ showToast('Nessuna sessione manuale da togliere.'); return; }
  save(); showToast(`${removed} pomodoro${removed===1?'':'i'} rimosso${removed===1?'':'i'}.`);
}
function renderDaily(){
  const done=todayPomodoros(), pct=Math.min(100,done/state.dailyGoal*100);
  ['todayPomodoros','sideDone'].forEach(id=>$('#'+id).textContent=done);
  ['dailyGoal','sideGoal'].forEach(id=>$('#'+id).textContent=state.dailyGoal);
  $('#dailyGoalBar').style.width=pct+'%'; $('#sideGoalBar').style.width=pct+'%';
  $('#mvpList').innerHTML = state.mvpItems.map(i=>`<div class="mvp-item" data-mvp-row="${i.id}"><input type="checkbox" data-mvp-check="${i.id}" ${i.done?'checked':''}><span>${i.text}</span></div>`).join('');
  $$('[data-mvp-check]').forEach(c=>c.onchange=()=>{ const item=state.mvpItems.find(i=>i.id===c.dataset.mvpCheck); if(item) item.done=c.checked; save(); renderDaily(); });
  $$('[data-mvp-row]').forEach(row=>row.onclick=(e)=>{
    if(e.target.matches('input,button,select,textarea')) return;
    const item=state.mvpItems.find(i=>i.id===row.dataset.mvpRow);
    if(!item) return;
    item.done=!item.done;
    save();
    renderDaily();
  });
  $('#mvpStatus').textContent = done>=state.dailyGoal && state.mvpItems.every(i=>i.done) ? 'Giornata completata ✅' : 'Continua: stai costruendo ritmo.';
}

let mvpDraft = null;
function cloneMvpItems(items){
  return JSON.parse(JSON.stringify(items || []));
}
function openMvpEditor(){
  mvpDraft = cloneMvpItems(state.mvpItems);
  renderMvpEditor();
  openAppModal('mvpModal');
}
function closeMvpEditor(){
  mvpDraft = null;
  closeAppModal('mvpModal');
}
function saveMvpEditor(){
  if(!mvpDraft) return closeMvpEditor();
  state.mvpItems = cloneMvpItems(mvpDraft);
  mvpDraft = null;
  save();
  render();
  closeAppModal('mvpModal');
  showToast('Missione salvata.', 'success');
}
function renderMvpEditor(){
  if(!mvpDraft) mvpDraft = cloneMvpItems(state.mvpItems);
  const host = $('#mvpEditor');
  if(!host) return;
  host.innerHTML = mvpDraft.map(i=>`<div class="mvp-editor-row">
    <select data-mvp-type="${i.id}">
      <option ${i.type==='focus'?'selected':''}>focus</option>
      <option ${i.type==='task'?'selected':''}>task</option>
      <option ${i.type==='review'?'selected':''}>review</option>
      <option ${i.type==='reading'?'selected':''}>reading</option>
      <option ${i.type==='custom'?'selected':''}>custom</option>
    </select>
    <input data-mvp-text="${i.id}" value="${String(i.text||'').replaceAll('"','&quot;')}" placeholder="Scrivi una voce">
    <button class="danger" data-mvp-del="${i.id}">Elimina</button>
  </div>`).join('') || '<div class="empty-task-box">Nessuna voce. Aggiungi una voce per definire la missione del giorno.</div>';

  $$('[data-mvp-type]').forEach(el=>el.onchange=()=>{
    const item=mvpDraft.find(x=>x.id===el.dataset.mvpType);
    if(item) item.type=el.value;
  });
  $$('[data-mvp-text]').forEach(el=>el.oninput=()=>{
    const item=mvpDraft.find(x=>x.id===el.dataset.mvpText);
    if(item) item.text=el.value;
  });
  $$('[data-mvp-del]').forEach(b=>b.onclick=()=>{
    mvpDraft=mvpDraft.filter(i=>i.id!==b.dataset.mvpDel);
    renderMvpEditor();
  });
}
function renderManualOptions(){
  $('#manualProject').innerHTML = state.projects.map(p=>`<option value="${p.id}" ${p.id===state.activeProjectId?'selected':''}>${p.name}</option>`).join('');
  const pid=$('#manualProject').value || state.activeProjectId;
  $('#manualTask').innerHTML = `<option value="">Nessuna task</option>` + state.tasks.filter(t=>t.projectId===pid).map(t=>`<option value="${t.id}" ${t.id===state.activeTaskId?'selected':''}>${t.title}</option>`).join('');
  const d=$('#manualDate'); if(d && !d.value) d.value=todayKey();
}
function renderProjectCreate(){
  const card=$('#projectCreateCard');
  const form=$('#projectForm');
  const btn=$('#showProjectFormBtn');
  if(!card || !form || !btn) return;
  const open = card.classList.contains('open');
  form.classList.toggle('hidden', !open);
  btn.textContent = open ? 'Annulla' : '+ Aggiungi progetto';
}

function renderProjects(){
  renderProjectCreate();
  const projectSelect = $('#taskProject');
  if(projectSelect) projectSelect.innerHTML = state.projects.map(p=>`<option value="${p.id}" ${p.id===state.activeProjectId?'selected':''}>${p.name}</option>`).join('');
  const ap=activeProject();
  const at=activeTask();
  $('#activeProjectBox').innerHTML = ap ? `<span class="status-dot"></span><div><b>${ap.name}</b><p>${at?.title || 'Nessuna task attiva'}</p></div>` : `<span class="status-dot"></span><div><b>Nessun progetto</b><p>Scegli un progetto da aprire</p></div>`;

  const listEl = $('#projectList');
  const detailHost = $('#projectDetailHost');
  listEl.innerHTML = state.projects.map(p=>{
    const tasks=state.tasks.filter(t=>t.projectId===p.id);
    const done=projectDone(p.id);
    const total=p.totalPomodoros||tasks.reduce((a,t)=>a+t.estimated,0)||1;
    const pct=Math.min(100,done/total*100);
    const days=p.date?Math.ceil((new Date(p.date)-new Date())/86400000):null;
    const open = state.openProjectTasksId===p.id;
    const isActive = p.id===state.activeProjectId;
    const activeBadge = isActive ? '<span class="active-badge">Attivo</span>' : '';
    const deadlineText = p.date ? friendlyDateIt(p.date) : 'Nessuna deadline';
    return `<article class="project-card clean-project compact-project-card project-list-card ${isActive?'selected-project':''} ${open?'open-project-card':''}" id="project-${p.id}">
      <div class="project-topline">
        <div class="project-title-block">
          <p class="eyebrow">Progetto</p>
          <h3>${p.name} ${activeBadge}</h3>
          <div class="project-chip-row"><span>${tasks.length} task</span><span>${deadlineText}</span></div>
        </div>
        <button class="project-open-btn ${open?'':'primary'}" data-open-project="${p.id}">${open?'Chiudi':'Tasks'}</button>
      </div>
      <div class="project-progress-clean">
        <div class="project-progress-label"><b>${Math.round(pct)}%</b><span>${done} su ${total} pomodori</span></div>
        <div class="progress-line"><span style="width:${pct}%"></span></div>
      </div>
      <div class="project-quick-actions">
        <button data-work-project="${p.id}">${isActive?'Attivo':'Imposta'}</button>
        <button class="danger" data-delete-project="${p.id}">Elimina</button>
      </div>
    </article>`;
  }).join('') || '<div class="card">Nessun progetto. Creane uno per iniziare.</div>';

  const openProject = state.projects.find(p=>p.id===state.openProjectTasksId);
  if(detailHost){
    if(openProject){
      const openTasks = state.tasks.filter(t=>t.projectId===openProject.id);
      detailHost.innerHTML = renderProjectTaskSection(openProject, openTasks);
    } else {
      detailHost.innerHTML = ``;
    }
  }

  $$('[data-open-project]').forEach(b=>b.onclick=()=>{ const pid=b.dataset.openProject; state.openProjectTasksId = state.openProjectTasksId===pid ? null : pid; if(state.openProjectTasksId===pid){ state.activeProjectId=pid; const current=state.tasks.find(t=>t.id===state.activeTaskId && t.projectId===pid); const first=state.tasks.find(t=>t.projectId===pid && t.status!=='completata'); state.activeTaskId=current?.id || first?.id || null; } save(); render(); });
  $$('[data-work-project]').forEach(b=>b.onclick=()=>{ state.activeProjectId=b.dataset.workProject; const current=state.tasks.find(t=>t.id===state.activeTaskId && t.projectId===state.activeProjectId); const first=state.tasks.find(t=>t.projectId===state.activeProjectId && t.status!=='completata'); state.activeTaskId=current?.id || first?.id || null; save(); render(); });
  $$('[data-delete-project]').forEach(b=>b.onclick=()=>{ askConfirm('Eliminare progetto e task collegate?', ()=>{ state.tasks=state.tasks.filter(t=>t.projectId!==b.dataset.deleteProject); state.sessions=state.sessions.filter(s=>s.projectId!==b.dataset.deleteProject); state.corrections=(state.corrections||[]).filter(c=>c.projectId!==b.dataset.deleteProject); state.projects=state.projects.filter(p=>p.id!==b.dataset.deleteProject); if(state.activeProjectId===b.dataset.deleteProject) state.activeProjectId=state.projects[0]?.id||null; if(state.openProjectTasksId===b.dataset.deleteProject) state.openProjectTasksId=null; if(!state.tasks.some(t=>t.id===state.activeTaskId)) state.activeTaskId=null; save(); render(); }) });
  $$('[data-inline-add-task]').forEach(b=>b.onclick=()=>{ const pid=b.dataset.inlineAddTask; const title=$(`[data-task-title="${pid}"]`).value.trim(); if(!title){ showToast('Scrivi il titolo della task.'); return; } const id=uid(); state.tasks.push({id,title,projectId:pid,estimated:+$(`[data-task-est="${pid}"]`).value||1,done:0,priority:$(`[data-task-priority="${pid}"]`).value,deadline:$(`[data-task-deadline="${pid}"]`).value,notes:$(`[data-task-notes="${pid}"]`).value,status:'da fare'}); state.activeProjectId=pid; state.openProjectTasksId=pid; state.activeTaskId=id; save(); render(); });
  $$('[data-start-task]').forEach(b=>b.onclick=()=>{ const t=state.tasks.find(x=>x.id===b.dataset.startTask); state.activeTaskId=t.id; state.activeProjectId=t.projectId; state.openProjectTasksId=t.projectId; save(); render(); });
  $$('[data-del-task]').forEach(b=>b.onclick=()=>{ askConfirm('Eliminare task?', ()=>{ state.sessions=state.sessions.filter(s=>s.taskId!==b.dataset.delTask); state.corrections=(state.corrections||[]).filter(c=>c.taskId!==b.dataset.delTask); state.tasks=state.tasks.filter(t=>t.id!==b.dataset.delTask); if(state.activeTaskId===b.dataset.delTask) state.activeTaskId=null; save(); render(); }) });
  $$('.link-task').forEach(b=>b.onclick=()=>{ const t=state.tasks.find(x=>x.id===b.dataset.predictTask); if(t) showToast(predictTask(t).replace(/<[^>]+>/g,' ')); });
}

function renderProjectTaskSection(project,tasks){
  const list = tasks.map(t=>{
    const pct=Math.min(100,(t.done||0)/(t.estimated||1)*100);
    const active = t.id===state.activeTaskId ? '<span class="active-badge">Task attiva</span>' : '';
    return `<div class="task-row-clean ${t.id===state.activeTaskId?'selected-task':''}">
      <div class="task-main-clean">
        <h4>${t.title} ${active}</h4>
        <p>${t.priority} · ${t.deadline?formatDateIt(t.deadline):'no deadline'} · ${t.status}</p>
        <div class="progress-line"><span style="width:${pct}%"></span></div>
        ${t.notes?`<p class="task-note-clean">${t.notes}</p>`:''}
      </div>
      <div class="task-count-clean"><b>${t.done||0}/${t.estimated}</b><span>pomodori</span></div>
      <div class="task-actions-clean">
        <button class="primary" data-start-task="${t.id}">Attiva</button>
        <button class="danger" data-del-task="${t.id}">Elimina</button>
      </div>
    </div>`;
  }).join('') || '<div class="empty-task-box">Nessuna task in questo progetto. Apri “Nuova task” quando vuoi aggiungerla.</div>';
  const done=projectDone(project.id);
  const total=project.totalPomodoros||tasks.reduce((a,t)=>a+t.estimated,0)||1;
  const tc=taskCompletion(project.id);
  const pct=Math.min(100,Math.round(done/total*100));
  return `<section class="inline-task-zone clean-task-zone project-detail-panel" id="project-detail-${project.id}">
    <div class="task-zone-head clean-task-head">
      <div><p class="eyebrow">Dashboard progetto</p><h4>${project.name}</h4></div>
    </div>
    <div class="project-dashboard-grid">
      <div><span>Avanzamento</span><b>${done}/${total}</b></div>
      <div><span>Focus reale salvato</span><b>${minToText(projectMinutes(project.id))}</b></div>
      <div><span>Task completate</span><b>${tc.done}/${tc.total}</b></div>
      <div><span>Deadline progetto</span><b>${project.date?friendlyDateIt(project.date):'Nessuna deadline'}</b></div>
    </div>
    <div class="progress-line project-dashboard-bar"><span style="width:${pct}%"></span></div>
    <div class="project-timeline"><h4>Timeline progetto</h4>${projectTimeline(project.id)}</div>
    <div class="task-zone-head clean-task-head tasks-subhead">
      <div><p class="eyebrow">Tasks</p><h4>Lista task</h4></div>
    </div>
    <div class="inline-task-list clean-task-list">${list}</div>
    <details class="add-task-details">
      <summary>+ Nuova task</summary>
      <div class="inline-task-form clean-task-form"><input data-task-title="${project.id}" placeholder="Titolo task"><input data-task-est="${project.id}" type="number" min="1" value="4" aria-label="Pomodori stimati"><select data-task-priority="${project.id}" aria-label="Priorità task"><option>Alta - urgente/importante</option><option>Media - importante ma gestibile</option><option>Bassa - quando resta tempo</option></select><input data-task-deadline="${project.id}" type="date" aria-label="Deadline task" title="Deadline task"><input data-task-notes="${project.id}" placeholder="Note opzionali"><button class="primary" data-inline-add-task="${project.id}">Aggiungi</button></div>
    </details>
  </section>`;
}


function renderTasks(){
  renderProjects();
  const legacy = $('#projectTaskPanel');
  if(legacy) legacy.classList.add('hidden-panel');
}

function predictTask(t){ const rem=Math.max(0,t.estimated-t.done); const cycles=rem*state.timer.focusMinutes + Math.max(0,rem-1)*state.timer.breakMinutes + Math.floor(rem/4)*state.timer.longBreakMinutes; const end=new Date(Date.now()+cycles*60000); return `<b>${t.title}</b><p>Rimangono ${rem} pomodori. Se inizi ora, finisci circa il <b>${formatDateTimeIt(end)}</b>.</p>`; }
function bestSession(){ const real=todaySessions().filter(s=>s.manualEntry!==true && s.momentum!==false); return real.filter(s=>s.quality==='deep').sort((a,b)=>b.minutes-a.minutes)[0] || real.sort((a,b)=>qualityScore(b.quality)-qualityScore(a.quality))[0]; }
function renderAnalytics(){
  $('#streakTop').textContent=streakLabel(); $('#levelTop').textContent=level(); $('#levelAnalytics').textContent='Lv '+level();
  $('#todayHours').textContent=minToText(totalMinutes(s=>s.date===todayKey())); $('#focusBank').textContent=minToText(totalMinutes());
  $('#focusScore').textContent=$('#focusScoreHome').textContent=focusScore()+'/100'; $('#momentum').textContent=$('#momentumHome').textContent=momentumScore()+'%';
  const b=bestSession(); $('#bestSessionHome').textContent=b?`${b.time || formatDateIt(b.date)} ${projectName(b.projectId)}`:'-';
  const x=xp(), l=level(), base=xpForLevel(l), next=xpForLevel(l+1); $('#xpText').textContent=x+' XP'; $('#xpProgressBar').style.width=Math.min(100,(x-base)/(next-base)*100)+'%'; $('#xpNextText').textContent=`${Math.max(0,next-x)} XP al livello ${l+1}`;
  renderHeatmap(); renderMomentum(); renderForecast(); renderHistory(); renderRecords(); renderAchievements();
}
function renderHeatmap(){
  let html='';
  for(let i=97;i>=0;i--){
    let d=new Date(); d.setDate(d.getDate()-i);
    let k=localDateKey(d);
    let n=Math.max(0,totalPomodoros(s=>s.date===k));
    let c=n>=13?5:n>=8?4:n>=4?3:n>=1?2:0;
    const weekday=d.toLocaleDateString('it-IT',{weekday:'short'}).replace('.', '');
    const date=d.toLocaleDateString('it-IT',{day:'2-digit',month:'long',year:'numeric'});
    html+=`<div class="heat-cell heat-${c}" aria-label="${weekday} ${date}: ${n} pomodori"><span class="heat-tooltip"><b>${weekday} ${date}</b><small>${n} pomodori</small></span></div>`;
  }
  $('#heatmap').innerHTML=html;
}
function renderMomentum(){
  const sessions = state.sessions.filter(s=>s.momentum!==false);
  if(!sessions.length){
    $('#qualityMomentum').innerHTML = `<div class="momentum-empty"><b>Nessun dato ancora</b><p>Finisci qualche pomodoro e valuta la qualità: qui appariranno Momentum Score, distribuzione qualità, orari migliori e progetto più fluido.</p></div>`;
    return;
  }
  const buckets={};
  const qualities={deep:0, buona:0, distratto:0};
  const projectBuckets={};
  sessions.forEach(s=>{
    const h=s.hour??12; const label=`${String(h).padStart(2,'0')}:00-${String(h+1).padStart(2,'0')}:00`;
    const units=sessionPomodoros(s);
    buckets[label]=buckets[label]||{total:0,score:0}; buckets[label].total+=units; buckets[label].score+=qualityScore(s.quality)*units;
    qualities[s.quality]=(qualities[s.quality]||0)+units;
    const pn=projectName(s.projectId); projectBuckets[pn]=projectBuckets[pn]||{total:0,score:0}; projectBuckets[pn].total+=units; projectBuckets[pn].score+=qualityScore(s.quality)*units;
  });
  const bestHours=Object.entries(buckets).sort((a,b)=>b[1].score/b[1].total-a[1].score/a[1].total).slice(0,5);
  const bestProject=Object.entries(projectBuckets).sort((a,b)=>b[1].score/b[1].total-a[1].score/a[1].total)[0];
  const total=sumPomodoros(sessions);
  const deepPct=Math.round((qualities.deep||0)/total*100), buonaPct=Math.round((qualities.buona||0)/total*100), distractedPct=Math.round((qualities.distratto||0)/total*100);
  const bestHour=bestHours[0];
  const bestHourText=bestHour?`${bestHour[0]} · ${Math.round(bestHour[1].score/bestHour[1].total)}%`:'-';
  const bestProjectText=bestProject?`${bestProject[0]} · ${Math.round(bestProject[1].score/bestProject[1].total)}%`:'-';
  const rows=bestHours.map(([h,v],idx)=>`<div class="momentum-row"><span>${idx+1}. ${h}</span><div class="progress-line"><span style="width:${Math.round(v.score/v.total)}%"></span></div><b>${Math.round(v.score/v.total)}%</b><span>${v.total} pomodori</span></div>`).join('');
  $('#qualityMomentum').innerHTML = `
    <div class="momentum-kpi-grid">
      <div class="momentum-kpi"><span>Momentum</span><b>${momentumScore()}%</b><p>Qualità media ultime sessioni</p></div>
      <div class="momentum-kpi"><span>Orario migliore</span><b>${bestHourText}</b><p>Fascia con resa più alta</p></div>
      <div class="momentum-kpi"><span>Progetto più fluido</span><b>${bestProjectText}</b><p>Dove entri meglio in focus</p></div>
    </div>
    <div class="quality-split">
      <div><b>🚀 ${deepPct}%</b><span>Deep Focus</span></div>
      <div><b>🙂 ${buonaPct}%</b><span>Buona</span></div>
      <div><b>😵 ${distractedPct}%</b><span>Distratto</span></div>
    </div>
    <h4>Orari migliori della giornata</h4>
    <div class="momentum-hours">${rows}</div>`;
}

function renderForecast(){
  const el=$('#focusForecast'); if(!el) return;
  const rows=bestHourBuckets().slice(0,4);
  if(!rows.length){ el.innerHTML='<div class="forecast-empty">Finisci e valuta qualche pomodoro: qui appariranno gli orari consigliati.</div>'; return; }
  el.innerHTML=rows.map((r,i)=>`<div class="forecast-row"><div><b>${i===0?'Consiglio di oggi':i+1+'° fascia'} · ${r.label}</b><span>Consigliato per: ${bestProjectByMomentum()} · ${r.total} pomodori analizzati</span></div><strong>${r.score}%</strong><div class="progress-line"><span style="width:${r.score}%"></span></div></div>`).join('');
}
function renderHistory(){
  const h=$('#historyList'), n=$('#notesList'); if(!h || !n) return;
  const rows=[...state.sessions].sort((a,b)=>(b.date+(b.time||'')).localeCompare(a.date+(a.time||''))).slice(0,120);
  h.innerHTML=rows.length?rows.map(s=>{
    const isManual=s.manualEntry===true || s.quality==='manuale';
    const title=isManual?formatDateIt(s.date):`${formatDateIt(s.date)} · ${s.time||'--:--'}`;
    const label=isManual?'manuale · no Momentum':`${s.minutes} min · ${s.quality}`;
    return `<div class="history-row" data-history-row="${s.id}"><div><b>${title}</b><span>${projectName(s.projectId)}${s.taskId?' · '+(state.tasks.find(t=>t.id===s.taskId)?.title||'Task eliminata'):''}</span></div><div><strong>${sessionPomodoros(s)}p</strong><span>${label}</span></div><button class="history-delete" data-delete-session="${s.id}" title="Elimina sessione">×</button></div>`;
  }).join(''):'<div class="forecast-empty">Nessuna sessione salvata.</div>';
  $$('[data-delete-session]').forEach(b=>b.onclick=(e)=>{ e.stopPropagation(); deleteSessionById(b.dataset.deleteSession); });
  const query=($('#notesSearch')?.value||'').toLowerCase();
  const notes=rows.filter(s=>!s.manualEntry && s.note && s.note.trim() && s.note!=='manuale' && s.note!=='manuale task' && s.note!=='manuale progetto' && s.note!=='sessione manuale').filter(s=>!query || s.note.toLowerCase().includes(query) || projectName(s.projectId).toLowerCase().includes(query));
  n.innerHTML=notes.length?notes.slice(0,30).map(s=>`<div class="note-row"><b>${formatDateIt(s.date)} · ${projectName(s.projectId)}</b><p>${s.note}</p></div>`).join(''):'<div class="forecast-empty">Scrivi una nota a fine pomodoro: apparirà qui.</div>';
}

function renderRecords(){ const byDay={}; state.sessions.forEach(s=>byDay[s.date]=(byDay[s.date]||0)+sessionPomodoros(s)); (state.corrections||[]).forEach(c=>byDay[c.date]=(byDay[c.date]||0)+(Number(c.units)||0)); const best=Math.max(0,...Object.values(byDay).map(v=>Math.max(0,v))); $('#recordsList').innerHTML=`<div class="record-row"><span>Miglior giorno</span><b>${best} pomodori</b></div><div class="record-row"><span>Settimana attuale</span><b>${minToText(totalMinutes(isThisWeek))}</b></div><div class="record-row"><span>Longest streak</span><b>${streakLabel()}</b></div><div class="record-row"><span>Deep Focus oggi</span><b>${sumPomodoros(todaySessions().filter(s=>s.quality==='deep'))}</b></div>`; }
function renderRanking(){
  const me={name:'Tu',today:totalMinutes(s=>s.date===todayKey()),week:totalMinutes(isThisWeek),month:totalMinutes(isThisMonth),all:totalMinutes(),isMe:true};
  const rows=[me,...state.friends].sort((a,b)=>(b[state.selectedRank]||0)-(a[state.selectedRank]||0)); $('#rankTop').textContent=Math.max(1,rows.findIndex(r=>r.isMe)+1);
  const top=Math.max(1,rows[0]?.[state.selectedRank]||1);
  $('#rankingList').innerHTML=rows.map((r,i)=>`<div class="friend-row"><div>${i===0?'🥇':i===1?'🥈':i===2?'🥉':'#'+(i+1)}</div><div><b>${r.name}</b><p class="muted">${r.isMe?leaguePill(me.week):friendLeague(r)}</p><div class="progress-line"><span style="width:${Math.min(100,(r[state.selectedRank]||0)/top*100)}%"></span></div></div><strong>${minToText(r[state.selectedRank]||0)}</strong>${r.isMe?'':`<button class="danger small-btn" data-remove-friend="${r.name}">Rimuovi</button>`}</div>`).join('');
  $$('[data-remove-friend]').forEach(b=>b.onclick=()=>{state.friends=state.friends.filter(f=>f.name!==b.dataset.removeFriend); save(); render();});
  const week=me.week, lg=leagueFor(week), nx=nextLeague(week); const pct=nx?Math.min(100,(week-lg[1])/(nx[1]-lg[1])*100):100;
  $('#leagueBox').innerHTML=`<div class="league-showcase ${lg[2]}"><div class="league-badge">${lg[0]}</div><p>${nx?`Mancano <b>${minToText(nx[1]-week)}</b> alla lega <b>${nx[0]}</b>.`:'Sei già in Diamante.'}</p><div class="progress-line"><span style="width:${pct}%"></span></div></div>`;
  $('#leagueRules').innerHTML=leagues.map(l=>`<div class="league-rule ${l[2]}"><b>${l[0]}</b><span>da ${minToText(l[1])}/settimana</span></div>`).join('');
}
function renderChallenges(){ $('#challengeList').innerHTML = state.challenges.map(c=>`<div class="challenge-card"><div class="card-head"><h3>${c.name}</h3><button class="danger" data-delete-challenge="${c.id}">Elimina sfida</button></div><div class="friend-row"><span>Tu</span><div class="progress-line"><span style="width:${Math.min(100,totalMinutes(isThisWeek)/Math.max(1,c.opponentMin)*100)}%"></span></div><b>${minToText(totalMinutes(isThisWeek))}</b></div><div class="friend-row"><span>${c.opponent}</span><div class="progress-line"><span style="width:100%"></span></div><b>${minToText(c.opponentMin)}</b></div></div>`).join('') || '<div class="card">Nessuna sfida attiva. Puoi crearne una quando vuoi.</div>'; $$('[data-delete-challenge]').forEach(b=>b.onclick=()=>{state.challenges=state.challenges.filter(c=>c.id!==b.dataset.deleteChallenge); save(); render();}); }
function renderAchievements(){ const ach=[['Primo pomodoro',totalPomodoros()>=1],['10 ore focus',totalMinutes()>=600],['100 pomodori',totalPomodoros()>=100],['7 giorni consecutivi',streak()>=7],['Sessione deep focus',state.sessions.some(s=>s.quality==='deep')],['Obiettivo giornaliero',todayPomodoros()>=state.dailyGoal],['Top 3 settimanale',Number($('#rankTop')?.textContent||99)<=3],['Livello 10',level()>=10]]; const unlocked=ach.filter(([,u])=>u); $('#achievementGrid').innerHTML=`<div class="achievement-summary"><b>${unlocked.length} achievement sbloccati</b><span>${ach.length-unlocked.length} nascosti finché non li ottieni.</span></div>` + (unlocked.length?unlocked.map(([n])=>`<div class="achievement unlocked"><h3>🏅 ${n}</h3><p class="muted">Sbloccato</p></div>`).join(''):'<div class="forecast-empty">Completa il primo pomodoro per sbloccare il primo achievement.</div>'); }
function render(){ renderPresetOptions(); renderTimer(); renderDaily(); renderTasks(); renderAnalytics(); renderToday(); renderRanking(); renderChallenges(); }
function showPage(p){ if(p==='today') p='focus'; $$('.page').forEach(x=>x.classList.remove('active')); $('#page-'+p).classList.add('active'); $$('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===p)); $('#pageTitle').textContent=p==='projects'?'Progetti':p==='history'?'Cronologia':p[0].toUpperCase()+p.slice(1); render(); }

$('#startPauseBtn').onclick=startPause; $('#resetBtn').onclick=resetTimer; $('#skipBtn').onclick=skipTimer; const softSkipBtn=$('#softSkipBtn'); if(softSkipBtn) softSkipBtn.onclick=softSkipTimer; $('#presetSelect').onchange=setPreset; const saveCustomPresetBtn=$('#saveCustomPresetBtn'); if(saveCustomPresetBtn) saveCustomPresetBtn.onclick=saveCustomPreset; const deletePresetBtn=$('#deletePresetBtn'); if(deletePresetBtn) deletePresetBtn.onclick=deleteSelectedPreset; const autoStartToggle=$('#autoStartToggle'); if(autoStartToggle) autoStartToggle.onchange=()=>{state.autoStartNext=autoStartToggle.checked; save(); renderTimer();};
$('#libraryBtn').onclick=()=>{ document.body.classList.add('library-mode'); $('#libraryOverlay').classList.remove('hidden'); }; $('#exitLibrary').onclick=()=>{ $('#libraryOverlay').classList.add('hidden'); document.body.classList.remove('library-mode'); };
$$('.nav-item').forEach(b=>b.onclick=()=>showPage(b.dataset.page));
function updateDailyGoalLive(delta){
  state.dailyGoal=Math.max(1,state.dailyGoal+delta);
  save();
  renderDaily();
  renderToday();
}
$('#goalUp').onclick=()=>updateDailyGoalLive(1); $('#goalDown').onclick=()=>updateDailyGoalLive(-1); const showProjectFormBtn=$('#showProjectFormBtn'); if(showProjectFormBtn) showProjectFormBtn.onclick=()=>{ $('#projectCreateCard')?.classList.toggle('open'); renderProjectCreate(); };
$('#manageMvpBtn').onclick=openMvpEditor; $('#closeMvp').onclick=closeMvpEditor; $('#addMvpItem').onclick=()=>{ if(!mvpDraft) mvpDraft=cloneMvpItems(state.mvpItems); mvpDraft.push({id:uid(),type:'custom',text:'Nuova voce',done:false}); renderMvpEditor(); }; const saveMvpMission=$('#saveMvpMission'); if(saveMvpMission) saveMvpMission.onclick=saveMvpEditor; const mvpModal=$('#mvpModal'); if(mvpModal) mvpModal.addEventListener('click', e=>{ if(e.target.id==='mvpModal') closeMvpEditor(); });
const correctionCancel=$('#correctionCancel'); if(correctionCancel) correctionCancel.onclick=()=>closeAppModal('correctionModal'); const correctionX=$('#correctionX'); if(correctionX) correctionX.onclick=()=>closeAppModal('correctionModal');
const correctionSave=$('#correctionSave'); if(correctionSave) correctionSave.onclick=()=>{ if(!pendingCorrection) return closeAppModal('correctionModal'); const amount=Math.max(1, Number($('#correctionAmount').value)||1); applyCorrection({projectId:pendingCorrection.projectId, taskId:pendingCorrection.taskId, units:pendingCorrection.direction*amount, date:$('#correctionDate').value||todayKey()}); pendingCorrection=null; closeAppModal('correctionModal'); render(); };
const correctionModal=$('#correctionModal'); if(correctionModal) correctionModal.addEventListener('click', e=>{ if(e.target.id==='correctionModal') closeAppModal('correctionModal'); });
$('#manualSessionBtn').onclick=()=>{ const d=$('#manualDate'); if(d) d.value=todayKey(); renderManualOptions(); openAppModal('manualModal');}; $('#manualProject').onchange=renderManualOptions; function closeManualModal(){ closeAppModal('manualModal'); } const manualClose=$('#manualClose'); if(manualClose) manualClose.onclick=closeManualModal; const manualX=$('#manualX'); if(manualX) manualX.onclick=closeManualModal;

// Close manual modal by clicking the dark backdrop, without forcing a session.
$('#manualModal').addEventListener('click', e=>{ if(e.target.id==='manualModal') closeManualModal(); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeTopModal(); });

function manualPayload(){ return {count:Math.max(1, Number($('#manualCount').value)||1), projectId:$('#manualProject').value, taskId:$('#manualTask').value||null, date:$('#manualDate').value||todayKey()}; }
$('#manualAdd').onclick=(e)=>{ e.preventDefault(); const p=manualPayload(); addManualSessions(p.count,p.projectId,p.taskId,p.date); closeManualModal(); render(); };
$('#projectForm').onsubmit=e=>{e.preventDefault(); const id=uid(); state.projects.push({id,name:$('#projectName').value,date:$('#projectDate').value,totalPomodoros:+$('#projectPomodoros').value,manualDone:0}); state.activeProjectId=id; e.target.reset(); $('#projectCreateCard')?.classList.remove('open'); save(); render();};
$('#taskForm').onsubmit=e=>{e.preventDefault(); const pid=$('#taskProject').value||state.activeProjectId; const id=uid(); state.tasks.push({id,title:$('#taskTitle').value,projectId:pid,estimated:+$('#taskPomodoros').value,done:0,priority:$('#taskPriority').value,deadline:$('#taskDeadline').value,notes:$('#taskNotes').value,status:'da fare'}); state.activeProjectId=pid; state.openProjectTasksId=pid; state.activeTaskId=id; e.target.reset(); save(); render();};
$$('.quality-buttons button').forEach(b=>b.onclick=()=>{state.selectedQuality=b.dataset.quality; $$('.quality-buttons button').forEach(x=>x.classList.remove('primary')); b.classList.add('primary');});
function closeQualityModal(){ closeAppModal('qualityModal'); $('#sessionNote').value=''; }
$('#saveQualityBtn').onclick=()=>{saveCompletedSession(); closeQualityModal(); advancePhase();};
const qualityX=$('#qualityX'); if(qualityX) qualityX.onclick=closeQualityModal;
const cancelQualityBtn=$('#cancelQualityBtn'); if(cancelQualityBtn) cancelQualityBtn.onclick=closeQualityModal;
$$('.tab').forEach(b=>b.onclick=()=>{state.selectedRank=b.dataset.rank; $$('.tab').forEach(x=>x.classList.remove('active')); b.classList.add('active'); render();});
$('#addFriendBtn').onclick=()=>{ $('#friendNameInput').value=''; openAppModal('friendModal'); };
$('#newChallengeBtn').onclick=()=>{ $('#challengeOpponentInput').value='Albi'; openAppModal('challengeModal'); };
['#xpInfoTop','#xpInfoAnalytics'].forEach(sel=>{ const el=$(sel); if(el) el.onclick=()=>openAppModal('xpInfoModal'); }); const closeXp=$('#closeXpInfo'); if(closeXp) closeXp.onclick=()=>closeAppModal('xpInfoModal');
const streakBtn=$('#streakInfoTop'); if(streakBtn) streakBtn.onclick=()=>openAppModal('streakInfoModal'); const closeStreak=$('#closeStreakInfo'); if(closeStreak) closeStreak.onclick=()=>closeAppModal('streakInfoModal');
const rankBtn=$('#rankInfoTop'); if(rankBtn) rankBtn.onclick=()=>openAppModal('rankInfoModal'); const closeRank=$('#closeRankInfo'); if(closeRank) closeRank.onclick=()=>closeAppModal('rankInfoModal');

const momentumInfoBtn=$('#momentumInfoBtn'); if(momentumInfoBtn) momentumInfoBtn.onclick=()=>openAppModal('momentumInfoModal'); const closeMomentum=$('#closeMomentumInfo'); if(closeMomentum) closeMomentum.onclick=()=>closeAppModal('momentumInfoModal');

const forecastExpandBtn=$('#forecastExpandBtn');
function toggleForecast(){ const card=$('#forecastCard'); if(!card) return; const collapsed=card.classList.toggle('forecast-collapsed'); if(forecastExpandBtn) forecastExpandBtn.textContent=collapsed?'Apri':'Chiudi'; }
if(forecastExpandBtn) forecastExpandBtn.onclick=(e)=>{ e.stopPropagation(); toggleForecast(); };
const forecastToggle=$('#forecastToggle'); if(forecastToggle) forecastToggle.onclick=(e)=>{ if(e.target.closest('button')) return; toggleForecast(); };
const forecastInfoBtn=$('#forecastInfoBtn'); if(forecastInfoBtn) forecastInfoBtn.onclick=()=>openAppModal('forecastInfoModal'); const todayForecastInfoBtn=$('#todayForecastInfoBtn'); if(todayForecastInfoBtn) todayForecastInfoBtn.onclick=()=>openAppModal('forecastInfoModal'); const closeForecast=$('#closeForecastInfo'); if(closeForecast) closeForecast.onclick=()=>closeAppModal('forecastInfoModal');
const notesSearch=$('#notesSearch'); if(notesSearch) notesSearch.oninput=renderHistory;
const clearHistoryBtn=$('#clearHistoryBtn'); if(clearHistoryBtn) clearHistoryBtn.onclick=()=>{ askConfirm('Svuotare tutta la cronologia? Verranno rimossi anche XP, heatmap e statistiche.', ()=>{ state.sessions=[]; state.corrections=[]; state.tasks=state.tasks.map(t=>({...t,done:0,status:'da fare'})); state.projects=state.projects.map(p=>({...p,manualDone:0})); save(); render(); showToast('Cronologia svuotata.'); })};


const confirmYes=$('#confirmYes'); if(confirmYes) confirmYes.onclick=()=>{ const fn=pendingConfirmAction; pendingConfirmAction=null; closeAppModal('confirmModal'); if(fn) fn(); };
const confirmCancel=$('#confirmCancel'); if(confirmCancel) confirmCancel.onclick=()=>{ pendingConfirmAction=null; closeAppModal('confirmModal'); };
const friendCancel=$('#friendCancel'); if(friendCancel) friendCancel.onclick=()=>closeAppModal('friendModal');
const friendSave=$('#friendSave'); if(friendSave) friendSave.onclick=()=>{ const name=$('#friendNameInput').value.trim(); if(!name){ showToast('Scrivi il nome amico.'); return; } state.friends.push({name,today:Math.floor(Math.random()*360),week:Math.floor(Math.random()*2200),month:Math.floor(Math.random()*6000),all:Math.floor(Math.random()*20000)}); closeAppModal('friendModal'); save(); render(); };
const challengeCancel=$('#challengeCancel'); if(challengeCancel) challengeCancel.onclick=()=>closeAppModal('challengeModal');
const challengeSave=$('#challengeSave'); if(challengeSave) challengeSave.onclick=()=>{ const opponent=$('#challengeOpponentInput').value.trim(); if(!opponent){ showToast('Scrivi contro chi è la sfida.'); return; } state.challenges.push({id:uid(),name:'Sfida 7 giorni',opponent,opponentMin:Math.floor(Math.random()*1400)+400}); closeAppModal('challengeModal'); save(); render(); };
['confirmModal','friendModal','challengeModal','xpInfoModal','streakInfoModal','rankInfoModal','momentumInfoModal','forecastInfoModal','mvpModal','qualityModal','manualModal','correctionModal'].forEach(id=>{ const el=$('#'+id); if(el) el.addEventListener('click', e=>{ if(e.target.id===id) closeAppModal(id); }); });

const hamburger=$('#hamburgerBtn');
const backdrop=$('#sidebarBackdrop');
const shell=document.querySelector('.app-shell');
function isMobileMenu(){ return window.matchMedia('(max-width: 900px)').matches; }
function closeMenu(){
  $('#sidebar')?.classList.remove('open');
  backdrop?.classList.add('hidden');
}
function toggleMenu(){
  if(isMobileMenu()){
    const sidebar=$('#sidebar');
    const willOpen=!sidebar?.classList.contains('open');
    sidebar?.classList.toggle('open');
    backdrop?.classList.toggle('hidden', !willOpen);
  }else{
    document.body.classList.toggle('sidebar-hidden');
    closeMenu();
  }
}
if(hamburger) hamburger.onclick=toggleMenu;
if(backdrop) backdrop.onclick=closeMenu;
const exportDataBtn=$('#exportDataBtn'); if(exportDataBtn) exportDataBtn.onclick=exportAppData;
const importDataBtn=$('#importDataBtn'); if(importDataBtn) importDataBtn.onclick=()=>$('#importDataFile')?.click();
const importDataFile=$('#importDataFile'); if(importDataFile) importDataFile.onchange=e=>{ importAppData(e.target.files?.[0]); e.target.value=''; };
$$('.nav-item').forEach(b=>b.addEventListener('click',()=>{ if(isMobileMenu()) closeMenu(); }));
window.addEventListener('resize',()=>{ if(!isMobileMenu()) closeMenu(); });
$('#todayLabel').textContent=new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
setInterval(syncTimer,1000); render();

// v31: MVP autosave concept enabled
