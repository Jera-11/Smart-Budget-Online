/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 26 de abril de 2026
Fecha de última edición: 26 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

let lineaChartInstance = null;

const MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MESES_LARGOS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                      'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

// ---- HELPERS ----
function fmt(num) { return '$' + (num || 0).toFixed(2); }
function fmtShort(num) {
  if (num === 0) return '—';
  if (num >= 1000) return '$' + (num / 1000).toFixed(1) + 'k';
  return '$' + num.toFixed(0);
}

async function fetchTotalMes(tabla, columna, email, mes, anio) {
  const { data, error } = await db.from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('year-select').value = now.getFullYear();
  cargarAnual();
});

function changeYear(direction) {
  const yearSelect = document.getElementById('year-select');
  let year = parseInt(yearSelect.value);
  year += direction;
  if (year < 2023) year = 2023;
  if (year > 2029) year = 2029;
  yearSelect.value = year;
  cargarAnual();
}

function onYearChange() { cargarAnual(); }

// ---- MAIN LOAD ----
async function cargarAnual() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const email = user.email;
  const anio  = parseInt(document.getElementById('year-select').value);

  document.getElementById('anual-sub').textContent = `Resumen completo del año ${anio}`;

  // Fetch all 12 months for each category in parallel
  const mesesNum = [1,2,3,4,5,6,7,8,9,10,11,12];

  const fetchAll = async (tabla, columna) =>
    Promise.all(mesesNum.map(m => fetchTotalMes(tabla, columna, email, m, anio)));

  const [
    ingresosArr, deudasArr, hogarArr, transpArr,
    saludArr, alimentosArr, familiaArr, proteccionArr, ahorrosArr
  ] = await Promise.all([
    fetchAll('ingresos',       'Total_ingresos'),
    fetchAll('deudas',         'Total_deudas'),
    fetchAll('hogar',          'Total_hogar'),
    fetchAll('transportacion', 'Total_transp'),
    fetchAll('salud',          'Total_salud'),
    fetchAll('alimentos',      'Total_alimentos'),
    fetchAll('familia',        'Total_familia'),
    fetchAll('proteccion',     'Total_protec'),
    fetchAll('ahorros',        'Total_ahorros'),
  ]);

  // Calculate gastos per month (sum of all expense categories)
  const gastosArr = mesesNum.map((_, i) =>
    hogarArr[i] + transpArr[i] + saludArr[i] + alimentosArr[i] +
    familiaArr[i] + proteccionArr[i] + ahorrosArr[i]
  );

  // Calculate disponible per month
  const disponibleArr = mesesNum.map((_, i) =>
    ingresosArr[i] - deudasArr[i] - gastosArr[i]
  );

  // Annual totals
  const sum = arr => arr.reduce((a, b) => a + b, 0);
  const totalIngresos   = sum(ingresosArr);
  const totalGastos     = sum(gastosArr);
  const totalDeudas     = sum(deudasArr);
  const totalDisponible = sum(disponibleArr);

  // ===== TARJETAS TOTALES =====
  document.getElementById('a-ingresos').textContent = fmt(totalIngresos);
  document.getElementById('a-gastos').textContent   = fmt(totalGastos);
  document.getElementById('a-deudas').textContent   = fmt(totalDeudas);

  const dispEl   = document.getElementById('a-disponible');
  const dispCard = document.getElementById('anual-disponible-card');
  dispCard.classList.remove('green', 'red', 'yellow');
  dispEl.classList.remove('green', 'red', 'yellow');

  if (totalDisponible > 0) {
    dispCard.classList.add('green'); dispEl.classList.add('green');
    dispEl.textContent = fmt(totalDisponible);
  } else if (totalDisponible < 0) {
    dispCard.classList.add('red'); dispEl.classList.add('red');
    dispEl.textContent = '-' + fmt(Math.abs(totalDisponible));
  } else {
    dispCard.classList.add('yellow'); dispEl.classList.add('yellow');
    dispEl.textContent = fmt(0);
  }

  // ===== GRÁFICA DE LÍNEA =====
  if (lineaChartInstance) { lineaChartInstance.destroy(); lineaChartInstance = null; }

  lineaChartInstance = new Chart(document.getElementById('lineaChart'), {
    type: 'line',
    data: {
      labels: MESES_CORTOS,
      datasets: [
        {
          label: 'Ingresos',
          data: ingresosArr,
          borderColor: '#2d6a4f',
          backgroundColor: 'rgba(45,106,79,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 7,
          borderWidth: 2.5,
        },
        {
          label: 'Gastos',
          data: gastosArr,
          borderColor: '#f4a261',
          backgroundColor: 'rgba(244,162,97,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 7,
          borderWidth: 2.5,
        },
        {
          label: 'Deudas',
          data: deudasArr,
          borderColor: '#c1121f',
          backgroundColor: 'rgba(193,18,31,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 7,
          borderWidth: 2.5,
        },
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: { font: { family: 'DM Sans', size: 12 }, padding: 16, boxWidth: 14 }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'DM Sans', size: 12 } }
        },
        y: {
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: {
            font: { family: 'DM Mono', size: 11 },
            callback: (val) => '$' + val.toLocaleString()
          }
        }
      }
    }
  });

  // ===== TABLA ANUAL =====
  const filas = [
    { label: '📈 Ingresos',  datos: ingresosArr,   clase: 'row-ingresos',   total: totalIngresos },
    { label: '💳 Deudas',    datos: deudasArr,      clase: 'row-deudas',     total: totalDeudas },
    { label: '🏠 Hogar',     datos: hogarArr,       clase: 'row-gastos',     total: sum(hogarArr) },
    { label: '🚗 Transp.',   datos: transpArr,      clase: 'row-gastos',     total: sum(transpArr) },
    { label: '🏥 Salud',     datos: saludArr,       clase: 'row-gastos',     total: sum(saludArr) },
    { label: '🛒 Alimentos', datos: alimentosArr,   clase: 'row-gastos',     total: sum(alimentosArr) },
    { label: '👨‍👩‍👧 Familia',  datos: familiaArr,    clase: 'row-gastos',     total: sum(familiaArr) },
    { label: '🛡️ Protección',datos: proteccionArr,  clase: 'row-gastos',     total: sum(proteccionArr) },
    { label: '💰 Ahorros',   datos: ahorrosArr,     clase: 'row-gastos',     total: sum(ahorrosArr) },
    { label: '💸 Total Gastos', datos: gastosArr,   clase: 'row-gastos',     total: totalGastos },
    { label: '💵 Disponible',datos: disponibleArr,  clase: 'row-disponible', total: totalDisponible },
  ];

  const tbody = document.getElementById('tabla-body');
  tbody.innerHTML = '';

  filas.forEach(fila => {
    const tr = document.createElement('tr');
    tr.classList.add(fila.clase);

    let html = `<td>${fila.label}</td>`;
    fila.datos.forEach(val => {
      const esCero = val === 0;
      const texto  = fila.clase === 'row-disponible'
        ? (val < 0 ? '-' + fmt(Math.abs(val)) : fmt(val))
        : (esCero ? '—' : fmtShort(val));
      html += `<td class="${esCero ? 'cero' : ''}" title="${fmt(val)}">${texto}</td>`;
    });

    // Total column
    const totalTexto = fila.clase === 'row-disponible'
      ? (fila.total < 0 ? '-' + fmt(Math.abs(fila.total)) : fmt(fila.total))
      : fmt(fila.total);

    html += `<td>${totalTexto}</td>`;
    tr.innerHTML = html;

    // Color disponible row dynamically
    if (fila.clase === 'row-disponible') {
      tr.querySelectorAll('td:not(:first-child)').forEach((td, i) => {
        const val = i < 12 ? fila.datos[i] : fila.total;
        td.style.color = val > 0 ? 'var(--accent-green)' : val < 0 ? 'var(--accent-red)' : 'var(--text-muted)';
      });
    }

    tbody.appendChild(tr);
  });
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
