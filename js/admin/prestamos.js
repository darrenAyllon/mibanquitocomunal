// ============================================
// MÓDULO DE PRÉSTAMOS — V7 (Definitivo)
// ============================================
const State = {
  socios: [], prestamos: [], pagos: [], 
  currentUser: null, cicloActivo: null,
  adminCache: {}, filter: 'todos', search: ''
};

const $ = (id) => document.getElementById(id);
const money = (v) => `S/ ${(Number(v) || 0).toFixed(2)}`;
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };
const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };

// INICIALIZACIÓN NO BLOQUEANTE
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 [PRESTAMOS] DOM cargado');
  registrarEventos(); // Registra botones PRIMERO
  iniciarModulo();    // Carga datos DESPUÉS
});

async function iniciarModulo() {
  try {
    const stored = localStorage.getItem('currentUser');
    if (!stored) { location.href = '../index.html'; return; }
    
    State.currentUser = JSON.parse(stored);
    console.log('✅ [PRESTAMOS] Sesión:', State.currentUser.nombres);
    
    await cargarCiclo();
    await cargarDatos();
    console.log('✅ [PRESTAMOS] Módulo iniciado');
  } catch (e) { console.error('❌ [PRESTAMOS] Error:', e.message); }
}

async function cargarCiclo() {
  try {
    const { data } = await window.bcClient.from('ciclos').select('*').eq('estado','activo').maybeSingle();
    State.cicloActivo = data;
  } catch(e){}
}

async function cargarDatos() {
  try {
    const { data: socios } = await window.bcClient.from('usuarios').select('*').eq('rol','socio').order('nombres');
    State.socios = socios || [];
    
    const { data: prestamos } = await window.bcClient.from('prestamos').select('*').order('created_at',{ascending:false});
    State.prestamos = prestamos || [];
    
    const { data: pagos } = await window.bcClient.from('pagos_prestamo').select('*').order('fecha_pago',{ascending:false});
    State.pagos = pagos || [];
    
    await preloadAdmins([...State.prestamos.map(p=>p.aprobado_por), ...State.pagos.map(p=>p.registrado_por)]);
    renderKpis(); renderTabla();
  } catch(e) { console.error('Error cargando datos:', e); }
}

async function preloadAdmins(ids) {
  const validIds = [...new Set(ids||[])].filter(id => id && !State.adminCache[id]);
  if(!validIds.length) return;
  try {
    const { data } = await window.bcClient.from('usuarios').select('id,nombres,apellidos').in('id',validIds);
    if(data) data.forEach(u => State.adminCache[u.id] = `${u.nombres} ${u.apellidos}`);
  } catch(e){}
}

function getAdminName(id) { return id ? (State.adminCache[id] || 'Administrador') : 'Sistema'; }
function getSocio(id) { return State.socios.find(s => s.id === id); }
function nombreSocio(id) { const s=getSocio(id); return s ? `${s.nombres} ${s.apellidos}` : '—'; }

// EVENTOS CON DELEGACIÓN (Nunca fallan)
function registrarEventos() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if(!t) return;
    const action = t.dataset.action;
    const id = t.dataset.id;
    
    switch(action) {
      case 'nuevo-prestamo': abrirModalPrestamo(); break;
      case 'guardar-prestamo': guardarPrestamo(); break;
      case 'abrir-pago': abrirModalPago(id); break;
      case 'guardar-pago': guardarPago(); break;
      case 'ver-detalle': verDetalle(id); break;
      case 'eliminar': eliminarPrestamo(id); break;
      case 'cerrar-modal': cerrarModal(t.dataset.modal); break;
    }
  });

  // Búsqueda y filtros
  const searchInput = $('searchPrestamos');
  if(searchInput) searchInput.addEventListener('input', (e) => { State.search=e.target.value.toLowerCase(); renderTabla(); });
  
  document.addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if(pill && pill.dataset.filter) {
      document.querySelectorAll('.pill').forEach(p=>p.classList.remove('active'));
      pill.classList.add('active');
      State.filter = pill.dataset.filter;
      renderTabla();
    }
  });

  // Resumen en tiempo real
  ['prestamoMonto','prestamoTasa','prestamoPlazo'].forEach(id => {
    const el=$(id); if(el) el.addEventListener('input', calcularResumen);
  });
}

// MODALES Y LÓGICA
function cerrarModal(id) { const m=$(id); if(m) m.classList.remove('active'); }

function abrirModalPrestamo() {
  const sel = $('prestamoSocio');
  if(sel) {
    sel.innerHTML = '<option value="">— Seleccionar Socio —</option>' + 
      State.socios.map(s => `<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI: ${s.dni})</option>`).join('');
  }
  setVal('prestamoTasa','10'); setVal('prestamoPlazo','4');
  calcularResumen();
  const m = $('modalPrestamo'); if(m) m.classList.add('active');
}

function calcularResumen() {
  const m=parseFloat($('prestamoMonto')?.value)||0, t=parseFloat($('prestamoTasa')?.value)||0, p=parseInt($('prestamoPlazo')?.value)||0;
  const c=$('resumenPrestamo');
  if(m>0 && t>0 && p>0) {
    const i=r2(m*t/100), tot=r2(m+i), cu=r2(tot/p);
    setText('resInteres',money(i)); setText('resTotal',money(tot)); setText('resCuota',money(cu));
    setText('resVence', new Date(Date.now()+p*7*864e5).toLocaleDateString('es-PE'));
    if(c) c.style.display='block';
  } else if(c) c.style.display='none';
}

async function guardarPrestamo() {
  const btn=$('savePrestamoBtn'); if(btn){btn.disabled=true;btn.textContent='Desembolsando...';}
  try {
    const sid=$('prestamoSocio').value, m=r2(parseFloat($('prestamoMonto').value)||0), t=parseFloat($('prestamoTasa').value)||0, p=parseInt($('prestamoPlazo').value)||0;
    if(!sid||m<=0||t<=0||p<=0) throw new Error('Completa todos los campos correctamente');
    
    const i=r2(m*t/100), tot=r2(m+i), cu=r2(tot/p);
    const ahora=new Date();
    
    const { error } = await window.bcClient.from('prestamos').insert([{
      usuario_id:sid, monto_solicitado:m, monto_total:tot, monto_interes:i, tasa_interes:t,
      plazo_semanas:p, cuota_semanal:cu, saldo_pendiente:tot, capital_pagado:0, interes_pagado:0,
      estado:'activo', fecha_aprobacion:ahora.toISOString(), hora_registro:ahora.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'}),
      fecha_vencimiento:new Date(ahora.getTime()+p*7*864e5).toISOString().split('T')[0],
      aprobado_por:State.currentUser.id, ciclo_id:State.cicloActivo?.id||null
    }]).select().single();
    
    if(error) throw error;
    alert(`✅ Préstamo desembolsado: ${money(tot)} total, ${money(cu)}/sem`);
    cerrarModal('modalPrestamo'); await cargarDatos();
  } catch(err) { alert('❌ '+err.message); }
  finally { if(btn){btn.disabled=false;btn.textContent='Desembolsar';} }
}

function abrirModalPago(pid) {
  const sel=$('pagoPrestamo');
  if(sel) {
    const activos=State.prestamos.filter(p=>p.estado!=='pagado');
    sel.innerHTML='<option value="">— Seleccionar —</option>'+activos.map(p=>{
      const s=getSocio(p.usuario_id);
      return `<option value="${p.id}" ${p.id===pid?'selected':''}>${s?s.nombres+' '+s.apellidos:'—'} — Saldo ${money(p.saldo_pendiente)}</option>`;
    }).join('');
  }
  setVal('pagoCapital',0); setVal('pagoInteres',0); setVal('pagoComision',0); setVal('pagoMetodo','Efectivo');
  const m=$('modalPago'); if(m) m.classList.add('active');
}

async function guardarPago() {
  const btn=$('savePagoBtn'); if(btn){btn.disabled=true;btn.textContent='Registrando...';}
  try {
    const pid=$('pagoPrestamo')?.value;
    const cap=r2(parseFloat($('pagoCapital')?.value)||0), inte=r2(parseFloat($('pagoInteres')?.value)||0), com=r2(parseFloat($('pagoComision')?.value)||0);
    if(!pid||(cap<=0&&inte<=0)) throw new Error('Selecciona préstamo e ingresa montos');
    
    const p=State.prestamos.find(x=>x.id===pid); if(!p) throw new Error('Préstamo no encontrado');
    const tot=r2(cap+inte+com);
    if(tot>parseFloat(p.saldo_pendiente)+0.01) throw new Error(`Pago excede saldo (${money(p.saldo_pendiente)})`);
    
    const ahora=new Date();
    await window.bcClient.from('pagos_prestamo').insert([{
      prestamo_id:pid, usuario_id:p.usuario_id, monto_capital:cap, monto_interes:inte, comision:com, monto_total:tot,
      metodo_pago:$('pagoMetodo')?.value||'Efectivo', numero_operacion:$('pagoOperacion')?.value||null,
      fecha_pago:ahora.toISOString().split('T')[0], hora_registro:ahora.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'}),
      registrado_por:State.currentUser.id
    }]);
    
    const ns=Math.max(0,r2(parseFloat(p.saldo_pendiente)-tot));
    await window.bcClient.from('prestamos').update({
      capital_pagado:r2(parseFloat(p.capital_pagado||0)+cap), interes_pagado:r2(parseFloat(p.interes_pagado||0)+inte),
      saldo_pendiente:ns, estado:ns<=0?'pagado':p.estado
    }).eq('id',pid);
    
    alert(ns<=0?'🎉 ¡Liquidado!':'✅ Pago registrado');
    cerrarModal('modalPago'); await cargarDatos();
  } catch(err) { alert('❌ '+err.message); }
  finally { if(btn){btn.disabled=false;btn.textContent='Registrar Pago';} }
}

function verDetalle(id) {
  const p=State.prestamos.find(x=>x.id===id); if(!p) return;
  const s=getSocio(p.usuario_id), pagos=State.pagos.filter(d=>d.prestamo_id===id);
  const prog=p.monto_total>0?Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100):0;
  const body=$('detallePrestamoBody'); if(!body) return;
  
  body.innerHTML=`
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid var(--line);padding-bottom:12px;margin-bottom:16px">
      <div><strong style="font-size:1.1rem">${s?s.nombres+' '+s.apellidos:'—'}</strong><br><small>DNI: ${s?.dni||'—'}</small></div>
      <span class="status-badge ${p.estado==='moratorio'?'status-moratorio':p.estado==='pagado'?'status-pagado':'status-activo'}">${(p.estado||'').toUpperCase()}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      ${[['👤 Aprobado por',getAdminName(p.aprobado_por)],['📅 Fecha',p.fecha_aprobacion?new Date(p.fecha_aprobacion).toLocaleDateString('es-PE'):'—'],
         ['🕐 Hora',p.hora_registro||'—'],['💰 Total',money(p.monto_total)],['📉 Saldo',money(p.saldo_pendiente)]].map(x=>`
        <div style="background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:10px">
          <div style="font-size:.68rem;color:var(--tx2);text-transform:uppercase;font-weight:700">${x[0]}</div>
          <div style="font-weight:600">${x[1]}</div></div>`).join('')}
    </div>
    <div style="margin:16px 0"><div style="display:flex;justify-content:space-between;font-size:.8rem"><span>Progreso</span><strong>${prog}%</strong></div>
      <div style="background:var(--line);border-radius:8px;height:10px;overflow:hidden;margin-top:4px">
      <div style="width:${prog}%;height:100%;background:linear-gradient(90deg,#10b981,#34d399)"></div></div></div>
    <h4>💳 Pagos (${pagos.length})</h4>
    ${pagos.length?pagos.map(x=>`<div style="font-size:.82rem;padding:6px 0;border-bottom:1px solid var(--line)">
      ${x.fecha_pago} 🕐${x.hora_registro||''} — <strong>${money(x.monto_total)}</strong></div>`).join(''):'<p style="color:var(--tx2)">Sin pagos</p>'}`;
      
  const m=$('modalDetallePrestamo'); if(m) m.classList.add('active');
}

async function eliminarPrestamo(id) {
  const p=State.prestamos.find(x=>x.id===id); if(!p) return;
  if(!confirm(`¿Eliminar préstamo de ${nombreSocio(p.usuario_id)} por ${money(p.monto_total)}?`)) return;
  try {
    await window.bcClient.from('prestamos').delete().eq('id',id);
    alert('✅ Eliminado'); await cargarDatos();
  } catch(e) { alert('❌ '+e.message); }
}

function renderKpis() {
  const a=State.prestamos.filter(p=>p.estado==='activo').length;
  const m=State.prestamos.filter(p=>p.estado==='moratorio').length;
  const p=State.prestamos.filter(p=>p.estado==='pagado').length;
  setText('kpiActivos',a); setText('kpiMoratorios',m); setText('kpiPagados',p);
  setText('countTodos',State.prestamos.length); setText('countActivos',a); setText('countMorosos',m); setText('countPagados',p);
}

function renderTabla() {
  const tb=$('tbodyPrestamos'); if(!tb) return;
  let rows=State.prestamos;
  if(State.filter!=='todos') rows=rows.filter(p=>p.estado===State.filter);
  if(State.search) rows=rows.filter(p=>nombreSocio(p.usuario_id).toLowerCase().includes(State.search));
  
  if(!rows.length) { tb.innerHTML='<tr><td colspan="8" style="text-align:center;padding:30px">📭 Sin préstamos</td></tr>'; return; }
  
  tb.innerHTML=rows.map(p=>{
    const prog=p.monto_total>0?Math.round(((parseFloat(p.monto_total)-parseFloat(p.saldo_pendiente))/parseFloat(p.monto_total))*100):0;
    const cls=p.estado==='moratorio'?'status-moratorio':p.estado==='pagado'?'status-pagado':'status-activo';
    return `<tr>
      <td><strong>${nombreSocio(p.usuario_id)}</strong><br><small style="color:var(--tx2)">DNI: ${getSocio(p.usuario_id)?.dni||'—'}</small></td>
      <td><strong>${money(p.monto_solicitado||p.monto_total)}</strong><br><small>${p.tasa_interes||0}% · ${p.plazo_semanas||0} sem</small></td>
      <td>${money(p.cuota_semanal)}</td>
      <td><strong style="color:${p.saldo_pendiente>0?'var(--err)':'var(--ok)'}">${money(p.saldo_pendiente)}</strong><br><small>${prog}% pagado</small></td>
      <td>${p.fecha_vencimiento?new Date(p.fecha_vencimiento).toLocaleDateString('es-PE'):'—'}</td>
      <td>👤 ${getAdminName(p.aprobado_por)}</td>
      <td><span class="status-badge ${cls}">${(p.estado||'').toUpperCase()}</span></td>
      <td><div class="action-btns">
        <button class="action-btn" data-action="ver-detalle" data-id="${p.id}">👁️</button>
        ${p.estado!=='pagado'?`<button class="action-btn" data-action="abrir-pago" data-id="${p.id}">💵</button>`:''}
        <button class="action-btn" data-action="eliminar" data-id="${p.id}">🗑️</button>
      </div></td></tr>`;
  }).join('');
}