let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
    window.scrollTo(0, 0);
    const client = window.bcClient;
    if (!client) { window.location.href = '../index.html'; return; }

    const { data: { session } } = await client.auth.getSession();
    if (!session) { window.location.href = '../index.html'; return; }

    const { data: userData, error } = await client.from('usuarios').select('*').eq('id', session.user.id).single();
    if (error || !userData || userData.rol !== 'admin') {
        window.modalGlobal.error('Acceso Denegado', 'Solo administradores pueden acceder a este panel.');
        window.location.href = '../index.html';
        return;
    }
    currentUser = userData;
    renderUserInfo(userData);
    actualizarBienvenida(userData);
    inicializarModoOscuro();
    configurarMenuMovil();
    configurarBottomNav();
    configurarPerfil();
    configurarLogout();

    setTimeout(async () => {
        await cargarMetricas();
        await cargarGraficoFondo();
        await cargarPrestamosVencimiento();
        await cargarSociosRecientes();
    }, 300);
});

function renderUserInfo(user) {
    document.getElementById('userName').textContent = `${user.nombres} ${user.apellidos}`;
    document.getElementById('userRole').textContent = (user.cargo || 'Admin').toUpperCase();
    const avatarText = document.getElementById('avatarText');
    const avatarImg = document.getElementById('avatarImg');
    if (user.foto_url) { avatarImg.src = user.foto_url; avatarImg.style.display = 'block'; avatarText.style.display = 'none'; } 
    else { avatarText.textContent = user.nombres.charAt(0).toUpperCase(); avatarImg.style.display = 'none'; avatarText.style.display = 'block'; }
}

function actualizarBienvenida(user) {
    document.getElementById('welcomeName').textContent = user.nombres;
    const hoy = new Date();
    const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const fecha = hoy.toLocaleDateString('es-PE', opciones);
    document.getElementById('welcomeDate').textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    document.getElementById('welcomeSemana').textContent = `Sem ${BCUtils.getCurrentWeek('2026-01-05')}`;
    const diasHastaLunes = (1 - hoy.getDay() + 7) % 7;
    let texto = '—';
    if (diasHastaLunes === 0) texto = 'Hoy';
    else if (diasHastaLunes === 1) texto = 'Mañana';
    else texto = `${diasHastaLunes} días`;
    document.getElementById('welcomeProximaReunion').textContent = texto;
}

function inicializarModoOscuro() {
    const toggle = document.getElementById('themeToggle');
    const icon = document.getElementById('themeIcon');
    if (localStorage.getItem('bc_theme') === 'dark') { document.body.classList.add('dark-mode'); icon.textContent = '🌙'; }
    toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        icon.textContent = isDark ? '🌙' : '☀️';
        localStorage.setItem('bc_theme', isDark ? 'dark' : 'light');
    });
}

function configurarMenuMovil() {
    const toggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('dashSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    toggle.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('active'); });
    overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); });
}

function configurarBottomNav() {
    const moreBtn = document.getElementById('bottomMoreBtn');
    const sheet = document.getElementById('bottomSheet');
    const backdrop = document.getElementById('sheetBackdrop');
    function close() { sheet.classList.remove('active'); backdrop.classList.remove('active'); }
    moreBtn.addEventListener('click', () => { sheet.classList.add('active'); backdrop.classList.add('active'); });
    backdrop.addEventListener('click', close);
    sheet.querySelectorAll('.sheet-item').forEach(item => item.addEventListener('click', close));
}

function configurarLogout() {
    document.getElementById('btnLogout').addEventListener('click', () => {
        window.modalGlobal.confirm(
            'Cerrar Sesión',
            '¿Estás seguro de que deseas cerrar sesión?',
            async () => {
                try { 
                    await window.bcClient.auth.signOut(); 
                    window.location.href = '../index.html'; 
                } catch (err) { 
                    window.modalGlobal.error('Error', 'No se pudo cerrar sesión: ' + err.message); 
                }
            },
            'Cerrar Sesión',
            'Cancelar'
        );
    });
}

function configurarPerfil() {
    const modal = document.getElementById('profileModal');
    document.getElementById('userProfileBtn').addEventListener('click', () => { cargarDatosEnFormulario(); modal.classList.add('active'); });
    document.getElementById('closeProfileModal').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
        });
    });

    document.getElementById('saveProfileBtn').addEventListener('click', guardarDatosPerfil);
    document.getElementById('changePasswordBtn').addEventListener('click', cambiarPassword);
    document.getElementById('uploadPhotoBtn').addEventListener('click', () => document.getElementById('photoInput').click());
    document.getElementById('photoInput').addEventListener('change', subirFotoPerfil);
}

function cargarDatosEnFormulario() {
    if (!currentUser) return;
    document.getElementById('profileNombres').value = currentUser.nombres || '';
    document.getElementById('profileApellidos').value = currentUser.apellidos || '';
    document.getElementById('profileCelular').value = currentUser.celular || '';
    document.getElementById('profileDireccion').value = currentUser.direccion || '';
    const photoInitial = document.getElementById('photoInitial');
    const photoImg = document.getElementById('photoImg');
    if (currentUser.foto_url) { photoImg.src = currentUser.foto_url; photoImg.style.display = 'block'; photoInitial.style.display = 'none'; } 
    else { photoInitial.textContent = currentUser.nombres.charAt(0).toUpperCase(); photoImg.style.display = 'none'; photoInitial.style.display = 'block'; }
}

async function guardarDatosPerfil() {
    const btn = document.getElementById('saveProfileBtn'); btn.disabled = true; btn.textContent = 'Guardando...';
    try {
        const updates = {
            nombres: document.getElementById('profileNombres').value.trim(),
            apellidos: document.getElementById('profileApellidos').value.trim(),
            celular: document.getElementById('profileCelular').value.trim(),
            direccion: document.getElementById('profileDireccion').value.trim()
        };
        if (!updates.nombres || !updates.apellidos) throw new Error('Nombres y apellidos son obligatorios');
        const { error } = await window.bcClient.from('usuarios').update(updates).eq('id', currentUser.id);
        if (error) throw error;
        currentUser = { ...currentUser, ...updates };
        renderUserInfo(currentUser);
        window.modalGlobal.success('Perfil Actualizado', 'Tus datos se han guardado correctamente.');
    } catch (err) { 
        window.modalGlobal.error('Error al Guardar', err.message); 
    } finally { 
        btn.disabled = false; btn.textContent = 'Guardar Cambios'; 
    }
}

async function cambiarPassword() {
    const btn = document.getElementById('changePasswordBtn');
    const actual = document.getElementById('currentPassword').value;
    const nueva = document.getElementById('newPassword').value;
    const confirmar = document.getElementById('confirmPassword').value;
    
    if (nueva.length < 8) { 
        window.modalGlobal.error('Contraseña Inválida', 'La nueva contraseña debe tener al menos 8 caracteres.'); 
        return; 
    }
    if (nueva !== confirmar) { 
        window.modalGlobal.error('Error de Confirmación', 'Las contraseñas no coinciden.'); 
        return; 
    }
    
    btn.disabled = true; btn.textContent = 'Cambiando...';
    try {
        const email = `${currentUser.dni}@banco.comunal.local`;
        const { error: verifyError } = await window.bcClient.auth.signInWithPassword({ email, password: actual });
        if (verifyError) throw new Error('La contraseña actual es incorrecta');
        const { error } = await window.bcClient.auth.updateUser({ password: nueva });
        if (error) throw error;
        window.modalGlobal.success('Contraseña Cambiada', 'Tu contraseña se ha actualizado exitosamente.');
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
    } catch (err) { 
        window.modalGlobal.error('Error al Cambiar', err.message); 
    } finally { 
        btn.disabled = false; btn.textContent = 'Cambiar Contraseña'; 
    }
}

async function subirFotoPerfil(e) {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 2 * 1024 * 1024) { 
        window.modalGlobal.error('Archivo Muy Grande', 'La imagen no debe superar los 2MB.'); 
        return; 
    }
    try {
        const ext = file.name.split('.').pop();
        const filePath = `avatars/${currentUser.id}.${ext}`;
        const { error: uploadError } = await window.bcClient.storage.from('avatars').upload(filePath, file, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = window.bcClient.storage.from('avatars').getPublicUrl(filePath);
        const { error: updateError } = await window.bcClient.from('usuarios').update({ foto_url: publicUrl }).eq('id', currentUser.id);
        if (updateError) throw updateError;
        currentUser.foto_url = publicUrl;
        renderUserInfo(currentUser);
        window.modalGlobal.success('Foto Actualizada', 'Tu foto de perfil se ha actualizado correctamente.');
    } catch (err) { 
        window.modalGlobal.error('Error al Subir', err.message); 
    }
}

async function cargarMetricas() {
    const client = window.bcClient;
    try {
        const { data: ciclo } = await client.from('ciclos').select('*').eq('estado', 'activo').single();
        if (ciclo) document.getElementById('welcomeCiclo').textContent = ciclo.nombre;

        const { data: ahorros } = await client.from('ahorros').select('monto');
        const totalAhorros = (ahorros || []).reduce((s, a) => s + parseFloat(a.monto), 0);
        const { data: prestamos } = await client.from('prestamos').select('saldo_pendiente').in('estado', ['activo', 'moratorio']);
        const totalPrestado = (prestamos || []).reduce((s, p) => s + parseFloat(p.saldo_pendiente), 0);
        const { data: multas } = await client.from('multas').select('monto').eq('estado', 'pendiente');
        const totalMultas = (multas || []).reduce((s, m) => s + parseFloat(m.monto), 0);
        const { data: multasPag } = await client.from('multas').select('monto').eq('estado', 'pagada');
        const totalMultasPagadas = (multasPag || []).reduce((s, m) => s + parseFloat(m.monto), 0);
        const { data: morosos } = await client.from('prestamos').select('usuario_id').eq('estado', 'moratorio');
        const countMorosos = new Set((morosos || []).map(p => p.usuario_id)).size;

        const fondoCaja = totalAhorros + totalMultasPagadas - totalPrestado;
        animarContador('metricCaja', fondoCaja, true);
        animarContador('metricPrestado', totalPrestado, true);
        animarContador('metricMultas', totalMultas, true);
        animarContador('metricMorosos', countMorosos, false);
        document.getElementById('metricPrestadosCount').textContent = (prestamos || []).length;
        document.getElementById('metricMultasCount').textContent = (multas || []).length;
        document.getElementById('badgePrestamos').textContent = (prestamos || []).length;
        document.getElementById('badgeMultas').textContent = (multas || []).length;
    } catch (err) { console.warn('Métricas:', err.message); }
}

function animarContador(id, target, isCurrency) {
    const el = document.getElementById(id); if (!el) return;
    const duration = 1200; const start = performance.now();
    function update(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;
        el.textContent = isCurrency ? BCUtils.formatCurrency(current) : Math.round(current);
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}

async function cargarGraficoFondo() {
    const client = window.bcClient;
    const ctx = document.getElementById('chartFondo');
    if (!ctx || typeof Chart === 'undefined') return;
    try {
        const { data: ahorros } = await client.from('ahorros').select('monto, semana_numero').order('semana_numero');
        const semanas = {};
        (ahorros || []).forEach(a => { const s = a.semana_numero || 1; semanas[s] = (semanas[s] || 0) + parseFloat(a.monto); });
        const labels = Object.keys(semanas).sort((a,b)=>a-b).map(s=>`Sem ${s}`);
        const values = Object.keys(semanas).sort((a,b)=>a-b).map(s=>semanas[s]);
        if (labels.length === 0) { labels.push('Sem 1','Sem 2','Sem 3','Sem 4'); values.push(0,0,0,0); }

        const isDark = document.body.classList.contains('dark-mode');
        const gridColor = isDark ? 'rgba(148,163,184,0.1)' : '#f1f5f9';
        const textColor = isDark ? '#94a3b8' : '#64748b';

        new Chart(ctx, {
            type: 'line',
            data: { labels, datasets: [{ label: 'Ahorros Acumulados (S/)', data: values, borderColor: '#d946ef', backgroundColor: 'rgba(217,70,239,0.1)', borderWidth: 3, fill: true, tension: 0.4, pointBackgroundColor: '#6d28d9', pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 5 }]},
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } }, scales: { y: { beginAtZero: true, ticks: { color: textColor, callback: v => 'S/ ' + v.toLocaleString() }, grid: { color: gridColor } }, x: { ticks: { color: textColor }, grid: { display: false } } } }
        });
    } catch (err) { console.warn('Gráfico:', err.message); }
}

async function cargarPrestamosVencimiento() {
    const client = window.bcClient;
    const tbody = document.getElementById('tablaPrestamosVencimiento');
    try {
        const hoy = new Date();
        const en7dias = new Date(hoy.getTime() + 7 * 86400000);
        const { data: prestamos } = await client.from('prestamos').select('id, monto_total, tasa_interes, fecha_vencimiento, usuarios(nombres, apellidos, dni)').eq('estado', 'activo').lte('fecha_vencimiento', en7dias.toISOString().split('T')[0]);
        if (!prestamos || prestamos.length === 0) return;
        tbody.innerHTML = prestamos.map(p => {
            const dias = Math.ceil((new Date(p.fecha_vencimiento) - hoy) / 86400000);
            const cls = dias <= 2 ? 'status-moratorio' : 'status-pendiente';
            const txt = dias <= 0 ? 'VENCIDO' : `${dias} días`;
            return `<tr><td><strong>${p.usuarios?.nombres || 'N/A'}</strong><div style="font-size:0.7rem;color:var(--text-muted);">DNI: ${p.usuarios?.dni || '—'}</div></td><td><strong>${BCUtils.formatCurrency(p.monto_total)}</strong></td><td>${p.tasa_interes}%</td><td>${BCUtils.formatDate(p.fecha_vencimiento)}</td><td><span class="status-badge ${cls}">${txt}</span></td></tr>`;
        }).join('');
    } catch (err) { console.warn('Préstamos:', err.message); }
}

async function cargarSociosRecientes() {
    const client = window.bcClient;
    const tbody = document.getElementById('tablaSociosRecientes');
    try {
        const { data: socios } = await client.from('usuarios').select('dni, nombres, apellidos, rol, estado').order('created_at', { ascending: false }).limit(5);
        if (!socios || socios.length === 0) { tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:20px;">Sin socios</td></tr>'; return; }
        tbody.innerHTML = socios.map(s => `<tr><td><strong>${s.dni}</strong></td><td>${s.nombres} ${s.apellidos}</td><td><span class="status-badge ${s.rol === 'admin' ? 'status-pagado' : 'status-activo'}">${s.rol}</span></td><td><span class="status-badge status-${s.estado}">${s.estado}</span></td></tr>`).join('');
    } catch (err) { console.warn('Socios:', err.message); }
}
