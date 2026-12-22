// ============================================
// DASHBOARD ADMIN — Versión Final Estable
// ============================================
let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  window.scrollTo(0, 0);

  // 1. Cliente Supabase (definido PRIMERO para evitar errores)
  const client = window.bcClient;
  if (!client) {
    console.warn('⚠️ bcClient no disponible');
    window.location.href = '../index.html';
    return;
  }

  // 2. Sesión desde localStorage (no desde Supabase Auth)
  const stored = localStorage.getItem('currentUser');
  if (!stored) {
    window.location.href = '../index.html';
    return;
  }

  try {
    currentUser = JSON.parse(stored);
  } catch (e) {
    localStorage.removeItem('currentUser');
    window.location.href = '../index.html';
    return;
  }

  // 3. Verificar rol (sin consultar BD, ya viene en localStorage)
  if (currentUser.rol !== 'admin') {
    window.location.href = '../socio/dashboard.html';
    return;
  }

  console.log('✅ Admin autenticado:', currentUser.nombres);

  // 4. Renderizar UI
  renderUserInfo(currentUser);
  actualizarBienvenida(currentUser);
  inicializarModoOscuro();
  configurarMenuMovil();
  configurarBottomNav();
  configurarPerfil();
  configurarLogout();

  // 5. Cargar datos (con delay para que la UI se pinte primero)
  setTimeout(async () => {
    await cargarMetricas();
    await cargarGraficoFondo();
    await cargarPrestamosVencimiento();
    await cargarSociosRecientes();
  }, 300);
});

// ============================================
// INFO USUARIO
// ============================================
function renderUserInfo(user) {
  const el = document.getElementById('userName');
  if (el) el.textContent = `${user.nombres} ${user.apellidos}`;
  const rol = document.getElementById('userRole');
  if (rol) rol.textContent = (user.cargo || 'Admin').toUpperCase();
  const avatarText = document.getElementById('avatarText');
  const avatarImg = document.getElementById('avatarImg');
  if (avatarText && avatarImg) {
    if (user.foto_url) {
      avatarImg.src = user.foto_url;
      avatarImg.style.display = 'block';
      avatarText.style.display = 'none';
    } else {
      avatarText.textContent = user.nombres.charAt(0).toUpperCase();
      avatarImg.style.display = 'none';
      avatarText.style.display = 'block';
    }
  }
}

// ============================================
// BIENVENIDA
// ============================================
function actualizarBienvenida(user) {
  const el = document.getElementById('welcomeName');
  if (el) el.textContent = user.nombres;
  const hoy = new Date();
  const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const fecha = hoy.toLocaleDateString('es-PE', opciones);
  const fechaEl = document.getElementById('welcomeDate');
  if (fechaEl) fechaEl.textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1);
  const semEl = document.getElementById('welcomeSemana');
  if (semEl) semEl.textContent = `Sem ${Math.ceil(hoy.getDate() / 7)}`;
  const diasHastaLunes = (1 - hoy.getDay() + 7) % 7;
  let texto = '—';
  if (diasHastaLunes === 0) texto = 'Hoy';
  else if (diasHastaLunes === 1) texto = 'Mañana';
  else texto = `${diasHastaLunes} días`;
  const proxEl = document.getElementById('welcomeProximaReunion');
  if (proxEl) proxEl.textContent = texto;
}

// ============================================
// DARK MODE
// ============================================
function inicializarModoOscuro() {
  const toggle = document.getElementById('themeToggle');
  const icon = document.getElementById('themeIcon');
  if (localStorage.getItem('bc_theme') === 'dark') {
    document.body.classList.add('dark-mode');
    if (icon) icon.textContent = '☀️';
  }
  if (toggle) {
    toggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      if (icon) icon.textContent = isDark ? '☀️' : '🌙';
      localStorage.setItem('bc_theme', isDark ? 'dark' : 'light');
    });
  }
}

// ============================================
// MENÚ MÓVIL
// ============================================
function configurarMenuMovil() {
  const toggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('dashSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (toggle && sidebar && overlay) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      overlay.classList.toggle('active');
    });
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }
}

// ============================================
// BOTTOM NAV
// ============================================
function configurarBottomNav() {
  const moreBtn = document.getElementById('bottomMoreBtn');
  const sheet = document.getElementById('bottomSheet');
  const backdrop = document.getElementById('sheetBackdrop');
  if (moreBtn && sheet && backdrop) {
    function close() {
      sheet.classList.remove('active');
      backdrop.classList.remove('active');
    }
    moreBtn.addEventListener('click', () => {
      sheet.classList.add('active');
      backdrop.classList.add('active');
    });
    backdrop.addEventListener('click', close);
    sheet.querySelectorAll('.sheet-item').forEach(item =>
      item.addEventListener('click', close)
    );
  }
}

// ============================================
// LOGOUT
// ============================================
function configurarLogout() {
  const btn = document.getElementById('btnLogout');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (window.modalGlobal) {
      window.modalGlobal.confirm(
        'Cerrar Sesión',
        '¿Estás seguro de que deseas cerrar sesión?',
        () => {
          localStorage.removeItem('currentUser');
          window.location.href = '../index.html';
        },
        'Cerrar Sesión',
        'Cancelar'
      );
    } else {
      if (confirm('¿Cerrar sesión?')) {
        localStorage.removeItem('currentUser');
        window.location.href = '../index.html';
      }
    }
  });
}

// ============================================
// PERFIL
// ============================================
function configurarPerfil() {
  const modal = document.getElementById('profileModal');
  const btn = document.getElementById('userProfileBtn');
  const closeBtn = document.getElementById('closeProfileModal');
  if (btn && modal) {
    btn.addEventListener('click', () => {
      cargarDatosEnFormulario();
      modal.classList.add('active');
    });
  }
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => modal.classList.remove('active'));
  }
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const tab = document.getElementById(`tab-${btn.dataset.tab}`);
      if (tab) tab.classList.add('active');
    });
  });

  const saveBtn = document.getElementById('saveProfileBtn');
  if (saveBtn) saveBtn.addEventListener('click', guardarDatosPerfil);

  const passBtn = document.getElementById('changePasswordBtn');
  if (passBtn) passBtn.addEventListener('click', cambiarPassword);

  const uploadBtn = document.getElementById('uploadPhotoBtn');
  const photoInput = document.getElementById('photoInput');
  if (uploadBtn && photoInput) {
    uploadBtn.addEventListener('click', () => photoInput.click());
  }
  if (photoInput) {
    photoInput.addEventListener('change', subirFotoPerfil);
  }
}

function cargarDatosEnFormulario() {
  if (!currentUser) return;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  set('profileNombres', currentUser.nombres);
  set('profileApellidos', currentUser.apellidos);
  set('profileCelular', currentUser.celular);
  set('profileDireccion', currentUser.direccion);
  const photoInitial = document.getElementById('photoInitial');
  const photoImg = document.getElementById('photoImg');
  if (photoInitial && photoImg) {
    if (currentUser.foto_url) {
      photoImg.src = currentUser.foto_url;
      photoImg.style.display = 'block';
      photoInitial.style.display = 'none';
    } else {
      photoInitial.textContent = currentUser.nombres.charAt(0).toUpperCase();
      photoImg.style.display = 'none';
      photoInitial.style.display = 'block';
    }
  }
}

async function guardarDatosPerfil() {
  const btn = document.getElementById('saveProfileBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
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
    Object.assign(currentUser, updates);
    renderUserInfo(currentUser);
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    if (window.modalGlobal) {
      window.modalGlobal.success('Perfil Actualizado', 'Tus datos se han guardado correctamente.');
    } else {
      alert('✅ Perfil actualizado');
    }
  } catch (err) {
    if (window.modalGlobal) {
      window.modalGlobal.error('Error al Guardar', err.message);
    } else {
      alert('❌ ' + err.message);
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Guardar Cambios'; }
  }
}

async function cambiarPassword() {
  const btn = document.getElementById('changePasswordBtn');
  const nueva = document.getElementById('newPassword').value;
  const confirmar = document.getElementById('confirmPassword').value;
  if (nueva.length < 8) {
    if (window.modalGlobal) window.modalGlobal.error('Contraseña Inválida', 'Mínimo 8 caracteres');
    else alert('La contraseña debe tener al menos 8 caracteres');
    return;
  }
  if (nueva !== confirmar) {
    if (window.modalGlobal) window.modalGlobal.error('Error', 'Las contraseñas no coinciden');
    else alert('Las contraseñas no coinciden');
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Cambiando...'; }
  try {
    // Actualizar directamente en la tabla usuarios (no usa Supabase Auth)
    const { error } = await window.bcClient.from('usuarios').update({ contrasena: nueva }).eq('id', currentUser.id);
    if (error) throw error;
    if (window.modalGlobal) {
      window.modalGlobal.success('Contraseña Cambiada', 'Actualizada correctamente');
    } else {
      alert('✅ Contraseña actualizada');
    }
    document.getElementById('currentPassword').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';
  } catch (err) {
    if (window.modalGlobal) window.modalGlobal.error('Error', err.message);
    else alert('❌ ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Cambiar Contraseña'; }
  }
}

async function subirFotoPerfil(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    if (window.modalGlobal) window.modalGlobal.error('Archivo Muy Grande', 'Máximo 2MB');
    else alert('La imagen no debe superar 2MB');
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
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    if (window.modalGlobal) window.modalGlobal.success('Foto Actualizada', 'Correctamente');
    else alert('✅ Foto actualizada');
  } catch (err) {
    if (window.modalGlobal) window.modalGlobal.error('Error al Subir', err.message);
    else alert('❌ ' + err.message);
  }
}

// ============================================
// MÉTRICAS
// ============================================
async function cargarMetricas() {
  const client = window.bcClient;
  if (!client) return;
  try {
    const { data: ciclo } = await client.from('ciclos').select('*').eq('estado', 'activo').maybeSingle();
    if (ciclo) {
      const el = document.getElementById('welcomeCiclo');
      if (el) el.textContent = ciclo.nombre;
    }

    const { data: ahorros } = await client.from('ahorros').select('monto');
    const totalAhorros = (ahorros || []).reduce((s, a) => s + parseFloat(a.monto || 0), 0);

    const { data: prestamos } = await client.from('prestamos').select('saldo_pendiente, estado');
    const totalPrestado = (prestamos || []).filter(p => p.estado !== 'pagado').reduce((s, p) => s + parseFloat(p.saldo_pendiente || 0), 0);

    const { data: multas } = await client.from('multas').select('monto, estado');
    const totalMultas = (multas || []).filter(m => m.estado === 'pendiente').reduce((s, m) => s + parseFloat(m.monto || 0), 0);
    const totalMultasPagadas = (multas || []).filter(m => m.estado === 'pagada').reduce((s, m) => s + parseFloat(m.monto || 0), 0);

    const { data: morosos } = await client.from('prestamos').select('usuario_id').eq('estado', 'moratorio');
    const countMorosos = new Set((morosos || []).map(p => p.usuario_id)).size;

    const fondoCaja = totalAhorros + totalMultasPagadas - totalPrestado;

    animarContador('metricCaja', fondoCaja, true);
    animarContador('metricPrestado', totalPrestado, true);
    animarContador('metricMultas', totalMultas, true);
    animarContador('metricMorosos', countMorosos, false);

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('metricPrestadosCount', (prestamos || []).length);
    setText('metricMultasCount', (multas || []).filter(m => m.estado === 'pendiente').length);
    setText('badgePrestamos', (prestamos || []).filter(p => p.estado === 'activo').length);
    setText('badgeMultas', (multas || []).filter(m => m.estado === 'pendiente').length);
  } catch (err) {
    console.warn('Métricas:', err.message);
  }
}

function animarContador(id, target, isCurrency) {
  const el = document.getElementById(id);
  if (!el) return;
  const duration = 1200;
  const start = performance.now();
  function update(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = target * eased;
    if (isCurrency) {
      el.textContent = `S/ ${current.toFixed(2)}`;
    } else {
      el.textContent = Math.round(current);
    }
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

// ============================================
// GRÁFICO FONDO
// ============================================
async function cargarGraficoFondo() {
  const client = window.bcClient;
  const ctx = document.getElementById('chartFondo');
  if (!ctx || typeof Chart === 'undefined') return;
  try {
    const { data: ahorros } = await client.from('ahorros').select('monto, semana_numero').order('semana_numero');
    const semanas = {};
    (ahorros || []).forEach(a => {
      const s = a.semana_numero || 1;
      semanas[s] = (semanas[s] || 0) + parseFloat(a.monto || 0);
    });
    const labels = Object.keys(semanas).sort((a, b) => a - b).map(s => `Sem ${s}`);
    const values = Object.keys(semanas).sort((a, b) => a - b).map(s => semanas[s]);
    if (labels.length === 0) {
      labels.push('Sem 1', 'Sem 2', 'Sem 3', 'Sem 4');
      values.push(0, 0, 0, 0);
    }
    const isDark = document.body.classList.contains('dark-mode');
    const gridColor = isDark ? 'rgba(148,163,184,0.1)' : '#f1f5f9';
    const textColor = isDark ? '#94a3b8' : '#64748b';
    new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Ahorros Acumulados (S/)',
          data: values,
          borderColor: '#d946ef',
          backgroundColor: 'rgba(217,70,239,0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#6d28d9',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { color: textColor, callback: v => 'S/ ' + v.toLocaleString() },
            grid: { color: gridColor }
          },
          x: { ticks: { color: textColor }, grid: { display: false } }
        }
      }
    });
  } catch (err) {
    console.warn('Gráfico:', err.message);
  }
}

// ============================================
// PRÉSTAMOS POR VENCER
// ============================================
async function cargarPrestamosVencimiento() {
  const client = window.bcClient;
  const tbody = document.getElementById('tablaPrestamosVencimiento');
  if (!tbody) return;
  try {
    const hoy = new Date();
    const en7dias = new Date(hoy.getTime() + 7 * 86400000);
    const { data: prestamos } = await client.from('prestamos')
      .select('id, monto_total, tasa_interes, fecha_vencimiento, usuarios(nombres, apellidos, dni)')
      .eq('estado', 'activo')
      .lte('fecha_vencimiento', en7dias.toISOString().split('T')[0]);
    if (!prestamos || prestamos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-muted)">Sin préstamos por vencer</td></tr>';
      return;
    }
    tbody.innerHTML = prestamos.map(p => {
      const dias = Math.ceil((new Date(p.fecha_vencimiento) - hoy) / 86400000);
      const cls = dias <= 2 ? 'status-moratorio' : 'status-pendiente';
      const txt = dias <= 0 ? 'VENCIDO' : `${dias} días`;
      return `<tr>
        <td><strong>${p.usuarios?.nombres || 'N/A'} ${p.usuarios?.apellidos || ''}</strong>
        <div style="font-size:0.7rem;color:var(--text-muted)">DNI: ${p.usuarios?.dni || '—'}</div></td>
        <td><strong>S/ ${parseFloat(p.monto_total || 0).toFixed(2)}</strong></td>
        <td>${p.tasa_interes || 0}%</td>
        <td>${p.fecha_vencimiento ? new Date(p.fecha_vencimiento).toLocaleDateString('es-PE') : '—'}</td>
        <td><span class="status-badge ${cls}">${txt}</span></td>
      </tr>`;
    }).join('');
  } catch (err) {
    console.warn('Préstamos:', err.message);
  }
}

// ============================================
// SOCIOS RECIENTES
// ============================================
async function cargarSociosRecientes() {
  const client = window.bcClient;
  const tbody = document.getElementById('tablaSociosRecientes');
  if (!tbody) return;
  try {
    const { data: socios } = await client.from('usuarios')
      .select('dni, nombres, apellidos, rol, estado')
      .eq('rol', 'socio')
      .order('created_at', { ascending: false })
      .limit(5);
    if (!socios || socios.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:20px">Sin socios</td></tr>';
      return;
    }
    tbody.innerHTML = socios.map(s => `<tr>
      <td><strong>${s.dni}</strong></td>
      <td>${s.nombres} ${s.apellidos}</td>
      <td><span class="status-badge status-activo">${s.rol}</span></td>
      <td><span class="status-badge status-${s.estado}">${s.estado}</span></td>
    </tr>`).join('');
  } catch (err) {
    console.warn('Socios:', err.message);
  }
}