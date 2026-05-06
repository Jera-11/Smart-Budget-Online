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

let currentUser  = null;
let donaInst     = null;
let barrasInst   = null;

// ---- HELPERS ----
function fmt(num) { return '$' + (num || 0).toFixed(2); }

function diasRestantes(fechaStr) {
  if (!fechaStr) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaStr + 'T00:00:00');
  return Math.ceil((fecha - hoy) / (1000 * 60 * 60 * 24));
}

// ---- INIT ----
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  currentUser = user;
  cargarTodo();
});

async function cargarTodo() {
  await cargarMetas();
  await cargarVisualizaciones();
}

// ---- CARGAR METAS ----
async function cargarMetas() {
  const { data, error } = await db
    .from('metas_ahorros')
    .select('*')
    .eq('email', currentUser.email)
    .order('completada', { ascending: true })
    .order('Meta_ID',    { ascending: true });

  if (error) { console.error(error); return; }

  const lista = document.getElementById('metas-lista');
  lista.innerHTML = '';

  if (!data || data.length === 0) {
    lista.innerHTML = `
      <div class="metas-empty">
        <div class="empty-icon">🎯</div>
        <p>No tienes metas de ahorro todavía.</p>
        <p>¡Añade tu primera meta arriba!</p>
      </div>
    `;
    actualizarResumen([]);
    return;
  }

  actualizarResumen(data);
  data.forEach(meta => lista.appendChild(crearMetaCard(meta)));
}

// ---- CARGAR VISUALIZACIONES ----
async function cargarVisualizaciones() {
  const { data } = await db
    .from('metas_ahorros')
    .select('*')
    .eq('email', currentUser.email);

  if (!data || data.length === 0) {
    document.getElementById('dona-empty').style.display   = 'block';
    document.getElementById('barras-empty').style.display = 'block';
    document.getElementById('donaChart').style.display    = 'none';
    document.getElementById('barrasChart').style.display  = 'none';
    document.getElementById('tabla-body').innerHTML =
      '<tr><td colspan="6" class="tabla-empty">Sin metas registradas</td></tr>';
    return;
  }

  // Destroy previous instances
  if (donaInst)   { donaInst.destroy();   donaInst = null; }
  if (barrasInst) { barrasInst.destroy(); barrasInst = null; }

  document.getElementById('dona-empty').style.display   = 'none';
  document.getElementById('barras-empty').style.display = 'none';
  document.getElementById('donaChart').style.display    = 'block';
  document.getElementById('barrasChart').style.display  = 'block';

  const totalAhorrado = data.reduce((s, m) => s + (m.monto_actual   || 0), 0);
  const totalObjetivo = data.reduce((s, m) => s + (m.monto_objetivo || 0), 0);
  const totalFalta    = Math.max(totalObjetivo - totalAhorrado, 0);

  // ===== DONA =====
  donaInst = new Chart(document.getElementById('donaChart'), {
    type: 'doughnut',
    data: {
      labels: ['Ahorrado', 'Pendiente'],
      datasets: [{
        data: [totalAhorrado, totalFalta],
        backgroundColor: ['#2d6a4f', '#e5e5e0'],
        borderWidth: 2,
        borderColor: '#ffffff',
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { family: 'DM Sans', size: 11 }, padding: 10, boxWidth: 12 }
        },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.label}: ${fmt(ctx.raw)}` }
        }
      }
    }
  });

  // ===== BARRAS HORIZONTALES =====
  const colores = ['#2d6a4f','#4361ee','#7209b7','#f72585','#4cc9f0','#f4a261','#3a0ca3','#c1121f'];

  barrasInst = new Chart(document.getElementById('barrasChart'), {
    type: 'bar',
    data: {
      labels: data.map(m => m.nombre.length > 18 ? m.nombre.slice(0, 18) + '…' : m.nombre),
      datasets: [
        {
          label: 'Ahorrado',
          data: data.map(m => m.monto_actual || 0),
          backgroundColor: data.map((_, i) => colores[i % colores.length]),
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: 'Objetivo',
          data: data.map(m => m.monto_objetivo || 0),
          backgroundColor: 'rgba(255,255,255,0.15)',
          borderRadius: 6,
          borderSkipped: false,
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: { font: { family: 'DM Sans', size: 11 }, padding: 12, boxWidth: 12 }
        },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.raw)}` }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: {
            font: { family: 'DM Mono', size: 10 },
            callback: (val) => '$' + val.toLocaleString()
          }
        },
        y: {
          grid: { display: false },
          ticks: { font: { family: 'DM Sans', size: 11 } }
        }
      }
    }
  });

  // ===== TABLA COMPARATIVA =====
  const tbody = document.getElementById('tabla-body');
  tbody.innerHTML = '';

  data.forEach(m => {
    const pct       = m.monto_objetivo > 0 ? Math.min((m.monto_actual / m.monto_objetivo) * 100, 100) : 0;
    const falta     = Math.max((m.monto_objetivo || 0) - (m.monto_actual || 0), 0);
    const completada = m.completada || pct >= 100;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.nombre}</td>
      <td>${fmt(m.monto_objetivo)}</td>
      <td class="td-ahorrado">${fmt(m.monto_actual)}</td>
      <td class="td-falta">${falta > 0 ? fmt(falta) : '—'}</td>
      <td class="td-pct">${pct.toFixed(1)}%</td>
      <td><span class="${completada ? 'badge-completada' : 'badge-progreso'}">${completada ? '✓ Completada' : 'En progreso'}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// ---- CREAR CARD ----
function crearMetaCard(meta) {
  const pct      = meta.monto_objetivo > 0
    ? Math.min((meta.monto_actual / meta.monto_objetivo) * 100, 100) : 0;
  const completada = meta.completada || pct >= 100;
  const barClass   = completada ? 'complete' : pct >= 80 ? 'warning' : '';
  const dias       = diasRestantes(meta.fecha_limite);

  let fechaHtml = '';
  if (meta.fecha_limite) {
    if (dias < 0) {
      fechaHtml = `<div class="meta-fecha vencida">⚠️ Fecha límite vencida</div>`;
    } else if (dias === 0) {
      fechaHtml = `<div class="meta-fecha vencida">⚠️ Vence hoy</div>`;
    } else {
      const falta  = Math.max(meta.monto_objetivo - meta.monto_actual, 0);
      const meses  = Math.ceil(dias / 30);
      const porMes = meses > 0 ? (falta / meses).toFixed(2) : 0;
      const fechaF = new Date(meta.fecha_limite + 'T00:00:00')
        .toLocaleDateString('es-PR', { month: 'long', day: 'numeric', year: 'numeric' });

      fechaHtml = `
        <div class="meta-fecha">📅 ${dias} día${dias !== 1 ? 's' : ''} restante${dias !== 1 ? 's' : ''} — ${fechaF}</div>
        ${falta > 0
          ? `<div class="meta-fecha" style="color:var(--accent-yellow);margin-top:0.25rem;">
               💡 Para llegar a tiempo: <strong>$${porMes} / mes</strong> durante ${meses} mes${meses !== 1 ? 'es' : ''}
             </div>`
          : ''}
      `;
    }
  }

  const card = document.createElement('div');
  card.classList.add('meta-card');
  if (completada) card.classList.add('completada');
  card.id = 'meta-card-' + meta.Meta_ID;

  card.innerHTML = `
    <div class="meta-top">
      <div class="meta-nombre">
        ${meta.nombre}
        <span class="meta-badge ${completada ? '' : 'pendiente'}">${completada ? '✓ Completada' : 'En progreso'}</span>
      </div>
      <div class="meta-actions">
        ${!completada ? `<button class="meta-btn" onclick="toggleAbonar(${meta.Meta_ID})">+ Abonar</button>` : ''}
        <button class="meta-btn danger" onclick="eliminarMeta(${meta.Meta_ID})">Eliminar</button>
      </div>
    </div>
    <div class="meta-montos">
      <div>
        <span class="meta-actual">${fmt(meta.monto_actual)}</span>
        <span class="meta-objetivo-txt"> / ${fmt(meta.monto_objetivo)}</span>
      </div>
      <span class="meta-pct">${pct.toFixed(1)}%</span>
    </div>
    <div class="progress-bar-bg">
      <div class="progress-bar-fill ${barClass}" style="width:${pct}%"></div>
    </div>
    ${fechaHtml}
    <div class="meta-abonar" id="abonar-${meta.Meta_ID}">
      <span style="font-size:0.85rem;color:var(--text-muted);white-space:nowrap;">Abonar $</span>
      <input type="number" id="abonar-val-${meta.Meta_ID}" placeholder="0.00" min="0" step="0.01">
      <button class="btn-abonar" onclick="abonarMeta(${meta.Meta_ID}, ${meta.monto_actual}, ${meta.monto_objetivo})">Guardar</button>
    </div>
  `;

  return card;
}

// ---- TOGGLE ABONAR ----
function toggleAbonar(id) {
  const el = document.getElementById('abonar-' + id);
  el.classList.toggle('visible');
  if (el.classList.contains('visible')) document.getElementById('abonar-val-' + id).focus();
}

// ---- ABONAR ----
async function abonarMeta(id, actualActual, objetivo) {
  const input = document.getElementById('abonar-val-' + id);
  const abono = parseFloat(input.value) || 0;
  if (abono <= 0) { alert('Por favor entra un monto válido.'); return; }

  const nuevoActual = actualActual + abono;
  const completada  = nuevoActual >= objetivo;

  const { error } = await db.from('metas_ahorros')
    .update({ monto_actual: nuevoActual, completada })
    .eq('Meta_ID', id).eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }
  input.value = '';
  cargarTodo();
}

// ---- AÑADIR META ----
async function agregarMeta() {
  const nombre   = document.getElementById('meta-nombre').value.trim();
  const objetivo = parseFloat(document.getElementById('meta-objetivo').value) || 0;
  const actual   = parseFloat(document.getElementById('meta-actual').value)   || 0;
  const fecha    = document.getElementById('meta-fecha').value || null;

  if (!nombre)       { alert('Por favor entra un nombre para la meta.'); return; }
  if (objetivo <= 0) { alert('El monto objetivo debe ser mayor a $0.'); return; }

  const { error } = await db.from('metas_ahorros').insert({
    email: currentUser.email, nombre,
    monto_objetivo: objetivo, monto_actual: actual,
    fecha_limite: fecha, completada: actual >= objetivo,
  });

  if (error) { alert('Error: ' + error.message); return; }

  document.getElementById('meta-nombre').value   = '';
  document.getElementById('meta-objetivo').value = '';
  document.getElementById('meta-actual').value   = '';
  document.getElementById('meta-fecha').value    = '';

  cargarTodo();
}

// ---- ELIMINAR META ----
async function eliminarMeta(id) {
  if (!confirm('¿Estás seguro que quieres eliminar esta meta?')) return;

  const { error } = await db.from('metas_ahorros')
    .delete().eq('Meta_ID', id).eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }
  cargarTodo();
}

// ---- ACTUALIZAR RESUMEN ----
function actualizarResumen(metas) {
  const totalAhorrado = metas.reduce((s, m) => s + (m.monto_actual   || 0), 0);
  const totalObjetivo = metas.reduce((s, m) => s + (m.monto_objetivo || 0), 0);
  const completadas   = metas.filter(m => m.completada).length;

  document.getElementById('r-ahorrado').textContent    = fmt(totalAhorrado);
  document.getElementById('r-objetivo').textContent    = fmt(totalObjetivo);
  document.getElementById('r-completadas').textContent = `${completadas} / ${metas.length}`;
}

// ---- SIGN OUT ----
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}
