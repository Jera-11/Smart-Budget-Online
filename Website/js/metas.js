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

// ---- HELPERS ----
function fmt(num) { return '$' + (num || 0).toFixed(2); }

function diasRestantes(fechaStr) {
  if (!fechaStr) return null;
  const hoy   = new Date();
  const fecha = new Date(fechaStr);
  const diff  = Math.ceil((fecha - hoy) / (1000 * 60 * 60 * 24));
  return diff;
}

// ---- INIT ----
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  currentUser = user;
  cargarMetas();
});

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

// ---- CREAR CARD ----
function crearMetaCard(meta) {
  const pct       = meta.monto_objetivo > 0
    ? Math.min((meta.monto_actual / meta.monto_objetivo) * 100, 100)
    : 0;
  const completada = meta.completada || pct >= 100;
  const barClass   = completada ? 'complete' : pct >= 80 ? 'warning' : '';
  const dias       = diasRestantes(meta.fecha_limite);

  let fechaHtml = '';
if (meta.fecha_limite) {
  if (dias === null) {
    fechaHtml = '';
  } else if (dias < 0) {
    fechaHtml = `<div class="meta-fecha vencida">⚠️ Fecha límite vencida</div>`;
  } else if (dias === 0) {
    fechaHtml = `<div class="meta-fecha vencida">⚠️ Vence hoy</div>`;
  } else {
    // Calcular cuánto falta y cuántos meses quedan
    const falta  = Math.max(meta.monto_objetivo - meta.monto_actual, 0);
    const meses  = Math.ceil(dias / 30);
    const porMes = meses > 0 ? (falta / meses).toFixed(2) : 0;

    const fechaFormato = new Date(meta.fecha_limite + 'T00:00:00')
      .toLocaleDateString('es-PR', { month: 'long', day: 'numeric', year: 'numeric' });

    fechaHtml = `
      <div class="meta-fecha">
        📅 ${dias} día${dias !== 1 ? 's' : ''} restante${dias !== 1 ? 's' : ''} — ${fechaFormato}
      </div>
      ${falta > 0
        ? `<div class="meta-fecha" style="color:var(--accent-yellow); margin-top:0.25rem;">
             💡 Para llegar a tiempo: <strong>$${porMes} / mes</strong> durante ${meses} mes${meses !== 1 ? 'es' : ''}
           </div>`
        : ''
      }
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
      <span style="font-size:0.85rem; color:var(--text-muted); white-space:nowrap;">Abonar $</span>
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
  if (el.classList.contains('visible')) {
    document.getElementById('abonar-val-' + id).focus();
  }
}

// ---- ABONAR A META ----
async function abonarMeta(id, actualActual, objetivo) {
  const input  = document.getElementById('abonar-val-' + id);
  const abono  = parseFloat(input.value) || 0;

  if (abono <= 0) { alert('Por favor entra un monto válido.'); return; }

  const nuevoActual = actualActual + abono;
  const completada  = nuevoActual >= objetivo;

  const { error } = await db
    .from('metas_ahorros')
    .update({ monto_actual: nuevoActual, completada })
    .eq('Meta_ID', id)
    .eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }

  input.value = '';
  cargarMetas();
}

// ---- AÑADIR META ----
async function agregarMeta() {
  const nombre   = document.getElementById('meta-nombre').value.trim();
  const objetivo = parseFloat(document.getElementById('meta-objetivo').value) || 0;
  const actual   = parseFloat(document.getElementById('meta-actual').value)   || 0;
  const fecha    = document.getElementById('meta-fecha').value || null;

  if (!nombre) { alert('Por favor entra un nombre para la meta.'); return; }
  if (objetivo <= 0) { alert('El monto objetivo debe ser mayor a $0.'); return; }

  const { error } = await db.from('metas_ahorros').insert({
    email:          currentUser.email,
    nombre,
    monto_objetivo: objetivo,
    monto_actual:   actual,
    fecha_limite:   fecha,
    completada:     actual >= objetivo,
  });

  if (error) { alert('Error: ' + error.message); return; }

  // Limpiar campos
  document.getElementById('meta-nombre').value   = '';
  document.getElementById('meta-objetivo').value = '';
  document.getElementById('meta-actual').value   = '';
  document.getElementById('meta-fecha').value    = '';

  cargarMetas();
}

// ---- ELIMINAR META ----
async function eliminarMeta(id) {
  if (!confirm('¿Estás seguro que quieres eliminar esta meta?')) return;

  const { error } = await db
    .from('metas_ahorros')
    .delete()
    .eq('Meta_ID', id)
    .eq('email', currentUser.email);

  if (error) { alert('Error: ' + error.message); return; }

  cargarMetas();
}

// ---- ACTUALIZAR RESUMEN ----
function actualizarResumen(metas) {
  const totalAhorrado  = metas.reduce((s, m) => s + (m.monto_actual   || 0), 0);
  const totalObjetivo  = metas.reduce((s, m) => s + (m.monto_objetivo || 0), 0);
  const completadas    = metas.filter(m => m.completada).length;

  document.getElementById('r-ahorrado').textContent   = fmt(totalAhorrado);
  document.getElementById('r-objetivo').textContent   = fmt(totalObjetivo);
  document.getElementById('r-completadas').textContent = `${completadas} / ${metas.length}`;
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
