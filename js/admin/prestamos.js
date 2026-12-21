// ============================================
// MÓDULO DE PRÉSTAMOS — V6 (Event Delegation)
// ============================================

// Estado global
const State = {
    socios: [],
    prestamos: [],
    pagos: [],
    currentUser: null,
    cicloActivo: null,
    adminCache: {},
    filter: 'todos',
    search: ''
};

// Helpers ultra-seguros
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

// ============================================
// PASO 1: INICIALIZACIÓN (NO BLOQUEANTE)
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 [PRESTAMOS] DOM cargado');
    
    // Registrar eventos PRIMERO (antes de cargar datos)
    registrarEventos();
    console.log('✅ [PRESTAMOS] Eventos registrados');
    
    // Cargar sesión y datos DESPUÉS (no bloquea botones)
    iniciarModulo();
});

async function iniciarModulo() {
    try {
        // 1. Verificar sesión desde localStorage
        const stored = localStorage.getItem('currentUser');
        if (!stored) {
            console.warn('[PRESTAMOS] Sin sesión, redirigiendo...');
            window.location.href = '../index.html';
            return;
        }
        const user = JSON.parse(stored);
        State.currentUser = user;
        console.log('✅ [PRESTAMOS] Sesión:', user.nombres);
        
        // 2. Actualizar header con nombre del admin
        await cargarNombreAdmin();
        
        // 3. Cargar datos
        await cargarCiclo();
        await cargarDatos();

        console.log('✅ [PRESTAMOS] Módulo iniciado');
    } catch (e) {
        console.error('❌ [PRESTAMOS] Error en inicialización:', e.message);
    }
}

async function cargarNombreAdmin() {
    try {
        if (!State.currentUser) return;
        const { data } = await window.bcClient
            .from('usuarios')
            .select('nombres, apellidos')
            .eq('id', State.currentUser.id)
            .maybeSingle();
        
        if (data) {
            setText('adminNombre', `${data.nombres} ${data.apellidos}`);
            setText('adminRol', 'ADMIN');
            console.log('✅ [PRESTAMOS] Admin:', data.nombres);
        }
    } catch (e) {
        console.warn('[PRESTAMOS] No se pudo cargar nombre admin:', e.message);
    }
}

async function cargarCiclo() {
    try {
        const { data } = await window.bcClient
            .from('ciclos')
            .select('*')
            .eq('estado', 'activo')
            .maybeSingle();
        State.cicloActivo = data;
    } catch (e) {
        console.warn('[PRESTAMOS] No se pudo cargar ciclo:', e.message);
    }
}

async function cargarDatos() {
    try {
        console.log('[PRESTAMOS] Cargando datos...');
        
        // Socios
        const { data: socios } = await window.bcClient
            .from('usuarios')
            .select('*')
            .eq('rol', 'socio')
            .order('nombres');
        State.socios = socios || [];
        console.log(`✅ [PRESTAMOS] Socios: ${State.socios.length}`);
        
        // Préstamos
        const { data: prestamos } = await window.bcClient
            .from('prestamos')
            .select('*')
            .order('created_at', { ascending: false });
        State.prestamos = prestamos || [];
        console.log(`✅ [PRESTAMOS] Préstamos: ${State.prestamos.length}`);
        
        // Pagos
        const { data: pagos } = await window.bcClient
            .from('pagos_prestamo')
            .select('*')
            .order('fecha_pago', { ascending: false });
        State.pagos = pagos || [];
        console.log(`✅ [PRESTAMOS] Pagos: ${State.pagos.length}`);
        
        // Precargar admins
        await preloadAdmins([
            ...State.prestamos.map(p => p.aprobado_por),
            ...State.pagos.map(p => p.registrado_por)
        ]);
        
        // Renderizar
        renderKpis();
        renderTabla();
        
        console.log('✅ [PRESTAMOS] Datos renderizados');
    } catch (e) {
        console.error('❌ [PRESTAMOS] Error cargando datos:', e);
    }
}

async function preloadAdmins(ids) {
    try {
        const validIds = [...new Set(ids || [])].filter(id => id && !State.adminCache[id]);
        if (validIds.length === 0) return;
        
        const { data } = await window.bcClient
            .from('usuarios')
            .select('id, nombres, apellidos')
            .in('id', validIds);
        
        if (data) {
            data.forEach(u => {
                State.adminCache[u.id] = `${u.nombres} ${u.apellidos}`;
            });
        }
    } catch (e) {
        console.warn('[PRESTAMOS] Error cargando admins:', e);
    }
}

function getAdminName(id) {
    if (!id) return 'Sistema';
    return State.adminCache[id] || 'Administrador';
}

function getSocio(id) {
    return State.socios.find(s => s.id === id);
}

function nombreSocio(id) {
    const s = getSocio(id);
    return s ? `${s.nombres} ${s.apellidos}` : '—';
}

// ============================================
// PASO 2: EVENTOS (Se registran SIEMPRE)
// ============================================
function registrarEventos() {
    console.log('[PRESTAMOS] Registrando eventos...');
    
    // === DELEGACIÓN DE EVENTOS (funciona aunque el DOM cambie) ===
    document.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        
        const action = target.dataset.action;
        const id = target.dataset.id;
        
        console.log(`[PRESTAMOS] Click en: ${action}`, id);
        
        switch (action) {
            case 'nuevo-prestamo':
                abrirModalPrestamo();
                break;
            case 'registrar-pago':
                abrirModalPago();
                break;
            case 'ver-detalle':
                verDetalle(id);
                break;
            case 'abrir-pago':
                abrirModalPago(id);
                break;
            case 'eliminar':
                eliminarPrestamo(id);
                break;
            case 'cerrar-modal':
                cerrarModal(target.dataset.modal);
                break;
            case 'guardar-prestamo':
                guardarPrestamo();
                break;
            case 'guardar-pago':
                guardarPago();
                break;
        }
    });
    
    // === BÚSQUEDA ===
    const searchInput = $('searchPrestamos');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            State.search = e.target.value.toLowerCase();
            renderTabla();
        });
    }
    
    // === FILTROS (pills) ===
    document.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        
        const filter = pill.dataset.filter;
        if (!filter) return;
        
        // Actualizar UI
        document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        
        State.filter = filter;
        renderTabla();
    });
    
    // === CALCULAR RESUMEN EN TIEMPO REAL ===
    ['prestamoMonto', 'prestamoTasa', 'prestamoPlazo'].forEach(id => {
        const el = $(id);
        if (el) {
            el.addEventListener('input', calcularResumen);
        }
    });
    
    // === MÉTODO DE PAGO (mostrar/ocultar operación) ===
    const metodoSelect = $('pagoMetodo');
    if (metodoSelect) {
        metodoSelect.addEventListener('change', (e) => {
            const grupoOp = $('pagoGrupoOp');
            const inputOp = $('pagoOperacion');
            if (grupoOp) grupoOp.style.display = e.target.value === 'Efectivo' ? 'none' : 'block';
            if (inputOp) inputOp.required = e.target.value !== 'Efectivo';
        });
    }
    
    console.log('✅ [PRESTAMOS] Eventos registrados');
}

// ============================================
// PASO 3: FUNCIONES DE MODAL
// ============================================
function abrirModalPrestamo() {
    console.log('[PRESTAMOS] Abriendo modal nuevo préstamo');
    const modal = $('modalPrestamo');
    if (!modal) {
        console.error('[PRESTAMOS] modalPrestamo no encontrado');
        return;
    }
    
    // Cargar socios en select
    const select = $('prestamoSocio');
    if (select) {
        select.innerHTML = `
            <option value="">— Seleccionar Socio —</option>
            ${State.socios.map(s => `
                <option value="${s.id}">${s.nombres} ${s.apellidos} (DNI: ${s.dni})</option>
            `).join('')}
        `;
    }
    
    // Resetear formulario
    setVal('prestamoMonto', '');
    setVal('prestamoTasa', '10');
    setVal('prestamoPlazo', '4');
    setVal('prestamoAval', '');
    setVal('prestamoObservaciones', '');
    
    calcularResumen();
    modal.classList.add('active');
}

function abrirModalPago(prestamoId) {
    console.log('[PRESTAMOS] Abriendo modal pago', prestamoId);
    const modal = $('modalPago');
    if (!modal) return;
    
    const select = $('pagoPrestamo');
    if (select) {
        const activos = State.prestamos.filter(p => p.estado !== 'pagado');
        select.innerHTML = `
            <option value="">— Seleccionar Préstamo —</option>
            ${activos.map(p => {
                const s = getSocio(p.usuario_id);
                return `<option value="${p.id}" ${p.id === prestamoId ? 'selected' : ''}>
                    ${s ? s.nombres + ' ' + s.apellidos : '—'} - Saldo: ${money(p.saldo_pendiente)}
                </option>`;
            }).join('')}
        `;
    }
    
    setVal('pagoCapital', '0');
    setVal('pagoInteres', '0');
    setVal('pagoComision', '0');
    setVal('pagoMetodo', 'Efectivo');
    setVal('pagoOperacion', '');
    
    const grupoOp = $('pagoGrupoOp');
    if (grupoOp) grupoOp.style.display = 'none';
    
    modal.classList.add('active');
}

function cerrarModal(modalId) {
    const modal = $(modalId);
    if (modal) modal.classList.remove('active');
}

function calcularResumen() {
    const monto = parseFloat($('prestamoMonto')?.value) || 0;
    const tasa = parseFloat($('prestamoTasa')?.value) || 0;
    const plazo = parseInt($('prestamoPlazo')?.value) || 0;
    
    const container = $('resumenPrestamo');
    
    if (monto > 0 && tasa > 0 && plazo > 0) {
        const interes = r2(monto * (tasa / 100));
        const total = r2(monto + interes);
        const cuota = r2(total / plazo);
        const vencimiento = new Date(Date.now() + plazo * 7 * 24 * 60 * 60 * 1000);
        
        setText('resInteres', money(interes));
        setText('resTotal', money(total));
        setText('resCuota', money(cuota));
        setText('resVence', vencimiento.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }));
        
        if (container) container.style.display = 'block';
    } else {
        if (container) container.style.display = 'none';
    }
}

// ============================================
// PASO 4: GUARDAR DATOS
// ============================================
async function guardarPrestamo() {
    const btn = $('savePrestamoBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Desembolsando...'; }
    
    try {
        const socioId = $('prestamoSocio').value;
        const monto = r2(parseFloat($('prestamoMonto').value) || 0);
        const tasa = parseFloat($('prestamoTasa').value) || 0;
        const plazo = parseInt($('prestamoPlazo').value) || 0;
        const aval = $('prestamoAval')?.value || '';
        const obs = $('prestamoObservaciones')?.value || '';
        
        if (!socioId) throw new Error('Selecciona un socio');
        if (monto <= 0) throw new Error('El monto debe ser mayor a 0');
        if (tasa <= 0) throw new Error('La tasa debe ser mayor a 0');
        if (plazo <= 0) throw new Error('El plazo debe ser mayor a 0');
        
        const interes = r2(monto * (tasa / 100));
        const total = r2(monto + interes);
        const cuota = r2(total / plazo);
        const ahora = new Date();
        const vencimiento = new Date(ahora.getTime() + plazo * 7 * 24 * 60 * 60 * 1000);
        
        const { data, error } = await window.bcClient
            .from('prestamos')
            .insert([{
                usuario_id: socioId,
                monto_solicitado: monto,
                monto_total: total,
                monto_interes: interes,
                tasa_interes: tasa,
                plazo_semanas: plazo,
                cuota_semanal: cuota,
                saldo_pendiente: total,
                capital_pagado: 0,
                interes_pagado: 0,
                estado: 'activo',
                fecha_aprobacion: ahora.toISOString(),
                hora_registro: ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
                fecha_vencimiento: vencimiento.toISOString().split('T')[0],
                aprobado_por: State.currentUser.id,
                ciclo_id: State.cicloActivo?.id || null,
                aval: aval || null,
                observaciones: obs || null
            }])
            .select()
            .single();
        
        if (error) throw new Error(error.message);
        
        const socio = getSocio(socioId);
        const msg = `👤 ${socio.nombres} ${socio.apellidos}\n💵 Total: ${money(total)}\n📅 Cuota: ${money(cuota)}`;
        
        if (window.modalGlobal) {
            window.modalGlobal.success('Préstamo Desembolsado', msg, () => {
                cerrarModal('modalPrestamo');
                cargarDatos();
            });
        } else {
            alert(msg);
            cerrarModal('modalPrestamo');
            cargarDatos();
        }
    } catch (err) {
        console.error('[PRESTAMOS] Error guardando:', err);
        if (window.modalGlobal) {
            window.modalGlobal.error('Error al Desembolsar', err.message);
        } else {
            alert('Error: ' + err.message);
        }
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Desembolsar'; }
    }
}

async function guardarPago() {
    const btn = $('savePagoBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando...'; }
    
    try {
        const prestamoId = $('pagoPrestamo').value;
        const capital = r2(parseFloat($('pagoCapital').value) || 0);
        const interes = r2(parseFloat($('pagoInteres').value) || 0);
        const comision = r2(parseFloat($('pagoComision').value) || 0);
        const metodo = $('pagoMetodo').value;
        const numOp = $('pagoOperacion')?.value || '';
        
        if (!prestamoId) throw new Error('Selecciona un préstamo');
        if (capital <= 0 && interes <= 0) throw new Error('Ingresa al menos capital o interés');
        
        const totalPago = r2(capital + interes + comision);
        const p = State.prestamos.find(x => x.id === prestamoId);
        if (!p) throw new Error('Préstamo no encontrado');
        
        if (totalPago > parseFloat(p.saldo_pendiente)) {
            throw new Error(`El pago (${money(totalPago)}) excede el saldo (${money(p.saldo_pendiente)})`);
        }
        
        const ahora = new Date();
        
        // Insertar pago
        const { error: pagoError } = await window.bcClient
            .from('pagos_prestamo')
            .insert([{
                prestamo_id: prestamoId,
                usuario_id: p.usuario_id,
                monto_capital: capital,
                monto_interes: interes,
                comision: comision,
                monto_total: totalPago,
                metodo_pago: metodo.toLowerCase(),
                numero_operacion: numOp || null,
                fecha_pago: ahora.toISOString(),
                hora_registro: ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
                registrado_por: State.currentUser.id
            }]);
        
        if (pagoError) throw new Error(pagoError.message);
        
        // Actualizar préstamo
        const nuevoSaldo = Math.max(0, r2(parseFloat(p.saldo_pendiente) - totalPago));
        const pagado = nuevoSaldo <= 0;
        
        const { error: updateError } = await window.bcClient
            .from('prestamos')
            .update({
                capital_pagado: r2(parseFloat(p.capital_pagado || 0) + capital),
                interes_pagado: r2(parseFloat(p.interes_pagado || 0) + interes),
                saldo_pendiente: nuevoSaldo,
                estado: pagado ? 'pagado' : p.estado
            })
            .eq('id', prestamoId);
        
        if (updateError) throw new Error(updateError.message);
        
        const msg = pagado ? '🎉 Préstamo Liquidado' : 'Pago Registrado';
        const detalle = `💳 Pago: ${money(totalPago)}\n📉 Nuevo saldo: ${money(nuevoSaldo)}`;
        
        if (window.modalGlobal) {
            window.modalGlobal.success(msg, detalle, () => {
                cerrarModal('modalPago');
                cargarDatos();
            });
        } else {
            alert(`${msg}\n${detalle}`);
            cerrarModal('modalPago');
            cargarDatos();
        }
    } catch (err) {
        console.error('[PRESTAMOS] Error guardando pago:', err);
        if (window.modalGlobal) {
            window.modalGlobal.error('Error al Registrar Pago', err.message);
        } else {
            alert('Error: ' + err.message);
        }
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Registrar Pago'; }
    }
}

// ============================================
// PASO 5: VER DETALLE Y ELIMINAR
// ============================================
function verDetalle(id) {
    const p = State.prestamos.find(x => x.id === id);
    if (!p) return;
    
    const s = getSocio(p.usuario_id);
    const pagos = State.pagos.filter(d => d.prestamo_id === id);
    const adminNombre = getAdminName(p.aprobado_por);
    
    const progreso = p.monto_total > 0 
        ? Math.round(((parseFloat(p.monto_total) - parseFloat(p.saldo_pendiente)) / parseFloat(p.monto_total)) * 100) 
        : 0;
    
    let semanaInfo = '—';
    if (p.fecha_aprobacion) {
        const dia = new Date(p.fecha_aprobacion).getDate();
        semanaInfo = `Semana ${Math.ceil(dia / 7)} del mes`;
    }
    
    const fechaFormateada = p.fecha_aprobacion 
        ? new Date(p.fecha_aprobacion).toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
        : '—';
    
    const cls = p.estado === 'moratorio' ? 'status-moratorio' 
              : p.estado === 'pagado' ? 'status-pagado' 
              : 'status-activo';
    
    const body = $('detallePrestamoBody');
    if (body) {
        body.innerHTML = `
            <div class="loan-head">
                <div>
                    <div class="loan-head-name">${s ? s.nombres + ' ' + s.apellidos : '—'}</div>
                    <div class="loan-head-sub">DNI: ${s ? s.dni : '—'}</div>
                </div>
                <span class="status-badge ${cls}">${p.estado.toUpperCase()}</span>
            </div>
            <div class="detalle-grid" style="margin-top: 20px;">
                <div class="detalle-item"><div class="detalle-label">👤 Aprobado por</div><div class="detalle-value">${adminNombre}</div></div>
                <div class="detalle-item"><div class="detalle-label">📅 Fecha</div><div class="detalle-value">${fechaFormateada}</div></div>
                <div class="detalle-item"><div class="detalle-label">🕐 Hora</div><div class="detalle-value">${p.hora_registro || '—'}</div></div>
                <div class="detalle-item"><div class="detalle-label">📆 Semana</div><div class="detalle-value">${semanaInfo}</div></div>
            </div>
            <div class="detalle-grid">
                <div class="detalle-item"><div class="detalle-label">Monto</div><div class="detalle-value">${money(p.monto_solicitado || p.monto_total)}</div></div>
                <div class="detalle-item"><div class="detalle-label">Tasa</div><div class="detalle-value">${p.tasa_interes}%</div></div>
                <div class="detalle-item"><div class="detalle-label">Plazo</div><div class="detalle-value">${p.plazo_semanas} sem</div></div>
                <div class="detalle-item"><div class="detalle-label">Cuota</div><div class="detalle-value">${money(p.cuota_semanal)}</div></div>
                <div class="detalle-item"><div class="detalle-label">Total</div><div class="detalle-value">${money(p.monto_total)}</div></div>
                <div class="detalle-item"><div class="detalle-label">Saldo</div><div class="detalle-value">${money(p.saldo_pendiente)}</div></div>
            </div>
            <div style="margin: 20px 0;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="font-size: 0.82rem; color: var(--text-muted);">Progreso</span>
                    <span style="font-size: 0.82rem; font-weight: 700;">${progreso}%</span>
                </div>
                <div style="background: var(--border); border-radius: 8px; height: 10px; overflow: hidden;">
                    <div style="width: ${progreso}%; height: 100%; background: linear-gradient(90deg, #10b981, #34d399); border-radius: 8px;"></div>
                </div>
            </div>
            <h4 style="margin: 20px 0 10px;">💳 Pagos (${pagos.length})</h4>
            ${pagos.length === 0 
                ? '<p style="color: var(--text-muted);">Sin pagos registrados</p>'
                : `<table class="data-table"><thead><tr><th>Fecha</th><th>Capital</th><th>Interés</th><th>Total</th><th>Método</th></tr></thead><tbody>
                    ${pagos.map(x => `<tr><td>${new Date(x.fecha_pago).toLocaleDateString('es-PE')}</td><td>${money(x.monto_capital)}</td><td>${money(x.monto_interes)}</td><td><strong>${money(x.monto_total)}</strong></td><td>${x.metodo_pago || 'Efectivo'}</td></tr>`).join('')}
                   </tbody></table>`
            }
            ${p.aval ? `<div style="margin-top: 16px; padding: 12px; background: var(--bg-page); border-radius: 8px; border-left: 3px solid #f59e0b;"><strong>🛡️ Aval:</strong> ${p.aval}</div>` : ''}
        `;
    }
    
    const modal = $('modalDetallePrestamo');
    if (modal) modal.classList.add('active');
}

async function eliminarPrestamo(id) {
    const p = State.prestamos.find(x => x.id === id);
    if (!p) return;
    
    const msg = `¿Eliminar préstamo de ${nombreSocio(p.usuario_id)} por ${money(p.monto_total)}?`;
    
    if (window.modalGlobal) {
        window.modalGlobal.confirm('Eliminar', msg, async () => {
            try {
                const { error } = await window.bcClient.from('prestamos').delete().eq('id', id);
                if (error) throw new Error(error.message);
                window.modalGlobal.success('Eliminado', 'Préstamo eliminado');
                cargarDatos();
            } catch (err) {
                window.modalGlobal.error('Error', err.message);
            }
        }, 'Eliminar', 'Cancelar');
    } else {
        if (confirm(msg)) {
            const { error } = await window.bcClient.from('prestamos').delete().eq('id', id);
            if (error) { alert('Error: ' + error.message); return; }
            alert('Eliminado');
            cargarDatos();
        }
    }
}

// ============================================
// PASO 6: RENDERIZADO
// ============================================
function renderKpis() {
    const activos = State.prestamos.filter(p => p.estado === 'activo');
    const moratorios = State.prestamos.filter(p => p.estado === 'moratorio');
    const pagados = State.prestamos.filter(p => p.estado === 'pagado');
    const totalPrestado = State.prestamos.filter(p => p.estado !== 'pagado').reduce((s, p) => s + parseFloat(p.saldo_pendiente || 0), 0);
    const totalInteres = State.prestamos.reduce((s, p) => s + parseFloat(p.monto_interes || 0), 0);
    
    setText('kpiActivos', activos.length);
    setText('kpiMoratorios', moratorios.length);
    setText('kpiPagados', pagados.length);
    setText('kpiPrestado', money(totalPrestado));
    setText('kpiInteres', money(totalInteres));
    
    // Actualizar contadores de pills
    setText('countTodos', State.prestamos.length);
    setText('countActivos', activos.length);
    setText('countMorosos', moratorios.length);
    setText('countPagados', pagados.length);
}

function renderTabla() {
    const tbody = $('tbodyPrestamos');
    if (!tbody) return;
    
    let filtrados = State.prestamos;
    
    if (State.filter !== 'todos') {
        filtrados = filtrados.filter(p => p.estado === State.filter);
    }
    
    if (State.search) {
        filtrados = filtrados.filter(p => {
            const nombre = nombreSocio(p.usuario_id).toLowerCase();
            return nombre.includes(State.search);
        });
    }
    
    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <div style="font-size: 2rem; margin-bottom: 8px;">📭</div>
            <div style="font-weight: 600;">No hay préstamos</div>
        </td></tr>`;
        return;
    }
    
    tbody.innerHTML = filtrados.map(p => {
        const socio = getSocio(p.usuario_id);
        const nombre = socio ? `${socio.nombres} ${socio.apellidos}` : '—';
        const dni = socio?.dni || '—';
        const adminNombre = getAdminName(p.aprobado_por);
        const progreso = p.monto_total > 0 ? Math.round(((parseFloat(p.monto_total) - parseFloat(p.saldo_pendiente)) / parseFloat(p.monto_total)) * 100) : 0;
        const cls = p.estado === 'moratorio' ? 'status-moratorio' : p.estado === 'pagado' ? 'status-pagado' : 'status-activo';
        
        return `<tr>
            <td><div style="font-weight: 600;">${nombre}</div><div style="font-size: 0.75rem; color: var(--text-muted);">DNI: ${dni}</div></td>
            <td><div style="font-weight: 700;">${money(p.monto_solicitado || p.monto_total)}</div><div style="font-size: 0.72rem; color: var(--text-muted);">Tasa: ${p.tasa_interes}%</div></td>
            <td><div>${money(p.cuota_semanal)}</div><div style="font-size: 0.72rem; color: var(--text-muted);">${p.plazo_semanas} sem</div></td>
            <td><div style="font-weight: 600; color: ${p.saldo_pendiente > 0 ? 'var(--danger)' : 'var(--success)'};">${money(p.saldo_pendiente)}</div><div style="font-size: 0.72rem; color: var(--text-muted);">${progreso}% pagado</div></td>
            <td><div style="font-size: 0.82rem;">👤 ${adminNombre}</div><div style="font-size: 0.72rem; color: var(--text-muted);">${p.fecha_aprobacion ? new Date(p.fecha_aprobacion).toLocaleDateString('es-PE') : '—'}</div></td>
            <td><span class="status-badge ${cls}">${p.estado.toUpperCase()}</span></td>
            <td><div class="action-btns">
                <button class="action-btn view" data-action="ver-detalle" data-id="${p.id}" title="Detalle">👁️</button>
                ${p.estado !== 'pagado' ? `<button class="action-btn pay" data-action="abrir-pago" data-id="${p.id}" title="Pago">💵</button>` : ''}
                <button class="action-btn delete" data-action="eliminar" data-id="${p.id}" title="Eliminar">🗑️</button>
            </div></td>
        </tr>`;
    }).join('');
}

// ============================================
// EXPORTAR (para onclick inline si existe)
// ============================================
window.verDetallePrestamo = verDetalle;
window.abrirModalPago = abrirModalPago;
window.eliminarPrestamo = eliminarPrestamo;

console.log('✅ [PRESTAMOS] Script cargado - esperando DOM');
