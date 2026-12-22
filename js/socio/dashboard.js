// ============================================
// NUEVA FUNCIÓN: Cargar Mis Asistencias
// ============================================
async function cargarMisAsistencias() {
    const uid = currentUserData.id; // Asegúrate que esta variable tenga el ID del usuario logueado
    let asist = [];
    
    try {
        // Consultar solo las asistencias de ESTE usuario
        const { data } = await window.bcClient
            .from('asistencias')
            .select('*')
            .eq('usuario_id', uid)
            .order('fecha', { ascending: false });
            
        asist = data || [];
    } catch (e) {
        console.warn('Error cargando asistencias:', e.message);
    }

    // Actualizar contador
    const cnt = document.getElementById('asistCount');
    if (cnt) cnt.textContent = `${asist.length} día(s)`;

    // Renderizar tabla
    const tb = document.getElementById('tbodyMisAsist');
    if (!tb) return;

    if (!asist.length) {
        tb.innerHTML = '<tr><td colspan="4" class="empty-state">Aún no tienes asistencias registradas este ciclo.</td></tr>';
        return;
    }

    tb.innerHTML = asist.map(a => {
        // Formatear hora a 12h AM/PM
        const d = new Date(a.hora_registro || a.created_at);
        let h = d.getHours();
        const ap = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        const hora = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
        
        // Determinar clase del badge según tardanza
        const badgeClass = a.es_tardanza ? 'status-tardanza' : 'status-pagado-hoy';
        const estadoTexto = a.es_tardanza ? '⏰ Tardanza' : '✅ Puntual';

        return `<tr>
            <td>${new Date(a.fecha).toLocaleDateString('es-PE', { day:'2-digit', month:'short', year:'numeric' })}</td>
            <td>🕐 ${hora}</td>
            <td><span class="status-badge ${badgeClass}">${estadoTexto}</span></td>
            <td>${(a.metodo || 'qr').toUpperCase()}</td>
        </tr>`;
    }).join('');
}

// ============================================
// FUNCIÓN: Cargar Mis Asistencias (Solo del usuario logueado)
// ============================================
async function cargarMisAsistencias() {
    // Verificar que tengamos el ID del usuario
    if (!currentUserData || !currentUserData.id) return;
    
    const uid = currentUserData.id; 
    let asist = [];
    
    try {
        // Consultar SOLO las asistencias de ESTE usuario
        const { data, error } = await window.bcClient
            .from('asistencias')
            .select('*')
            .eq('usuario_id', uid)
            .order('fecha', { ascending: false });
            
        if (error) throw error;
        asist = data || [];
    } catch (e) {
        console.warn('Error cargando asistencias:', e.message);
    }

    // Actualizar contador visual
    const cnt = document.getElementById('asistCount');
    if (cnt) cnt.textContent = `${asist.length} día(s)`;

    // Renderizar tabla
    const tb = document.getElementById('tbodyMisAsist');
    if (!tb) return;

    if (!asist.length) {
        tb.innerHTML = '<tr><td colspan="4" class="empty-state">Aún no tienes asistencias registradas este ciclo.</td></tr>';
        return;
    }

    tb.innerHTML = asist.map(a => {
        // Formatear hora a formato 12h AM/PM
        const d = new Date(a.hora_registro || a.created_at);
        let h = d.getHours();
        const ap = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        const hora = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
        
        // Determinar clase y texto del badge según tardanza
        const badgeClass = a.es_tardanza ? 'status-tardanza' : 'status-pagado-hoy';
        const estadoTexto = a.es_tardanza ? '⏰ Tardanza' : '✅ Puntual';
        const metodo = (a.metodo || 'qr').toUpperCase();

        return `<tr>
            <td>${new Date(a.fecha).toLocaleDateString('es-PE', { day:'2-digit', month:'short', year:'numeric' })}</td>
            <td>🕐 ${hora}</td>
            <td><span class="status-badge ${badgeClass}">${estadoTexto}</span></td>
            <td>${metodo}</td>
        </tr>`;
    }).join('');
}

// ⚠️ IMPORTANTE: Agrega esta línea dentro de tu función de carga inicial
// Ejemplo: dentro de cargarPanelSocio() o al final de DOMContentLoaded
// await cargarMisAsistencias();