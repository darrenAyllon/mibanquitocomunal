// ============================================================
// MÓDULO ASISTENCIA — V2 (QR + pitido + reloj + manual + masivo)
// ============================================================
const SB_URL='https://egodbeftzzwfszeowzze.supabase.co';
const SB_KEY='sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';
const H={'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'};
const HORA_LIMITE=9*60+15; // 09:15 en minutos

async function sbGet(t,q=''){try{const r=await fetch(SB_URL+'/rest/v1/'+t+'?'+q,{headers:H});if(!r.ok){console.warn('SB',t,r.status);return[];}const d=await r.json();return Array.isArray(d)?d:[];}catch(e){console.warn('SB err',t,e);return[];}}
async function sbInsert(t,data){const r=await fetch(SB_URL+'/rest/v1/'+t,{method:'POST',headers:{...H,'Prefer':'return=representation'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.message||'Error insert '+t);}const d=await r.json();return Array.isArray(d)?d[0]:d;}
async function sbDelete(t,id){const r=await fetch(SB_URL+'/rest/v1/'+t+'?id=eq.'+id,{method:'DELETE',headers:H});if(!r.ok)throw new Error('Error delete');}
async function sbInsertSafe(t,data){let d={...data};for(let i=0;i<12;i++){try{return await sbInsert(t,d);}catch(e){const msg=e.message||'';let m=msg.match(/column "([^"]+)"/i);if(!m)m=msg.match(/'([^']+)' column/i);if(m&&m[1] in d){delete d[m[1]];continue;}const n=msg.match(/null value in column "([^"]+)"/i);if(n&&n[1] in d){delete d[n[1]];continue;}throw e;}}throw new Error('No se pudo insertar en '+t);}

const $id=id=>document.getElementById(id);
const setText=(id,v)=>{const e=$id(id);if(e)e.textContent=v;};
const setVal=(id,v)=>{const e=$id(id);if(e)e.value=v;};
const toISODate=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const toISOTime=()=>{const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;};
// ✅ Versión tolerante: acepta ISO, "HH:MM:SS", "HH:MM" o Date
const fmtHora12 = (iso) => {
  if (!iso) return '—';
  let d;
  // Si ya es un string de solo hora (ej: "02:34:46" o "02:34")
  if (/^\d{2}:\d{2}/.test(iso) && !iso.includes('T') && !iso.includes('-')) {
    const parts = iso.split(':');
    let h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) || 0;
    const s = parseInt(parts[2], 10) || 0;
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')} ${ap}`;
  }
  // Si es ISO completo o timestamp
  d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  let h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')} ${ap}`;
};
const State={user:null,socios:[],asistencias:[],charts:{},selectedSocio:null,scanner:null,scanning:false,lastScan:0};

// ===== PITIDOS (Web Audio API) =====
let audioCtx=null;
function beep(type='ok'){
  try{
    if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    const now=audioCtx.currentTime;
    if(type==='ok'){
      [880,1320].forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,now+i*.12);g.gain.exponentialRampToValueAtTime(.3,now+i*.12+.02);g.gain.exponentialRampToValueAtTime(.0001,now+i*.12+.18);o.connect(g);g.connect(audioCtx.destination);o.start(now+i*.12);o.stop(now+i*.12+.2);});
    }else if(type==='warn'){
      const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='triangle';o.frequency.value=660;g.gain.setValueAtTime(.25,now);g.gain.exponentialRampToValueAtTime(.0001,now+.4);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+.4);
    }else{
      const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.value=180;g.gain.setValueAtTime(.2,now);g.gain.exponentialRampToValueAtTime(.0001,now+.5);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+.5);
    }
  }catch(e){console.warn('audio',e);}
}
document.addEventListener('click',()=>{if(!audioCtx){try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}},{once:true});

// ===== TOAST / MODAL =====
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
  console.log('🚀 [ASISTENCIA] DOM cargado');
  const stored=localStorage.getItem('currentUser');
  if(!stored){location.href='../index.html';return;}
  try{State.user=JSON.parse(stored);}catch(e){location.href='../index.html';return;}
  if(State.user.rol!=='admin'){location.href='../socio/dashboard.html';return;}
  initUI();initTheme();initNav();startClock();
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
    else{document.body.style.setProperty('--bg','#f1f5f9');document.body.style.setProperty('--card','#ffffff');document.body.style.setProperty('--card2','#f8fafc');document.body.style.setProperty('--tx','#1e293b');document.body.style.setProperty('--tx2','#64748b');document.body.style.setProperty('--tx3','#94a3b8');document.body.style.setProperty('--line','#e2e8f0');document.body.style.setProperty('--gold','#b45309');t.textContent='☀️';localStorage.setItem('bc_theme','light');}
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

// ===== RELOJ DIGITAL 12H =====
function startClock(){
  const upd=()=>{
    const d=new Date();
    let h=d.getHours();const ap=h>=12?'PM':'AM';h=h%12||12;
    const t=`${String(h).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
    setText('clockTime',t);setText('clockAmPm',ap);
    setText('clockDate',d.toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
    const min=d.getHours()*60+d.getMinutes();
    const pill=$id('clockPill'),txt=$id('clockPillText');
    if(min>HORA_LIMITE){pill.className='clock-pill late';txt.textContent='Tardanza';}
    else{pill.className='clock-pill open';txt.textContent='Puntual';}
  };
  upd();setInterval(upd,1000);
}

// ===== BIND EVENTS =====
function bindEvents(){
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',e=>{const m=e.target.closest('.modal');if(m)m.classList.remove('on');}));
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on');}));
  $id('startBtn')?.addEventListener('click',startScanner);
  $id('stopBtn')?.addEventListener('click',stopScanner);
  $id('btnManual')?.addEventListener('click',marcarManual);
  $id('btnMasivo')?.addEventListener('click',marcarMasivo);
  $id('btnExportar')?.addEventListener('click',exportCSV);
  const ms=$id('manualSearch');if(ms)ms.addEventListener('input',e=>buscarManual(e.target.value));
  document.addEventListener('click',e=>{if(!e.target.closest('.msearch'))$id('manualResults')?.classList.remove('show');});
  console.log('✅ [ASISTENCIA] Eventos registrados');
}

// ===== CARGA =====
async function loadData(){
  try{
    State.socios=await sbGet('usuarios','rol=eq.socio&select=id,dni,nombres,apellidos,estado,foto_url');
    const hoy=toISODate();
    State.asistencias=await sbGet('asistencias',`select=*&fecha=eq.${hoy}&order=hora_registro.desc`);
    setText('bSocios',State.socios.length);
    renderStats();renderCharts();renderTabla();
    console.log(`✅ [ASISTENCIA] ${State.asistencias.length} presentes hoy`);
  }catch(e){console.error(e);toast('Error de Carga',e.message,'error');}
}

const nombreSocio=id=>{const s=State.socios.find(x=>x.id===id);return s?`${s.nombres} ${s.apellidos}`:'—';};
const dniSocio=id=>{const s=State.socios.find(x=>x.id===id);return s?s.dni:'—';};
const fotoSocio=id=>{const s=State.socios.find(x=>x.id===id);return s?s.foto_url||'':'';};

// ===== STATS =====
function renderStats(){
  const activos=State.socios.filter(s=>s.estado==='activo');
  const presentes=State.asistencias.length;
  const puntual=State.asistencias.filter(a=>!a.es_tardanza).length;
  const tard=State.asistencias.filter(a=>a.es_tardanza).length;
  setText('kPresentes',presentes);
  setText('kPuntuales',puntual);
  setText('kTardanza',tard);
  setText('kAusentes',Math.max(0,activos.length-presentes));
}

// ===== GRÁFICOS =====
function renderCharts(){
  if(typeof Chart==='undefined')return;
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  // Hoy dona
  const pt=State.asistencias.filter(a=>!a.es_tardanza).length;
  const td=State.asistencias.filter(a=>a.es_tardanza).length;
  if(State.charts.hoy)State.charts.hoy.destroy();
  const e1=$id('chHoy');
  if(e1)State.charts.hoy=new Chart(e1,{type:'doughnut',data:{labels:['Puntuales','Tardanza'],datasets:[{data:[pt,td],backgroundColor:['#10b981','#f59e0b'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{position:'bottom',labels:{color:txt}}}}});
  renderSemanal();
}
async function renderSemanal(){
  const dias=[];const counts=[];
  for(let i=6;i>=0;i--){
    const d=new Date();d.setDate(d.getDate()-i);
    const f=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    dias.push(d.toLocaleDateString('es-PE',{day:'2-digit',month:'short'}));
    const arr=await sbGet('asistencias',`select=id&fecha=eq.${f}`);
    counts.push(arr.length);
  }
  const light=document.body.style.getPropertyValue('--bg')==='#f1f5f9';
  const txt=light?'#64748b':'#94a3b8';
  if(State.charts.sem)State.charts.sem.destroy();
  const e2=$id('chSemanal');
  if(e2)State.charts.sem=new Chart(e2,{type:'bar',data:{labels:dias,datasets:[{label:'Asistencias',data:counts,backgroundColor:'#a855f7',borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:txt},grid:{display:false}},y:{ticks:{color:txt,stepSize:1},grid:{color:light?'#e2e8f0':'#334155'}}}}});
}

// ===== TABLA =====
function renderTabla(){
  const tb=$id('tbodyAsist');if(!tb)return;
  setText('tblCount',`${State.asistencias.length} registro(s)`);
  if(!State.asistencias.length){tb.innerHTML='<tr><td colspan="6" class="empty">📭 Aún no hay asistencias hoy</td></tr>';return;}
  tb.innerHTML=State.asistencias.map(a=>`
    <tr>
      <td><div class="socio-cell"><div class="socio-av">${fotoSocio(a.usuario_id)?`<img src="${fotoSocio(a.usuario_id)}">`:(nombreSocio(a.usuario_id)||'?').charAt(0)}</div><div><div class="socio-name">${nombreSocio(a.usuario_id)}</div><div class="socio-dni">DNI: ${dniSocio(a.usuario_id)}</div></div></div></td>
      <td><span class="time-mono">${fmtHora12(a.hora_registro||a.created_at)}</span></td>
      <td><span class="badge ${a.metodo||'qr'}">${(a.metodo||'qr').toUpperCase()}</span></td>
      <td><span class="badge ${a.es_tardanza?'tardanza':'puntual'}">${a.es_tardanza?'⏰ Tardanza':'✅ Puntual'}</span></td>
      <td style="font-size:.82rem">👤 ${a.registrado_por===State.user.id?'Tú':'Directiva'}</td>
      <td><div class="action-btns"><button class="action-btn del" onclick="eliminarAsistencia('${a.id}')" title="Eliminar">🗑️</button></div></td>
    </tr>`).join('');
}

// ===== ESCÁNER QR =====
async function startScanner(){
  if(State.scanning)return;
  try{
    if(!window.Html5Qrcode){toast('Error','Librería QR no cargada','error');return;}
    State.scanner=new Html5Qrcode('reader');
    await State.scanner.start(
      {facingMode:'environment'},
      {fps:10,qrbox:{width:240,height:240},aspectRatio:1},
      onScanSuccess,
      ()=>{}
    );
    State.scanning=true;
    $id('startBtn').style.display='none';
    $id('stopBtn').style.display='inline-flex';
    const cs=$id('camStatus');cs.classList.add('on');cs.innerHTML='<span class="led"></span> Escaneando...';
  }catch(e){toast('Error Cámara','No se pudo acceder a la cámara. Verifica permisos HTTPS o localhost.','error');console.error(e);}
}
function stopScanner(){
  if(State.scanner&&State.scanning){
    State.scanner.stop().then(()=>{
      State.scanning=false;
      $id('startBtn').style.display='inline-flex';
      $id('stopBtn').style.display='none';
      const cs=$id('camStatus');cs.classList.remove('on');cs.innerHTML='<span class="led"></span> Cámara apagada';
    }).catch(()=>{});
  }
}
async function onScanSuccess(decodedText){
  const now=Date.now();
  if(now-State.lastScan<3000)return;
  State.lastScan=now;
  try{
    // Formatos de QR soportados: JSON {dni} o string SOCIO:ID|DNI:xxx
    let uid=null,dni=null;
    try{const o=JSON.parse(decodedText);uid=o.id||null;dni=o.dni||null;}
    catch(e){
      const p=decodedText.split('|');
      uid=(p[0]||'').replace('SOCIO:','').trim();
      dni=(p[1]||'').replace('DNI:','').trim()||null;
    }
    let socio=null;
    if(uid&&uid.length>10)socio=State.socios.find(s=>s.id===uid);
    if(!socio&&dni)socio=State.socios.find(s=>s.dni===dni);
    if(!socio){
      beep('err');showScanResult(null,'❌ Socio no encontrado en el sistema','err');
      setTimeout(()=>{if(State.scanner&&State.scanning)State.scanner.resume().catch(()=>{});},2000);
      return;
    }
    await registrarAsistencia(socio,'qr');
    setTimeout(()=>{if(State.scanner&&State.scanning)State.scanner.resume().catch(()=>{});},2500);
  }catch(e){console.error(e);beep('err');showScanResult(null,'❌ Error: '+e.message,'err');}
}

// ===== REGISTRO (común QR/manual) =====
async function registrarAsistencia(socio,metodo){
  const hoy=toISODate();
  const existente=State.asistencias.find(a=>a.usuario_id===socio.id&&a.fecha===hoy);
  if(existente){
    beep('warn');
    showScanResult(socio,`⚠️ ${socio.nombres} ya asistió hoy a las ${fmtHora12(existente.hora_registro||existente.created_at)}`,'warn');
    return;
  }
  const ahora=new Date();
  const min=ahora.getHours()*60+ahora.getMinutes();
  const tardanza=min>HORA_LIMITE;
  try{
    await sbInsertSafe('asistencias',{usuario_id:socio.id,fecha:hoy,hora_registro:toISOTime(),es_tardanza:tardanza,metodo,registrado_por:State.user.id});
    beep('ok');
    showScanResult(socio,`✅ Asistencia registrada${tardanza?' (TARDANZA)':''}`,'ok',fmtHora12(ahora.toISOString()));
    await loadData();
  }catch(e){beep('err');showScanResult(socio,'❌ Error: '+e.message,'err');}
}

function showScanResult(socio,msg,cls,hora){
  const r=$id('scanResult');if(!r)return;
  r.className='scan-result show '+cls;
  const av=socio?(fotoSocio(socio.id)?`<img src="${fotoSocio(socio.id)}">`:(socio.nombres||'?').charAt(0)):'❌';
  r.innerHTML=`<div class="sr-head"><div class="sr-av">${av}</div><div><div class="sr-nm">${socio?socio.nombres+' '+socio.apellidos:'Socio no encontrado'}</div><div class="sr-dn">${socio?'DNI: '+socio.dni:''}</div></div></div><div class="sr-msg">${msg}</div>${hora?`<div class="sr-time">🕐 ${hora}</div>`:''}`;
}

// ===== MANUAL =====
function buscarManual(q){
  const res=$id('manualResults');if(!res)return;
  q=q.trim().toLowerCase();
  if(!q){res.classList.remove('show');return;}
  const matches=State.socios.filter(s=>s.estado==='activo'&&(s.nombres.toLowerCase().includes(q)||s.apellidos.toLowerCase().includes(q)||(s.dni||'').includes(q))).slice(0,8);
  res.innerHTML=matches.length?matches.map(s=>{
    const hoy=toISODate();const done=State.asistencias.some(a=>a.usuario_id===s.id&&a.fecha===hoy);
    return `<div class="mres" data-id="${s.id}"><div class="mini">${(s.nombres||'?').charAt(0)}</div><div><div class="nm">${s.nombres} ${s.apellidos}</div><div class="dn">DNI: ${s.dni}</div></div><span class="st ${done?'done':'ok'}">${done?'✓ Asistió':'Activo'}</span></div>`;
  }).join(''):'<div class="mres" style="cursor:default;color:var(--tx3)">Sin resultados</div>';
  res.querySelectorAll('.mres[data-id]').forEach(el=>el.addEventListener('click',()=>{
    const s=State.socios.find(x=>x.id===el.dataset.id);if(!s)return;
    State.selectedSocio=s;
    setVal('manualSearch',`${s.nombres} ${s.apellidos} (${s.dni})`);
    res.classList.remove('show');
    const pv=$id('manualPreview');pv.style.display='block';
    $id('mpAv').innerHTML=fotoSocio(s.id)?`<img src="${fotoSocio(s.id)}">`:(s.nombres||'?').charAt(0);
    setText('mpName',`${s.nombres} ${s.apellidos}`);setText('mpDni','DNI: '+s.dni);
    $id('btnManual').disabled=false;
  }));
  res.classList.add('show');
}
async function marcarManual(){
  const s=State.selectedSocio;if(!s){toast('Atención','Busca y selecciona un socio','warning');return;}
  await registrarAsistencia(s,'manual');
  State.selectedSocio=null;setVal('manualSearch','');$id('manualPreview').style.display='none';$id('btnManual').disabled=true;
}

// ===== MASIVO =====
function marcarMasivo(){
  const hoy=toISODate();
  const activos=State.socios.filter(s=>s.estado==='activo');
  const pendientes=activos.filter(s=>!State.asistencias.some(a=>a.usuario_id===s.id&&a.fecha===hoy));
  if(!pendientes.length){toast('Sin pendientes','Todos los socios activos ya tienen asistencia hoy.','info');return;}
  confirmar('Marcar Todos',`¿Registrar asistencia a <strong>${pendientes.length}</strong> socio(s) pendientes?<br>Método: masivo · se evaluará tardanza por la hora actual.`,async()=>{
    const ahora=new Date();const min=ahora.getHours()*60+ahora.getMinutes();const tardanza=min>HORA_LIMITE;
    let ok=0;
    for(const s of pendientes){
      try{await sbInsertSafe('asistencias',{usuario_id:s.id,fecha:hoy,hora_registro:toISOTime(),es_tardanza:tardanza,metodo:'masivo',registrado_por:State.user.id});ok++;}catch(e){}
    }
    beep('ok');toast('Asistencia Masiva',`✅ ${ok} socio(s) marcados presentes.`,'success',loadData);
  });
}

// ===== ELIMINAR =====
function eliminarAsistencia(id){
  const a=State.asistencias.find(x=>x.id===id);if(!a)return;
  confirmar('Eliminar Asistencia',`¿Eliminar la asistencia de <strong>${nombreSocio(a.usuario_id)}</strong>?`,async()=>{
    try{await sbDelete('asistencias',id);toast('Eliminada','Asistencia removida.','success',loadData);}catch(e){toast('Error',e.message,'error');}
  });
}

// ===== EXPORT =====
function exportCSV(){
  if(!State.asistencias.length){toast('Sin datos','No hay asistencias hoy.','info');return;}
  const rows=[['Socio','DNI','Hora','Estado','Metodo','Registrado']];
  State.asistencias.forEach(a=>rows.push([nombreSocio(a.usuario_id),dniSocio(a.usuario_id),fmtHora12(a.hora_registro||a.created_at),a.es_tardanza?'Tardanza':'Puntual',a.metodo||'qr',a.registrado_por===State.user.id?'Tú':'Directiva']));
  const csv=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:'text/csv;charset=utf-8;'}));a.download=`asistencia_${toISODate()}.csv`;a.click();
  toast('Exportado','CSV descargado.','success');
}

window.eliminarAsistencia=eliminarAsistencia;
window.addEventListener('beforeunload',()=>{if(State.scanner&&State.scanning)State.scanner.stop().catch(()=>{});});