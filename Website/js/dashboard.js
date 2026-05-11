/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 25 de abril de 2026
Fecha de última edición: 8 de mayo de 2026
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

// Strips emoji so jsPDF doesn't render garbage characters
function stripEmoji(str) {
  return str
    .replace(/[\u{1F000}-\u{1FFFF}|\u{2600}-\u{26FF}|\u{2700}-\u{27BF}|\u{FE00}-\u{FE0F}|\u{1F900}-\u{1F9FF}]/gu, '')
    .replace(/\u200D/g, '')  // remove zero-width joiners
    .replace(/\uFE0F/g, '')  // remove variation selectors
    .trim();
}

async function fetchTotal(tabla, columna, email, mes, anio) {
  const { data, error } = await db.from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// Flag — only true during PDF export so dark mode is not affected
let exportingPDF = false;

// White background plugin for Chart.js — only applies during PDF export
const whiteBgPlugin = {
  id: 'whiteBg',
  beforeDraw: (chart) => {
    if (!exportingPDF) return;
    const ctx = chart.canvas.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.restore();
  }
};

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

// ---- HELPER: sum otros_gastos items (avoids schema cache issues) ----
async function fetchOtrosGastosTotal(email, mes, anio) {
  const { data } = await db.from('gastos_otros_items')
    .select('monto').eq('email', email).eq('mes', mes).eq('anio', anio);
  return (data || []).reduce((s, r) => s + (parseFloat(r.monto) || 0), 0);
}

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
    totalSalud, totalAlimentos, totalFamilia, totalProteccion, totalAhorros,
    totalOtrosGastos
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
    fetchOtrosGastosTotal(email, mes, anio),
  ]);

  const totalGastos = totalHogar + totalTransp + totalSalud +
                      totalAlimentos + totalFamilia + totalProteccion + totalAhorros + totalOtrosGastos;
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
    { nombre: 'Otros Gastos', valor: totalOtrosGastos },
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
      },
      plugins: [whiteBgPlugin]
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
    },
    plugins: [whiteBgPlugin]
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
    { nombre: 'Protección',       icono: '🛡️', real: totalProteccion,   plan: planData?.plan_proteccion   ?? 0 },
    { nombre: 'Otros Gastos',     icono: '📦', real: totalOtrosGastos, plan: planData?.plan_otros_gastos ?? 0 },
    { nombre: 'Ahorros',          icono: '💰', real: totalAhorros,      plan: planData?.plan_ahorros      ?? 0 },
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
    { nombre: 'Protección',       icono: '🛡️', total: totalProteccion,   tipo: 'gasto',   href: 'proteccion.html' },
    { nombre: 'Otros Gastos',     icono: '📦', total: totalOtrosGastos, tipo: 'gasto',   href: 'otros_gastos.html' },
    { nombre: 'Ahorros',          icono: '💰', total: totalAhorros,      tipo: 'ingreso', href: 'ahorros.html' },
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
         prevSalud, prevAlimentos, prevFamilia, prevProteccion, prevAhorros,
         prevOtrosGastos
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
    fetchOtrosGastosTotal(email, mesPrev, anioPrev),
  ]);

  const prevGastos = prevHogar + prevTransp + prevSalud + prevAlimentos +
                     prevFamilia + prevProteccion + prevAhorros + prevOtrosGastos;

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

// ---- BURGER ----
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- BUTTON LOADING STATE ----
function setButtonLoading(btn, loading) {
  if (loading) {
    btn.dataset.original = btn.textContent;
    btn.textContent = 'Generando...';
    btn.disabled = true;
    btn.style.opacity = '0.7';
  } else {
    btn.textContent = btn.dataset.original || btn.textContent;
    btn.disabled = false;
    btn.style.opacity = '';
  }
}

// ---- PDF EXPORT — public entry points ----
async function exportarPDF(btn) {
  setButtonLoading(btn, true);
  try { await _generarPDF(false); }
  finally { setButtonLoading(btn, false); }
}

async function exportarPDFConAnual(btn) {
  setButtonLoading(btn, true);
  try { await _generarPDF(true); }
  finally { setButtonLoading(btn, false); }
}

// ---- PDF EXPORT — generator ----
async function _generarPDF(includeAnual) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const mes = parseInt(document.getElementById('month-select').value);
  const anio = document.getElementById('year-select').value;
  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                 'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

  const navy  = [26, 26, 46];
  const gold  = [244, 162, 97];
  const green = [45, 106, 79];
  const red   = [193, 18, 31];
  const gray  = [107, 114, 128];

  function fmtShort(num) {
    if (num === 0) return '-';
    if (num >= 1000) return '$' + (num / 1000).toFixed(1) + 'k';
    return '$' + num.toFixed(0);
  }

  // Adds a new page if content is close to the bottom, returns new y
  function checkPage(y, needed = 20) {
    if (y + needed > 275) {
      doc.addPage();
      doc.setFillColor(...navy);
      doc.rect(0, 0, 210, 12, 'F');
      if (logoDataUrl) doc.addImage(logoDataUrl, 'PNG', 2, 1, 10, 10);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(`SmartBudget Online — Dashboard ${meses[mes]} ${anio}`, 105, 8, { align: 'center' });
      return 20;
    }
    return y;
  }

  // SVG inlined as data URL — avoids canvas taint from file:// loading
  const logoDataUrl = await new Promise((resolve) => {
    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <rect width="100" height="100" rx="20" fill="%231a1a2e"/>
      <rect x="11" y="58" width="19" height="28" rx="3" fill="%23f4a261" opacity="0.5"/>
      <rect x="35" y="40" width="19" height="46" rx="3" fill="%23f4a261" opacity="0.75"/>
      <rect x="59" y="21" width="19" height="65" rx="3" fill="%23f4a261"/>
      <text x="20" y="77" font-family="monospace" font-size="11" font-weight="700" fill="%231a1a2e" text-anchor="middle">S</text>
      <text x="44" y="66" font-family="monospace" font-size="11" font-weight="700" fill="%231a1a2e" text-anchor="middle">B</text>
      <text x="68" y="54" font-family="monospace" font-size="11" font-weight="700" fill="%231a1a2e" text-anchor="middle">O</text>
      <line x1="20" y1="58" x2="76" y2="15" stroke="%23dc7a10" stroke-width="2.5" stroke-linecap="round"/>
      <polyline points="72,23 76,15 67,17" fill="none" stroke="%23dc7a10" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="88" y="30" font-family="monospace" font-size="16" font-weight="700" fill="%23f4a261" opacity="0.35" text-anchor="middle">$</text>
    </svg>`;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 64; canvas.height = 64;
      canvas.getContext('2d').drawImage(img, 0, 0, 64, 64);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml,' + svgStr;
  });

  // Header bar
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 20, 'F');
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 4, 2, 16, 16);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('SmartBudget Online', 23, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Dashboard — ${meses[mes]} ${anio}`, 196, 13, { align: 'right' });

  // Summary cards
  let y = 32;
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMEN DEL MES', 14, y);
  y += 6;

  const cards = [
    { label: 'Ingresos',   id: 'd-ingresos',   color: green },
    { label: 'Gastos',     id: 'd-gastos',     color: red },
    { label: 'Deudas',     id: 'd-deudas',     color: red },
    { label: 'Disponible', id: 'd-disponible', color: navy },
  ];

  cards.forEach((card, i) => {
    const x = 14 + i * 47;
    doc.setFillColor(248, 248, 245);
    doc.roundedRect(x, y, 43, 18, 2, 2, 'F');
    doc.setFontSize(7);
    doc.setTextColor(...gray);
    doc.setFont('helvetica', 'bold');
    doc.text(card.label.toUpperCase(), x + 4, y + 6);
    doc.setFontSize(11);
    doc.setTextColor(...card.color);
    doc.setFont('helvetica', 'bold');
    doc.text(document.getElementById(card.id).textContent, x + 4, y + 14);
  });

  y += 26;

  // Charts — set flag so whiteBgPlugin fires, then clear it
  y = checkPage(y, 75);
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('VISUALIZACIÓN', 14, y);
  y += 4;

  const donaCanvas = document.getElementById('donaChart');
  const barrasCanvas = document.getElementById('barrasChart');

  exportingPDF = true;
  if (donaCanvas && donaCanvas.style.display !== 'none') {
    donaChartInstance?.update();
    doc.addImage(donaCanvas.toDataURL('image/png'), 'PNG', 14, y, 88, 62);
  }
  if (barrasCanvas) {
    barrasChartInstance?.update();
    doc.addImage(barrasCanvas.toDataURL('image/png'), 'PNG', 106, y, 90, 62);
  }
  exportingPDF = false;
  // Redraw charts without white bg so dark mode is restored
  donaChartInstance?.update();
  barrasChartInstance?.update();
  y += 68;

  // Progress bars
  y = checkPage(y, 20);
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('PROGRESO POR CATEGORÍA', 14, y);
  y += 6;

  document.querySelectorAll('.progress-item').forEach(item => {
    y = checkPage(y, 20);
    const name    = stripEmoji(item.querySelector('.progress-name')?.textContent || '');
    const amounts = item.querySelector('.progress-amounts')?.textContent?.trim() || '';
    const fill    = item.querySelector('.progress-bar-fill');
    const pct     = fill ? parseFloat(fill.style.width) || 0 : 0;

    doc.setFillColor(245, 245, 240);
    doc.rect(14, y, 182, 10, 'F');
    doc.setFontSize(8);
    doc.setTextColor(...navy);
    doc.setFont('helvetica', 'normal');
    doc.text(name, 16, y + 7);
    doc.setTextColor(...gray);
    doc.text(amounts, 196, y + 7, { align: 'right' });

    doc.setFillColor(229, 229, 224);
    doc.roundedRect(14, y + 11, 182, 2.5, 1, 1, 'F');
    if (pct > 0) {
      const barColor = pct >= 100 ? red : pct >= 80 ? [244, 162, 97] : green;
      doc.setFillColor(...barColor);
      doc.roundedRect(14, y + 11, 182 * (pct / 100), 2.5, 1, 1, 'F');
    }
    y += 16;
  });

  y += 4;

  // Comparison
  y = checkPage(y, 55);
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('COMPARACIÓN CON EL MES ANTERIOR', 14, y);
  y += 6;

  document.querySelectorAll('.comparison-card').forEach((card, i) => {
    const x = 14 + i * 63;
    doc.setFillColor(248, 248, 245);
    doc.roundedRect(x, y, 59, 28, 2, 2, 'F');
    const rows = card.querySelectorAll('.comparison-row');
    const diff = card.querySelector('.comparison-diff');
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...gray);
    doc.text(card.querySelector('.comparison-label')?.textContent || '', x + 3, y + 6);
    rows.forEach((row, ri) => {
      const spans = row.querySelectorAll('span');
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...navy);
      doc.text(spans[0]?.textContent || '', x + 3, y + 12 + ri * 6);
      doc.text(spans[1]?.textContent || '', x + 56, y + 12 + ri * 6, { align: 'right' });
    });
    if (diff) {
      const spans = diff.querySelectorAll('span');
      // Replace unicode arrows with ASCII — helvetica can't render them
      const txt = (spans[1]?.textContent || '')
        .replace('↑', '+')
        .replace('↓', '-')
        .replace('—', '=');
      const isGreen = spans[1]?.classList.contains('diff-green');
      const isRed   = spans[1]?.classList.contains('diff-red');
      // "Diferencia" label
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...gray);
      doc.text('Diferencia', x + 3, y + 25);
      // Diff value
      doc.setFont('helvetica', 'bold');
      const diffColor = isGreen ? green : isRed ? red : gold;
      doc.setTextColor(...diffColor);
      doc.text(txt, x + 56, y + 25, { align: 'right' });
    }
  });

  // ===== ANNUAL PAGES (landscape) =====
  if (includeAnual) {
    const { data: { user } } = await db.auth.getUser();
    const email   = user.email;
    const anioNum = parseInt(anio);
    const mesesNum   = [1,2,3,4,5,6,7,8,9,10,11,12];
    const MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

    const fetchAll = async (tabla, columna) =>
      Promise.all(mesesNum.map(m => fetchTotal(tabla, columna, email, m, anioNum)));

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

    // Fetch otros gastos month by month via items sum
    const otrosGastosArr = await Promise.all(
      mesesNum.map(m => fetchOtrosGastosTotal(email, m, anioNum))
    );

    const gastosArr     = mesesNum.map((_, i) =>
      hogarArr[i] + transpArr[i] + saludArr[i] + alimentosArr[i] +
      familiaArr[i] + proteccionArr[i] + ahorrosArr[i] + otrosGastosArr[i]
    );
    const disponibleArr = mesesNum.map((_, i) =>
      ingresosArr[i] - deudasArr[i] - gastosArr[i]
    );
    const sumArr = arr => arr.reduce((a, b) => a + b, 0);
    const totalIngresos   = sumArr(ingresosArr);
    const totalGastos     = sumArr(gastosArr);
    const totalDeudas     = sumArr(deudasArr);
    const totalDisponible = sumArr(disponibleArr);

    // Portrait header helper for annual pages
    const PW = 210;
    function drawAnualHeader(title) {
      doc.setFillColor(...navy);
      doc.rect(0, 0, PW, 20, 'F');
      if (logoDataUrl) doc.addImage(logoDataUrl, 'PNG', 4, 2, 16, 16);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('SmartBudget Online', 23, 13);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(title, PW - 14, 13, { align: 'right' });
    }

    // --- Annual page 1: summary cards (2x2) + line chart ---
    doc.addPage();
    drawAnualHeader(`Resumen Anual ${anio}`);

    let ay = 32;
    doc.setTextColor(...gray);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('TOTALES DEL AÑO', 14, ay);
    ay += 6;

    const anualCards = [
      { label: 'Ingresos Totales', val: fmt(totalIngresos),  color: green },
      { label: 'Gastos Totales',   val: fmt(totalGastos),    color: red },
      { label: 'Deudas Totales',   val: fmt(totalDeudas),    color: red },
      { label: 'Disponible Total',
        val: totalDisponible >= 0 ? fmt(totalDisponible) : '-' + fmt(Math.abs(totalDisponible)),
        color: totalDisponible > 0 ? green : totalDisponible < 0 ? red : gray },
    ];

    anualCards.forEach((card, i) => {
      const col  = i % 2;
      const row  = Math.floor(i / 2);
      const x    = 14 + col * 92;
      const cardY = ay + row * 24;
      doc.setFillColor(248, 248, 245);
      doc.roundedRect(x, cardY, 88, 18, 2, 2, 'F');
      doc.setFontSize(7);
      doc.setTextColor(...gray);
      doc.setFont('helvetica', 'bold');
      doc.text(card.label.toUpperCase(), x + 4, cardY + 6);
      doc.setFontSize(11);
      doc.setTextColor(...card.color);
      doc.setFont('helvetica', 'bold');
      doc.text(card.val, x + 4, cardY + 14);
    });

    ay += 54;
    doc.setTextColor(...gray);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('TENDENCIA MENSUAL', 14, ay);
    ay += 4;

    // Render line chart offscreen
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 900; offCanvas.height = 400;
    offCanvas.style.position = 'absolute';
    offCanvas.style.left = '-9999px';
    document.body.appendChild(offCanvas);

    const tempChart = new Chart(offCanvas, {
      type: 'line',
      data: {
        labels: MESES_CORTOS,
        datasets: [
          { label: 'Ingresos', data: ingresosArr, borderColor: '#2d6a4f', backgroundColor: 'rgba(45,106,79,0.08)', tension: 0.4, fill: true, pointRadius: 4, borderWidth: 2.5 },
          { label: 'Gastos',   data: gastosArr,   borderColor: '#f4a261', backgroundColor: 'rgba(244,162,97,0.08)', tension: 0.4, fill: true, pointRadius: 4, borderWidth: 2.5 },
          { label: 'Deudas',   data: deudasArr,   borderColor: '#c1121f', backgroundColor: 'rgba(193,18,31,0.08)', tension: 0.4, fill: true, pointRadius: 4, borderWidth: 2.5 },
        ]
      },
      options: {
        responsive: false, animation: false,
        plugins: { legend: { position: 'top', labels: { font: { size: 14 }, padding: 16, boxWidth: 14 } } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 13 } } },
          y: { ticks: { callback: (v) => '$' + v.toLocaleString(), font: { size: 12 } } }
        }
      },
      plugins: [{ id: 'whiteBgOff', beforeDraw: (chart) => {
        const ctx = chart.canvas.getContext('2d');
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
      }}]
    });

    await new Promise(r => setTimeout(r, 200));
    doc.addImage(offCanvas.toDataURL('image/png'), 'PNG', 14, ay, 182, 110);
    tempChart.destroy();
    document.body.removeChild(offCanvas);

    // Build rows array once, reused by both half-tables
    const filas = [
      { label: 'Ingresos',     datos: ingresosArr,   clase: 'ingresos',   total: totalIngresos },
      { label: 'Deudas',       datos: deudasArr,      clase: 'deudas',     total: totalDeudas },
      { label: 'Hogar',        datos: hogarArr,       clase: 'gastos',     total: sumArr(hogarArr) },
      { label: 'Transp.',      datos: transpArr,      clase: 'gastos',     total: sumArr(transpArr) },
      { label: 'Salud',        datos: saludArr,       clase: 'gastos',     total: sumArr(saludArr) },
      { label: 'Alimentos',    datos: alimentosArr,   clase: 'gastos',     total: sumArr(alimentosArr) },
      { label: 'Familia',      datos: familiaArr,     clase: 'gastos',     total: sumArr(familiaArr) },
      { label: 'Proteccion',   datos: proteccionArr,  clase: 'gastos',     total: sumArr(proteccionArr) },
      { label: 'Otros Gastos', datos: otrosGastosArr, clase: 'gastos',     total: sumArr(otrosGastosArr) },
      { label: 'Ahorros',      datos: ahorrosArr,     clase: 'gastos',     total: sumArr(ahorrosArr) },
      { label: 'Total Gastos', datos: gastosArr,      clase: 'gastos',     total: totalGastos },
      { label: 'Disponible',   datos: disponibleArr,  clase: 'disponible', total: totalDisponible },
    ];

    // Draw a half-year portrait table
    function drawHalfTable(colStart, colEnd, showTotal, pageTitle) {
      doc.addPage();
      drawAnualHeader(pageTitle);
      let ty = 32;
      doc.setTextColor(...gray);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.text('DETALLE POR MES', 14, ty);
      ty += 5;

      const numCols = colEnd - colStart + 1;
      const usable  = 182;
      const colCat  = 42;
      const colMes  = showTotal ? 19 : 23;
      const colTot  = showTotal ? (usable - colCat - numCols * colMes) : 0;
      const tableX  = 14;

      // Header row
      doc.setFillColor(...navy);
      doc.rect(tableX, ty, usable, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'bold');
      doc.text('CATEGORÍA', tableX + 2, ty + 5.5);
      for (let i = colStart; i <= colEnd; i++) {
        const x = tableX + colCat + (i - colStart) * colMes;
        doc.text(MESES_CORTOS[i].toUpperCase(), x + colMes / 2, ty + 5.5, { align: 'center' });
      }
      if (showTotal) {
        const tx = tableX + colCat + numCols * colMes;
        doc.text('TOTAL', tx + colTot / 2, ty + 5.5, { align: 'center' });
      }
      ty += 8;

      filas.forEach((fila, rowIdx) => {
        const isDisp = fila.clase === 'disponible';
        const isIng  = fila.clase === 'ingresos';
        const isTot  = fila.label === 'Total Gastos';

        if (rowIdx % 2 === 0 || isDisp) {
          doc.setFillColor(isDisp ? 240 : 248, isDisp ? 240 : 248, isDisp ? 235 : 245);
          doc.rect(tableX, ty, usable, 7.5, 'F');
        }

        doc.setFontSize(6.5);
        doc.setFont('helvetica', isDisp || isTot ? 'bold' : 'normal');
        doc.setTextColor(...navy);
        doc.text(fila.label, tableX + 2, ty + 5.2);

        for (let i = colStart; i <= colEnd; i++) {
          const val = fila.datos[i];
          const x   = tableX + colCat + (i - colStart) * colMes;
          const txt = val === 0 ? '-' : fmtShort(val);
          let color;
          if (isDisp)     color = val > 0 ? green : val < 0 ? red : gray;
          else if (isIng) color = val === 0 ? [200,200,200] : green;
          else            color = val === 0 ? [200,200,200] : red;
          doc.setTextColor(...color);
          doc.setFont('helvetica', 'normal');
          doc.text(txt, x + colMes / 2, ty + 5.2, { align: 'center' });
        }

        if (showTotal) {
          const tx = tableX + colCat + numCols * colMes;
          const totalTxt = isDisp
            ? (fila.total < 0 ? '-' + fmt(Math.abs(fila.total)) : fmt(fila.total))
            : fmt(fila.total);
          let totalColor;
          if (isDisp)     totalColor = fila.total > 0 ? green : fila.total < 0 ? red : gray;
          else if (isIng) totalColor = green;
          else            totalColor = red;
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...totalColor);
          doc.text(totalTxt, tx + colTot / 2, ty + 5.2, { align: 'center' });
        }

        doc.setDrawColor(229, 229, 224);
        doc.line(tableX, ty + 7.5, tableX + usable, ty + 7.5);
        ty += 7.5;
      });
    }

    drawHalfTable(0, 5, false, `Detalle Ene–Jun ${anio}`);
    drawHalfTable(6, 11, true,  `Detalle Jul–Dic ${anio} + Total`);
  } // end if (includeAnual)

  // ===== FOOTERS on all pages =====
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFillColor(...navy);
    doc.rect(0, ph - 12, pw, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Exportado el ${new Date().toLocaleDateString('es-PR')} — Pág. ${p} de ${pageCount}`,
      14, ph - 5
    );
    doc.setFont('helvetica', 'bold');
    doc.text('smart-budget-online.vercel.app', pw - 14, ph - 5, { align: 'right' });
  }

  const filename = includeAnual
    ? `dashboard_y_anual_${meses[mes]}_${anio}.pdf`
    : `dashboard_${meses[mes]}_${anio}.pdf`;

  doc.save(filename);
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
