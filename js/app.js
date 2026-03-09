/**
 * Smart Budget Online – app.js
 * Manages transactions, categories and UI interactions.
 * All data is persisted in localStorage.
 */

// ── Constants ─────────────────────────────────────────────────────────────────

const STORAGE_KEY_TRANSACTIONS = 'sbo_transactions';
const STORAGE_KEY_CATEGORIES   = 'sbo_categories';

const DEFAULT_CATEGORIES = [
  { id: 'cat-1', name: 'Salario',         type: 'income',  icon: '💼' },
  { id: 'cat-2', name: 'Inversión',       type: 'income',  icon: '💰' },
  { id: 'cat-3', name: 'Alimentación',    type: 'expense', icon: '🍔' },
  { id: 'cat-4', name: 'Transporte',      type: 'expense', icon: '🚗' },
  { id: 'cat-5', name: 'Vivienda',        type: 'expense', icon: '🏠' },
  { id: 'cat-6', name: 'Salud',           type: 'expense', icon: '💊' },
  { id: 'cat-7', name: 'Educación',       type: 'expense', icon: '🎓' },
  { id: 'cat-8', name: 'Entretenimiento', type: 'expense', icon: '🎮' },
];

// ── State ─────────────────────────────────────────────────────────────────────

let transactions = [];
let categories   = [];

// ── Storage helpers ───────────────────────────────────────────────────────────

function loadData() {
  try {
    const txRaw  = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
    const catRaw = localStorage.getItem(STORAGE_KEY_CATEGORIES);
    transactions = txRaw  ? JSON.parse(txRaw)  : [];
    categories   = catRaw ? JSON.parse(catRaw) : [...DEFAULT_CATEGORIES];
  } catch (e) {
    console.warn('Smart Budget Online: error al leer datos guardados, se usarán valores por defecto.', e);
    transactions = [];
    categories   = [...DEFAULT_CATEGORIES];
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
  localStorage.setItem(STORAGE_KEY_CATEGORIES,   JSON.stringify(categories));
}

// ── ID generation ─────────────────────────────────────────────────────────────

function generateId() {
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

// ── Formatting helpers ────────────────────────────────────────────────────────

function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Toast notification ────────────────────────────────────────────────────────

let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ── Summary calculations ──────────────────────────────────────────────────────

function calcSummary() {
  const income   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  return { income, expenses, balance: income - expenses };
}

// ── Render helpers ────────────────────────────────────────────────────────────

function getCategoryById(id) {
  return categories.find(c => c.id === id) || { name: 'Sin categoría', icon: '📦' };
}

function buildTransactionItem(tx) {
  const cat = getCategoryById(tx.categoryId);
  const li  = document.createElement('li');
  li.className = `tx-item tx-item--${tx.type}`;
  li.dataset.id = tx.id;
  li.innerHTML = `
    <span class="tx-icon">${cat.icon}</span>
    <div class="tx-info">
      <div class="tx-desc">${escapeHtml(tx.description)}</div>
      <div class="tx-meta">${escapeHtml(cat.name)} · ${formatDate(tx.date)}</div>
    </div>
    <span class="tx-amount tx-amount--${tx.type}">
      ${tx.type === 'income' ? '+' : '-'}${formatCurrency(tx.amount)}
    </span>
    <div class="tx-actions">
      <button class="btn btn--danger btn--sm" data-action="delete-tx" data-id="${tx.id}" title="Eliminar">✕</button>
    </div>`;
  return li;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Render: Dashboard ─────────────────────────────────────────────────────────

function renderDashboard() {
  const { income, expenses, balance } = calcSummary();

  document.getElementById('total-balance').textContent  = formatCurrency(balance);
  document.getElementById('total-income').textContent   = formatCurrency(income);
  document.getElementById('total-expenses').textContent = formatCurrency(expenses);

  // Recent 5 transactions
  const list   = document.getElementById('recent-list');
  const recent = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

  list.innerHTML = '';
  if (recent.length === 0) {
    list.innerHTML = '<li class="tx-empty">Sin transacciones aún. ¡Agrega tu primera!</li>';
    return;
  }
  recent.forEach(tx => list.appendChild(buildTransactionItem(tx)));
}

// ── Render: Transactions list ─────────────────────────────────────────────────

function renderTransactionsList() {
  const search    = document.getElementById('filter-search').value.trim().toLowerCase();
  const typeFilter = document.getElementById('filter-type').value;
  const catFilter  = document.getElementById('filter-category').value;

  let filtered = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

  if (search)     filtered = filtered.filter(t => t.description.toLowerCase().includes(search));
  if (typeFilter) filtered = filtered.filter(t => t.type === typeFilter);
  if (catFilter)  filtered = filtered.filter(t => t.categoryId === catFilter);

  const list = document.getElementById('all-transactions-list');
  list.innerHTML = '';

  if (filtered.length === 0) {
    list.innerHTML = '<li class="tx-empty">No se encontraron transacciones.</li>';
    return;
  }
  filtered.forEach(tx => list.appendChild(buildTransactionItem(tx)));
}

// ── Render: Categories ────────────────────────────────────────────────────────

function renderCategories() {
  const list = document.getElementById('categories-list');
  list.innerHTML = '';

  if (categories.length === 0) {
    list.innerHTML = '<li class="tx-empty">No hay categorías.</li>';
    return;
  }

  categories.forEach(cat => {
    const li = document.createElement('li');
    li.className = 'cat-item';
    li.innerHTML = `
      <span class="cat-icon">${cat.icon}</span>
      <span class="cat-name">${escapeHtml(cat.name)}</span>
      <span class="cat-type-badge cat-type-badge--${cat.type}">${cat.type === 'income' ? 'Ingreso' : 'Gasto'}</span>
      <button class="btn btn--danger btn--sm" data-action="delete-cat" data-id="${cat.id}" title="Eliminar">✕</button>`;
    list.appendChild(li);
  });
}

// ── Render: category dropdowns ────────────────────────────────────────────────

function populateCategoryDropdowns() {
  const txCatSelect     = document.getElementById('tx-category');
  const filterCatSelect = document.getElementById('filter-category');
  const currentTxVal    = txCatSelect.value;
  const currentFiltVal  = filterCatSelect.value;

  // Rebuild tx-category (filtered by selected type)
  const selectedType = document.getElementById('tx-type').value;
  const relevantCats = categories.filter(c => c.type === selectedType);

  txCatSelect.innerHTML = '';
  relevantCats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.icon} ${c.name}`;
    txCatSelect.appendChild(opt);
  });
  if (relevantCats.some(c => c.id === currentTxVal)) txCatSelect.value = currentTxVal;

  // Rebuild filter-category
  filterCatSelect.innerHTML = '<option value="">Todas las categorías</option>';
  categories.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.icon} ${c.name}`;
    filterCatSelect.appendChild(opt);
  });
  if (categories.some(c => c.id === currentFiltVal)) filterCatSelect.value = currentFiltVal;
}

// ── Full render ───────────────────────────────────────────────────────────────

function renderAll() {
  populateCategoryDropdowns();
  renderDashboard();
  renderTransactionsList();
  renderCategories();
}

// ── Transaction actions ───────────────────────────────────────────────────────

function addTransaction(description, amount, type, categoryId, date) {
  const tx = { id: generateId(), description, amount, type, categoryId, date };
  transactions.push(tx);
  saveData();
  renderAll();
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveData();
  renderAll();
}

// ── Category actions ──────────────────────────────────────────────────────────

function addCategory(name, type, icon) {
  const cat = { id: generateId(), name, type, icon };
  categories.push(cat);
  saveData();
  renderAll();
}

function deleteCategory(id) {
  // Prevent deleting category used by existing transactions
  const inUse = transactions.some(t => t.categoryId === id);
  if (inUse) {
    showToast('⚠️ No puedes eliminar una categoría con transacciones asociadas.');
    return;
  }
  categories = categories.filter(c => c.id !== id);
  saveData();
  renderAll();
  showToast('Categoría eliminada.');
}

// ── View navigation ───────────────────────────────────────────────────────────

function activateView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  const view = document.getElementById(`view-${viewName}`);
  const btn  = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
  if (view) view.classList.add('active');
  if (btn)  btn.classList.add('active');
}

// ── Event listeners ───────────────────────────────────────────────────────────

function initEventListeners() {
  // Navigation
  document.querySelector('.header__nav').addEventListener('click', e => {
    const btn = e.target.closest('.nav-btn');
    if (!btn) return;
    activateView(btn.dataset.view);
  });

  // Transaction type change → refresh category dropdown
  document.getElementById('tx-type').addEventListener('change', populateCategoryDropdowns);

  // Add transaction form
  document.getElementById('transaction-form').addEventListener('submit', e => {
    e.preventDefault();
    const desc   = document.getElementById('tx-description').value.trim();
    const amount = parseFloat(document.getElementById('tx-amount').value);
    const type   = document.getElementById('tx-type').value;
    const catId  = document.getElementById('tx-category').value;
    const date   = document.getElementById('tx-date').value;

    if (!desc || isNaN(amount) || amount <= 0 || !date) {
      showToast('⚠️ Por favor completa todos los campos correctamente.');
      return;
    }

    addTransaction(desc, amount, type, catId, date);
    e.target.reset();
    // Restore today's date after reset
    document.getElementById('tx-date').value = todayISO();
    showToast(`✅ Transacción "${desc}" agregada.`);
  });

  // Delete transaction / category (event delegation on main)
  document.querySelector('.main').addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;

    if (action === 'delete-tx') {
      deleteTransaction(id);
      showToast('Transacción eliminada.');
    } else if (action === 'delete-cat') {
      deleteCategory(id);
    }
  });

  // Add category form
  document.getElementById('category-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('cat-name').value.trim();
    const type = document.getElementById('cat-type').value;
    const icon = document.getElementById('cat-icon').value;

    if (!name) {
      showToast('⚠️ Ingresa un nombre para la categoría.');
      return;
    }

    if (categories.some(c => c.name.toLowerCase() === name.toLowerCase() && c.type === type)) {
      showToast('⚠️ Ya existe una categoría con ese nombre y tipo.');
      return;
    }

    addCategory(name, type, icon);
    e.target.reset();
    showToast(`✅ Categoría "${name}" agregada.`);
  });

  // Filters
  ['filter-search', 'filter-type', 'filter-category'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderTransactionsList);
  });

  document.getElementById('filter-clear').addEventListener('click', () => {
    document.getElementById('filter-search').value    = '';
    document.getElementById('filter-type').value     = '';
    document.getElementById('filter-category').value = '';
    renderTransactionsList();
  });
}

// ── Utility: today's date in YYYY-MM-DD ──────────────────────────────────────

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────

function init() {
  loadData();
  // Default date to today
  document.getElementById('tx-date').value = todayISO();
  initEventListeners();
  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
