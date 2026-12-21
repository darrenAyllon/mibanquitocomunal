const BCUtils = {
    formatCurrency(amount) {
        const num = parseFloat(amount) || 0;
        return new Intl.NumberFormat('es-PE', {
            style: 'currency', currency: 'PEN',
            minimumFractionDigits: 2, maximumFractionDigits: 2
        }).format(num);
    },
    formatDate(date) {
        if (!date) return '—';
        const d = new Date(date);
        return d.toLocaleDateString('es-PE', { year: 'numeric', month: 'short', day: 'numeric' });
    },
    validateDNI(dni) { return /^\d{8}$/.test(dni); },
    showError(message) {
        const errorDiv = document.getElementById('error-msg');
        const errorText = document.getElementById('error-text');
        if (errorDiv && errorText) { errorText.textContent = message; errorDiv.style.display = 'block'; }
    },
    hideError() {
        const errorDiv = document.getElementById('error-msg');
        if (errorDiv) errorDiv.style.display = 'none';
    },
    getCurrentWeek(cycleStartDate) {
        if (!cycleStartDate) return 1;
        const start = new Date(cycleStartDate);
        const now = new Date();
        const diffTime = Math.abs(now - start);
        const diffWeeks = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 7));
        return Math.max(1, diffWeeks);
    }
};
window.BCUtils = BCUtils;

// ===== BCModal + helpers compartidos =====
(function(){
  if(window.__bcUtils) return; window.__bcUtils = true;
  const css = document.createElement('style');
  css.textContent = `
  .bc-mov{position:fixed;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;opacity:0;transition:.25s;padding:20px}
  .bc-mov.show{opacity:1}
  .bc-mbx{background:linear-gradient(160deg,#fff,#f5f3ff);border-radius:20px;padding:30px 26px 22px;max-width:420px;width:100%;text-align:center;box-shadow:0 25px 60px rgba(124,58,237,.35);transform:scale(.85);transition:transform .3s cubic-bezier(.34,1.56,.64,1);position:relative}
  .bc-mov.show .bc-mbx{transform:scale(1)}
  body.dark-mode .bc-mbx{background:linear-gradient(160deg,#1e1b4b,#0f172a);color:#e2e8f0}
  .bc-mbx::before{content:'';position:absolute;top:0;left:0;right:0;height:5px;background:linear-gradient(90deg,#7c3aed,#d946ef,#7c3aed)}
  .bc-mic{width:70px;height:70px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:2rem;margin:0 auto 14px}
  .bc-mic.success{background:rgba(16,185,129,.15)}.bc-mic.error{background:rgba(239,68,68,.15)}.bc-mic.warning{background:rgba(245,158,11,.15)}.bc-mic.info{background:rgba(124,58,237,.15)}
  .bc-mti{font-size:1.25rem;font-weight:800;margin-bottom:8px;color:#7c3aed}
  body.dark-mode .bc-mti{color:#a78bfa}
  .bc-mms{font-size:.92rem;color:#475569;line-height:1.5;margin-bottom:20px;white-space:pre-line}
  body.dark-mode .bc-mms{color:#cbd5e1}
  .bc-mbtn{background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;border:none;padding:11px 40px;border-radius:12px;font-weight:700;cursor:pointer;font-size:.95rem}
  .bc-mbtn:hover{transform:translateY(-2px)}
  .bc-mcl{position:absolute;top:10px;right:14px;background:none;border:none;font-size:1.1rem;color:#94a3b8;cursor:pointer}`;
  document.head.appendChild(css);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function show(t,m,ty,cb){
    const ov=document.createElement('div');ov.className='bc-mov';
    ov.innerHTML=`<div class="bc-mbx"><button class="bc-mcl">✕</button><div class="bc-mic ${ty}">${ty==='success'?'✅':ty==='error'?'❌':ty==='warning'?'⚠️':'ℹ️'}</div><div class="bc-mti">${esc(t)}</div><div class="bc-mms">${esc(m)}</div><button class="bc-mbtn">Aceptar</button></div>`;
    document.body.appendChild(ov);requestAnimationFrame(()=>ov.classList.add('show'));
    const close=()=>{ov.classList.remove('show');setTimeout(()=>ov.remove(),250);if(cb)try{cb()}catch(e){}};
    ov.querySelector('.bc-mbtn').onclick=close;ov.querySelector('.bc-mcl').onclick=close;
    ov.onclick=e=>{if(e.target===ov)close()};
    document.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape')close()};
  }
  window.BCModal={show,success:(t,m,cb)=>show(t,m,'success',cb),error:(t,m,cb)=>show(t,m,'error',cb),warning:(t,m,cb)=>show(t,m,'warning',cb)};
  // Reemplazar alert nativo por modal
  window.alert=function(m){
    const ty=/✅|🎉/.test(m)?'success':/❌/.test(m)?'error':/⚠️/.test(m)?'warning':'info';
    const ti=ty==='success'?'¡Éxito!':ty==='error'?'Error':ty==='warning'?'Atención':'Información';
    show(ti,m.replace(/^[✅❌⚠️🎉ℹ️]\s*/,''),ty);
  };
  // Modal global compatible con código antiguo
  window.modalGlobal={success:(t,m,cb)=>show(t,m,'success',cb),error:(t,m,cb)=>show(t,m,'error',cb),
    confirm:(t,m,cb,okTxt,cnTxt)=>{
      const ov=document.createElement('div');ov.className='bc-mov';
      ov.innerHTML=`<div class="bc-mbx"><div class="bc-mic warning">❓</div><div class="bc-mti">${esc(t)}</div><div class="bc-mms">${m}</div><div style="display:flex;gap:10px;justify-content:center"><button class="bc-mbtn" id="ok">${esc(okTxt||'Aceptar')}</button><button class="bc-mbtn" id="cn" style="background:#64748b">${esc(cnTxt||'Cancelar')}</button></div></div>`;
      document.body.appendChild(ov);requestAnimationFrame(()=>ov.classList.add('show'));
      ov.querySelector('#ok').onclick=()=>{ov.remove();if(cb)cb()};
      ov.querySelector('#cn').onclick=()=>ov.remove();
    }};
})();