// ============================================
// MÓDULO DE MULTAS — V9 (botón manual + dark + datos socios)
// ============================================
const State = {
    socios: [], multas: [], config: [], ahorros: [], prestamos: [],
    currentUser: null, cicloActivo: null,
    semanaActual: Math.ceil(new Date().getDate() / 7),
    adminCache: {}, filter: 'todas', search: '', pagarId: null
};

const $ = (id) => document.getElementById(id);
const money = (v) => `S/ ${(Number(v) || 0).toFixed(2)}`;
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };
const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };
const c = () => window.bcClient;

function normalizarTipo(tipo) {
    if (!tipo) return 'manual';
    const map = { 'Tardanza': 'tardanza', 'No ahorro': 'no_ahorro', 'Inasistencia': 'inasistencia', 'Morosidad': 'morosidad', 'Manual': 'manual' };
    return map[tipo] || tipo.toLowerCase().replace(/\s+/g, '_');
}

// ============================================
// INICIO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 [MULTAS] DOM cargado');
    initTema();
    registrarEventos();
    iniciarModulo();
});

async function iniciarModulo() {
    try {
        const stored = localStorage.getItem('currentUser');
        if (!stored) { window.location.href = '../index.html'; return; }
        State.currentUser = JSON.parse(stored);
        console.log('✅ [MULTAS] Sesión:', State.currentUser.nombres);

        await Promise.all([cargarNombreAdmin(), cargarCiclo(), cargarConfig(), cargarSocios(), cargarAhorros(), cargarPrestamos()]);
        await cargarMultas();
        console.log('✅ [MULTAS] Módulo iniciado');
    } catch (e) { console.error('❌ [MULTAS] Error:', e.message); }
}

async function cargarNombreAdmin() {
    try {
        if (!State.currentUser) return;
        const { data } = await c().from('usuarios').select('nombres, apellidos').eq('id', State.currentUser.id).maybeSingle();
        if (data) { setText('adminNombre', `${data.nombres} ${data.apellidos}`); setText('adminRol', 'ADMIN'); }
    } catch (e) {}
}
async function cargarCiclo() {
    try { const { data } = await c().from('ciclos').select('*').eq('estado', 'activo').maybeSingle(); State.cicloActivo = data; } catch (e) {}
}
async function cargarConfig() {
    try { const { data } = await c().from('config_multas').select('*').eq('activa', true); State.config = data || []; } catch (e) {}
}
async function cargarSocios() {
    try { const { data } = await c().from('usuarios').select('*').eq('rol', 'socio').eq('estado', 'activo').order('nombres'); State.socios = data || []; } catch (e) { State.socios = []; }
}
async function cargarAhorros() {
    try { const { data } = await c().from('ahorros').select('usuario_id, monto'); State.ahorros = data || []; } catch (e) { State.ahorros = []; }
}
async function cargarPrestamos() {
    try { const { data } = await c().from('prestamos').select('*').eq('estado', 'activo'); State.prestamos = data || []; } catch (e) { State.prestamos = []; }
}
async function cargarMultas() {
    try {
        const { data } = await c().from('multas').select('*').order('fecha_multa', { ascending: false });
        State.multas = data || [];
        await preloadAdmins(State.multas.map(m => m.aplicada_por));
        renderKpis(); renderTabla(); renderFiltros();
    } catch (e) { console.error('[MULTAS] Error multas:', e); }
}
async function preloadAdmins(ids) {
    try {
        const validIds = [...new Set(ids || [])].filter(id => id && !State.adminCache[id]);
        if (!validIds.length) return;
        const { data } = await c().from('usuarios').select('id, nombres, apellidos').in('id', validIds);
        if (data) data.forEach(u => { State.adminCache[u.id] = `${u.nombres} ${u.apellidos}`; });
    } catch (e) {}
}

// ============================================
// ⭐ DARK MODE ROBUSTO (detecta switch, botón y emoji)
// ============================================
function initTema() {
    if (localStorage.getItem('bc_theme') === 'dark') document.body.classList.add('dark-mode');
    
    const aplicar = () => {
        const dark = document.body.classList.contains('dark-mode');
        // 1) Switch tipo dashboard: #themeIcon
        const icon = $('themeIcon');
        if (icon) icon.textContent = dark ? '☀️' : '🌙';
        // 2) Botones directos
        document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme]').forEach(b => {
            // No pisar si tiene hijos (switch con icon)
            if (!b.querySelector('#themeIcon') && !b.querySelector('.switch')) {
                b.textContent = dark ? '☀️' : '🌙';
            }
        });
        // 3) Forzar re-render de gráficos si existen
        if (typeof renderGraficos === 'function') try { renderGraficos(); } catch(e){}
    };

    // Delegación amplia: cualquier clic en toggle
    document.addEventListener('click', (e) => {
        const t = e.target.closest('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme], .switch, label:has(input[type="checkbox"])');
        if (!t) return;
        // Si es un label con checkbox, no hacer nada (el checkbox ya cambia)
        if (t.tagName === 'LABEL' && t.querySelector('input[type="checkbox"]')) return;
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
        aplicar();
    });

    // API global
    window.toggleDarkMode = window.cambiarTema = () => {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
        aplicar();
    };

    setTimeout(aplicar, 100);
}

// ============================================
// ⭐ EVENTOS (con fix para botón "Aplicar Multa Manual")
// ============================================
function registrarEventos() {
    // Delegación data-action
    document.addEventListener('click', (e) => {
        const t = e.target.closest('[data-action]');
        if (!t) return;
        const a = t.dataset.action, id = t.dataset.id;
        if (a === 'nueva-multa') abrirModalNuevaMulta();
        if (a === 'guardar-multa') guardarMulta();
        if (a === 'abrir-pagar') abrirPagarMulta(id);
        if (a === 'confirmar-pago') confirmarPagoMulta();
        if (a === 'ver-detalle') verDetalleMulta(id);
        if (a === 'exonerar') exonerarMulta(id);
        if (a === 'eliminar') eliminarMulta(id);
        if (a === 'cerrar-modal') cerrarModal(t.dataset.modal);
    });

    // Fallback por ID
    const bind = (ids, fn) => ids.forEach(i => {
        const el = $(i);
        if (el && !el.dataset.wired) {
            el.dataset.wired = '1';
            el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
        }
    });
    bind(['btnNuevaMulta', 'btnNueva', 'nuevaMultaBtn', 'aplicarMultaBtn', 'btnAplicarMulta'], abrirModalNuevaMulta);
    bind(['saveNuevaMulta', 'btnGuardarMulta'], guardarMulta);
    bind(['confirmPagarMulta', 'btnConfirmarPago'], confirmarPagoMulta);

    // ⭐ Fallback por TEXTO (match flexible: ignora emojis y mayúsculas)
    document.querySelectorAll('button, .btn, a.btn, [role="button"]').forEach(b => {
        if (b.dataset.wired) return;
        const txt = (b.textContent || '').replace(/[⚠️🚨🔔💰]/g, '').trim().toLowerCase();
        if (txt.includes('aplicar multa') || txt.includes('nueva multa') || txt.includes('multa manual')) {
            b.dataset.wired = '1';
            b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirModalNuevaMulta(); });
        }
    });

    // Búsqueda
    const searchInput = $('searchMultas');
    if (searchInput) searchInput.addEventListener('input', (e) => { State.search = e.target.value.toLowerCase(); renderTabla(); });

    // Filtros pills
    document.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        const filter = pill.dataset.filter;
        if (!filter) return;
        document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        State.filter = filter;
        renderTabla();
    });

    // Tipo → monto
    const tipoSelect = $('multaTipo');
    if (tipoSelect) tipoSelect.addEventListener('change', (e) => {
        const config = State.config.find(c => c.tipo === e.target.value);
        const montoInput = $('multaMonto');
        if (config && montoInput) montoInput.value = config.monto;
    });

    // Método de pago
    const metodoSelect = $('pagarMultaMetodo');
    if (metodoSelect) metodoSelect.addEventListener('change', (e) => {
        const grupoOp = $('pagarMultaGrupoOp');
        const inputOp = $('pagarMultaOperacion');
        if (grupoOp) grupoOp.style.display = e.target.value === 'Efectivo' ? 'none' : 'block';
        if (inputOp) inputOp.required = e.target.value !== 'Efectivo';
    });

    console.log('✅ [MULTAS] Eventos registrados');
}

// ============================================
// MODALES
// ============================================
function abrirModalNuevaMulta() {
    console.log('[MULTAS] Abriendo modal nueva multa');
    const modal = $('modalNuevaMulta');
    if (!modal) { console.error('[MULTAS] modalNuevaMulta no encontrado'); return; }
    const select = $('multaSocio');
    if (select) {
        select.innerHTML = `<option value="">— Seleccionar Socio —</option>` +
            State.socios.map(s => {
                const ah = State.ahorros.filter(a => a.usuario_id === s.id).reduce((x, a) => x + parseFloat(a.monto || 0), 0);
                const pr = State.prestamos.filter(p => p.usuario_id === s.id).reduce((x, p) => x + parseFloat(p.saldo_pendiente || 0), 0);
                return `<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI ${s.dni}) — Ahorros: ${money(ah)} · Deuda: ${money(pr)}</option>`;
            }).join('');
    }
    setVal('multaTipo', ''); setVal('multaMonto', ''); setVal('multaObservaciones', '');
    modal.classList.add('active');
}

function abrirPagarMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    State.pagarId = id;
    const socio = getSocio(m.usuario_id);
    setText('pagarMultaSocio', socio ? `${socio.nombres} ${socio.apellidos}` : '—');
    setText('pagarMultaTipo', m.tipo_multa);
    setText('pagarMultaMonto', money(m.monto));
    setText('pagarMultaFecha', m.fecha_multa ? new Date(m.fecha_multa).toLocaleDateString('es-PE') : '—');
    setVal('pagarMultaMetodo', 'Efectivo'); setVal('pagarMultaOperacion', '');
    const grupoOp = $('pagarMultaGrupoOp');
    if (grupoOp) grupoOp.style.display = 'none';
    const modal = $('modalPagarMulta');
    if (modal) modal.classList.add('active');
}

function cerrarModal(modalId) { const modal = $(modalId); if (modal) modal.classList.remove('active'); }

// ============================================
// GUARDAR
// ============================================
async function guardarMulta() {
    const btn = $('saveNuevaMulta');
    if (btn) { btn.disabled = true; btn.textContent = 'Aplicando...'; }
    try {
        const socioId = $('multaSocio').value;
        const tipo = $('multaTipo').value;
        const monto = r2(parseFloat($('multaMonto').value) || 0);
        const obs = $('multaObservaciones')?.value || '';
        if (!socioId) throw new Error('Selecciona un socio');
        if (!tipo) throw new Error('Selecciona un tipo de multa');
        if (monto <= 0) throw new Error('El monto debe ser mayor a 0');
        const ahora = new Date();
        const { data, error } = await c().from('multas').insert([{
            usuario_id: socioId, tipo_multa: normalizarTipo(tipo), monto: monto, estado: 'pendiente',
            fecha_multa: ahora.toISOString().split('T')[0],
            hora_registro: ahora.toTimeString().split(' ')[0].substring(0, 5),
            semana_numero: State.semanaActual, ciclo_id: State.cicloActivo?.id || null,
            aplicada_por: State.currentUser.id, observaciones: obs || null
        }]).select().single();
        if (error) throw new Error(error.message);
        const socio = getSocio(socioId);
        const msg = `Multa de ${money(monto)} aplicada a ${socio ? socio.nombres + ' ' + socio.apellidos : 'socio'} por ${tipo}.`;
        alert(msg);
        cerrarModal('modalNuevaMulta');
        await cargarMultas();
    } catch (err) { console.error('[MULTAS] Error:', err); alert('❌ ' + err.message); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Aplicar Multa'; } }
}

async function confirmarPagoMulta() {
    const btn = $('confirmPagarMulta');
    if (btn) { btn.disabled = true; btn.textContent = 'Procesando...'; }
    try {
        const metodo = $('pagarMultaMetodo').value;
        const numOp = $('pagarMultaOperacion')?.value || '';
        const ahora = new Date();
        const { error } = await c().from('multas').update({
            estado: 'pagada', pagada_en: ahora.toISOString().split('T')[0],
            hora_pago: ahora.toTimeString().split(' ')[0].substring(0, 5),
            pagada_por: State.currentUser.id, metodo_pago: metodo, numero_operacion: numOp || null
        }).eq('id', State.pagarId);
        if (error) throw new Error(error.message);
        alert('✅ Multa marcada como PAGADA');
        cerrarModal('modalPagarMulta');
        await cargarMultas();
    } catch (err) { console.error('[MULTAS] Error:', err); alert('❌ ' + err.message); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Confirmar Pago'; } }
}

// ============================================
// ACCIONES
// ============================================
function verDetalleMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    const socio = getSocio(m.usuario_id);
    const adminNombre = getAdminName(m.aplicada_por);
    const adminPago = getAdminName(m.pagada_por);
    const body = $('detalleMultaBody');
    if (body) {
        body.innerHTML = `
            <div class="detalle-grid">
                <div class="detalle-item"><div class="detalle-label">Socio</div><div class="detalle-value">${socio ? `${socio.nombres} ${socio.apellidos}` : '—'}</div></div>
                <div class="detalle-item"><div class="detalle-label">DNI</div><div class="detalle-value">${socio?.dni || '—'}</div></div>
                <div class="detalle-item"><div class="detalle-label">Celular</div><div class="detalle-value">${socio?.celular || '—'}</div></div>
                <div class="detalle-item"><div class="detalle-label">Tipo</div><div class="detalle-value"><span class="badge badge-tipo">${m.tipo_multa}</span></div></div>
                <div class="detalle-item"><div class="detalle-label">Monto</div><div class="detalle-value" style="font-size:1.2rem;color:var(--danger)">${money(m.monto)}</div></div>
                <div class="detalle-item"><div class="detalle-label">Estado</div><div class="detalle-value"><span class="status-badge status-${m.estado === 'pagada' ? 'pagado' : m.estado === 'exonerada' ? 'exonerada' : 'pendiente'}">${m.estado.toUpperCase()}</span></div></div>
                <div class="detalle-item"><div class="detalle-label">Fecha</div><div class="detalle-value">${m.fecha_multa ? new Date(m.fecha_multa).toLocaleDateString('es-PE') : '—'} ${m.hora_registro || ''}</div></div>
                <div class="detalle-item"><div class="detalle-label">Aplicada por</div><div class="detalle-value">👤 ${adminNombre}</div></div>
                <div class="detalle-item"><div class="detalle-label">Semana</div><div class="detalle-value">Semana ${m.semana_numero || '—'}</div></div>
                ${m.pagada_en ? `
                    <div class="detalle-item"><div class="detalle-label">Pagada el</div><div class="detalle-value">${new Date(m.pagada_en).toLocaleDateString('es-PE')}</div></div>
                    <div class="detalle-item"><div class="detalle-label">Cobrada por</div><div class="detalle-value">👤 ${adminPago}</div></div>
                    ${m.metodo_pago ? `<div class="detalle-item"><div class="detalle-label">Método</div><div class="detalle-value">${m.metodo_pago}</div></div>` : ''}
                    ${m.numero_operacion ? `<div class="detalle-item"><div class="detalle-label">N° Operación</div><div class="detalle-value">${m.numero_operacion}</div></div>` : ''}
                ` : ''}
            </div>
            ${m.observaciones ? `<div style="margin-top:20px;padding:12px;background:var(--bg-page);border-radius:8px;border-left:3px solid #6b7280"><strong>📝 Observaciones:</strong> ${m.observaciones}</div>` : ''}`;
    }
    const modal = $('modalDetalleMulta');
    if (modal) modal.classList.add('active');
}

function exonerarMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    const socio = getSocio(m.usuario_id);
    const nombreSocio = socio ? `${socio.nombres} ${socio.apellidos}` : 'socio';
    if (!confirm(`¿Exonerar multa de ${money(m.monto)} de ${nombreSocio}?`)) return;
    (async () => {
        const { error } = await c().from('multas').update({ estado: 'exonerada', pagada_en: new Date().toISOString().split('T')[0], pagada_por: State.currentUser.id }).eq('id', id);
        if (error) { alert('❌ ' + error.message); return; }
        alert('✅ Exonerada');
        await cargarMultas();
    })();
}

function eliminarMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    const socio = getSocio(m.usuario_id);
    const nombreSocio = socio ? `${socio.nombres} ${socio.apellidos}` : 'socio';
    if (!confirm(`¿Eliminar multa de ${money(m.monto)} de ${nombreSocio}?`)) return;
    (async () => {
        const { error } = await c().from('multas').delete().eq('id', id);
        if (error) { alert('❌ ' + error.message); return; }
        alert('✅ Eliminada');
        await cargarMultas();
    })();
}

// ============================================
// ⭐ RENDERIZADO (con datos detallados de socios)
// ============================================
function getAdminName(id) { return id ? (State.adminCache[id] || 'Administrador') : 'Sistema'; }
function getSocio(id) { return State.socios.find(s => s.id === id); }
function getAhorros(id) { return State.ahorros.filter(a => a.usuario_id === id).reduce((x, a) => x + parseFloat(a.monto || 0), 0); }
function getDeuda(id) { return State.prestamos.filter(p => p.usuario_id === id).reduce((x, p) => x + parseFloat(p.saldo_pendiente || 0), 0); }
function getCapacidad(id) { return r2(getAhorros(id) * 3); }
function getMultasPendientes(id) { return State.multas.filter(m => m.usuario_id === id && m.estado === 'pendiente').reduce((x, m) => x + parseFloat(m.monto || 0), 0); }

function renderKpis() {
    const pend = State.multas.filter(m => m.estado === 'pendiente');
    const pag = State.multas.filter(m => m.estado === 'pagada');
    const exon = State.multas.filter(m => m.estado === 'exonerada');
    const totalPend = pend.reduce((s, m) => s + parseFloat(m.monto || 0), 0);
    const totalPag = pag.reduce((s, m) => s + parseFloat(m.monto || 0), 0);
    setText('kpiPendCount', pend.length); setText('kpiPendMonto', money(totalPend));
    setText('kpiPagadas', money(totalPag)); setText('kpiPagadasCount', pag.length);
    setText('kpiExoneradas', exon.length);
    setText('countTodos', State.multas.length); setText('countPendientes', pend.length); setText('countPag', pag.length);
}

function renderFiltros() {
    const tipos = [...new Set(State.multas.map(m => m.tipo_multa))];
    const tipoSelect = $('filterTipo');
    if (tipoSelect) tipoSelect.innerHTML = `<option value="todas">Todos los tipos</option>${tipos.map(t => `<option value="${t}">${t}</option>`).join('')}`;
}

function renderTabla() {
    const tbody = $('tbodyMultas');
    if (!tbody) return;
    let filtradas = State.multas;
    if (State.filter !== 'todas') filtradas = filtradas.filter(m => m.estado === State.filter);
    if (State.search) {
        filtradas = filtradas.filter(m => {
            const socio = getSocio(m.usuario_id);
            const nombre = socio ? `${socio.nombres} ${socio.apellidos} ${socio.dni || ''}`.toLowerCase() : '';
            return nombre.includes(State.search) || (m.tipo_multa || '').toLowerCase().includes(State.search);
        });
    }
    if (!filtradas.length) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--text-muted)"><div style="font-size:2rem;margin-bottom:8px">📭</div><div style="font-weight:600">No hay multas</div></td></tr>`;
        return;
    }
    tbody.innerHTML = filtradas.map(m => {
        const socio = getSocio(m.usuario_id);
        const nombre = socio ? `${socio.nombres} ${socio.apellidos}` : '—';
        const dni = socio?.dni || '—';
        const ahorros = getAhorros(m.usuario_id);
        const deuda = getDeuda(m.usuario_id);
        const capacidad = getCapacidad(m.usuario_id);
        const multasPend = getMultasPendientes(m.usuario_id);
        const adminNombre = getAdminName(m.aplicada_por);
        const cls = m.estado === 'pagada' ? 'status-pagado' : m.estado === 'exonerada' ? 'status-exonerada' : 'status-pendiente';
        return `<tr>
            <td><div style="font-weight:600">${nombre}</div><div style="font-size:.75rem;color:var(--text-muted)">DNI: ${dni}</div></td>
            <td><span class="badge badge-tipo">${m.tipo_multa}</span></td>
            <td><strong>${money(m.monto)}</strong></td>
            <td>${m.fecha_multa ? new Date(m.fecha_multa).toLocaleDateString('es-PE') : '—'}</td>
            <td><div style="font-size:.82rem">👤 ${adminNombre}</div><div style="font-size:.72rem;color:var(--text-muted)">${m.hora_registro || ''}</div></td>
            <td><span class="status-badge ${cls}">${m.estado.toUpperCase()}</span></td>
            <td><div style="font-size:.78rem">💰 ${money(ahorros)}</div><div style="font-size:.72rem;color:var(--text-muted)">Cap: ${money(capacidad)}</div></td>
            <td><div style="font-size:.78rem;color:#ef4444">📉 ${money(deuda)}</div><div style="font-size:.72rem;color:var(--text-muted)">Multas: ${money(multasPend)}</div></td>
            <td><div class="action-btns">
                ${m.estado === 'pendiente' ? `
                    <button class="action-btn pay" data-action="abrir-pagar" data-id="${m.id}" title="Cobrar">💵</button>
                    <button class="action-btn exon" data-action="exonerar" data-id="${m.id}" title="Exonerar">🆓</button>
                ` : ''}
                <button class="action-btn view" data-action="ver-detalle" data-id="${m.id}" title="Detalle">👁️</button>
                <button class="action-btn delete" data-action="eliminar" data-id="${m.id}" title="Eliminar">🗑️</button>
            </div></td>
        </tr>`;
    }).join('');
}

// Exportar
window.verDetalleMulta = verDetalleMulta;
window.abrirPagarMulta = abrirPagarMulta;
window.exonerarMulta = exonerarMulta;
window.eliminarMulta = eliminarMulta;
window.abrirModalNuevaMulta = abrirModalNuevaMulta;
window.guardarMulta = guardarMulta;
window.cerrarModal = cerrarModal;

console.log('✅ [MULTAS] Script cargado');