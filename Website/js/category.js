/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 11 de abril de 2026
Fecha de última edición: 10 de mayo de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;
const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

const config = {
  table: 'deudas',
  otherTable: 'otras_deudas',
  fields: ['Prestamos', 'matricula_prestamo', 'Vivienda_principal', 'Tarjeta_credito', 'Otra'],
  totalField: 'Total_deudas',
  otherContainerId: 'otras-deudas-container',
  otherDefaultName: 'Otra deuda',
  addFnName: 'addOtraDeuda',
  removeFnName: 'removeOtraDeuda',
  ...(window.CATEGORY_CONFIG || {})
};

let otherCount = 0;

function getMesAnio() {
  return {
    mes: parseInt(document.getElementById('month-select').value, 10) + 1,
    anio: parseInt(document.getElementById('year-select').value, 10)
  };
}

function getOtherContainer() {
  return document.getElementById(config.otherContainerId);
}

function createExtraField(id, nombre = '', monto = '') {
  const div = document.createElement('div');
  div.classList.add('extra-field');
  div.id = 'extra-' + id;
  div.innerHTML = `
    <input type="text" placeholder="Descripción" id="extra-label-${id}" value="${nombre}">
    <div class="field-input-wrap">
      <span class="field-symbol">$</span>
      <input type="number" class="field-input" id="extra-val-${id}" placeholder="0.00" min="0" step="0.01" value="${monto}">
    </div>
    <button class="recur-btn recur-btn-extra" title="Configurar como recurrente" aria-label="Marcar como recurrente" data-extra-id="${id}">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
    </button>
    <button class="remove-btn" onclick="${config.removeFnName}(${id})">✕</button>
  `;

  // Check if this nombre already has an active recurring setting
  const recurBtn = div.querySelector('.recur-btn-extra');
  if (recurBtn) {
    if (currentUserEmail && nombre) {
      const key = config.otherTable + ':_otro_:' + nombre;
      const recur = recurCache[key];
      const { mes, anio } = getMesAnio();
      if (isRecurActiveForMonth(recur, mes, anio)) recurBtn.classList.add('active');
    }
    recurBtn.addEventListener('click', (e) => { e.preventDefault(); openRecurModal(null, id); });
  }

  return div;
}

// ---- CARGAR DATOS AL ABRIR LA PÁGINA ----
async function cargarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  currentUserEmail = user.email;

  // Load recurring settings from Supabase into memory cache
  await loadRecurCache(user.email);

  const { mes, anio } = getMesAnio();

  const { data, error } = await db
    .from(config.table)
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio)
    .single();

  let hasExistingData = false;

  if (!error && data) {
    hasExistingData = true;
    config.fields.forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.value = data[id] ?? 0;
    });
  } else {
    config.fields.forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.value = 0;
    });
  }

  const container = getOtherContainer();
  if (container) container.innerHTML = '';
  otherCount = 0;

  const { data: otros } = await db
    .from(config.otherTable)
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio);

  if (container && otros && otros.length > 0) {
    hasExistingData = true; // items exist — don't double-apply recurrentes
    otros.forEach((otro) => {
      otherCount += 1;
      container.appendChild(createExtraField(otherCount, otro.nombre || '', otro.monto ?? ''));
    });
  }

  // Auto-fill recurring fields only when the month has no saved data yet
  if (!hasExistingData) {
    applyRecurrentes(user.email, mes, anio);
  }

  updateCardVisuals();
  calcularTotal();
}

// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('month-select').value = now.getMonth();
  document.getElementById('year-select').value = now.getFullYear();
  injectRecurringButtons();
  cargarDatos();
});

function changeMonth(direction) {
  const monthSelect = document.getElementById('month-select');
  const yearSelect = document.getElementById('year-select');

  let month = parseInt(monthSelect.value, 10);
  let year = parseInt(yearSelect.value, 10);

  month += direction;
  if (month < 0) { month = 11; year -= 1; }
  else if (month > 11) { month = 0; year += 1; }

  monthSelect.value = month;
  yearSelect.value = year;
  cargarDatos();
}

function onDateChange() {
  cargarDatos();
}

// ---- TOTAL CALCULATOR ----
function calcularTotal() {
  const inputs = document.querySelectorAll('.field-input');
  let total = 0;
  inputs.forEach((input) => {
    const val = parseFloat(input.value);
    if (!isNaN(val)) total += val;
  });
  const display = document.getElementById('total-display');
  if (display) display.textContent = '$' + total.toFixed(2);
}

document.addEventListener('input', (e) => {
  if (e.target.classList.contains('field-input')) calcularTotal();
});

// ---- OTROS (extra fields) ----
function addOtro() {
  const container = getOtherContainer();
  if (!container) return;
  otherCount += 1;
  container.appendChild(createExtraField(otherCount));
}

function removeOtro(id) {
  const el = document.getElementById('extra-' + id);
  if (el) { el.remove(); calcularTotal(); }
}

window.addOtro = addOtro;
window.removeOtro = removeOtro;
window[config.addFnName] = addOtro;
window[config.removeFnName] = removeOtro;

// ---- GUARDAR EN SUPABASE ----
async function guardarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    alert('No hay sesión activa. Por favor inicia sesión.');
    window.location.href = 'login.html';
    return;
  }

  const email = user.email;
  const { mes, anio } = getMesAnio();
  const total = parseFloat((document.getElementById('total-display')?.textContent || '$0').replace('$', '')) || 0;

  const datos = { email, mes, anio, [config.totalField]: total };
  config.fields.forEach((id) => {
    datos[id] = parseFloat(document.getElementById(id)?.value) || 0;
  });

  const { error } = await db
    .from(config.table)
    .upsert(datos, { onConflict: 'email,mes,anio' });

  // A schema cache error on the totals row is non-fatal: items still save correctly.
  // Hard-stop only for real errors (auth, permissions, network).
  if (error) {
    const isSchemaCacheError = error.message?.includes('schema cache') || error.code === 'PGRST204';
    if (!isSchemaCacheError) {
      alert('Error al guardar: ' + error.message);
      return;
    }
    console.warn('Schema cache warning (non-fatal):', error.message);
  }

  await db.from(config.otherTable).delete().eq('email', email).eq('mes', mes).eq('anio', anio);

  const extraFields = document.querySelectorAll('.extra-field');
  for (const field of extraFields) {
    const id = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value || config.otherDefaultName;
    const monto = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;
    if (monto > 0 || nombre.trim() !== '') {
      await db.from(config.otherTable).insert({ email, mes, anio, nombre, monto });
    }
  }

  // Sync recurring amounts with whatever was just saved.
  // Ensures the stored monto always reflects the real saved value,
  // even if the user set up the recurring before entering the amount.
  const syncPromises = [];

  for (const fieldId of config.fields) {
    const recur = getFieldRecurrente(fieldId);
    if (!recur?.active) continue;
    const savedAmount = parseFloat(document.getElementById(fieldId)?.value) || 0;
    if (savedAmount === recur.amount) continue;
    recurCache[getFieldStorageKey(fieldId)] = { ...recur, amount: savedAmount };
    syncPromises.push(
      db.from('recurrentes')
        .update({ monto: savedAmount })
        .eq('email', email)
        .eq('tabla', config.table)
        .eq('campo', fieldId)
    );
  }

  // Also sync "otros" recurring amounts
  const otroPrefix = config.otherTable + ':_otro_:';
  document.querySelectorAll('.extra-field').forEach(field => {
    const id = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value?.trim() || '';
    if (!nombre) return;
    const cacheKey = otroPrefix + nombre;
    const recur = recurCache[cacheKey];
    if (!recur?.active) return;
    const savedAmount = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;
    if (savedAmount === recur.amount) return;
    recurCache[cacheKey] = { ...recur, amount: savedAmount };
    syncPromises.push(
      db.from('recurrentes')
        .update({ monto: savedAmount })
        .eq('email', email)
        .eq('tabla', config.table)
        .eq('campo', nombre)
    );
  });

  await Promise.all(syncPromises);

  alert('¡Guardado exitosamente!');
  window.location.href = 'Home.html';
}

// Burger
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}


// =============================================================
// ---- RECURRING / RECURRENTES FEATURE ----
// =============================================================

// In-memory cache: "tabla:campo" -> { active, amount, endMes, endAnio }
// Loaded fresh from Supabase each time cargarDatos() runs.
let recurCache = {};

let currentUserEmail = null;
let recurModalFieldId = null;  // set when modal is for a static field
let recurModalExtraId = null;  // set when modal is for an "otro" extra field

// -- Load all recurrentes for this user+table from Supabase into cache --

async function loadRecurCache(email) {
  recurCache = {};
  const { data, error } = await db
    .from('recurrentes')
    .select('*')
    .eq('email', email)
    .eq('tabla', config.table);

  if (error || !data) return;

  data.forEach(row => {
    const key = row.es_otro
      ? config.otherTable + ':_otro_:' + row.campo
      : config.table + ':' + row.campo;
    recurCache[key] = {
      active: row.activo,
      amount: row.monto,
      endMes: row.fin_mes,
      endAnio: row.fin_anio
    };
  });
}

// -- Cache read helpers (sync — safe to call anywhere after loadRecurCache) --

function getCachedRecur(key) {
  return recurCache[key] || null;
}

function getFieldStorageKey(fieldId) {
  return config.table + ':' + fieldId;
}

function getFieldRecurrente(fieldId) {
  return getCachedRecur(getFieldStorageKey(fieldId));
}

// -- Write a single recurrente to Supabase and update the cache --

async function setRecurrente(campo, esOtro, settings) {
  if (!currentUserEmail) return;

  const cacheKey = esOtro
    ? config.otherTable + ':_otro_:' + campo
    : config.table + ':' + campo;

  // Update cache immediately so UI is responsive
  if (settings.active) {
    recurCache[cacheKey] = settings;
  } else {
    delete recurCache[cacheKey];
  }

  if (settings.active) {
    await db.from('recurrentes').upsert(
      {
        email: currentUserEmail,
        tabla: config.table,
        campo: campo,
        es_otro: esOtro,
        activo: true,
        monto: settings.amount,
        fin_mes: settings.endMes || null,
        fin_anio: settings.endAnio || null
      },
      { onConflict: 'email,tabla,campo' }
    );
  } else {
    // Remove the row instead of setting activo=false, keeps table clean
    await db.from('recurrentes')
      .delete()
      .eq('email', currentUserEmail)
      .eq('tabla', config.table)
      .eq('campo', campo);
  }
}

// -- Check if a recurring rule applies to a given month/year --

function isRecurActiveForMonth(recur, mes, anio) {
  if (!recur || !recur.active) return false;
  if (!recur.endMes || !recur.endAnio) return true;
  if (anio < recur.endAnio) return true;
  if (anio === recur.endAnio && mes <= recur.endMes) return true;
  return false;
}

// -- Auto-fill recurring fields into an empty month (reads from cache) --

function applyRecurrentes(email, mes, anio) {
  // Static fields
  config.fields.forEach(fieldId => {
    const recur = getFieldRecurrente(fieldId);
    if (!isRecurActiveForMonth(recur, mes, anio)) return;
    const input = document.getElementById(fieldId);
    if (input) input.value = recur.amount;
  });

  // "Otros" recurring entries — create extra field rows for each active one
  const otroPrefix = config.otherTable + ':_otro_:';
  const container = getOtherContainer();
  if (container) {
    Object.entries(recurCache).forEach(([key, recur]) => {
      if (!key.startsWith(otroPrefix)) return;
      if (!isRecurActiveForMonth(recur, mes, anio)) return;
      const nombre = key.slice(otroPrefix.length);
      otherCount += 1;
      container.appendChild(createExtraField(otherCount, nombre, recur.amount));
    });
  }

  calcularTotal();
}

// -- Refresh the visual state (green badge) on all cards (reads from cache) --

function updateCardVisuals() {
  const { mes, anio } = getMesAnio();

  // Static field cards
  document.querySelectorAll('.field-card:not(.field-card-wide)').forEach(card => {
    const input = card.querySelector('.field-input');
    if (!input || !input.id) return;
    const recur = getFieldRecurrente(input.id);
    const isActive = isRecurActiveForMonth(recur, mes, anio);
    card.classList.toggle('recurring', isActive);
    const btn = card.querySelector('.recur-btn:not(.recur-btn-extra)');
    if (btn) btn.classList.toggle('active', isActive);
  });

  // "Otros" extra fields
  const otroPrefix = config.otherTable + ':_otro_:';
  document.querySelectorAll('.extra-field').forEach(field => {
    const extraId = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + extraId)?.value || '';
    if (!nombre) return;
    const recur = recurCache[otroPrefix + nombre];
    const isActive = isRecurActiveForMonth(recur, mes, anio);
    const btn = field.querySelector('.recur-btn-extra');
    if (btn) btn.classList.toggle('active', isActive);
  });
}

// -- Inject the recurring button into every static field card --

function injectRecurringButtons() {
  document.querySelectorAll('.field-card:not(.field-card-wide)').forEach(card => {
    const input = card.querySelector('.field-input');
    if (!input || !input.id) return;
    const label = card.querySelector('.field-label');
    if (!label) return;

    const btn = document.createElement('button');
    btn.className = 'recur-btn';
    btn.title = 'Configurar como recurrente';
    btn.dataset.fieldId = input.id;
    btn.setAttribute('aria-label', 'Marcar como recurrente');
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;
    btn.addEventListener('click', (e) => { e.preventDefault(); openRecurModal(input.id); });
    label.appendChild(btn);
  });
}

// -- Build and inject the modal HTML (runs once) --

function buildRecurModal() {
  if (document.getElementById('recur-overlay')) return;

  const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const monthOptions = months.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  const yr = new Date().getFullYear();
  let yearOptions = '';
  for (let y = yr; y <= yr + 10; y++) yearOptions += `<option value="${y}">${y}</option>`;

  const overlay = document.createElement('div');
  overlay.id = 'recur-overlay';
  overlay.className = 'recur-overlay hidden';
  overlay.innerHTML = `
    <div class="recur-panel" role="dialog" aria-modal="true" aria-labelledby="recur-panel-title">
      <div class="recur-panel-header">
        <div class="recur-panel-title" id="recur-panel-title">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          Recurrente
        </div>
        <button class="recur-close" id="recur-close" aria-label="Cerrar">✕</button>
      </div>

      <div class="recur-field-info">
        <div class="recur-field-name" id="recur-field-name">–</div>
        <div class="recur-amount-display" id="recur-amount-display">$0.00</div>
        <div class="recur-amount-label">monto a repetir cada mes</div>
      </div>

      <div class="recur-toggle-row">
        <div class="recur-toggle-label">Activar recurrente</div>
        <label class="recur-switch" aria-label="Activar recurrente">
          <input type="checkbox" id="recur-active-toggle">
          <span class="recur-slider"></span>
        </label>
      </div>

      <div class="recur-end-section" id="recur-end-section">
        <div class="recur-divider"></div>
        <div class="recur-end-label">Fecha de término</div>
        <div class="recur-radio-group">
          <label class="recur-radio-option">
            <input type="radio" name="recur-end-type" value="never" id="recur-never" checked>
            <span class="recur-radio-dot"></span>
            <span>Sin fecha de término</span>
          </label>
          <label class="recur-radio-option">
            <input type="radio" name="recur-end-type" value="date" id="recur-date">
            <span class="recur-radio-dot"></span>
            <span>Terminar en una fecha</span>
          </label>
        </div>
        <div class="recur-date-row" id="recur-date-row">
          <select id="recur-end-mes" class="recur-select">${monthOptions}</select>
          <select id="recur-end-anio" class="recur-select">${yearOptions}</select>
        </div>
      </div>

      <p class="recur-info-text">
        Al navegar a un mes sin datos, este campo se rellenará automáticamente con el monto indicado. Recuerda hacer clic en <strong>Guardar</strong> en cada mes para que los cambios queden registrados.
      </p>

      <div class="recur-panel-actions">
        <button class="recur-action-cancel" id="recur-btn-cancel">Cancelar</button>
        <button class="recur-action-save" id="recur-btn-save">Guardar</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  document.getElementById('recur-close').addEventListener('click', closeRecurModal);
  document.getElementById('recur-btn-cancel').addEventListener('click', closeRecurModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeRecurModal(); });
  document.getElementById('recur-btn-save').addEventListener('click', saveRecurModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.getElementById('recur-overlay').classList.contains('hidden')) closeRecurModal();
  });

  document.getElementById('recur-active-toggle').addEventListener('change', function () {
    document.getElementById('recur-end-section').style.display = this.checked ? 'block' : 'none';
  });

  document.getElementById('recur-never').addEventListener('change', () => {
    document.getElementById('recur-date-row').style.display = 'none';
  });
  document.getElementById('recur-date').addEventListener('change', () => {
    document.getElementById('recur-date-row').style.display = 'flex';
  });
}

// -- Open the modal for a given field (fieldId) or "otro" extra field (extraId) --

async function openRecurModal(fieldId, extraId = null) {
  buildRecurModal();

  if (!currentUserEmail) {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    currentUserEmail = user.email;
  }

  recurModalFieldId = fieldId;
  recurModalExtraId = extraId;

  let labelText, currentValue, recur;

  if (extraId !== null) {
    // "Otro" extra field mode
    const nombreInput = document.getElementById('extra-label-' + extraId);
    const amountInput = document.getElementById('extra-val-' + extraId);
    labelText = nombreInput?.value?.trim() || '(sin nombre)';
    currentValue = parseFloat(amountInput?.value) || 0;
    recur = recurCache[config.otherTable + ':_otro_:' + labelText] || null;
  } else {
    // Static field mode
    const input = document.getElementById(fieldId);
    const card = input?.closest('.field-card');
    labelText = fieldId;
    if (card) {
      const labelEl = card.querySelector('.field-label');
      if (labelEl) {
        const clone = labelEl.cloneNode(true);
        clone.querySelectorAll('button').forEach(b => b.remove());
        labelText = clone.textContent.trim();
      }
    }
    currentValue = parseFloat(input?.value) || 0;
    recur = getFieldRecurrente(fieldId);
  }

  document.getElementById('recur-field-name').textContent = labelText;
  document.getElementById('recur-amount-display').textContent = '$' + currentValue.toFixed(2);

  const toggle = document.getElementById('recur-active-toggle');
  toggle.checked = recur?.active || false;
  document.getElementById('recur-end-section').style.display = toggle.checked ? 'block' : 'none';

  const neverRadio = document.getElementById('recur-never');
  const dateRadio = document.getElementById('recur-date');
  const dateRow = document.getElementById('recur-date-row');

  if (recur?.endMes && recur?.endAnio) {
    dateRadio.checked = true;
    neverRadio.checked = false;
    dateRow.style.display = 'flex';
    document.getElementById('recur-end-mes').value = recur.endMes;
    document.getElementById('recur-end-anio').value = recur.endAnio;
  } else {
    neverRadio.checked = true;
    dateRadio.checked = false;
    dateRow.style.display = 'none';
  }

  const overlay = document.getElementById('recur-overlay');
  overlay.classList.remove('hidden');
  requestAnimationFrame(() => overlay.classList.add('visible'));
}

// -- Close the modal --

function closeRecurModal() {
  const overlay = document.getElementById('recur-overlay');
  if (!overlay) return;
  overlay.classList.remove('visible');
  setTimeout(() => overlay.classList.add('hidden'), 200);
  recurModalFieldId = null;
  recurModalExtraId = null;
}

// -- Save recurring settings to Supabase --

async function saveRecurModal() {
  if (!currentUserEmail) return;

  const isActive = document.getElementById('recur-active-toggle').checked;
  const endType = document.querySelector('input[name="recur-end-type"]:checked')?.value;

  let endMes = null, endAnio = null;
  if (isActive && endType === 'date') {
    endMes = parseInt(document.getElementById('recur-end-mes').value);
    endAnio = parseInt(document.getElementById('recur-end-anio').value);
  }

  // Snapshot before closeRecurModal() nulls these out
  const snapshotFieldId = recurModalFieldId;
  const snapshotExtraId = recurModalExtraId;

  const settings = { active: isActive, endMes, endAnio, amount: 0 };

  if (snapshotExtraId !== null) {
    // Saving an "otro" extra field
    const nombreInput = document.getElementById('extra-label-' + snapshotExtraId);
    const nombre = nombreInput?.value?.trim() || '';
    if (!nombre) {
      showToast('Escribe una descripción antes de marcar como recurrente', false);
      return;
    }
    settings.amount = parseFloat(document.getElementById('extra-val-' + snapshotExtraId)?.value) || 0;
    closeRecurModal();
    await setRecurrente(nombre, true, settings);
    // Update this extra field's button visual
    const btn = document.querySelector('#extra-' + snapshotExtraId + ' .recur-btn-extra');
    if (btn) btn.classList.toggle('active', isActive);
  } else {
    // Saving a static field
    if (!snapshotFieldId) return;
    settings.amount = parseFloat(document.getElementById(snapshotFieldId)?.value) || 0;
    closeRecurModal();
    await setRecurrente(snapshotFieldId, false, settings);
    updateCardVisuals();
  }

  showToast(isActive ? '↻  Campo marcado como recurrente' : 'Recurrente desactivado', isActive);
}

// -- Toast notification --

function showToast(message, isSuccess = true) {
  let toast = document.getElementById('recur-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'recur-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = 'recur-toast ' + (isSuccess ? 'success' : 'neutral') + ' show';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 3000);
}
