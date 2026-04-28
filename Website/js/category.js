/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 11 de abril de 2026
Fecha de última edición: 28 de abril de 2026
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
    .from('deudas')
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio)
    .single();

  if (!error && data) {
    // ?? 0 garantiza que si el valor es null/undefined se muestre 0
    document.getElementById('Prestamos').value          = data.Prestamos          ?? 0;
    document.getElementById('matricula_prestamo').value = data.matricula_prestamo ?? 0;
    document.getElementById('Vivienda_principal').value = data.Vivienda_principal ?? 0;
    document.getElementById('Tarjeta_credito').value    = data.Tarjeta_credito    ?? 0;
    document.getElementById('Otra').value               = data.Otra               ?? 0;
  } else {
    // No hay datos para ese mes/año — limpiar todos los campos a 0
    ['Prestamos', 'matricula_prestamo', 'Vivienda_principal', 'Tarjeta_credito', 'Otra'].forEach(id => {
      document.getElementById(id).value = 0;
    });
  }

  // Limpiar otras deudas del DOM antes de cargar las nuevas
  document.getElementById('otras-deudas-container').innerHTML = '';
  otraDeudaCount = 0;

  // Cargar otras deudas dinámicas del mes/año seleccionado
  const { data: otras } = await db
    .from('otras_deudas')
    .select('*')
    .eq('email', user.email)
    .eq('mes', mes)
    .eq('anio', anio);

  if (otras && otras.length > 0) {
    otras.forEach(otra => {
      otraDeudaCount++;
      const container = document.getElementById('otras-deudas-container');
      const div = document.createElement('div');
      div.classList.add('extra-field');
      div.id = 'extra-' + otraDeudaCount;
      div.innerHTML = `
        <input type="text" placeholder="Descripción" id="extra-label-${otraDeudaCount}" value="${otra.nombre}">
        <div class="field-input-wrap">
          <span class="field-symbol">$</span>
          <input type="number" class="field-input" id="extra-val-${otraDeudaCount}" placeholder="0.00" min="0" step="0.01" value="${otra.monto}">
        </div>
        <button class="remove-btn" onclick="removeOtraDeuda(${otraDeudaCount})">✕</button>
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

  cargarDatos(); // carga los datos del mes/año nuevo
}

function onDateChange() {
  cargarDatos(); // carga los datos cuando se usa el dropdown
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


// ---- OTRAS DEUDAS (extra fields) ----
let otraDeudaCount = 0;

function addOtraDeuda() {
  otraDeudaCount++;
  const container = document.getElementById('otras-deudas-container');

  const div = document.createElement('div');
  div.classList.add('extra-field');
  div.id = 'extra-' + otraDeudaCount;

  div.innerHTML = `
    <input type="text" placeholder="Descripción" id="extra-label-${otraDeudaCount}">
    <div class="field-input-wrap">
      <span class="field-symbol">$</span>
      <input type="number" class="field-input" id="extra-val-${otraDeudaCount}" placeholder="0.00" min="0" step="0.01">
    </div>
    <button class="remove-btn" onclick="removeOtraDeuda(${otraDeudaCount})">✕</button>
  `;

  container.appendChild(div);
}

function removeOtraDeuda(id) {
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
    Prestamos:          parseFloat(document.getElementById('Prestamos')?.value) || 0,
    matricula_prestamo: parseFloat(document.getElementById('matricula_prestamo')?.value) || 0,
    Vivienda_principal: parseFloat(document.getElementById('Vivienda_principal')?.value) || 0,
    Tarjeta_credito:    parseFloat(document.getElementById('Tarjeta_credito')?.value) || 0,
    Otra:               parseFloat(document.getElementById('Otra')?.value) || 0,
    Total_deudas:       parseFloat(document.getElementById('total-display')?.textContent.replace('$', '')) || 0
  };

  const { error } = await db
    .from('deudas')
    .upsert(datos, { onConflict: 'email,mes,anio' });

  if (error) {
    alert('Error al guardar: ' + error.message);
    return;
  }

  // Borrar otras deudas de ese mes/año y guardar las nuevas
  await db.from('otras_deudas').delete()
    .eq('email', email)
    .eq('mes', mes)
    .eq('anio', anio);

  const extraFields = document.querySelectorAll('.extra-field');
  for (const field of extraFields) {
    const id     = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value || 'Otra deuda';
    const monto  = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;

    if (monto > 0 || nombre.trim() !== '') {
      await db.from('otras_deudas').insert({ email, mes, anio, nombre, monto });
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
