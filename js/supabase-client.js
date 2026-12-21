// ============================================
// SUPABASE CLIENT + AUTO-INYECCIÓN MOBILE
// ============================================
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';

const _headers = {
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json'
};

function makeSelect(table) {
  const params = [];
  let selectCols = '*';
  let orderStr = null;
  let limitStr = null;
  const builder = {
    select(cols) { selectCols = cols || '*'; return builder; },
    eq(col, val) { params.push(`${col}=eq.${encodeURIComponent(val)}`); return builder; },
    neq(col, val) { params.push(`${col}=neq.${encodeURIComponent(val)}`); return builder; },
    gt(col, val) { params.push(`${col}=gt.${encodeURIComponent(val)}`); return builder; },
    gte(col, val) { params.push(`${col}=gte.${encodeURIComponent(val)}`); return builder; },
    lt(col, val) { params.push(`${col}=lt.${encodeURIComponent(val)}`); return builder; },
    lte(col, val) { params.push(`${col}=lte.${encodeURIComponent(val)}`); return builder; },
    like(col, val) { params.push(`${col}=like.${encodeURIComponent(val)}`); return builder; },
    is(col, val) { params.push(`${col}=is.${val === null ? 'null' : val}`); return builder; },
    in(col, vals) { params.push(`${col}=in.(${(vals||[]).map(v=>encodeURIComponent(v)).join(',')})`); return builder; },
    order(col, opts = {}) { orderStr = `order=${col}.${opts.ascending === false ? 'desc' : 'asc'}`; return builder; },
    limit(n) { limitStr = `limit=${n}`; return builder; },
    async single() {
      const url = buildUrl(table, selectCols, params, orderStr, limitStr || 'limit=1');
      const res = await fetch(url, { headers: _headers });
      const data = res.status === 204 ? [] : await res.json();
      if (!res.ok) return { data: null, error: { message: `Error ${res.status}`, details: JSON.stringify(data) } };
      return { data: data[0] || null, error: null };
    },
    async maybeSingle() {
      const url = buildUrl(table, selectCols, params, orderStr, limitStr || 'limit=1');
      const res = await fetch(url, { headers: _headers });
      const data = res.status === 204 ? [] : await res.json();
      if (!res.ok) return { data: null, error: { message: `Error ${res.status}`, details: JSON.stringify(data) } };
      return { data: data[0] || null, error: null };
    },
    then(resolve, reject) {
      const url = buildUrl(table, selectCols, params, orderStr, limitStr);
      return fetch(url, { headers: _headers })
        .then(async (res) => {
          const data = res.status === 204 ? [] : await res.json();
          if (!res.ok) return resolve({ data: [], error: { message: `Error ${res.status}`, details: JSON.stringify(data) } });
          resolve({ data, error: null });
        }).catch(reject);
    }
  };
  return builder;
}

function buildUrl(table, selectCols, params, orderStr, limitStr) {
  const q = [`select=${encodeURIComponent(selectCols)}`, ...params];
  if (orderStr) q.push(orderStr);
  if (limitStr) q.push(limitStr);
  return `${SUPABASE_URL}/rest/v1/${table}?${q.join('&')}`;
}

const bcClient = {
  from: (table) => ({
    select: (cols = '*') => makeSelect(table).select(cols),
    insert: (rows) => ({
      select: () => ({
        single: async () => {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
            method: 'POST',
            headers: { ..._headers, 'Prefer': 'return=representation' },
            body: JSON.stringify(rows)
          });
          const data = await res.json().catch(() => null);
          if (!res.ok) return { data: null, error: { message: (data && data.message) || `Error ${res.status}`, details: JSON.stringify(data) } };
          return { data: Array.isArray(data) ? data[0] : data, error: null };
        }
      })
    }),
    update: (updates) => ({
      eq: (col, val) => ({
        then: async (resolve) => {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${encodeURIComponent(val)}`, {
            method: 'PATCH', headers: _headers, body: JSON.stringify(updates)
          });
          if (!res.ok) { const d = await res.json().catch(() => null); return resolve({ error: { message: (d && d.message) || `Error ${res.status}`, details: JSON.stringify(d) } }); }
          resolve({ error: null });
        }
      })
    }),
    delete: () => ({
      eq: (col, val) => ({
        then: async (resolve) => {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${encodeURIComponent(val)}`, { method: 'DELETE', headers: _headers });
          if (!res.ok) { const d = await res.json().catch(() => null); return resolve({ error: { message: (d && d.message) || `Error ${res.status}`, details: JSON.stringify(d) } }); }
          resolve({ error: null });
        }
      })
    })
  }),
  auth: {
    getSession: async () => {
      const stored = localStorage.getItem('currentUser');
      if (stored) {
        try { const u = JSON.parse(stored); return { data: { session: { user: { id: u.id, email: (u.dni||'u')+'@banquito.local', role: u.rol, user_metadata: u } } }, error: null }; } catch(e){}
      }
      return { data: { session: null }, error: null };
    },
    signOut: async () => { localStorage.removeItem('currentUser'); return { error: null }; }
  },
  storage: {
    from: (bucket) => ({
      upload: async (path, file, opts = {}) => {
        const formData = new FormData(); formData.append('file', file);
        const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
          method: 'POST', headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'x-upsert': opts.upsert ? 'true' : 'false' }, body: formData
        });
        if (!res.ok) { const d = await res.json().catch(() => null); return { error: { message: (d && d.message) || `Error ${res.status}` } }; }
        return { data: { path }, error: null };
      },
      getPublicUrl: (path) => ({ data: { publicUrl: `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` } })
    })
  }
};

window.bcClient = bcClient;
console.log('✅ Supabase conectado (fetch directo)');

// ===== INYECCIÓN AUTOMÁTICA DEL SISTEMA DE DISEÑO =====
(function injectDesignSystem(){
  if(window.__DS_INJECTED) return; window.__DS_INJECTED = true;
  const path = window.location.pathname;
  const base = path.includes('/admin/') ? '../' : (path.includes('/socio/') ? '../' : './');
  // Fuente Inter
  if(!document.getElementById('fontInter')){
    const f=document.createElement('link');f.id='fontInter';f.rel='stylesheet';
    f.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap';
    document.head.appendChild(f);
  }
  // CSS maestro
  if(!document.getElementById('redesignCss')){
    const l=document.createElement('link');l.id='redesignCss';l.rel='stylesheet';
    l.href=base+'css/redesign.css';document.head.appendChild(l);
  }
  // Dark por defecto la primera vez
  if(!localStorage.getItem('bc_theme')){localStorage.setItem('bc_theme','dark');document.body.classList.add('dark-mode');}
  else if(localStorage.getItem('bc_theme')==='dark'){document.body.classList.add('dark-mode');}
})();


// ============================================
// ⭐ AUTO-INYECCIÓN: agrega mobile.css + mobile-nav.js automáticamente
// ============================================
(function autoInjectMobile() {
  if (window.__MOBILE_INJECTED) return;
  window.__MOBILE_INJECTED = true;

  // Detectar ruta base (si estamos en admin/ o en raíz)
  const path = window.location.pathname;
  const base = path.includes('/admin/') ? '../' : './';

  // Inyectar CSS
  if (!document.getElementById('mobileCss')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.id = 'mobileCss';
    link.href = base + 'css/mobile.css';
    document.head.appendChild(link);
  }

  // Inyectar JS
  if (!document.getElementById('mobileNavJs')) {
    const script = document.createElement('script');
    script.src = base + 'js/mobile-nav.js';
    script.id = 'mobileNavJs';
    document.body.appendChild(script);
  }

  console.log('📱 Mobile inyectado automáticamente');
})();