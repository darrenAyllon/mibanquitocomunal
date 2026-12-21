// ============================================
// UI GLOBAL — Dark mode + Cerrar sesión + Perfil
// Se carga en TODAS las páginas admin
// ============================================
(function(){
  if (window.__UI_GLOBAL_LOADED) return;
  window.__UI_GLOBAL_LOADED = true;

  const $ = (id) => document.getElementById(id);

  // ---------- DARK MODE UNIVERSAL ----------
  function initDarkMode() {
    // Aplicar tema guardado
    if (localStorage.getItem('bc_theme') === 'dark') {
      document.body.classList.add('dark-mode');
    }

    // Detectar TODOS los posibles botones de tema
    const toggles = [
      $('#themeToggle'), $('#darkModeToggle'), $('#btnDarkMode'),
      ...document.querySelectorAll('.theme-toggle, [data-toggle-theme]')
    ].filter(Boolean);

    toggles.forEach(btn => {
      if (btn.dataset.uiBound) return;
      btn.dataset.uiBound = '1';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        document.body.classList.toggle('dark-mode');
        const dark = document.body.classList.contains('dark-mode');
        localStorage.setItem('bc_theme', dark ? 'dark' : 'light');
        actualizarIconosTema(dark);
      });
    });

    // Iconos iniciales
    actualizarIconosTema(document.body.classList.contains('dark-mode'));
  }

  function actualizarIconosTema(dark) {
    // Icono dentro del botón (si existe #themeIcon)
    const icon = $('#themeIcon');
    if (icon) icon.textContent = dark ? '☀️' : '🌙';

    // Texto del botón (si no tiene hijos)
    document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle').forEach(b => {
      if (!b.querySelector('#themeIcon') && !b.querySelector('img')) {
        b.textContent = dark ? '☀️' : '🌙';
      }
    });
  }

  // ---------- CERRAR SESIÓN CON MODAL BONITO ----------
  function initCerrarSesion() {
    const logoutBtns = [
      $('#btnLogout'), $('#logoutBtn'),
      ...document.querySelectorAll('.btn-logout, [data-action="logout"]')
    ].filter(Boolean);

    logoutBtns.forEach(btn => {
      if (btn.dataset.uiBound) return;
      btn.dataset.uiBound = '1';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        const msg = window.modalGlobal
          ? window.modalGlobal.confirm
          : null;

        if (msg) {
          msg(
            'Cerrar Sesión',
            '¿Estás seguro de que deseas cerrar sesión?',
            () => {
              localStorage.removeItem('currentUser');
              window.location.href = '../index.html';
            },
            'Cerrar Sesión',
            'Cancelar'
          );
        } else {
          if (confirm('¿Cerrar sesión?')) {
            localStorage.removeItem('currentUser');
            window.location.href = '../index.html';
          }
        }
      });
    });
  }

  // ---------- PERFIL (abrir modal desde cualquier página) ----------
  function initPerfil() {
    const profileBtns = [
      $('#userProfileBtn'), $('#profileBtn'),
      ...document.querySelectorAll('.user-chip, [data-open-profile]')
    ].filter(Boolean);

    profileBtns.forEach(btn => {
      if (btn.dataset.uiBound) return;
      btn.dataset.uiBound = '1';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.BCProfile) window.BCProfile.open();
      });
    });
  }

  // ---------- MENÚ HAMBURGUESA (móvil) ----------
  function initHamburger() {
    const toggle = $('#menuToggle') || document.querySelector('.menu-toggle, .hamburger');
    const sidebar = $('#dashSidebar') || document.querySelector('.sidebar, aside.sidebar');
    if (!toggle || !sidebar) return;

    let overlay = $('#sidebarOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay';
      overlay.id = 'sidebarOverlay';
      document.body.appendChild(overlay);
    }

    toggle.addEventListener('click', (e) => {
      e.preventDefault();
      sidebar.classList.toggle('open');
      overlay.classList.toggle('active');
    });

    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });

    sidebar.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        setTimeout(() => {
          sidebar.classList.remove('open');
          overlay.classList.remove('active');
        }, 150);
      });
    });
  }

  // ---------- BOTTOM NAV "MÁS" ----------
  function initBottomNav() {
    const moreBtn = $('#bottomMoreBtn') || document.querySelector('[data-action="mas"], .nav-more');
    const sheet = $('#bottomSheet') || document.querySelector('.bottom-sheet');
    if (!moreBtn || !sheet) return;

    let backdrop = $('#sheetBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'sheet-backdrop';
      backdrop.id = 'sheetBackdrop';
      document.body.appendChild(backdrop);
    }

    moreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      sheet.classList.add('active');
      backdrop.classList.add('active');
    });

    backdrop.addEventListener('click', () => {
      sheet.classList.remove('active');
      backdrop.classList.remove('active');
    });

    sheet.querySelectorAll('.sheet-item, a').forEach(i => {
      i.addEventListener('click', () => {
        setTimeout(() => {
          sheet.classList.remove('active');
          backdrop.classList.remove('active');
        }, 150);
      });
    });
  }

  // ---------- INICIALIZAR TODO ----------
  function init() {
    initDarkMode();
    initCerrarSesion();
    initPerfil();
    initHamburger();
    initBottomNav();
    console.log('✅ UI Global cargado (dark mode + logout + perfil)');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // API global por si otros scripts lo necesitan
  window.BCUI = { init, initDarkMode, initCerrarSesion };
})();