/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 18 de abril de 2026
Fecha de última edición: 18 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// Helper: fetch total from a table for a given month/year
async function fetchTotal(tabla, columnaTotal, email, mes, anio) {
  const { data, error } = await db
    .from(tabla)
    .select(columnaTotal)
    .eq('email', email)
    .eq('mes', mes)
    .eq('anio', anio)
    .single();

  if (error || !data) return 0;
  return parseFloat(data[columnaTotal]) || 0;
}

// Helper: format currency
function fmt(num) {
  return '$' + num.toFixed(2);
}

// ---- CALCULAR ----
async function calcular() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const mes  = parseInt(document.getElementById('month-select').value) + 1;
  const anio = parseInt(document.getElementById('year-select').value);
  const email = user.email;

  // Fetch all totals in parallel
  const [
    totalIngresos,
    totalDeudas,
    totalHogar,
    totalTransp,
    totalSalud,
    totalAlimentos,
    totalFamilia,
    totalProteccion,
    totalAhorros
  ] = await Promise.all([
    fetchTotal('ingresos',       'Total_ingresos', email, mes, anio),
    fetchTotal('deudas',         'Total_deudas',   email, mes, anio),
    fetchTotal('hogar',          'Total_hogar',    email, mes, anio),
    fetchTotal('transportacion', 'Total_transp',   email, mes, anio),
    fetchTotal('salud',          'Total_salud',    email, mes, anio),
    fetchTotal('alimentos',      'Total_alimentos',email, mes, anio),
    fetchTotal('familia',        'Total_familia',  email, mes, anio),
    fetchTotal('proteccion',     'Total_protec',   email, mes, anio),
    fetchTotal('ahorros',        'Total_ahorros',  email, mes, anio),
  ]);

  // Update table rows
  document.getElementById('r-ingresos').textContent   = fmt(totalIngresos);
  document.getElementById('r-deudas').textContent     = fmt(totalDeudas);
  document.getElementById('r-hogar').textContent      = fmt(totalHogar);
  document.getElementById('r-transp').textContent     = fmt(totalTransp);
  document.getElementById('r-salud').textContent      = fmt(totalSalud);
  document.getElementById('r-alimentos').textContent  = fmt(totalAlimentos);
  document.getElementById('r-familia').textContent    = fmt(totalFamilia);
  document.getElementById('r-proteccion').textContent = fmt(totalProteccion);
  document.getElementById('r-ahorros').textContent    = fmt(totalAhorros);

  // Calculate final result
  const totalGastos = totalDeudas + totalHogar + totalTransp + totalSalud +
                      totalAlimentos + totalFamilia + totalProteccion + totalAhorros;

  const disponible = totalIngresos - totalGastos;

  // Update result card
  const card   = document.getElementById('resultado-card');
  const amount = document.getElementById('resultado-amount');
  const sub    = document.getElementById('resultado-sub');

  amount.textContent = fmt(Math.abs(disponible));

  // Remove previous color classes
  card.classList.remove('verde', 'rojo', 'amarillo');
  amount.classList.remove('verde', 'rojo', 'amarillo');

  if (disponible > 0) {
    card.classList.add('verde');
    amount.classList.add('verde');
    amount.textContent = fmt(disponible);
    sub.textContent = '¡Tienes dinero disponible este mes! 🎉';
  } else if (disponible < 0) {
    card.classList.add('rojo');
    amount.classList.add('rojo');
    amount.textContent = '-' + fmt(Math.abs(disponible));
    sub.textContent = 'Tus gastos superan tus ingresos este mes. ⚠️';
  } else {
    card.classList.add('amarillo');
    amount.classList.add('amarillo');
    amount.textContent = fmt(0);
    sub.textContent = 'Tus ingresos y gastos están exactamente iguales.';
  }
}

// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('month-select').value = now.getMonth();
  document.getElementById('year-select').value  = now.getFullYear();
  calcular();
});

function changeMonth(direction) {
  const monthSelect = document.getElementById('month-select');
  const yearSelect  = document.getElementById('year-select');

  let month = parseInt(monthSelect.value);
  let year  = parseInt(yearSelect.value);

  month += direction;

  if (month < 0) { month = 11; year -= 1; }
  else if (month > 11) { month = 0; year += 1; }

  monthSelect.value = month;
  yearSelect.value  = year;

  calcular();
}

function onDateChange() { calcular(); }

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
