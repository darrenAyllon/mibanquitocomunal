// js/auth.js - Versión Definitiva Estable
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dni = document.getElementById('dni').value.trim();
        const password = document.getElementById('password').value.trim();
        const errorMsg = document.getElementById('errorMsg');

        if (!window.bcClient) {
            showError(errorMsg, "Error: No hay conexión con la base de datos");
            return;
        }

        try {
            // Buscar usuario DIRECTAMENTE en la tabla (sin Auth)
            const { data: users, error } = await window.bcClient
                .from('usuarios')
                .select('*')
                .eq('dni', dni);

            if (error || !users || users.length === 0) {
                showError(errorMsg, '❌ DNI o contraseña incorrectos');
                return;
            }

            const user = users[0]; // Tomar el primer resultado

            // Verificar contraseña (asegúrate que la columna se llame 'contrasena')
            if (user.contrasena !== password && user.password !== password) {
                showError(errorMsg, '❌ DNI o contraseña incorrectos');
                return;
            }

            // GUARDAR SESIÓN MANUALMENTE (Esto evita bucles)
            localStorage.setItem('currentUser', JSON.stringify(user));
            
            // Redirigir según rol
            if (user.rol === 'admin') {
                window.location.href = 'admin/dashboard.html';
            } else {
                window.location.href = 'socio/dashboard.html';
            }

        } catch (err) {
            console.error(err);
            showError(errorMsg, '❌ Error de conexión: ' + err.message);
        }
    });

    function showError(el, msg) {
        if (el) {
            el.textContent = msg;
            el.style.display = 'block';
            el.className = 'msg err';
        } else {
            alert(msg);
        }
    }
});