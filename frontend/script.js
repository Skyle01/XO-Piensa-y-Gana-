
(() => {
  const LS_KEY = 'xo.tournament.v1';
  let tournament = loadTournament();
  let pendingLogoTeamId = null;

  function loadTournament() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && Array.isArray(obj.players)) return obj;
      }
    } catch {}
    return { players: [], history: [] };
  }
  function saveTournament() {
    localStorage.setItem(LS_KEY, JSON.stringify(tournament));
    renderScoreboard();
    fillSelects();
  }

  const els = {
    appHeader: document.getElementById('appHeader'),
    secTournament: document.getElementById('tournamentSection'),
    secGame: document.getElementById('gameSection'),

    teamNameInput: document.getElementById('teamNameInput'),
    addTeamBtn: document.getElementById('addTeamBtn'),
    scoreTbody: document.getElementById('scoreTbody'),

    selectA: document.getElementById('selectA'),
    selectB: document.getElementById('selectB'),
    startMatchBtn: document.getElementById('startMatchBtn'),

    finalizeBtn: document.getElementById('finalizeBtn'),
    resetStatsBtn: document.getElementById('resetStatsBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),

    teamALabel: document.getElementById('teamALabel'),
    teamBLabel: document.getElementById('teamBLabel'),
    turnPill: document.getElementById('turnPill'),
    board: document.getElementById('board'),

  // qCategorySelect removed: questions always random
  askBtn: document.getElementById('askBtn'),
  questionCard: document.getElementById('questionCard'),
  categoryBadge: document.getElementById('categoryBadge'),
  questionText: document.getElementById('questionText'),
  optionsWrap: document.getElementById('optionsWrap'),
  questionImg: document.getElementById('questionImg'),
  answerBox: document.getElementById('answerBox'),
  skipBtn: document.getElementById('skipBtn'),
  showBtn: document.getElementById('showBtn'),

    timerDock: document.getElementById('timerDock'),
    timeLabel: document.getElementById('timeLabel'),
    pauseBtn: document.getElementById('pauseBtn'),
    progressWrap: document.getElementById('progressWrap'),
    progressBar: document.getElementById('progressBar'),

    cancelMatchBtn: document.getElementById('cancelMatchBtn'),
    finishMatchBtn: document.getElementById('finishMatchBtn'),

    gf: document.getElementById('grandFinale'),
    gfBack: document.getElementById('gfBack'),
    gfBox: document.getElementById('gfBox'),
    gfStage: document.getElementById('gfStage'),
    gfRest: document.getElementById('gfRest'),
    gfClose: document.getElementById('gfClose'),

    bigMsg: document.getElementById('bigMsg'),
    bigMsgContent: document.getElementById('bigMsgContent'),

    logoPicker: document.getElementById('logoPicker'),
  };

  const uid = () => Math.random().toString(36).slice(2,10);
  const escapeHtml = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const byId = id => tournament.players.find(p=>p.id===id);

  function renderScoreboard(){
    const rows = [...tournament.players].sort((a,b)=>{
      if(b.pts!==a.pts) return b.pts-a.pts;
      if(b.w!==a.w) return b.w-a.w;
      return a.name.localeCompare(b.name);
    });
    els.scoreTbody.innerHTML = rows.map(p=>`
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td><strong>${p.pts}</strong></td>
        <td>${p.w}</td>
        <td>${p.d}</td>
        <td>${p.l}</td>
        <td style="text-align:right">
          <button class="btn btn-ghost" data-logo="${p.id}" title="Cargar logo">🖼️</button>
          <button class="btn btn-ghost" data-del="${p.id}" title="Eliminar">🗑️</button>
        </td>
      </tr>`).join('') || `<tr><td colspan="6" class="sub">Sin equipos aún</td></tr>`;
  }
  function fillSelects(){
    const opts = tournament.players.map(p=>`<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    const def = `<option value="">—</option>`;
    els.selectA.innerHTML = def + opts;
    els.selectB.innerHTML = def + opts;
    els.startMatchBtn.disabled = tournament.players.length < 2;
  }

  // Torneo: agregar / borrar / logo
  els.addTeamBtn.addEventListener('click',()=>{
    const name = els.teamNameInput.value.trim();
    if(!name) return;
    if(tournament.players.some(p=>p.name.toLowerCase()===name.toLowerCase())){ alert('Ese equipo ya existe.'); return; }
    tournament.players.push({id:uid(), name, pts:0, w:0, d:0, l:0, logo:null});
    els.teamNameInput.value = '';
    saveTournament();
  });
  els.scoreTbody.addEventListener('click',e=>{
    const btnDel = e.target.closest('button[data-del]');
       const btnLogo = e.target.closest('button[data-logo]');
    if(btnDel){
      const id = btnDel.getAttribute('data-del'); const p = byId(id); if(!p) return;
      if(!confirm(`Eliminar equipo “${p.name}”?`)) return;
      tournament.players = tournament.players.filter(x=>x.id!==id);
      if(els.selectA.value===id) els.selectA.value=''; if(els.selectB.value===id) els.selectB.value='';
      saveTournament();
      return;
    }
    if(btnLogo){
      pendingLogoTeamId = btnLogo.getAttribute('data-logo');
      els.logoPicker.value = '';
      els.logoPicker.click();
    }
  });

  els.logoPicker.addEventListener('change', async () => {
    const file = els.logoPicker.files && els.logoPicker.files[0];
    if(!file || !pendingLogoTeamId) return;
    try{
      const dataUrl = await resizeToDataURL(file, 180);
      const p = byId(pendingLogoTeamId);
      if(p){ p.logo = dataUrl; saveTournament(); }
    }catch{
      alert('No se pudo cargar el logo.');
    }finally{
      pendingLogoTeamId = null;
      els.logoPicker.value = '';
    }
  });

  async function resizeToDataURL(file, maxSide=180){
    const data = await fileToDataURL(file);
    const img = await loadImage(data);
    const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/webp', 0.85);
  }
  function fileToDataURL(file){
    return new Promise((res, rej)=>{
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }
  function loadImage(src){
    return new Promise((res, rej)=>{
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }

  els.resetStatsBtn.addEventListener('click',()=>{
    if(!tournament.players.length) return;
    if(!confirm('¿Reiniciar estadísticas (Pts/W/D/L) de todos los equipos?')) return;
    tournament.players = tournament.players.map(p=>({...p, pts:0,w:0,d:0,l:0}));
    saveTournament();
  });
  els.clearAllBtn.addEventListener('click',()=>{
    if(!confirm('Esto borrará todos los equipos y sus estadísticas. ¿Continuar?')) return;
    tournament = {players:[], history:[]};
    saveTournament();
  });

  // Iniciar partida (evento)
  els.startMatchBtn.addEventListener('click', ()=>{
    const idA = els.selectA.value;
    const idB = els.selectB.value;
    if(!idA || !idB) return alert('Elige dos equipos.');
    if(idA === idB) return alert('Los equipos deben ser distintos.');
    const a = byId(idA), b = byId(idB);
    if(!a || !b) return alert('Equipos inválidos.');
    startMatch(a,b);
  });

  // ==== Grand Finale (podio) ====
  els.finalizeBtn.addEventListener('click',()=>{
    if(tournament.players.length<1) return alert('No hay equipos.');
    const mode = document.querySelector('input[name="podioMode"]:checked')?.value || 'auto';
    if(mode === 'manual'){
      // show manual selector and prefill options
      const podioBox = document.getElementById('manualPodio');
      const sel1 = document.getElementById('podio1');
      const sel2 = document.getElementById('podio2');
      const sel3 = document.getElementById('podio3');
      const opts = tournament.players.map(p=>`<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
      sel1.innerHTML = `<option value="">—</option>` + opts;
      sel2.innerHTML = `<option value="">—</option>` + opts;
      sel3.innerHTML = `<option value="">—</option>` + opts;
      podioBox.classList.remove('hidden');
      return;
    }
    // Automatic rendering
    renderPodioFromOrder(null);
    launchConfetti(100, 5200);
  });

  // Toggle manual podio visibility when mode changes
  document.querySelectorAll('input[name="podioMode"]').forEach(r=>{
    r.addEventListener('change', ()=>{
      const val = document.querySelector('input[name="podioMode"]:checked')?.value || 'auto';
      const podioBox = document.getElementById('manualPodio');
      if(podioBox) podioBox.classList.toggle('hidden', val !== 'manual');
      // if switching to manual, build dynamic list according to current number of players
      if(val === 'manual') buildManualPodioList();
    });
  });

  // Finalize manual button
  const finalizeManualBtn = document.getElementById('finalizeManualBtn');
  if(finalizeManualBtn){
    finalizeManualBtn.addEventListener('click', ()=>{
      // collect selected ids in order (1..N)
      const list = document.getElementById('manualPodioList');
      const selects = [...list.querySelectorAll('select')];
      const ids = selects.map(s=> s.value || null);
      // validation: ensure at least first place selected and no duplicates among non-empty
      if(!ids[0]) return alert('Selecciona el primer lugar (1º).');
      const chosen = ids.filter(Boolean);
      const dup = chosen.find((v,i)=> chosen.indexOf(v)!==i);
      if(dup) return alert('Cada equipo sólo puede ocupar una posición. Revisa duplicados.');
      renderPodioFromOrder(ids);
      const podioBox = document.getElementById('manualPodio'); if(podioBox) podioBox.classList.add('hidden');
      launchConfetti(100, 5200);
    });
  }

  // Timeout prompt helpers
  const timeoutPrompt = document.getElementById('timeoutPrompt');
  const timeoutContinueBtn = document.getElementById('timeoutContinueBtn');
  const timeoutCloseBtn = document.getElementById('timeoutCloseBtn');
  function showTimeoutPrompt(){ if(!timeoutPrompt) return; timeoutPrompt.classList.remove('hidden'); }
  function hideTimeoutPrompt(){ if(!timeoutPrompt) return; timeoutPrompt.classList.add('hidden'); }

  if(timeoutContinueBtn){ timeoutContinueBtn.addEventListener('click', ()=>{
    // Continue like pressing the bell: pause timer already stopped; mark as paused until resumed
    hideTimeoutPrompt(); game.paused = true; document.getElementById('qStatus').textContent = 'Continuando: el moderador puede escuchar la respuesta...';
  }); }
  if(timeoutCloseBtn){ timeoutCloseBtn.addEventListener('click', ()=>{
    hideTimeoutPrompt();
    // behave like 'Incorrecto'
    game.q = null; document.getElementById('markSelector').classList.add('hidden');
    const skip = document.getElementById('skipBtn'); if(skip) skip.classList.add('hidden');
    clearQuestionUi('Tiempo agotado. Pulsa "Iniciar pregunta" para cargar otra.');
    collapseQuestionCard(); document.body.classList.add('question-mode');
    document.getElementById('qStatus').textContent = 'Tiempo agotado. Pulsa "Iniciar pregunta" para cargar otra.';
  }); }

  function renderPodioFromOrder(order){
    const players = [...tournament.players];
    let ranking = [];
    if(!order){
      ranking = players.sort((a,b)=>{
        if(b.pts!==a.pts) return b.pts-a.pts;
        if(b.w!==a.w) return b.w-a.w;
        return a.name.localeCompare(b.name);
      });
    }else{
      // order may include nulls or be shorter/longer; map ids to players and then append remaining players
      const provided = order.map(id=> players.find(p=>p.id===id) || null);
      const providedIds = new Set(order.filter(Boolean));
      const remaining = players.filter(p=> !providedIds.has(p.id));
      ranking = provided.concat(remaining);
    }

    // Top 3 are first three entries of ranking
    const top3 = [ranking[0] || null, ranking[1] || null, ranking[2] || null];

    // Render podium stage (2º | 1º | 3º)
    els.gfStage.innerHTML = '';
    const orderMap = [1,0,2]; const pillarClass = ['second','first','third'];
    orderMap.forEach((idxCol,i)=>{
      const p = ranking[idxCol] || null;
      const label = idxCol===0?'1º' : (idxCol===1?'2º':'3º');
      const medal = label==='1º'?'🥇': (label==='2º'?'🥈':'🥉');
      const kind  = label==='1º'?'gold': (label==='2º'?'silver':'bronze');
      const avatar = p && p.logo ? `<img class="avatar" src="${p.logo}" alt="logo">` : `<div class="avatar-initial">${p ? escapeHtml(p.name.charAt(0).toUpperCase()) : '—'}</div>`;
      if(!p){
        els.gfStage.innerHTML += `
          <div class="pillar ${pillarClass[i]} ${kind}">
            <div class="rank">${label}</div>
            <div class="medal">${medal}</div>
            ${avatar}
            <div class="name">—</div>
            <div class="meta">—</div>
          </div>`;
        return;
      }
      els.gfStage.innerHTML += `
        <div class="pillar ${pillarClass[i]} ${kind}">
          ${label==='1º' ? '<div class="crown">👑</div>' : ''}
          <div class="rank">${label}</div>
          <div class="medal">${medal}</div>
          ${avatar}
          <div class="name">${escapeHtml(p.name)}</div>
          <div class="meta">${p.pts} pts · W${p.w}/D${p.d}/L${p.l}</div>
        </div>`;
    });

    // Render the rest (4º, 5º, ...) following the ranking order
    const restArr = ranking.slice(3);
    if(restArr.length===0){
      els.gfRest.innerHTML = `<div class="sub">No hay más equipos</div>`;
    }else{
      els.gfRest.innerHTML = restArr.map((p,i)=>{
        const place = i+4;
        if(!p) return `<div class="sub">${place}º — —</div>`;
        const avatar = p.logo ? `<img class="chip-avatar" src="${p.logo}" alt="logo">` : `<span class="chip-initial">${escapeHtml(p.name.charAt(0).toUpperCase())}</span>`;
        return `<div style="display:flex; gap:12px; align-items:center; margin-bottom:8px"><div style="width:56px; font-weight:900">${place}º</div><div class="chip">${avatar}<span style="margin-left:8px">${escapeHtml(p.name)} · ${p.pts} pts</span></div></div>`;
      }).join('');
    }
    els.gf.classList.add('show');
  }

  // Build dynamic manual podio list: one select per position (1..N participants)
  function buildManualPodioList(){
    const container = document.getElementById('manualPodioList');
    if(!container) return;
    container.innerHTML = '';
    const players = [...tournament.players];
    const optsHtml = `<option value="">—</option>` + players.map(p=>`<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    // create a select for each place: 1º, 2º, 3º, ... Nº
    for(let i=0;i<players.length;i++){
      const place = i+1;
      const row = document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.style.alignItems='center';
      row.innerHTML = `<div style="width:64px; font-weight:900;">${place}º</div>`;
      const sel = document.createElement('select'); sel.className='input'; sel.innerHTML = optsHtml;
      sel.setAttribute('data-place', String(place));
      // when selection changes update other selects to prevent duplicates visually
      sel.addEventListener('change', ()=>{ updateManualSelects(); });
      row.appendChild(sel);
      container.appendChild(row);
    }
    // after building, run an update to ensure no duplicates are preselected
    updateManualSelects();
  }

  // Disable chosen options in other selects to visually prevent duplicates
  function updateManualSelects(){
    const container = document.getElementById('manualPodioList'); if(!container) return;
    const selects = [...container.querySelectorAll('select')];
    const chosen = selects.map(s=> s.value).filter(Boolean);
    selects.forEach(s=>{
      const current = s.value;
      const options = [...s.options];
      options.forEach(opt=>{
        if(!opt.value) return opt.disabled = false; // placeholder always enabled
        // disable if chosen elsewhere
        opt.disabled = chosen.includes(opt.value) && opt.value !== current;
      });
    });
  }

  [els.gfClose, els.gfBack].forEach(el=>{
    el.addEventListener('click', ()=> els.gf.classList.remove('show'));
  });

  // ==== Juego ====
  const game = {
    a:null, b:null,
    symbols:{A:'X', B:'O'},
    turn:null,
    board:Array(9).fill(''),
    boardEnabled:false,
    finished:false,
    q:null,
    durationMs:3*60*1000, remainMs:3*60*1000, timerId:null, paused:false
  };

  function renderPlayerChip(el, team){
    const avatar = team.logo
      ? `<img class="pc-avatar" src="${team.logo}" alt="logo">`
      : `<span class="pc-initial">${escapeHtml(team.name.charAt(0).toUpperCase())}</span>`;
    el.innerHTML = `${avatar}<span class="pc-name">${escapeHtml(team.name)}</span>`;
  }

  function startMatch(a,b){
    game.a=a; game.b=b; game.turn=null;
    game.board=Array(9).fill(''); game.boardEnabled=false; game.finished=false; game.q=null;

  renderPlayerChip(els.teamALabel, a);
  renderPlayerChip(els.teamBLabel, b);
  els.turnPill.textContent='';

  // preparar botones de selección manual (render con avatar + nombre)
  const markBtnA = document.getElementById('markBtnA');
  const markBtnB = document.getElementById('markBtnB');
  const renderMarkBtn = (btn, team, symbol) => {
    const avatarHtml = team.logo
      ? `<img src="${team.logo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="logo">`
      : `${escapeHtml(team.name.charAt(0).toUpperCase())}`;
    btn.className = 'mark-btn';
    btn.innerHTML = `
      <div class="mark-avatar ${symbol.toLowerCase()}">${avatarHtml}</div>
      <div class="mark-name">${escapeHtml(team.name)}</div>
    `;
  };
  renderMarkBtn(markBtnA, a, 'X');
  renderMarkBtn(markBtnB, b, 'O');
  document.getElementById('markSelector').classList.add('hidden');

    document.body.classList.add('has-timer');
    els.appHeader.classList.add('hidden');
    els.secTournament.classList.add('hidden');
    els.secGame.classList.remove('hidden');
    els.timerDock.classList.remove('hidden');

    renderBoard();
    resetTimerUi(true);
    // Al iniciar el duelo, mostrar la interfaz de pre-pregunta (pregunta no cargada)
      collapseQuestionCard();
      setBoardEnabled(false);
      // mostrar la caja de preguntas disponible (pre-pregunta) y ocultar el tablero
      document.body.classList.remove('board-mode'); document.body.classList.add('question-mode');
  }

  function renderBoard(){
    els.board.innerHTML='';
    game.board.forEach((val,idx)=>{
      const btn=document.createElement('button');
      btn.className='cell'+(game.boardEnabled?'':' disabled');
      btn.textContent=val;
      if(val) btn.setAttribute('data-symbol',val);
      btn.addEventListener('click',()=>onCellClick(idx,btn));
      els.board.appendChild(btn);
    });
  }
  function setBoardEnabled(on){
    game.boardEnabled=on;
    [...els.board.children].forEach(c=>c.classList.toggle('disabled',!on));
  }
  function onCellClick(i,el){
    if(!game.boardEnabled||game.finished) return;
    if(game.board[i]) return;
    // marcar con el símbolo del equipo seleccionado como 'turn'
    const s = game.turn==='A'?game.symbols.A: (game.turn==='B'?game.symbols.B:'');
    if(!s) return;
    game.board[i]=s; el.textContent=s; el.setAttribute('data-symbol',s); el.classList.add('placed');
    setBoardEnabled(false);

    const win=winnerOf(game.board);
    if(win){ endMatch(win===game.symbols.A?'A':'B'); return; }
    if(game.board.every(x=>x)){ endMatch('D'); return; }

  // En este nuevo modelo no se alternan turnos automáticamente
  els.turnPill.textContent = '';
  }
  function winnerOf(b){
    const L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for(const [a,c,d] of L) if(b[a]&&b[a]===b[c]&&b[a]===b[d]) return b[a];
    return '';
  }

  function endMatch(result){
    if(game.finished) return;
    game.finished=true; stopTimer(); setBoardEnabled(false);

    if(result==='A'){ applyResult(game.a.id,'win'); applyResult(game.b.id,'loss'); bigToast(`¡Gana ${game.a.name}! (+2)`); }
    else if(result==='B'){ applyResult(game.b.id,'win'); applyResult(game.a.id,'loss'); bigToast(`¡Gana ${game.b.name}! (+2)`); }
    else { applyResult(game.a.id,'draw'); applyResult(game.b.id,'draw'); bigToast('¡Empate! (+1 para ambos)'); }

    saveTournament();

    setTimeout(()=>{
      els.secGame.classList.add('hidden');
      els.secTournament.classList.remove('hidden');
      els.appHeader.classList.remove('hidden');
      els.timerDock.classList.add('hidden');
      document.body.classList.remove('has-timer');
      clearImage();
    },4000);
  }
  function applyResult(id,kind){
    const p=byId(id); if(!p) return;
    if(kind==='win'){ p.w++; p.pts+=2; }
    else if(kind==='loss'){ p.l++; /* no change to points on loss */ }
    else { p.d++; p.pts+=1; }
  }


  els.askBtn.addEventListener('click', async ()=>{
    if(!game.q){
      try{ await askQuestion(); }
      catch{ expandQuestionCard(); document.getElementById('qStatus').textContent='No se pudo cargar la pregunta. Intenta de nuevo.'; }
    }else{
      // Ya hay una pregunta cargada: sólo abrir la caja para verla
      expandQuestionCard(); document.getElementById('qStatus').textContent='Pregunta cargada. Usa "Mostrar" o la campana.';
    }
  });
  // Saltar: cargar otra pregunta automáticamente
  els.skipBtn.addEventListener('click',()=>{ askQuestion(); });
  els.showBtn.addEventListener('click',()=>{ if(!game.q) return; renderAnswer(game.q,true); document.getElementById('qStatus').textContent='Respuesta mostrada'; document.getElementById('markSelector').classList.remove('hidden'); });

  // Campana: pausa para que el estudiante diga la respuesta (no revela nada)
  const bellBtn = document.getElementById('bellBtn');
  bellBtn.addEventListener('click', ()=>{
    if(!game.q) return;
    game.paused = true; stopTimer();
    document.getElementById('qStatus').textContent = 'Campana: esperando que el participante responda...';
  });

  // Selección manual de qué equipo marcará
  const markBtnA = document.getElementById('markBtnA');
  const markBtnB = document.getElementById('markBtnB');
  markBtnA.addEventListener('click', ()=>{
    if(!game.a) return; game.turn='A'; setBoardEnabled(true); collapseQuestionCard(); stopTimer(); toast(`Seleccionado: ${game.a.name} marca`);
    document.getElementById('markSelector').classList.add('hidden'); document.getElementById('qStatus').textContent='';
    // Mostrar solo el tablero en grande
    document.body.classList.remove('question-mode'); document.body.classList.add('board-mode');
  });
  markBtnB.addEventListener('click', ()=>{
    if(!game.b) return; game.turn='B'; setBoardEnabled(true); collapseQuestionCard(); stopTimer(); toast(`Seleccionado: ${game.b.name} marca`);
    document.getElementById('markSelector').classList.add('hidden'); document.getElementById('qStatus').textContent='';
    document.body.classList.remove('question-mode'); document.body.classList.add('board-mode');
  });

  // Incorrecto: cierra la caja de preguntas, borra la pregunta cargada y deja el estado pre-pregunta.
  // De esta forma, al volver a presionar 'Iniciar pregunta' se cargará una pregunta nueva.
  const wrongBtn = document.getElementById('wrongBtn');
  wrongBtn.addEventListener('click', ()=>{
    game.q = null; stopTimer(); document.getElementById('markSelector').classList.add('hidden');
    const skip = document.getElementById('skipBtn'); if(skip) skip.classList.add('hidden');
    // limpiar la UI de la pregunta para evitar que quede contenido "congelado"
    clearQuestionUi('Respuesta incorrecta. Pulsa "Iniciar pregunta" para cargar otra.');
    collapseQuestionCard(); document.body.classList.add('question-mode');
    document.getElementById('qStatus').textContent = 'Respuesta incorrecta. Pulsa "Iniciar pregunta" para cargar otra.';
  });

  // Nueva pregunta desde el tablero: abrir la caja de preguntas y cargar una
  const newQuestionBtn = document.getElementById('newQuestionBtn');
  if(newQuestionBtn){ newQuestionBtn.addEventListener('click', ()=>{ document.body.classList.remove('board-mode'); askQuestion(); }); }

  async function askQuestion(){
    try{
      const q = await fetchRandomQuestion();
      game.q=q; expandQuestionCard(); renderQuestion(q); resetTimerUi();
      // When a new question is presented, ensure mark selector hidden and no team can mark
      document.getElementById('markSelector').classList.add('hidden');
    }catch{
      game.q=null; expandQuestionCard(); clearQuestionUi('No se pudo cargar la pregunta. Intenta de nuevo.'); stopTimer();
    }
  }

  function expandQuestionCard(){
    els.questionCard.classList.remove('hidden');
    els.answerBox.classList.add('hidden'); els.answerBox.innerHTML='';
    document.getElementById('qStatus').textContent='';
    // mostrar botón Saltar junto a Iniciar pregunta
    const skip = document.getElementById('skipBtn'); if(skip) skip.classList.remove('hidden');
    // Modo pregunta ocupa más espacio y oculta el tablero
    document.body.classList.add('question-mode');
  }
  function collapseQuestionCard(){
    els.questionCard.classList.add('hidden');
    els.answerBox.classList.add('hidden'); els.answerBox.innerHTML='';
    clearImage();
    // ocultar botón Saltar cuando la caja está cerrada
    const skip = document.getElementById('skipBtn'); if(skip) skip.classList.add('hidden');
    document.body.classList.remove('question-mode');
  }

  // Imagen robusta
  let currentImgObjectURL=null;
  async function loadImageForQuestion(id){
    try{
      const res=await fetch(`/api/questions/${id}/image`,{cache:'no-store'});
      const type=res.headers.get('content-type')||'';
      if(!res.ok||!type.startsWith('image/')){ clearImage(); return; }
      const blob=await res.blob(); clearImage();
      currentImgObjectURL=URL.createObjectURL(blob);
      els.questionImg.src=currentImgObjectURL; els.questionImg.classList.remove('hidden');
    }catch{ clearImage(); }
  }
  function clearImage(){
    if(currentImgObjectURL){ URL.revokeObjectURL(currentImgObjectURL); currentImgObjectURL=null; }
    els.questionImg.classList.add('hidden'); els.questionImg.removeAttribute('src');
  }

  function renderQuestion(q){
    els.categoryBadge.textContent = q.category || '—';
    const txt = (q.text||'').trim(); els.questionText.textContent = txt || '(sin enunciado)';

    els.optionsWrap.innerHTML='';
    if(q.qtype==='multiple' && !q.opts_in_image){
      const letters=['a','b','c','d'];
      els.optionsWrap.innerHTML = letters.map(l=>{
        const t=q[`opt_${l}`]; if(!t && (l==='c'||l==='d')) return '';
        const L=l.toUpperCase(); return `<div class="item"><strong>${L}.</strong> ${escapeHtml(t||'')}</div>`;
      }).join('');
    }

    loadImageForQuestion(q.id);

    els.answerBox.classList.add('hidden'); els.answerBox.innerHTML='';
    setBoardEnabled(false);
  }

  function clearQuestionUi(msg=''){
    els.categoryBadge.textContent='—';
    els.questionText.textContent=msg||'';
    els.optionsWrap.innerHTML=''; clearImage();
    els.answerBox.classList.add('hidden'); els.answerBox.innerHTML='';
  }

  function renderAnswer(q, visible){
    let html='';
    if(q.qtype==='single'){
      html = `<strong>Respuesta:</strong> ${escapeHtml(q.answer||'(sin dato)')}`;
    }else{
      const letter=(q.correct||'').toString().toUpperCase();
      const text=q[`opt_${(q.correct||'').toLowerCase()}`]||'';
      const showText = q.opts_in_image ? '' : ` — ${escapeHtml(text)}`;
      html = `<strong>Respuesta:</strong> ${letter}${showText}`;
    }
    els.answerBox.innerHTML=html;
    if(visible) els.answerBox.classList.remove('hidden'); else els.answerBox.classList.add('hidden');
  }

  async function fetchRandomQuestion(category){
    const url=new URL('/api/questions/random', location.origin);
    if(category) url.searchParams.set('category', category);
    const res=await fetch(url);
    if(!res.ok) throw new Error('http '+res.status);
    const q=await res.json();
    return {
      id:q.id, text:q.text, qtype:q.qtype, answer:q.answer,
      opt_a:q.opt_a, opt_b:q.opt_b, opt_c:q.opt_c, opt_d:q.opt_d,
      correct:q.correct, category:q.category, opts_in_image:!!q.opts_in_image
    };
  }

  // Tiempo
  function resetTimerUi(onlyPaint=false){
    stopTimer(); game.remainMs=game.durationMs; paintTimer();
    if(!onlyPaint) startTimer();
  }
  function startTimer(){
    stopTimer(); const startAt=Date.now(); game.paused=false; els.pauseBtn.textContent='Pausar';
    game.timerId=setInterval(()=>{
      if(game.paused) return;
      const dt=Date.now()-startAt; game.remainMs=Math.max(0, game.durationMs-dt); paintTimer();
      if(game.remainMs<=0){
          // tiempo agotado -> mostrar diálogo que permita continuar (como campana) o cerrar la pregunta
          stopTimer();
          toast('Tiempo agotado.');
          // only show the dialog if a question is loaded
          if(game.q){
            showTimeoutPrompt();
          } else {
            // fallback: ensure UI is cleaned
            const skip = document.getElementById('skipBtn'); if(skip) skip.classList.add('hidden');
            clearQuestionUi('Tiempo agotado. Pulsa "Iniciar pregunta" para cargar otra.');
            collapseQuestionCard(); document.body.classList.add('question-mode');
            document.getElementById('qStatus').textContent='Tiempo agotado. Pulsa "Iniciar pregunta" para cargar otra.';
          }
        }
    },100);
  }
  function stopTimer(){ if(game.timerId){ clearInterval(game.timerId); game.timerId=null; } }
  function paintTimer(){
    const mm=Math.floor(game.remainMs/60000), ss=Math.floor((game.remainMs%60000)/1000);
    els.timeLabel.textContent=`${mm}:${String(ss).padStart(2,'0')}`;
    const pct=100*(1 - game.remainMs/game.durationMs);
    els.progressBar.style.width=`${pct}%`;
    if(game.remainMs<=15000) els.progressWrap.classList.add('pulse15'); else els.progressWrap.classList.remove('pulse15');
  }
  els.pauseBtn.addEventListener('click',()=>{
    game.paused=!game.paused; els.pauseBtn.textContent=game.paused?'Continuar':'Pausar';
  });

  els.cancelMatchBtn.addEventListener('click',()=>{
    if(!confirm('Cancelar esta partida? No se modificará el marcador.')) return;
    stopTimer(); els.secGame.classList.add('hidden'); els.secTournament.classList.remove('hidden');
    els.appHeader.classList.remove('hidden'); els.timerDock.classList.add('hidden');
    document.body.classList.remove('has-timer'); clearImage();
  });


  // Toasts
  let toastTimer=null;
  function toast(msg){
    let el=document.getElementById('toast');
    if(!el){
      el=document.createElement('div'); el.id='toast';
      el.style.position='fixed'; el.style.left='50%'; el.style.top='18px'; el.style.transform='translateX(-50%)';
      el.style.background='#111827'; el.style.color='#fff'; el.style.padding='12px 16px'; el.style.borderRadius='12px';
      el.style.boxShadow='0 10px 30px rgba(0,0,0,.12)'; el.style.zIndex='1201'; document.body.appendChild(el);
    }
    el.textContent=msg; el.style.opacity=1; clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{ el.style.opacity=0; },1800);
  }
  function bigToast(msg){
    els.bigMsgContent.textContent=msg; els.bigMsg.classList.remove('hidden');
    setTimeout(()=>els.bigMsg.classList.add('hidden'),4000);
  }

  function launchConfetti(n=100, duration=5000){
    [...document.querySelectorAll('.confetti')].forEach(el=>el.remove());
    for(let i=0;i<n;i++){
      const p=document.createElement('div');
      p.className='confetti fall';
      const size = 6 + Math.random()*10;
      p.style.width = size+'px';
      p.style.height = (size*1.4)+'px';
      p.style.left = (Math.random()*100)+'%';
      p.style.animationDuration = (3+Math.random()*3)+'s';
      p.style.animationDelay = (Math.random()*1.2)+'s';
      p.style.background = ['#60a5fa','#ef4444','#22c55e','#fbbf24','#a78bfa'][Math.floor(Math.random()*5)];
      p.style.opacity = .9;
      els.gf.appendChild(p);
    }
    setTimeout(()=>{ [...document.querySelectorAll('.confetti')].forEach(el=>el.remove()); }, duration+1500);
  }

  // Render inicial
  renderScoreboard();
  fillSelects();
})();
