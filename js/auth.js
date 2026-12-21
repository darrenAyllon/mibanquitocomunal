// js/auth.js - Sistema de Login por DNI (Tabla usuarios)

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm'); // Asegúrate que tu form tenga id="loginForm"
    const dniInput = document.getElementById('dni');   // Asegúrate que tu input DNI tenga id="dni"
    const passInput = document.getElementById('password'); // Asegúrate que tu input password tenga id="password"
    const errorMsg = document.getElementById('errorMsg'); // Elemento donde mostrar errores

    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const dni = dniInput.value.trim();
        const password = passInput.value.trim();

        if (!dni || !password) {
            showError('Por favor completa todos los campos');
            return;
        }

        try {
            // Buscar usuario por DNI en la tabla public.usuarios
            const { data: user, error } = await window.bcClient
                .from('usuarios')
                .select('*')
                .eq('dni', dni)
                .single();

            if (error || !user) {
                showError('DNI o contraseña incorrectos. Verifica tus datos.');
                return;
            }

            // Verificar contraseña 
            // NOTA: Si tus contraseñas están en texto plano en la BD:
            if (user.contrasena !== password && user.password !== password) {
                showError('DNI o contraseña incorrectos. Verifica tus datos.');
                return;
            }

            // Login exitoso - Guardar sesión
            localStorage.setItem('currentUser', JSON.stringify(user));
            
            // Redirigir según rol
            if (user.rol === 'admin') {
                window.location.href = 'admin/dashboard.html';
            } else {
                window.location.href = 'socio/dashboard.html';
            }

        } catch (err) {
            console.error('Error de login:', err);
            showError('Error de conexión. Intenta nuevamente.');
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