/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 26 de abril de 2026
Fecha de última edición: 8 de mayo de 2026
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
  if (num === 0) return '-';
  if (num >= 1000) return '$' + (num / 1000).toFixed(1) + 'k';
  return '$' + num.toFixed(0);
}

function stripEmoji(str) {
  return str
    .replace(/[\u{1F000}-\u{1FFFF}|\u{2600}-\u{26FF}|\u{2700}-\u{27BF}|\u{FE00}-\u{FE0F}|\u{1F900}-\u{1F9FF}]/gu, '')
    .replace(/\u200D/g, '')  // remove zero-width joiners
    .replace(/\uFE0F/g, '')  // remove variation selectors
    .trim();
}

async function fetchTotalMes(tabla, columna, email, mes, anio) {
  const { data, error } = await db.from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// White background plugin — only fires during PDF export
let exportingPDF = false;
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

// ---- HELPER: sum otros_gastos items ----
async function fetchOtrosGastosTotal(email, mes, anio) {
  const { data } = await db.from('gastos_otros_items')
    .select('monto').eq('email', email).eq('mes', mes).eq('anio', anio);
  return (data || []).reduce((s, r) => s + (parseFloat(r.monto) || 0), 0);
}

// ---- MAIN LOAD ----
async function cargarAnual() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const email = user.email;
  const anio  = parseInt(document.getElementById('year-select').value);

  document.getElementById('anual-sub').textContent = `Resumen completo del año ${anio}`;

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

  const otrosGastosArr = await Promise.all(
    mesesNum.map(m => fetchOtrosGastosTotal(email, m, anio))
  );

  const gastosArr = mesesNum.map((_, i) =>
    hogarArr[i] + transpArr[i] + saludArr[i] + alimentosArr[i] +
    familiaArr[i] + proteccionArr[i] + ahorrosArr[i] + otrosGastosArr[i]
  );

  const disponibleArr = mesesNum.map((_, i) =>
    ingresosArr[i] - deudasArr[i] - gastosArr[i]
  );

  const sum = arr => arr.reduce((a, b) => a + b, 0);
  const totalIngresos   = sum(ingresosArr);
  const totalGastos     = sum(gastosArr);
  const totalDeudas     = sum(deudasArr);
  const totalDisponible = sum(disponibleArr);

  // Store data on window for PDF access
  window._anualData = {
    ingresosArr, deudasArr, hogarArr, transpArr,
    saludArr, alimentosArr, familiaArr, proteccionArr, ahorrosArr,
    otrosGastosArr, gastosArr, disponibleArr,
    totalIngresos, totalGastos, totalDeudas, totalDisponible,
    anio, sum
  };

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
          tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 7, borderWidth: 2.5,
        },
        {
          label: 'Gastos',
          data: gastosArr,
          borderColor: '#f4a261',
          backgroundColor: 'rgba(244,162,97,0.08)',
          tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 7, borderWidth: 2.5,
        },
        {
          label: 'Deudas',
          data: deudasArr,
          borderColor: '#c1121f',
          backgroundColor: 'rgba(193,18,31,0.08)',
          tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 7, borderWidth: 2.5,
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
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.raw)}` }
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
    },
    plugins: [whiteBgPlugin]
  });

  // ===== TABLA ANUAL =====
  const filas = [
    { label: '📈 Ingresos',     datos: ingresosArr,   clase: 'row-ingresos',   total: totalIngresos },
    { label: '💳 Deudas',       datos: deudasArr,      clase: 'row-deudas',     total: totalDeudas },
    { label: '🏠 Hogar',        datos: hogarArr,       clase: 'row-gastos',     total: sum(hogarArr) },
    { label: '🚗 Transp.',      datos: transpArr,      clase: 'row-gastos',     total: sum(transpArr) },
    { label: '🏥 Salud',        datos: saludArr,       clase: 'row-gastos',     total: sum(saludArr) },
    { label: '🛒 Alimentos',    datos: alimentosArr,   clase: 'row-gastos',     total: sum(alimentosArr) },
    { label: '👨‍👩‍👧 Familia',     datos: familiaArr,    clase: 'row-gastos',     total: sum(familiaArr) },
    { label: '🛡️ Proteccion',   datos: proteccionArr,  clase: 'row-gastos',     total: sum(proteccionArr) },
    { label: '📦 Otros Gastos', datos: otrosGastosArr, clase: 'row-gastos',     total: sum(otrosGastosArr) },
    { label: '💰 Ahorros',      datos: ahorrosArr,     clase: 'row-gastos',     total: sum(ahorrosArr) },
    { label: '💸 Total Gastos', datos: gastosArr,      clase: 'row-gastos',     total: totalGastos },
    { label: '💵 Disponible',   datos: disponibleArr,  clase: 'row-disponible', total: totalDisponible },
  ];

  // Store filas for PDF
  window._anualData.filas = filas;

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

    const totalTexto = fila.clase === 'row-disponible'
      ? (fila.total < 0 ? '-' + fmt(Math.abs(fila.total)) : fmt(fila.total))
      : fmt(fila.total);

    html += `<td>${totalTexto}</td>`;
    tr.innerHTML = html;

    if (fila.clase === 'row-disponible') {
      tr.querySelectorAll('td:not(:first-child)').forEach((td, i) => {
        const val = i < 12 ? fila.datos[i] : fila.total;
        td.style.color = val > 0 ? 'var(--accent-green)' : val < 0 ? 'var(--accent-red)' : 'var(--text-muted)';
      });
    }

    tbody.appendChild(tr);
  });
}

// ---- PDF EXPORT ----
async function exportarPDF() {
  const { jsPDF } = window.jspdf;
  // Landscape for wide table
  const doc = new jsPDF('landscape');
  const anio = document.getElementById('year-select').value;
  const data = window._anualData;

  if (!data) { alert('Los datos aún se están cargando. Intenta de nuevo.'); return; }

  const { ingresosArr, gastosArr, deudasArr, disponibleArr, otrosGastosArr,
          totalIngresos, totalGastos, totalDeudas, totalDisponible,
          filas, sum } = data;

  const navy  = [26, 26, 46];
  const gold  = [244, 162, 97];
  const green = [45, 106, 79];
  const red   = [193, 18, 31];
  const gray  = [107, 114, 128];
  const W = 297; // landscape width in mm

  // Logo — inlined SVG to avoid canvas taint locally
  const logoDataUrl = await new Promise((resolve) => {
    const svgStr = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>
      <rect width='100' height='100' rx='20' fill='%231a1a2e'/>
      <rect x='11' y='58' width='19' height='28' rx='3' fill='%23f4a261' opacity='0.5'/>
      <rect x='35' y='40' width='19' height='46' rx='3' fill='%23f4a261' opacity='0.75'/>
      <rect x='59' y='21' width='19' height='65' rx='3' fill='%23f4a261'/>
      <text x='20' y='77' font-family='monospace' font-size='11' font-weight='700' fill='%231a1a2e' text-anchor='middle'>S</text>
      <text x='44' y='66' font-family='monospace' font-size='11' font-weight='700' fill='%231a1a2e' text-anchor='middle'>B</text>
      <text x='68' y='54' font-family='monospace' font-size='11' font-weight='700' fill='%231a1a2e' text-anchor='middle'>O</text>
      <line x1='20' y1='58' x2='76' y2='15' stroke='%23dc7a10' stroke-width='2.5' stroke-linecap='round'/>
      <polyline points='72,23 76,15 67,17' fill='none' stroke='%23dc7a10' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/>
      <text x='88' y='30' font-family='monospace' font-size='16' font-weight='700' fill='%23f4a261' opacity='0.35' text-anchor='middle'>$</text>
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

  function drawHeader(title) {
    doc.setFillColor(...navy);
    doc.rect(0, 0, W, 20, 'F');
    if (logoDataUrl) doc.addImage(logoDataUrl, 'PNG', 4, 2, 16, 16);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('SmartBudget Online', 23, 13);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(title, W - 14, 13, { align: 'right' });
  }

  function drawFooter(p, total) {
    doc.setFillColor(...navy);
    doc.rect(0, 200, W, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(`Exportado el ${new Date().toLocaleDateString('es-PR')} — Pág. ${p} de ${total}`, 14, 207);
    doc.setFont('helvetica', 'bold');
    doc.text('smart-budget-online.vercel.app', W - 14, 207, { align: 'right' });
  }

  // ===== PAGE 1: SUMMARY CARDS + CHART =====
  drawHeader(`Resumen Anual ${anio}`);

  let y = 32;
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTALES DEL AÑO', 14, y);
  y += 6;

  const cards = [
    { label: 'Ingresos Totales',  val: fmt(totalIngresos),  color: green },
    { label: 'Gastos Totales',    val: fmt(totalGastos),    color: red },
    { label: 'Deudas Totales',    val: fmt(totalDeudas),    color: red },
    { label: 'Disponible Total',  val: totalDisponible >= 0 ? fmt(totalDisponible) : '-' + fmt(Math.abs(totalDisponible)),
      color: totalDisponible > 0 ? green : totalDisponible < 0 ? red : [107,114,128] },
  ];

  cards.forEach((card, i) => {
    const x = 14 + i * 68;
    doc.setFillColor(248, 248, 245);
    doc.roundedRect(x, y, 64, 18, 2, 2, 'F');
    doc.setFontSize(7);
    doc.setTextColor(...gray);
    doc.setFont('helvetica', 'bold');
    doc.text(card.label.toUpperCase(), x + 4, y + 6);
    doc.setFontSize(11);
    doc.setTextColor(...card.color);
    doc.setFont('helvetica', 'bold');
    doc.text(card.val, x + 4, y + 14);
  });

  y += 26;

  // Line chart
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('TENDENCIA MENSUAL', 14, y);
  y += 4;

  const lineaCanvas = document.getElementById('lineaChart');
  if (lineaCanvas) {
    exportingPDF = true;
    lineaChartInstance?.update();
    doc.addImage(lineaCanvas.toDataURL('image/png'), 'PNG', 14, y, W - 28, 90);
    exportingPDF = false;
    lineaChartInstance?.update();
  }

  // ===== PAGE 2: ANNUAL TABLE =====
  doc.addPage();
  drawHeader(`Detalle por mes — ${anio}`);

  y = 32;
  doc.setTextColor(...gray);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('DETALLE POR MES', 14, y);
  y += 5;

  // Table layout — landscape 297mm, usable 269mm
  const colCat  = 36;  // category column
  const colMes  = 17;  // each month column
  const colTot  = 24;  // total column
  const tableX  = 14;

  // Table header
  doc.setFillColor(...navy);
  doc.rect(tableX, y, W - 28, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.text('CATEGORÍA', tableX + 2, y + 5.5);

  MESES_CORTOS.forEach((mes, i) => {
    const x = tableX + colCat + i * colMes;
    doc.text(mes.toUpperCase(), x + colMes / 2, y + 5.5, { align: 'center' });
  });

  // Total column header with slight highlight
  doc.setFillColor(255, 255, 255, 0.15);
  const totalX = tableX + colCat + 12 * colMes;
  doc.text('TOTAL', totalX + colTot / 2, y + 5.5, { align: 'center' });
  y += 8;

  // Table rows
  filas.forEach((fila, rowIdx) => {
    const isDisponible  = fila.clase === 'row-disponible';
    const isIngresos    = fila.clase === 'row-ingresos';
    const isTotalGastos = fila.label.includes('Total Gastos');

    // Alternating row background
    if (rowIdx % 2 === 0) {
      doc.setFillColor(248, 248, 245);
      doc.rect(tableX, y, W - 28, 7.5, 'F');
    }

    if (isDisponible) {
      doc.setFillColor(240, 240, 235);
      doc.rect(tableX, y, W - 28, 7.5, 'F');
    }

    // Category label
    doc.setFontSize(6.5);
    doc.setFont('helvetica', isDisponible || isTotalGastos ? 'bold' : 'normal');
    doc.setTextColor(...navy);
    doc.text(stripEmoji(fila.label), tableX + 2, y + 5.2);

    // Month values
    fila.datos.forEach((val, i) => {
      const x = tableX + colCat + i * colMes;
      const txt = val === 0 ? '-' : fmtShort(val);

      let color;
      if (isDisponible) {
        color = val > 0 ? green : val < 0 ? red : gray;
      } else if (isIngresos) {
        color = val === 0 ? [200, 200, 200] : green;
      } else {
        color = val === 0 ? [200, 200, 200] : red;
      }

      doc.setTextColor(...color);
      doc.setFont('helvetica', 'normal');
      doc.text(txt, x + colMes, y + 5.2, { align: 'right' });
    });

    // Total column
    const totalX2 = tableX + colCat + 12 * colMes;
    const totalTxt = isDisponible
      ? (fila.total < 0 ? '-' + fmt(Math.abs(fila.total)) : fmt(fila.total))
      : fmt(fila.total);

    let totalColor;
    if (isDisponible) {
      totalColor = fila.total > 0 ? green : fila.total < 0 ? red : gray;
    } else if (isIngresos) {
      totalColor = green;
    } else {
      totalColor = red;
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...totalColor);
    doc.text(totalTxt, totalX2 + colTot, y + 5.2, { align: 'right' });

    // Bottom border
    doc.setDrawColor(229, 229, 224);
    doc.line(tableX, y + 7.5, tableX + W - 28, y + 7.5);

    y += 7.5;
  });

  // Stamp footers on all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    drawFooter(p, pageCount);
  }

  doc.save(`anual_${anio}.pdf`);
}

// ---- BURGER ----
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
