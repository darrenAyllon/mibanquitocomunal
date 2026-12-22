// ============================================================
// MÓDULO PRÉSTAMOS — V19 (tabla recreada + datos de prueba)
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};

async function sbGet(t,q=''){
  try{
    const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});
    if(!r.ok){console.warn('SB',t,r.status);return [];}
    const d=await r.json();
    return Array.isArray(d)?d:[];
  }catch(e){console.warn('SB err',t,e);return [];}
}

async function sbInsert(t,data){
  const r=await fetch(SB_URL+'/rest/v1/'+t,{method:'POST',headers:{...H,'Prefer':'return=representation'},body:JSON.stringify(data)});
  if(!r.ok){
    const e=await r.json().catch(()=>({}));
    throw new Error(e.message||'Error insert '+t);
  }
  const d=await r.json();
  return Array.isArray(d)?d[0]:d;
}

async function sbUpdate(t,id,data){
  const r=await fetch(SB_URL+'/rest/v1/'+t+'?id=eq.'+id,{method:'PATCH',headers:H,body:JSON.stringify(data)});
  if(!r.ok)throw new Error('Error update '+t);
}

const $id=id=>document.getElementById(id);
const money=v=>`S/ ${(Number(v)||0).toFixed(2)}`;
const r2=v=>Math.round((Number(v)||0)*100)/100;
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};
const setVal=(id,v)=>{const e=$id(id);if(e)e.value=v;};
const toISODate=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const toISOTime=()=>{const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;};

const State={user:null,socios:[],prestamos:[],pagos:[],ahorros:[],ciclo:null,filter:'todos',search:'',charts:{}};

// ===== TOAST =====
function toast(title,msg,type='info',cb){
  const t=document.createElement('div');t.className='modal';
  const bg=type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':type==='success'?'linear-gradient(135deg,#10b981,#059669)':'var(--grad)';
  t.innerHTML=`<div class="m-box" style="max-width:420px;text-align:center"><div class="m-head" style="background:${bg}"><h3>${title}</h3><button class="m-x" onclick="this.closest('.modal').remove()">✕</button></div><div class="m-body"><p style="margin:0;color:var(--tx);line-height:1.6">${msg}</p></div><div class="m-foot" style="justify-content:center"><button class="btn p" onclick="this.closest('.modal').remove();${cb?'('+cb.toString()+')()':''}">Aceptar</button></div></div>`;
  document.body.appendChild(t);setTimeout(()=>t.classList.add('on'),10);
}

function confirmar(title,msg,onOk){
  const m=$id('modalConfirm');if(!m){if(confirm(msg))onOk();return;}
  setText('cfTitle','⚠️ '+title);
  const cf=$id('cfMsg');if(cf)cf.innerHTML=msg;
  const ok=$id('cfOk');if(!ok){if(confirm(msg))onOk();return;}
  const nuevo=ok.cloneNode(true);ok.parentNode.replaceChild(nuevo,ok);
  nuevo.addEventListener('click',()=>{m.classList.remove('on');onOk&&onOk();});
  m.classList.add('on');
}

function openModal(id){const m=$id(id);if(m)m.classList.add('on');}
function closeModal(id){const m=$id(id);if(m)m.classList.remove('on');}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded',()=>{
  console.log('🚀 [PRESTAMOS] DOM cargado');
  const stored=localStorage.getItem('currentUser');
  if(!stored){location.href='../index.html';return;}
  try{State.user=JSON.parse(stored);}catch(e){localStorage.removeItem('currentUser');location.href='../index.html';return;}
  if(State.user.rol!=='admin'){location.href='../socio/dashboard.html';return;}
  initUI();initTheme();initNav();
  loadData().then(()=>{
    try{bindEvents();}catch(e){console.error('bindEvents:',e);}
  });
});

function initUI(){
  const u=State.user;
  setText('chipName',`${u.nombres} ${u.apellidos}`);
  setText('chipRole',(u.cargo||'ADMIN').toUpperCase());
  const av=$id('avText'),img=$id('avImg');
  if(av&&img){
    if(u.foto_url){img.src=u.foto_url;img.style.display='block';av.style.display='none';}
    else{av.textContent=(u.nombres||'?').charAt(0).toUpperCase();}
  }
}

function initTheme(){
  const t=$id('themeToggle');if(!t)return;
  t.addEventListener('click',()=>{
    const dark=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
    if(dark){document.body.style.cssText='';t.textContent='🌙';localStorage.setItem('bc_theme','dark');}
    else{document.body.style.setProperty('--bg','#f1f5f9');document.body.style.setProperty('--card','#ffffff');document.body.style.setProperty('--card2','#f8fafc');document.body.style.setProperty('--tx','#1e293b');document.body.style.setProperty('--tx2','#64748b');document.body.style.setProperty('--tx3','#94a3b8');document.body.style.setProperty('--line','#e2e8f0');t.textContent='☀️';localStorage.setItem('bc_theme','light');}
    renderCharts();
  });
}

function initNav(){
  const sb=$id('sidebar'),ov=$id('overlay');
  if(sb&&ov){
    $id('burger')?.addEventListener('click',()=>{sb.classList.add('open');ov.classList.add('on');});
    ov.addEventListener('click',()=>{sb.classList.remove('open');ov.classList.remove('on');});
  }
  $id('chipBtn')?.addEventListener('click',e=>{e.stopPropagation();$id('pop')?.classList.toggle('on');});
  document.addEventListener('click',()=>$id('pop')?.classList.remove('on'));
  $id('popLogout')?.addEventListener('click',()=>{$id('pop')?.classList.remove('on');localStorage.removeItem('currentUser');location.href='../index.html';});
  $id('btnLogoutTop')?.addEventListener('click',()=>{localStorage.removeItem('currentUser');location.href='../index.html';});
}

// ===== BIND EVENTS =====
function bindEvents(){
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',e=>{const m=e.target.closest('.modal');if(m)m.classList.remove('on');}));
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on');}));
  
  const safe=(el,fn,label)=>{if(el)el.addEventListener('click',e=>{try{fn(e);}catch(err){console.error(label,err);toast('Error',err.message,'error');}});};
  
  safe($id('btnNuevoPrestamo'),abrirModalPrestamo,'nuevoPrestamo');
  safe($id('btnRegistrarPago'),()=>abrirModalPago(null),'registrarPago');
  safe($id('btnExportar'),exportCSV,'exportar');
  safe($id('savePrestamoBtn'),guardarPrestamo,'savePrestamo');
  safe($id('savePagoBtn'),guardarPago,'savePago');
  
  ['prestamoMonto','prestamoTasa','prestamoPlazo','prestamoSocio'].forEach(id=>{const el=$id(id);if(el)el.addEventListener('input',calcularResumen);});
  
  const s=$id('searchPrestamos');if(s)s.addEventListener('input',e=>{State.search=e.target.value.toLowerCase();renderTabla();});
  
  $id('pills')?.addEventListener('click',e=>{const p=e.target.closest('.pill');if(!p)return;document.querySelectorAll('.pill').forEach(x=>x.classList.remove('on'));p.classList.add('on');State.filter=p.dataset.f;renderTabla();});
  
  const pm=$id('pagoMetodo');if(pm)pm.addEventListener('change',e=>{const g=$id('pagoGrupoOp');if(g)g.style.display=e.target.value==='efectivo'?'none':'block';});
  
  const pp=$id('pagoPrestamo');if(pp)pp.addEventListener('change',e=>{
    const p=State.prestamos.find(x=>x.id===e.target.value);
    if(p){setVal('pagoCapital',(parseFloat(p.cuota_semanal)||0).toFixed(2));setText('pagoSaldo',`Saldo: ${money(p.saldo_pendiente)}`);}
  });
  console.log('✅ [PRESTAMOS] Eventos registrados');
}

// ===== CARGA DE DATOS =====
async function loadData(){
  try{
    State.socios=await sbGet('usuarios','rol=eq.socio&select=id,dni,nombres,apellidos,estado,foto_url');
    State.prestamos=await sbGet('prestamos','select=*&order=created_at.desc');
    State.pagos=await sbGet('pagos_prestamo','select=*&order=fecha_pago.desc');
    State.ahorros=await sbGet('ahorros','select=id,usuario_id,monto');
    State.ciclo=(await sbGet('ciclos','estado=eq.activo&limit=1'))[0]||null;
    
    // Marcar morosos
    const hoy=toISODate();
    for(const p of State.prestamos){
      if(p.estado==='activo'&&p.fecha_vencimiento&&p.fecha_vencimiento<hoy&&parseFloat(p.saldo_pendiente)>0){
        await sbUpdate('prestamos',p.id,{estado:'moratorio'});p.estado='moratorio';
      }
    }
    
    setText('bSocios',State.socios.length);
    renderStats();renderCharts();renderTabla();
    console.log(`✅ [PRESTAMOS] ${State.prestamos.length} préstamos, ${State.pagos.length} pagos`);
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}

// ===== KPIs =====
function renderStats(){
  const activos=State.prestamos.filter(p=>p.estado!=='pagado');
  const enCampo=activos.reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  const morosos=State.prestamos.filter(p=>p.estado==='moratorio').length;
  const interes=State.pagos.reduce((s,d)=>s+(parseFloat(d.monto_interes||0)||0),0);
  const caja=(State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0))+interes-enCampo;
  
  setText('kTotal',State.prestamos.length);
  setText('kCampo',money(enCampo));
  setText('kMorosos',morosos);
  setText('kInteres',money(interes));
  setText('kCaja',money(caja));
  setText('cTodos',State.prestamos.length);
  setText('cActivos',State.prestamos.filter(p=>p.estado==='activo').length);
  setText('cMorosos',morosos);
  setText('cPagados',State.prestamos.filter(p=>p.estado==='pagado').length);
  setText('bPrestamos',State.prestamos.filter(p=>p.estado!=='pagado').length);
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined'){console.warn('Chart.js NO cargado');return;}
  const dark=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=dark?'#64748b':'#94a3b8';
  
  const cnt={activo:0,moratorio:0,pagado:0};
  State.prestamos.forEach(p=>{if(p.estado)cnt[p.estado]=(cnt[p.estado]||0)+1;});
  
  if(State.charts.estado)State.charts.estado.destroy();
  const e1=$id('chEstado');
  if(e1){
    State.charts.estado=new Chart(e1,{
      type:'doughnut',
      data:{labels:['Activos','Morosos','Pagados'],datasets:[{data:[cnt.activo,cnt.moratorio,cnt.pagado],backgroundColor:['#10b981','#ef4444','#3b82f6'],borderWidth:0}]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt}}}}
    });
  }
  
  const top={};
  State.prestamos.filter(p=>p.estado!=='pagado').forEach(p=>{
    const s=State.socios.find(x=>x.id===p.usuario_id);
    const n=s?`${s.nombres} ${s.apellidos}`:'—';
    top[n]=(top[n]||0)+parseFloat(p.saldo_pendiente||0);
  });
  const ord=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,8);
  
  if(State.charts.socios)State.charts.socios.destroy();
  const e2=$id('chSocios');
  if(e2){
    State.charts.socios=new Chart(e2,{
      type:'bar',
      data:{labels:ord.map(x=>x[0].length>16?x[0].slice(0,16)+'…':x[0]),datasets:[{label:'Saldo (S/)',data:ord.map(x=>x[1]),backgroundColor:'#a855f7',borderRadius:8}]},
      options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{color:dark?'#e2e8f0':'#334155'}},y:{ticks:{color:txt},grid:{display:false}}}}
    });
  }
}

// ===== TABLA =====
const nombreSocio=id=>{const s=State.socios.find(x=>x.id===id);return s?`${s.nombres} ${s.apellidos}`:'—';};
const dniSocio=id=>{const s=State.socios.find(x=>x.id===id);return s?s.dni:'—';};

function renderTabla(){
  const tb=$id('tbodyPrestamos');if(!tb)return;
  let rows=State.prestamos;
  if(State.filter!=='todos')rows=rows.filter(p=>p.estado===State.filter);
  if(State.search)rows=rows.filter(p=>nombreSocio(p.usuario_id).toLowerCase().includes(State.search)||dniSocio(p.usuario_id).includes(State.search));
  
  setText('tblCount',`${rows.length} préstamo(s)`);
  if(!rows.length){tb.innerHTML='<tr><td colspan="9" class="empty">📭 Sin préstamos</td></tr>';return;}
  
  tb.innerHTML=rows.map(p=>{
    const mt=parseFloat(p.monto_total)||0,sp=parseFloat(p.saldo_pendiente)||0;
    const prog=mt>0?Math.round(((mt-sp)/mt)*100):0;
    return `<tr>
      <td><div class="socio-cell"><div class="socio-av">${(nombreSocio(p.usuario_id)||'?').charAt(0)}</div><div><div class="socio-name">${nombreSocio(p.usuario_id)}</div><div class="socio-dni">DNI: ${dniSocio(p.usuario_id)}</div></div></div></td>
      <td style="font-weight:700">${money(p.monto_solicitado)}</td>
      <td>${p.tasa_interes||10}%</td>
      <td>${money(mt)}</td>
      <td style="color:${sp>0?'var(--err)':'var(--ok)'};font-weight:700">${money(sp)}<div class="prog-wrap"><div class="prog-fill" style="width:${prog}%"></div></div></td>
      <td>${money(p.cuota_semanal)}</td>
      <td style="font-size:.8rem">${p.fecha_vencimiento||'—'}</td>
      <td><span class="badge ${p.estado}">${(p.estado||'').toUpperCase()}</span></td>
      <td style="text-align:right"><div class="action-btns" style="justify-content:flex-end">
        <button class="action-btn plus" onclick="abrirModalPago('${p.id}')" title="Registrar pago">💳</button>
        <button class="action-btn del" onclick="eliminarPrestamo('${p.id}')" title="Eliminar">🗑️</button>
      </div></td></tr>`;
  }).join('');
}

// ===== MODAL PRÉSTAMO =====
function abrirModalPrestamo(){
  const sel=$id('prestamoSocio');if(!sel){toast('Error','No existe #prestamoSocio','error');return;}
  sel.innerHTML='<option value="">— Seleccionar Socio —</option>'+State.socios.filter(s=>s.estado==='activo').map(s=>{
    const ah=State.ahorros.filter(a=>a.usuario_id===s.id).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);
    return `<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI ${s.dni}) — Cap: ${money(r2(ah*3))}</option>`;
  }).join('');
  sel.value='';setVal('prestamoMonto','');setVal('prestamoTasa','10');setVal('prestamoPlazo','12');
  setVal('prestamoAval','');setVal('prestamoObs','');
  const rp=$id('resumenPrestamo');if(rp)rp.classList.remove('show');
  setText('prestamoCap','Capacidad: —');
  const b=$id('savePrestamoBtn');if(b){b.disabled=false;b.textContent='💾 Desembolsar';}
  openModal('modalPrestamo');
}

function calcularResumen(){
  const uid=$id('prestamoSocio')?.value;const m=r2(parseFloat($id('prestamoMonto')?.value)||0);const t=parseFloat($id('prestamoTasa')?.value)||0;const pl=parseInt($id('prestamoPlazo')?.value)||1;
  if(uid){const ah=State.ahorros.filter(a=>a.usuario_id===uid).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);setText('prestamoCap',`💡 Cap: ${money(r2(ah*3))}`);}
  const rp=$id('resumenPrestamo');
  if(m>0){const i=r2(m*(t/100)),tot=r2(m+i),cu=r2(tot/pl);setText('resInteres',money(i));setText('resTotal',money(tot));setText('resCuota',money(cu));setText('resVence',new Date(Date.now()+pl*7*864e5).toISOString().split('T')[0]);if(rp)rp.classList.add('show');}
  else if(rp)rp.classList.remove('show');
}

async function guardarPrestamo(){
  const btn=$id('savePrestamoBtn');const uid=$id('prestamoSocio')?.value;const m=r2(parseFloat($id('prestamoMonto')?.value)||0);const t=parseFloat($id('prestamoTasa')?.value)||0;const pl=parseInt($id('prestamoPlazo')?.value)||0;
  if(!uid){toast('Atención','Selecciona un socio.','warning');return;}
  if(m<50){toast('Atención','Monto mínimo S/ 50.00.','warning');return;}
  if(!pl){toast('Atención','Selecciona un plazo.','warning');return;}
  const socio=State.socios.find(s=>s.id===uid);
  const ah=State.ahorros.filter(a=>a.usuario_id===uid).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);
  if(m>ah*3){toast('Monto Excedido',`Capacidad: ${money(r2(ah*3))}`,'error');return;}
  
  if(btn){btn.disabled=true;btn.textContent='Desembolsando...';}
  try{
    const i=r2(m*(t/100)),tot=r2(m+i),cu=r2(tot/pl);
    const venc=new Date(Date.now()+pl*7*864e5).toISOString().split('T')[0];
    
    await sbInsert('prestamos',{
      usuario_id:uid,
      monto_solicitado:m,
      monto_total:tot,
      monto_interes:i,
      tasa_interes:t,
      plazo_semanas:pl,
      cuota_semanal:cu,
      saldo_pendiente:tot,
      capital_pagado:0,
      interes_pagado:0,
      estado:'activo',
      fecha_desembolso:toISODate(),
      fecha_vencimiento:venc,
      semana_numero:Math.ceil(new Date().getDate()/7),
      ciclo_id:State.ciclo?State.ciclo.id:null,
      aval:$id('prestamoAval')?.value.trim()||null,
      observaciones:$id('prestamoObs')?.value.trim()||null,
      aprobado_por:State.user.id,
      hora_registro:toISOTime()
    });
    
    closeModal('modalPrestamo');
    toast('Préstamo Desembolsado',`✅ ${socio?socio.nombres:''} · Total ${money(tot)} · Cuota ${money(cu)}/sem`,'success',loadData);
  }catch(e){toast('Error al Desembolsar',e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='💾 Desembolsar';}}
}

// ===== MODAL PAGO =====
function abrirModalPago(pid){
  const sel=$id('pagoPrestamo');if(!sel){toast('Error','No existe #pagoPrestamo','error');return;}
  sel.innerHTML='<option value="">— Seleccionar —</option>'+State.prestamos.filter(p=>p.estado!=='pagado').map(p=>`<option value="${p.id}">${nombreSocio(p.usuario_id)} · Saldo ${money(p.saldo_pendiente)}</option>`).join('');
  if(pid)sel.value=pid;
  setVal('pagoCapital','0');setVal('pagoInteres','0');setVal('pagoComision','0');setVal('pagoMetodo','efectivo');setVal('pagoOperacion','');setVal('pagoObs','');
  const g=$id('pagoGrupoOp');if(g)g.style.display='none';
  const p=State.prestamos.find(x=>x.id===sel.value);
  if(p){setVal('pagoCapital',(parseFloat(p.cuota_semanal)||0).toFixed(2));setText('pagoSaldo',`Saldo: ${money(p.saldo_pendiente)}`);}
  else setText('pagoSaldo','Saldo: —');
  const b=$id('savePagoBtn');if(b){b.disabled=false;b.textContent='💾 Registrar Pago';}
  openModal('modalPago');
}

async function guardarPago(){
  const btn=$id('savePagoBtn');const pid=$id('pagoPrestamo')?.value;
  const cap=r2(parseFloat($id('pagoCapital')?.value)||0),int=r2(parseFloat($id('pagoInteres')?.value)||0),com=r2(parseFloat($id('pagoComision')?.value)||0);
  const tot=r2(cap+int+com);const met=$id('pagoMetodo')?.value||'efectivo';const op=$id('pagoOperacion')?.value.trim();
  if(!pid){toast('Atención','Selecciona un préstamo.','warning');return;}
  if(tot<=0){toast('Atención','El pago debe ser mayor a 0.','warning');return;}
  if(met!=='efectivo'&&!op){toast('Atención','Ingresa el N° de operación.','warning');return;}
  const p=State.prestamos.find(x=>x.id===pid);if(!p){toast('Error','Préstamo no encontrado','error');return;}
  if(tot>parseFloat(p.saldo_pendiente)+0.01){toast('Error',`Pago excede saldo.`,'error');return;}
  
  if(btn){btn.disabled=true;btn.textContent='Registrando...';}
  try{
    await sbInsert('pagos_prestamo',{
      prestamo_id:pid,
      usuario_id:p.usuario_id,
      monto_capital:cap,
      monto_interes:int,
      comision:com,
      monto_total:tot,
      metodo_pago:met,
      numero_operacion:op||null,
      fecha_pago:new Date().toISOString(),
      hora_registro:toISOTime(),
      registrado_por:State.user.id,
      observaciones:$id('pagoObs')?.value.trim()||null
    });
    
    const ns=r2(parseFloat(p.saldo_pendiente)-tot);
    await sbUpdate('prestamos',pid,{saldo_pendiente:Math.max(0,ns),capital_pagado:r2((parseFloat(p.capital_pagado)||0)+cap),interes_pagado:r2((parseFloat(p.interes_pagado)||0)+int),estado:ns<=0?'pagado':p.estado});
    
    closeModal('modalPago');
    toast('Pago Registrado',`💳 ${money(tot)} · Nuevo saldo ${money(Math.max(0,ns))}`,'success',loadData);
  }catch(e){toast('Error al Registrar Pago',e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='💾 Registrar Pago';}}
}

function eliminarPrestamo(id){
  const p=State.prestamos.find(x=>x.id===id);if(!p)return;
  confirmar('Eliminar',`¿Eliminar préstamo de ${nombreSocio(p.usuario_id)}?`,async()=>{
    try{await fetch(SB_URL+'/rest/v1/prestamos?id=eq.'+id,{method:'DELETE',headers:H});toast('Eliminado','OK','success',loadData);}catch(e){toast('Error',e.message,'error');}
  });
}

function exportCSV(){
  if(!State.prestamos.length){toast('Sin datos','No hay préstamos.','info');return;}
  const rows=[['Socio','DNI','Principal','Total','Saldo','Estado']];
  State.prestamos.forEach(p=>rows.push([nombreSocio(p.usuario_id),dniSocio(p.usuario_id),parseFloat(p.monto_solicitado).toFixed(2),parseFloat(p.monto_total).toFixed(2),parseFloat(p.saldo_pendiente).toFixed(2),p.estado||'']));
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download='prestamos.csv';a.click();
  toast('Exportado','CSV descargado.','success');
}

window.abrirModalPrestamo=abrirModalPrestamo;window.guardarPrestamo=guardarPrestamo;
window.abrirModalPago=abrirModalPago;window.guardarPago=guardarPago;
window.eliminarPrestamo=eliminarPrestamo;window.calcularResumen=calcularResumen;window.exportCSV=exportCSV;