// ============================================================
// MÓDULO AUDITORÍA — V1
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};

async function sbGet(t,q=''){try{const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});if(!r.ok){console.warn('SB',t,r.status);return[];}const d=await r.json();return Array.isArray(d)?d:[];}catch(e){console.warn('SB err',t,e);return[];}}

const $id=id=>document.getElementById(id);
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};

const State={user:null,logs:[],usuarios:[],charts:{},filter:{accion:'todas',tabla:'todas',periodo:'semana',search:''},page:1,perPage:25};

const ACCION_LABEL={insert:'📥 Inserción',update:'✏️ Modificación',delete:'🗑️ Eliminación',login:'🔑 Inicio sesión',logout:'🚪 Cierre sesión'};
const TABLA_LABEL={ahorros:'💰 Ahorros',prestamos:'📝 Préstamos',multas:'⚠️ Multas',asistencias:'📅 Asistencias',usuarios:'👥 Usuarios',liquidaciones:'💸 Liquidaciones',cierres_ciclo:'🔄 Cierres',pagos_prestamo:'💳 Pagos',config_multas:'⚙️ Config'};

// ===== TOAST =====
function toast(title,msg,type='info'){
  const t=document.createElement('div');t.className='modal';
  const bg=type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':type==='success'?'linear-gradient(135deg,#10b981,#059669)':'var(--grad)';
  t.innerHTML=`<div class="m-box" style="max-width:420px;text-align:center"><div class="m-head" style="background:${bg}"><h3>${title}</h3><button class="m-x" onclick="this.closest('.modal').remove()">✕</button></div><div class="m-body"><p style="margin:0;color:var(--tx);line-height:1.6">${msg}</p></div><div class="m-foot" style="justify-content:center"><button class="btn p" onclick="this.closest('.modal').remove()">Aceptar</button></div></div>`;
  document.body.appendChild(t);setTimeout(()=>t.classList.add('on'),10);
}
function closeModal(id){const m=$id(id);if(m)m.classList.remove('on');}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded',()=>{
  console.log('🚀 [AUDITORÍA] DOM cargado');
  const stored=localStorage.getItem('currentUser');
  if(!stored){location.href='../index.html';return;}
  try{State.user=JSON.parse(stored);}catch(e){location.href='../index.html';return;}
  if(State.user.rol!=='admin'){location.href='../socio/dashboard.html';return;}
  initUI();initTheme();initNav();
  loadData().then(()=>{try{bindEvents();}catch(e){console.error(e);}});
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
  $id('popLogout')?.addEventListener('click',()=>{localStorage.removeItem('currentUser');location.href='../index.html';});
  $id('btnLogoutTop')?.addEventListener('click',()=>{localStorage.removeItem('currentUser');location.href='../index.html';});
}

// ===== BIND EVENTS =====
function bindEvents(){
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',e=>{const m=e.target.closest('.modal');if(m)m.classList.remove('on');}));
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on');}));
  $id('btnRefrescar')?.addEventListener('click',loadData);
  $id('btnExportar')?.addEventListener('click',exportarCSV);
  $id('filterAccion')?.addEventListener('change',e=>{State.filter.accion=e.target.value;State.page=1;renderTabla();});
  $id('filterTabla')?.addEventListener('change',e=>{State.filter.tabla=e.target.value;State.page=1;renderTabla();});
  $id('filterPeriodo')?.addEventListener('change',e=>{State.filter.periodo=e.target.value;State.page=1;renderTabla();});
  const s=$id('searchAudit');if(s)s.addEventListener('input',e=>{State.filter.search=e.target.value.toLowerCase();State.page=1;renderTabla();});
  console.log('✅ [AUDITORÍA] Eventos registrados');
}

// ===== CARGA =====
async function loadData(){
  try{
    const [logs,usuarios]=await Promise.all([
      sbGet('audit_log','select=*&order=created_at.desc&limit=1000'),
      sbGet('usuarios','select=id,nombres,apellidos,rol')
    ]);
    State.logs=logs||[];State.usuarios=usuarios||[];
    setText('bSocios',State.usuarios.filter(u=>u.rol==='socio').length);
    renderStats();renderCharts();renderTabla();
    console.log(`✅ [AUDITORÍA] ${State.logs.length} registros`);
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}

// ===== HELPERS =====
const getUsuario=id=>State.usuarios.find(u=>u.id===id);
const nombreUsuario=id=>{const u=getUsuario(id);return u?`${u.nombres} ${u.apellidos}`:'Sistema';};
const rolUsuario=id=>{const u=getUsuario(id);return u?u.rol.toUpperCase():'—';};

function filtrarLogs(){
  let logs=[...State.logs];
  // Período
  const ahora=new Date();
  if(State.filter.periodo==='hoy'){
    const hoy=ahora.toISOString().split('T')[0];
    logs=logs.filter(l=>(l.created_at||'').startsWith(hoy));
  }else if(State.filter.periodo==='semana'){
    const hace7=new Date(ahora.getTime()-7*864e5).toISOString();
    logs=logs.filter(l=>l.created_at>=hace7);
  }else if(State.filter.periodo==='mes'){
    const mes=ahora.getFullYear()+'-'+String(ahora.getMonth()+1).padStart(2,'0');
    logs=logs.filter(l=>(l.created_at||'').startsWith(mes));
  }
  // Acción
  if(State.filter.accion!=='todas')logs=logs.filter(l=>l.accion===State.filter.accion);
  // Tabla
  if(State.filter.tabla!=='todas')logs=logs.filter(l=>l.tabla_afectada===State.filter.tabla);
  // Búsqueda
  if(State.filter.search){
    const q=State.filter.search;
    logs=logs.filter(l=>{
      const usr=nombreUsuario(l.usuario_id).toLowerCase();
      return (l.accion||'').toLowerCase().includes(q)||(l.tabla_afectada||'').toLowerCase().includes(q)||usr.includes(q)||(l.ip_origen||'').includes(q);
    });
  }
  return logs;
}

// ===== STATS =====
function renderStats(){
  const hoy=new Date().toISOString().split('T')[0];
  setText('kTotal',State.logs.length);
  setText('kHoy',State.logs.filter(l=>(l.created_at||'').startsWith(hoy)).length);
  setText('kInsert',State.logs.filter(l=>l.accion==='insert').length);
  setText('kUpdate',State.logs.filter(l=>l.accion==='update').length);
  setText('kDelete',State.logs.filter(l=>l.accion==='delete').length);
  setText('kAdmins',State.usuarios.filter(u=>u.rol==='admin').length);
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined')return;
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  const grid=light?'#e2e8f0':'#334155';

  // Actividad últimos 7 días
  const dias=[];const counts=[];
  for(let i=6;i>=0;i--){
    const d=new Date();d.setDate(d.getDate()-i);
    const f=d.toISOString().split('T')[0];
    dias.push(d.toLocaleDateString('es-PE',{day:'2-digit',month:'short'}));
    counts.push(State.logs.filter(l=>(l.created_at||'').startsWith(f)).length);
  }
  if(State.charts.actividad)State.charts.actividad.destroy();
  const e1=$id('chActividad');
  if(e1)State.charts.actividad=new Chart(e1,{type:'bar',data:{labels:dias,datasets:[{label:'Acciones',data:counts,backgroundColor:'#a855f7',borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{display:false}},y:{ticks:{color:txt,stepSize:1},grid:{color:grid}}}}});

  // Distribución por tabla
  const porTabla={};State.logs.forEach(l=>{const t=l.tabla_afectada||'otro';porTabla[t]=(porTabla[t]||0)+1;});
  const labels=Object.keys(porTabla).map(t=>TABLA_LABEL[t]||t);
  const data=Object.values(porTabla);
  const colors=['#7c3aed','#10b981','#f59e0b','#ef4444','#3b82f6','#14b8a6','#f43f5e','#8b5cf6'];
  if(State.charts.tablas)State.charts.tablas.destroy();
  const e2=$id('chTablas');
  if(e2)State.charts.tablas=new Chart(e2,{type:'doughnut',data:{labels:data.length?labels:['Sin datos'],datasets:[{data:data.length?data:[1],backgroundColor:colors,borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt,font:{size:11}}}}}});
}

// ===== TABLA =====
function renderTabla(){
  const tb=$id('tbodyAudit');if(!tb)return;
  const logs=filtrarLogs();
  const totalPages=Math.max(1,Math.ceil(logs.length/State.perPage));
  if(State.page>totalPages)State.page=totalPages;
  const start=(State.page-1)*State.perPage;
  const page=logs.slice(start,start+State.perPage);
  setText('tblCount',`${logs.length} registro(s)`);
  if(!page.length){tb.innerHTML='<tr><td colspan="7" class="empty">📭 Sin registros en este filtro</td></tr>';renderPagination(0);return;}
  tb.innerHTML=page.map(l=>{
    const dt=new Date(l.created_at);
    const fecha=dt.toLocaleDateString('es-PE',{day:'2-digit',month:'short',year:'numeric'});
    const hora=dt.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'});
    const accionCls=l.accion||'insert';
    const detalle=JSON.stringify(l.detalles||{}).slice(0,80);
    return `<tr>
      <td><div class="time-cell">${fecha}<br><small style="color:var(--tx3)">${hora}</small></div></td>
      <td><div class="user-cell"><div class="user-av">${(nombreUsuario(l.usuario_id)||'?').charAt(0)}</div><div><div class="user-name">${nombreUsuario(l.usuario_id)}</div><div class="user-role">${rolUsuario(l.usuario_id)}</div></div></div></td>
      <td><span class="badge ${accionCls}">${ACCION_LABEL[l.accion]||l.accion.toUpperCase()}</span></td>
      <td><span class="badge tabla">${TABLA_LABEL[l.tabla_afectada]||l.tabla_afectada}</span></td>
      <td><div class="detalle-preview" title="${detalle}">${detalle}...</div></td>
      <td><span class="ip-cell">${l.ip_origen||'—'}</span></td>
      <td><div class="action-btns"><button class="action-btn view" onclick="verDetalle('${l.id}')" title="Ver detalle">👁️</button></div></td>
    </tr>`;
  }).join('');
  renderPagination(totalPages);
}

function renderPagination(total){
  const pg=$id('pagination');if(!pg)return;
  if(total<=1){pg.innerHTML='';return;}
  let html=`<button class="page-btn" ${State.page===1?'disabled':''} onclick="cambiarPagina(${State.page-1})">‹ Anterior</button>`;
  for(let i=1;i<=total;i++){
    if(total>7&&i>2&&i<total-1&&Math.abs(i-State.page)>1){if(i===3||i===total-2)html+='<span style="color:var(--tx3)">...</span>';continue;}
    html+=`<button class="page-btn ${i===State.page?'active':''}" onclick="cambiarPagina(${i})">${i}</button>`;
  }
  html+=`<button class="page-btn" ${State.page===total?'disabled':''} onclick="cambiarPagina(${State.page+1})">Siguiente ›</button>`;
  pg.innerHTML=html;
}
window.cambiarPagina=p=>{State.page=p;renderTabla();document.querySelector('.table-card').scrollIntoView({behavior:'smooth'});};

// ===== DETALLE =====
function verDetalle(id){
  const l=State.logs.find(x=>x.id===id);if(!l)return;
  const dt=new Date(l.created_at);
  const body=$id('detalleBody');if(!body)return;
  body.innerHTML=`
    <div class="det-grid">
      <div class="det-item"><div class="dl">Fecha</div><div class="dv">${dt.toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div></div>
      <div class="det-item"><div class="dl">Hora</div><div class="dv">${dt.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</div></div>
      <div class="det-item"><div class="dl">Usuario</div><div class="dv">${nombreUsuario(l.usuario_id)}</div></div>
      <div class="det-item"><div class="dl">Rol</div><div class="dv">${rolUsuario(l.usuario_id)}</div></div>
      <div class="det-item"><div class="dl">Acción</div><div class="dv"><span class="badge ${l.accion}">${ACCION_LABEL[l.accion]||l.accion}</span></div></div>
      <div class="det-item"><div class="dl">Tabla Afectada</div><div class="dv"><span class="badge tabla">${TABLA_LABEL[l.tabla_afectada]||l.tabla_afectada}</span></div></div>
      <div class="det-item"><div class="dl">ID Registro</div><div class="dv" style="font-family:var(--mono);font-size:.78rem">${l.registro_id||'—'}</div></div>
      <div class="det-item"><div class="dl">IP Origen</div><div class="dv" style="font-family:var(--mono)">${l.ip_origen||'—'}</div></div>
      <div class="det-item full"><div class="dl">Detalles (JSON)</div><div class="json-box">${JSON.stringify(l.detalles||{},null,2)}</div></div>
    </div>`;
  openModal('modalDetalle');
}

// ===== EXPORTAR CSV =====
function exportarCSV(){
  const logs=filtrarLogs();
  if(!logs.length){toast('Sin datos','No hay registros para exportar','warning');return;}
  const rows=[['Fecha','Hora','Usuario','Rol','Acción','Tabla','ID Registro','IP','Detalles']];
  logs.forEach(l=>{
    const dt=new Date(l.created_at);
    rows.push([
      dt.toLocaleDateString('es-PE'),
      dt.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'}),
      nombreUsuario(l.usuario_id),
      rolUsuario(l.usuario_id),
      l.accion||'',
      l.tabla_afectada||'',
      l.registro_id||'',
      l.ip_origen||'',
      JSON.stringify(l.detalles||{}).replace(/"/g,'""')
    ]);
  });
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download=`auditoria_${new Date().toISOString().split('T')[0]}.csv`;a.click();
  toast('Exportado','CSV de auditoría descargado','success');
}

window.verDetalle=verDetalle;