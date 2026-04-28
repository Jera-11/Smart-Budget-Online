/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 18 de abril de 2026
Fecha de última edición: 25 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// Store real values globally
let realValues = {};

// ---- TABS ----
function switchTab(tab) {
  document.getElementById('section-resumen').style.display  = tab === 'resumen'  ? 'block' : 'none';
  document.getElementById('section-planeado').style.display = tab === 'planeado' ? 'block' : 'none';
  document.getElementById('tab-resumen').classList.toggle('active',  tab === 'resumen');
  document.getElementById('tab-planeado').classList.toggle('active', tab === 'planeado');
  if (tab === 'planeado') actualizarDiferencias();
}

// ---- DROPDOWN ----
function toggleDropdown(id) {
  const body  = document.getElementById('body-' + id);
  const arrow = document.getElementById('arrow-' + id);
  body.classList.toggle('open');
  arrow.classList.toggle('open');
}

// ---- HELPER: fetch total ----
async function fetchTotal(tabla, columna, email, mes, anio) {
  const { data, error } = await db
    .from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// ---- HELPER: format currency ----
function fmt(num) {
  return '$' + num.toFixed(2);
}

// ---- CALCULAR RESUMEN ----
async function calcular() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const mes   = parseInt(document.getElementById('month-select').value) + 1;
  const anio  = parseInt(document.getElementById('year-select').value);
  const email = user.email;

  const [
    totalIngresos, totalDeudas, totalHogar, totalTransp,
    totalSalud, totalAlimentos, totalFamilia, totalProteccion, totalAhorros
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

  // Deudas campos individuales
  const { data: deudaData } = await db.from('deudas').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();

  const prestamos = deudaData?.Prestamos          ?? 0;
  const matricula = deudaData?.matricula_prestamo  ?? 0;
  const vivienda  = deudaData?.Vivienda_principal  ?? 0;
  const tarjeta   = deudaData?.Tarjeta_credito     ?? 0;
  const otra      = deudaData?.Otra                ?? 0;

  // Store real values for planeado tab
  realValues = {
    ingresos: totalIngresos,
    prestamos, matricula, vivienda, tarjeta, otra,
    deudas: totalDeudas,
    hogar: totalHogar, transp: totalTransp, salud: totalSalud,
    alimentos: totalAlimentos, familia: totalFamilia,
    proteccion: totalProteccion, ahorros: totalAhorros
  };

  // Update resumen tab
  document.getElementById('r-ingresos').textContent   = fmt(totalIngresos);
  document.getElementById('r-deudas').textContent     = fmt(totalDeudas);
  document.getElementById('r-prestamos').textContent  = fmt(prestamos);
  document.getElementById('r-matricula').textContent  = fmt(matricula);
  document.getElementById('r-vivienda').textContent   = fmt(vivienda);
  document.getElementById('r-tarjeta').textContent    = fmt(tarjeta);
  document.getElementById('r-otra').textContent       = fmt(otra);
  document.getElementById('r-hogar').textContent      = fmt(totalHogar);
  document.getElementById('r-transp').textContent     = fmt(totalTransp);
  document.getElementById('r-salud').textContent      = fmt(totalSalud);
  document.getElementById('r-alimentos').textContent  = fmt(totalAlimentos);
  document.getElementById('r-familia').textContent    = fmt(totalFamilia);
  document.getElementById('r-proteccion').textContent = fmt(totalProteccion);
  document.getElementById('r-ahorros').textContent    = fmt(totalAhorros);

  const totalGastos = totalHogar + totalTransp + totalSalud +
                      totalAlimentos + totalFamilia + totalProteccion + totalAhorros;
  document.getElementById('r-gastos-total').textContent = fmt(totalGastos);

  // Otras deudas dinámicas
  const { data: otrasDeudas } = await db.from('otras_deudas').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio);
  const otrasContainer = document.getElementById('r-otras-deudas-container');
  otrasContainer.innerHTML = '';
  if (otrasDeudas && otrasDeudas.length > 0) {
    otrasDeudas.forEach(otra => {
      const div = document.createElement('div');
      div.classList.add('resumen-row', 'negative');
      div.innerHTML = `<span>${otra.nombre}</span><span>${fmt(parseFloat(otra.monto) || 0)}</span>`;
      otrasContainer.appendChild(div);
    });
  }

  // Resultado final
  const disponible = totalIngresos - totalDeudas - totalGastos;
  const card   = document.getElementById('resultado-card');
  const amount = document.getElementById('resultado-amount');
  const sub    = document.getElementById('resultado-sub');

  card.classList.remove('verde', 'rojo', 'amarillo');
  amount.classList.remove('verde', 'rojo', 'amarillo');

  if (disponible > 0) {
    card.classList.add('verde'); amount.classList.add('verde');
    amount.textContent = fmt(disponible);
    sub.textContent = '¡Tienes dinero disponible este mes! 🎉';
  } else if (disponible < 0) {
    card.classList.add('rojo'); amount.classList.add('rojo');
    amount.textContent = '-' + fmt(Math.abs(disponible));
    sub.textContent = 'Tus gastos superan tus ingresos este mes. ⚠️';
  } else {
    card.classList.add('amarillo'); amount.classList.add('amarillo');
    amount.textContent = fmt(0);
    sub.textContent = 'Tus ingresos y gastos están exactamente iguales.';
  }

  // Load planeado values
  await cargarPlaneado(email, mes, anio);
  actualizarRealEnPlan();
}

// ---- CARGAR PLANEADO ----
async function cargarPlaneado(email, mes, anio) {
  const { data, error } = await db.from('presupuesto_planeado').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();

  const campos = {
    'p-ingresos':   data?.plan_ingresos,
    'p-prestamos':  data?.plan_prestamos,
    'p-matricula':  data?.plan_matricula,
    'p-vivienda':   data?.plan_vivienda,
    'p-tarjeta':    data?.plan_tarjeta,
    'p-otra':       data?.plan_otra,
    'p-hogar':      data?.plan_hogar,
    'p-transp':     data?.plan_transp,
    'p-salud':      data?.plan_salud,
    'p-alimentos':  data?.plan_alimentos,
    'p-familia':    data?.plan_familia,
    'p-proteccion': data?.plan_proteccion,
    'p-ahorros':    data?.plan_ahorros,
  };

  Object.entries(campos).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = (!error && val != null) ? val : '';
  });
}

// ---- ACTUALIZAR COLUMNA REAL ----
function actualizarRealEnPlan() {
  const map = {
    'pr-ingresos':  realValues.ingresos,
    'pr-prestamos': realValues.prestamos,
    'pr-matricula': realValues.matricula,
    'pr-vivienda':  realValues.vivienda,
    'pr-tarjeta':   realValues.tarjeta,
    'pr-otra':      realValues.otra,
    'pr-deudas':    realValues.deudas,
    'pr-hogar':     realValues.hogar,
    'pr-transp':    realValues.transp,
    'pr-salud':     realValues.salud,
    'pr-alimentos': realValues.alimentos,
    'pr-familia':   realValues.familia,
    'pr-proteccion':realValues.proteccion,
    'pr-ahorros':   realValues.ahorros,
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = fmt(val || 0);
  });
}

// ---- CALCULAR DIFERENCIAS ----
function actualizarDiferencias() {
  actualizarRealEnPlan();

  // Individual debt fields + gastos categories
  const gastosYDeudas = ['prestamos','matricula','vivienda','tarjeta','otra',
                          'hogar','transp','salud','alimentos','familia','proteccion','ahorros'];

  // Ingresos (al revés — ganar más es verde)
  calcDiff('ingresos', realValues.ingresos, true);

  // Gastos y deudas individuales
  gastosYDeudas.forEach(cat => calcDiff(cat, realValues[cat], false));

  // Total deudas row (solo muestra diferencia, no tiene input)
  const totalDeudaReal = realValues.deudas || 0;
  const totalDeudaPlan = (parseFloat(document.getElementById('p-prestamos')?.value) || 0) +
                         (parseFloat(document.getElementById('p-matricula')?.value)  || 0) +
                         (parseFloat(document.getElementById('p-vivienda')?.value)   || 0) +
                         (parseFloat(document.getElementById('p-tarjeta')?.value)    || 0) +
                         (parseFloat(document.getElementById('p-otra')?.value)       || 0);

  const elDeudas = document.getElementById('pd-deudas');
  if (totalDeudaPlan === 0) {
    elDeudas.textContent = '—'; elDeudas.className = 'plan-diff neutro';
  } else {
    const diff = totalDeudaReal - totalDeudaPlan;
    if (diff > 0) { elDeudas.textContent = '+' + fmt(diff); elDeudas.className = 'plan-diff negativo'; }
    else if (diff < 0) { elDeudas.textContent = '-' + fmt(Math.abs(diff)); elDeudas.className = 'plan-diff positivo'; }
    else { elDeudas.textContent = '✓ Exacto'; elDeudas.className = 'plan-diff neutro'; }
  }
}

function calcDiff(cat, real, ingreso) {
  const input = document.getElementById('p-' + cat);
  const el    = document.getElementById('pd-' + cat);
  if (!input || !el) return;

  const planeado = parseFloat(input.value) || 0;
  if (planeado === 0) { el.textContent = '—'; el.className = 'plan-diff neutro'; return; }

  const diff = real - planeado;

  if (ingreso) {
    // Ingresos: más real = verde
    if (diff >= 0) { el.textContent = '+' + fmt(diff); el.className = 'plan-diff positivo'; }
    else { el.textContent = '-' + fmt(Math.abs(diff)); el.className = 'plan-diff negativo'; }
  } else {
    // Gastos/deudas: más real = rojo (se pasó)
    if (diff > 0) { el.textContent = '+' + fmt(diff); el.className = 'plan-diff negativo'; }
    else if (diff < 0) { el.textContent = '-' + fmt(Math.abs(diff)); el.className = 'plan-diff positivo'; }
    else { el.textContent = '✓ Exacto'; el.className = 'plan-diff neutro'; }
  }
}

// Auto-update differences when user types
document.addEventListener('input', (e) => {
  if (e.target.classList.contains('plan-input')) actualizarDiferencias();
});

// ---- GUARDAR PLANEADO ----
async function guardarPlaneado() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { alert('No hay sesión activa.'); window.location.href = 'login.html'; return; }

  const email = user.email;
  const mes   = parseInt(document.getElementById('month-select').value) + 1;
  const anio  = parseInt(document.getElementById('year-select').value);

  const datos = {
    email, mes, anio,
    plan_ingresos:   parseFloat(document.getElementById('p-ingresos')?.value)   || 0,
    plan_prestamos:  parseFloat(document.getElementById('p-prestamos')?.value)  || 0,
    plan_matricula:  parseFloat(document.getElementById('p-matricula')?.value)  || 0,
    plan_vivienda:   parseFloat(document.getElementById('p-vivienda')?.value)   || 0,
    plan_tarjeta:    parseFloat(document.getElementById('p-tarjeta')?.value)    || 0,
    plan_otra:       parseFloat(document.getElementById('p-otra')?.value)       || 0,
    plan_hogar:      parseFloat(document.getElementById('p-hogar')?.value)      || 0,
    plan_transp:     parseFloat(document.getElementById('p-transp')?.value)     || 0,
    plan_salud:      parseFloat(document.getElementById('p-salud')?.value)      || 0,
    plan_alimentos:  parseFloat(document.getElementById('p-alimentos')?.value)  || 0,
    plan_familia:    parseFloat(document.getElementById('p-familia')?.value)    || 0,
    plan_proteccion: parseFloat(document.getElementById('p-proteccion')?.value) || 0,
    plan_ahorros:    parseFloat(document.getElementById('p-ahorros')?.value)    || 0,
  };

  const { error } = await db.from('presupuesto_planeado')
    .upsert(datos, { onConflict: 'email,mes,anio' });

  if (error) {
    alert('Error al guardar: ' + error.message);
  } else {
    alert('¡Presupuesto planeado guardado!');
    actualizarDiferencias();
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

//Burger
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
