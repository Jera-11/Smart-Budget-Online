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

// ---- BURGER ----
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- PDF EXPORT ----
async function exportarPDF() {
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
  y = checkPage(y, 40);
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

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFillColor(...navy);
    doc.rect(0, 285, 210, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Exportado el ${new Date().toLocaleDateString('es-PR')} — Pág. ${p} de ${pageCount}`,
      14, 292
    );
    doc.setFont('helvetica', 'bold');
    doc.text('smart-budget-online.vercel.app', 196, 292, { align: 'right' });
  }

  doc.save(`dashboard_${meses[mes]}_${anio}.pdf`);
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
