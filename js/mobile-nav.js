// ============================================
// MOBILE NAV — Solo activa hamburguesa/bottom nav en CELULAR
// En desktop NO toca el sidebar ni muestra el bottom nav
// ============================================
(function () {
  if (window.__MOBILE_NAV) return;
  window.__MOBILE_NAV = true;

  var isMobile = function () { return window.innerWidth <= 900; };

  // ===== DARK MODE (funciona en web Y celular) =====
  function initDarkMode() {
    if (localStorage.getItem('bc_theme') === 'dark') document.body.classList.add('dark-mode');
    actualizarIconoTema();
    document.addEventListener('click', function (e) {
      var t = e.target.closest('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme]');
      if (t) {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
        actualizarIconoTema();
        if (typeof renderGraficos === 'function') { try { renderGraficos(); } catch (x) {} }
      }
    });
    window.toggleDarkMode = window.cambiarTema = function () {
      document.body.classList.toggle('dark-mode');
      localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
      actualizarIconoTema();
    };
  }

  function actualizarIconoTema() {
    var dark = document.body.classList.contains('dark-mode');
    var icon = document.getElementById('themeIcon');
    if (icon) icon.textContent = dark ? '☀️' : '🌙';
    document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle').forEach(function (b) {
      if (!b.querySelector('#themeIcon') && !b.querySelector('.switch')) b.textContent = dark ? '☀️' : '🌙';
    });
  }

  // ===== HAMBURGUESA (solo celular) =====
  function initHamburger() {
    var toggle = document.getElementById('menuToggle') || document.querySelector('.menu-toggle, .hamburger');
    var sidebar = document.getElementById('dashSidebar') || document.querySelector('.sidebar, aside.sidebar');
    if (!toggle || !sidebar) return;

    var overlay = document.getElementById('sidebarOverlay') || document.querySelector('.sidebar-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay';
      overlay.id = 'sidebarOverlay';
      document.body.appendChild(overlay);
    }
    var abrir = function () { sidebar.classList.add('open'); overlay.classList.add('active'); };
    var cerrar = function () { sidebar.classList.remove('open'); overlay.classList.remove('active'); };

    toggle.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      sidebar.classList.contains('open') ? cerrar() : abrir();
    });
    overlay.addEventListener('click', cerrar);
    sidebar.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setTimeout(cerrar, 120); }); });

    // Al volver a desktop, cerrar drawer para no dejarlo "abierto" oculto
    window.addEventListener('resize', function () { if (!isMobile()) cerrar(); });
  }

  // ===== BOTTOM SHEET "MÁS" (solo celular) =====
  function initBottomNav() {
    var moreBtn = document.getElementById('bottomMoreBtn') || document.querySelector('[data-action="mas"]');
    var sheet = document.getElementById('bottomSheet') || document.querySelector('.bottom-sheet');
    var backdrop = document.getElementById('sheetBackdrop') || document.querySelector('.sheet-backdrop');
    if (!moreBtn || !sheet || !backdrop) return;

    var abrir = function () { sheet.classList.add('active'); backdrop.classList.add('active'); };
    var cerrar = function () { sheet.classList.remove('active'); backdrop.classList.remove('active'); };

    moreBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); abrir(); });
    backdrop.addEventListener('click', cerrar);
    sheet.querySelectorAll('.sheet-item').forEach(function (i) { i.addEventListener('click', function () { setTimeout(cerrar, 120); }); });
  }

  // ===== BADGES: ocultar si son 0 =====
  function initBadges() {
    var fix = function () {
      document.querySelectorAll('.nav-badge, .badge-count').forEach(function (el) {
        var v = parseInt(el.textContent) || 0;
        if (v > 0) { el.style.display = 'inline-block'; el.setAttribute('data-count', v); }
        else { el.style.display = 'none'; el.setAttribute('data-count', '0'); }
      });
    };
    fix();
    var mo = new MutationObserver(fix);
    document.querySelectorAll('.nav-badge, .badge-count').forEach(function (el) {
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    });
    setTimeout(fix, 1500);
  }

  // ===== INIT =====
  document.addEventListener('DOMContentLoaded', function () {
    initDarkMode();
    initBadges();
    if (isMobile()) {
      initHamburger();
      initBottomNav();
    }
    // Si rota el teléfono o cambia el tamaño, re-evaluar
    var prev = isMobile();
    window.addEventListener('resize', function () {
      var now = isMobile();
      if (now && !prev) { initHamburger(); initBottomNav(); }
      prev = now;
    });
    console.log('📱 Mobile nav cargado (' + (isMobile() ? 'celular' : 'web') + ')');
  });
})();