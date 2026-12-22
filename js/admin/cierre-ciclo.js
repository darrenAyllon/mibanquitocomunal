// ============================================================
// MÓDULO CIERRE DE CICLO V2 — Con Desembolso
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};

async function sbGet(t,q=''){try{const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});if(!r.ok){console.warn('SB',t,r.status);return[];}const d=await r.json();return Array.isArray(d)?d:[];}catch(e){console.warn('SB err',t,e);return[];}}
async function sbInsert(t,data){const r=await fetch(SB_URL+'/rest/v1/'+t,{method:'POST',headers:{...H,'Prefer':'return=representation'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.message||'Error insert '+t);}const d=await r.json();return Array.isArray(d)?d[0]:d;}
async function sbUpdate(t,id,data){const r=await fetch(SB_URL+'/rest/v1/'+t+'?id=eq.'+id,{method:'PATCH',headers:H,body:JSON.stringify(data)});if(!r.ok)throw new Error('Error update '+t);}
async function sbInsertSafe(t,data){let d={...data};for(let i=0;i<12;i++){try{return await sbInsert(t,d);}catch(e){const msg=e.message||'';let m=msg.match(/column "([^"]+)"/i);if(!m)m=msg.match(/'([^']+)' column/i);if(m&&m[1] in d){delete d[m[1]];continue;}throw e;}}throw new Error('No se pudo insertar en '+t);}

const $id=id=>document.getElementById(id);
const money=v=>`S/ ${(Number(v)||0).toFixed(2)}`;
const r2=v=>Math.round((Number(v)||0)*100)/100;
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};
const toISODate=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const toISOTime=()=>{const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;};

const State={user:null,socios:[],ahorros:[],prestamos:[],multas:[],pagos:[],ciclo:null,cierres:[],liquidaciones:[],charts:{},filter:'todos',desembolsoId:null};

// ===== TOAST =====
function toast(title,msg,type='info',cb){
  const t=document.createElement('div');t.className='modal';
  const bg=type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':type==='success'?'linear-gradient(135deg,#10b981,#059669)':'var(--grad)';
  t.innerHTML=`<div class="m-box" style="max-width:420px;text-align:center"><div class="m-head" style="background:${bg}"><h3>${title}</h3><button class="m-x" onclick="this.closest('.modal').remove()">✕</button></div><div class="m-body"><p style="margin:0;color:var(--tx);line-height:1.6">${msg}</p></div><div class="m-foot" style="justify-content:center"><button class="btn p" onclick="this.closest('.modal').remove();${cb?'('+cb.toString()+')()':''}">Aceptar</button></div></div>`;
  document.body.appendChild(t);setTimeout(()=>t.classList.add('on'),10);
}
function confirmar(title,msg,onOk){
  const m=$id('modalConfirm');setText('cfTitle','⚠️ '+title);const cf=$id('cfMsg');if(cf)cf.innerHTML=msg;
  const ok=$id('cfOk');const nuevo=ok.cloneNode(true);ok.parentNode.replaceChild(nuevo,ok);
  nuevo.addEventListener('click',()=>{m.classList.remove('on');onOk&&onOk();});m.classList.add('on');
}
function closeModal(id){const m=$id(id);if(m)m.classList.remove('on');}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded',()=>{
  console.log('🚀 [CIERRE] DOM cargado');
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
  $id('btnCalcular')?.addEventListener('click',calcularLiquidacion);
  $id('btnDesembolsarTodos')?.addEventListener('click',desembolsarTodos);
  $id('btnExportar')?.addEventListener('click',exportarActa);
  $id('confirmDesembolso')?.addEventListener('click',confirmarDesembolso);
  $id('btnImprimirConstancia')?.addEventListener('click',()=>window.print());
  $id('filterEstado')?.addEventListener('change',e=>{State.filter=e.target.value;renderLiquidacion();});
  const dm=$id('dsMetodo');if(dm)dm.addEventListener('change',e=>{const g=$id('dsGrupoOp');if(g)g.style.display=e.target.value==='efectivo'?'none':'block';});
  console.log('✅ [CIERRE] Eventos registrados');
}

// ===== CARGA =====
async function loadData(){
  try{
    const [socios,ahorros,prestamos,multas,pagos,ciclos,cierres,liquidaciones]=await Promise.all([
      sbGet('usuarios','rol=eq.socio&select=id,dni,nombres,apellidos,estado,foto_url'),
      sbGet('ahorros','select=*'),
      sbGet('prestamos','select=*'),
      sbGet('multas','select=*'),
      sbGet('pagos_prestamo','select=*'),
      sbGet('ciclos','select=*'),
      sbGet('cierres_ciclo','select=*'),
      sbGet('liquidaciones','select=*')
    ]);
    State.socios=socios||[];State.ahorros=ahorros||[];State.prestamos=prestamos||[];
    State.multas=multas||[];State.pagos=pagos||[];State.ciclos=ciclos||[];
    State.cierres=cierres||[];State.liquidaciones=liquidaciones||[];
    State.ciclo=State.ciclos.find(c=>c.estado==='activo')||null;
    setText('bSocios',State.socios.length);
    renderCicloInfo();
    await validarCierre();
    renderStats();
    renderCharts();
    renderLiquidacion();
    renderHistorial();
    console.log('✅ [CIERRE] Datos cargados');
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}

function renderCicloInfo(){
  if(State.ciclo){setText('cicloBadge',`Ciclo: ${State.ciclo.nombre||'Actual'}`);setText('cicloFechas',`Inicio: ${State.ciclo.fecha_inicio?new Date(State.ciclo.fecha_inicio).toLocaleDateString('es-PE'):'—'}`);}
  else{setText('cicloBadge','Ciclo: No definido');setText('cicloFechas','Sin ciclo activo');}
}

async function validarCierre(){
  const list=$id('validationList');if(!list)return;
  const checks=[];
  if(State.ciclo){checks.push({ok:true,msg:'Ciclo activo definido'});}
  else{checks.push({ok:false,msg:'No hay ciclo activo definido'});}
  const morosos=State.prestamos.filter(p=>p.estado==='moratorio');
  if(morosos.length===0){checks.push({ok:true,msg:'Sin préstamos morosos'});}
  else{checks.push({ok:false,msg:`${morosos.length} préstamo(s) moroso(s) pendiente(s)`});}
  const multasPend=State.multas.filter(m=>m.estado==='pendiente').length;
  if(multasPend<=2){checks.push({ok:true,msg:`${multasPend} multa(s) pendiente(s)`});}
  else{checks.push({ok:false,msg:`${multasPend} multas pendientes (recomendado: ≤2)`});}
  const activos=State.socios.filter(s=>s.estado==='activo').length;
  checks.push({ok:activos>0,msg:`${activos} socio(s) activo(s)`});
  list.innerHTML=checks.map(c=>`<div class="v-item ${c.ok?'ok':'err'}"><span class="v-icon">${c.ok?'✅':'❌'}</span><span>${c.msg}</span></div>`).join('');
}

// ===== STATS =====
function renderStats(){
  const totalAhorro=State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);
  const intereses=State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);
  const multasCobradas=State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);
  const enCampo=State.prestamos.filter(p=>p.estado!=='pagado').reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  const fondo=totalAhorro+intereses+multasCobradas-enCampo;
  const utilidad=Math.max(0,fondo-totalAhorro);
  const yaDesembolsado=State.liquidaciones.filter(l=>l.estado==='pagado').reduce((s,l)=>s+(parseFloat(l.monto_total)||0),0);
  const pendiente=State.liquidaciones.filter(l=>l.estado==='pendiente').reduce((s,l)=>s+(parseFloat(l.monto_total)||0),0);
  setText('kAhorros',money(totalAhorro));setText('kIntereses',money(intereses));
  setText('kMultas',money(multasCobradas));setText('kCapital',money(enCampo));
  setText('kFondo',money(fondo));setText('kUtilidad',money(utilidad));
  setText('kDesembolsado',money(yaDesembolsado));setText('kPendiente',money(pendiente));
}

// ===== CÁLCULO LIQUIDACIÓN =====
function calcularLiquidacion(){
  const totalAhorro=State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);
  const intereses=State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);
  const multasCobradas=State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);
  const enCampo=State.prestamos.filter(p=>p.estado!=='pagado').reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  const fondo=totalAhorro+intereses+multasCobradas-enCampo;
  const utilidad=Math.max(0,fondo-totalAhorro);
  
  const activos=State.socios.filter(s=>s.estado==='activo');
  State.liquidacion=activos.map(s=>{
    const ahorroSocio=State.ahorros.filter(a=>a.usuario_id===s.id).reduce((x,a)=>x+(parseFloat(a.monto)||0),0);
    const pct=totalAhorro>0?(ahorroSocio/totalAhorro)*100:0;
    const utilidadAsignada=(pct/100)*utilidad;
    const existente=State.liquidaciones.find(l=>l.usuario_id===s.id&&l.ciclo_id===State.ciclo?.id);
    return {socio:s,ahorro:ahorroSocio,pct:r2(pct),utilidad:r2(utilidadAsignada),total:r2(ahorroSocio+utilidadAsignada),estado:existente?existente.estado:'pendiente',liqId:existente?existente.id:null};
  }).sort((a,b)=>b.ahorro-a.ahorro);
  
  renderLiquidacion();renderCharts();
  const btn=$id('btnDesembolsarTodos');if(btn)btn.disabled=State.liquidacion.length===0;
  toast('Liquidación Calculada',`✅ Utilidad total: ${money(utilidad)} · Repartida entre ${activos.length} socios`,'success');
}

function renderLiquidacion(){
  const tb=$id('tbodyLiquidacion');if(!tb)return;
  let rows=State.liquidacion||[];
  if(State.filter!=='todos')rows=rows.filter(l=>l.estado===State.filter);
  setText('tblCount',`${rows.length} socio(s)`);
  if(!rows.length){tb.innerHTML='<tr><td colspan="8" class="empty">Sin datos para liquidar</td></tr>';return;}
  tb.innerHTML=rows.map(l=>`
    <tr>
      <td><div class="socio-cell"><div class="socio-av">${(l.socio.nombres||'?').charAt(0)}</div><div><div class="socio-name">${l.socio.nombres} ${l.socio.apellidos}</div></div></div></td>
      <td>${l.socio.dni||'—'}</td>
      <td style="color:var(--ok);font-weight:700">${money(l.ahorro)}</td>
      <td><span class="badge ok">${l.pct}%</span></td>
      <td style="color:var(--gold);font-weight:700">${money(l.utilidad)}</td>
      <td style="font-weight:800;color:var(--p2)">${money(l.total)}</td>
      <td><span class="badge ${l.estado==='pagado'?'pagado':'pendiente'}">${l.estado.toUpperCase()}</span></td>
      <td><div class="action-btns">
        ${l.estado==='pendiente'?`<button class="action-btn pay" onclick="abrirDesembolso('${l.socio.id}')" title="Desembolsar">💸</button>`:''}
        <button class="action-btn view" onclick="verConstancia('${l.socio.id}')" title="Constancia">📄</button>
      </div></td>
    </tr>`).join('');
}

// ===== DESEMBOLSO INDIVIDUAL =====
function abrirDesembolso(uid){
  const l=State.liquidacion.find(x=>x.socio.id===uid);if(!l)return;
  State.desembolsoId=uid;
  setText('dsSocio',`${l.socio.nombres} ${l.socio.apellidos}`);
  setText('dsAhorro',money(l.ahorro));setText('dsUtilidad',money(l.utilidad));
  setText('dsTotal',money(l.total));
  $id('dsMetodo').value='efectivo';$id('dsOperacion').value='';$id('dsObservaciones').value='';
  $id('dsGrupoOp').style.display='none';
  openModal('modalDesembolso');
}

async function confirmarDesembolso(){
  const uid=State.desembolsoId;if(!uid){toast('Error','Socio no seleccionado','error');return;}
  const l=State.liquidacion.find(x=>x.socio.id===uid);if(!l)return;
  const met=$id('dsMetodo').value;const op=$id('dsOperacion').value.trim();const obs=$id('dsObservaciones').value.trim();
  if(met!=='efectivo'&&!op){toast('Atención','Ingresa el N° de operación','warning');return;}
  const btn=$id('confirmDesembolso');btn.disabled=true;btn.textContent='Procesando...';
  try{
    const ahora=new Date();
    await sbInsertSafe('liquidaciones',{
      ciclo_id:State.ciclo?.id||null,usuario_id:uid,
      monto_ahorro:l.ahorro,monto_utilidad:l.utilidad,monto_total:l.total,
      porcentaje_participacion:l.pct,metodo_pago:met,numero_operacion:op||null,
      fecha_desembolso:toISODate(),hora_desembolso:toISOTime(),
      registrado_por:State.user.id,observaciones:obs||null,estado:'pagado'
    });
    closeModal('modalDesembolso');
    toast('Desembolso Exitoso',`💸 ${money(l.total)} desembolsados a ${l.socio.nombres}<br>✅ Capital: ${money(l.ahorro)} + Utilidad: ${money(l.utilidad)}`,'success',loadData);
  }catch(e){toast('Error al Desembolsar',e.message,'error');}
  finally{btn.disabled=false;btn.textContent='💰 Confirmar Desembolso';}
}

// ===== DESEMBOLSO MASIVO =====
function desembolsarTodos(){
  const pendientes=(State.liquidacion||[]).filter(l=>l.estado==='pendiente');
  if(!pendientes.length){toast('Sin pendientes','Todos los socios ya recibieron su desembolso','info');return;}
  const total=pendientes.reduce((s,l)=>s+l.total,0);
  confirmar('Desembolso Masivo',`¿Desembolsar a <strong>${pendientes.length} socio(s)</strong> pendientes?<br><br><strong>Total:</strong> ${money(total)}<br><br>Se registrará como pago en efectivo para todos.`,async()=>{
    let ok=0;
    for(const l of pendientes){
      try{
        await sbInsertSafe('liquidaciones',{
          ciclo_id:State.ciclo?.id||null,usuario_id:l.socio.id,
          monto_ahorro:l.ahorro,monto_utilidad:l.utilidad,monto_total:l.total,
          porcentaje_participacion:l.pct,metodo_pago:'efectivo',
          fecha_desembolso:toISODate(),hora_desembolso:toISOTime(),
          registrado_por:State.user.id,estado:'pagado'
        });ok++;
      }catch(e){console.warn('Error desembolsando',l.socio.nombres,e);}
    }
    toast('Desembolso Masivo',`✅ ${ok} socio(s) recibieron su desembolso. Total: ${money(total)}`,'success',loadData);
  });
}

// ===== CONSTANCIA =====
function verConstancia(uid){
  const l=State.liquidacion.find(x=>x.socio.id===uid);if(!l)return;
  const liq=State.liquidaciones.find(x=>x.usuario_id===uid&&x.ciclo_id===State.ciclo?.id);
  const body=$id('constanciaBody');if(!body)return;
  body.innerHTML=`
    <div class="constancia">
      <h2>🏦 BANQUITO COMUNAL<br><small style="font-size:.9rem;color:#64748b">Constancia de Desembolso - Cierre de Ciclo</small></h2>
      <div class="c-row"><span class="c-label">Socio:</span><span class="c-value">${l.socio.nombres} ${l.socio.apellidos}</span></div>
      <div class="c-row"><span class="c-label">DNI:</span><span class="c-value">${l.socio.dni||'—'}</span></div>
      <div class="c-row"><span class="c-label">Ciclo:</span><span class="c-value">${State.ciclo?.nombre||'Actual'}</span></div>
      <div class="c-row"><span class="c-label">Fecha:</span><span class="c-value">${toISODate()}</span></div>
      <div class="c-divider" style="height:1px;background:#e2e8f0;margin:12px 0"></div>
      <div class="c-row"><span class="c-label">Capital Ahorrado:</span><span class="c-value">${money(l.ahorro)}</span></div>
      <div class="c-row"><span class="c-label">Participación:</span><span class="c-value">${l.pct}%</span></div>
      <div class="c-row"><span class="c-label">Utilidad Asignada:</span><span class="c-value">${money(l.utilidad)}</span></div>
      <div class="c-total"><span>TOTAL DESEMBOLSADO:</span><span>${money(l.total)}</span></div>
      ${liq?`<div class="c-row"><span class="c-label">Método:</span><span class="c-value">${(liq.metodo_pago||'efectivo').toUpperCase()} ${liq.numero_operacion?'· '+liq.numero_operacion:''}</span></div>
      <div class="c-row"><span class="c-label">Registrado por:</span><span class="c-value">${State.user.nombres} ${State.user.apellidos}</span></div>`:''}
      <div class="c-footer">Documento generado automáticamente por el sistema Banquito Comunal<br>Este documento certifica el desembolso correspondiente al cierre de ciclo.</div>
    </div>`;
  openModal('modalConstancia');
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined')return;
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  const totalAhorro=State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);
  const intereses=State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);
  const multasCobradas=State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);
  const enCampo=State.prestamos.filter(p=>p.estado!=='pagado').reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  if(State.charts.fondo)State.charts.fondo.destroy();
  const e1=$id('chFondo');
  if(e1)State.charts.fondo=new Chart(e1,{type:'doughnut',data:{labels:['Ahorros','Intereses','Multas','Capital en Campo (-)'],datasets:[{data:[totalAhorro,intereses,multasCobradas,enCampo],backgroundColor:['#10b981','#3b82f6','#f59e0b','#ef4444'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt}}}}});
  const top=(State.liquidacion||[]).slice(0,10);
  if(State.charts.reparto)State.charts.reparto.destroy();
  const e2=$id('chReparto');
  if(e2)State.charts.reparto=new Chart(e2,{type:'bar',data:{labels:top.map(l=>`${l.socio.nombres} ${l.socio.apellidos}`.slice(0,15)),datasets:[{label:'Total (S/)',data:top.map(l=>l.total),backgroundColor:'#a855f7',borderRadius:8}]},options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{color:light?'#e2e8f0':'#334155'}},y:{ticks:{color:txt},grid:{display:false}}}}});
}

// ===== HISTORIAL =====
function renderHistorial(){
  const tb=$id('tbodyHistorial');if(!tb)return;
  setText('histCount',`${State.cierres.length} cierre(s)`);
  if(!State.cierres.length){tb.innerHTML='<tr><td colspan="7" class="empty">Sin cierres registrados</td></tr>';return;}
  tb.innerHTML=State.cierres.map(c=>`
    <tr>
      <td>Ciclo ${c.ciclo_id?'#'+c.ciclo_id.slice(0,8):'—'}</td>
      <td>${c.fecha_cierre?new Date(c.fecha_cierre).toLocaleDateString('es-PE'):'—'}</td>
      <td style="font-weight:700">${money(c.fondo_liquido)}</td>
      <td style="color:var(--gold);font-weight:700">${money(c.utilidad_repartida)}</td>
      <td style="color:var(--ok);font-weight:700">${money(c.total_desembolsado||0)}</td>
      <td>${c.socios_beneficiados||0}</td>
      <td><span class="badge ${c.estado==='cerrado'?'cerrado':'ok'}">${(c.estado||'abierto').toUpperCase()}</span></td>
    </tr>`).join('');
}

// ===== EXPORTAR ACTA =====
function exportarActa(){
  if(!(State.liquidacion||[]).length){toast('Sin datos','Calcula la liquidación primero','warning');return;}
  const totalAhorro=State.ahorros.reduce((s,a)=>s+(parseFloat(a.monto)||0),0);
  const intereses=State.pagos.reduce((s,p)=>s+(parseFloat(p.monto_interes)||0),0);
  const multasCobradas=State.multas.filter(m=>m.estado==='pagada').reduce((s,m)=>s+(parseFloat(m.monto)||0),0);
  const enCampo=State.prestamos.filter(p=>p.estado!=='pagado').reduce((s,p)=>s+(parseFloat(p.saldo_pendiente)||0),0);
  const fondo=totalAhorro+intereses+multasCobradas-enCampo;
  const utilidad=Math.max(0,fondo-totalAhorro);
  const rows=[
    ['ACTA DE CIERRE DE CICLO - BANQUITO COMUNAL'],['Fecha',toISODate()],['Ciclo',State.ciclo?.nombre||'Actual'],[''],
    ['RESUMEN FINANCIERO'],['Total Ahorros',totalAhorro.toFixed(2)],['Intereses Cobrados',intereses.toFixed(2)],
    ['Multas Pagadas',multasCobradas.toFixed(2)],['Capital en Campo',enCampo.toFixed(2)],
    ['Fondo Líquido',fondo.toFixed(2)],['Utilidad a Repartir',utilidad.toFixed(2)],[''],
    ['DETALLE POR SOCIO'],['Socio','DNI','Capital Ahorrado','% Participación','Utilidad Asignada','Total a Recibir','Estado Desembolso']
  ];
  (State.liquidacion||[]).forEach(l=>rows.push([`${l.socio.nombres} ${l.socio.apellidos}`,l.socio.dni||'',l.ahorro.toFixed(2),l.pct+'%',l.utilidad.toFixed(2),l.total.toFixed(2),l.estado]));
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download=`acta_cierre_${toISODate()}.csv`;a.click();
  toast('Acta Exportada','CSV descargado','success');
}

window.abrirDesembolso=abrirDesembolso;window.verConstancia=verConstancia;