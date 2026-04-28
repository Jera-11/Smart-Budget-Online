/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 25 de abril de 2026
Fecha de última edición: 26 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// Chart instances (kept to destroy before re-rendering)
let donaChartInstance   = null;
let barrasChartInstance = null;

// ---- HELPERS ----
function fmt(num) { return '$' + (num || 0).toFixed(2); }

async function fetchTotal(tabla, columna, email, mes, anio) {
  const { data, error } = await db.from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// ---- DATE SELECTOR ----
window.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  document.getElementById('month-select').value = now.getMonth();
  document.getElementById('year-select').value  = now.getFullYear();
  cargarDashboard();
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
  cargarDashboard();
}

function onDateChange() { cargarDashboard(); }

// ---- MAIN LOAD ----
async function cargarDashboard() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const email = user.email;
  const mes   = parseInt(document.getElementById('month-select').value) + 1;
  const anio  = parseInt(document.getElementById('year-select').value);

  // Greeting
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('dash-greeting').textContent = `${saludo}, ${email.split('@')[0]} 👋`;

  // Fetch all totals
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

  const totalGastos = totalHogar + totalTransp + totalSalud +
                      totalAlimentos + totalFamilia + totalProteccion + totalAhorros;
  const disponible  = totalIngresos - totalDeudas - totalGastos;

  // ===== SECCIÓN 1: SUMMARY CARDS =====
  document.getElementById('d-ingresos').textContent = fmt(totalIngresos);
  document.getElementById('d-gastos').textContent   = fmt(totalGastos);
  document.getElementById('d-deudas').textContent   = fmt(totalDeudas);

  const dispEl   = document.getElementById('d-disponible');
  const dispCard = document.getElementById('disponible-card');
  dispCard.classList.remove('green', 'red', 'yellow');
  dispEl.classList.remove('green', 'red', 'yellow');

  if (disponible > 0) {
    dispCard.classList.add('green'); dispEl.classList.add('green');
    dispEl.textContent = fmt(disponible);
  } else if (disponible < 0) {
    dispCard.classList.add('red'); dispEl.classList.add('red');
    dispEl.textContent = '-' + fmt(Math.abs(disponible));
  } else {
    dispCard.classList.add('yellow'); dispEl.classList.add('yellow');
    dispEl.textContent = fmt(0);
  }

  // ===== SECCIÓN 2: GRÁFICAS =====
  const categoriasDona = [
    { nombre: 'Hogar',       valor: totalHogar },
    { nombre: 'Transp.',     valor: totalTransp },
    { nombre: 'Salud',       valor: totalSalud },
    { nombre: 'Alimentos',   valor: totalAlimentos },
    { nombre: 'Familia',     valor: totalFamilia },
    { nombre: 'Protección',  valor: totalProteccion },
    { nombre: 'Ahorros',     valor: totalAhorros },
    { nombre: 'Deudas',      valor: totalDeudas },
  ].filter(c => c.valor > 0);

  // Destroy previous charts if they exist
  if (donaChartInstance)   { donaChartInstance.destroy();   donaChartInstance = null; }
  if (barrasChartInstance) { barrasChartInstance.destroy(); barrasChartInstance = null; }

  // Dona chart
  const donaCanvas = document.getElementById('donaChart');
  const donaEmpty  = document.getElementById('dona-empty');

  if (categoriasDona.length === 0) {
    donaCanvas.style.display = 'none';
    donaEmpty.style.display  = 'block';
  } else {
    donaCanvas.style.display = 'block';
    donaEmpty.style.display  = 'none';

    const colores = [
      '#2d6a4f', '#c1121f', '#f4a261', '#4361ee',
      '#7209b7', '#3a0ca3', '#f72585', '#4cc9f0'
    ];

    donaChartInstance = new Chart(donaCanvas, {
      type: 'doughnut',
      data: {
        labels: categoriasDona.map(c => c.nombre),
        datasets: [{
          data: categoriasDona.map(c => c.valor),
          backgroundColor: colores.slice(0, categoriasDona.length),
          borderWidth: 2,
          borderColor: '#ffffff',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'DM Sans', size: 11 },
              padding: 10,
              boxWidth: 12,
            }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${fmt(ctx.raw)}`
            }
          }
        }
      }
    });
  }

  // Barras chart
  const barrasCanvas = document.getElementById('barrasChart');
  barrasChartInstance = new Chart(barrasCanvas, {
    type: 'bar',
    data: {
      labels: ['Ingresos', 'Gastos', 'Deudas'],
      datasets: [{
        label: 'Monto',
        data: [totalIngresos, totalGastos, totalDeudas],
        backgroundColor: ['#2d6a4f', '#f4a261', '#c1121f'],
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${fmt(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'DM Sans', size: 12 } }
        },
        y: {
          grid: { color: 'rgba(0,0,0,0.06)' },
          ticks: {
            font: { family: 'DM Mono', size: 11 },
            callback: (val) => '$' + val.toLocaleString()
          }
        }
      }
    }
  });

  // ===== SECCIÓN 3: PROGRESS BARS =====
  const { data: planData } = await db.from('presupuesto_planeado').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();

  const categorias = [
    { nombre: 'Gastos del Hogar', icono: '🏠', real: totalHogar,      plan: planData?.plan_hogar      ?? 0 },
    { nombre: 'Transportación',   icono: '🚗', real: totalTransp,     plan: planData?.plan_transp     ?? 0 },
    { nombre: 'Salud',            icono: '🏥', real: totalSalud,      plan: planData?.plan_salud      ?? 0 },
    { nombre: 'Alimentos',        icono: '🛒', real: totalAlimentos,  plan: planData?.plan_alimentos  ?? 0 },
    { nombre: 'Familia',          icono: '👨‍👩‍👧', real: totalFamilia,   plan: planData?.plan_familia    ?? 0 },
    { nombre: 'Protección',       icono: '🛡️', real: totalProteccion, plan: planData?.plan_proteccion ?? 0 },
    { nombre: 'Ahorros',          icono: '💰', real: totalAhorros,    plan: planData?.plan_ahorros    ?? 0 },
    { nombre: 'Deudas',           icono: '💳', real: totalDeudas,     plan: planData?.plan_deudas     ?? 0 },
  ];

  const progressList = document.getElementById('progress-list');
  progressList.innerHTML = '';

  categorias.forEach(cat => {
    const pct      = cat.plan > 0 ? Math.min((cat.real / cat.plan) * 100, 100) : 0;
    const barClass = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : '';
    const div = document.createElement('div');
    div.classList.add('progress-item');
    div.innerHTML = `
      <div class="progress-header">
        <div class="progress-name">${cat.icono} ${cat.nombre}</div>
        <div class="progress-amounts">
          <span class="real-amount">${fmt(cat.real)}</span>
          ${cat.plan > 0 ? ` / <span>${fmt(cat.plan)}</span>` : ''}
        </div>
      </div>
      ${cat.plan > 0
        ? `<div class="progress-bar-bg"><div class="progress-bar-fill ${barClass}" style="width:${pct}%"></div></div>`
        : `<div class="progress-no-plan">Sin presupuesto planeado — <a href="calcular.html" style="color:var(--accent-yellow);">Añadir</a></div>`
      }
    `;
    progressList.appendChild(div);
  });

  // ===== SECCIÓN 4: ACTIVIDAD RECIENTE =====
  const activityItems = [
    { nombre: 'Ingresos',         icono: '📈', total: totalIngresos,   tipo: 'ingreso', href: 'ingresos.html' },
    { nombre: 'Deudas',           icono: '💳', total: totalDeudas,     tipo: 'gasto',   href: 'deudas.html' },
    { nombre: 'Gastos del Hogar', icono: '🏠', total: totalHogar,      tipo: 'gasto',   href: 'gastos_hogar.html' },
    { nombre: 'Transportación',   icono: '🚗', total: totalTransp,     tipo: 'gasto',   href: 'transportacion.html' },
    { nombre: 'Salud',            icono: '🏥', total: totalSalud,      tipo: 'gasto',   href: 'salud.html' },
    { nombre: 'Alimentos',        icono: '🛒', total: totalAlimentos,  tipo: 'gasto',   href: 'alimentos.html' },
    { nombre: 'Familia',          icono: '👨‍👩‍👧', total: totalFamilia,   tipo: 'gasto',   href: 'familia.html' },
    { nombre: 'Protección',       icono: '🛡️', total: totalProteccion, tipo: 'gasto',   href: 'proteccion.html' },
    { nombre: 'Ahorros',          icono: '💰', total: totalAhorros,    tipo: 'ingreso', href: 'ahorros.html' },
  ].filter(item => item.total > 0)
   .sort((a, b) => b.total - a.total)
   .slice(0, 5);

  const activityList = document.getElementById('activity-list');
  activityList.innerHTML = '';

  if (activityItems.length === 0) {
    activityList.innerHTML = '<div class="activity-empty">No hay actividad registrada este mes.</div>';
  } else {
    activityItems.forEach(item => {
      const div = document.createElement('div');
      div.classList.add('activity-item');
      div.onclick = () => window.location.href = item.href;
      div.innerHTML = `
        <div class="activity-left">
          <div class="activity-icon">${item.icono}</div>
          <div>
            <div class="activity-name">${item.nombre}</div>
            <div class="activity-sub">Click para editar</div>
          </div>
        </div>
        <div class="activity-amount ${item.tipo === 'ingreso' ? 'ingreso' : ''}">${fmt(item.total)}</div>
      `;
      activityList.appendChild(div);
    });
  }

  // ===== SECCIÓN 5: COMPARACIÓN MES ANTERIOR =====
  let mesPrev = mes - 1;
  let anioPrev = anio;
  if (mesPrev === 0) { mesPrev = 12; anioPrev -= 1; }

  const [prevIngresos, prevDeudas, prevHogar, prevTransp,
         prevSalud, prevAlimentos, prevFamilia, prevProteccion, prevAhorros
  ] = await Promise.all([
    fetchTotal('ingresos',       'Total_ingresos', email, mesPrev, anioPrev),
    fetchTotal('deudas',         'Total_deudas',   email, mesPrev, anioPrev),
    fetchTotal('hogar',          'Total_hogar',    email, mesPrev, anioPrev),
    fetchTotal('transportacion', 'Total_transp',   email, mesPrev, anioPrev),
    fetchTotal('salud',          'Total_salud',    email, mesPrev, anioPrev),
    fetchTotal('alimentos',      'Total_alimentos',email, mesPrev, anioPrev),
    fetchTotal('familia',        'Total_familia',  email, mesPrev, anioPrev),
    fetchTotal('proteccion',     'Total_protec',   email, mesPrev, anioPrev),
    fetchTotal('ahorros',        'Total_ahorros',  email, mesPrev, anioPrev),
  ]);

  const prevGastos = prevHogar + prevTransp + prevSalud + prevAlimentos +
                     prevFamilia + prevProteccion + prevAhorros;

  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                 'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

  const comparaciones = [
    { label: 'Ingresos', actual: totalIngresos, prev: prevIngresos, positivo: true },
    { label: 'Gastos',   actual: totalGastos,   prev: prevGastos,   positivo: false },
    { label: 'Deudas',   actual: totalDeudas,   prev: prevDeudas,   positivo: false },
  ];

  const compGrid = document.getElementById('comparison-grid');
  compGrid.innerHTML = '';

  comparaciones.forEach(comp => {
    const diff    = comp.actual - comp.prev;
    const diffPct = comp.prev > 0 ? ((diff / comp.prev) * 100).toFixed(1) : null;
    const mejor   = comp.positivo ? diff >= 0 : diff <= 0;
    const diffClass = diff === 0 ? 'diff-yellow' : mejor ? 'diff-green' : 'diff-red';
    const arrow   = diff > 0 ? '↑' : diff < 0 ? '↓' : '—';

    const div = document.createElement('div');
    div.classList.add('comparison-card');
    div.innerHTML = `
      <div class="comparison-label">${comp.label}</div>
      <div class="comparison-row">
        <span>${meses[mes - 1]}</span>
        <span>${fmt(comp.actual)}</span>
      </div>
      <div class="comparison-row">
        <span>${meses[mesPrev - 1]}</span>
        <span>${fmt(comp.prev)}</span>
      </div>
      <div class="comparison-diff">
        <span>Diferencia</span>
        <span class="${diffClass}">${arrow} ${fmt(Math.abs(diff))}${diffPct ? ` (${diffPct}%)` : ''}</span>
      </div>
    `;
    compGrid.appendChild(div);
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
