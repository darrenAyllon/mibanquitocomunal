// js/auth.js - Login con DNI y contraseña

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm');
    const dniInput = document.getElementById('dni');
    const passInput = document.getElementById('password');
    const errorMsg = document.getElementById('errorMsg');

    if (!form) {
        console.error('❌ No se encontró el formulario #loginForm');
        return;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const dni = dniInput.value.trim();
        const password = passInput.value.trim();

        console.log('🔍 Intentando login con DNI:', dni);

        if (!dni || !password) {
            showError('Por favor completa todos los campos');
            return;
        }

        try {
            // Buscar usuario por DNI
            const { data: user, error } = await window.bcClient
                .from('usuarios')
                .select('*')
                .eq('dni', dni)
                .single();

            console.log('📦 Respuesta de Supabase:', { user, error });

            if (error || !user) {
                console.error('❌ Usuario no encontrado:', error);
                showError('DNI o contraseña incorrectos. Verifica tus datos.');
                return;
            }

            console.log('✅ Usuario encontrado:', user.nombres);
            console.log('🔑 Contraseña en BD:', user.contrasena);
            console.log('🔑 Contraseña ingresada:', password);

            // Verificar contraseña
            if (user.contrasena !== password) {
                console.error('❌ Contraseña no coincide');
                showError('DNI o contraseña incorrectos. Verifica tus datos.');
                return;
            }

            console.log('✅ Login exitoso. Redirigiendo...');
            
            // Guardar sesión
            localStorage.setItem('currentUser', JSON.stringify(user));
            
            // Redirigir según rol
            if (user.rol === 'admin') {
                window.location.href = 'admin/dashboard.html';
            } else {
                window.location.href = 'socio/dashboard.html';
            }

        } catch (err) {
            console.error('❌ Error inesperado:', err);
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