// ============================================
// UI FIX — Arregla: doble sol, "Cargando...",
// topbar desalineado, dark en todas las páginas
// ============================================
(function(){
  if(window.__UI_FIX) return; window.__UI_FIX = true;

  function getUser(){ try{ return JSON.parse(localStorage.getItem('currentUser')||'null'); }catch(e){ return null; } }

  // 1) Reemplazar "Cargando..." en TODOS los IDs posibles
  function pintarNombre(){
    const u = getUser(); if(!u) return;
    const full = `${u.nombres||''} ${u.apellidos||''}`.trim();
    ['userName','adminNombre','welcomeName','welcomeMsg','profileFullName'].forEach(id=>{
      const el=document.getElementById(id); if(el) el.textContent = (id==='welcomeMsg') ? `¡Bienvenido, ${u.nombres}! 👋` : full;
    });
    ['userRole','adminRol'].forEach(id=>{
      const el=document.getElementById(id); if(el) el.textContent=(u.cargo||u.rol||'ADMIN').toUpperCase();
    });
    const at=document.getElementById('avatarText'), ai=document.getElementById('avatarImg');
    if(u.foto_url && ai){ ai.src=u.foto_url; ai.style.display='block'; if(at) at.style.display='none'; }
    else if(at){ at.textContent=(u.nombres||'?').charAt(0).toUpperCase(); if(ai) ai.style.display='none'; }
  }

  // 2) Eliminar toggles de tema DUPLICADOS (dejar solo 1 funcional)
  function dedupTheme(){
    const all=[...document.querySelectorAll('#themeToggle,#darkModeToggle,#btnDarkMode,.theme-toggle,.theme-btn')];
    // Mantener el primero visible; ocultar duplicados dentro de banners
    all.forEach((b,i)=>{
      if(i>0 && b.closest('.welcome-banner,.banner')) b.style.display='none';
    });
  }

  // 3) Dark mode global + sincronizar iconos
  function aplicarTema(){
    const dark=document.body.classList.contains('dark-mode');
    const icon=document.getElementById('themeIcon');
    if(icon) icon.textContent=dark?'☀️':'🌙';
    document.querySelectorAll('#themeToggle,#darkModeToggle,#btnDarkMode,.theme-toggle,.theme-btn').forEach(b=>{
      if(!b.querySelector('#themeIcon') && !b.querySelector('.switch')) b.textContent=dark?'☀️':'🌙';
    });
  }
  if(localStorage.getItem('bc_theme')==='dark') document.body.classList.add('dark-mode');

  document.addEventListener('click',(e)=>{
    const t=e.target.closest('#themeToggle,#darkModeToggle,#btnDarkMode,.theme-toggle,.theme-btn,[data-toggle-theme]');
    if(t){ document.body.classList.toggle('dark-mode');
      localStorage.setItem('bc_theme',document.body.classList.contains('dark-mode')?'dark':'light');
      aplicarTema(); }
  });
  window.toggleDarkMode=window.cambiarTema=()=>{document.body.classList.toggle('dark-mode');localStorage.setItem('bc_theme',document.body.classList.contains('dark-mode')?'dark':'light');aplicarTema();};

  // 4) Hamburguesa + bottom sheet (si el HTML los tiene)
  function initNav(){
    const tg=document.getElementById('menuToggle')||document.querySelector('.menu-toggle,.hamburger');
    const sb=document.getElementById('dashSidebar')||document.querySelector('.sidebar,aside.sidebar');
    if(tg&&sb){
      let ov=document.getElementById('sidebarOverlay');
      if(!ov){ov=document.createElement('div');ov.className='sidebar-overlay';ov.id='sidebarOverlay';document.body.appendChild(ov);}
      tg.addEventListener('click',(e)=>{e.preventDefault();sb.classList.toggle('open');ov.classList.toggle('active');});
      ov.addEventListener('click',()=>{sb.classList.remove('open');ov.classList.remove('active');});
      sb.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setTimeout(()=>{sb.classList.remove('open');ov.classList.remove('active');},120)));
    }
    const mb=document.getElementById('bottomMoreBtn'), sh=document.getElementById('bottomSheet'), bd=document.getElementById('sheetBackdrop');
    if(mb&&sh&&bd){
      const cl=()=>{sh.classList.remove('active');bd.classList.remove('active');};
      mb.addEventListener('click',()=>{sh.classList.add('active');bd.classList.add('active');});
      bd.addEventListener('click',cl);
      sh.querySelectorAll('.sheet-item,a').forEach(i=>i.addEventListener('click',()=>setTimeout(cl,120)));
    }
  }

  function init(){
    aplicarTema();
    pintarNombre();
    dedupTheme();
    initNav();
    // Re-pintar cuando el dashboard termine de cargar
    setTimeout(pintarNombre, 600);
    setTimeout(pintarNombre, 1500);
    console.log('✅ UI Fix cargado');
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();