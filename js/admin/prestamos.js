// ============================================
// MÓDULO PRÉSTAMOS — V13 (tabla alineada + búsqueda + responsive)
// ============================================
const State = {
  socios: [], prestamos: [], pagos: [], ahorros: [],
  user: null, ciclo: null, adminCache: {}, saving: false, filter: 'todos'
};

const $id = (id) => document.getElementById(id);
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const money = (v) => `S/ ${(Number(v) || 0).toFixed(2)}`;
const setText = (id, v) => { const el = $id(id); if (el) el.textContent = v; };
const setVal = (id, v) => { const el = $id(id); if (el) el.value = v; };
const c = () => window.bcClient;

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
  registrarBotones();
  iniciar();
});

async function iniciar() {
  try {
    const stored = localStorage.getItem('currentUser');
    if (!stored) { location.href = '../index.html'; return; }
    State.user = JSON.parse(stored);
    try { const { data } = await c().from('ciclos').select('*').eq('estado','activo').maybeSingle(); State.ciclo = data; } catch(e){}
    try { const { data } = await c().from('usuarios').select('*').eq('rol','socio').order('nombres'); State.socios = data || []; } catch(e){ State.socios = []; }
    try { const { data } = await c().from('prestamos').select('*').order('created_at', { ascending: false }); State.prestamos = data || []; } catch(e){ State.prestamos = []; }
    try { const { data } = await c().from('pagos_prestamo').select('*').order('fecha_pago', { ascending: false }); State.pagos = data || []; } catch(e){ State.pagos = []; }
    try { const { data } = await c().from('ahorros').select('usuario_id, monto'); State.ahorros = data || []; } catch(e){ State.ahorros = []; }
    renderKPIs();
    renderTabla();
  } catch (e) { console.error('❌ [PRESTAMOS]:', e); }
}

function registrarBotones() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    if (a === 'nuevo-prestamo') abrirModalPrestamo();
    if (a === 'guardar-prestamo') guardarPrestamo();
    if (a === 'registrar-pago' || a === 'abrir-pago') abrirModalPago(t.dataset.id || null);
    if (a === 'guardar-pago') guardarPago();
    if (a === 'ver-detalle') verDetalle(t.dataset.id);
    if (a === 'eliminar') eliminar(t.dataset.id);
    if (a === 'cerrar-modal') cerrarModal(t.dataset.modal);
  });

  const bind = (ids, fn) => ids.forEach(i => {
    const el = $id(i);
    if (el && !el.dataset.wired) { el.dataset.wired='1'; el.addEventListener('click', (e)=>{e.preventDefault();e.stopPropagation();fn();}); }
  });
  bind(['btnNuevoPrestamo','btnNuevo','nuevoPrestamoBtn'], abrirModalPrestamo);
  bind(['savePrestamoBtn','btnGuardarPrestamo','btnDesembolsar'], guardarPrestamo);
  bind(['btnRegistrarPago','btnNuevoPago','registrarPagoBtn'], () => abrirModalPago(null));
  bind(['savePagoBtn','btnGuardarPago'], guardarPago);
  bind(['closeModalPrestamo','cancelModalPrestamo'], () => cerrarModal('modalPrestamo'));
  bind(['closeModalPago','cancelModalPago'], () => cerrarModal('modalPago'));

  document.querySelectorAll('.pill').forEach(pill => {
    if (pill.dataset.wired) return;
    pill.dataset.wired = '1';
    pill.addEventListener('click', () => {
      document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      let f = (pill.dataset.filter || 'todos').toLowerCase();
      if (f === 'morosos') f = 'moratorio';
      State.filter = f;
      renderTabla();
    });
  });

  const inputs = [$id('searchPrestamos'), ...document.querySelectorAll('input[placeholder*="uscar"]')];
  inputs.forEach(inp => {
    if (!inp || inp.dataset.wired) return;
    inp.dataset.wired = '1';
    inp.addEventListener('input', renderTabla);
  });

  ['prestamoMonto','prestamoTasa','prestamoPlazo'].forEach(id => {
    const el = $id(id); if (el) el.addEventListener('input', calcularResumen);
  });
  const ps = $id('pagoPrestamo'); if (ps) ps.addEventListener('change', () => sugerirCuota(ps.value));
  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal-overlay') && e.target.dataset.modal)
      cerrarModal(e.target.dataset.modal);
  });
}
function cerrarModal(id) { const m = $id(id); if (m) m.classList.remove('active'); }
const abrir = (id) => { const m = $id(id); if (m) m.classList.add('active'); };
const getSearch = () => {
  const el = $id('searchPrestamos') || [...document.querySelectorAll('input')].find(i=>/buscar/i.test(i.placeholder||''));
  return (el?.value || '').trim().toLowerCase();
};

function renderKPIs() {
  const activos = State.prestamos.filter(p => p.estado === 'activo');
  const morosos = State.prestamos.filter(p => p.estado === 'moratorio');
  const pagados = State.prestamos.filter(p => p.estado === 'pagado');
  const enCampo = State.prestamos.filter(p => p.estado !== 'pagado').reduce((s,p)=>s+parseFloat(p.saldo_pendiente||0),0);
  setText('kpiActivos', activos.length);
  setText('kpiMoratorios', morosos.length);
  setText('kpiPagados', pagados.length);
  setText('kpiPrestado', money(enCampo));
  setText('kpiEnCampo', money(enCampo));
  setText('countTodos', State.prestamos.length);
  setText('countActivos', activos.length);
  setText('countMorosos', morosos.length);
  setText('countPagados', pagados.length);
}

function nombreSocio(id){ const s = State.socios.find(x=>x.id===id); return s ? `${s.nombres} ${s.apellidos}` : '—'; }
function adminName(id){ return (id && State.adminCache[id]) || 'Sistema'; }

function renderTabla() {
  const tb = $id('tbodyPrestamos'); if (!tb) return;
  let rows = State.prestamos;
  if (State.filter && State.filter !== 'todos') rows = rows.filter(p => p.estado === State.filter);
  const q = getSearch();
  if (q) rows = rows.filter(p => {
    const s = State.socios.find(x=>x.id===p.usuario_id);
    const txt = `${nombreSocio(p.usuario_id)} ${s?.dni||''}`.toLowerCase();
    return txt.includes(q);
  });
  if (!rows.length) {
    tb.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:#888">📭 Sin préstamos</td></tr>`;
    return;
  }
  tb.innerHTML = rows.map(p => {
    const prog = p.monto_total>0 ? Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100) : 0;
    const cls = p.estado==='moratorio'?'status-moratorio':p.estado==='pagado'?'status-pagado':'status-activo';
    const s = State.socios.find(x=>x.id===p.usuario_id);
    return `<tr>
      <td><strong>${nombreSocio(p.usuario_id)}</strong><br><small style="color:#888">DNI: ${s?.dni||'—'}</small></td>
      <td><strong>${money(p.monto_solicitado||p.monto_total)}</strong></td>
      <td>${p.tasa_interes||0}% · ${p.plazo_semanas||0} sem</td>
      <td>${money(p.monto_total)}</td>
      <td><strong style="color:${p.saldo_pendiente>0?'#ef4444':'#10b981'}">${money(p.saldo_pendiente)}</strong><br><small style="color:#888">${prog}% pagado</small></td>
      <td>${money(p.cuota_semanal)}</td>
      <td>${p.fecha_vencimiento?new Date(p.fecha_vencimiento).toLocaleDateString('es-PE'):'—'}</td>
      <td><span class="status-badge ${cls}">${(p.estado||'').toUpperCase()}</span></td>
      <td>
        <button class="action-btn" data-action="ver-detalle" data-id="${p.id}" title="Ver">👁️</button>
        ${p.estado!=='pagado'?`<button class="action-btn" data-action="abrir-pago" data-id="${p.id}" title="Pagar">💵</button>`:''}
        <button class="action-btn" data-action="eliminar" data-id="${p.id}" title="Eliminar">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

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

async function guardarPrestamo() {
  if (State.saving) return;
  State.saving = true;
  const btn = $id('savePrestamoBtn');
  const selSocio = $id('prestamoSocio');
  if (!selSocio || !selSocio.value) { alert('⚠️ Selecciona un socio de la lista'); selSocio?.focus(); State.saving=false; return; }
  const m = r2(parseFloat($id('prestamoMonto')?.value) || 0);
  const t = parseFloat($id('prestamoTasa')?.value) || 0;
  const pl = parseInt($id('prestamoPlazo')?.value) || 0;
  if (m <= 0 || t <= 0 || pl <= 0) { alert('⚠️ Revisa monto, tasa y plazo'); State.saving=false; return; }
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Desembolsando...'; }
  try {
    const uid = selSocio.value;
    const ah = State.ahorros.filter(a=>a.usuario_id===uid).reduce((x,a)=>x+parseFloat(a.monto||0),0);
    if (ah > 0 && m > ah*3) { alert(`⚠️ Excede capacidad (3x ahorros = ${money(r2(ah*3))})`); State.saving=false; if(btn){btn.disabled=false;btn.textContent='Desembolsar';} return; }
    const i = r2(m*t/100), tot = r2(m+i), cu = r2(tot/pl);
    const h = new Date();
    const { error } = await insertSmart('prestamos', {
      usuario_id: uid, monto_solicitado: m, monto_total: tot, monto_interes: i, tasa_interes: t,
      plazo_semanas: pl, cuota_semanal: cu, saldo_pendiente: tot, capital_pagado: 0, interes_pagado: 0,
      estado: 'activo',
      fecha_desembolso: h.toISOString().split('T')[0],
      fecha_aprobacion: h.toISOString().split('T')[0],
      hora_registro: h.toTimeString().split(' ')[0].substring(0,5),
      fecha_vencimiento: new Date(h.getTime()+pl*7*864e5).toISOString().split('T')[0],
      semana_numero: Math.ceil(h.getDate()/7),
      aprobado_por: State.user.id, ciclo_id: State.ciclo?.id || null,
      aval: $id('prestamoAval')?.value || null, observaciones: $id('prestamoObservaciones')?.value || null
    });
    if (error) throw new Error(error.message);
    alert(`✅ Préstamo desembolsado a ${nombreSocio(uid)}\nTotal: ${money(tot)} · Cuota: ${money(cu)}/sem`);
    cerrarModal('modalPrestamo');
    await iniciar();
  } catch (e) { alert('❌ ' + e.message); }
  finally { State.saving = false; if (btn) { btn.disabled = false; btn.textContent = 'Desembolsar'; } }
}

function abrirModalPago(pid) {
  const sel = $id('pagoPrestamo');
  if (sel) {
    const activos = State.prestamos.filter(p => p.estado !== 'pagado');
    sel.innerHTML = '<option value="">— Seleccionar —</option>' + activos.map(p =>
      `<option value="${p.id}" ${p.id===pid?'selected':''}>${nombreSocio(p.usuario_id)} — Saldo ${money(p.saldo_pendiente)}</option>`
    ).join('');
    if (pid) sugerirCuota(pid);
  }
  setVal('pagoCapital',0); setVal('pagoInteres',0); setVal('pagoComision',0);
  setVal('pagoMetodo','Efectivo'); setVal('pagoOperacion','');
  const g = $id('pagoGrupoOp'); if (g) g.style.display = 'none';
  abrir('modalPago');
}
function sugerirCuota(pid){
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  const saldo = parseFloat(p.saldo_pendiente), cuota = parseFloat(p.cuota_semanal)||0;
  setVal('pagoCapital', r2(Math.min(cuota, saldo)));
  setVal('pagoInteres', r2(Math.max(0, saldo - Math.min(cuota, saldo))));
}
async function guardarPago() {
  if (State.saving) return; State.saving = true;
  const btn = $id('savePagoBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Registrando...'; }
  try {
    const pid = $id('pagoPrestamo')?.value;
    const cap = r2(parseFloat($id('pagoCapital')?.value)||0), inte = r2(parseFloat($id('pagoInteres')?.value)||0), com = r2(parseFloat($id('pagoComision')?.value)||0);
    if (!pid) throw new Error('Selecciona un préstamo');
    if (cap <= 0 && inte <= 0) throw new Error('Ingresa capital o interés');
    const p = State.prestamos.find(x=>x.id===pid); if (!p) throw new Error('Préstamo no encontrado');
    const tot = r2(cap+inte+com);
    if (tot > parseFloat(p.saldo_pendiente)+0.01) throw new Error(`Pago ${money(tot)} > saldo ${money(p.saldo_pendiente)}`);
    const h = new Date();
    const { error } = await insertSmart('pagos_prestamo', {
      prestamo_id: pid, usuario_id: p.usuario_id, monto_capital: cap, monto_interes: inte,
      comision: com, monto_total: tot, monto_pagado: tot,
      metodo_pago: ($id('pagoMetodo')?.value||'Efectivo').toLowerCase(),
      numero_operacion: $id('pagoOperacion')?.value || null,
      fecha_pago: h.toISOString().split('T')[0], hora_registro: h.toTimeString().split(' ')[0].substring(0,5),
      registrado_por: State.user.id
    });
    if (error) throw new Error(error.message);
    const ns = Math.max(0, r2(parseFloat(p.saldo_pendiente)-tot));
    await c().from('prestamos').update({
      capital_pagado: r2(parseFloat(p.capital_pagado||0)+cap),
      interes_pagado: r2(parseFloat(p.interes_pagado||0)+inte),
      saldo_pendiente: ns, estado: ns<=0?'pagado':p.estado
    }).eq('id', pid);
    alert(ns<=0 ? '🎉 ¡Préstamo liquidado!' : `✅ Pago registrado. Nuevo saldo: ${money(ns)}`);
    cerrarModal('modalPago'); await iniciar();
  } catch (e) { alert('❌ ' + e.message); }
  finally { State.saving = false; if (btn) { btn.disabled = false; btn.textContent = 'Registrar Pago'; } }
}

function verDetalle(pid) {
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  const s = State.socios.find(x=>x.id===p.usuario_id);
  const pagos = State.pagos.filter(d=>d.prestamo_id===pid);
  const prog = p.monto_total>0?Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100):0;
  const body = $id('detallePrestamoBody'); if(!body) return;
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid var(--border,#ddd);padding-bottom:12px;margin-bottom:16px">
      <div><strong style="font-size:1.1rem">${s?s.nombres+' '+s.apellidos:'—'}</strong><br><small>DNI: ${s?.dni||'—'}</small></div>
      <span class="status-badge ${p.estado==='pagado'?'status-pagado':p.estado==='moratorio'?'status-moratorio':'status-activo'}">${(p.estado||'').toUpperCase()}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      ${[['👤 Aprobado por', State.user.nombres],['📅 Fecha',p.fecha_desembolso||p.fecha_aprobacion||'—'],
         ['🕐 Hora',p.hora_registro||'—'],['📆 Semana',`Sem ${p.semana_numero||'—'}`],
         ['Principal',money(p.monto_solicitado||p.monto_total)],['Tasa',(p.tasa_interes||0)+'%'],
         ['Plazo',(p.plazo_semanas||0)+' sem'],['Cuota',money(p.cuota_semanal)],
         ['Total',money(p.monto_total)],['Saldo',money(p.saldo_pendiente)]].map(x=>`
        <div style="background:var(--bg-page,#f8fafc);border:1px solid var(--border,#e5e7eb);border-radius:10px;padding:10px">
          <div style="font-size:.68rem;color:var(--text-muted,#888);text-transform:uppercase;font-weight:700">${x[0]}</div>
          <div style="font-weight:600">${x[1]}</div></div>`).join('')}
    </div>
    <div style="margin:16px 0"><div style="display:flex;justify-content:space-between;font-size:.8rem"><span>Progreso</span><strong>${prog}%</strong></div>
      <div style="background:var(--border,#ddd);border-radius:8px;height:10px;overflow:hidden;margin-top:4px">
      <div style="width:${prog}%;height:100%;background:linear-gradient(90deg,#10b981,#34d399)"></div></div></div>
    <h4>💳 Pagos (${pagos.length})</h4>
    ${pagos.length?pagos.map(x=>`<div style="font-size:.82rem;padding:6px 0;border-bottom:1px solid var(--border,#eee)">
      ${x.fecha_pago} 🕐${x.hora_registro||''} — <strong>${money(x.monto_total)}</strong> (C:${money(x.monto_capital)} I:${money(x.monto_interes)})</div>`).join('')
      :'<p style="color:#888">Sin pagos aún</p>'}`;
  abrir('modalDetallePrestamo');
}
async function eliminar(pid) {
  const p = State.prestamos.find(x=>x.id===pid); if(!p) return;
  if(!confirm(`¿Eliminar préstamo de ${nombreSocio(p.usuario_id)} por ${money(p.monto_total)}?`)) return;
  const { error } = await c().from('prestamos').delete().eq('id', pid);
  if (error) alert('❌ ' + error.message); else await iniciar();
}

window.abrirModalPrestamo=abrirModalPrestamo; window.guardarPrestamo=guardarPrestamo;
window.abrirModalPago=abrirModalPago; window.guardarPago=guardarPago;
window.verDetallePrestamo=verDetalle; window.eliminarPrestamo=eliminar;
window.calcularResumen=calcularResumen; window.cerrarModal=cerrarModal;

(function(){
  const st = document.createElement('style');
  st.textContent = `
    #resumenPrestamo,.resumen-prestamo{background:linear-gradient(135deg,#1e1b4b,#312e81)!important;border:1px solid #6366f1!important;border-radius:12px!important;padding:14px!important}
    #resumenPrestamo *,.resumen-prestamo *{color:#fff!important}
    #resInteres,#resTotal,#resCuota,#resVence{color:#fbbf24!important;font-weight:800!important;font-size:1.1rem!important}`;
  document.head.appendChild(st);
})();