// ============================================================
// UI MASTER — Sesión global + Barra inferior + Dark mode
// Cargar DESPUÉS de supabase-client.js y ANTES de tu script de página
// ============================================================
(function(){
  if(window.__UI_MASTER) return; window.__UI_MASTER = true;

  /* ---------- 1. Parche de sesión (evita bucles en TODOS los módulos) ---------- */
  function parcharAuth(){
    const c = window.bcClient;
    if(!c || !c.auth || c.auth.__patched) return;
    const originalGet = c.auth.getSession.bind(c.auth);
    c.auth.getSession = async function(){
      const stored = localStorage.getItem('currentUser');
      if(stored){
        try{
          const u = JSON.parse(stored);
          return { data:{ session:{
            user:{ id:u.id, email:(u.dni||'u')+'@banquito.local', role:u.rol, user_metadata:u },
            access_token:'local-'+u.id, refresh_token:'local-'+u.id
          }}, error:null };
        }catch(e){}
      }
      return originalGet();
    };
    const originalSignOut = c.auth.signOut.bind(c.auth);
    c.auth.signOut = async function(){
      localStorage.removeItem('currentUser');
      try{ return await originalSignOut(); }catch(e){ return {error:null}; }
    };
    c.auth.__patched = true;
  }
  parcharAuth();
  if(!window.bcClient){
    const t = setInterval(()=>{ if(window.bcClient){ clearInterval(t); parcharAuth(); } }, 40);
    setTimeout(()=>clearInterval(t), 5000);
  }

  /* ---------- 2. Dark mode global ---------- */
  function aplicarTema(){
    const dark = document.body.classList.contains('dark-mode');
    const icon = document.getElementById('themeIcon');
    if(icon) icon.textContent = dark ? '☀️' : '🌙';
    document.querySelectorAll('#themeToggle,#darkModeToggle,#btnDarkMode,.theme-toggle').forEach(b=>{
      if(!b.querySelector('#themeIcon')) b.textContent = dark ? '☀️' : '🌙';
      b.title = dark ? 'Modo claro' : 'Modo oscuro';
    });
  }
  if(localStorage.getItem('bc_theme')==='dark') document.body.classList.add('dark-mode');

  document.addEventListener('click', (e)=>{
    const t = e.target.closest('#themeToggle,#darkModeToggle,#btnDarkMode,.theme-toggle,[data-toggle-theme]');
    if(!t) return;
    e.preventDefault(); e.stopPropagation();
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode')?'dark':'light');
    aplicarTema();
  });
  window.toggleDarkMode = window.cambiarTema = ()=>{
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode')?'dark':'light');
    aplicarTema();
  };

  /* ---------- 3. Modal global bonito (reemplaza alert/confirm nativos) ---------- */
  function modal(title, msg, type, onOk, showCancel){
    const ov = document.createElement('div'); ov.className='bc-mov';
    ov.innerHTML = `<div class="bc-mbx">
      <div class="bc-mic ${type}">${type==='success'?'✅':type==='error'?'❌':type==='warning'?'⚠️':'ℹ️'}</div>
      <div class="bc-mti">${title}</div>
      <div class="bc-mms">${msg}</div>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="bc-mbtn" id="okBtn">${showCancel?'Aceptar':'Aceptar'}</button>
        ${showCancel?'<button class="bc-mbtn2" id="cnBtn">Cancelar</button>':''}
      </div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#okBtn').onclick = ()=>{ ov.remove(); if(onOk) onOk(); };
    const cn = ov.querySelector('#cnBtn'); if(cn) cn.onclick = ()=>ov.remove();
    ov.onclick = (e)=>{ if(e.target===ov) ov.remove(); };
  }
  window.modalGlobal = {
    success:(t,m,cb)=>modal(t,m,'success',cb,false),
    error:(t,m,cb)=>modal(t,m,'error',cb,false),
    info:(t,m,cb)=>modal(t,m,'info',cb,false),
    confirm:(t,m,cb,okTxt,cnTxt)=>{
      const ov=document.createElement('div');ov.className='bc-mov';
      ov.innerHTML=`<div class="bc-mbx"><div class="bc-mic warning">❓</div>
      <div class="bc-mti">${t}</div><div class="bc-mms">${m}</div>
      <div style="display:flex;gap:10px;justify-content:center">
      <button class="bc-mbtn" id="ok">${okTxt||'Aceptar'}</button>
      <button class="bc-mbtn2" id="cn">${cnTxt||'Cancelar'}</button></div></div>`;
      document.body.appendChild(ov);
      ov.querySelector('#ok').onclick=()=>{ov.remove();if(cb)cb()};
      ov.querySelector('#cn').onclick=()=>ov.remove();
      ov.onclick=(e)=>{if(e.target===ov)ov.remove()};
    }
  };
  window.alert = function(m){
    const ty = /✅|🎉/.test(m)?'success':/❌/.test(m)?'error':/⚠️/.test(m)?'warning':'info';
    modal(ty==='success'?'¡Éxito!':ty==='error'?'Error':ty==='warning'?'Atención':'Información',
      m.replace(/^[✅❌⚠️🎉ℹ️]\s*/,''), ty);
  };

  /* ---------- 4. Barra inferior + Sheet "Más" (se inyectan solos en móvil) ---------- */
  function inyectarBottomNav(){
    if(document.querySelector('.bottom-nav')) return;
    const path = window.location.pathname;
    const base = path.includes('/admin/') ? '' : ''; // misma carpeta
    const nav = document.createElement('nav');
    nav.className = 'bottom-nav';
    nav.innerHTML = `
      <a href="dashboard.html" class="${path.includes('dashboard')?'active':''}"><span class="icon">📊</span>Inicio</a>
      <a href="prestamos.html" class="${path.includes('prestamos')?'active':''}"><span class="icon">💰</span>Préstamos</a>
      <a href="multas.html" class="${path.includes('multas')?'active':''}"><span class="icon">⚠️</span>Multas</a>
      <a href="ahorros.html" class="${path.includes('ahorros')?'active':''}"><span class="icon">🏦</span>Ahorros</a>
      <button id="bottomMoreBtn"><span class="icon">⋯</span>Más</button>`;
    document.body.appendChild(nav);

    const bd = document.createElement('div'); bd.className='sheet-backdrop'; bd.id='sheetBackdrop';
    const sheet = document.createElement('div'); sheet.className='bottom-sheet'; sheet.id='bottomSheet';
    sheet.innerHTML = `
      <div class="sheet-header">Más opciones</div>
      <a href="socios.html" class="sheet-item"><span class="icon">👥</span>Socios</a>
      <a href="asistencia.html" class="sheet-item"><span class="icon">📅</span>Asistencia</a>
      <a href="reportes.html" class="sheet-item"><span class="icon">📈</span>Reportes</a>
      <a href="cierre-ciclo.html" class="sheet-item"><span class="icon">🔄</span>Cierre de Ciclo</a>
      <a href="audit-log.html" class="sheet-item"><span class="icon">🛡️</span>Auditoría</a>
      <a href="#" class="sheet-item" id="sheetLogout" style="color:var(--err)"><span class="icon">🚪</span>Cerrar Sesión</a>`;
    document.body.appendChild(bd); document.body.appendChild(sheet);

    const abrir=()=>{sheet.classList.add('active');bd.classList.add('active')};
    const cerrar=()=>{sheet.classList.remove('active');bd.classList.remove('active')};
    document.getElementById('bottomMoreBtn').addEventListener('click',abrir);
    bd.addEventListener('click',cerrar);
    sheet.querySelectorAll('.sheet-item').forEach(i=>i.addEventListener('click',()=>setTimeout(cerrar,120)));
    document.getElementById('sheetLogout').addEventListener('click',(e)=>{
      e.preventDefault(); cerrar();
      window.modalGlobal.confirm('Cerrar Sesión','¿Estás seguro de que deseas cerrar sesión?',()=>{
        localStorage.removeItem('currentUser'); location.href='../index.html';
      },'Cerrar Sesión','Cancelar');
    });
  }

  /* ---------- 5. Menú hamburguesa (si el HTML tiene los IDs estándar) ---------- */
  function initHamburguesa(){
    const toggle = document.getElementById('menuToggle') || document.querySelector('.menu-toggle,.hamburger');
    const sidebar = document.getElementById('dashSidebar') || document.querySelector('.sidebar,aside.sidebar');
    if(!toggle || !sidebar) return;
    let overlay = document.getElementById('sidebarOverlay') || document.querySelector('.sidebar-overlay');
    if(!overlay){ overlay=document.createElement('div'); overlay.className='sidebar-overlay'; overlay.id='sidebarOverlay'; document.body.appendChild(overlay); }
    toggle.addEventListener('click',(e)=>{ e.preventDefault(); e.stopPropagation();
      sidebar.classList.toggle('open'); overlay.classList.toggle('active'); });
    overlay.addEventListener('click',()=>{ sidebar.classList.remove('open'); overlay.classList.remove('active'); });
    sidebar.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{
      setTimeout(()=>{sidebar.classList.remove('open');overlay.classList.remove('active');},120);
    }));
  }

  /* ---------- 6. Inyectar botón de tema en topbar si falta ---------- */
  function initToggleTema(){
    if(document.getElementById('themeToggle') || document.querySelector('.theme-toggle')){ aplicarTema(); return; }
    const topbar = document.querySelector('.topbar, header.topbar');
    if(!topbar) return;
    let right = topbar.querySelector('.topbar-right');
    if(!right){ right=document.createElement('div'); right.className='topbar-right'; topbar.appendChild(right); }
    const btn=document.createElement('button');
    btn.className='theme-toggle'; btn.id='themeToggle'; btn.textContent='🌙';
    right.insertBefore(btn, right.firstChild);
    aplicarTema();
  }

  /* ---------- INIT ---------- */
  document.addEventListener('DOMContentLoaded', ()=>{
    initToggleTema();
    initHamburguesa();
    if(window.innerWidth<=900) inyectarBottomNav();
    window.addEventListener('resize',()=>{ if(window.innerWidth<=900) inyectarBottomNav(); });
    aplicarTema();
    console.log('✅ UI Master cargado');
  });
})();