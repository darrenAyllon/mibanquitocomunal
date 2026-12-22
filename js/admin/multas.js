// ============================================================
// MÓDULO MULTAS — V8 (config editable + cobro a caja + topbar)
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};

async function sbGet(t,q=''){try{const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});if(!r.ok){console.warn('SB',t,r.status);return[];}const d=await r.json();return Array.isArray(d)?d:[];}catch(e){console.warn('SB err',t,e);return[];}}
async function sbInsert(t,data){const r=await fetch(SB_URL+'/rest/v1/'+t,{method:'POST',headers:{...H,'Prefer':'return=representation'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.message||'Error insert '+t);}const d=await r.json();return Array.isArray(d)?d[0]:d;}
async function sbUpdate(t,id,data){const r=await fetch(SB_URL+'/rest/v1/'+t+'?id=eq.'+id,{method:'PATCH',headers:H,body:JSON.stringify(data)});if(!r.ok)throw new Error('Error update '+t);}
async function sbDelete(t,id){const r=await fetch(SB_URL+'/rest/v1/'+t+'?id=eq.'+id,{method:'DELETE',headers:H});if(!r.ok)throw new Error('Error delete '+t);}
async function sbInsertSafe(t,data){
  let d={...data};
  for(let i=0;i<15;i++){
    try{return await sbInsert(t,d);}
    catch(e){
      const msg=(e.message||'');
      // Formato 1: column "X" (comillas dobles)
      // Formato 2: 'X' column (comillas simples) ← este era el que faltaba
      let m=msg.match(/column "([^"]+)"/i);
      if(!m) m=msg.match(/'([^']+)' column/i);
      if(m&&m[1] in d){delete d[m[1]];continue;}
      // NOT NULL en columna que enviamos → quitarla
      const n=msg.match(/null value in column "([^"]+)"/i);
      if(n&&n[1] in d){delete d[n[1]];continue;}
      throw e;
    }
  }
  throw new Error('No se pudo insertar en '+t);
}
const $id=id=>document.getElementById(id);
const money=v=>`S/ ${(Number(v)||0).toFixed(2)}`;
const r2=v=>Math.round((Number(v)||0)*100)/100;
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};
const setVal=(id,v)=>{const e=$id(id);if(e)e.value=v;};
const toISODate=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const toISOTime=()=>{const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;};

const State={user:null,socios:[],multas:[],config:[],ciclo:null,adminCache:{},filter:'todas',search:'',pagarId:null,charts:{}};
const TIPO_LABEL={tardanza_ahorro:'Tardanza Ahorro',no_ahorrar:'No Ahorrar',inasistencia:'Inasistencia',mora_prestamo:'Mora Préstamo',manual:'Manual'};
const PAY_ICON={efectivo:'💵',yape:'📱',plin:'💳',transferencia:'🏦'};
const labelTipo=t=>TIPO_LABEL[t]||(t||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());

// ===== TOAST / MODAL =====
function toast(title,msg,type='info',cb){
  const t=document.createElement('div');t.className='modal';
  const bg=type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':type==='success'?'linear-gradient(135deg,#10b981,#059669)':'var(--grad)';
  t.innerHTML=`<div class="m-box" style="max-width:420px;text-align:center"><div class="m-head" style="background:${bg}"><h3>${title}</h3><button class="m-x" onclick="this.closest('.modal').remove()">✕</button></div><div class="m-body"><p style="margin:0;color:var(--tx);line-height:1.6">${msg}</p></div><div class="m-foot" style="justify-content:center"><button class="btn p" onclick="this.closest('.modal').remove();${cb?'('+cb.toString()+')()':''}">Aceptar</button></div></div>`;
  document.body.appendChild(t);setTimeout(()=>t.classList.add('on'),10);
}
function confirmar(title,msg,onOk){
  if(!confirm(msg))return;onOk&&onOk();
}
function openModal(id){const m=$id(id);if(m)m.classList.add('on');}
function closeModal(id){const m=$id(id);if(m)m.classList.remove('on');}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded',()=>{
  console.log('🚀 [MULTAS] DOM cargado');
  const stored=localStorage.getItem('currentUser');
  if(!stored){location.href='../index.html';return;}
  try{State.user=JSON.parse(stored);}catch(e){localStorage.removeItem('currentUser');location.href='../index.html';return;}
  if(State.user.rol!=='admin'){location.href='../socio/dashboard.html';return;}
  initUI();initTheme();initNav();
  loadData().then(()=>{try{bindEvents();}catch(e){console.error('bindEvents',e);}});
});

function initUI(){
  const u=State.user;
  setText('chipName',`${u.nombres} ${u.apellidos}`);
  setText('chipRole',(u.cargo||'ADMIN').toUpperCase());
  const av=$id('avText'),img=$id('avImg');
  if(av&&img){if(u.foto_url){img.src=u.foto_url;img.style.display='block';av.style.display='none';}else{av.textContent=(u.nombres||'?').charAt(0).toUpperCase();}}
}
function initTheme(){
  const t=$id('themeToggle');if(!t)return;
  t.addEventListener('click',()=>{
    const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
    if(light){document.body.style.cssText='';t.textContent='🌙';localStorage.setItem('bc_theme','dark');}
    else{document.body.style.setProperty('--bg','#f1f5f9');document.body.style.setProperty('--card','#ffffff');document.body.style.setProperty('--card2','#f8fafc');document.body.style.setProperty('--tx','#1e293b');document.body.style.setProperty('--tx2','#64748b');document.body.style.setProperty('--tx3','#94a3b8');document.body.style.setProperty('--line','#e2e8f0');t.textContent='☀️';localStorage.setItem('bc_theme','light');}
    renderCharts();
  });
}
function initNav(){
  const sb=$id('sidebar'),ov=$id('overlay');
  if(sb&&ov){$id('burger')?.addEventListener('click',()=>{sb.classList.add('open');ov.classList.add('on');});ov.addEventListener('click',()=>{sb.classList.remove('open');ov.classList.remove('on');});}
  $id('chipBtn')?.addEventListener('click',e=>{e.stopPropagation();$id('pop')?.classList.toggle('on');});
  document.addEventListener('click',()=>$id('pop')?.classList.remove('on'));
  $id('popDashboard')?.addEventListener('click',()=>location.href='dashboard.html');
  $id('popLogout')?.addEventListener('click',()=>{$id('pop')?.classList.remove('on');localStorage.removeItem('currentUser');location.href='../index.html';});
  $id('btnLogoutTop')?.addEventListener('click',()=>{localStorage.removeItem('currentUser');location.href='../index.html';});
  $id('popProfile')?.addEventListener('click',()=>{$id('pop')?.classList.remove('on');toast('Perfil',`${State.user.nombres} ${State.user.apellidos}<br>Role: ${State.user.rol.toUpperCase()}`,'info');});
}

// ===== BIND EVENTS =====
function bindEvents(){
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',e=>{const m=e.target.closest('.modal');if(m)m.classList.remove('on');}));
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on');}));
  const safe=(el,fn,l)=>{if(el)el.addEventListener('click',e=>{try{fn(e);}catch(err){console.error(l,err);toast('Error',err.message,'error');}});};
  safe($id('btnAplicarMulta'),abrirModalNuevaMulta,'btnAplicarMulta');
  safe($id('btnConfigMultas'),abrirModalConfig,'btnConfig');
  safe($id('btnExportar'),exportCSV,'btnExportar');
  safe($id('saveNuevaMulta'),guardarMulta,'saveMulta');
  safe($id('confirmPagarMulta'),confirmarPagoMulta,'confirmPago');
  safe($id('saveConfig'),guardarConfig,'saveConfig');
  const s=$id('searchMultas');if(s)s.addEventListener('input',e=>{State.search=e.target.value.toLowerCase();renderTabla();});
  $id('pills')?.addEventListener('click',e=>{const p=e.target.closest('.pill');if(!p)return;document.querySelectorAll('.pill').forEach(x=>x.classList.remove('on'));p.classList.add('on');State.filter=p.dataset.filter;renderTabla();});
  const tipo=$id('multaTipo');if(tipo)tipo.addEventListener('change',e=>{
    const cfg=State.config.find(c=>c.tipo===e.target.value);
    const mi=$id('multaMonto');if(cfg&&mi)mi.value=cfg.monto;
    setText('multaHint',cfg?`💡 Configurado: ${money(cfg.monto)}${cfg.hora_limite?` · hasta ${cfg.hora_limite}`:''} · días: ${cfg.dias_aplicacion||'todos'}`:'Selecciona un tipo.');
  });
  const pm=$id('pagarMultaMetodo');if(pm)pm.addEventListener('change',e=>{const g=$id('pagarMultaGrupoOp');if(g)g.style.display=e.target.value==='efectivo'?'none':'block';});
  console.log('✅ [MULTAS] Eventos registrados');
}

// ===== CARGA =====
async function loadData(){
  try{
    State.socios=await sbGet('usuarios','rol=eq.socio&select=id,dni,nombres,apellidos,estado,foto_url');
    State.multas=await sbGet('multas','select=*&order=fecha_multa.desc');
    State.config=await sbGet('config_multas','select=*&order=tipo');
    State.ciclo=(await sbGet('ciclos','estado=eq.activo&limit=1'))[0]||null;
    await preloadAdmins(State.multas.map(m=>m.aplicada_por));
    setText('bSocios',State.socios.length);
    setText('bMultas',State.multas.filter(m=>m.estado==='pendiente').length);
    renderStats();renderCharts();renderTabla();
    console.log(`✅ [MULTAS] ${State.multas.length} multas, ${State.config.length} configs`);
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}
async function preloadAdmins(ids){
  const f=[...new Set(ids||[])].filter(id=>id&&!State.adminCache[id]);if(!f.length)return;
  try{const d=await sbGet('usuarios','select=id,nombres,apellidos&id=in.('+f.map(x=>`"${x}"`).join(',')+')');(d||[]).forEach(u=>State.adminCache[u.id]=`${u.nombres} ${u.apellidos}`);}catch(e){}
}
const getAdminName=id=>id?(State.adminCache[id]||'Administrador'):'Sistema (auto)';
const getSocio=id=>State.socios.find(s=>s.id===id);
const nombreSocio=id=>{const s=getSocio(id);return s?`${s.nombres} ${s.apellidos}`:'—';};
const dniSocio=id=>{const s=getSocio(id);return s?s.dni:'—';};

// ===== KPIs =====
function renderStats(){
  const pend=State.multas.filter(m=>m.estado==='pendiente');
  const pag=State.multas.filter(m=>m.estado==='pagada');
  const exon=State.multas.filter(m=>m.estado==='exonerada');
  setText('kpiTotal',State.multas.length);
  setText('kpiPendMonto',money(pend.reduce((s,m)=>s+parseFloat(m.monto||0),0)));
  setText('kpiPagadas',money(pag.reduce((s,m)=>s+parseFloat(m.monto||0),0)));
  setText('kpiExoneradas',exon.length);
  setText('countTodos',State.multas.length);
  setText('countPend',pend.length);
  setText('countPag',pag.length);
  setText('countExon',exon.length);
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined')return;
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  const cnt={pendiente:0,pagada:0,exonerada:0};State.multas.forEach(m=>cnt[m.estado]=(cnt[m.estado]||0)+1);
  if(State.charts.estado)State.charts.estado.destroy();
  const e1=$id('chEstado');
  if(e1)State.charts.estado=new Chart(e1,{type:'doughnut',data:{labels:['Pendientes','Pagadas','Exoneradas'],datasets:[{data:[cnt.pendiente,cnt.pagada,cnt.exonerada],backgroundColor:['#f59e0b','#10b981','#6b7280'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt}}}}});
  const porTipo={};State.multas.forEach(m=>{const t=labelTipo(m.tipo_multa);porTipo[t]=(porTipo[t]||0)+parseFloat(m.monto||0);});
  const ord=Object.entries(porTipo).sort((a,b)=>b[1]-a[1]);
  if(State.charts.tipo)State.charts.tipo.destroy();
  const e2=$id('chTipo');
  if(e2)State.charts.tipo=new Chart(e2,{type:'bar',data:{labels:ord.map(x=>x[0]),datasets:[{label:'S/ cobrados',data:ord.map(x=>x[1]),backgroundColor:'#a855f7',borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{display:false}},y:{ticks:{color:txt},grid:{color:light?'#e2e8f0':'#334155'}}}}});
}

// ===== TABLA =====
function renderTabla(){
  const tb=$id('tbodyMultas');if(!tb)return;
  let rows=State.multas;
  if(State.filter!=='todas')rows=rows.filter(m=>m.estado===State.filter);
  if(State.search)rows=rows.filter(m=>nombreSocio(m.usuario_id).toLowerCase().includes(State.search)||labelTipo(m.tipo_multa).toLowerCase().includes(State.search));
  setText('tblCount',`${rows.length} multa(s)`);
  if(!rows.length){tb.innerHTML='<tr><td colspan="7" class="empty">📭 Sin multas en este filtro</td></tr>';return;}
  tb.innerHTML=rows.map(m=>{
    const cls=m.estado;
    return `<tr>
      <td><div class="socio-cell"><div class="socio-av">${(nombreSocio(m.usuario_id)||'?').charAt(0)}</div><div><div class="socio-name">${nombreSocio(m.usuario_id)}</div><div class="socio-dni">DNI: ${dniSocio(m.usuario_id)}</div></div></div></td>
      <td><span class="badge badge-tipo">${labelTipo(m.tipo_multa)}</span></td>
      <td style="font-weight:700;color:var(--err)">${money(m.monto)}</td>
      <td style="font-size:.82rem">${m.fecha_multa?new Date(m.fecha_multa).toLocaleDateString('es-PE'):'—'}<br><small style="color:var(--tx3)">🕐 ${m.hora_registro||''}</small></td>
      <td style="font-size:.8rem">👤 ${getAdminName(m.aplicada_por)}</td>
      <td><span class="badge ${cls}">${(m.estado||'').toUpperCase()}</span></td>
      <td><div class="action-btns">
        ${m.estado==='pendiente'?`<button class="action-btn pay" onclick="abrirPagarMulta('${m.id}')" title="Cobrar">💵</button><button class="action-btn exon" onclick="exonerarMulta('${m.id}')" title="Exonerar">🆓</button>`:''}
        <button class="action-btn" onclick="verDetalleMulta('${m.id}')" title="Detalle">👁️</button>
        <button class="action-btn del" onclick="eliminarMulta('${m.id}')" title="Eliminar">🗑️</button>
      </div></td></tr>`;
  }).join('');
}

// ===== MODAL NUEVA MULTA =====
function abrirModalNuevaMulta(){
  const sel=$id('multaSocio');if(sel)sel.innerHTML='<option value="">— Seleccionar —</option>'+State.socios.filter(s=>s.estado==='activo').map(s=>`<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI ${s.dni})</option>`).join('');
  const tipo=$id('multaTipo');if(tipo)tipo.innerHTML='<option value="">— Seleccionar —</option>'+State.config.filter(c=>c.activa).map(c=>`<option value="${c.tipo}">${labelTipo(c.tipo)} (${money(c.monto)})</option>`).join('');
  setVal('multaMonto','');setVal('multaObservaciones','');setVal('multaSemana',State.ciclo?Math.ceil((new Date()-new Date(State.ciclo.fecha_inicio))/604800000)+1:1);
  setText('multaHint','Selecciona un tipo para ver el monto configurado.');
  const b=$id('saveNuevaMulta');if(b){b.disabled=false;b.textContent='💾 Aplicar Multa';}
  openModal('modalNuevaMulta');
}
async function guardarMulta(){
  const btn=$id('saveNuevaMulta');const sid=$id('multaSocio')?.value;const tipo=$id('multaTipo')?.value;const monto=r2(parseFloat($id('multaMonto')?.value)||0);const obs=$id('multaObservaciones')?.value.trim()||'';
  if(!sid){toast('Atención','Selecciona un socio.','warning');return;}
  if(!tipo){toast('Atención','Selecciona un tipo de multa.','warning');return;}
  if(monto<=0){toast('Atención','El monto debe ser mayor a 0.','warning');return;}
  if(btn){btn.disabled=true;btn.textContent='Aplicando...';}
  try{
    const ahora=new Date();
    const {error}=await sbInsertSafe('multas',{usuario_id:sid,tipo_multa:tipo,monto,estado:'pendiente',fecha_multa:toISODate(),hora_registro:toISOTime(),semana_numero:parseInt($id('multaSemana')?.value)||1,ciclo_id:State.ciclo?State.ciclo.id:null,aplicada_por:State.user.id,observaciones:obs||null});
    if(error)throw error;
    closeModal('modalNuevaMulta');
    toast('Multa Aplicada',`⚠️ ${money(monto)} a ${nombreSocio(sid)}<br>Concepto: ${labelTipo(tipo)}<br>🕐 ${toISOTime()}`,'success',loadData);
  }catch(e){toast('Error al Aplicar',e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='💾 Aplicar Multa';}}
}

// ===== MODAL PAGAR =====
function abrirPagarMulta(id){
  const m=State.multas.find(x=>x.id===id);if(!m)return;
  State.pagarId=id;
  setVal('pagarMultaSocio',nombreSocio(m.usuario_id)+' · DNI '+dniSocio(m.usuario_id));
  setVal('pagarMultaTipo',labelTipo(m.tipo_multa));
  setVal('pagarMultaMonto',money(m.monto));
  setVal('pagarMultaMetodo','efectivo');setVal('pagarMultaOperacion','');
  const g=$id('pagarMultaGrupoOp');if(g)g.style.display='none';
  const b=$id('confirmPagarMulta');if(b){b.disabled=false;b.textContent='💰 Confirmar Cobro';}
  openModal('modalPagarMulta');
}
async function confirmarPagoMulta(){
  const btn=$id('confirmPagarMulta');const id=State.pagarId;if(!id){toast('Error','No hay multa seleccionada','error');return;}
  const m=State.multas.find(x=>x.id===id);if(!m)return;
  const met=$id('pagarMultaMetodo')?.value||'efectivo';const op=$id('pagarMultaOperacion')?.value.trim()||null;
  if(met!=='efectivo'&&!op){toast('Atención','Ingresa el N° de operación.','warning');return;}
  if(btn){btn.disabled=true;btn.textContent='Procesando...';}
  try{
    const ahora=new Date();
    await sbUpdate('multas',id,{estado:'pagada',pagada_en:ahora.toISOString(),pagada_por:State.user.id,metodo_pago:met,numero_operacion:op});
    // Registrar ingreso a caja (Fondo Líquido según manual)
    await sbInsertSafe('movimientos_caja',{tipo:'multa',concepto:`Cobro multa ${labelTipo(m.tipo_multa)} - ${nombreSocio(m.usuario_id)}`,monto:m.monto,direccion:'ingreso',usuario_id:m.usuario_id,referencia_id:id,registrado_por:State.user.id,metodo_pago:met,numero_operacion:op});
    closeModal('modalPagarMulta');
    toast('Multa Cobrada',`💰 ${money(m.monto)} de ${nombreSocio(m.usuario_id)}<br>✅ Ingresado al Fondo Líquido (Caja)<br>🕐 ${toISOTime()} · ${met.toUpperCase()}`,'success',loadData);
  }catch(e){toast('Error al Cobrar',e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='💰 Confirmar Cobro';}}
}

// ===== CONFIG =====
function abrirModalConfig(){
  const body=$id('cfgBody');if(!body)return;
  body.innerHTML=State.config.map(c=>`<tr data-id="${c.id}">
    <td><strong>${labelTipo(c.tipo)}</strong><br><small style="color:var(--tx3)">${c.descripcion||''}</small></td>
    <td><input type="number" step="0.01" min="0" value="${c.monto}" data-f="monto"></td>
    <td><input type="time" value="${(c.hora_limite||'').substring(0,5)}" data-f="hora_limite"></td>
    <td><select data-f="dias_aplicacion"><option ${c.dias_aplicacion==='lunes'?'selected':''}>lunes</option><option ${c.dias_aplicacion==='todos'?'selected':''}>todos</option><option ${c.dias_aplicacion==='viernes'?'selected':''}>viernes</option><option ${c.dias_aplicacion==='domingo'?'selected':''}>domingo</option></select></td>
    <td><label class="sw"><input type="checkbox" ${c.activa?'checked':''} data-f="activa"><span></span></label></td>
  </tr>`).join('');
  openModal('modalConfig');
}
async function guardarConfig(){
  const btn=$id('saveConfig');if(btn){btn.disabled=true;btn.textContent='Guardando...';}
  try{
    const rows=document.querySelectorAll('#cfgBody tr');
    for(const tr of rows){
      const id=tr.dataset.id;
      const monto=parseFloat(tr.querySelector('[data-f=monto]').value)||0;
      const hora=tr.querySelector('[data-f=hora_limite]').value||null;
      const dias=tr.querySelector('[data-f=dias_aplicacion]').value;
      const activa=tr.querySelector('[data-f=activa]').checked;
      await sbUpdate('config_multas',id,{monto,hora_limite:hora?hora+':00':null,dias_aplicacion:dias,activa,updated_at:new Date().toISOString()});
    }
    closeModal('modalConfig');
    toast('Configuración Guardada','✅ Los montos y reglas se aplicarán a multas automáticas y manuales.','success',loadData);
  }catch(e){toast('Error al Guardar',e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='💾 Guardar Configuración';}}
}

// ===== DETALLE / ACCIONES =====
function verDetalleMulta(id){
  const m=State.multas.find(x=>x.id===id);if(!m)return;
  const body=$id('detalleMultaBody');if(!body)return;
  body.innerHTML=`
    <div class="row2" style="margin-bottom:14px">
      <div class="fg"><label>Socio</label><input value="${nombreSocio(m.usuario_id)}" readonly></div>
      <div class="fg"><label>DNI</label><input value="${dniSocio(m.usuario_id)}" readonly></div>
      <div class="fg"><label>Concepto</label><input value="${labelTipo(m.tipo_multa)}" readonly></div>
      <div class="fg"><label>Monto</label><input value="${money(m.monto)}" readonly style="color:var(--err);font-weight:800"></div>
      <div class="fg"><label>Estado</label><input value="${(m.estado||'').toUpperCase()}" readonly></div>
      <div class="fg"><label>Semana</label><input value="${m.semana_numero||'—'}" readonly></div>
      <div class="fg"><label>Fecha</label><input value="${m.fecha_multa||'—'}" readonly></div>
      <div class="fg"><label>Hora</label><input value="${m.hora_registro||'—'}" readonly></div>
      <div class="fg"><label>Aplicada por</label><input value="${getAdminName(m.aplicada_por)}" readonly></div>
      ${m.estado==='pagada'?`<div class="fg"><label>Cobrada por</label><input value="${getAdminName(m.pagada_por)}" readonly></div><div class="fg"><label>Método</label><input value="${(m.metodo_pago||'').toUpperCase()} ${m.numero_operacion||''}" readonly></div>`:''}
    </div>
    ${m.observaciones?`<div style="padding:12px;background:var(--card2);border-left:3px solid #6b7280;border-radius:8px"><strong>📝 Observaciones:</strong> ${m.observaciones}</div>`:''}`;
  openModal('modalDetalleMulta');
}
function exonerarMulta(id){
  const m=State.multas.find(x=>x.id===id);if(!m)return;
  confirmar('Exonerar',`¿Exonerar multa de ${money(m.monto)} de ${nombreSocio(m.usuario_id)}?`,async()=>{
    try{await sbUpdate('multas',id,{estado:'exonerada',pagada_en:new Date().toISOString(),pagada_por:State.user.id});toast('Exonerada','Multa marcada como exonerada (no ingresa a caja).','success',loadData);}catch(e){toast('Error',e.message,'error');}
  });
}
function eliminarMulta(id){
  const m=State.multas.find(x=>x.id===id);if(!m)return;
  confirmar('Eliminar',`¿Eliminar multa de ${money(m.monto)} de ${nombreSocio(m.usuario_id)}? No se puede deshacer.`,async()=>{
    try{await sbDelete('multas',id);toast('Eliminada','Multa eliminada.','success',loadData);}catch(e){toast('Error',e.message,'error');}
  });
}
function exportCSV(){
  if(!State.multas.length){toast('Sin datos','No hay multas.','info');return;}
  const rows=[['Socio','DNI','Concepto','Monto','Fecha','Hora','Estado','Aplicada_Por','Cobrada_Por','Metodo']];
  State.multas.forEach(m=>rows.push([nombreSocio(m.usuario_id),dniSocio(m.usuario_id),labelTipo(m.tipo_multa),parseFloat(m.monto).toFixed(2),m.fecha_multa||'',m.hora_registro||'',m.estado||'',getAdminName(m.aplicada_por),getAdminName(m.pagada_por),m.metodo_pago||'']));
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download='multas.csv';a.click();
  toast('Exportado','CSV descargado.','success');
}

window.abrirPagarMulta=abrirPagarMulta;window.verDetalleMulta=verDetalleMulta;
window.exonerarMulta=exonerarMulta;window.eliminarMulta=eliminarMulta;
window.abrirModalNuevaMulta=abrirModalNuevaMulta;window.guardarMulta=guardarMulta;
window.exportCSV=exportCSV;