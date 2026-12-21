// js/auth.js - Login personalizado por DNI

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm');
    const dniInput = document.getElementById('dni');
    const passInput = document.getElementById('password');
    const errorMsg = document.getElementById('errorMsg');

    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const dni = dniInput.value.trim();
        const password = passInput.value.trim();

        if (!dni || !password) {
            showError('Completa todos los campos');
            return;
        }

        if (!window.bcClient) {
            showError('No hay conexión con la base de datos');
            return;
        }

        try {
            const { data: user, error } = await window.bcClient
                .from('usuarios')
                .select('*')
                .eq('dni', dni)
                .single();

            if (error || !user) {
                showError('DNI o contraseña incorrectos');
                return;
            }

            if (user.contrasena !== password) {
                showError('DNI o contraseña incorrectos');
                return;
            }

            // Guardar sesión
            localStorage.setItem('currentUser', JSON.stringify(user));

            // Redirigir según rol
            if (user.rol === 'admin') {
                window.location.href = 'admin/dashboard.html';
            } else {
                window.location.href = 'socio/dashboard.html';
            }

        } catch (err) {
            console.error('Error de login:', err);
            showError('Error de conexión. Intenta de nuevo.');
        }
    });

    function showError(msg) {
        if (errorMsg) {
            errorMsg.textContent = msg;
            errorMsg.style.display = 'block';
        } else {
            alert(msg);
        }
    }
});