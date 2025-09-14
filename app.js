/* Gotham Goals — focused capital bucket tracker
  Current storage key: 'gotham.goals.v1'. Automatically migrates legacy 'piggy.pockets.v1'. */

const LEGACY_KEY = 'piggy.pockets.v1';
const STORAGE_KEY = 'gotham.goals.v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// State
let state = {
  goals: [], // { id, name, target, createdAt, investments: [{id, amount, note, at}] }
};

// Utils
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const fmtMoney = (n) => new Intl.NumberFormat(undefined, { style: 'currency', currency: guessCurrency() }).format(n ?? 0);
const guessCurrency = () => {
  try {
    const locale = navigator.language || 'en-US';
    // Heuristic: INR for India, else USD as common default.
    if (locale.startsWith('hi') || locale.endsWith('IN')) return 'INR';
    return 'USD';
  } catch { return 'USD'; }
};
const fmtDateTime = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// Persistence
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { state = JSON.parse(raw); }
    catch { /* ignore corrupt */ }
  }
  // migrate legacy
  if (!raw) {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      try { state = JSON.parse(legacy); save(); } catch { /* ignore */ }
    }
  }
}

// Elements
const goalForm = $('#goalForm');
const goalsGrid = $('#goalsGrid');
const totalInvestedEl = $('#totalInvested');
const goalCountEl = $('#goalCount');
const sortSelect = $('#sortSelect');

// Modal elements
const goalModal = $('#goalModal');
const modalGoalName = $('#modalGoalName');
const modalMeta = $('#modalMeta');
const modalInvested = $('#modalInvested');
const modalTarget = $('#modalTarget');
const modalProgressBar = $('#modalProgressBar');
const investmentForm = $('#investmentForm');
const amountInput = $('#amount');
const noteInput = $('#note');
const deleteGoalBtn = $('#deleteGoalBtn');
const editGoalBtn = $('#editGoalBtn');
const clearHistoryBtn = $('#clearHistoryBtn');
const historyList = $('#historyList');

// Import/Export
const exportBtn = $('#exportBtn');
const importBtn = $('#importBtn');
const importFile = $('#importFile');

let currentGoalId = null;

function computeTotals(goal) {
  const total = (goal.investments || []).reduce((s, it) => s + Number(it.amount || 0), 0);
  const target = Number(goal.target || 0) || null;
  const percent = target ? Math.min(100, Math.round((total / target) * 100)) : null;
  return { total, target, percent };
}

function recalcOverview() {
  const totals = state.goals.map(g => computeTotals(g).total);
  const sum = totals.reduce((a, b) => a + b, 0);
  totalInvestedEl.textContent = fmtMoney(sum);
  goalCountEl.textContent = state.goals.length.toString();
}

function renderGoals() {
  // Sort
  const sort = sortSelect.value;
  const goals = [...state.goals];
  goals.sort((a, b) => {
    if (sort === 'created-desc') return b.createdAt.localeCompare(a.createdAt);
    if (sort === 'created-asc') return a.createdAt.localeCompare(b.createdAt);
    if (sort === 'name-asc') return a.name.localeCompare(b.name);
    if (sort === 'name-desc') return b.name.localeCompare(a.name);
    if (sort === 'percent-desc' || sort === 'percent-asc') {
      const pa = computeTotals(a).percent ?? -1;
      const pb = computeTotals(b).percent ?? -1;
      return sort === 'percent-desc' ? pb - pa : pa - pb;
    }
    return 0;
  });

  // Render
  goalsGrid.innerHTML = '';
  for (const g of goals) {
    const { total, target, percent } = computeTotals(g);
    const card = document.createElement('article');
    card.className = 'goal-card';
    card.role = 'listitem';
    card.tabIndex = 0;
    card.innerHTML = `
      <header>
        <div>
          <div class="title">${escapeHtml(g.name)}</div>
          <div class="meta">Created ${new Date(g.createdAt).toLocaleDateString()}</div>
        </div>
        <button class="btn tertiary" data-action="open" data-id="${g.id}">Open</button>
      </header>
      <div class="amounts">
        <div>${fmtMoney(total)} invested</div>
        <div>${target ? fmtMoney(target) : 'No target'}</div>
      </div>
      <div class="progress">
        <div class="bar"><div class="bar-fill" style="width:${percent ?? 0}%"></div></div>
      </div>`;

    card.addEventListener('click', (e) => {
      // Avoid double open when clicking button
      if (e.target.closest('button')) return;
      openGoal(g.id);
    });
    card.querySelector('[data-action="open"]').addEventListener('click', () => openGoal(g.id));
    goalsGrid.appendChild(card);
  }

  recalcOverview();
}

function openGoal(id) {
  const goal = state.goals.find(g => g.id === id);
  if (!goal) return;
  currentGoalId = id;
  modalGoalName.textContent = goal.name;
  const { total, target, percent } = computeTotals(goal);
  modalInvested.textContent = fmtMoney(total);
  modalTarget.textContent = target ? fmtMoney(target) : '—';
  modalProgressBar.style.width = `${percent ?? 0}%`;
  modalMeta.textContent = `Created ${fmtDateTime(goal.createdAt)} • ${goal.investments.length} entr${goal.investments.length === 1 ? 'y' : 'ies'}`;
  renderHistory(goal);
  if (!goalModal.open) goalModal.showModal();
  amountInput.focus();
}

function renderHistory(goal) {
  historyList.innerHTML = '';
  // recent first
  const items = [...goal.investments].sort((a, b) => b.at.localeCompare(a.at));
  for (const it of items) {
    const li = document.createElement('li');
    li.innerHTML = `
      <div>
        <div class="note">${escapeHtml(it.note || '')}</div>
        <div class="when">${fmtDateTime(it.at)}</div>
      </div>
      <div class="amt">${fmtMoney(it.amount)}</div>
      <div class="row-actions">
        <button class="icon-btn" data-action="edit" title="Edit entry">✎</button>
        <button class="icon-btn" data-action="delete" title="Delete entry">🗑</button>
      </div>`;
    li.querySelector('[data-action="delete"]').addEventListener('click', () => deleteInvestment(goal.id, it.id));
    li.querySelector('[data-action="edit"]').addEventListener('click', () => editInvestment(goal.id, it.id));
    historyList.appendChild(li);
  }
}

function addGoal(name, target) {
  const goal = {
    id: uid(),
    name: name.trim(),
    target: target ? Number(target) : null,
    createdAt: new Date().toISOString(),
    investments: [],
  };
  state.goals.push(goal);
  save();
  renderGoals();
}

function renameGoal(id, newName) {
  const g = state.goals.find(x => x.id === id);
  if (!g) return;
  g.name = newName.trim();
  save();
  renderGoals();
  if (currentGoalId === id) openGoal(id);
}

function deleteGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id);
  save();
  renderGoals();
  if (goalModal.open) goalModal.close();
}

function addInvestment(goalId, amount, note) {
  const g = state.goals.find(x => x.id === goalId);
  if (!g) return;
  g.investments.push({ id: uid(), amount: Number(amount), note: note?.trim() || '', at: new Date().toISOString() });
  save();
  renderGoals();
  if (currentGoalId === goalId) openGoal(goalId);
}

function deleteInvestment(goalId, invId) {
  const g = state.goals.find(x => x.id === goalId);
  if (!g) return;
  g.investments = g.investments.filter(it => it.id !== invId);
  save();
  if (currentGoalId === goalId) openGoal(goalId);
}

function editInvestment(goalId, invId) {
  const g = state.goals.find(x => x.id === goalId);
  if (!g) return;
  const it = g.investments.find(i => i.id === invId);
  if (!it) return;
  const amount = prompt('Edit amount', String(it.amount));
  if (amount === null) return;
  const n = Number(amount);
  if (!isFinite(n) || n <= 0) return alert('Enter a positive number');
  const note = prompt('Edit note (optional)', it.note || '') ?? it.note;
  it.amount = n;
  it.note = note.trim();
  save();
  if (currentGoalId === goalId) openGoal(goalId);
}

// Event wiring
goalForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#goalName').value;
  const target = $('#goalTarget').value;
  if (!name.trim()) return;
  addGoal(name, target);
  goalForm.reset();
});

sortSelect.addEventListener('change', renderGoals);

investmentForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const amt = amountInput.value;
  const note = noteInput.value;
  const n = Number(amt);
  if (!isFinite(n) || n <= 0) return alert('Enter a positive amount');
  if (!currentGoalId) return;
  addInvestment(currentGoalId, n, note);
  investmentForm.reset();
  amountInput.focus();
});

deleteGoalBtn.addEventListener('click', () => {
  if (!currentGoalId) return;
  if (confirm('Delete this goal and its history?')) deleteGoal(currentGoalId);
});

editGoalBtn.addEventListener('click', () => {
  if (!currentGoalId) return;
  const g = state.goals.find(x => x.id === currentGoalId);
  const name = prompt('Rename goal', g?.name || '');
  if (name && name.trim()) renameGoal(currentGoalId, name);
});

clearHistoryBtn.addEventListener('click', () => {
  if (!currentGoalId) return;
  const g = state.goals.find(x => x.id === currentGoalId);
  if (!g) return;
  if (g.investments.length === 0) return;
  if (confirm('Clear all investment entries for this goal?')) {
    g.investments = [];
    save();
    openGoal(currentGoalId);
  }
});

$('#closeModalBtn').addEventListener('click', () => goalModal.close());

// Export/Import
exportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const date = new Date().toISOString().split('T')[0];
  a.download = `gotham-goals-${date}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

importBtn.addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  try {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.goals)) throw new Error('Invalid data');
    state = data;
    save();
    renderGoals();
    if (goalModal.open) goalModal.close();
  } catch (err) {
    alert('Import failed. Provide a valid Gotham Goals JSON export.');
  } finally {
    importFile.value = '';
  }
});

// Helpers
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Init
load();
renderGoals();
