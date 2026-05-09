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

let currentUser = null;
let donaInst    = null;
let barrasInst  = null;

// ---- HELPERS ----
function fmt(num) { return '$' + (num || 0).toFixed(2); }
function pct(val, total) { return total > 0 ? Math.min((val / total) * 100, 100) : 0; }

function diasParaPago(fechaStr) {
  if (!fechaStr) return null;
  const hoy   = new Date(); hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaStr + 'T00:00:00');
  return Math.ceil((fecha - hoy) / (1000 * 60 * 60 * 24));
}

function interésMensual(balance, apr) {
  if (!apr || apr <= 0) return 0;
  return balance * (apr / 100 / 12);
}

// ---- INIT ----
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  currentUser = user;
  cargarTodo();
});

async function cargarTodo() {
  const { data, error } = await db
    .from('tarjetas')
    .select('*')
    .eq('email', currentUser.email)
    .order('Tarjeta_ID', { ascending: true });

  if (error) { console.error(error); return; }

  actualizarResumen(data || []);
  actualizarGraficas(data || []);
  actualizarTabla(data || []);
  actualizarLista(data || []);
}

// ---- RESUMEN ----
function actualizarResumen(data) {
  const totalBalance   = data.reduce((s, t) => s + (t.balance || 0), 0);
  const totalLimite    = data.reduce((s, t) => s + (t.limite  || 0), 0);
  const totalDisp      = Math.max(totalLimite - totalBalance, 0);
  const utilizacion    = pct(totalBalance, totalLimite);

  document.getElementById('r-balance').textContent     = fmt(totalBalance);
  document.getElementById('r-disponible').textContent  = fmt(totalDisp);
  document.getElementById('r-limite').textContent      = fmt(totalLimite);

  const utilEl = document.getElementById('r-utilizacion');
  utilEl.textContent = utilizacion.toFixed(1) + '%';
  utilEl.classList.remove('green', 'yellow', 'red');
  utilEl.classList.add(utilizacion >= 75 ? 'red' : utilizacion >= 30 ? 'yellow' : 'green');
}

// ---- GRÁFICAS ----
function actualizarGraficas(data) {
  if (donaInst)   { donaInst.destroy();   donaInst = null; }
  if (barrasInst) { barrasInst.destroy(); barrasInst = null; }

  const donaCanvas   = document.getElementById('donaChart');
  const barrasCanvas = document.getElementById('barrasChart');

  if (!data || data.length === 0) {
    donaCanvas.style.display   = 'none'; document.getElementById('dona-empty').style.display   = 'block';
    barrasCanvas.style.display = 'none'; document.getElementById('barras-empty').style.display = 'block';
    return;
  }

  donaCanvas.style.display   = 'block'; document.getElementById('dona-empty').style.display   = 'none';
  barrasCanvas.style.display = 'block'; document.getElementById('barras-empty').style.display = 'none';

  const totalBalance = data.reduce((s, t) => s + (t.balance || 0), 0);
  const totalLimite  = data.reduce((s, t) => s + (t.limite  || 0), 0);
  const totalDisp    = Math.max(totalLimite - totalBalance, 0);

  // Dona
  donaInst = new Chart(donaCanvas, {
    type: 'doughnut',
    data: {
      labels: ['Balance', 'Disponible'],
      datasets: [{
        data: [totalBalance, totalDisp],
        backgroundColor: ['#c1121f', '#2d6a4f'],
        borderWidth: 2, borderColor: '#ffffff',
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { family: 'DM Sans', size: 11 }, padding: 10, boxWidth: 12 } },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${fmt(ctx.raw)}` } }
      }
    }
  });

  // Barras horizontales
  const colores = ['#c1121f','#f4a261','#4361ee','#7209b7','#f72585','#4cc9f0','#2d6a4f','#3a0ca3'];

  barrasInst = new Chart(barrasCanvas, {
    type: 'bar',
    data: {
      labels: data.map(t => t.nombre.length > 18 ? t.nombre.slice(0, 18) + '…' : t.nombre),
      datasets: [
        {
          label: 'Balance',
          data: data.map(t => t.balance || 0),
          backgroundColor: data.map((_, i) => colores[i % colores.length]),
          borderRadius: 6, borderSkipped: false,
        },
        {
          label: 'Límite',
          data: data.map(t => t.limite || 0),
          backgroundColor: 'rgba(255,255,255,0.15)',
          borderRadius: 6, borderSkipped: false,
        }
      ]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font: { family: 'DM Sans', size: 11 }, padding: 12, boxWidth: 12 } },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: {
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: { font: { family: 'DM Mono', size: 10 }, callback: (val) => '$' + val.toLocaleString() }
        },
        y: { grid: { display: false }, ticks: { font: { family: 'DM Sans', size: 11 } } }
      }
    }
  });
}

// ---- TABLA ----
function actualizarTabla(data) {
  const tbody = document.getElementById('tabla-body');
  tbody.innerHTML = '';

  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="tabla-empty">Sin tarjetas registradas</td></tr>';
    return;
  }

  data.forEach(t => {
    const disponible = Math.max((t.limite || 0) - (t.balance || 0), 0);
    const util       = pct(t.balance, t.limite);
    const interes    = interésMensual(t.balance, t.apr);
    const dias       = diasParaPago(t.fecha_pago);

    let utilClass = util >= 75 ? 'td-util-danger' : util >= 30 ? 'td-util-warn' : 'td-util-ok';
    let fechaHtml = '—';
    let fechaClass = '';

    if (dias !== null) {
      if (dias < 0)       { fechaHtml = 'Vencida'; fechaClass = 'td-vencida'; }
      else if (dias === 0){ fechaHtml = 'Hoy';     fechaClass = 'td-vencida'; }
      else if (dias <= 7) { fechaHtml = `${dias}d`; fechaClass = 'td-vence'; }
      else {
        const f = new Date(t.fecha_pago + 'T00:00:00');
        fechaHtml = f.toLocaleDateString('es-PR', { month: 'short', day: 'numeric' });
      }
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${t.nombre}</td>
      <td>${fmt(t.limite)}</td>
      <td class="td-balance">${fmt(t.balance)}</td>
      <td class="td-disponible">${fmt(disponible)}</td>
      <td class="${utilClass}">${util.toFixed(1)}%</td>
      <td>${t.apr ? t.apr.toFixed(2) + '%' : '—'}</td>
      <td>${interes > 0 ? fmt(interes) : '—'}</td>
      <td class="${fechaClass}">${fechaHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ---- LISTA DE CARDS ----
function actualizarLista(data) {
  const lista = document.getElementById('tarjetas-lista');
  lista.innerHTML = '';

  if (!data || data.length === 0) {
    lista.innerHTML = `
      <div class="tarjetas-empty">
        <div class="empty-icon">💳</div>
        <p>No tienes tarjetas registradas todavía.</p>
        <p>¡Añade tu primera tarjeta arriba!</p>
      </div>
    `;
    return;
  }

  data.forEach(t => lista.appendChild(crearTarjetaCard(t)));
}

function crearTarjetaCard(t) {
  const disponible = Math.max((t.limite || 0) - (t.balance || 0), 0);
  const util       = pct(t.balance, t.limite);
  const interes    = interésMensual(t.balance, t.apr);
  const dias       = diasParaPago(t.fecha_pago);

  const barClass  = util >= 75 ? 'danger' : util >= 30 ? 'warning' : '';
  const cardClass = util >= 75 ? 'peligro' : util >= 30 ? 'advertencia' : 'bien';
  const badgeClass= util >= 75 ? 'danger'  : util >= 30 ? 'warn' : 'ok';
  const badgeTxt  = util >= 75 ? '⚠️ Alto' : util >= 30 ? 'Moderado' : '✓ Bajo';

  let fechaHtml = '';
  if (dias !== null) {
    if (dias < 0)       fechaHtml = `<div class="tarjeta-fecha vencida">⚠️ Fecha de pago vencida</div>`;
    else if (dias === 0)fechaHtml = `<div class="tarjeta-fecha vencida">⚠️ Vence hoy</div>`;
    else if (dias <= 7) fechaHtml = `<div class="tarjeta-fecha vence-pronto">⏰ Vence en ${dias} día${dias !== 1 ? 's' : ''}</div>`;
    else {
      const f = new Date(t.fecha_pago + 'T00:00:00').toLocaleDateString('es-PR', { month: 'long', day: 'numeric', year: 'numeric' });
      fechaHtml = `<div class="tarjeta-fecha">📅 Próximo pago: ${f}</div>`;
    }
  }

  const card = document.createElement('div');
  card.classList.add('tarjeta-card', cardClass);
  card.id = 'tarjeta-card-' + t.Tarjeta_ID;

  card.innerHTML = `
    <div class="tarjeta-top">
      <div class="tarjeta-nombre">
        💳 ${t.nombre}
        <span class="util-badge ${badgeClass}">${badgeTxt} (${util.toFixed(1)}%)</span>
      </div>
      <div class="tarjeta-actions">
        <button class="tarjeta-btn" onclick="togglePagar(${t.Tarjeta_ID})">Registrar pago</button>
        <button class="tarjeta-btn danger" onclick="eliminarTarjeta(${t.Tarjeta_ID})">Eliminar</button>
      </div>
    </div>

    <div class="tarjeta-datos">
      <div class="dato-item">
        <div class="dato-label">Balance</div>
        <div class="dato-valor red">${fmt(t.balance)}</div>
      </div>
      <div class="dato-item">
        <div class="dato-label">Disponible</div>
        <div class="dato-valor green">${fmt(disponible)}</div>
      </div>
      <div class="dato-item">
        <div class="dato-label">Límite</div>
        <div class="dato-valor">${fmt(t.limite)}</div>
      </div>
      <div class="dato-item">
        <div class="dato-label">Interés/mes</div>
        <div class="dato-valor ${interes > 0 ? 'red' : ''}">${interes > 0 ? fmt(interes) : '—'}</div>
      </div>
    </div>

    <div class="progress-bar-bg">
      <div class="progress-bar-fill ${barClass}" style="width:${util}%"></div>
    </div>

    ${fechaHtml}

    <div class="tarjeta-pagar" id="pagar-${t.Tarjeta_ID}">
      <span style="font-size:0.85rem;color:var(--text-muted);white-space:nowrap;">Pago $</span>
      <input type="number" id="pagar-val-${t.Tarjeta_ID}" placeholder="0.00" min="0" step="0.01">
      <button class="btn-pagar" onclick="registrarPago(${t.Tarjeta_ID}, ${t.balance})">Guardar</button>
    </div>
  `;

  return card;
}

// ---- TOGGLE PAGAR ----
function togglePagar(id) {
  const el = document.getElementById('pagar-' + id);
  el.classList.toggle('visible');
  if (el.classList.contains('visible')) document.getElementById('pagar-val-' + id).focus();
}

// ---- REGISTRAR PAGO ----
async function registrarPago(id, balanceActual) {
  const input = document.getElementById('pagar-val-' + id);
  const pago  = parseFloat(input.value) || 0;
  if (pago <= 0) { alert('Por favor entra un monto válido.'); return; }

  const nuevoBalance = Math.max(balanceActual - pago, 0);

  const { error } = await db.from('tarjetas')
    .update({ balance: nuevoBalance })
    .eq('Tarjeta_ID', id)
    .eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }
  input.value = '';
  cargarTodo();
}

// ---- AÑADIR TARJETA ----
async function agregarTarjeta() {
  const nombre  = document.getElementById('t-nombre').value.trim();
  const limite  = parseFloat(document.getElementById('t-limite').value)  || 0;
  const balance = parseFloat(document.getElementById('t-balance').value) || 0;
  const apr     = parseFloat(document.getElementById('t-apr').value)     || 0;
  const fecha   = document.getElementById('t-fecha').value || null;

  if (!nombre)   { alert('Por favor entra el nombre de la tarjeta.'); return; }
  if (limite <= 0){ alert('El límite de crédito debe ser mayor a $0.'); return; }
  if (balance > limite) { alert('El balance no puede ser mayor al límite.'); return; }

  const { error } = await db.from('tarjetas').insert({
    email: currentUser.email, nombre, limite, balance, apr, fecha_pago: fecha
  });

  if (error) { alert('Error: ' + error.message); return; }

  document.getElementById('t-nombre').value  = '';
  document.getElementById('t-limite').value  = '';
  document.getElementById('t-balance').value = '';
  document.getElementById('t-apr').value     = '';
  document.getElementById('t-fecha').value   = '';

  cargarTodo();
}

// ---- ELIMINAR TARJETA ----
async function eliminarTarjeta(id) {
  if (!confirm('¿Estás seguro que quieres eliminar esta tarjeta?')) return;

  const { error } = await db.from('tarjetas')
    .delete().eq('Tarjeta_ID', id).eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }
  cargarTodo();
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
