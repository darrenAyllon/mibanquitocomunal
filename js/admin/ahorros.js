// ============================================
// MÓDULO DE AHORROS - V7 (COMPLETO Y VERIFICADO)
// Lectura directa sin joins + Reporte deslizable
// ============================================

let allSocios = [];
let allAhorros = [];
let currentFilter = 'todos';
let currentSearch = '';
let currentUser = null;
let cicloActivo = null;
let semanaActual = 1;
const MAX_SEMANAS = 52;

let calYear, calMonth, calSelectedDate = null;
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const adminCache = {};
let reporteAhorrosActuales = [];
let repSemana = 1;

document.addEventListener('DOMContentLoaded', async () => {
    window.scrollTo(0, 0);
    const client = window.bcClient;
    if (!client) { window.location.href = '../index.html'; return; }
    const stored = localStorage.getItem('currentUser');
if (!stored) { window.location.href = '../index.html'; return; }
const user = JSON.parse(stored);
    
    const { data: userData, error } = await client.from('usuarios').select('*').eq('id', user.id).single();
    if (error || !userData || userData.rol !== 'admin') {
        window.modalGlobal.error('Acceso Denegado', 'Solo administradores pueden gestionar ahorros.');
        window.location.href = '../index.html';
        return;
    }
    currentUser = userData;

    renderUserInfo(userData);
    inicializarModoOscuro();
    configurarMenuMovil();
    configurarBottomNav();
    configurarLogout();

    await cargarDatosIniciales();
    setupWeekSelector();
    configurarFiltros();
    configurarBusqueda();
    configurarModalAhorro();
    configurarAccionesRapidas();
    configurarReporte();
});

// ============================================
// INTERFAZ BASE
// ============================================
function renderUserInfo(user) {
    document.getElementById('userName').textContent = `${user.nombres} ${user.apellidos}`;
    document.getElementById('userRole').textContent = (user.cargo || 'Admin').toUpperCase();
    const t = document.getElementById('avatarText'), i = document.getElementById('avatarImg');
    if (user.foto_url) { i.src = user.foto_url; i.style.display = 'block'; t.style.display = 'none'; }
    else { t.textContent = user.nombres.charAt(0).toUpperCase(); i.style.display = 'none'; t.style.display = 'block'; }
}

function inicializarModoOscuro() {
    const t = document.getElementById('themeToggle'), ic = document.getElementById('themeIcon');
    if (localStorage.getItem('bc_theme') === 'dark') { document.body.classList.add('dark-mode'); ic.textContent = '🌙'; }
    t.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const d = document.body.classList.contains('dark-mode');
        ic.textContent = d ? '🌙' : '☀️';
        localStorage.setItem('bc_theme', d ? 'dark' : 'light');
    });
}

function configurarMenuMovil() {
    const t = document.getElementById('menuToggle'), s = document.getElementById('dashSidebar'), o = document.getElementById('sidebarOverlay');
    t.addEventListener('click', () => { s.classList.toggle('open'); o.classList.toggle('active'); });
    o.addEventListener('click', () => { s.classList.remove('open'); o.classList.remove('active'); });
}

function configurarBottomNav() {
    const m = document.getElementById('bottomMoreBtn'), s = document.getElementById('bottomSheet'), b = document.getElementById('sheetBackdrop');
    const close = () => { s.classList.remove('active'); b.classList.remove('active'); };
    m.addEventListener('click', () => { s.classList.add('active'); b.classList.add('active'); });
    b.addEventListener('click', close);
    s.querySelectorAll('.sheet-item').forEach(i => i.addEventListener('click', close));
}

function configurarLogout() {
    document.getElementById('btnLogout').addEventListener('click', () => {
        window.modalGlobal.confirm('Cerrar Sesión', '¿Cerrar sesión?', async () => {
            try { localStorage.removeItem('currentUser'); window.location.href = '../index.html'; }
            catch (e) { window.modalGlobal.error('Error', e.message); }
        }, 'Cerrar Sesión', 'Cancelar');
    });
}

// ============================================
// UTILIDADES DE DATOS
// ============================================
function getSocio(uid) {
    return allSocios.find(s => s.id === uid) || null;
}

async function preloadAdminNames(ids) {
    const falt = (ids || []).filter(id => id && !adminCache[id]);
    if (!falt.length) return;
    try {
        const { data } = await window.bcClient.from('usuarios').select('id, nombres, apellidos').in('id', falt);
        (data || []).forEach(u => { adminCache[u.id] = `${u.nombres} ${u.apellidos}`; });
    } catch (e) { console.warn('No se cargaron nombres de admin:', e.message); }
}

function getAdminName(id) {
    return adminCache[id] || 'Directiva';
}

function getMetodoIcon(m) {
    return { 'efectivo': '💵', 'yape': '📱', 'plin': '📱', 'transferencia': '🏦' }[m] || '💰';
}

function detectarTardanza() {
    const ahora = new Date();
    const minutos = ahora.getHours() * 60 + ahora.getMinutes();
    const info = document.getElementById('infoTardanza');
    if (info) info.style.display = (minutos > 555) ? 'block' : 'none';
}

function rangoFechasSemana(sem) {
    if (!cicloActivo || !cicloActivo.fecha_inicio) return '';
    const inicio = new Date(cicloActivo.fecha_inicio);
    const ini = new Date(inicio.getTime() + (sem - 1) * 604800000);
    const fin = new Date(ini.getTime() + 6 * 86400000);
    const f = d => d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
    return `${f(ini)} → ${f(fin)}`;
}

// ============================================
// CARGA INICIAL (lectura directa, sin joins)
// ============================================
async function cargarDatosIniciales() {
    const client = window.bcClient;
    try {
        const { data: ciclo } = await client.from('ciclos').select('*').eq('estado', 'activo').single();
        cicloActivo = ciclo;
        if (ciclo) {
            document.getElementById('bannerCiclo').textContent = ciclo.nombre;
            const inicio = new Date(ciclo.fecha_inicio);
            const hoy = new Date();
            const diffDays = Math.ceil(Math.abs(hoy - inicio) / (1000 * 60 * 60 * 24));
            semanaActual = Math.max(1, Math.ceil(diffDays / 7));
            if (semanaActual > MAX_SEMANAS) semanaActual = 1;
        } else {
            semanaActual = 1;
        }

        document.getElementById('bannerFecha').textContent =
            new Date().toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

        const { data: socios, error: socErr } = await client.from('usuarios').select('*').order('nombres');
        if (socErr) throw socErr;
        allSocios = socios || [];
        document.getElementById('badgeSocios').textContent = allSocios.length;

        const { data: ahorros, error: ahErr } = await client.from('ahorros').select('*').order('fecha_pago', { ascending: false });
        if (ahErr) throw ahErr;
        allAhorros = ahorros || [];
        console.log('📊 Socios:', allSocios.length, '| Ahorros:', allAhorros.length);

        actualizarUIsemana();
        filtrarYRenderizarTabla();
        detectarTardanza();
    } catch (err) {
        console.error('Error de carga:', err);
        window.modalGlobal.error('Error de Carga', err.message);
    }
}

// ============================================
// SELECTOR DE SEMANA (página principal)
// ============================================
function setupWeekSelector() {
    const slider = document.getElementById('weekSlider');
    slider.value = semanaActual;
    slider.addEventListener('input', () => cambiarSemana(parseInt(slider.value)));
    document.getElementById('weekPrev').addEventListener('click', () => cambiarSemana(semanaActual - 1));
    document.getElementById('weekNext').addEventListener('click', () => cambiarSemana(semanaActual + 1));
}

function cambiarSemana(n) {
    if (n < 1 || n > MAX_SEMANAS) return;
    semanaActual = n;
    actualizarUIsemana();
    filtrarYRenderizarTabla();
}

function actualizarUIsemana() {
    document.getElementById('weekNumber').textContent = semanaActual;
    document.getElementById('bannerSemana').textContent = semanaActual;
    document.getElementById('weekSlider').value = semanaActual;
    document.getElementById('weekDates').textContent = rangoFechasSemana(semanaActual);
}

// ============================================
// TABLA PRINCIPAL
// ============================================
function filtrarYRenderizarTabla() {
    const ahorrosSemana = allAhorros.filter(a => parseInt(a.semana_numero) === parseInt(semanaActual));
    const total = ahorrosSemana.reduce((s, a) => s + parseFloat(a.monto || 0), 0);
    const activos = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio');

    document.getElementById('statRegistrados').textContent = ahorrosSemana.length;
    document.getElementById('statRecolectado').textContent = `S/ ${total.toFixed(2)}`;
    document.getElementById('statPendientes').textContent = Math.max(0, activos.length - ahorrosSemana.length);

    renderTablaConDatos(ahorrosSemana);
}

async function renderTablaConDatos(ahorrosSemana) {
    const tbody = document.getElementById('tbodyAhorros');
    await preloadAdminNames(ahorrosSemana.map(a => a.registrado_por));

    let registros = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio').map(s => ({
        socio: s, ahorro: ahorrosSemana.find(a => a.usuario_id === s.id)
    }));

    if (currentFilter === 'pagados') registros = registros.filter(r => r.ahorro);
    else if (currentFilter === 'pendientes') registros = registros.filter(r => !r.ahorro);
    else if (currentFilter === 'tardanza') registros = registros.filter(r => r.ahorro && r.ahorro.es_tardanza);

    if (currentSearch) {
        const q = currentSearch.toLowerCase();
        registros = registros.filter(r =>
            r.socio.nombres.toLowerCase().includes(q) ||
            r.socio.apellidos.toLowerCase().includes(q) ||
            r.socio.dni.includes(q));
    }

    const pagaron = registros.filter(r => r.ahorro).length;
    const tardanzas = registros.filter(r => r.ahorro && r.ahorro.es_tardanza).length;
    document.getElementById('statTotalSocios').textContent = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio').length;
    document.getElementById('statPagaron').textContent = pagaron;
    document.getElementById('statNoPagaron').textContent = registros.length - pagaron;
    document.getElementById('statTardanzas').textContent = tardanzas;
    document.getElementById('statTotalRecolectado').textContent =
        `S/ ${registros.reduce((s, r) => s + (r.ahorro ? parseFloat(r.ahorro.monto) : 0), 0).toFixed(2)}`;
    document.getElementById('countTodos').textContent = registros.length;
    document.getElementById('countPagados').textContent = pagaron;
    document.getElementById('countPendientes2').textContent = registros.length - pagaron;
    document.getElementById('countTardanza').textContent = tardanzas;

    if (!registros.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Sin registros en la Semana ${semanaActual}</td></tr>`;
        return;
    }

    tbody.innerHTML = registros.map(({ socio, ahorro }) => {
        if (!ahorro) return `<tr style="opacity:0.7;">
            <td><strong>${socio.nombres} ${socio.apellidos}</strong></td><td>${socio.dni}</td>
            <td>—</td><td>—</td><td>—</td>
            <td><span class="status-badge status-pendiente-semana">Pendiente</span></td>
            <td><button class="action-btn edit" onclick="registrarRapido('${socio.id}')" title="Registrar">➕</button></td></tr>`;
        const dt = new Date(ahorro.fecha_pago);
        const ml = (ahorro.metodo_pago || 'efectivo').toLowerCase();
        return `<tr>
            <td><strong>${socio.nombres} ${socio.apellidos}</strong></td><td>${socio.dni}</td>
            <td><strong>S/ ${parseFloat(ahorro.monto).toFixed(2)}</strong></td>
            <td><span class="metodo-badge metodo-${ml}">${getMetodoIcon(ml)} ${ml.charAt(0).toUpperCase() + ml.slice(1)}</span></td>
            <td style="font-size:0.76rem;">
                <div>📅 ${dt.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                <div style="color:var(--text-muted);">🕐 ${ahorro.hora_registro || dt.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</div>
                <div style="color:var(--primary); font-weight:600;">👤 ${getAdminName(ahorro.registrado_por)}</div>
            </td>
            <td><span class="status-badge ${ahorro.es_tardanza ? 'status-tardanza' : 'status-pagado-hoy'}">${ahorro.es_tardanza ? '⏰ Tardanza' : '✅ Puntual'}</span></td>
            <td><button class="action-btn view" onclick="verDetalleAhorro('${ahorro.id}')" title="Ver detalle">👁️</button></td></tr>`;
    }).join('');
}

function configurarFiltros() {
    document.querySelectorAll('.pill').forEach(p => p.addEventListener('click', () => {
        document.querySelectorAll('.pill').forEach(x => x.classList.remove('active'));
        p.classList.add('active');
        currentFilter = p.dataset.filter;
        filtrarYRenderizarTabla();
    }));
}

function configurarBusqueda() {
    let t;
    document.getElementById('searchInput').addEventListener('input', e => {
        clearTimeout(t);
        t = setTimeout(() => { currentSearch = e.target.value.trim(); filtrarYRenderizarTabla(); }, 300);
    });
}

// ============================================
// BUSCADOR DE SOCIO (modal registro)
// ============================================
function setupSocioSearch() {
    const input = document.getElementById('socioSearch');
    const results = document.getElementById('socioResults');
    input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        if (q.length < 1) { results.classList.remove('active'); return; }
        const matches = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio' &&
            (s.nombres.toLowerCase().includes(q) || s.apellidos.toLowerCase().includes(q) || s.dni.includes(q))).slice(0, 8);
        results.innerHTML = matches.length ? matches.map(s => `
            <div class="socio-result-item" data-id="${s.id}" data-nom="${s.nombres} ${s.apellidos}" data-dni="${s.dni}">
                <div class="socio-result-avatar">${s.nombres.charAt(0).toUpperCase()}</div>
                <div class="socio-result-info"><div class="socio-result-name">${s.nombres} ${s.apellidos}</div><div class="socio-result-dni">DNI: ${s.dni}</div></div>
            </div>`).join('')
            : '<div class="socio-result-item" style="cursor:default;color:var(--text-muted);">Sin resultados</div>';
        results.querySelectorAll('.socio-result-item[data-id]').forEach(el => el.addEventListener('click', () => {
            selectSocio(el.dataset.id, el.dataset.nom, el.dataset.dni);
            results.classList.remove('active');
            input.value = '';
        }));
        results.classList.add('active');
    });
    document.addEventListener('click', e => { if (!e.target.closest('.socio-search')) results.classList.remove('active'); });
    document.getElementById('chipRemove').addEventListener('click', () => {
        document.getElementById('socioChip').classList.remove('active');
        document.getElementById('ahorroSocio').value = '';
        input.value = '';
        input.style.display = 'block';
    });
}

function selectSocio(id, nombre, dni) {
    document.getElementById('ahorroSocio').value = id;
    document.getElementById('chipAvatar').textContent = nombre.charAt(0).toUpperCase();
    document.getElementById('chipName').textContent = nombre;
    document.getElementById('chipDni').textContent = `DNI: ${dni}`;
    document.getElementById('socioChip').classList.add('active');
    document.getElementById('socioSearch').style.display = 'none';
}

// ============================================
// CALENDARIO
// ============================================
function initCalendar() {
    const hoy = new Date();
    calYear = hoy.getFullYear();
    calMonth = hoy.getMonth();
    renderCalendar();
    document.getElementById('calPrev').onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar(); };
    document.getElementById('calNext').onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderCalendar(); };
}

function renderCalendar() {
    document.getElementById('calTitle').textContent = `${MESES[calMonth]} ${calYear}`;
    const grid = document.getElementById('calGrid');
    grid.innerHTML = '';
    let start = new Date(calYear, calMonth, 1).getDay();
    start = (start === 0) ? 6 : start - 1;
    const days = new Date(calYear, calMonth + 1, 0).getDate();
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    for (let i = 0; i < start; i++) grid.innerHTML += '<button type="button" class="cal-day empty"></button>';
    for (let d = 1; d <= days; d++) {
        const f = new Date(calYear, calMonth, d);
        const pasado = f < hoy;
        const esHoy = f.getTime() === hoy.getTime();
        const sel = calSelectedDate && calSelectedDate.getDate() === d && calSelectedDate.getMonth() === calMonth && calSelectedDate.getFullYear() === calYear;
        let cls = 'cal-day';
        if (esHoy) cls += ' today';
        if (pasado) cls += ' past';
        if (sel) cls += ' selected';
        const b = document.createElement('button');
        b.type = 'button'; b.className = cls; b.textContent = d;
        if (!pasado) b.addEventListener('click', () => selectDate(new Date(calYear, calMonth, d)));
        grid.appendChild(b);
    }
}

function selectDate(fecha) {
    calSelectedDate = fecha;
    renderCalendar();
    const sm = Math.ceil(fecha.getDate() / 7);
    let sc = semanaActual;
    if (cicloActivo && cicloActivo.fecha_inicio) {
        const diff = Math.floor((fecha - new Date(cicloActivo.fecha_inicio)) / 604800000) + 1;
        sc = (diff >= 1 && diff <= MAX_SEMANAS) ? diff : 1;
    }
    document.getElementById('resSemanaMes').textContent = `Sem ${sm}`;
    document.getElementById('resSemanaCiclo').textContent = sc;
    document.getElementById('resMes').textContent = MESES[fecha.getMonth()].substring(0, 3);
    document.getElementById('resAnio').textContent = fecha.getFullYear();
    document.getElementById('calResumen').style.display = 'flex';
}

// ============================================
// MODAL DE REGISTRO
// ============================================
function configurarModalAhorro() {
    const modal = document.getElementById('modalAhorro');
    document.getElementById('closeModalAhorro').addEventListener('click', () => modal.classList.remove('active'));
    document.getElementById('cancelModalAhorro').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });
    document.getElementById('ahorroMetodo').addEventListener('change', e => {
        const op = document.getElementById('grupoOperacion'), inp = document.getElementById('ahorroOperacion');
        if (e.target.value === 'Efectivo') { op.style.display = 'none'; inp.required = false; }
        else { op.style.display = 'block'; inp.required = true; }
    });
    setupSocioSearch();
    initCalendar();
    document.getElementById('formAhorro').addEventListener('submit', async e => { e.preventDefault(); await guardarAhorro(); });
}

function configurarAccionesRapidas() {
    document.getElementById('btnRegistrarAhorro').addEventListener('click', () => abrirModalAhorro());
    document.getElementById('btnVerReporte').addEventListener('click', abrirReporteSemanal);
}

function abrirModalAhorro(socioId = null) {
    document.getElementById('formAhorro').reset();
    calSelectedDate = null;
    document.getElementById('calResumen').style.display = 'none';
    document.getElementById('socioChip').classList.remove('active');
    document.getElementById('ahorroSocio').value = '';
    document.getElementById('socioSearch').style.display = 'block';
    document.getElementById('grupoOperacion').style.display = 'none';
    detectarTardanza();
    initCalendar();
    if (socioId) {
        const s = allSocios.find(x => x.id === socioId);
        if (s) selectSocio(s.id, `${s.nombres} ${s.apellidos}`, s.dni);
    }
    document.getElementById('modalAhorro').classList.add('active');
}

function registrarRapido(id) { abrirModalAhorro(id); }

async function guardarAhorro() {
    const btn = document.getElementById('saveAhorroBtn');
    btn.disabled = true;
    btn.textContent = 'Registrando...';
    try {
        const usuario_id = document.getElementById('ahorroSocio').value;
        const monto = parseFloat(document.getElementById('ahorroMonto').value);
        const metodo_pago = document.getElementById('ahorroMetodo').value;
        const numero_operacion = document.getElementById('ahorroOperacion').value.trim() || null;
        const aval = document.getElementById('ahorroAval').value.trim() || null;
        const observaciones = document.getElementById('ahorroObservaciones').value.trim() || null;

        if (!usuario_id) throw new Error('Selecciona un socio con el buscador');
        if (!calSelectedDate) throw new Error('Selecciona una fecha en el calendario');
        if (!monto || monto < 20) throw new Error('El monto mínimo es S/ 20.00');
        if (metodo_pago !== 'Efectivo' && !numero_operacion) throw new Error('Ingresa el N° de operación');

        const semanaMes = Math.ceil(calSelectedDate.getDate() / 7);
        let semanaCiclo = semanaActual;
        if (cicloActivo && cicloActivo.fecha_inicio) {
            const diff = Math.floor((calSelectedDate - new Date(cicloActivo.fecha_inicio)) / 604800000) + 1;
            semanaCiclo = Math.min(Math.max(diff, 1), MAX_SEMANAS);
        }

        const { data, error } = await window.bcClient.functions.invoke('registrar-ahorro', {
            body: {
                usuario_id, monto, metodo_pago, numero_operacion,
                semana_numero: semanaCiclo, semana_mes: semanaMes,
                mes: calSelectedDate.getMonth() + 1, anio: calSelectedDate.getFullYear(),
                fecha_reunion: calSelectedDate.toISOString().split('T')[0],
                aval, observaciones,
                registrado_por: currentUser.id,
                registrado_por_nombre: `${currentUser.nombres} ${currentUser.apellidos}`
            }
        });

        if (error) {
            let msg = error.message;
            try { if (error.context?.json) { const c = await error.context.json(); if (c?.error) msg = c.error; } } catch (e) {}
            throw new Error(msg);
        }
        if (!data || data.success === false) throw new Error(data?.error || 'Respuesta inválida');

        const f = new Date(data.data.fecha_registro);
        let html = `✅ <strong>Ahorro registrado</strong><br><br>
            📅 ${f.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}<br>
            🕐 ${f.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}<br>
            👤 ${data.data.socio}<br>💵 S/ ${parseFloat(data.data.monto).toFixed(2)} · Semana ${data.data.semana}<br>
            🖊️ Registró: <strong>${currentUser.nombres} ${currentUser.apellidos}</strong>`;
        if (data.data.es_tardanza) html += `<br><br>⏰ Tardanza: multa automática S/ 5.00`;

        window.modalGlobal.success('Ahorro Registrado', html, async () => {
            document.getElementById('modalAhorro').classList.remove('active');
            await cargarDatosIniciales();
        });
    } catch (err) {
        window.modalGlobal.error('Error al Registrar', err.message);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Registrar Ahorro';
    }
}

// ============================================
// DETALLE DE AHORRO (con auditoría)
// ============================================
async function verDetalleAhorro(id) {
    const a = allAhorros.find(x => x.id === id);
    if (!a) return;
    await preloadAdminNames([a.registrado_por]);
    const s = getSocio(a.usuario_id);
    const dt = new Date(a.fecha_pago);
    document.getElementById('detalleAhorroBody').innerHTML = `
        <div style="text-align:center; margin-bottom:16px; padding:16px; background:var(--success-light); border-radius:12px;">
            <div style="font-size:2.5rem;">${a.es_tardanza ? '⏰' : '✅'}</div>
            <div style="font-weight:700; margin-top:8px;">${a.es_tardanza ? 'Registrado con tardanza' : 'Registrado puntualmente'}</div>
            <div style="font-size:0.85rem; color:var(--text-muted); margin-top:4px;">
                ${dt.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}<br>
                🕐 ${a.hora_registro || dt.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
        </div>
        <div style="background:var(--bg-page); padding:14px; border-radius:12px; margin-bottom:16px; border-left:4px solid var(--primary);">
            <div style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase; font-weight:700; margin-bottom:8px;">🔍 Auditoría</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:0.85rem;">
                <div><strong>🖊️ Registró:</strong><br>${getAdminName(a.registrado_por)}</div>
                <div><strong>📅 Fecha/hora:</strong><br>${dt.toLocaleString('es-PE')}</div>
                ${a.ip_origen ? `<div><strong>🌐 IP:</strong><br><code style="font-size:0.7rem;">${a.ip_origen}</code></div>` : ''}
                <div><strong>🆔 ID:</strong><br><code style="font-size:0.7rem;">${String(a.id).substring(0, 8)}...</code></div>
            </div>
        </div>
        <div class="detalle-grid">
            <div class="detalle-item"><div class="detalle-label">Socio</div><div class="detalle-value">${s ? `${s.nombres} ${s.apellidos}` : '—'}</div></div>
            <div class="detalle-item"><div class="detalle-label">DNI</div><div class="detalle-value">${s ? s.dni : '—'}</div></div>
            <div class="detalle-item"><div class="detalle-label">Monto</div><div class="detalle-value" style="color:var(--success);">S/ ${parseFloat(a.monto).toFixed(2)}</div></div>
            <div class="detalle-item"><div class="detalle-label">Semana</div><div class="detalle-value">Sem ${a.semana_numero} · Sem ${a.semana_mes || '—'} del mes</div></div>
            <div class="detalle-item"><div class="detalle-label">Mes / Año</div><div class="detalle-value">${a.mes ? MESES[a.mes - 1] : '—'} ${a.anio || ''}</div></div>
            <div class="detalle-item"><div class="detalle-label">Método</div><div class="detalle-value">${getMetodoIcon((a.metodo_pago || '').toLowerCase())} ${(a.metodo_pago || '').charAt(0).toUpperCase() + (a.metodo_pago || '').slice(1)}</div></div>
            ${a.numero_operacion ? `<div class="detalle-item"><div class="detalle-label">N° Operación</div><div class="detalle-value" style="font-family:monospace;">${a.numero_operacion}</div></div>` : ''}
            ${a.aval ? `<div class="detalle-item"><div class="detalle-label">Aval</div><div class="detalle-value">${a.aval}</div></div>` : ''}
        </div>
        ${a.observaciones ? `<div style="margin-top:12px;padding:12px;background:var(--bg-page);border-radius:10px;"><strong>Observaciones:</strong> ${a.observaciones}</div>` : ''}`;
    document.getElementById('modalDetalleAhorro').classList.add('active');
}

// ============================================
// REPORTE SEMANAL DETALLADO (deslizable)
// ============================================
function configurarReporte() {
    const modal = document.getElementById('modalReporte');
    document.getElementById('closeModalReporte').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });
    document.getElementById('repWeekSlider').addEventListener('input', e => { repSemana = parseInt(e.target.value); renderReporte(); });
    document.getElementById('repWeekPrev').addEventListener('click', () => { if (repSemana > 1) { repSemana--; renderReporte(); } });
    document.getElementById('repWeekNext').addEventListener('click', () => { if (repSemana < MAX_SEMANAS) { repSemana++; renderReporte(); } });
    document.getElementById('repExportCsv').addEventListener('click', exportarCSV);
}

async function abrirReporteSemanal() {
    // Recarga directa y cruda (sin joins) para garantizar lectura
    try {
        const { data, error } = await window.bcClient.from('ahorros').select('*').order('fecha_pago', { ascending: false });
        if (error) {
            console.error('❌ Error leyendo ahorros:', error);
            window.modalGlobal.error('Error de lectura', `La base respondió: ${error.message}. Ejecuta el SQL de permisos (RLS).`);
        } else {
            allAhorros = data || [];
            console.log('🔄 Ahorros leídos directo:', allAhorros.length);
        }
    } catch (e) { console.error(e); }

    const semanasConDatos = [...new Set(allAhorros.map(a => parseInt(a.semana_numero)))].sort((a, b) => a - b);
    repSemana = semanasConDatos.length > 0 ? semanasConDatos[0] : 1;
    document.getElementById('modalReporte').classList.add('active');
    await renderReporte();
}

async function renderReporte() {
    const client = window.bcClient;
    const ahorros = allAhorros.filter(a => parseInt(a.semana_numero) === parseInt(repSemana));
    reporteAhorrosActuales = ahorros;
    await preloadAdminNames(ahorros.map(a => a.registrado_por));

    let multas = [];
    try {
        const { data } = await client.from('multas').select('*').eq('semana_numero', repSemana).order('fecha_multa');
        multas = data || [];
    } catch (e) {}

    let prestamos = [];
    try {
        const { data } = await client.from('prestamos').select('*')
            .in('estado', ['activo', 'moratorio']).order('saldo_pendiente', { ascending: false });
        prestamos = data || [];
    } catch (e) {}

    const total = ahorros.reduce((s, a) => s + parseFloat(a.monto || 0), 0);
    const tardanzas = ahorros.filter(a => a.es_tardanza).length;
    const totalMultas = multas.reduce((s, m) => s + parseFloat(m.monto || 0), 0);
    const totalDeuda = prestamos.reduce((s, p) => s + parseFloat(p.saldo_pendiente || 0), 0);
    const activos = allSocios.filter(s => s.estado === 'activo' && s.rol === 'socio');
    const noPagaron = activos.filter(s => !ahorros.find(a => a.usuario_id === s.id));

    document.getElementById('repWeekNum').textContent = repSemana;
    document.getElementById('repWeekSlider').value = repSemana;

    document.getElementById('repKpis').innerHTML = `
        <div class="stat-mini"><div class="stat-mini-value" style="color:var(--success);">S/ ${total.toFixed(2)}</div><div class="stat-mini-label">Ahorros Semana</div></div>
        <div class="stat-mini"><div class="stat-mini-value">${ahorros.length}/${activos.length}</div><div class="stat-mini-label">Pagaron</div></div>
        <div class="stat-mini"><div class="stat-mini-value" style="color:var(--warning);">${tardanzas}</div><div class="stat-mini-label">Tardanzas</div></div>
        <div class="stat-mini"><div class="stat-mini-value" style="color:var(--danger);">S/ ${totalMultas.toFixed(2)}</div><div class="stat-mini-label">Multas Semana</div></div>
        <div class="stat-mini"><div class="stat-mini-value" style="color:var(--primary);">S/ ${totalDeuda.toFixed(2)}</div><div class="stat-mini-label">Deuda en Campo</div></div>`;

    const nom = a => { const s = getSocio(a.usuario_id); return s ? `${s.nombres} ${s.apellidos}` : '—'; };
    const dniOf = a => { const s = getSocio(a.usuario_id); return s ? s.dni : '—'; };

    document.getElementById('repAhorros').innerHTML = `
        <div class="report-section-title">💰 Ahorros de la Semana ${repSemana} <span style="color:var(--text-muted); font-weight:500;">(${rangoFechasSemana(repSemana)})</span></div>
        ${ahorros.length ? `<div class="table-responsive"><table class="report-table">
            <thead><tr><th>Socio</th><th>DNI</th><th>Monto</th><th>Método</th><th>N° Op.</th><th>Fecha y Hora</th><th>Registró</th><th>Estado</th><th>Aval</th></tr></thead>
            <tbody>${ahorros.map(a => {
                const dt = new Date(a.fecha_pago);
                const ml = (a.metodo_pago || 'efectivo').toLowerCase();
                return `<tr>
                    <td><strong>${nom(a)}</strong></td>
                    <td>${dniOf(a)}</td>
                    <td><strong>S/ ${parseFloat(a.monto).toFixed(2)}</strong></td>
                    <td>${getMetodoIcon(ml)} ${ml}</td>
                    <td style="font-family:monospace; font-size:0.72rem;">${a.numero_operacion || '—'}</td>
                    <td>${dt.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })} 🕐 ${a.hora_registro || dt.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>👤 ${getAdminName(a.registrado_por)}</td>
                    <td><span class="status-badge ${a.es_tardanza ? 'status-tardanza' : 'status-pagado-hoy'}">${a.es_tardanza ? 'Tardanza' : 'Puntual'}</span></td>
                    <td>${a.aval || '—'}</td></tr>`;
            }).join('')}</tbody></table></div>`
        : `<div class="report-empty">Sin ahorros en la Semana ${repSemana}.<br><small>Semanas con datos: ${[...new Set(allAhorros.map(a => a.semana_numero))].sort((a, b) => a - b).join(', ') || 'ninguna'}. Desliza para verlas.</small></div>`}`;

    document.getElementById('repMultas').innerHTML = `
        <div class="report-section-title">⚠️ Multas de la Semana ${repSemana}</div>
        ${multas.length ? `<div class="table-responsive"><table class="report-table">
            <thead><tr><th>Socio</th><th>Concepto</th><th>Monto</th><th>Fecha</th><th>Estado</th></tr></thead>
            <tbody>${multas.map(m => { const s = getSocio(m.usuario_id); return `<tr>
                <td>${s ? `${s.nombres} ${s.apellidos}` : '—'}</td>
                <td>${m.tipo_multa}</td><td><strong>S/ ${parseFloat(m.monto).toFixed(2)}</strong></td>
                <td>${BCUtils.formatDate(m.fecha_multa)}</td>
                <td><span class="status-badge ${m.estado === 'pagada' ? 'status-pagado-hoy' : 'status-pendiente'}">${m.estado}</span></td></tr>`; }).join('')}</tbody></table></div>`
        : `<div class="report-empty">✅ Sin multas en esta semana</div>`}`;

    document.getElementById('repDeudas').innerHTML = `
        <div class="report-section-title">🏦 Deudas Activas en Campo (corte actual)</div>
        ${prestamos.length ? `<div class="table-responsive"><table class="report-table">
            <thead><tr><th>Socio</th><th>DNI</th><th>Saldo Pendiente</th><th>Estado</th></tr></thead>
            <tbody>${prestamos.map(p => { const s = getSocio(p.usuario_id); return `<tr>
                <td>${s ? `${s.nombres} ${s.apellidos}` : '—'}</td><td>${s ? s.dni : '—'}</td>
                <td><strong>S/ ${parseFloat(p.saldo_pendiente || 0).toFixed(2)}</strong></td>
                <td><span class="status-badge ${p.estado === 'moratorio' ? 'status-moratorio' : 'status-activo'}">${p.estado}</span></td></tr>`; }).join('')}</tbody></table></div>`
        : `<div class="report-empty">Sin préstamos activos actualmente</div>`}
        <div class="report-note">El detalle de amortizaciones aparecerá al activarse el Módulo de Préstamos.</div>`;

    document.getElementById('repPendientes').innerHTML = `
        <div class="report-section-title">📋 Socios que NO pagaron la Semana ${repSemana} (${noPagaron.length})</div>
        ${noPagaron.length ? `<div class="table-responsive"><table class="report-table">
            <thead><tr><th>Socio</th><th>DNI</th><th>Celular</th><th>Acción</th></tr></thead>
            <tbody>${noPagaron.map(s => `<tr>
                <td>${s.nombres} ${s.apellidos}</td><td>${s.dni}</td><td>${s.celular || '—'}</td>
                <td><button class="action-btn edit" onclick="registrarRapido('${s.id}'); document.getElementById('modalReporte').classList.remove('active');" title="Registrar ahora">➕</button></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="report-empty">✅ Todos los socios activos pagaron esta semana</div>`}`;
}

// ============================================
// EXPORTAR CSV
// ============================================
function exportarCSV() {
    if (!reporteAhorrosActuales.length) {
        window.modalGlobal.info('Sin datos', `No hay ahorros en la Semana ${repSemana} para exportar.`);
        return;
    }
    const rows = [['Socio', 'DNI', 'Monto', 'Metodo', 'N_Operacion', 'Fecha', 'Hora', 'Registrado_Por', 'Estado', 'Aval', 'Observaciones']];
    reporteAhorrosActuales.forEach(a => {
        const dt = new Date(a.fecha_pago);
        const s = getSocio(a.usuario_id);
        rows.push([
            s ? `${s.nombres} ${s.apellidos}` : '—', s ? s.dni : '',
            parseFloat(a.monto).toFixed(2), a.metodo_pago || '', a.numero_operacion || '',
            dt.toLocaleDateString('es-PE'), a.hora_registro || dt.toLocaleTimeString('es-PE'),
            getAdminName(a.registrado_por), a.es_tardanza ? 'Tardanza' : 'Puntual', a.aval || '', a.observaciones || ''
        ]);
    });
    const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ahorros_semana_${repSemana}.csv`;
    link.click();
    window.modalGlobal.success('Exportado', `CSV de la Semana ${repSemana} descargado.`);
}

// Cierre de modal detalle
document.addEventListener('click', e => {
    if (e.target.closest('#closeModalDetalle')) document.getElementById('modalDetalleAhorro').classList.remove('active');
});

// Exports globales
window.registrarRapido = registrarRapido;
window.verDetalleAhorro = verDetalleAhorro;
