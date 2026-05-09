/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 11 de abril de 2026
Fecha de última edición: 17 de abril de 2026
*/

const { createClient } = supabase;
const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

const TABLA = 'hogar';
const TABLA_OTROS = 'otros_hogar';
const CAMPOS = ['Agua_electricidad_gas','Celular','Internet','Seguro_propiedad','Contribuciones_propiedad','Contribuciones_ingreso','Mantenimiento_propiedades','Cuota_mantenimiento'];
let otroCount = 0;

async function cargarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  const mes  = parseInt(document.getElementById('month-select').value) + 1;
  const anio = parseInt(document.getElementById('year-select').value);
  const { data, error } = await db.from(TABLA).select('*').eq('email', user.email).eq('mes', mes).eq('anio', anio).single();
  if (!error && data) {
    CAMPOS.forEach(id => { document.getElementById(id).value = data[id] ?? 0; });
  } else {
    CAMPOS.forEach(id => { document.getElementById(id).value = 0; });
  }
  document.getElementById('otros-container').innerHTML = '';
  otroCount = 0;
  const { data: otros } = await db.from(TABLA_OTROS).select('*').eq('email', user.email).eq('mes', mes).eq('anio', anio);
  if (otros && otros.length > 0) {
    otros.forEach(otro => {
      otroCount++;
      const container = document.getElementById('otros-container');
      const div = document.createElement('div');
      div.classList.add('extra-field');
      div.id = 'extra-' + otroCount;
      div.innerHTML = `<input type="text" placeholder="Descripción" id="extra-label-${otroCount}" value="${otro.nombre}"><div class="field-input-wrap"><span class="field-symbol">$</span><input type="number" class="field-input" id="extra-val-${otroCount}" placeholder="0.00" min="0" step="0.01" value="${otro.monto}"></div><button class="remove-btn" onclick="removeOtro(${otroCount})">✕</button>`;
      container.appendChild(div);
    });
  }
  calcularTotal();
}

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
  if (month < 0) { month = 11; year -= 1; } else if (month > 11) { month = 0; year += 1; }
  monthSelect.value = month;
  yearSelect.value  = year;
  cargarDatos();
}

function onDateChange() { cargarDatos(); }

function calcularTotal() {
  const inputs = document.querySelectorAll('.field-input');
  let total = 0;
  inputs.forEach(input => { const val = parseFloat(input.value); if (!isNaN(val)) total += val; });
  document.getElementById('total-display').textContent = '$' + total.toFixed(2);
}

document.addEventListener('input', (e) => { if (e.target.classList.contains('field-input')) calcularTotal(); });

function addOtro() {
  otroCount++;
  const container = document.getElementById('otros-container');
  const div = document.createElement('div');
  div.classList.add('extra-field');
  div.id = 'extra-' + otroCount;
  div.innerHTML = `<input type="text" placeholder="Descripción" id="extra-label-${otroCount}"><div class="field-input-wrap"><span class="field-symbol">$</span><input type="number" class="field-input" id="extra-val-${otroCount}" placeholder="0.00" min="0" step="0.01"></div><button class="remove-btn" onclick="removeOtro(${otroCount})">✕</button>`;
  container.appendChild(div);
}

function removeOtro(id) {
  const el = document.getElementById('extra-' + id);
  if (el) { el.remove(); calcularTotal(); }
}

async function guardarDatos() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { alert('No hay sesión activa.'); window.location.href = 'login.html'; return; }
  const email = user.email;
  const mes   = parseInt(document.getElementById('month-select').value) + 1;
  const anio  = parseInt(document.getElementById('year-select').value);
  const datos = { email, mes, anio, Total_hogar: parseFloat(document.getElementById('total-display')?.textContent.replace('$', '')) || 0 };
  CAMPOS.forEach(id => { datos[id] = parseFloat(document.getElementById(id)?.value) || 0; });
  const { error } = await db.from(TABLA).upsert(datos, { onConflict: 'email,mes,anio' });
  if (error) { alert('Error al guardar: ' + error.message); return; }
  await db.from(TABLA_OTROS).delete().eq('email', email).eq('mes', mes).eq('anio', anio);
  const extraFields = document.querySelectorAll('.extra-field');
  for (const field of extraFields) {
    const id     = field.id.replace('extra-', '');
    const nombre = document.getElementById('extra-label-' + id)?.value || 'Otro';
    const monto  = parseFloat(document.getElementById('extra-val-' + id)?.value) || 0;
    if (monto > 0 || nombre.trim() !== '') await db.from(TABLA_OTROS).insert({ email, mes, anio, nombre, monto });
  }
  alert('¡Guardado exitosamente!');
  window.location.href = 'Home.html';
}

async function handleSignOut() { await db.auth.signOut(); window.location.href = 'login.html'; }


//Burger
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}