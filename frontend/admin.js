// ===== Config =====
const API_BASE = '/api';
const MAX_IMG_BYTES = 1 * 1024 * 1024; // 1 MB

// ===== UI helpers =====
const $ = (id) => document.getElementById(id);
const banner = $('banner');
function showBanner(msg, type = 'warning') {
  banner.className = `alert alert-${type}`;
  banner.textContent = msg;
  banner.style.display = 'block';
}
function hideBanner() { banner.style.display = 'none'; }

// ===== Auth =====
let auth = null; 
function authHeader() { return auth?.token ? { 'Authorization': 'Bearer ' + auth.token } : {}; }
function setAuth(a) {
  auth = a;
  if (a?.token) localStorage.setItem('xo_token', a.token);
  if (a?.user)  localStorage.setItem('xo_user', JSON.stringify(a.user));
}
function loadAuthFromStorage() {
  const t = localStorage.getItem('xo_token');
  const u = localStorage.getItem('xo_user');
  if (t && u) {
    try { auth = { token: t, user: JSON.parse(u) }; } catch { auth = null; }
  }
}
function clearAuth() {
  auth = null;
  localStorage.removeItem('xo_token');
  localStorage.removeItem('xo_user');
}

// ===== Login gate =====
const loginGate = $('loginGate');
const lUser = $('lUser');
const lKey = $('lKey');
const btnDoLogin = $('btnDoLogin');
const loginMsg = $('loginMsg');

const app = $('app');
const badgeRole = $('badgeRole');
const txtUser = $('txtUser');
const btnLogout = $('btnLogout');

function showAppShell(user) {
  badgeRole.textContent = user.role.toUpperCase();
  badgeRole.className = 'badge text-bg-secondary';
  if (user.role === 'teacher') badgeRole.className = 'badge text-bg-primary';
  if (user.role === 'admin')   badgeRole.className = 'badge text-bg-danger';
  txtUser.textContent = user.username;
  loginGate.style.display = 'none';
  app.style.display = 'block';
}

btnDoLogin.onclick = async () => {
  hideBanner();
  loginMsg.textContent = '';
  const username = lUser.value.trim();
  const key = lKey.value;
  if (!username || !key) { loginMsg.textContent = 'Completa usuario y clave.'; return; }
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept':'application/json' },
      body: JSON.stringify({ username, key })
    });
    const txt = await res.text();
    let data = {};
    try { data = JSON.parse(txt); } catch { data = { error: txt || 'Respuesta no JSON' }; }
    if (!res.ok) { loginMsg.textContent = data.error || 'Error de login'; return; }
    setAuth({ token: data.token, user: data.user });
    showAppShell(data.user);
    await init();
  } catch (e) {
    console.error('Login error', e);
    loginMsg.textContent = 'Error de red';
  }
};

btnLogout.onclick = () => {
  clearAuth();
  app.style.display = 'none';
  loginGate.style.display = 'flex';
  // Limpia tablas
  $('tbodyPending').innerHTML = '';
  $('tbodyApproved').innerHTML = '';
};

// ===== Controles =====
const qSearch = $('qSearch');
const qCategoryFilter = $('qCategoryFilter');
const btnNew = $('btnNew');
const btnReload = $('btnReload');

// ===== Modal & form =====
const modalEl = $('formModal');
const formModal = new bootstrap.Modal(modalEl);
const modalTitle = $('modalTitle');

const fCategory = $('fCategory');
const fText = $('fText');
const fQtype = $('fQtype');
const fOptsInImg = $('fOptsInImg');
const fOptsInImgWrap = $('fOptsInImgWrap');
const fImgFile = $('fImgFile');
const imgPreview = $('imgPreview');
const fImgClear = $('fImgClear');

const boxSingle = $('boxSingle');
const fAnswer = $('fAnswer');

const boxMultiple = $('boxMultiple');
const fA = $('fA');
const fB = $('fB');
const fC = $('fC');
const fD = $('fD');
const fCorrect = $('fCorrect');

const btnSave = $('btnSave');

// ===== Tablas =====
const tbodyPending = $('tbodyPending');
const tbodyApproved = $('tbodyApproved');
const lblPending = $('lblPending');

let allQuestions = [];
let editingId = null;
let editingStatus = null;

// ===== Multiple helpers =====
function toggleQtypeUI() {
  if (fQtype.value === 'single') {
    boxSingle.classList.remove('d-none');
    boxMultiple.classList.add('d-none');
    fOptsInImgWrap.classList.add('d-none');
    fOptsInImg.checked = false;
    [fA,fB,fC,fD].forEach(el => { el.disabled=false; el.value=''; });
    fCorrect.value='';
  } else {
    boxSingle.classList.add('d-none');
    boxMultiple.classList.remove('d-none');
    fOptsInImgWrap.classList.remove('d-none');
    const disabled = fOptsInImg.checked;
    [fA,fB,fC,fD].forEach(el => { el.disabled = disabled; if (disabled) el.value=''; });
  }
}
fQtype.onchange = toggleQtypeUI;
document.addEventListener('DOMContentLoaded', toggleQtypeUI);
modalEl.addEventListener('shown.bs.modal', toggleQtypeUI);

fOptsInImg.onchange = () => {
  const disabled = fOptsInImg.checked;
  [fA,fB,fC,fD].forEach(el => { el.disabled = disabled; if (disabled) el.value=''; });
};

fImgFile.onchange = () => {
  const file = fImgFile.files[0];
  if (file) {
    if (file.size > MAX_IMG_BYTES) {
      alert('Imagen excede 1 MB');
      fImgFile.value=''; imgPreview.classList.add('d-none'); imgPreview.removeAttribute('src'); return;
    }
    imgPreview.src = URL.createObjectURL(file);
    imgPreview.classList.remove('d-none');
  } else {
    imgPreview.classList.add('d-none');
    imgPreview.removeAttribute('src');
  }
};

function resetForm() {
  editingId = null;
  editingStatus = null;
  modalTitle.textContent = 'Nueva pregunta';
  fCategory.value='';
  fText.value='';
  fQtype.value='single';
  fOptsInImg.checked=false;
  fImgFile.value='';
  imgPreview.classList.add('d-none'); imgPreview.removeAttribute('src');
  fImgClear.checked=false;
  fAnswer.value='';
  fA.value=''; fB.value=''; fC.value=''; fD.value=''; fCorrect.value='';
  [fA,fB,fC,fD].forEach(el => el.disabled=false);
  toggleQtypeUI();
}

btnNew.onclick = () => { resetForm(); formModal.show(); };

function validateBeforeSubmit() {
  const errs = [];
  if (!fCategory.value.trim()) errs.push('• La categoría es obligatoria.');
  if (!fText.value.trim())      errs.push('• El enunciado es obligatorio.');
  if (fQtype.value === 'single') {
    if (!fAnswer.value.trim()) errs.push('• La respuesta (single) es obligatoria.');
  } else {
    if (!fCorrect.value) errs.push('• Debes elegir la letra correcta (A/B/C/D).');
    if (!fOptsInImg.checked) {
      if (!fA.value.trim()) errs.push('• La opción A es obligatoria.');
      if (!fB.value.trim()) errs.push('• La opción B es obligatoria.');
      if (fCorrect.value === 'c' && !fC.value.trim()) errs.push('• Si la correcta es C, completa el texto de C.');
      if (fCorrect.value === 'd' && !fD.value.trim()) errs.push('• Si la correcta es D, completa el texto de D.');
    }
  }
  return errs;
}

btnSave.onclick = async () => {
  if (!auth) { alert('Inicia sesión'); return; }
  const msgs = validateBeforeSubmit();
  if (msgs.length) { alert('Revisa:\n' + msgs.join('\n')); return; }

  const form = new FormData();
  form.append('category', String(fCategory.value).trim());
  form.append('text', String(fText.value).trim());
  form.append('qtype', String(fQtype.value));

  if (!editingId) {
    form.append('status', 'submitted');
  } else {

    if (editingStatus === 'rejected' && auth?.user?.role === 'student') {
      form.append('status', 'submitted');
    } else if (editingStatus) {
      form.append('status', String(editingStatus));
    }
  }
  if (fQtype.value === 'single') {
    form.append('answer', String(fAnswer.value).trim());
  } else {
    form.append('answer', '');
    if (fOptsInImg.checked) {
      form.append('opts_in_image', '1');
      form.append('correct', String(fCorrect.value));
    } else {
      form.append('opt_a', String(fA.value).trim());
      form.append('opt_b', String(fB.value).trim());
      if (String(fC.value).trim()) form.append('opt_c', String(fC.value).trim());
      if (String(fD.value).trim()) form.append('opt_d', String(fD.value).trim());
      form.append('correct', String(fCorrect.value));
    }
  }

  if (fImgClear.checked) form.append('img_clear', '1');
  if (fImgFile.files[0]) form.append('img_file', fImgFile.files[0]);

  // (handled above) preserve status when editing; student re-submit of rejected moves to 'submitted'

  const method = editingId ? 'PUT' : 'POST';
  const url = editingId ? `${API_BASE}/questions/${editingId}` : `${API_BASE}/questions`;

  const res = await fetch(url, { method, headers: authHeader(), body: form });
  const raw = await res.text();
  let data = {};
  try { data = JSON.parse(raw); } catch {}
  if (!res.ok) {
    console.error('Save failed', { status: res.status, raw, parsed: data });
    alert((data?.errors && data.errors.join('\n')) || data?.error || `HTTP ${res.status} — ${raw}`);
    return;
  }

  formModal.hide();
  resetForm();
  await loadList();
};

// ===== Listado =====
async function loadCategories() {
  try {
    const res = await fetch(`${API_BASE}/questions/categories?scope=all`, { headers: authHeader() });
    if (res.status === 401 || res.status === 403) throw new Error('Sesión inválida');
    const data = await res.json();
    qCategoryFilter.innerHTML = '<option value="">Todas</option>';
    (data || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c; opt.textContent = c;
      qCategoryFilter.appendChild(opt);
    });
  } catch (e) {
    showBanner('No se pudieron cargar categorías. Verifica tu sesión.', 'warning');
  }
}

async function loadList() {
  hideBanner();
  try {
    const res = await fetch(`${API_BASE}/questions`, { headers: authHeader() });
    if (res.status === 401 || res.status === 403) throw new Error('Sesión inválida');
    const data = await res.json();
    allQuestions = Array.isArray(data) ? data : [];
    renderLists();
  } catch (e) {
    console.error('Listado error', e);
    showBanner('No se pudo cargar el listado. Verifica tu sesión.', 'warning');
  }
}

function statusBadge(s) {
  const map = { draft:'secondary', submitted:'warning', approved:'success', rejected:'danger' };
  const cls = map[s] || 'light';

  const labels = {
    draft: 'Borrador',
    submitted: 'En revisión',
    approved: 'Aprobada',
    rejected: 'Rechazada'
  };
  const label = labels[s] || (s[0]?.toUpperCase() + s.slice(1));
  return `<span class="badge text-bg-${cls} status-badge">${label}</span>`;
}

function qtypeLabel(t) {
  const map = { single: 'Respuesta corta', multiple: 'Opción múltiple' };
  return map[t] || (t ? t[0].toUpperCase() + t.slice(1) : '');
}

function canEdit(row) {
  if (!auth) return false;
  if (auth.user.role === 'student') {
    return row.created_by === auth.user.username && row.status !== 'approved';
  }
  return true;
}
function canDelete(row) {
  if (!auth) return false;
  if (auth.user.role === 'student') {
    return row.created_by === auth.user.username && row.status !== 'approved';
  }
  return true;
}
function canModerate() {
  return auth && (auth.user.role === 'teacher' || auth.user.role === 'admin');
}

function matchesFilters(row) {
  const term = qSearch.value.trim().toLowerCase();
  const cat = qCategoryFilter.value;
  if (cat && row.category !== cat) return false;
  if (term) {
    const blob = `${row.category} ${row.text} ${row.created_by}`.toLowerCase();
    if (!blob.includes(term)) return false;
  }
  return true;
}

function renderLists() {
  const pendingStatuses = ['submitted','draft','rejected'];
  const filtered = allQuestions;

  const pending = filtered.filter(q => pendingStatuses.includes(q.status) && matchesFilters(q));
  const approved = filtered.filter(q => q.status === 'approved' && matchesFilters(q));

  tbodyPending.innerHTML = '';
  tbodyApproved.innerHTML = '';

  pending.forEach(row => tbodyPending.appendChild(renderRow(row, true)));
  approved.forEach(row => tbodyApproved.appendChild(renderRow(row, false)));

  const baseTitle = (auth?.user?.role === 'student') ? 'Mis pendientes' : 'Por aprobar';
  lblPending.textContent = `${baseTitle} (${pending.length})`;

  // Auto-ir a "Aprobadas" si "Por aprobar" está vacío pero sí hay aprobadas
  if (pending.length === 0 && approved.length > 0) {
    const tabBtn = document.querySelector('#tabApprovedBtn');
    if (tabBtn) tabBtn.click();
  }
}

function renderRow(row, inPending) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${row.id}</td>
  <td>${row.category}</td>
  <td>${row.qtype === 'single' ? qtypeLabel(row.qtype) : (row.qtype === 'multiple' ? (row.qtype[0].toUpperCase() + row.qtype.slice(1)) : row.qtype)}</td>
    <td>${statusBadge(row.status)}</td>
    <td>${row.text.length > 120 ? row.text.slice(0,120)+'…' : row.text}</td>
    <td>${row.created_by}</td>
    <td>${row.img ? 'Sí' : '—'}</td>
    <td class="text-end">
      <div class="row-actions">
        <button class="btn btn-outline-primary btn-sm btn-edit"><i class="bi bi-pencil-square me-1"></i>Ver / editar</button>
        ${canDelete(row) ? '<button class="btn btn-outline-danger btn-sm btn-del"><i class="bi bi-trash me-1"></i>Eliminar</button>' : ''}
        ${canModerate() && inPending ? '<button class="btn btn-success btn-sm btn-approve"><i class="bi bi-check2 me-1"></i>Aprobar</button>' : ''}
        ${canModerate() && inPending ? '<button class="btn btn-warning btn-sm btn-reject"><i class="bi bi-x-lg me-1"></i>Rechazar</button>' : ''}
        ${canModerate() && !inPending ? '<button class="btn btn-outline-secondary btn-sm btn-unapprove"><i class="bi bi-arrow-counterclockwise me-1"></i>Regresar a revisión</button>' : ''}
      </div>
    </td>
  `;

  tr.querySelector('.btn-edit').onclick = async () => {
    if (!canEdit(row)) { alert('No puedes editar esta pregunta'); return; }
    editingId = row.id;
    editingStatus = row.status;
    modalTitle.textContent = `Ver / editar #${row.id}`;

    fCategory.value = row.category || '';
    fText.value = row.text || '';
    fQtype.value = row.qtype || 'single';
    fOptsInImg.checked = !!row.opts_in_image;
    fImgClear.checked = false;
    fImgFile.value = '';

    imgPreview.classList.add('d-none'); imgPreview.removeAttribute('src');
    try {
      const resImg = await fetch(`${API_BASE}/questions/${row.id}/image`, { headers: authHeader(), cache: 'no-store' });
      const type = resImg.headers.get('content-type') || '';
      if (resImg.ok && type.startsWith('image/')) {
        const blob = await resImg.blob();
        imgPreview.src = URL.createObjectURL(blob);
        imgPreview.classList.remove('d-none');
      }
    } catch {}

    fAnswer.value = row.answer || '';
    fA.value = row.opt_a || ''; fB.value = row.opt_b || ''; fC.value = row.opt_c || ''; fD.value = row.opt_d || '';
    fCorrect.value = row.correct || '';

    formModal.show();
    setTimeout(() => toggleQtypeUI(), 0);
  };

  const btnDel = tr.querySelector('.btn-del');
  if (btnDel) btnDel.onclick = async () => {
    if (!confirm('¿Borrar esta pregunta?')) return;
    const res = await fetch(`${API_BASE}/questions/${row.id}`, { method: 'DELETE', headers: authHeader() });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) { alert(data.error || 'Error'); return; }
    await loadList();
  };

  const btnApprove = tr.querySelector('.btn-approve');
  if (btnApprove) btnApprove.onclick = async () => {
    const res = await fetch(`${API_BASE}/questions/${row.id}/status`, {
      method: 'PUT',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved' })
    });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) { alert(data.error || 'Error'); return; }
    await loadList();
  };

  const btnReject = tr.querySelector('.btn-reject');
  if (btnReject) btnReject.onclick = async () => {
    const res = await fetch(`${API_BASE}/questions/${row.id}/status`, {
      method: 'PUT',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'rejected' })
    });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) { alert(data.error || 'Error'); return; }
    await loadList();
  };

  const btnUnapprove = tr.querySelector('.btn-unapprove');
  if (btnUnapprove) btnUnapprove.onclick = async () => {
    if (!confirm('¿Regresar esta pregunta a revisión?')) return;
    const res = await fetch(`${API_BASE}/questions/${row.id}/status`, {
      method: 'PUT',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'submitted' })
    });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) { alert(data.error || 'Error'); return; }
    await loadList();
  };

  return tr;
}

qSearch.oninput = () => renderLists();
qCategoryFilter.onchange = () => renderLists();
btnReload.onclick = () => loadList();

// ===== Init =====
async function init() {
  hideBanner();
  await loadCategories();
  await loadList();
}

loadAuthFromStorage();
if (auth?.token && auth?.user) {
  showAppShell(auth.user);
  init();
} else {
  loginGate.style.display = 'flex';
}
