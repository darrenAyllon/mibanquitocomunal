// ============================================
// MÓDULO DE MULTAS — V7 (Definitivo)
// ============================================
const State = {
  socios: [], multas: [], config: [],
  currentUser: null, cicloActivo: null, semanaActual: Math.ceil(new Date().getDate()/7),
  adminCache: {}, filter: 'todas', search: '', pagarId: null
};

const $ = (id) => document.getElementById(id);
const money = (v) => `S/ ${(Number(v) || 0).toFixed(2)}`;
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };
const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };

document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 [MULTAS] DOM cargado');
  registrarEventos();
  iniciarModulo();
});

async function iniciarModulo() {
  try {
    const stored = localStorage.getItem('currentUser');
    if (!stored) {
      console.warn('[MULTAS] Sin sesión, redirigiendo...');
      window.location.href = '../index.html';
      return;
    }
    const user = JSON.parse(stored);
    State.currentUser = user;
    console.log('✅ [MULTAS] Sesión:', user.nombres);
    await cargarCiclo();
    await cargarConfig();
    await cargarSocios();
    await cargarMultas();
    console.log('✅ [MULTAS] Módulo iniciado');
  } catch (e) {
    console.error('❌ [MULTAS] Error en inicialización:', e.message);
  }
}

async function cargarCiclo() {
  try { const { data } = await window.bcClient.from('ciclos').select('*').eq('estado','activo').maybeSingle(); State.cicloActivo=data; } catch(e){}
}

async function cargarConfig() {
  try { const { data } = await window.bcClient.from('config_multas').select('*').eq('activa',true); State.config=data||[]; } catch(e){}
}

async function cargarSocios() {
  try { const { data } = await window.bcClient.from('usuarios').select('*').eq('rol','socio').eq('estado','activo').order('nombres'); State.socios=data||[]; } catch(e){}
}

async function cargarMultas() {
  try {
    const { data } = await window.bcClient.from('multas').select('*').order('fecha_multa',{ascending:false});
    State.multas = data || [];
    await preloadAdmins(State.multas.map(m=>m.aplicada_por));
    renderKpis(); renderTabla(); renderFiltros();
  } catch(e) { console.error('Error cargando multas:', e); }
}

async function preloadAdmins(ids) {
  const validIds=[...new Set(ids||[])].filter(id=>id&&!State.adminCache[id]);
  if(!validIds.length) return;
  try {
    const { data } = await window.bcClient.from('usuarios').select('id,nombres,apellidos').in('id',validIds);
    if(data) data.forEach(u=>State.adminCache[u.id]=`${u.nombres} ${u.apellidos}`);
  } catch(e){}
}

function getAdminName(id) { return id?(State.adminCache[id]||'Administrador'):'Sistema'; }
function getSocio(id) { return State.socios.find(s=>s.id===id); }

function registrarEventos() {
  document.addEventListener('click', (e) => {
    const t=e.target.closest('[data-action]'); if(!t) return;
    const action=t.dataset.action, id=t.dataset.id;
    switch(action) {
      case 'nueva-multa': abrirModalNuevaMulta(); break;
      case 'guardar-multa': guardarMulta(); break;
      case 'abrir-pagar': abrirPagarMulta(id); break;
      case 'confirmar-pago': confirmarPagoMulta(); break;
      case 'ver-detalle': verDetalleMulta(id); break;
      case 'exonerar': exonerarMulta(id); break;
      case 'eliminar': eliminarMulta(id); break;
      case 'cerrar-modal': cerrarModal(t.dataset.modal); break;
    }
  });

  const searchInput=$('searchMultas');
  if(searchInput) searchInput.addEventListener('input',(e)=>{State.search=e.target.value.toLowerCase();renderTabla();});
  
  document.addEventListener('click',(e)=>{
    const pill=e.target.closest('.pill');
    if(pill&&pill.dataset.filter) {
      document.querySelectorAll('.pill').forEach(p=>p.classList.remove('active'));
      pill.classList.add('active'); State.filter=pill.dataset.filter; renderTabla();
    }
  });

  const tipoSelect=$('multaTipo');
  if(tipoSelect) tipoSelect.addEventListener('change',(e)=>{
    const cfg=State.config.find(c=>c.tipo===e.target.value);
    const montoInput=$('multaMonto'); if(cfg&&montoInput) montoInput.value=cfg.monto;
  });
}

function cerrarModal(id) { const m=$(id); if(m) m.classList.remove('active'); }

function abrirModalNuevaMulta() {
  const sel=$('multaSocio');
  if(sel) sel.innerHTML='<option value="">— Seleccionar Socio —</option>'+State.socios.map(s=>`<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI: ${s.dni})</option>`).join('');
  setVal('multaTipo',''); setVal('multaMonto',''); setVal('multaObservaciones','');
  const m=$('modalNuevaMulta'); if(m) m.classList.add('active');
}

async function guardarMulta() {
  const btn=$('saveNuevaMulta'); if(btn){btn.disabled=true;btn.textContent='Aplicando...';}
  try {
    const sid=$('multaSocio').value, tipo=$('multaTipo').value, monto=r2(parseFloat($('multaMonto').value)||0), obs=$('multaObservaciones')?.value||'';
    if(!sid||!tipo||monto<=0) throw new Error('Completa todos los campos');
    
    const ahora=new Date();
    const { error } = await window.bcClient.from('multas').insert([{
      usuario_id:sid, tipo_multa:tipo.toLowerCase().replace(/\s+/g,'_'), monto, estado:'pendiente',
      fecha_multa:ahora.toISOString().split('T')[0], hora_registro:ahora.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'}),
      semana_numero:State.semanaActual, ciclo_id:State.cicloActivo?.id||null, aplicada_por:State.currentUser.id, observaciones:obs||null
    }]).select().single();
    
    if(error) throw error;
    alert(`✅ Multa de ${money(monto)} aplicada a ${getSocio(sid)?.nombres||'socio'}`);
    cerrarModal('modalNuevaMulta'); await cargarMultas();
  } catch(err) { alert('❌ '+err.message); }
  finally { if(btn){btn.disabled=false;btn.textContent='Aplicar Multa';} }
}

function abrirPagarMulta(id) {
  const m=State.multas.find(x=>x.id===id); if(!m) return;
  State.pagarId=id; const socio=getSocio(m.usuario_id);
  setText('pagarMultaSocio',socio?`${socio.nombres} ${socio.apellidos}`:'—');
  setText('pagarMultaTipo',m.tipo_multa); setText('pagarMultaMonto',money(m.monto));
  setVal('pagarMultaMetodo','Efectivo'); setVal('pagoOperacion','');
  const grupoOp=$('pagarMultaGrupoOp'); if(grupoOp) grupoOp.style.display='none';
  const modal=$('modalPagarMulta'); if(modal) modal.classList.add('active');
}

async function confirmarPagoMulta() {
  const btn=$('confirmPagarMulta'); if(btn){btn.disabled=true;btn.textContent='Procesando...';}
  try {
    const metodo=$('pagarMultaMetodo').value, numOp=$('pagarMultaOperacion')?.value||'';
    const ahora=new Date();
    const { error } = await window.bcClient.from('multas').update({
      estado:'pagada', pagada_en:ahora.toISOString().split('T')[0], pagada_por:State.currentUser.id,
      metodo_pago:metodo, numero_operacion:numOp||null
    }).eq('id',State.pagarId);
    
    if(error) throw error;
    alert('✅ Multa cobrada');
    cerrarModal('modalPagarMulta'); await cargarMultas();
  } catch(err) { alert('❌ '+err.message); }
  finally { if(btn){btn.disabled=false;btn.textContent='Confirmar Pago';} }
}

function verDetalleMulta(id) {
  const m=State.multas.find(x=>x.id===id); if(!m) return;
  const socio=getSocio(m.usuario_id), body=$('detalleMultaBody'); if(!body) return;
  body.innerHTML=`
    <div class="detalle-grid">
      ${[['Socio',socio?`${socio.nombres} ${socio.apellidos}`:'—'],['DNI',socio?.dni||'—'],['Tipo',m.tipo_multa],
         ['Monto',money(m.monto)],['Estado',(m.estado||'').toUpperCase()],['Fecha',m.fecha_multa||'—'],
         ['Aplicada por',getAdminName(m.aplicada_por)],['Semana',`Sem ${m.semana_numero||'—'}`]].map(x=>`
        <div class="detalle-item"><div class="detalle-label">${x[0]}</div><div class="detalle-value">${x[1]}</div></div>`).join('')}
    </div>${m.observaciones?`<div style="margin-top:12px;padding:10px;background:var(--card2);border-left:3px solid #6b7280;border-radius:8px"><strong>📝 Obs:</strong> ${m.observaciones}</div>`:''}`;
  const modal=$('modalDetalleMulta'); if(modal) modal.classList.add('active');
}

function exonerarMulta(id) {
  const m=State.multas.find(x=>x.id===id); if(!m) return;
  if(!confirm(`¿Exonerar multa de ${money(m.monto)}?`)) return;
  (async()=>{
    try { await window.bcClient.from('multas').update({estado:'exonerada',pagada_en:new Date().toISOString().split('T')[0],pagada_por:State.currentUser.id}).eq('id',id);
      alert('✅ Exonerada'); await cargarMultas();
    } catch(e) { alert('❌ '+e.message); }
  })();
}

function eliminarMulta(id) {
  const m=State.multas.find(x=>x.id===id); if(!m) return;
  if(!confirm(`¿Eliminar multa de ${money(m.monto)}?`)) return;
  (async()=>{
    try { await window.bcClient.from('multas').delete().eq('id',id);
      alert('✅ Eliminada'); await cargarMultas();
    } catch(e) { alert('❌ '+e.message); }
  })();
}

function renderKpis() {
  const pend=State.multas.filter(m=>m.estado==='pendiente'), pag=State.multas.filter(m=>m.estado==='pagada'), exon=State.multas.filter(m=>m.estado==='exonerada');
  setText('kpiPendCount',pend.length); setText('kpiPendMonto',money(pend.reduce((s,m)=>s+parseFloat(m.monto||0),0)));
  setText('kpiPagadas',money(pag.reduce((s,m)=>s+parseFloat(m.monto||0),0))); setText('kpiPagadasCount',pag.length);
  setText('kpiExoneradas',exon.length);
  setText('countTodos',State.multas.length); setText('countPendientes',pend.length); setText('countPag',pag.length);
}

function renderFiltros() {
  const tipos=[...new Set(State.multas.map(m=>m.tipo_multa))];
  const tipoSelect=$('filterTipo');
  if(tipoSelect) tipoSelect.innerHTML='<option value="todas">Todos los tipos</option>'+tipos.map(t=>`<option value="${t}">${t}</option>`).join('');
}

function renderTabla() {
  const tbody=$('tbodyMultas'); if(!tbody) return;
  let filtradas=State.multas;
  if(State.filter!=='todas') filtradas=filtradas.filter(m=>m.estado===State.filter);
  if(State.search) filtradas=filtradas.filter(m=>{
    const socio=getSocio(m.usuario_id); const nombre=socio?`${socio.nombres} ${socio.apellidos}`.toLowerCase():'';
    return nombre.includes(State.search)||(m.tipo_multa||'').toLowerCase().includes(State.search);
  });
  
  if(!filtradas.length) { tbody.innerHTML='<tr><td colspan="8" style="text-align:center;padding:40px">📭 Sin multas</td></tr>'; return; }
  
  tbody.innerHTML=filtradas.map(m=>{
    const socio=getSocio(m.usuario_id), nombre=socio?`${socio.nombres} ${socio.apellidos}`:'—', dni=socio?.dni||'—';
    const cls=m.estado==='pagada'?'status-pagado':m.estado==='exonerada'?'status-exonerada':'status-pendiente';
    return `<tr>
      <td><strong>${nombre}</strong><br><small style="color:var(--tx2)">DNI: ${dni}</small></td>
      <td><span class="badge badge-tipo">${m.tipo_multa}</span></td>
      <td><strong>${money(m.monto)}</strong></td>
      <td>${m.fecha_multa?new Date(m.fecha_multa).toLocaleDateString('es-PE'):'—'}</td>
      <td><small>👤 ${getAdminName(m.aplicada_por)}</small><br><small style="color:var(--tx2)">${m.hora_registro||''}</small></td>
      <td><span class="status-badge ${cls}">${(m.estado||'').toUpperCase()}</span></td>
      <td><div class="action-btns">
        ${m.estado==='pendiente'?`<button class="action-btn" data-action="abrir-pagar" data-id="${m.id}">💵</button><button class="action-btn" data-action="exonerar" data-id="${m.id}">🆓</button>`:''}
        <button class="action-btn" data-action="ver-detalle" data-id="${m.id}">👁️</button>
        <button class="action-btn" data-action="eliminar" data-id="${m.id}">🗑️</button>
      </div></td></tr>`;
  }).join('');
}