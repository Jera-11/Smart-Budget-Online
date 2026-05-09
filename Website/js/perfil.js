/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 8 de mayo de 2026
Fecha de última edición: 8 de mayo de 2026
*/

// ---- SUPABASE INITIALIZATION ----
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

function fmt(num) { return '$' + (num || 0).toFixed(2); }

// ---- INIT ----
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  cargarInfoBasica(user);
  cargarEstadisticas(user.email);
});

// ---- INFO BÁSICA ----
function cargarInfoBasica(user) {
  const email = user.email;

  // Avatar — primeras dos letras del email
  const initials = email.slice(0, 2).toUpperCase();
  document.getElementById('avatar-initials').textContent = initials;

  // Email
  document.getElementById('p-email').textContent = email;

  // Fecha de registro
  const fechaRegistro = new Date(user.created_at);
  document.getElementById('p-fecha').textContent = fechaRegistro.toLocaleDateString('es-PR', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  // Último acceso
  const ultimoAcceso = new Date(user.last_sign_in_at);
  document.getElementById('p-ultimo').textContent = ultimoAcceso.toLocaleDateString('es-PR', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

// ---- ESTADÍSTICAS ----
async function cargarEstadisticas(email) {
  const now = new Date();
  const mes  = now.getMonth() + 1;
  const anio = now.getFullYear();

  // Meses activo — calculado desde la fecha de creación del usuario
  const { data: { user } } = await db.auth.getUser();
  const fechaRegistro = new Date(user.created_at);
  const mesesActivo = Math.max(1, Math.round(
    (now - fechaRegistro) / (1000 * 60 * 60 * 24 * 30)
  ));
  document.getElementById('s-meses').textContent = mesesActivo;

  // Metas completadas
  const { data: metas } = await db.from('metas_ahorros')
    .select('*').eq('email', email);
  const metasCompletadas = metas ? metas.filter(m => m.completada).length : 0;
  const totalMetas       = metas ? metas.length : 0;
  document.getElementById('s-metas').textContent = `${metasCompletadas} / ${totalMetas}`;

  // Total ahorrado en metas
  const totalAhorrado = metas
    ? metas.reduce((s, m) => s + (m.monto_actual || 0), 0)
    : 0;
  document.getElementById('s-ahorros').textContent = fmt(totalAhorrado);

  // Mayor gasto este mes
  const gastos = await Promise.all([
    fetchTotal('hogar',          'Total_hogar',    email, mes, anio).then(v => ({ nombre: 'Hogar',       valor: v })),
    fetchTotal('transportacion', 'Total_transp',   email, mes, anio).then(v => ({ nombre: 'Transp.',     valor: v })),
    fetchTotal('salud',          'Total_salud',    email, mes, anio).then(v => ({ nombre: 'Salud',       valor: v })),
    fetchTotal('alimentos',      'Total_alimentos',email, mes, anio).then(v => ({ nombre: 'Alimentos',   valor: v })),
    fetchTotal('familia',        'Total_familia',  email, mes, anio).then(v => ({ nombre: 'Familia',     valor: v })),
    fetchTotal('proteccion',     'Total_protec',   email, mes, anio).then(v => ({ nombre: 'Protección',  valor: v })),
    fetchTotal('ahorros',        'Total_ahorros',  email, mes, anio).then(v => ({ nombre: 'Ahorros',     valor: v })),
  ]);

  const topGasto = gastos.reduce((max, g) => g.valor > max.valor ? g : max, { nombre: '—', valor: 0 });
  document.getElementById('s-categoria').textContent =
    topGasto.valor > 0 ? `${topGasto.nombre} (${fmt(topGasto.valor)})` : 'Sin datos';
}

async function fetchTotal(tabla, columna, email, mes, anio) {
  const { data, error } = await db.from(tabla).select(columna)
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  if (error || !data) return 0;
  return parseFloat(data[columna]) || 0;
}

// ---- CAMBIAR CONTRASEÑA ----
async function cambiarPassword() {
  const { data: { user } } = await db.auth.getUser();

  const { error } = await db.auth.resetPasswordForEmail(user.email, {
    redirectTo: 'https://smart-budget-online.vercel.app/reset-password.html'
  });

  if (error) {
    alert('Error: ' + error.message);
  } else {
    alert('¡Email enviado! Revisa tu bandeja de entrada para cambiar tu contraseña.');
  }
}

// ---- ELIMINAR CUENTA ----
async function eliminarCuenta() {
  const confirmacion = confirm(
    '⚠️ ¿Estás completamente seguro?\n\nEsta acción eliminará tu cuenta y todos tus datos permanentemente. No se puede deshacer.'
  );

  if (!confirmacion) return;

  const confirmacion2 = confirm('¿Confirmas que quieres eliminar tu cuenta?');
  if (!confirmacion2) return;

  // Eliminar datos del usuario de todas las tablas
  const { data: { user } } = await db.auth.getUser();
  const email = user.email;

  const tablas = [
  'deudas',
  'ingresos',
  'hogar',
  'transportacion',
  'salud',
  'alimentos',
  'familia',
  'proteccion',
  'ahorros',
  'entretenimiento_otros',
  'resumen',
  'tarjetas',
  'otras_deudas',
  'otros_ingresos',
  'otros_ahorros',
  'otros_hogar',
  'otros_transportacion',
  'otros_salud',
  'otros_alimentos',
  'otros_familia',
  'otros_proteccion',
  'metas_ahorros',
  'presupuesto_planeado',
  'usuarios'
];

  for (const tabla of tablas) {
    await db.from(tabla).delete().eq('email', email);
  }

  await db.auth.signOut();
  alert('Tu cuenta ha sido eliminada.');
  window.location.href = 'login.html';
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
