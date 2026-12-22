// ============================================================
// MÓDULO REPORTES — V1
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};

async function sbGet(t,q=''){try{const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});if(!r.ok){console.warn('SB',t,r.status);return[];}const d=await r.json();return Array.isArray(d)?d:[];}catch(e){console.warn('SB err',t,e);return[];}}

const $id=id=>document.getElementById(id);
const money=v=>`S/ ${(Number(v)||0).toFixed(2)}`;
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};

const State={user:null,socios:[],ahorros:[],prestamos:[],multas:[],pagos:[],asistencias:[],ciclo:null,charts:{},filter:'mes',search:''};

// ===== TOAST =====
function toast(title,msg,type='info'){
  const t=document.createElement('div');t.className='modal';
  const bg=type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':type==='success'?'linear-gradient(135deg,#10b981,#059669)':'var(--grad)';
  t.innerHTML=`<div class="m-box" style="max-width:420px;text-align:center"><div class="m-head" style="background:${bg}"><h3>${title}</h3><button class="m-x" onclick="this.closest('.modal').remove()">✕</button></div><div class="m-body"><p style="margin:0;color:var(--tx);line-height:1.6">${msg}</p></div><div class="m-foot" style="justify-content:center"><button class="btn p" onclick="this.closest('.modal').remove()">Aceptar</button></div></div>`;
  document.body.appendChild(t);setTimeout(()=>t.classList.add('on'),10);
}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded',()=>{
  console.log('🚀 [REPORTES] DOM cargado');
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
  $id('btnActualizar')?.addEventListener('click',loadData);
  $id('btnExportCSV')?.addEventListener('click',exportCSV);
  $id('btnImprimir')?.addEventListener('click',()=>window.print());
  $id('filterPeriodo')?.addEventListener('change',e=>{State.filter=e.target.value;loadData();});
  const s=$id('searchSocio');if(s)s.addEventListener('input',e=>{State.search=e.target.value.toLowerCase();renderResumen();});
  console.log('✅ [REPORTES] Eventos registrados');
}

// ===== CARGA =====
async function loadData(){
  try{
    const [socios,ahorros,prestamos,multas,pagos,asistencias,ciclos]=await Promise.all([
      sbGet('usuarios','rol=eq.socio&select=id,dni,nombres,apellidos,estado,foto_url'),
      sbGet('ahorros','select=*'),
      sbGet('prestamos','select=*'),
      sbGet('multas','select=*'),
      sbGet('pagos_prestamo','select=*'),
      sbGet('asistencias','select=*'),
      sbGet('ciclos','estado=eq.activo&limit=1')
    ]);
    State.socios=socios||[];State.ahorros=ahorros||[];State.prestamos=prestamos||[];
    State.multas=multas||[];State.pagos=pagos||[];State.asistencias=asistencias||[];
    State.ciclo=(ciclos||[])[0]||null;
    setText('bSocios',State.socios.length);
    renderStats();renderCharts();renderResumen();
    console.log('✅ [REPORTES] Datos cargados');
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}

// ===== KPIs =====
function renderStats(){
  const activos=State.socios.filter(s=>s.estado==='activo').length;
  const totalAhorro=State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);
  const enCampo=State.prestamos.filter(p=>p.estado!=='pagado').reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  const multasCobradas=State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);
  const intereses=State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);
  const caja=totalAhorro+intereses+multasCobradas-enCampo;
  setText('kSocios',activos);
  setText('kAhorros',money(totalAhorro));
  setText('kPrestamos',money(enCampo));
  setText('kMultas',money(multasCobradas));
  setText('kCaja',money(caja));
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined')return;
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  const grid=light?'#e2e8f0':'#334155';

  // 1. Evolución de ahorros por semana
  const sem={};State.ahorros.forEach(a=>{const s=a.semana_numero||1;sem[s]=(sem[s]||0)+parseFloat(a.monto||0);});
  const ks=Object.keys(sem).sort((a,b)=>a-b);
  if(State.charts.evol)State.charts.evol.destroy();
  const e1=$id('chEvolucion');
  if(e1)State.charts.evol=new Chart(e1,{type:'line',data:{labels:ks.map(s=>'Sem '+s),datasets:[{label:'Ahorros (S/)',data:ks.map(s=>sem[s]),borderColor:'#a855f7',backgroundColor:'rgba(168,85,247,.1)',fill:true,tension:.4,pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:txt}}},scales:{x:{ticks:{color:txt},grid:{color:grid}},y:{ticks:{color:txt},grid:{color:grid}}}}});

  // 2. Distribución de préstamos
  const ac=State.prestamos.filter(p=>p.estado==='activo').length;
  const pg=State.prestamos.filter(p=>p.estado==='pagado').length;
  const mo=State.prestamos.filter(p=>p.estado==='moratorio').length;
  if(State.charts.pres)State.charts.pres.destroy();
  const e2=$id('chPrestamos');
  if(e2)State.charts.pres=new Chart(e2,{type:'doughnut',data:{labels:['Activos','Pagados','Morosos'],datasets:[{data:[ac,pg,mo],backgroundColor:['#10b981','#3b82f6','#ef4444'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt}}}}});

  // 3. Flujo de caja (ingresos vs egresos)
  const ingresos=totalAhorro()+multasCobradas()+interesesCobrados();
  const egresos=State.prestamos.reduce((s,p)=>s+(parseFloat(p.monto_principal)||0),0);
  if(State.charts.flujo)State.charts.flujo.destroy();
  const e3=$id('chFlujo');
  if(e3)State.charts.flujo=new Chart(e3,{type:'bar',data:{labels:['Ingresos','Egresos','Balance'],datasets:[{data:[ingresos,egresos,ingresos-egresos],backgroundColor:['#10b981','#ef4444','#3b82f6'],borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{display:false}},y:{ticks:{color:txt},grid:{color:grid}}}}});

  // 4. Asistencia semanal
  const asistSem={};State.asistencias.forEach(a=>{const s=a.semana_numero||1;asistSem[s]=(asistSem[s]||0)+1;});
  const as=Object.keys(asistSem).sort((a,b)=>a-b);
  if(State.charts.asist)State.charts.asist.destroy();
  const e4=$id('chAsistencia');
  if(e4)State.charts.asist=new Chart(e4,{type:'bar',data:{labels:as.map(s=>'Sem '+s),datasets:[{label:'Asistencias',data:as.map(s=>asistSem[s]),backgroundColor:'#fbbf24',borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{display:false}},y:{ticks:{color:txt,stepSize:1},grid:{color:grid}}}}});
}

function totalAhorro(){return State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);}
function multasCobradas(){return State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);}
function interesesCobrados(){return State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);}

// ===== TABLA RESUMEN =====
function renderResumen(){
  const tb=$id('tbodyResumen');if(!tb)return;
  let rows=State.socios.filter(s=>s.estado==='activo');
  if(State.search)rows=rows.filter(s=>`${s.nombres} ${s.apellidos}`.toLowerCase().includes(State.search)||(s.dni||'').includes(State.search));
  if(!rows.length){tb.innerHTML='<tr><td colspan="7" class="empty">Sin socios</td></tr>';return;}
  tb.innerHTML=rows.map(s=>{
    const ah=State.ahorros.filter(a=>a.usuario_id===s.id).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);
    const pr=State.prestamos.find(p=>p.usuario_id===s.id&&p.estado!=='pagado');
    const mu=State.multas.filter(m=>m.usuario_id===s.id&&m.estado==='pendiente').reduce((x,m)=>x+(parseFloat(m.monto)||0),0);
    const as=State.asistencias.filter(a=>a.usuario_id===s.id).length;
    const balance=ah-(pr?parseFloat(pr.saldo_pendiente):0)-mu;
    return `<tr>
      <td><div class="socio-cell"><div class="socio-av">${(s.nombres||'?').charAt(0)}</div><div><div class="socio-name">${s.nombres} ${s.apellidos}</div></div></div></td>
      <td>${s.dni||'—'}</td>
      <td style="color:var(--ok);font-weight:700">${money(ah)}</td>
      <td style="color:var(--err);font-weight:700">${pr?money(pr.saldo_pendiente):'—'}</td>
      <td style="color:var(--warn);font-weight:700">${mu>0?money(mu):'—'}</td>
      <td>${as}</td>
      <td style="color:${balance>=0?'var(--ok)':'var(--err)'};font-weight:700">${money(balance)}</td>
    </tr>`;
  }).join('');
}

// ===== EXPORT CSV =====
function exportCSV(){
  const rows=[['Socio','DNI','Total Ahorrado','Préstamo Activo','Multas Pend.','Asistencias','Balance']];
  State.socios.filter(s=>s.estado==='activo').forEach(s=>{
    const ah=State.ahorros.filter(a=>a.usuario_id===s.id).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);
    const pr=State.prestamos.find(p=>p.usuario_id===s.id&&p.estado!=='pagado');
    const mu=State.multas.filter(m=>m.usuario_id===s.id&&m.estado==='pendiente').reduce((x,m)=>x+(parseFloat(m.monto)||0),0);
    const as=State.asistencias.filter(a=>a.usuario_id===s.id).length;
    const balance=ah-(pr?parseFloat(pr.saldo_pendiente):0)-mu;
    rows.push([`${s.nombres} ${s.apellidos}`,s.dni||'',ah.toFixed(2),pr?pr.saldo_pendiente.toFixed(2):'0',mu.toFixed(2),as,balance.toFixed(2)]);
  });
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download=`reporte_${new Date().toISOString().split('T')[0]}.csv`;a.click();
  toast('Exportado','CSV descargado.','success');
}