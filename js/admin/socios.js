let allSocios = [];
let currentFilter = 'todos';
let currentSearch = '';
let currentUser = null;
let cicloActivoId = null;

document.addEventListener('DOMContentLoaded', async () => {
    window.scrollTo(0, 0);
    const client = window.bcClient;
    if (!client) { window.location.href = '../index.html'; return; }
    const stored = localStorage.getItem('currentUser');
if (!stored) { window.location.href = '../index.html'; return; }
const user = JSON.parse(stored);
    
    const { data: userData, error } = await client.from('usuarios').select('*').eq('id', user.id).single();
    if (error || !userData || userData.rol !== 'admin') { 
        window.modalGlobal.error('Acceso Denegado', 'Solo administradores pueden acceder.'); 
        window.location.href = '../index.html'; 
        return; 
    }
    currentUser = userData;
    renderUserInfo(userData); inicializarModoOscuro(); configurarMenuMovil(); configurarBottomNav(); configurarLogout();
    const { data: ciclo } = await client.from('ciclos').select('id').eq('estado', 'activo').single();
    cicloActivoId = ciclo ? ciclo.id : null;
    await cargarSocios(); configurarFiltros(); configurarBusqueda(); configurarModalSocio(); configurarModalDetalle();
});

function renderUserInfo(user) {
    document.getElementById('userName').textContent = `${user.nombres} ${user.apellidos}`;
    document.getElementById('userRole').textContent = (user.cargo || 'Admin').toUpperCase();
    const avatarText = document.getElementById('avatarText'); const avatarImg = document.getElementById('avatarImg');
    if (user.foto_url) { avatarImg.src = user.foto_url; avatarImg.style.display = 'block'; avatarText.style.display = 'none'; } 
    else { avatarText.textContent = user.nombres.charAt(0).toUpperCase(); avatarImg.style.display = 'none'; avatarText.style.display = 'block'; }
}

function inicializarModoOscuro() {
    const toggle = document.getElementById('themeToggle'); const icon = document.getElementById('themeIcon');
    if (localStorage.getItem('bc_theme') === 'dark') { document.body.classList.add('dark-mode'); icon.textContent = '🌙'; }
    toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode'); const isDark = document.body.classList.contains('dark-mode');
        icon.textContent = isDark ? '🌙' : '☀️'; localStorage.setItem('bc_theme', isDark ? 'dark' : 'light');
    });
}

function configurarMenuMovil() {
    const toggle = document.getElementById('menuToggle'); const sidebar = document.getElementById('dashSidebar'); const overlay = document.getElementById('sidebarOverlay');
    toggle.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('active'); });
    overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); });
}

function configurarBottomNav() {
    const moreBtn = document.getElementById('bottomMoreBtn'); const sheet = document.getElementById('bottomSheet'); const backdrop = document.getElementById('sheetBackdrop');
    function close() { sheet.classList.remove('active'); backdrop.classList.remove('active'); }
    moreBtn.addEventListener('click', () => { sheet.classList.add('active'); backdrop.classList.add('active'); });
    backdrop.addEventListener('click', close); sheet.querySelectorAll('.sheet-item').forEach(i => i.addEventListener('click', close));
}

function configurarLogout() {
    document.getElementById('btnLogout').addEventListener('click', () => {
        window.modalGlobal.confirm(
            'Cerrar Sesión',
            '¿Estás seguro de que deseas cerrar sesión?',
            async () => {
                try { localStorage.removeItem('currentUser'); window.location.href = '../index.html'; } 
                catch (err) { window.modalGlobal.error('Error', 'No se pudo cerrar sesión: ' + err.message); }
            },
            'Cerrar Sesión',
            'Cancelar'
        );
    });
}

async function cargarSocios() {
    const client = window.bcClient;
    try {
        const { data, error } = await client.from('usuarios').select('*').order('nombres');
        if (error) throw error; allSocios = data || []; actualizarContadores(); renderTabla();
    } catch (err) { document.getElementById('tbodySocios').innerHTML = '<tr><td colspan="6" class="empty-state">Error al cargar</td></tr>'; }
}

function actualizarContadores() {
    const total = allSocios.length; const activos = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio').length;
    const congelados = allSocios.filter(s => s.estado === 'congelado').length; const admin = allSocios.filter(s => s.rol === 'admin').length;
    document.getElementById('countTodos').textContent = total; document.getElementById('countActivos').textContent = activos;
    document.getElementById('countCongelados').textContent = congelados; document.getElementById('countAdmin').textContent = admin;
    document.getElementById('badgeSocios').textContent = total;
    document.getElementById('statTotal').textContent = total; document.getElementById('statActivos').textContent = activos;
    document.getElementById('statCongelados').textContent = congelados; document.getElementById('statAdmin').textContent = admin;
}

function renderTabla() {
    const tbody = document.getElementById('tbodySocios'); let filtrados = allSocios;
    if (currentFilter === 'activo') filtrados = filtrados.filter(s => s.estado === 'activo' && s.rol === 'socio');
    else if (currentFilter === 'congelado') filtrados = filtrados.filter(s => s.estado === 'congelado');
    else if (currentFilter === 'admin') filtrados = filtrados.filter(s => s.rol === 'admin');
    if (currentSearch) { const q = currentSearch.toLowerCase(); filtrados = filtrados.filter(s => s.nombres.toLowerCase().includes(q) || s.apellidos.toLowerCase().includes(q) || s.dni.includes(q) || (s.celular && s.celular.includes(q))); }
    if (filtrados.length === 0) { tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No se encontraron socios</td></tr>'; return; }
    tbody.innerHTML = filtrados.map(s => {
        const estadoClass = `status-${s.estado}`; const rolClass = s.rol === 'admin' ? 'status-pagado' : 'status-activo';
        const isCongelado = s.estado === 'congelado';
        const freezeBtn = isCongelado ? `<button class="action-btn unfreeze" onclick="accionCongelar('${s.id}', false)" title="Descongelar">🔓</button>` : `<button class="action-btn freeze" onclick="accionCongelar('${s.id}', true)" title="Congelar">🔒</button>`;
        return `<tr><td><strong>${s.dni}</strong></td><td>${s.nombres} ${s.apellidos}${s.cargo ? `<div style="font-size:0.7rem;color:var(--text-muted);">${s.cargo}</div>` : ''}</td><td>${s.celular || '—'}</td><td><span class="status-badge ${rolClass}">${s.rol}</span></td><td><span class="status-badge ${estadoClass}">${s.estado}</span></td><td><div class="action-btns"><button class="action-btn view" onclick="verDetalle('${s.id}')" title="Ver detalle">👁️</button><button class="action-btn edit" onclick="editarSocio('${s.id}')" title="Editar">✏️</button>${s.rol !== 'admin' ? freezeBtn : ''}<button class="action-btn delete" onclick="confirmarEliminar('${s.id}', '${s.nombres} ${s.apellidos}')" title="Eliminar">🗑️</button></div></td></tr>`;
    }).join('');
}

function configurarFiltros() {
    document.querySelectorAll('.pill').forEach(pill => { pill.addEventListener('click', () => { document.querySelectorAll('.pill').forEach(p => p.classList.remove('active')); pill.classList.add('active'); currentFilter = pill.dataset.filter; renderTabla(); }); });
}

function configurarBusqueda() {
    const input = document.getElementById('searchInput'); let timeout;
    input.addEventListener('input', (e) => { clearTimeout(timeout); timeout = setTimeout(() => { currentSearch = e.target.value.trim(); renderTabla(); }, 300); });
}

function configurarModalSocio() {
    const modal = document.getElementById('modalSocio');
    document.getElementById('btnNuevoSocio').addEventListener('click', () => abrirModalSocio());
    document.getElementById('closeModalSocio').addEventListener('click', () => modal.classList.remove('active'));
    document.getElementById('cancelModalSocio').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
    document.getElementById('socioRol').addEventListener('change', (e) => { document.getElementById('cargoGroup').style.display = e.target.value === 'admin' ? 'block' : 'none'; });
    document.getElementById('socioDni').addEventListener('input', (e) => { const preview = document.getElementById('previewEmail'); if (preview) preview.textContent = `${e.target.value || 'DNI'}@banco.comunal.local`; });
    document.getElementById('formSocio').addEventListener('submit', async (e) => { e.preventDefault(); await guardarSocio(); });
}

function abrirModalSocio(socio = null) {
    const modal = document.getElementById('modalSocio'); const title = document.getElementById('modalSocioTitle'); const form = document.getElementById('formSocio'); const infoBox = document.getElementById('infoAuthBox');
    form.reset();
    if (socio) {
        title.textContent = '✏️ Editar Socio'; document.getElementById('socioId').value = socio.id;
        document.getElementById('socioNombres').value = socio.nombres; document.getElementById('socioApellidos').value = socio.apellidos;
        document.getElementById('socioDni').value = socio.dni; document.getElementById('socioCelular').value = socio.celular || '';
        document.getElementById('socioDireccion').value = socio.direccion || ''; document.getElementById('socioFechaNac').value = socio.fecha_nacimiento || '';
        document.getElementById('socioRol').value = socio.rol; document.getElementById('socioCargo').value = socio.cargo || '';
        document.getElementById('cargoGroup').style.display = socio.rol === 'admin' ? 'block' : 'none'; infoBox.style.display = 'none';
    } else {
        title.textContent = '➕ Nuevo Socio'; document.getElementById('socioId').value = '';
        document.getElementById('cargoGroup').style.display = 'none'; infoBox.style.display = 'block';
    }
    modal.classList.add('active');
}

function editarSocio(id) { const socio = allSocios.find(s => s.id === id); if (socio) abrirModalSocio(socio); }

async function guardarSocio() {
    const client = window.bcClient; const btn = document.getElementById('saveSocioBtn'); btn.disabled = true; btn.textContent = 'Guardando...';
    try {
        const id = document.getElementById('socioId').value; const dni = document.getElementById('socioDni').value.trim();
        const nombres = document.getElementById('socioNombres').value.trim(); const apellidos = document.getElementById('socioApellidos').value.trim();
        if (!/^\d{8}$/.test(dni)) throw new Error('El DNI debe tener exactamente 8 dígitos numéricos'); 
        if (!nombres || !apellidos) throw new Error('Nombres y apellidos son obligatorios');
        const payload = { dni, nombres, apellidos, celular: document.getElementById('socioCelular').value.trim() || null, direccion: document.getElementById('socioDireccion').value.trim() || null, fecha_nacimiento: document.getElementById('socioFechaNac').value || null, rol: document.getElementById('socioRol').value, cargo: document.getElementById('socioRol').value === 'admin' ? (document.getElementById('socioCargo').value || null) : null };
        
        if (id) {
            const { error } = await client.from('usuarios').update({ nombres: payload.nombres, apellidos: payload.apellidos, celular: payload.celular, direccion: payload.direccion, fecha_nacimiento: payload.fecha_nacimiento, rol: payload.rol, cargo: payload.cargo }).eq('id', id);
            if (error) throw error; 
            window.modalGlobal.success('Socio Actualizado', `Los datos de ${nombres} ${apellidos} se han actualizado correctamente.`);
        } else {
            const { data, error } = await client.functions.invoke('crear-socio', { body: payload });
            if (error) throw new Error(error.message || 'Error del servidor'); 
            if (!data.success) throw new Error(data.error);
            
            window.modalGlobal.success(
                'Socio Creado con Éxito',
                `📋 Datos Registrados:\n• Nombre: ${nombres} ${apellidos}\n• DNI: ${dni}\n• Email: ${dni}@banco.comunal.local\n\n🔑 Credenciales de Acceso:\n• Usuario: ${dni}\n• Contraseña: 12345678\n\nEl socio ya puede iniciar sesión inmediatamente.`,
                () => { document.getElementById('modalSocio').classList.remove('active'); }
            );
        }
        await cargarSocios();
    } catch (err) { 
        window.modalGlobal.error('Error al Guardar', err.message); 
    } finally { 
        btn.disabled = false; btn.textContent = 'Guardar Socio'; 
    }
}

function configurarModalDetalle() {
    const modal = document.getElementById('modalDetalle');
    document.getElementById('closeModalDetalle').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
}

async function verDetalle(id) {
    const socio = allSocios.find(s => s.id === id); if (!socio) return;
    const client = window.bcClient; const body = document.getElementById('detalleBody');
    const { data: ahorros } = await client.from('ahorros').select('monto, semana_numero').eq('usuario_id', id).order('semana_numero');
    const { data: prestamos } = await client.from('prestamos').select('*').eq('usuario_id', id).order('created_at', { ascending: false }).limit(5);
    const { data: multas } = await client.from('multas').select('*').eq('usuario_id', id).order('fecha_multa', { ascending: false }).limit(5);
    const totalAhorros = (ahorros || []).reduce((s, a) => s + parseFloat(a.monto), 0);
    const prestamoActivo = (prestamos || []).find(p => p.estado === 'activo');
    const multasPendientes = (multas || []).filter(m => m.estado === 'pendiente').reduce((s, m) => s + parseFloat(m.monto), 0);
    const montoMaximo = totalAhorros * 3;
    body.innerHTML = `<div class="detalle-grid"><div class="detalle-item"><div class="detalle-label">DNI</div><div class="detalle-value">${socio.dni}</div></div><div class="detalle-item"><div class="detalle-label">Celular</div><div class="detalle-value">${socio.celular || '—'}</div></div><div class="detalle-item"><div class="detalle-label">Nombres</div><div class="detalle-value">${socio.nombres}</div></div><div class="detalle-item"><div class="detalle-label">Apellidos</div><div class="detalle-value">${socio.apellidos}</div></div><div class="detalle-item"><div class="detalle-label">Dirección</div><div class="detalle-value">${socio.direccion || '—'}</div></div><div class="detalle-item"><div class="detalle-label">Fecha Nacimiento</div><div class="detalle-value">${socio.fecha_nacimiento ? BCUtils.formatDate(socio.fecha_nacimiento) : '—'}</div></div><div class="detalle-item"><div class="detalle-label">Rol</div><div class="detalle-value"><span class="status-badge ${socio.rol === 'admin' ? 'status-pagado' : 'status-activo'}">${socio.rol}</span> ${socio.cargo ? '· ' + socio.cargo : ''}</div></div><div class="detalle-item"><div class="detalle-label">Estado</div><div class="detalle-value"><span class="status-badge status-${socio.estado}">${socio.estado}</span></div></div></div><div class="stats-row" style="margin-bottom:20px;"><div class="stat-mini"><div class="stat-mini-value">${BCUtils.formatCurrency(totalAhorros)}</div><div class="stat-mini-label">Total Ahorrado</div></div><div class="stat-mini"><div class="stat-mini-value">${prestamoActivo ? BCUtils.formatCurrency(prestamoActivo.saldo_pendiente) : 'S/ 0'}</div><div class="stat-mini-label">Deuda Actual</div></div><div class="stat-mini"><div class="stat-mini-value">${BCUtils.formatCurrency(multasPendientes)}</div><div class="stat-mini-label">Multas Pend.</div></div><div class="stat-mini"><div class="stat-mini-value">${BCUtils.formatCurrency(montoMaximo)}</div><div class="stat-mini-label">Monto Máx. Préstamo</div></div></div><div class="accordion"><div class="accordion-item"><div class="accordion-header" onclick="toggleAccordion(this)"><span>📊 Historial de Ahorros (${(ahorros || []).length})</span><span class="accordion-arrow">▼</span></div><div class="accordion-content">${(ahorros || []).length === 0 ? '<p style="color:var(--text-muted);">Sin ahorros</p>' : ahorros.map(a => `<div style="padding:8px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between;"><span>Semana ${a.semana_numero}</span><strong>${BCUtils.formatCurrency(a.monto)}</strong></div>`).join('')}</div></div><div class="accordion-item"><div class="accordion-header" onclick="toggleAccordion(this)"><span>🏦 Préstamos Recientes (${(prestamos || []).length})</span><span class="accordion-arrow">▼</span></div><div class="accordion-content">${(prestamos || []).length === 0 ? '<p style="color:var(--text-muted);">Sin préstamos</p>' : prestamos.map(p => `<div style="padding:8px 0; border-bottom:1px solid var(--border);"><div style="display:flex; justify-content:space-between; margin-bottom:4px;"><strong>${BCUtils.formatCurrency(p.monto_total)}</strong><span class="status-badge status-${p.estado}">${p.estado}</span></div><div style="font-size:0.78rem; color:var(--text-muted);">Tasa: ${p.tasa_interes}% · Vence: ${BCUtils.formatDate(p.fecha_vencimiento)}</div></div>`).join('')}</div></div><div class="accordion-item"><div class="accordion-header" onclick="toggleAccordion(this)"><span>⚠️ Multas (${(multas || []).length})</span><span class="accordion-arrow">▼</span></div><div class="accordion-content">${(multas || []).length === 0 ? '<p style="color:var(--text-muted);">Sin multas</p>' : multas.map(m => `<div style="padding:8px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between;"><span>${m.tipo_multa} · ${BCUtils.formatDate(m.fecha_multa)}</span><strong>${BCUtils.formatCurrency(m.monto)}</strong></div>`).join('')}</div></div></div>`;
    document.getElementById('modalDetalle').classList.add('active');
}

function toggleAccordion(header) { header.parentElement.classList.toggle('open'); }

function confirmarEliminar(id, nombreCompleto) {
    window.modalGlobal.confirm(
        'Eliminar Socio',
        `¿Estás seguro de eliminar permanentemente a ${nombreCompleto}?\n\nEsta acción no se puede deshacer y se eliminará su acceso al sistema.`,
        async () => {
            try { 
                const { error } = await window.bcClient.from('usuarios').delete().eq('id', id); 
                if (error) throw error; 
                await cargarSocios(); 
                window.modalGlobal.success('Socio Eliminado', `${nombreCompleto} ha sido eliminado del sistema.`);
            } catch (err) { 
                window.modalGlobal.error('Error al Eliminar', err.message); 
            }
        },
        'Eliminar',
        'Cancelar'
    );
}

function accionCongelar(id, congelar) {
    const socio = allSocios.find(s => s.id === id); if (!socio) return;
    const accion = congelar ? 'Congelar' : 'Descongelar';
    const mensaje = congelar 
        ? `¿Congelar la cuenta de ${socio.nombres} ${socio.apellidos}?\n\nEl socio NO podrá solicitar nuevos préstamos hasta que se descongele.`
        : `¿Descongelar la cuenta de ${socio.nombres} ${socio.apellidos}?\n\nEl socio podrá volver a solicitar préstamos.`;
    
    window.modalGlobal.confirm(
        `${accion} Cuenta`,
        mensaje,
        async () => {
            try { 
                const { error } = await window.bcClient.from('usuarios').update({ estado: congelar ? 'congelado' : 'activo' }).eq('id', id); 
                if (error) throw error; 
                await cargarSocios(); 
                window.modalGlobal.success('Estado Actualizado', `La cuenta ha sido ${accion.toLowerCase()} correctamente.`);
            } catch (err) { 
                window.modalGlobal.error('Error', err.message); 
            }
        },
        accion,
        'Cancelar'
    );
}

window.verDetalle = verDetalle; window.editarSocio = editarSocio; window.accionCongelar = accionCongelar; window.toggleAccordion = toggleAccordion; window.confirmarEliminar = confirmarEliminar;
