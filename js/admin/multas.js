// ============================================
// MÓDULO DE MULTAS — V7 (Completo y Mejorado)
// ============================================

const State = {
    socios: [],
    multas: [],
    config: [],
    currentUser: null,
    cicloActivo: null,
    semanaActual: 1,
    adminCache: {},
    filter: 'todas',
    search: '',
    pagarId: null
};

const $ = (id) => document.getElementById(id);
const money = (v) => {
    try {
        if (window.BCUtils && BCUtils.formatCurrency) return BCUtils.formatCurrency(v || 0);
        return `S/ ${Number(v || 0).toFixed(2)}`;
    } catch (e) { return `S/ 0.00`; }
};
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };
const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };
const c = () => window.bcClient;

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 [MULTAS] DOM cargado');
    initTema();
    registrarEventos();
    console.log('✅ [MULTAS] Eventos registrados');
    iniciarModulo();
});

async function iniciarModulo() {
    try {
        const stored = localStorage.getItem('currentUser');
        if (!stored) {
            console.warn('[MULTAS] Sin sesión');
            window.location.href = '../index.html';
            return;
        }
        const user = JSON.parse(stored);
        State.currentUser = user;
        console.log('✅ [MULTAS] Sesión:', user.nombres);

        // Cargar todo en paralelo (más rápido)
        await Promise.all([
            cargarNombreAdmin(),
            cargarCiclo(),
            cargarConfig(),
            cargarSocios()
        ]);

        await cargarMultas();
        console.log('✅ [MULTAS] Módulo iniciado');
    } catch (e) {
        console.error('❌ [MULTAS] Error:', e.message);
    }
}

async function cargarNombreAdmin() {
    try {
        if (!State.currentUser) return;
        const { data } = await c().from('usuarios').select('nombres, apellidos').eq('id', State.currentUser.id).maybeSingle();
        if (data) {
            setText('adminNombre', `${data.nombres} ${data.apellidos}`);
            setText('adminRol', 'ADMIN');
        }
    } catch (e) { console.warn('[MULTAS] No se cargó nombre admin:', e.message); }
}

async function cargarCiclo() {
    try {
        const { data } = await c().from('ciclos').select('*').eq('estado', 'activo').maybeSingle();
        State.cicloActivo = data;
    } catch (e) { console.warn('[MULTAS] No se cargó ciclo:', e.message); }
}

async function cargarConfig() {
    try {
        const { data } = await c().from('config_multas').select('*').eq('activa', true);
        State.config = data || [];
    } catch (e) { console.warn('[MULTAS] No se cargó config:', e.message); }
}

async function cargarSocios() {
    try {
        const { data } = await c().from('usuarios').select('*').eq('rol', 'socio').eq('estado', 'activo').order('nombres');
        State.socios = data || [];
        console.log(`✅ [MULTAS] Socios: ${State.socios.length}`);
    } catch (e) { console.error('[MULTAS] Error socios:', e); }
}

async function cargarMultas() {
    try {
        const { data } = await c().from('multas').select('*').order('fecha_multa', { ascending: false });
        State.multas = data || [];
        console.log(`✅ [MULTAS] Multas: ${State.multas.length}`);

        await preloadAdmins(State.multas.map(m => m.aplicada_por));
        renderKpis();
        renderTabla();
        renderFiltros();
    } catch (e) { console.error('[MULTAS] Error multas:', e); }
}

async function preloadAdmins(ids) {
    try {
        const validIds = [...new Set(ids || [])].filter(id => id && !State.adminCache[id]);
        if (validIds.length === 0) return;
        const { data } = await c().from('usuarios').select('id, nombres, apellidos').in('id', validIds);
        if (data) data.forEach(u => { State.adminCache[u.id] = `${u.nombres} ${u.apellidos}`; });
    } catch (e) { console.warn('[MULTAS] Error admins:', e); }
}

function getAdminName(id) { return id ? (State.adminCache[id] || 'Administrador') : 'Sistema'; }
function getSocio(id) { return State.socios.find(s => s.id === id); }

// ============================================
// DARK MODE
// ============================================
function initTema() {
    if (localStorage.getItem('bc_theme') === 'dark') document.body.classList.add('dark-mode');
    const aplicar = () => {
        const dark = document.body.classList.contains('dark-mode');
        document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle').forEach(b => {
            if (b) b.textContent = dark ? '☀️' : '🌙';
        });
    };
    document.addEventListener('click', (e) => {
        const t = e.target.closest('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme]');
        if (t) {
            document.body.classList.toggle('dark-mode');
            localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
            aplicar();
        }
    });
    window.toggleDarkMode = window.cambiarTema = () => {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
        aplicar();
    };
    setTimeout(aplicar, 100);
}

// ============================================
// EVENTOS
// ============================================
function registrarEventos() {
    console.log('[MULTAS] Registrando eventos...');

    // Delegación de eventos
    document.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;
        const id = target.dataset.id;

        console.log(`[MULTAS] Click: ${action}`, id);

        switch (action) {
            case 'nueva-multa': abrirModalNuevaMulta(); break;
            case 'abrir-pagar': abrirPagarMulta(id); break;
            case 'ver-detalle': verDetalleMulta(id); break;
            case 'exonerar': exonerarMulta(id); break;
            case 'eliminar': eliminarMulta(id); break;
            case 'cerrar-modal': cerrarModal(target.dataset.modal); break;
            case 'guardar-multa': guardarMulta(); break;
            case 'confirmar-pago': confirmarPagoMulta(); break;
        }
    });

    // Fallback por ID (por si el HTML usa IDs en vez de data-action)
    const bind = (ids, fn) => ids.forEach(i => {
        const el = $(i);
        if (el && !el.dataset.wired) {
            el.dataset.wired = '1';
            el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
        }
    });
    bind(['btnNuevaMulta', 'btnNueva', 'nuevaMultaBtn', 'aplicarMultaBtn'], abrirModalNuevaMulta);
    bind(['saveNuevaMulta', 'btnGuardarMulta'], guardarMulta);
    bind(['confirmPagarMulta', 'btnConfirmarPago'], confirmarPagoMulta);

    // Fallback por texto del botón
    document.querySelectorAll('button, .btn, a.btn').forEach(b => {
        if (b.dataset.wired) return;
        const txt = (b.textContent || '').trim().toLowerCase();
        if (txt === 'aplicar multa' || txt === 'aplicar multa manual' || txt === 'nueva multa') {
            b.dataset.wired = '1';
            b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirModalNuevaMulta(); });
        }
    });

    // Búsqueda
    const searchInput = $('searchMultas');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            State.search = e.target.value.toLowerCase();
            renderTabla();
        });
    }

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

    // Tipo de multa → actualizar monto
    const tipoSelect = $('multaTipo');
    if (tipoSelect) {
        tipoSelect.addEventListener('change', (e) => {
            const config = State.config.find(c => c.tipo === e.target.value);
            const montoInput = $('multaMonto');
            if (config && montoInput) montoInput.value = config.monto;
        });
    }

    // Método de pago en modal pagar
    const metodoSelect = $('pagarMultaMetodo');
    if (metodoSelect) {
        metodoSelect.addEventListener('change', (e) => {
            const grupoOp = $('pagarMultaGrupoOp');
            const inputOp = $('pagarMultaOperacion');
            if (grupoOp) grupoOp.style.display = e.target.value === 'Efectivo' ? 'none' : 'block';
            if (inputOp) inputOp.required = e.target.value !== 'Efectivo';
        });
    }

    console.log('✅ [MULTAS] Eventos registrados');
}

// ============================================
// MODALES
// ============================================
function abrirModalNuevaMulta() {
    console.log('[MULTAS] Abriendo modal nueva multa');
    const modal = $('modalNuevaMulta');
    if (!modal) {
        console.error('[MULTAS] modalNuevaMulta no encontrado');
        return;
    }

    const select = $('multaSocio');
    if (select) {
        select.innerHTML = `
            <option value="">— Seleccionar Socio —</option>
            ${State.socios.map(s => `<option value="${s.id}">${s.nombres} ${s.apellidos} (DNI: ${s.dni})</option>`).join('')}
        `;
    }

    setVal('multaTipo', '');
    setVal('multaMonto', '');
    setVal('multaObservaciones', '');

    modal.classList.add('active');
}

function abrirPagarMulta(id) {
    console.log('[MULTAS] Abriendo pagar multa', id);
    const m = State.multas.find(x => x.id === id);
    if (!m) return;

    State.pagarId = id;
    const socio = getSocio(m.usuario_id);

    setText('pagarMultaSocio', socio ? `${socio.nombres} ${socio.apellidos}` : '—');
    setText('pagarMultaTipo', m.tipo_multa);
    setText('pagarMultaMonto', money(m.monto));
    setText('pagarMultaFecha', m.fecha_multa ? new Date(m.fecha_multa).toLocaleDateString('es-PE') : '—');

    setVal('pagarMultaMetodo', 'Efectivo');
    setVal('pagarMultaOperacion', '');

    const grupoOp = $('pagarMultaGrupoOp');
    if (grupoOp) grupoOp.style.display = 'none';

    const modal = $('modalPagarMulta');
    if (modal) modal.classList.add('active');
}

function cerrarModal(modalId) {
    const modal = $(modalId);
    if (modal) modal.classList.remove('active');
}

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
        const fechaStr = ahora.toISOString().split('T')[0];
        const horaStr = ahora.toTimeString().split(' ')[0].substring(0, 5);

        const { data, error } = await c().from('multas').insert([{
            usuario_id: socioId,
            tipo_multa: tipo,
            monto: monto,
            estado: 'pendiente',
            fecha_multa: fechaStr,
            hora_registro: horaStr,
            semana_numero: State.semanaActual,
            ciclo_id: State.cicloActivo?.id || null,
            aplicada_por: State.currentUser.id,
            observaciones: obs || null
        }]).select().single();

        if (error) throw new Error(error.message);

        const socio = getSocio(socioId);
        const msg = `Multa de ${money(monto)} aplicada a ${socio.nombres} ${socio.apellidos} por ${tipo}.`;

        if (window.modalGlobal) {
            window.modalGlobal.success('Multa Aplicada', msg, () => {
                cerrarModal('modalNuevaMulta');
                cargarMultas();
            });
        } else {
            alert(msg);
            cerrarModal('modalNuevaMulta');
            cargarMultas();
        }
    } catch (err) {
        console.error('[MULTAS] Error guardando:', err);
        if (window.modalGlobal) {
            window.modalGlobal.error('Error al Aplicar', err.message);
        } else {
            alert('Error: ' + err.message);
        }
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Aplicar Multa'; }
    }
}

async function confirmarPagoMulta() {
    const btn = $('confirmPagarMulta');
    if (btn) { btn.disabled = true; btn.textContent = 'Procesando...'; }

    try {
        const metodo = $('pagarMultaMetodo').value;
        const numOp = $('pagarMultaOperacion')?.value || '';

        const ahora = new Date();
        const fechaStr = ahora.toISOString().split('T')[0];
        const horaStr = ahora.toTimeString().split(' ')[0].substring(0, 5);

        const { error } = await c().from('multas').update({
            estado: 'pagada',
            pagada_en: fechaStr,
            hora_pago: horaStr,
            pagada_por: State.currentUser.id,
            metodo_pago: metodo,
            numero_operacion: numOp || null
        }).eq('id', State.pagarId);

        if (error) throw new Error(error.message);

        const msg = 'Multa marcada como PAGADA. El monto ingresa al fondo común.';

        if (window.modalGlobal) {
            window.modalGlobal.success('Multa Cobrada', msg, () => {
                cerrarModal('modalPagarMulta');
                cargarMultas();
            });
        } else {
            alert(msg);
            cerrarModal('modalPagarMulta');
            cargarMultas();
        }
    } catch (err) {
        console.error('[MULTAS] Error cobrando:', err);
        if (window.modalGlobal) {
            window.modalGlobal.error('Error al Cobrar', err.message);
        } else {
            alert('Error: ' + err.message);
        }
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Confirmar Pago'; }
    }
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
                <div class="detalle-item"><div class="detalle-label">Tipo</div><div class="detalle-value"><span class="badge badge-tipo">${m.tipo_multa}</span></div></div>
                <div class="detalle-item"><div class="detalle-label">Monto</div><div class="detalle-value" style="font-size: 1.2rem; color: var(--danger);">${money(m.monto)}</div></div>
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
            ${m.observaciones ? `<div style="margin-top: 20px; padding: 12px; background: var(--bg-page); border-radius: 8px; border-left: 3px solid #6b7280;"><strong>📝 Observaciones:</strong> ${m.observaciones}</div>` : ''}
        `;
    }

    const modal = $('modalDetalleMulta');
    if (modal) modal.classList.add('active');
}

function exonerarMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    const socio = getSocio(m.usuario_id);
    const msg = `¿Exonerar multa de ${money(m.monto)} de ${socio.nombres} ${socio.apellidos}?`;

    if (window.modalGlobal) {
        window.modalGlobal.confirm('Exonerar', msg, async () => {
            try {
                const { error } = await c().from('multas').update({ estado: 'exonerada', pagada_en: new Date().toISOString().split('T')[0], pagada_por: State.currentUser.id }).eq('id', id);
                if (error) throw new Error(error.message);
                window.modalGlobal.success('Exonerada', 'Multa exonerada');
                cargarMultas();
            } catch (err) { window.modalGlobal.error('Error', err.message); }
        }, 'Exonerar', 'Cancelar');
    } else {
        if (confirm(msg)) {
            (async () => {
                const { error } = await c().from('multas').update({ estado: 'exonerada' }).eq('id', id);
                if (error) { alert('Error: ' + error.message); return; }
                alert('Exonerada');
                cargarMultas();
            })();
        }
    }
}

function eliminarMulta(id) {
    const m = State.multas.find(x => x.id === id);
    if (!m) return;
    const socio = getSocio(m.usuario_id);
    const msg = `¿Eliminar multa de ${money(m.monto)} de ${socio.nombres} ${socio.apellidos}?`;

    if (window.modalGlobal) {
        window.modalGlobal.confirm('Eliminar', msg, async () => {
            try {
                const { error } = await c().from('multas').delete().eq('id', id);
                if (error) throw new Error(error.message);
                window.modalGlobal.success('Eliminada', 'Multa eliminada');
                cargarMultas();
            } catch (err) { window.modalGlobal.error('Error', err.message); }
        }, 'Eliminar', 'Cancelar');
    } else {
        if (confirm(msg)) {
            (async () => {
                const { error } = await c().from('multas').delete().eq('id', id);
                if (error) { alert('Error: ' + error.message); return; }
                alert('Eliminada');
                cargarMultas();
            })();
        }
    }
}

// ============================================
// RENDERIZADO
// ============================================
function renderKpis() {
    const pend = State.multas.filter(m => m.estado === 'pendiente');
    const pag = State.multas.filter(m => m.estado === 'pagada');
    const exon = State.multas.filter(m => m.estado === 'exonerada');
    const totalPend = pend.reduce((s, m) => s + parseFloat(m.monto || 0), 0);
    const totalPag = pag.reduce((s, m) => s + parseFloat(m.monto || 0), 0);

    setText('kpiPendCount', pend.length);
    setText('kpiPendMonto', money(totalPend));
    setText('kpiPagadas', money(totalPag));
    setText('kpiPagadasCount', pag.length);
    setText('kpiExoneradas', exon.length);

    setText('countTodos', State.multas.length);
    setText('countPendientes', pend.length);
    setText('countPag', pag.length);
}

function renderFiltros() {
    const tipos = [...new Set(State.multas.map(m => m.tipo_multa))];
    const tipoSelect = $('filterTipo');
    if (tipoSelect) {
        tipoSelect.innerHTML = `<option value="todas">Todos los tipos</option>${tipos.map(t => `<option value="${t}">${t}</option>`).join('')}`;
    }
}

function renderTabla() {
    const tbody = $('tbodyMultas');
    if (!tbody) return;

    let filtradas = State.multas;
    if (State.filter !== 'todas') filtradas = filtradas.filter(m => m.estado === State.filter);
    if (State.search) {
        filtradas = filtradas.filter(m => {
            const socio = getSocio(m.usuario_id);
            const nombre = socio ? `${socio.nombres} ${socio.apellidos}`.toLowerCase() : '';
            return nombre.includes(State.search) || m.tipo_multa.toLowerCase().includes(State.search);
        });
    }

    if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <div style="font-size: 2rem; margin-bottom: 8px;">📭</div>
            <div style="font-weight: 600;">No hay multas</div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = filtradas.map(m => {
        const socio = getSocio(m.usuario_id);
        const nombre = socio ? `${socio.nombres} ${socio.apellidos}` : '—';
        const dni = socio?.dni || '—';
        const adminNombre = getAdminName(m.aplicada_por);
        const cls = m.estado === 'pagada' ? 'status-pagado' : m.estado === 'exonerada' ? 'status-exonerada' : 'status-pendiente';

        return `<tr>
            <td><div style="font-weight: 600;">${nombre}</div><div style="font-size: 0.75rem; color: var(--text-muted);">DNI: ${dni}</div></td>
            <td><span class="badge badge-tipo">${m.tipo_multa}</span></td>
            <td><strong>${money(m.monto)}</strong></td>
            <td>${m.fecha_multa ? new Date(m.fecha_multa).toLocaleDateString('es-PE') : '—'}</td>
            <td><div style="font-size: 0.82rem;">👤 ${adminNombre}</div><div style="font-size: 0.72rem; color: var(--text-muted);">${m.hora_registro || ''}</div></td>
            <td><span class="status-badge ${cls}">${m.estado.toUpperCase()}</span></td>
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

console.log('✅ [MULTAS] Script cargado');