/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 18 de abril de 2026
Fecha de última edición: 5 de mayo de 2026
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

const INGRESOS_DETALLE_KEYS = ['salario1', 'salario2', 'ss', 'veterano', 'pensiones', 'bonos', 'regalos', 'inversiones', 'reintegros'];
const DEUDAS_DETALLE_KEYS = ['prestamos', 'matricula', 'vivienda', 'tarjeta', 'otra'];
const GASTOS_DETALLE_KEYS = ['hogar', 'transp', 'salud', 'alimentos', 'familia', 'proteccion', 'otros-gastos'];
const AHORROS_DETALLE_KEYS = ['cuenta-ahorros', 'ahorros-inversiones', 'emergencias'];

function sumToTotal(tipo) {
  const map = {
    ingresos: { keys: INGRESOS_DETALLE_KEYS, targetId: 'p-ingresos' },
    deudas: { keys: DEUDAS_DETALLE_KEYS, targetId: 'p-deudas' },
    gastos: { keys: GASTOS_DETALLE_KEYS, targetId: 'p-gastos-total' },
    ahorros: { keys: AHORROS_DETALLE_KEYS, targetId: 'p-ahorros' }
  };

  const config = map[tipo];
  if (!config) return;

  const total = config.keys.reduce((sum, key) => {
    return sum + (parseFloat(document.getElementById('p-' + key)?.value) || 0);
  }, 0);

  const target = document.getElementById(config.targetId);
  if (target) {
    target.value = total > 0 ? total.toFixed(2) : '';
    actualizarDiferencias();
  }
}

// ---- HELPER: fetch otros gastos total (sums items — avoids schema cache issues) ----
async function fetchOtrosGastosTotal(email, mes, anio) {
  const { data } = await db.from('gastos_otros_items')
    .select('monto').eq('email', email).eq('mes', mes).eq('anio', anio);
  return (data || []).reduce((s, r) => s + (parseFloat(r.monto) || 0), 0);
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

  // Deudas campos individuales
  const { data: deudaData } = await db.from('deudas').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();

  const prestamos = deudaData?.Prestamos          ?? 0;
  const matricula = deudaData?.matricula_prestamo  ?? 0;
  const vivienda  = deudaData?.Vivienda_principal  ?? 0;
  const tarjeta   = deudaData?.Tarjeta_credito     ?? 0;
  const otra      = deudaData?.Otra                ?? 0;

  // Ingresos campos individuales
  const { data: ingresosData } = await db.from('ingresos').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();

  const salario1    = ingresosData?.Salario1    ?? 0;
  const salario2    = ingresosData?.Salario2    ?? 0;
  const ss          = ingresosData?.SS          ?? 0;
  const veterano    = ingresosData?.Veterano    ?? 0;
  const pensiones   = ingresosData?.Pensiones   ?? 0;
  const bonos       = ingresosData?.Bonos       ?? 0;
  const regalos     = ingresosData?.Regalos     ?? 0;
  const inversiones = ingresosData?.Inversiones ?? 0;
  const reintegros  = ingresosData?.Reintegros  ?? 0;

  // Ahorros campos individuales
  const { data: ahorrosData } = await db.from('ahorros').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio).single();
  const cuentaAhorros      = ahorrosData?.Cuenta_ahorros ?? 0;
  const ahorrosInversiones = ahorrosData?.Inversiones    ?? 0;
  const emergencias        = ahorrosData?.Emergencias    ?? 0;

  // Store real values for planeado tab
  realValues = {
    ingresos: totalIngresos,
    salario1, salario2, ss, veterano, pensiones, bonos, regalos, inversiones, reintegros,
    prestamos, matricula, vivienda, tarjeta, otra,
    deudas: totalDeudas,
    hogar: totalHogar, transp: totalTransp, salud: totalSalud,
    alimentos: totalAlimentos, familia: totalFamilia,
    proteccion: totalProteccion, ahorros: totalAhorros,
    'otros-gastos': totalOtrosGastos,
    cuentaAhorros, ahorrosInversiones, emergencias
  };

  // Update resumen tab
  document.getElementById('r-ingresos').textContent   = fmt(totalIngresos);
  document.getElementById('r-salario1').textContent   = fmt(salario1);
  document.getElementById('r-salario2').textContent   = fmt(salario2);
  document.getElementById('r-ss').textContent         = fmt(ss);
  document.getElementById('r-veterano').textContent   = fmt(veterano);
  document.getElementById('r-pensiones').textContent  = fmt(pensiones);
  document.getElementById('r-bonos').textContent      = fmt(bonos);
  document.getElementById('r-regalos').textContent    = fmt(regalos);
  document.getElementById('r-inversiones').textContent= fmt(inversiones);
  document.getElementById('r-reintegros').textContent = fmt(reintegros);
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
  document.getElementById('r-proteccion').textContent  = fmt(totalProteccion);
  document.getElementById('r-ahorros').textContent     = fmt(totalAhorros);
  document.getElementById('r-otros-gastos').textContent = fmt(totalOtrosGastos);

  const totalGastos = totalHogar + totalTransp + totalSalud +
                      totalAlimentos + totalFamilia + totalProteccion + totalAhorros + totalOtrosGastos;
  realValues.gastosTotal = totalGastos;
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

  // Otros ingresos dinámicos
  const { data: otrosIngresos } = await db.from('otros_ingresos').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio);
  const otrosIngresosContainer = document.getElementById('r-otros-ingresos-container');
  otrosIngresosContainer.innerHTML = '';
  if (otrosIngresos && otrosIngresos.length > 0) {
    otrosIngresos.forEach(otro => {
      const div = document.createElement('div');
      div.classList.add('resumen-row', 'positive');
      div.innerHTML = `<span>${otro.nombre}</span><span>${fmt(parseFloat(otro.monto) || 0)}</span>`;
      otrosIngresosContainer.appendChild(div);
    });
  }

  // Otros ingresos dinámicos en Planeado vs Real (columna Real)
  const planOtrosIngresosContainer = document.getElementById('pr-otros-ingresos-container');
  if (planOtrosIngresosContainer) {
    planOtrosIngresosContainer.innerHTML = '';
    if (otrosIngresos && otrosIngresos.length > 0) {
      otrosIngresos.forEach(otro => {
        const div = document.createElement('div');
        div.classList.add('plan-row', 'plan-sub');
        div.innerHTML = `<span>${otro.nombre}</span><span>—</span><span class="plan-real">${fmt(parseFloat(otro.monto) || 0)}</span><span class="plan-diff neutro">—</span>`;
        planOtrosIngresosContainer.appendChild(div);
      });
    }
  }

  // Otros ahorros dinámicos en Planeado vs Real (columna Real)
  const { data: otrosAhorros } = await db.from('otros_ahorros').select('*')
    .eq('email', email).eq('mes', mes).eq('anio', anio);
  const planOtrosAhorrosContainer = document.getElementById('pr-otros-ahorros-container');
  if (planOtrosAhorrosContainer) {
    planOtrosAhorrosContainer.innerHTML = '';
    if (otrosAhorros && otrosAhorros.length > 0) {
      otrosAhorros.forEach(otro => {
        const div = document.createElement('div');
        div.classList.add('plan-row', 'plan-sub');
        div.innerHTML = `<span>${otro.nombre}</span><span>—</span><span class="plan-real">${fmt(parseFloat(otro.monto) || 0)}</span><span class="plan-diff neutro">—</span>`;
        planOtrosAhorrosContainer.appendChild(div);
      });
    }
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
    'p-salario1':   data?.plan_salario1,
    'p-salario2':   data?.plan_salario2,
    'p-ss':         data?.plan_ss,
    'p-veterano':   data?.plan_veterano,
    'p-pensiones':  data?.plan_pensiones,
    'p-bonos':      data?.plan_bonos,
    'p-regalos':    data?.plan_regalos,
    'p-inversiones':data?.plan_inversiones,
    'p-reintegros': data?.plan_reintegros,
    'p-cuenta-ahorros': data?.plan_cuenta_ahorros,
    'p-ahorros-inversiones': data?.plan_ahorros_inversiones,
    'p-emergencias': data?.plan_emergencias,
    'p-prestamos':  data?.plan_prestamos,
    'p-matricula':  data?.plan_matricula,
    'p-vivienda':   data?.plan_vivienda,
    'p-tarjeta':    data?.plan_tarjeta,
    'p-otra':       data?.plan_otra,
    'p-deudas':     data?.plan_deudas_total ?? ((data?.plan_prestamos || 0) + (data?.plan_matricula || 0) + (data?.plan_vivienda || 0) + (data?.plan_tarjeta || 0) + (data?.plan_otra || 0)),
    'p-hogar':      data?.plan_hogar,
    'p-transp':     data?.plan_transp,
    'p-salud':      data?.plan_salud,
    'p-alimentos':  data?.plan_alimentos,
    'p-familia':    data?.plan_familia,
    'p-proteccion':   data?.plan_proteccion,
    'p-otros-gastos': data?.plan_otros_gastos,
    'p-ahorros':      data?.plan_ahorros,
    'p-gastos-total': data?.plan_gastos_total ?? ((data?.plan_hogar || 0) + (data?.plan_transp || 0) + (data?.plan_salud || 0) + (data?.plan_alimentos || 0) + (data?.plan_familia || 0) + (data?.plan_proteccion || 0) + (data?.plan_otros_gastos || 0)),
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
    'pr-salario1':  realValues.salario1,
    'pr-salario2':  realValues.salario2,
    'pr-ss':        realValues.ss,
    'pr-veterano':  realValues.veterano,
    'pr-pensiones': realValues.pensiones,
    'pr-bonos':     realValues.bonos,
    'pr-regalos':   realValues.regalos,
    'pr-inversiones': realValues.inversiones,
    'pr-reintegros':  realValues.reintegros,
    'pr-cuenta-ahorros': realValues.cuentaAhorros,
    'pr-ahorros-inversiones': realValues.ahorrosInversiones,
    'pr-emergencias': realValues.emergencias,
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
    'pr-proteccion':    realValues.proteccion,
    'pr-ahorros':       realValues.ahorros,
    'pr-otros-gastos':  realValues['otros-gastos'],
    'pr-gastos-total':  realValues.gastosTotal,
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
  const gastosYDeudas = [...DEUDAS_DETALLE_KEYS, ...GASTOS_DETALLE_KEYS];

  // Ingresos (al revés — ganar más es verde)
  calcDiff('ingresos', realValues.ingresos, true);
  INGRESOS_DETALLE_KEYS.forEach(cat => calcDiff(cat, realValues[cat], true));

  // Gastos y deudas individuales
  gastosYDeudas.forEach(cat => calcDiff(cat, realValues[cat], false));
  calcDiff('ahorros', realValues.ahorros, false);
  calcDiff('cuenta-ahorros', realValues.cuentaAhorros, false);
  calcDiff('ahorros-inversiones', realValues.ahorrosInversiones, false);
  calcDiff('emergencias', realValues.emergencias, false);

  // Total deudas row (solo muestra diferencia, no tiene input)
  const totalDeudaReal = realValues.deudas || 0;
  const totalDeudaPlan = parseFloat(document.getElementById('p-deudas')?.value) || 0;

  const elDeudas = document.getElementById('pd-deudas');
  if (totalDeudaPlan === 0) {
    elDeudas.textContent = '—'; elDeudas.className = 'plan-diff neutro';
  } else {
    const diff = totalDeudaReal - totalDeudaPlan;
    if (diff > 0) { elDeudas.textContent = '+' + fmt(diff); elDeudas.className = 'plan-diff negativo'; }
    else if (diff < 0) { elDeudas.textContent = '-' + fmt(Math.abs(diff)); elDeudas.className = 'plan-diff positivo'; }
    else { elDeudas.textContent = '✓ Exacto'; elDeudas.className = 'plan-diff neutro'; }
  }

  // Total gastos row
  const totalGastosReal = realValues.gastosTotal || 0;
  const totalGastosPlan = parseFloat(document.getElementById('p-gastos-total')?.value) || 0;
  const elGastosTotal = document.getElementById('pd-gastos-total');

  if (elGastosTotal) {
    if (totalGastosPlan === 0) {
      elGastosTotal.textContent = '—';
      elGastosTotal.className = 'plan-diff neutro';
    } else {
      const diff = totalGastosReal - totalGastosPlan;
      if (diff > 0) {
        elGastosTotal.textContent = '+' + fmt(diff);
        elGastosTotal.className = 'plan-diff negativo';
      } else if (diff < 0) {
        elGastosTotal.textContent = '-' + fmt(Math.abs(diff));
        elGastosTotal.className = 'plan-diff positivo';
      } else {
        elGastosTotal.textContent = '✓ Exacto';
        elGastosTotal.className = 'plan-diff neutro';
      }
    }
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
  if (!e.target.classList.contains('plan-input')) return;

  actualizarDiferencias();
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
    plan_salario1:   parseFloat(document.getElementById('p-salario1')?.value)   || 0,
    plan_salario2:   parseFloat(document.getElementById('p-salario2')?.value)   || 0,
    plan_ss:         parseFloat(document.getElementById('p-ss')?.value)         || 0,
    plan_veterano:   parseFloat(document.getElementById('p-veterano')?.value)   || 0,
    plan_pensiones:  parseFloat(document.getElementById('p-pensiones')?.value)  || 0,
    plan_bonos:      parseFloat(document.getElementById('p-bonos')?.value)      || 0,
    plan_regalos:    parseFloat(document.getElementById('p-regalos')?.value)    || 0,
    plan_inversiones: parseFloat(document.getElementById('p-inversiones')?.value) || 0,
    plan_reintegros: parseFloat(document.getElementById('p-reintegros')?.value) || 0,
    plan_prestamos:  parseFloat(document.getElementById('p-prestamos')?.value)  || 0,
    plan_matricula:  parseFloat(document.getElementById('p-matricula')?.value)  || 0,
    plan_vivienda:   parseFloat(document.getElementById('p-vivienda')?.value)   || 0,
    plan_tarjeta:    parseFloat(document.getElementById('p-tarjeta')?.value)    || 0,
    plan_otra:       parseFloat(document.getElementById('p-otra')?.value)       || 0,
    plan_deudas_total: parseFloat(document.getElementById('p-deudas')?.value)   || 0,
    plan_hogar:      parseFloat(document.getElementById('p-hogar')?.value)      || 0,
    plan_transp:     parseFloat(document.getElementById('p-transp')?.value)     || 0,
    plan_salud:      parseFloat(document.getElementById('p-salud')?.value)      || 0,
    plan_alimentos:  parseFloat(document.getElementById('p-alimentos')?.value)  || 0,
    plan_familia:    parseFloat(document.getElementById('p-familia')?.value)    || 0,
    plan_proteccion: parseFloat(document.getElementById('p-proteccion')?.value) || 0,
    plan_otros_gastos: parseFloat(document.getElementById('p-otros-gastos')?.value) || 0,
    plan_gastos_total: parseFloat(document.getElementById('p-gastos-total')?.value) || 0,
    plan_ahorros:    parseFloat(document.getElementById('p-ahorros')?.value)    || 0,
    plan_cuenta_ahorros: parseFloat(document.getElementById('p-cuenta-ahorros')?.value) || 0,
    plan_ahorros_inversiones: parseFloat(document.getElementById('p-ahorros-inversiones')?.value) || 0,
    plan_emergencias: parseFloat(document.getElementById('p-emergencias')?.value) || 0,
  };

  let payload = { ...datos };
  let lastError = null;

  // Retry automatically if a column is missing from schema.
  for (let intento = 0; intento < 12; intento++) {
    const { error } = await db.from('presupuesto_planeado')
      .upsert(payload, { onConflict: 'email,mes,anio' });

    if (!error) {
      alert('¡Presupuesto planeado guardado!');
      actualizarDiferencias();
      return;
    }

    lastError = error;
    const msg = error.message || '';
    const missingMatch = msg.match(/Could not find the '([^']+)' column/);

    if (missingMatch && missingMatch[1] && Object.prototype.hasOwnProperty.call(payload, missingMatch[1])) {
      delete payload[missingMatch[1]];
      continue;
    }

    break;
  }

  if (lastError) {
    alert('Error al guardar: ' + lastError.message);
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
