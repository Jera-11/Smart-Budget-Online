/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 11 de abril de 2026
Fecha de última edición: 5 de mayo de 2026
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
    <button class="remove-btn" onclick="${config.removeFnName}(${id})">✕</button>
  `;
  return div;
}

// ---- CARGAR DATOS AL ABRIR LA PÁGINA ----
async function cargarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const { mes, anio } = getMesAnio();

  const { data, error } = await db
    .from(config.table)
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio)
    .single();

  if (!error && data) {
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
  if (container) {
    container.innerHTML = '';
  }
  otherCount = 0;

  const { data: otros } = await db
    .from(config.otherTable)
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio);

  if (container && otros && otros.length > 0) {
    otros.forEach((otro) => {
      otherCount += 1;
      container.appendChild(createExtraField(otherCount, otro.nombre || '', otro.monto ?? ''));
    });
  }

  calcularTotal();
}

// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('month-select').value = now.getMonth();
  document.getElementById('year-select').value = now.getFullYear();
  cargarDatos();
});

function changeMonth(direction) {
  const monthSelect = document.getElementById('month-select');
  const yearSelect = document.getElementById('year-select');

  let month = parseInt(monthSelect.value, 10);
  let year = parseInt(yearSelect.value, 10);

  month += direction;

  if (month < 0) {
    month = 11;
    year -= 1;
  } else if (month > 11) {
    month = 0;
    year += 1;
  }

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
  if (e.target.classList.contains('field-input')) {
    calcularTotal();
  }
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
  if (el) {
    el.remove();
    calcularTotal();
  }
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

  const datos = {
    email,
    mes,
    anio,
    [config.totalField]: total
  };

  config.fields.forEach((id) => {
    datos[id] = parseFloat(document.getElementById(id)?.value) || 0;
  });

  const { error } = await db
    .from(config.table)
    .upsert(datos, { onConflict: 'email,mes,anio' });

  if (error) {
    alert('Error al guardar: ' + error.message);
    return;
  }

  await db
    .from(config.otherTable)
    .delete()
    .eq('email', email)
    .eq('mes', mes)
    .eq('anio', anio);

  const extraFields = document.querySelectorAll('.extra-field');
  for (const field of extraFields) {
    const id = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value || config.otherDefaultName;
    const monto = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;

    if (monto > 0 || nombre.trim() !== '') {
      await db.from(config.otherTable).insert({ email, mes, anio, nombre, monto });
    }
  }

  alert('¡Guardado exitosamente!');
  window.location.href = 'Home.html';
}

//Burger
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
