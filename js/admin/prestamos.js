// ============================================
// MÓDULO PRÉSTAMOS — V11 (fecha_desembolso + dark dinámico)
// ============================================
const State = {
  socios: [], prestamos: [], pagos: [], ahorros: [],
  user: null, ciclo: null, adminCache: {}, saving: false
};

const $id = (id) => document.getElementById(id);
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const money = (v) => `S/ ${(Number(v) || 0).toFixed(2)}`;
const setText = (id, v) => { const el = $id(id); if (el) el.textContent = v; };
const setVal = (id, v) => { const el = $id(id); if (el) el.value = v; };
const c = () => window.bcClient;

// ⭐ INSERT INTELIGENTE: quita columnas inexistentes y reintenta
async function insertSmart(table, obj) {
  let data = { ...obj };
  for (let i = 0; i < 15; i++) {
    const { data: res, error } = await c().from(table).insert([data]).select().single();
    if (!error) return { data: res, error: null };
    const m = (error.message || '').match(/Could not find the '([^']+)' column/);
    if (m && m[1] in data) { delete data[m[1]]; continue; }
    return { data: null, error };
  }
  return { data: null, error: { message: 'Reintentos agotados' } };
}

document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 [PRESTAMOS] DOM cargado');
  initTema();
  registrarBotones();
  iniciar();
});

async function iniciar() {
  try {
    const stored = localStorage.getItem('currentUser');
    if (!stored) { location.href = '../index.html'; return; }
    State.user = JSON.parse(stored);
    console.log('✅ [PRESTAMOS] Sesión:', State.user.nombres);

    try { const { data } = await c().from('ciclos').select('*').eq('estado','activo').maybeSingle(); State.ciclo = data; } catch(e){}
    try { const { data } = await c().from('usuarios').select('*').eq('rol','socio').order('nombres'); State.socios = data || []; } catch(e){ State.socios = []; }
    try { const { data } = await c().from('prestamos').select('*').order('created_at', { ascending: false }); State.prestamos = data || []; } catch(e){ State.prestamos = []; }
    try { const { data } = await c().from('pagos_prestamo').select('*').order('fecha_pago', { ascending: false }); State.pagos = data || []; } catch(e){ State.pagos = []; }
    try { const { data } = await c().from('ahorros').select('usuario_id, monto'); State.ahorros = data || []; } catch(e){ State.ahorros = []; }

    const ids = [...new Set(State.prestamos.map(p=>p.aprobado_por).concat(State.pagos.map(x=>x.registrado_por)))].filter(Boolean);
    if (ids.length) {
      try {
        const { data } = await c().from('usuarios').select('id, nombres, apellidos').in('id', ids);
        (data||[]).forEach(u => State.adminCache[u.id] = `${u.nombres} ${u.apellidos}`);
      } catch(e){}
    }
    setText('adminNombre', State.user.nombres);
    renderKPIs();
    renderTabla();
    console.log('✅ [PRESTAMOS] Módulo iniciado -', State.prestamos.length, 'préstamos');
  } catch (e) { console.error('❌ [PRESTAMOS]:', e); }
}

// ============================================================
// ⭐ DARK MODE DINÁMICO (iconos + sidebar + botón reaccionan)
// ============================================================
function initTema() {
  // Inyectar CSS de dark mode dinámico
  if (!$id('darkModeStyles')) {
    const style = document.createElement('style');
    style.id = 'darkModeStyles';
    style.textContent = `
      /* Transición suave */
      body, .sidebar, .sidebar a, .topbar, .card, .panel, .modal, .modal-content,
      .data-table, .data-table th, .data-table td, .action-btn, .status-badge,
      .metric-card, .kpi-card, input, select, textarea {
        transition: background-color .3s, color .3s, border-color .3s;
      }
      /* Sidebar oscuro */
      body.dark-mode .sidebar, body.dark-mode aside.sidebar {
        background: linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%) !important;
      }
      body.dark-mode .sidebar a { color: #c7d2fe !important; }
      body.dark-mode .sidebar a:hover, body.dark-mode .sidebar a.active {
        background: #7c3aed !important; color: #fff !important;
      }
      /* Iconos del nav: en dark se ven más brillantes */
      body.dark-mode .sidebar a span, body.dark-mode .nav-icon {
        filter: drop-shadow(0 0 2px rgba(255,255,255,.4));
      }
      /* Topbar y contenido */
      body.dark-mode { background: #0f172a !important; color: #e2e8f0 !important; }
      body.dark-mode .topbar, body.dark-mode header { background: #1e293b !important; color: #f1f5f9 !important; }
      body.dark-mode .card, body.dark-mode .panel, body.dark-mode .metric-card, body.dark-mode .kpi-card {
        background: #1e293b !important; color: #e2e8f0 !important; border-color: #334155 !important;
      }
      body.dark-mode .modal, body.dark-mode .modal-content { background: #1e293b !important; color: #f1f5f9 !important; }
      body.dark-mode input, body.dark-mode select, body.dark-mode textarea {
        background: #0f172a !important; color: #f1f5f9 !important; border-color: #334155 !important;
      }
      body.dark-mode .data-table th { background: #0f172a !important; color: #94a3b8 !important; }
      body.dark-mode .data-table td { color: #e2e8f0 !important; border-color: #334155 !important; }
      body.dark-mode .action-btn { background: #334155 !important; color: #fff !important; }
      /* Botón de tema: el ícono cambia */
      #themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle {
        font-size: 1.2rem !important; cursor: pointer !important;
      }
    `;
    document.head.appendChild(style);
  }

  // Aplicar tema guardado
  if (localStorage.getItem('bc_theme') === 'dark') {
    document.body.classList.add('dark-mode');
  }

  const aplicarIconos = () => {
    const dark = document.body.classList.contains('dark-mode');
    // Cambiar ícono del botón de tema
    document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle').forEach(b => {
      b.textContent = dark ? '☀️' : '🌙';
      b.title = dark ? 'Modo claro' : 'Modo oscuro';
    });
    // Cambiar íconos del sidebar (si usan emoji, los reemplazamos por versión "oscura")
    document.querySelectorAll('.sidebar a, aside.sidebar a, nav a').forEach(a => {
      const icon = a.querySelector('.nav-icon') || a.firstChild;
      if (icon && icon.nodeType === 3) {
        // Si el primer nodo es texto con emoji, lo envolvemos
        const m = icon.textContent.match(/^[^\w\s]*\s/);
        if (m) {
          const span = document.createElement('span');
          span.className = 'nav-icon';
          span.textContent = icon.textContent.slice(0, m[0].length);
          icon.textContent = icon.textContent.slice(m[0].length);
          a.insertBefore(span, a.firstChild);
        }
      }
    });
  };

  // Delegación: cualquier clic en el toggle
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme]');
    if (t) {
      document.body.classList.toggle('dark-mode');
      const dark = document.body.classList.contains('dark-mode');
      localStorage.setItem('bc_theme', dark ? 'dark' : 'light');
      aplicarIconos();
      // Re-renderizar gráficos si existen
      if (typeof renderGraficos === 'function') { try { renderGraficos(); } catch(err){} }
    }
  });

  // API global para otros módulos
  window.toggleDarkMode = window.cambiarTema = () => {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
    aplicarIconos();
  };

  setTimeout(aplicarIconos, 100);
}

// ============================================================
// BOTONES
// ============================================================
function registrarBotones() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    if (a === 'nuevo-prestamo') abrirModalPrestamo();
    if (a === 'guardar-prestamo') guardarPrestamo();
    if (a === 'registrar-pago') abrirModalPago(t.dataset.id || null);
    if (a === 'guardar-pago') guardarPago();
    if (a === 'ver-detalle') verDetalle(t.dataset.id);
    if (a === 'abrir-pago') abrirModalPago(t.dataset.id);
    if (a === 'eliminar') eliminar(t.dataset.id);
    if (a === 'cerrar-modal') cerrarModal(t.dataset.modal);
  });

  const bind = (ids, fn) => ids.forEach(i => {
    const el = $id(i);
    if (el && !el.dataset.wired) {
      el.dataset.wired = '1';
      el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    }
  });
  bind(['btnNuevoPrestamo','btnNuevo','nuevoPrestamoBtn','abrirNuevoPrestamo'], abrirModalPrestamo);
  bind(['savePrestamoBtn','btnGuardarPrestamo','btnDesembolsar','desembolsarBtn'], guardarPrestamo);
  bind(['btnRegistrarPago','btnNuevoPago','registrarPagoBtn'], () => abrirModalPago(null));
  bind(['savePagoBtn','btnGuardarPago'], guardarPago);
  bind(['closeModalPrestamo','cancelModalPrestamo'], () => cerrarModal('modalPrestamo'));
  bind(['closeModalPago','cancelModalPago'], () => cerrarModal('modalPago'));

  document.querySelectorAll('button, .btn, a.btn').forEach(b => {
    if (b.dataset.wired) return;
    const txt = (b.textContent || '').trim().toLowerCase();
    if (txt === 'desembolsar' || txt === 'desembolsar préstamo') {
      b.dataset.wired='1';
      b.addEventListener('click', (e)=>{e.preventDefault();e.stopPropagation();guardarPrestamo();});
    }
    if (txt === 'nuevo préstamo' || txt === '+ nuevo préstamo') {
      b.dataset.wired='1';
      b.addEventListener('click', (e)=>{e.preventDefault();e.stopPropagation();abrirModalPrestamo();});
    }
  });

  ['prestamoMonto','prestamoTasa','prestamoPlazo'].forEach(id => {
    const el = $id(id); if (el) el.addEventListener('input', calcularResumen);
  });
  const s = $id('searchPrestamos'); if (s) s.addEventListener('input', renderTabla);
  const pm = $id('pagoMetodo');
  if (pm) pm.addEventListener('change', (e) => {
    const g = $id('pagoGrupoOp'); if (g) g.style.display = e.target.value === 'Efectivo' ? 'none' : 'block';
  });
  const ps = $id('pagoPrestamo'); if (ps) ps.addEventListener('change', () => sugerirCuota(ps.value));
  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal-overlay') && e.target.dataset.modal)
      cerrarModal(e.target.dataset.modal);
  });
  console.log('✅ [PRESTAMOS] Eventos registrados');
}

function cerrarModal(id) { const m = $id(id); if (m) m.classList.remove('active'); }
const abrir = (id) => { const m = $id(id); if (m) m.classList.add('active'); };

// ============================================================
// KPIs + TABLA
// ============================================================
function renderKPIs() {
  const activos = State.prestamos.filter(p => p.estado === 'activo');
  const morosos = State.prestamos.filter(p => p.estado === 'moratorio');
  const pagados = State.prestamos.filter(p => p.estado === 'pagado');
  const enCampo = State.prestamos.filter(p => p.estado !== 'pagado').reduce((s,p)=>s+parseFloat(p.saldo_pendiente||0),0);
  const intereses = State.prestamos.reduce((s,p)=>s+parseFloat(p.monto_interes||0),0);
  setText('kpiActivos', activos.length);
  setText('kpiMoratorios', morosos.length);
  setText('kpiPagados', pagados.length);
  setText('kpiPrestado', money(enCampo));
  setText('kpiInteres', money(intereses));
  setText('kpiEnCampo', money(enCampo));
  setText('kpiCuotaSemana', money(activos.reduce((s,p)=>s+parseFloat(p.cuota_semanal||0),0)));
  // ⭐ FIX: actualizar las pills de filtro
  setText('countTodos', State.prestamos.length);
  setText('countActivos', activos.length);
  setText('countMorosos', morosos.length);
  setText('countPagados', pagados.length);
}

function nombreSocio(id){ const s = State.socios.find(x=>x.id===id); return s ? `${s.nombres} ${s.apellidos}` : '—'; }
function adminName(id){ return (id && State.adminCache[id]) || 'Sistema'; }

function renderTabla() {
  const tb = $id('tbodyPrestamos'); if (!tb) return;
  if (!State.prestamos.length) { tb.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px">📭 Sin préstamos</td></tr>`; return; }
  tb.innerHTML = State.prestamos.map(p => {
    const prog = p.monto_total>0 ? Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100) : 0;
    const cls = p.estado==='moratorio'?'status-moratorio':p.estado==='pagado'?'status-pagado':'status-activo';
    return `<tr>
      <td><strong>${nombreSocio(p.usuario_id)}</strong></td>
      <td><strong>${money(p.monto_solicitado||p.monto_total)}</strong><br><small>${p.tasa_interes||0}% · ${p.plazo_semanas||0} sem</small></td>
      <td>${money(p.cuota_semanal)}</td>
      <td><strong>${money(p.saldo_pendiente)}</strong><br><small>${prog}% pagado</small></td>
      <td>${p.fecha_vencimiento?new Date(p.fecha_vencimiento).toLocaleDateString('es-PE'):'—'}</td>
      <td>👤 ${adminName(p.aprobado_por)}</td>
      <td><span class="status-badge ${cls}">${(p.estado||'').toUpperCase()}</span></td>
      <td>
        <button class="action-btn" data-action="ver-detalle" data-id="${p.id}">👁️</button>
        ${p.estado!=='pagado'?`<button class="action-btn" data-action="abrir-pago" data-id="${p.id}">💵</button>`:''}
        <button class="action-btn" data-action="eliminar" data-id="${p.id}">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

// ============================================================
// MODAL NUEVO PRÉSTAMO
// ============================================================
function abrirModalPrestamo() {
  const sel = $id('prestamoSocio');
  if (sel) {
    sel.removeAttribute('required');
    sel.innerHTML = '<option value="">— Seleccionar Socio —</option>' + State.socios.map(s => {
      const ah = State.ahorros.filter(a=>a.usuario_id===s.id).reduce((x,a)=>x+parseFloat(a.monto||0),0);
      return `<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI ${s.dni}) — Cap: ${money(r2(ah*3))}</option>`;
    }).join('');
    sel.value = '';
  }
  setVal('prestamoTasa','10'); setVal('prestamoPlazo','4');
  const btn = $id('savePrestamoBtn'); if (btn) { btn.type='button'; btn.disabled=false; btn.textContent='Desembolsar'; }
  calcularResumen();
  abrir('modalPrestamo');
}

function calcularResumen() {
  const m = parseFloat($id('prestamoMonto')?.value) || 0;
  const t = parseFloat($id('prestamoTasa')?.value) || 0;
  const pl = parseInt($id('prestamoPlazo')?.value) || 0;
  const cont = $id('resumenPrestamo');
  if (m > 0 && t > 0 && pl > 0) {
    const i = r2(m * t / 100), tot = r2(m + i), cu = r2(tot / pl);
    setText('resInteres', money(i)); setText('resTotal', money(tot)); setText('resCuota', money(cu));
    setText('resVence', new Date(Date.now() + pl * 7 * 864e5).toLocaleDateString('es-PE'));
    if (cont) cont.style.display = 'block';
  } else if (cont) { cont.style.display = 'none'; }
}

// ============================================================
// ⭐ GUARDAR PRÉSTAMO — CON fecha_desembolso (FIX DEL 400)
// ============================================================
async function guardarPrestamo() {
  if (State.saving) { console.warn('⏳ Ya hay guardado en curso'); return; }
  State.saving = true;

  const btn = $id('savePrestamoBtn');
  const selSocio = $id('prestamoSocio');
  const selMonto = $id('prestamoMonto');
  const selTasa  = $id('prestamoTasa');
  const selPlazo = $id('prestamoPlazo');

  if (!selSocio || !selSocio.value) {
    alert('⚠️ Selecciona un socio de la lista.');
    selSocio?.focus();
    State.saving=false; return;
  }
  const m = r2(parseFloat(selMonto?.value) || 0);
  const t = parseFloat(selTasa?.value) || 0;
  const pl = parseInt(selPlazo?.value) || 0;
  if (m <= 0) { alert('⚠️ Ingresa un monto válido'); State.saving=false; return; }
  if (t <= 0) { alert('⚠️ Ingresa una tasa válida'); State.saving=false; return; }
  if (pl <= 0) { alert('⚠️ Ingresa un plazo válido'); State.saving=false; return; }

  if (btn) { btn.disabled = true; btn.textContent = '⏳ Desembolsando...'; }

  try {
    const uid = selSocio.value;
    const ah = State.ahorros.filter(a=>a.usuario_id===uid).reduce((x,a)=>x+parseFloat(a.monto||0),0);
    if (m > ah*3) {
      alert(`⚠️ Monto excede capacidad (3x ahorros = ${money(r2(ah*3))})`);
      State.saving=false; if(btn){btn.disabled=false;btn.textContent='Desembolsar';} return;
    }

    const i = r2(m * t / 100), tot = r2(m + i), cu = r2(tot / pl);
    const ahora = new Date();
    const fechaStr = ahora.toISOString().split('T')[0];
    const horaStr = ahora.toTimeString().split(' ')[0].substring(0,5);
    const vencimientoStr = new Date(ahora.getTime() + pl * 7 * 864e5).toISOString().split('T')[0];

    const { data, error } = await insertSmart('prestamos', {
      usuario_id: uid,
      monto_solicitado: m, monto_total: tot, monto_interes: i, tasa_interes: t,
      plazo_semanas: pl, cuota_semanal: cu, saldo_pendiente: tot,
      capital_pagado: 0, interes_pagado: 0, estado: 'activo',
      // ⭐ FIX: ambas fechas, la columna NOT NULL es fecha_desembolso
      fecha_desembolso: fechaStr,
      fecha_aprobacion: fechaStr,
      hora_registro: horaStr,
      fecha_vencimiento: vencimientoStr,
      semana_numero: Math.ceil(ahora.getDate() / 7),
      aprobado_por: State.user.id,
      ciclo_id: State.ciclo?.id || null,
      aval: $id('prestamoAval')?.value || null,
      observaciones: $id('prestamoObservaciones')?.value || null
    });

    if (error) {
      console.error('❌ [GUARDAR] Error:', error);
      alert('❌ Error: ' + (error.message || JSON.stringify(error)));
    } else {
      console.log('✅ [GUARDAR] Éxito:', data);
      alert(`✅ Préstamo desembolsado a ${nombreSocio(uid)}\nTotal: ${money(tot)} · Cuota: ${money(cu)}/sem`);
      cerrarModal('modalPrestamo');
      await iniciar();
    }
  } catch (e) {
    console.error('❌ [GUARDAR] Excepción:', e);
    alert('❌ Error: ' + e.message);
  } finally {
    State.saving = false;
    if (btn) { btn.disabled = false; btn.textContent = 'Desembolsar'; }
  }
}

// ============================================================
// MODAL PAGO
// ============================================================
function abrirModalPago(pid) {
  const sel = $id('pagoPrestamo');
  if (sel) {
    const activos = State.prestamos.filter(p => p.estado !== 'pagado');
    sel.innerHTML = '<option value="">— Seleccionar —</option>' + activos.map(p => {
      const s = State.socios.find(x=>x.id===p.usuario_id);
      return `<option value="${p.id}" ${p.id===pid?'selected':''}>${s?s.nombres+' '+s.apellidos:'—'} — Saldo ${money(p.saldo_pendiente)}</option>`;
    }).join('');
  }
  setVal('pagoCapital',0); setVal('pagoInteres',0); setVal('pagoComision',0);
  setVal('pagoMetodo','Efectivo'); setVal('pagoOperacion','');
  const g = $id('pagoGrupoOp'); if (g) g.style.display = 'none';
  if (pid) sugerirCuota(pid);
  abrir('modalPago');
}

function sugerirCuota(pid){
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  const saldo = parseFloat(p.saldo_pendiente), cuota = parseFloat(p.cuota_semanal)||0;
  setVal('pagoCapital', r2(Math.min(cuota, saldo)));
  setVal('pagoInteres', r2(Math.max(0, saldo - Math.min(cuota, saldo))));
}

async function guardarPago() {
  if (State.saving) return;
  State.saving = true;
  const btn = $id('savePagoBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Registrando...'; }
  try {
    const pid = $id('pagoPrestamo')?.value;
    const cap = r2(parseFloat($id('pagoCapital')?.value) || 0);
    const inte = r2(parseFloat($id('pagoInteres')?.value) || 0);
    const com = r2(parseFloat($id('pagoComision')?.value) || 0);
    if (!pid) { alert('⚠️ Selecciona un préstamo'); State.saving=false; return; }
    if (cap <= 0 && inte <= 0) { alert('⚠️ Ingresa capital o interés'); State.saving=false; return; }
    const p = State.prestamos.find(x=>x.id===pid);
    if (!p) { alert('❌ Préstamo no encontrado'); State.saving=false; return; }
    const tot = r2(cap + inte + com);
    if (tot > parseFloat(p.saldo_pendiente) + 0.01) {
      alert(`⚠️ Pago ${money(tot)} > saldo ${money(p.saldo_pendiente)}`); State.saving=false; return;
    }
    const ahora = new Date();
    const fechaStr = ahora.toISOString().split('T')[0];
    const horaStr = ahora.toTimeString().split(' ')[0].substring(0,5);

    // ⭐ FIX: agregar monto_pagado para evitar error 400
    const { error } = await insertSmart('pagos_prestamo', {
      prestamo_id: pid, usuario_id: p.usuario_id,
      monto_capital: cap, monto_interes: inte, comision: com, monto_total: tot,
      monto_pagado: tot,
      metodo_pago: ($id('pagoMetodo')?.value || 'Efectivo').toLowerCase(),
      numero_operacion: $id('pagoOperacion')?.value || null,
      fecha_pago: fechaStr, hora_registro: horaStr,
      registrado_por: State.user.id
    });
    if (error) throw new Error(error.message);

    const nuevoSaldo = Math.max(0, r2(parseFloat(p.saldo_pendiente) - tot));
    await c().from('prestamos').update({
      capital_pagado: r2(parseFloat(p.capital_pagado||0) + cap),
      interes_pagado: r2(parseFloat(p.interes_pagado||0) + inte),
      saldo_pendiente: nuevoSaldo,
      estado: nuevoSaldo <= 0 ? 'pagado' : p.estado
    }).eq('id', pid);

    alert(nuevoSaldo <= 0 ? '🎉 ¡Préstamo liquidado!' : `✅ Pago registrado. Nuevo saldo: ${money(nuevoSaldo)}`);
    cerrarModal('modalPago');
    await iniciar(); // ← esto actualiza KPIs + pills + tabla
  } catch (e) { console.error('❌ [PAGO]:', e); alert('❌ Error: ' + e.message); }
  finally { State.saving = false; if (btn) { btn.disabled = false; btn.textContent = 'Registrar Pago'; } }
}

// ============================================================
// DETALLE + ELIMINAR
// ============================================================
function verDetalle(pid) {
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  const s = State.socios.find(x=>x.id===p.usuario_id);
  const pagos = State.pagos.filter(d=>d.prestamo_id===pid);
  const prog = p.monto_total>0 ? Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100) : 0;
  const body = $id('detallePrestamoBody'); if(!body) return;
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--border,#ddd);padding-bottom:12px;margin-bottom:16px">
      <div><div style="font-size:1.15rem;font-weight:800">${s?s.nombres+' '+s.apellidos:'—'}</div>
      <small>DNI: ${s?.dni||'—'}</small></div>
      <span class="status-badge ${p.estado==='moratorio'?'status-moratorio':p.estado==='pagado'?'status-pagado':'status-activo'}">${(p.estado||'').toUpperCase()}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      ${[['👤 Aprobado por', adminName(p.aprobado_por)],
         ['📅 Fecha', (p.fecha_desembolso||p.fecha_aprobacion)?new Date(p.fecha_desembolso||p.fecha_aprobacion).toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'—'],
         ['🕐 Hora', p.hora_registro||'—'],
         ['📆 Semana', `Sem ${p.semana_numero||'—'}`],
         ['Monto', money(p.monto_solicitado||p.monto_total)],
         ['Tasa', (p.tasa_interes||0)+'%'],
         ['Plazo', (p.plazo_semanas||0)+' semanas'],
         ['Cuota', money(p.cuota_semanal)],
         ['Total', money(p.monto_total)],
         ['Saldo', money(p.saldo_pendiente)]].map(x=>`
        <div style="background:var(--bg-page,#f8fafc);border:1px solid var(--border,#e5e7eb);border-radius:10px;padding:10px">
          <div style="font-size:.68rem;color:var(--text-muted,#888);text-transform:uppercase;font-weight:700">${x[0]}</div>
          <div style="font-weight:600">${x[1]}</div></div>`).join('')}
    </div>
    <div style="margin:16px 0"><div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:4px">
      <span>Progreso</span><strong>${prog}%</strong></div>
      <div style="background:var(--border,#ddd);border-radius:8px;height:10px;overflow:hidden">
      <div style="width:${prog}%;height:100%;background:linear-gradient(90deg,#10b981,#34d399)"></div></div></div>
    <h4>💳 Pagos (${pagos.length})</h4>
    ${pagos.length?pagos.map(x=>`<div style="font-size:.82rem;padding:6px 0;border-bottom:1px solid var(--border,#eee)">
      ${new Date(x.fecha_pago).toLocaleDateString('es-PE')} 🕐${x.hora_registro||''} — <strong>${money(x.monto_total)}</strong>
      (C:${money(x.monto_capital)} I:${money(x.monto_interes)}) · ${x.metodo_pago||'efectivo'}</div>`).join('')
      :'<p style="color:var(--text-muted,#888)">Sin pagos aún</p>'}
    ${p.aval?`<div style="margin-top:12px;padding:10px;background:var(--bg-page,#f8fafc);border-left:3px solid #f59e0b;border-radius:8px">🛡️ Aval: <strong>${p.aval}</strong></div>`:''}`;
  abrir('modalDetallePrestamo');
}

async function eliminar(pid) {
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  if(!confirm(`¿Eliminar préstamo de ${nombreSocio(p.usuario_id)} por ${money(p.monto_total)}?`)) return;
  const { error } = await c().from('prestamos').delete().eq('id', pid);
  if (error) alert('❌ ' + error.message); else await iniciar();
}

window.abrirModalPrestamo = abrirModalPrestamo; window.nuevoPrestamo = abrirModalPrestamo;
window.guardarPrestamo = guardarPrestamo; window.abrirModalPago = abrirModalPago;
window.registrarPago = () => abrirModalPago(null); window.guardarPago = guardarPago;
window.verDetallePrestamo = verDetalle; window.verDetalle = verDetalle;
window.eliminarPrestamo = eliminar; window.calcularResumen = calcularResumen; window.cerrarModal = cerrarModal;

// Fix visual resumen
(function(){
  const style = document.createElement('style');
  style.textContent = `
    #resumenPrestamo, .resumen-prestamo { background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%) !important; border: 1px solid #6366f1 !important; border-radius: 12px !important; padding: 14px !important; }
    #resumenPrestamo *, .resumen-prestamo * { color: #ffffff !important; }
    #resInteres, #resTotal, #resCuota, #resVence { color: #fbbf24 !important; font-weight: 800 !important; font-size: 1.15rem !important; }
  `;
  document.head.appendChild(style);
})();

// ============================================
// ⭐ SISTEMA DE MODALES (reemplaza alert nativo)
// ============================================
(function () {
  // Inyectar estilos
  const css = document.createElement('style');
  css.textContent = `
    .bc-modal-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,.55);
      backdrop-filter: blur(4px); z-index: 99999;
      display: flex; align-items: center; justify-content: center;
      opacity: 0; transition: opacity .25s ease; padding: 20px;
    }
    .bc-modal-overlay.show { opacity: 1; }
    .bc-modal-box {
      background: linear-gradient(160deg, #ffffff 0%, #f5f3ff 100%);
      border-radius: 20px; padding: 32px 28px 24px;
      max-width: 420px; width: 100%; text-align: center;
      box-shadow: 0 25px 60px rgba(124,58,237,.35), 0 0 0 1px rgba(124,58,237,.15);
      transform: scale(.85) translateY(20px); transition: transform .3s cubic-bezier(.34,1.56,.64,1);
      position: relative; overflow: hidden;
    }
    .bc-modal-overlay.show .bc-modal-box { transform: scale(1) translateY(0); }
    body.dark-mode .bc-modal-box {
      background: linear-gradient(160deg, #1e1b4b 0%, #0f172a 100%);
      box-shadow: 0 25px 60px rgba(0,0,0,.6), 0 0 0 1px rgba(139,92,246,.3);
      color: #e2e8f0;
    }
    .bc-modal-box::before {
      content: ''; position: absolute; top: 0; left: 0; right: 0; height: 5px;
      background: linear-gradient(90deg, #7c3aed, #d946ef, #7c3aed);
      background-size: 200% 100%; animation: bcShine 2s linear infinite;
    }
    @keyframes bcShine { 0%{background-position:0 0} 100%{background-position:200% 0} }
    .bc-modal-icon {
      width: 72px; height: 72px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: 2.2rem; margin: 0 auto 16px;
      animation: bcPop .4s cubic-bezier(.34,1.56,.64,1) .1s both;
    }
    @keyframes bcPop { from{transform:scale(0)} to{transform:scale(1)} }
    .bc-modal-icon.success { background: rgba(16,185,129,.15); }
    .bc-modal-icon.error   { background: rgba(239,68,68,.15); }
    .bc-modal-icon.warning { background: rgba(245,158,11,.15); }
    .bc-modal-icon.info    { background: rgba(124,58,237,.15); }
    .bc-modal-title {
      font-size: 1.3rem; font-weight: 800; margin-bottom: 8px;
      background: linear-gradient(90deg, #7c3aed, #d946ef);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    body.dark-mode .bc-modal-title {
      background: linear-gradient(90deg, #a78bfa, #e879f9);
      -webkit-background-clip: text; background-clip: text;
    }
    .bc-modal-msg {
      font-size: .95rem; color: #475569; line-height: 1.55; margin-bottom: 22px;
      white-space: pre-line;
    }
    body.dark-mode .bc-modal-msg { color: #cbd5e1; }
    .bc-modal-btn {
      background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%);
      color: #fff; border: none; padding: 12px 44px; border-radius: 12px;
      font-size: 1rem; font-weight: 700; cursor: pointer;
      box-shadow: 0 6px 20px rgba(124,58,237,.4);
      transition: transform .15s, box-shadow .15s;
    }
    .bc-modal-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 26px rgba(124,58,237,.5); }
    .bc-modal-btn:active { transform: translateY(0); }
    .bc-modal-close {
      position: absolute; top: 12px; right: 16px; background: none; border: none;
      font-size: 1.2rem; color: #94a3b8; cursor: pointer; padding: 4px;
    }
    .bc-modal-close:hover { color: #7c3aed; }
  `;
  document.head.appendChild(css);

  // Tipos según el emoji inicial del mensaje
  function detectar(msg) {
    if (/✅|🎉/.test(msg)) return { t: 'success', icon: '✅', title: '¡Éxito!' };
    if (/❌/.test(msg))    return { t: 'error',   icon: '❌', title: 'Error' };
    if (/⚠️/.test(msg))    return { t: 'warning', icon: '⚠️', title: 'Atención' };
    return { t: 'info', icon: 'ℹ️', title: 'Información' };
  }

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  window.BCModal = {
    show(title, message, type = 'info', onOk) {
      const overlay = document.createElement('div');
      overlay.className = 'bc-modal-overlay';
      overlay.innerHTML = `
        <div class="bc-modal-box">
          <button class="bc-modal-close" aria-label="Cerrar">✕</button>
          <div class="bc-modal-icon ${type}">${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}</div>
          <div class="bc-modal-title">${esc(title)}</div>
          <div class="bc-modal-msg">${esc(message)}</div>
          <button class="bc-modal-btn">Aceptar</button>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('show'));

      const cerrar = () => {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 250);
        document.removeEventListener('keydown', onKey);
        if (onOk) try { onOk(); } catch (e) {}
      };
      const onKey = (e) => { if (e.key === 'Enter' || e.key === 'Escape') cerrar(); };

      overlay.querySelector('.bc-modal-btn').addEventListener('click', cerrar);
      overlay.querySelector('.bc-modal-close').addEventListener('click', cerrar);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });
      document.addEventListener('keydown', onKey);
      setTimeout(() => overlay.querySelector('.bc-modal-btn').focus(), 300);
    },
    success(title, msg, cb) { this.show(title, msg, 'success', cb); },
    error(title, msg, cb)   { this.show(title, msg, 'error', cb); },
    warning(title, msg, cb) { this.show(title, msg, 'warning', cb); }
  };

  // ⭐ Sobrescribir alert nativo → todos los alert() del código se vuelven modales
  window.alert = function (msg) {
    const d = detectar(msg);
    const limpio = msg.replace(/^[✅❌⚠️🎉ℹ️]\s*/, '');
    window.BCModal.show(d.title, limpio, d.t);
  };

  console.log('✨ [MODAL] Sistema de modales activo (alert reemplazado)');
})();