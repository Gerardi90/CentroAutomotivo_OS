/* ════════════════════════════════════════════════════
   ESTADO GLOBAL
════════════════════════════════════════════════════ */
const state = {
  ordens: [],
  ordemAtual: null,
  filteredOrdens: []
};

/* ════════════════════════════════════════════════════
   API
════════════════════════════════════════════════════ */
const API = {
  base: '/api',

  async req(method, path, body) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(this.base + path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
    return data;
  },

  getOrdens:          ()           => API.req('GET',    '/ordens'),
  getOrdem:           (id)         => API.req('GET',    `/ordens/${id}`),
  createOrdem:        (body)       => API.req('POST',   '/ordens', body),
  updateOrdem:        (id, body)   => API.req('PUT',    `/ordens/${id}`, body),
  deleteOrdem:        (id)         => API.req('DELETE', `/ordens/${id}`),
  addPeca:            (id, body)   => API.req('POST',   `/ordens/${id}/pecas`, body),
  removePeca:         (id, pId)    => API.req('DELETE', `/ordens/${id}/pecas/${pId}`),
  addServico:         (id, body)   => API.req('POST',   `/ordens/${id}/servicos`, body),
  removeServico:      (id, sId)    => API.req('DELETE', `/ordens/${id}/servicos/${sId}`),
  pdfUrl:             (id)         => `/api/pdf/${id}`
};

/* ════════════════════════════════════════════════════
   TOAST
════════════════════════════════════════════════════ */
function toast(msg, type = 'success', duration = 3500) {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), duration);
}

/* ════════════════════════════════════════════════════
   FORMATTERS
════════════════════════════════════════════════════ */
const fmt = {
  money: v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
  date:  d => { if (!d) return ''; const [y, m, day] = d.split('-'); return `${day}/${m}/${y}`; },
  today: ()=> new Date().toISOString().split('T')[0]
};

/* ════════════════════════════════════════════════════
   BADGE STATUS
════════════════════════════════════════════════════ */
const STATUS_CLASS = {
  'Aberta':       'badge-blue',
  'Em andamento': 'badge-orange',
  'Concluída':    'badge-green',
  'Cancelada':    'badge-red'
};
function statusBadge(s) {
  return `<span class="badge ${STATUS_CLASS[s] || 'badge-gray'}">${s}</span>`;
}

/* ════════════════════════════════════════════════════
   NAVEGAÇÃO
════════════════════════════════════════════════════ */
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById(`view-${name}`).classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ════════════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════════════ */
async function loadDashboard() {
  showView('dashboard');
  try {
    state.ordens = await API.getOrdens();
    applyFilters();
    renderStats();
  } catch (e) {
    toast(e.message, 'error');
  }
}

function renderStats() {
  const ordens = state.ordens;
  document.getElementById('stat-total').textContent = ordens.length;
  document.getElementById('stat-abertas').textContent   = ordens.filter(o => o.status === 'Aberta').length;
  document.getElementById('stat-andamento').textContent = ordens.filter(o => o.status === 'Em andamento').length;
  document.getElementById('stat-concluidas').textContent= ordens.filter(o => o.status === 'Concluída').length;
}

function applyFilters() {
  const search = document.getElementById('search-input').value.toLowerCase().trim();
  const status = document.getElementById('filter-status').value;

  state.filteredOrdens = state.ordens.filter(o => {
    const matchSearch = !search ||
      o.cliente_nome.toLowerCase().includes(search) ||
      o.veiculo_placa.toLowerCase().includes(search) ||
      o.numero.toLowerCase().includes(search) ||
      o.veiculo_modelo.toLowerCase().includes(search);
    const matchStatus = !status || o.status === status;
    return matchSearch && matchStatus;
  });

  renderOrdensTable();
}

function renderOrdensTable() {
  const tbody = document.getElementById('ordens-tbody');
  const ordens = state.filteredOrdens;

  if (!ordens.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-row">Nenhuma ordem de serviço encontrada.</td></tr>`;
    return;
  }

  tbody.innerHTML = ordens.map(o => `
    <tr class="clickable-row" data-id="${o.id}">
      <td><strong>${o.numero}</strong></td>
      <td>${escHtml(o.cliente_nome)}</td>
      <td>${escHtml(o.veiculo_modelo)}</td>
      <td><code>${o.veiculo_placa}</code></td>
      <td>${fmt.date(o.data_abertura)}</td>
      <td>${statusBadge(o.status)}</td>
      <td class="text-right"><strong>${fmt.money(o.total_geral)}</strong></td>
      <td class="text-center">
        <div style="display:flex;gap:.4rem;justify-content:center">
          <button class="btn btn-sm btn-outline" onclick="event.stopPropagation();openDetalhes(${o.id})">Ver</button>
          <button class="btn btn-sm btn-danger" onclick="event.stopPropagation();confirmDelete(${o.id},'${escAttr(o.numero)}')">Excluir</button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('tr[data-id]').forEach(tr => {
    tr.addEventListener('click', () => openDetalhes(parseInt(tr.dataset.id)));
  });
}

/* ════════════════════════════════════════════════════
   NOVA OS
════════════════════════════════════════════════════ */
function openNovaOS() {
  showView('nova-os');
  const form = document.getElementById('form-nova-os');
  form.reset();
  document.getElementById('f-data').value = fmt.today();
  clearFieldErrors(['cliente', 'modelo', 'placa', 'data']);
}

async function submitNovaOS(e) {
  e.preventDefault();
  clearFieldErrors(['cliente', 'modelo', 'placa', 'data']);

  const cliente  = document.getElementById('f-cliente').value.trim();
  const modelo   = document.getElementById('f-modelo').value.trim();
  const placa    = document.getElementById('f-placa').value.trim();
  const data     = document.getElementById('f-data').value;
  const descricao= document.getElementById('f-descricao').value.trim();
  const status   = document.getElementById('f-status').value;

  let valid = true;
  if (!cliente)  { setFieldError('cliente', 'Campo obrigatório.'); valid = false; }
  if (!modelo)   { setFieldError('modelo',  'Campo obrigatório.'); valid = false; }
  if (!placa)    { setFieldError('placa',   'Campo obrigatório.'); valid = false; }
  if (!data)     { setFieldError('data',    'Campo obrigatório.'); valid = false; }
  if (!valid) return;

  const btn = document.getElementById('btn-salvar-os');
  setLoading(btn, true);

  try {
    const ordem = await API.createOrdem({ cliente_nome: cliente, veiculo_modelo: modelo, veiculo_placa: placa, data_abertura: data, descricao, status });
    toast(`OS ${ordem.numero} criada com sucesso!`);
    await openDetalhes(ordem.id);
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    setLoading(btn, false, 'Salvar Ordem de Serviço');
  }
}

/* ════════════════════════════════════════════════════
   DETALHES
════════════════════════════════════════════════════ */
async function openDetalhes(id) {
  showView('detalhes');
  try {
    const ordem = await API.getOrdem(id);
    state.ordemAtual = ordem;
    renderDetalhes();
  } catch (e) {
    toast(e.message, 'error');
    showView('dashboard');
  }
}

function renderDetalhes() {
  const o = state.ordemAtual;
  if (!o) return;

  document.getElementById('det-titulo').textContent = `OS ${o.numero}`;
  document.getElementById('btn-pdf').href = API.pdfUrl(o.id);

  // Info cards
  document.getElementById('det-info-grid').innerHTML = `
    <div class="info-card">
      <div class="info-card-title">
        <svg viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
        Dados do Cliente
      </div>
      <div class="info-row"><span class="info-key">Cliente:</span><span class="info-val">${escHtml(o.cliente_nome)}</span></div>
      <div class="info-row"><span class="info-key">Abertura:</span><span class="info-val">${fmt.date(o.data_abertura)}</span></div>
      <div class="info-row"><span class="info-key">Status:</span><span class="info-val">${statusBadge(o.status)}</span></div>
    </div>
    <div class="info-card">
      <div class="info-card-title">
        <svg viewBox="0 0 24 24"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/></svg>
        Dados do Veículo
      </div>
      <div class="info-row"><span class="info-key">Modelo:</span><span class="info-val">${escHtml(o.veiculo_modelo)}</span></div>
      <div class="info-row"><span class="info-key">Placa:</span><span class="info-val"><code style="font-size:1rem;font-weight:700">${o.veiculo_placa}</code></span></div>
    </div>
    ${o.descricao ? `
    <div class="info-card" style="grid-column:1/-1">
      <div class="info-card-title">
        <svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
        Descrição do Serviço
      </div>
      <p style="font-size:.9rem;color:var(--gray-700);line-height:1.6">${escHtml(o.descricao)}</p>
    </div>` : ''}
  `;

  renderPecasTable();
  renderServicosTable();
  renderTotais();
}

/* ── PEÇAS ─────────────────────────────────────── */
function renderPecasTable() {
  const pecas = state.ordemAtual?.pecas || [];
  const tbody = document.getElementById('pecas-tbody');
  const tfoot = document.getElementById('pecas-tfoot');

  if (!pecas.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-row">Nenhuma peça adicionada.</td></tr>`;
    tfoot.innerHTML = '';
    return;
  }

  const total = pecas.reduce((a, p) => a + p.quantidade * p.valor_unitario, 0);

  tbody.innerHTML = pecas.map(p => `
    <tr>
      <td>${escHtml(p.nome)}</td>
      <td class="text-center">${p.quantidade % 1 === 0 ? p.quantidade : p.quantidade.toFixed(2)}</td>
      <td class="text-right">${fmt.money(p.valor_unitario)}</td>
      <td class="text-right"><strong>${fmt.money(p.quantidade * p.valor_unitario)}</strong></td>
      <td class="text-center">
        <button class="btn btn-sm btn-danger" onclick="deletePeca(${p.id})">Remover</button>
      </td>
    </tr>
  `).join('');

  tfoot.innerHTML = `
    <tr>
      <td colspan="3" class="text-right">Total Peças:</td>
      <td class="text-right">${fmt.money(total)}</td>
      <td></td>
    </tr>
  `;
}

async function deletePeca(pecaId) {
  const o = state.ordemAtual;
  try {
    await API.removePeca(o.id, pecaId);
    o.pecas = o.pecas.filter(p => p.id !== pecaId);
    renderPecasTable();
    renderTotais();
    toast('Peça removida.');
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ── SERVIÇOS ──────────────────────────────────── */
function renderServicosTable() {
  const servicos = state.ordemAtual?.servicos || [];
  const tbody = document.getElementById('servicos-tbody');
  const tfoot = document.getElementById('servicos-tfoot');

  if (!servicos.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="empty-row">Nenhum serviço adicionado.</td></tr>`;
    tfoot.innerHTML = '';
    return;
  }

  const total = servicos.reduce((a, s) => a + s.valor, 0);

  tbody.innerHTML = servicos.map(s => `
    <tr>
      <td>${escHtml(s.descricao)}</td>
      <td class="text-right"><strong>${fmt.money(s.valor)}</strong></td>
      <td class="text-center">
        <button class="btn btn-sm btn-danger" onclick="deleteServico(${s.id})">Remover</button>
      </td>
    </tr>
  `).join('');

  tfoot.innerHTML = `
    <tr>
      <td class="text-right">Total Mão de Obra:</td>
      <td class="text-right">${fmt.money(total)}</td>
      <td></td>
    </tr>
  `;
}

async function deleteServico(servicoId) {
  const o = state.ordemAtual;
  try {
    await API.removeServico(o.id, servicoId);
    o.servicos = o.servicos.filter(s => s.id !== servicoId);
    renderServicosTable();
    renderTotais();
    toast('Serviço removido.');
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ── TOTAIS ────────────────────────────────────── */
function renderTotais() {
  const o = state.ordemAtual;
  const tp = o.pecas.reduce((a, p) => a + p.quantidade * p.valor_unitario, 0);
  const ts = o.servicos.reduce((a, s) => a + s.valor, 0);
  document.getElementById('tot-pecas').textContent    = fmt.money(tp);
  document.getElementById('tot-servicos').textContent = fmt.money(ts);
  document.getElementById('tot-geral').textContent    = fmt.money(tp + ts);
}

/* ════════════════════════════════════════════════════
   MODAL: ADICIONAR PEÇA
════════════════════════════════════════════════════ */
function openModalPeca() {
  document.getElementById('form-peca').reset();
  document.getElementById('peca-subtotal-preview').textContent = '';
  clearFieldErrors(['peca-nome', 'peca-qtd', 'peca-unit']);
  document.getElementById('modal-peca-overlay').classList.remove('hidden');
  document.getElementById('peca-nome').focus();
}
function closeModalPeca() {
  document.getElementById('modal-peca-overlay').classList.add('hidden');
}

function updateSubtotalPreview() {
  const qtd  = parseFloat(document.getElementById('peca-qtd').value) || 0;
  const unit = parseFloat(document.getElementById('peca-unit').value) || 0;
  const el = document.getElementById('peca-subtotal-preview');
  if (qtd > 0 && unit > 0) {
    el.textContent = `Subtotal: ${fmt.money(qtd * unit)}`;
  } else {
    el.textContent = '';
  }
}

async function submitPeca(e) {
  e.preventDefault();
  clearFieldErrors(['peca-nome', 'peca-qtd', 'peca-unit']);

  const nome  = document.getElementById('peca-nome').value.trim();
  const qtd   = parseFloat(document.getElementById('peca-qtd').value);
  const unit  = parseFloat(document.getElementById('peca-unit').value);

  let valid = true;
  if (!nome)      { setFieldError('peca-nome', 'Campo obrigatório.'); valid = false; }
  if (!qtd || qtd <= 0) { setFieldError('peca-qtd', 'Deve ser maior que zero.'); valid = false; }
  if (!unit || unit <= 0){ setFieldError('peca-unit','Deve ser maior que zero.'); valid = false; }
  if (!valid) return;

  try {
    const peca = await API.addPeca(state.ordemAtual.id, { nome, quantidade: qtd, valor_unitario: unit });
    state.ordemAtual.pecas.push(peca);
    renderPecasTable();
    renderTotais();
    closeModalPeca();
    toast('Peça adicionada com sucesso!');
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ════════════════════════════════════════════════════
   MODAL: ADICIONAR SERVIÇO
════════════════════════════════════════════════════ */
function openModalServico() {
  document.getElementById('form-servico').reset();
  clearFieldErrors(['srv-desc', 'srv-valor']);
  document.getElementById('modal-servico-overlay').classList.remove('hidden');
  document.getElementById('srv-descricao').focus();
}
function closeModalServico() {
  document.getElementById('modal-servico-overlay').classList.add('hidden');
}

async function submitServico(e) {
  e.preventDefault();
  clearFieldErrors(['srv-desc', 'srv-valor']);

  const descricao = document.getElementById('srv-descricao').value.trim();
  const valor     = parseFloat(document.getElementById('srv-valor').value);

  let valid = true;
  if (!descricao)          { setFieldError('srv-desc',  'Campo obrigatório.'); valid = false; }
  if (!valor || valor <= 0){ setFieldError('srv-valor', 'Deve ser maior que zero.'); valid = false; }
  if (!valid) return;

  try {
    const srv = await API.addServico(state.ordemAtual.id, { descricao, valor });
    state.ordemAtual.servicos.push(srv);
    renderServicosTable();
    renderTotais();
    closeModalServico();
    toast('Serviço adicionado com sucesso!');
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ════════════════════════════════════════════════════
   MODAL: EDITAR OS
════════════════════════════════════════════════════ */
function openModalEditar() {
  const o = state.ordemAtual;
  document.getElementById('edit-cliente').value  = o.cliente_nome;
  document.getElementById('edit-modelo').value   = o.veiculo_modelo;
  document.getElementById('edit-placa').value    = o.veiculo_placa;
  document.getElementById('edit-data').value     = o.data_abertura;
  document.getElementById('edit-descricao').value= o.descricao || '';
  document.getElementById('edit-status').value   = o.status;
  document.getElementById('modal-editar-overlay').classList.remove('hidden');
}
function closeModalEditar() {
  document.getElementById('modal-editar-overlay').classList.add('hidden');
}

async function submitEditar(e) {
  e.preventDefault();

  const body = {
    cliente_nome:   document.getElementById('edit-cliente').value.trim(),
    veiculo_modelo: document.getElementById('edit-modelo').value.trim(),
    veiculo_placa:  document.getElementById('edit-placa').value.trim(),
    data_abertura:  document.getElementById('edit-data').value,
    descricao:      document.getElementById('edit-descricao').value.trim(),
    status:         document.getElementById('edit-status').value
  };

  try {
    const updated = await API.updateOrdem(state.ordemAtual.id, body);
    state.ordemAtual = { ...updated, pecas: state.ordemAtual.pecas, servicos: state.ordemAtual.servicos };
    renderDetalhes();
    closeModalEditar();
    toast('Ordem atualizada com sucesso!');
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ════════════════════════════════════════════════════
   MODAL: CONFIRMAR EXCLUSÃO
════════════════════════════════════════════════════ */
let pendingDeleteId = null;

function confirmDelete(id, numero) {
  pendingDeleteId = id;
  document.getElementById('modal-confirm-msg').textContent =
    `Tem certeza que deseja excluir a OS ${numero}? Todas as peças e serviços serão removidos. Esta ação não pode ser desfeita.`;
  document.getElementById('modal-confirm-overlay').classList.remove('hidden');
}

function closeModalConfirm() {
  document.getElementById('modal-confirm-overlay').classList.add('hidden');
  pendingDeleteId = null;
}

async function executeDelete() {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  closeModalConfirm();
  try {
    await API.deleteOrdem(id);
    toast('Ordem excluída com sucesso.');
    if (state.ordemAtual?.id === id) {
      state.ordemAtual = null;
    }
    await loadDashboard();
  } catch (e) {
    toast(e.message, 'error');
  }
}

/* ════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════ */
function setFieldError(field, msg) {
  const el = document.getElementById(`err-${field}`);
  if (el) el.textContent = msg;
  const input = document.getElementById(`f-${field}`) ||
                document.getElementById(`peca-${field}`) ||
                document.getElementById(`srv-${field}`);
  if (input) input.classList.add('input-error');
}

function clearFieldErrors(fields) {
  fields.forEach(f => {
    const el = document.getElementById(`err-${f}`);
    if (el) el.textContent = '';
    ['f-', 'peca-', 'srv-'].forEach(prefix => {
      const input = document.getElementById(`${prefix}${f}`);
      if (input) input.classList.remove('input-error');
    });
  });
}

function setLoading(btn, loading, originalText) {
  if (loading) {
    btn.disabled = true;
    btn.dataset.original = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span> Salvando...`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original || originalText || 'Salvar';
  }
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escAttr(str) {
  return String(str || '').replace(/'/g, "\\'");
}

/* ════════════════════════════════════════════════════
   EVENT LISTENERS
════════════════════════════════════════════════════ */
function bindEvents() {
  // Header nav
  document.getElementById('btn-home').addEventListener('click', loadDashboard);
  document.getElementById('nav-dashboard').addEventListener('click', loadDashboard);
  document.getElementById('nav-nova-os').addEventListener('click', openNovaOS);

  // Dashboard
  document.getElementById('dash-nova-os').addEventListener('click', openNovaOS);
  document.getElementById('search-input').addEventListener('input', applyFilters);
  document.getElementById('filter-status').addEventListener('change', applyFilters);

  // Nova OS
  document.getElementById('nova-os-back').addEventListener('click', loadDashboard);
  document.getElementById('nova-os-cancel').addEventListener('click', loadDashboard);
  document.getElementById('form-nova-os').addEventListener('submit', submitNovaOS);

  // Detalhes — ações
  document.getElementById('det-back').addEventListener('click', loadDashboard);
  document.getElementById('btn-editar-os').addEventListener('click', openModalEditar);
  document.getElementById('btn-add-peca').addEventListener('click', openModalPeca);
  document.getElementById('btn-add-servico').addEventListener('click', openModalServico);
  document.getElementById('btn-deletar-os').addEventListener('click', () => {
    const o = state.ordemAtual;
    if (o) confirmDelete(o.id, o.numero);
  });

  // Modal peça
  document.getElementById('modal-peca-close').addEventListener('click', closeModalPeca);
  document.getElementById('modal-peca-cancel').addEventListener('click', closeModalPeca);
  document.getElementById('form-peca').addEventListener('submit', submitPeca);
  document.getElementById('peca-qtd').addEventListener('input', updateSubtotalPreview);
  document.getElementById('peca-unit').addEventListener('input', updateSubtotalPreview);

  // Modal serviço
  document.getElementById('modal-servico-close').addEventListener('click', closeModalServico);
  document.getElementById('modal-servico-cancel').addEventListener('click', closeModalServico);
  document.getElementById('form-servico').addEventListener('submit', submitServico);

  // Modal editar
  document.getElementById('modal-editar-close').addEventListener('click', closeModalEditar);
  document.getElementById('modal-editar-cancel').addEventListener('click', closeModalEditar);
  document.getElementById('form-editar-os').addEventListener('submit', submitEditar);

  // Modal confirmar
  document.getElementById('modal-confirm-close').addEventListener('click', closeModalConfirm);
  document.getElementById('modal-confirm-cancel').addEventListener('click', closeModalConfirm);
  document.getElementById('modal-confirm-ok').addEventListener('click', executeDelete);

  // Fechar modais clicando fora
  ['modal-peca-overlay', 'modal-servico-overlay', 'modal-editar-overlay', 'modal-confirm-overlay'].forEach(id => {
    document.getElementById(id).addEventListener('click', e => {
      if (e.target === e.currentTarget) e.target.classList.add('hidden');
    });
  });

  // Placa em maiúsculo ao digitar
  ['f-placa', 'edit-placa'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { el.value = el.value.toUpperCase(); });
  });
}

/* ════════════════════════════════════════════════════
   INIT
════════════════════════════════════════════════════ */
async function init() {
  bindEvents();
  document.getElementById('f-data').value = fmt.today();
  await loadDashboard();
}

document.addEventListener('DOMContentLoaded', init);
