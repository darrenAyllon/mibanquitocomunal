document.addEventListener('DOMContentLoaded', async () => {
    const client = window.bcClient;
    if (!client) { 
        window.modalGlobal.error('Error de Sistema', 'No se pudo conectar con el servidor. Recarga la página.'); 
        return; 
    }

    const savedDni = localStorage.getItem('bc_remember_dni');
    if (savedDni) {
        document.getElementById('dni').value = savedDni;
        document.getElementById('rememberUser').checked = true;
    }

    const { data: { session } } = await client.auth.getSession();
    if (session) {
        const { data: userData } = await client.from('usuarios').select('rol').eq('id', session.user.id).single();
        if (userData) {
            const path = window.location.pathname;
            if (userData.rol === 'admin' && !path.includes('/admin/')) window.location.href = 'admin/dashboard.html';
            else if (userData.rol === 'socio' && !path.includes('/socio/')) window.location.href = 'socio/dashboard.html';
        }
    }

    const toggleBtn = document.getElementById('togglePassword');
    const passInput = document.getElementById('password');
    if (toggleBtn && passInput) {
        toggleBtn.addEventListener('click', () => {
            const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passInput.setAttribute('type', type);
        });
    }

    const form = document.getElementById('loginForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const dni = document.getElementById('dni').value.trim();
            const pass = document.getElementById('password').value;
            const remember = document.getElementById('rememberUser').checked;
            const btn = form.querySelector('.btn-login');

            if (!BCUtils.validateDNI(dni)) { 
                window.modalGlobal.error('DNI Inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.'); 
                return; 
            }
            if (pass.length < 6) { 
                window.modalGlobal.error('Contraseña Inválida', 'La contraseña debe tener al menos 6 caracteres.'); 
                return; 
            }

            btn.disabled = true; 
            btn.querySelector('.btn-text').textContent = 'Verificando...';
            BCUtils.hideError();

            try {
                const email = `${dni}@banco.comunal.local`;
                const { data, error } = await client.auth.signInWithPassword({ email, password: pass });
                if (error) throw new Error('DNI o contraseña incorrectos. Verifica tus datos.');

                const { data: uData } = await client.from('usuarios').select('rol').eq('id', data.user.id).single();
                if (!uData) throw new Error('Usuario no registrado en el sistema. Contacta a la directiva.');

                if (remember) localStorage.setItem('bc_remember_dni', dni);
                else localStorage.removeItem('bc_remember_dni');

                window.location.href = uData.rol === 'admin' ? 'admin/dashboard.html' : 'socio/dashboard.html';
            } catch (err) {
                BCUtils.showError(err.message || 'Error de conexión.');
                btn.disabled = false; 
                btn.querySelector('.btn-text').textContent = 'Ingresar';
            }
        });
    }
});