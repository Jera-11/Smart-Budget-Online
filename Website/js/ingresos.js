/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 17 de abril de 2026
Fecha de última edición: 17 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);


// ---- CARGAR DATOS AL ABRIR LA PÁGINA ----
async function cargarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const mes  = parseInt(document.getElementById('month-select').value) + 1;
  const anio = parseInt(document.getElementById('year-select').value);

  // Cargar campos fijos
  const { data, error } = await db
    .from('ingresos')
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio)
    .single();

  if (!error && data) {
    document.getElementById('Salario1').value    = data.Salario1    ?? 0;
    document.getElementById('Salario2').value    = data.Salario2    ?? 0;
    document.getElementById('SS').value          = data.SS          ?? 0;
    document.getElementById('Veterano').value    = data.Veterano    ?? 0;
    document.getElementById('Pensiones').value   = data.Pensiones   ?? 0;
    document.getElementById('Bonos').value       = data.Bonos       ?? 0;
    document.getElementById('Regalos').value     = data.Regalos     ?? 0;
    document.getElementById('Inversiones').value = data.Inversiones ?? 0;
    document.getElementById('Reintegros').value  = data.Reintegros  ?? 0;
  } else {
    // No hay datos para ese mes/año — limpiar todos los campos a 0
    ['Salario1', 'Salario2', 'SS', 'Veterano', 'Pensiones', 'Bonos', 'Regalos', 'Inversiones', 'Reintegros'].forEach(id => {
      document.getElementById(id).value = 0;
    });
  }

  // Limpiar otros ingresos del DOM antes de cargar los nuevos
  document.getElementById('otros-ingresos-container').innerHTML = '';
  otroIngresoCount = 0;

  // Cargar otros ingresos dinámicos del mes/año seleccionado
  const { data: otros } = await db
    .from('otros_ingresos')
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio);

  if (otros && otros.length > 0) {
    otros.forEach(otro => {
      otroIngresoCount++;
      const container = document.getElementById('otros-ingresos-container');
      const div = document.createElement('div');
      div.classList.add('extra-field');
      div.id = 'extra-' + otroIngresoCount;
      div.innerHTML = `
        <input type="text" placeholder="Descripción" id="extra-label-${otroIngresoCount}" value="${otro.nombre}">
        <div class="field-input-wrap">
          <span class="field-symbol">$</span>
          <input type="number" class="field-input" id="extra-val-${otroIngresoCount}" placeholder="0.00" min="0" step="0.01" value="${otro.monto}">
        </div>
        <button class="remove-btn" onclick="removeOtroIngreso(${otroIngresoCount})">✕</button>
      `;
      container.appendChild(div);
    });
  }

  calcularTotal();
}


// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('month-select').value = now.getMonth();
  document.getElementById('year-select').value  = now.getFullYear();
  cargarDatos();
});

function changeMonth(direction) {
  const monthSelect = document.getElementById('month-select');
  const yearSelect  = document.getElementById('year-select');

  let month = parseInt(monthSelect.value);
  let year  = parseInt(yearSelect.value);

  month += direction;

  if (month < 0) {
    month = 11;
    year -= 1;
  } else if (month > 11) {
    month = 0;
    year += 1;
  }

  monthSelect.value = month;
  yearSelect.value  = year;

  cargarDatos();
}

function onDateChange() {
  cargarDatos();
}


// ---- TOTAL CALCULATOR ----
function calcularTotal() {
  const inputs = document.querySelectorAll('.field-input');
  let total = 0;

  inputs.forEach(input => {
    const val = parseFloat(input.value);
    if (!isNaN(val)) {
      total += val;
    }
  });

  const display = document.getElementById('total-display');
  display.textContent = '$' + total.toFixed(2);
}

// Auto-recalculate when any input changes
document.addEventListener('input', (e) => {
  if (e.target.classList.contains('field-input')) {
    calcularTotal();
  }
});


// ---- OTROS INGRESOS (extra fields) ----
let otroIngresoCount = 0;

function addOtroIngreso() {
  otroIngresoCount++;
  const container = document.getElementById('otros-ingresos-container');

  const div = document.createElement('div');
  div.classList.add('extra-field');
  div.id = 'extra-' + otroIngresoCount;

  div.innerHTML = `
    <input type="text" placeholder="Descripción" id="extra-label-${otroIngresoCount}">
    <div class="field-input-wrap">
      <span class="field-symbol">$</span>
      <input type="number" class="field-input" id="extra-val-${otroIngresoCount}" placeholder="0.00" min="0" step="0.01">
    </div>
    <button class="remove-btn" onclick="removeOtroIngreso(${otroIngresoCount})">✕</button>
  `;

  container.appendChild(div);
}

function removeOtroIngreso(id) {
  const el = document.getElementById('extra-' + id);
  if (el) {
    el.remove();
    calcularTotal();
  }
}


// ---- GUARDAR EN SUPABASE ----
async function guardarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    alert('No hay sesión activa. Por favor inicia sesión.');
    window.location.href = 'login.html';
    return;
  }

  const email = user.email;
  const mes   = parseInt(document.getElementById('month-select').value) + 1;
  const anio  = parseInt(document.getElementById('year-select').value);

  const datos = {
    email,
    mes,
    anio,
    Salario1:        parseFloat(document.getElementById('Salario1')?.value)    || 0,
    Salario2:        parseFloat(document.getElementById('Salario2')?.value)    || 0,
    SS:              parseFloat(document.getElementById('SS')?.value)          || 0,
    Veterano:        parseFloat(document.getElementById('Veterano')?.value)    || 0,
    Pensiones:       parseFloat(document.getElementById('Pensiones')?.value)   || 0,
    Bonos:           parseFloat(document.getElementById('Bonos')?.value)       || 0,
    Regalos:         parseFloat(document.getElementById('Regalos')?.value)     || 0,
    Inversiones:     parseFloat(document.getElementById('Inversiones')?.value) || 0,
    Reintegros:      parseFloat(document.getElementById('Reintegros')?.value)  || 0,
    Total_ingresos:  parseFloat(document.getElementById('total-display')?.textContent.replace('$', '')) || 0
  };

  const { error } = await db
    .from('ingresos')
    .upsert(datos, { onConflict: 'email,mes,anio' });

  if (error) {
    alert('Error al guardar: ' + error.message);
    return;
  }

  // Borrar otros ingresos de ese mes/año y guardar los nuevos
  await db.from('otros_ingresos').delete()
    .eq('email', email)
    .eq('mes', mes)
    .eq('anio', anio);

  const extraFields = document.querySelectorAll('.extra-field');
  for (const field of extraFields) {
    const id     = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value || 'Otro ingreso';
    const monto  = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;

    if (monto > 0 || nombre.trim() !== '') {
      await db.from('otros_ingresos').insert({ email, mes, anio, nombre, monto });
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
