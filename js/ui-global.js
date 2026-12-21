// js/ui-global.js
(function(){
    if(window.__UI_LOADED) return; window.__UI_LOADED = true;

    // 1. DARK MODE INTELIGENTE
    function initTheme() {
        const isDark = localStorage.getItem('bc_theme') === 'dark';
        if(isDark) document.body.classList.add('dark-mode');
        
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('.theme-toggle, #themeToggle, [data-toggle-theme]');
            if(btn) {
                document.body.classList.toggle('dark-mode');
                const dark = document.body.classList.contains('dark-mode');
                localStorage.setItem('bc_theme', dark ? 'dark' : 'light');
                updateIcons(dark);
            }
        });
        updateIcons(isDark);
    }

    function updateIcons(dark) {
        document.querySelectorAll('.theme-toggle, #themeToggle').forEach(b => {
            b.textContent = dark ? '☀️' : '🌙';
            b.title = dark ? 'Modo Claro' : 'Modo Oscuro';
        });
    }

    // 2. MENÚ MÓVIL
    function initMobileMenu() {
        const toggle = document.getElementById('menuToggle');
        const sidebar = document.querySelector('.sidebar, #dashSidebar');
        const overlay = document.querySelector('.sidebar-overlay, #sidebarOverlay');
        
        if(toggle && sidebar) {
            toggle.addEventListener('click', () => {
                sidebar.classList.toggle('open');
                if(overlay) overlay.classList.toggle('active');
            });
            if(overlay) overlay.addEventListener('click', () => {
                sidebar.classList.remove('open');
                overlay.classList.remove('active');
            });
        }
    }

    // 3. PERFIL Y LOGOUT UNIVERSAL
    function initGlobalActions() {
        // Logout
        document.querySelectorAll('.btn-logout, #btnLogout').forEach(btn => {
            btn.addEventListener('click', () => {
                if(confirm('¿Cerrar sesión?')) {
                    localStorage.removeItem('currentUser');
                    window.location.href = '../index.html';
                }
            });
        });

        // Perfil (Modal simple si existe, o alert por ahora)
        document.querySelectorAll('.user-chip, #userProfileBtn').forEach(chip => {
            chip.addEventListener('click', () => {
                const u = JSON.parse(localStorage.getItem('currentUser') || '{}');
                if(u.nombres) alert(`Perfil: ${u.nombres} ${u.apellidos}\nRol: ${u.rol}`);
            });
        });
    }

    // INICIAR TODO
    document.addEventListener('DOMContentLoaded', () => {
        initTheme();
        initMobileMenu();
        initGlobalActions();
    });
})();