// ============================================================
// MODERN UI CONTROLLER
// ============================================================
(function(){
  if(window.__MODERN_UI) return; window.__MODERN_UI = true;

  // --- DRAWER ---
  const hamburger = document.querySelector('.hamburger-btn');
  const drawer = document.querySelector('.drawer');
  const drawerOverlay = document.querySelector('.drawer-overlay');
  if(hamburger && drawer && drawerOverlay){
    hamburger.addEventListener('click', ()=>{ drawer.classList.add('active'); drawerOverlay.classList.add('active'); });
    drawerOverlay.addEventListener('click', ()=>{ drawer.classList.remove('active'); drawerOverlay.classList.remove('active'); });
    drawer.querySelectorAll('a').forEach(a=> a.addEventListener('click',()=>{ drawer.classList.remove('active'); drawerOverlay.classList.remove('active'); }));
  }

  // --- BOTTOM SHEET ---
  const moreBtn = document.getElementById('bottomMoreBtn');
  const sheet = document.querySelector('.bottom-sheet');
  const sheetBackdrop = document.querySelector('.bottom-sheet-backdrop');
  if(moreBtn && sheet && sheetBackdrop){
    moreBtn.addEventListener('click',()=>{ sheet.classList.add('active'); sheetBackdrop.classList.add('active'); });
    sheetBackdrop.addEventListener('click',()=>{ sheet.classList.remove('active'); sheetBackdrop.classList.remove('active'); });
    sheet.querySelectorAll('.sheet-option, a').forEach(i=> i.addEventListener('click',()=>{ sheet.classList.remove('active'); sheetBackdrop.classList.remove('active'); }));
  }

  // --- SEGMENTED CONTROL ---
  document.querySelectorAll('.segmented-control').forEach(sc=>{
    sc.querySelectorAll('.segmented-btn').forEach(btn=>{
      btn.addEventListener('click',()=>{
        sc.querySelectorAll('.segmented-btn').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  });

  // --- PILLS WITH COUNTERS ---
  document.querySelectorAll('.pills-scroll').forEach(pc=>{
    pc.querySelectorAll('.pill-counter').forEach(pill=>{
      pill.addEventListener('click',()=>{
        pc.querySelectorAll('.pill-counter').forEach(p=>p.classList.remove('active'));
        pill.classList.add('active');
      });
    });
  });

  // --- ACCORDION ---
  document.querySelectorAll('.accordion-header').forEach(header=>{
    header.addEventListener('click',()=>{
      const item = header.parentElement;
      const wasOpen = item.classList.contains('open');
      // Opcional: cerrar otros acordeones
      // document.querySelectorAll('.accordion-item').forEach(i=>i.classList.remove('open'));
      if(!wasOpen) item.classList.add('open'); else item.classList.remove('open');
    });
  });

  // --- POPOVER ---
  document.querySelectorAll('.popover-trigger').forEach(trigger=>{
    trigger.addEventListener('click',(e)=>{
      e.stopPropagation();
      const menu = trigger.querySelector('.popover-menu');
      document.querySelectorAll('.popover-menu.show').forEach(m=>{ if(m!==menu) m.classList.remove('show'); });
      menu?.classList.toggle('show');
    });
  });
  document.addEventListener('click',()=>{ document.querySelectorAll('.popover-menu.show').forEach(m=>m.classList.remove('show')); });

  // --- TOGGLE SWITCH ---
  document.querySelectorAll('.toggle-switch').forEach(toggle=>{
    toggle.addEventListener('click',()=>{ toggle.classList.toggle('on'); });
  });

  // --- DARK MODE SYNC ---
  function syncDarkMode(){
    const dark = localStorage.getItem('bc_theme')==='dark';
    document.body.classList.toggle('dark-mode', dark);
    document.querySelectorAll('.toggle-switch[data-theme]').forEach(t=> t.classList.toggle('on', dark));
  }
  syncDarkMode();
  document.querySelectorAll('.toggle-switch[data-theme]').forEach(t=>{
    t.addEventListener('click',()=>{
      const isDark = t.classList.contains('on');
      localStorage.setItem('bc_theme', isDark?'dark':'light');
      syncDarkMode();
    });
  });

  console.log('✅ Modern UI System Loaded');
})();