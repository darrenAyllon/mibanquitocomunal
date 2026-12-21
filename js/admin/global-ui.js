// ============================================
// GLOBAL UI — Perfil universal + Tema dinámico + Responsive
// ============================================
(function(){
if (window.__BC_GLOBAL) return; window.__BC_GLOBAL = true;

const css = document.createElement('style');
css.textContent = `
  @media (max-width: 900px){
    .sidebar, aside.sidebar { display:none !important; }
    .main-content, main, .content { margin-left:0 !important; padding:14px !important; }
    .topbar, header { flex-wrap:wrap; gap:8px; }
    .modal-content { width:95% !important; max-height:88vh; overflow-y:auto; }
    .modal-footer .btn, .modal-footer button { flex:1 1 auto; min-width:120px; }
    table.data-table { display:block; overflow-x:auto; white-space:nowrap; }
    table.data-table th, table.data-table td { padding:8px 10px !important; font-size:.8rem; }
    .action-btn { padding:5px 7px !important; font-size:.8rem !important; }
    .metric-grid, .kpi-grid, .grid { grid-template-columns:repeat(2,1fr) !important; }
    .form-grid { grid-template-columns:1fr !important; }
  }
  @media (max-width: 480px){
    .metric-grid, .kpi-grid, .grid { grid-template-columns:1fr !important; }
  }
  body.dark-mode { background:#0f172a !important; color:#e2e8f0 !important; }
  body.dark-mode .topbar, body.dark-mode header { background:#1e293b !important; color:#f1f5f9 !important; }
  body.dark-mode .card, body.dark-mode .panel, body.dark-mode .metric-card, body.dark-mode .kpi-card,
  body.dark-mode .modal-content { background:#1e293b !important; color:#e2e8f0 !important; border-color:#334155 !important; }
  body.dark-mode input, body.dark-mode select, body.dark-mode textarea {
    background:#0f172a !important; color:#f1f5f9 !important; border-color:#334155 !important; }
  body.dark-mode .data-table th { background:#0f172a !important; color:#94a3b8 !important; }
  body.dark-mode .data-table td { color:#e2e8f0 !important; border-color:#334155 !important; }
  body.dark-mode .action-btn { background:#334155 !important; color:#fff !important; }
  body.dark-mode .topbar-chip, body.dark-mode .user-chip { background:#334155 !important; color:#f1f5f9 !important; }
  .bcp-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);z-index:99998;display:flex;align-items:center;justify-content:center;padding:16px}
  .bcp-box{background:#fff;border-radius:20px;max-width:440px;width:100%;padding:26px;box-shadow:0 25px 60px rgba(0,0,0,.3);max-height:90vh;overflow-y:auto}
  body.dark-mode .bcp-box{background:#1e293b;color:#e2e8f0}
  .bcp-head{display:flex;align-items:center;gap:14px;margin-bottom:18px}
  .bcp-avatar{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#d946ef);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.6rem;font-weight:800;overflow:hidden;flex-shrink:0}
  .bcp-avatar img{width:100%;height:100%;object-fit:cover}
  .bcp-name{font-size:1.15rem;font-weight:800;color:#7c3aed}
  body.dark-mode .bcp-name{color:#a78bfa}
  .bcp-role{font-size:.72rem;color:#94a3b8;text-transform:uppercase;font-weight:700;letter-spacing:.5px}
  .bcp-field{margin-bottom:12px}
  .bcp-field label{display:block;font-size:.72rem;color:#64748b;text-transform:uppercase;font-weight:700;margin-bottom:4px}
  body.dark-mode .bcp-field label{color:#94a3b8}
  .bcp-field input{width:100%;padding:10px 12px;border:1px solid #e5e7eb;border-radius:10px;font-size:.9rem}
  body.dark-mode .bcp-field input{background:#0f172a;border-color:#334155;color:#f1f5f9}
  .bcp-actions{display:flex;gap:10px;margin-top:18px;flex-wrap:wrap}
  .bcp-btn{flex:1;min-width:110px;padding:11px;border:none;border-radius:10px;font-weight:700;cursor:pointer;font-size:.88rem}
  .bcp-save{background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff}
  .bcp-out{background:#ef4444;color:#fff}
  .bcp-close{position:absolute;top:10px;right:14px;background:none;border:none;font-size:1.2rem;color:#94a3b8;cursor:pointer}
  .bcp-box{position:relative}
  .bcp-msg{font-size:.8rem;margin-top:8px;min-height:18px}
  .bcp-msg.ok{color:#10b981}.bcp-msg.err{color:#ef4444}
`;
document.head.appendChild(css);

function getUser(){ try{ return JSON.parse(localStorage.getItem('currentUser')||'null'); }catch(e){ return null; } }
function setTextAny(ids, v){ for(const i of ids){ const el=document.getElementById(i); if(el){ el.textContent=v; return true; } } return false; }

const BCTheme = {
  init(){
    this.apply();
    document.addEventListener('click', (e)=>{
      const t = e.target.closest('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle, [data-toggle-theme]');
      if(t){ this.toggle(); }
    });
    window.toggleDarkMode = window.cambiarTema = ()=>this.toggle();
  },
  toggle(){
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('bc_theme', document.body.classList.contains('dark-mode')?'dark':'light');
    this.apply();
  },
  apply(){
    const dark = document.body.classList.contains('dark-mode');
    const icon = document.getElementById('themeIcon');
    if(icon){ icon.textContent = dark ? '☀️' : '🌙'; }
    document.querySelectorAll('#themeToggle, #darkModeToggle, #btnDarkMode, .theme-toggle').forEach(b=>{
      if(!b.querySelector('#themeIcon') && !b.querySelector('.switch')){
        b.textContent = dark ? '☀️' : '🌙';
      }
      b.title = dark ? 'Modo claro' : 'Modo oscuro';
    });
  }
};
window.BCTheme = BCTheme;

const BCProfile = {
  open(){
    const u = getUser();
    if(!u){ location.href='../index.html'; return; }
    document.querySelector('.bcp-overlay')?.remove();
    const ov = document.createElement('div');
    ov.className='bcp-overlay';
    ov.innerHTML = `
      <div class="bcp-box">
        <button class="bcp-close" id="bcpClose">✕</button>
        <div class="bcp-head">
          <div class="bcp-avatar" id="bcpAvatar">${u.foto_url?`<img src="${u.foto_url}">`:((u.nombres||'?')[0].toUpperCase())}</div>
          <div><div class="bcp-name">${u.nombres} ${u.apellidos}</div><div class="bcp-role">${(u.rol||'').toUpperCase()} · ${u.cargo||''}</div></div>
        </div>
        <div class="bcp-field"><label>Nombres</label><input id="bcpNombres" value="${u.nombres||''}"></div>
        <div class="bcp-field"><label>Apellidos</label><input id="bcpApellidos" value="${u.apellidos||''}"></div>
        <div class="bcp-field"><label>Celular</label><input id="bcpCelular" value="${u.celular||''}"></div>
        <div class="bcp-field"><label>Dirección</label><input id="bcpDireccion" value="${u.direccion||''}"></div>
        <div class="bcp-field"><label>Contraseña (opcional)</label><input id="bcpPass" type="password" placeholder="Dejar vacío para no cambiar"></div>
        <div class="bcp-msg" id="bcpMsg"></div>
        <div class="bcp-actions">
          <button class="bcp-btn bcp-save" id="bcpSave">💾 Guardar</button>
          <button class="bcp-btn bcp-out" id="bcpLogout">🚪 Salir</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#bcpClose').onclick = ()=>ov.remove();
    ov.addEventListener('click', e=>{ if(e.target===ov) ov.remove(); });
    ov.querySelector('#bcpLogout').onclick = ()=>{
      localStorage.removeItem('currentUser'); location.href='../index.html';
    };
    ov.querySelector('#bcpSave').onclick = async ()=>{
      const msg = ov.querySelector('#bcpMsg');
      const btn = ov.querySelector('#bcpSave');
      btn.disabled=true; btn.textContent='Guardando...';
      try{
        const c = window.bcClient; if(!c) throw new Error('Sin conexión a BD');
        const upd = {
          nombres: ov.querySelector('#bcpNombres').value.trim(),
          apellidos: ov.querySelector('#bcpApellidos').value.trim(),
          celular: ov.querySelector('#bcpCelular').value.trim(),
          direccion: ov.querySelector('#bcpDireccion').value.trim()
        };
        if(!upd.nombres||!upd.apellidos) throw new Error('Nombres y apellidos obligatorios');
        const pass = ov.querySelector('#bcpPass').value;
        if(pass){ if(pass.length<8) throw new Error('Contraseña mínimo 8 caracteres'); upd.contrasena = pass; }
        const { error } = await c.from('usuarios').update(upd).eq('id', u.id);
        if(error) throw new Error(error.message);
        Object.assign(u, upd);
        localStorage.setItem('currentUser', JSON.stringify(u));
        setTextAny(['adminNombre','userName','nombreAdmin'], `${u.nombres} ${u.apellidos}`);
        msg.textContent='✅ Cambios guardados'; msg.className='bcp-msg ok';
        setTimeout(()=>ov.remove(), 900);
      }catch(e){ msg.textContent='❌ '+e.message; msg.className='bcp-msg err'; }
      finally{ btn.disabled=false; btn.textContent='💾 Guardar'; }
    };
  }
};
window.BCProfile = BCProfile;

function limpiarEtiquetasSueltas(){
  document.querySelectorAll('.modal-content *, .modal-body *').forEach(el=>{
    if(el.children.length>0) return;
    const t=(el.textContent||'').trim().toUpperCase();
    if(t==='SELECCIONAR SOCIO' || t==='MONTO A PAGAR (S/.)' || t==='MONTO A PAGAR (S/)' || t==='MONTO A PAGAR'){
      el.style.display='none';
    }
  });
}

document.addEventListener('DOMContentLoaded', ()=>{
  BCTheme.init();
  const u = getUser();
  if(u){
    setTextAny(['adminNombre','userName','nombreAdmin'], `${u.nombres} ${u.apellidos}`);
    setTextAny(['adminRol','userRole','rolAdmin'], (u.rol||'').toUpperCase());
  }
  document.addEventListener('click', (e)=>{
    const chip = e.target.closest('#userProfileBtn, .user-chip, .topbar-chip, [data-open-profile], .user-info');
    if(chip){ e.preventDefault(); e.stopPropagation(); BCProfile.open(); }
  });
  limpiarEtiquetasSueltas();
  setTimeout(limpiarEtiquetasSueltas, 800);
});
})();