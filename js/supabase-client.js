// js/supabase-client.js — Cliente Supabase con fetch directo
// NO depende de la librería @supabase/supabase-js
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';

const HEADERS = {
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
  'Content-Type': 'application/json',
  'Prefer': 'return=representation'
};

function buildUrl(table, params) {
  const q = Object.entries(params || {}).map(([k, v]) => {
    if (k === 'select') return `select=${encodeURIComponent(v)}`;
    if (k === 'order') return `order=${v}`;
    if (k === 'limit') return `limit=${v}`;
    if (k === 'count') return `count=${v}`;
    return `${k}=eq.${encodeURIComponent(v)}`;
  }).join('&');
  return `${SUPABASE_URL}/rest/v1/${table}?${q}`;
}

async function request(url, method = 'GET', body = null) {
  const opts = { method, headers: { ...HEADERS } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `Error ${res.status}` }));
    throw new Error(err.message || `Error ${res.status}`);
  }
  if (method === 'DELETE' || res.status === 204) return { data: null, error: null };
  const data = await res.json();
  return { data, error: null };
}

const bcClient = {
  from(table) {
    return {
      select(cols, opts = {}) {
        const params = { select: cols || '*' };
        if (opts.count) params.count = opts.count;
        return {
          async single() {
            params.limit = 1;
            const { data } = await request(buildUrl(table, params));
            return { data: Array.isArray(data) ? data[0] : data, error: null };
          },
          async maybeSingle() {
            params.limit = 1;
            const { data } = await request(buildUrl(table, params));
            return { data: Array.isArray(data) ? data[0] : data, error: null };
          },
          eq(col, val) { params[col] = val; return this; },
          neq(col, val) { params[`${col}=neq`] = val; return this; },
          in(col, vals) { params[`${col}=in`] = `(${vals.join(',')})`; return this; },
          order(col, opts) { params.order = `${col}.${opts?.ascending === false ? 'desc' : 'asc'}`; return this; },
          limit(n) { params.limit = n; return this; },
          async then(resolve, reject) {
            try {
              const { data } = await request(buildUrl(table, params));
              resolve({ data, error: null });
            } catch (e) { resolve({ data: null, error: e }); }
          }
        };
      },
      insert(rows) {
        return {
          select() {
            return {
              async single() {
                const { data } = await request(buildUrl(table, { select: '*' }), 'POST', rows);
                return { data: Array.isArray(data) ? data[0] : data, error: null };
              }
            };
          }
        };
      },
      update(updates) {
        return {
          eq(col, val) {
            return {
              async then(resolve) {
                try {
                  await request(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${encodeURIComponent(val)}`, 'PATCH', updates);
                  resolve({ error: null });
                } catch (e) { resolve({ error: e }); }
              }
            };
          }
        };
      },
      delete() {
        return {
          eq(col, val) {
            return {
              async then(resolve) {
                try {
                  await request(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${encodeURIComponent(val)}`, 'DELETE');
                  resolve({ error: null });
                } catch (e) { resolve({ error: e }); }
              }
            };
          }
        };
      }
    };
  },
  auth: {
    async getSession() {
      const stored = localStorage.getItem('currentUser');
      if (stored) {
        try {
          const u = JSON.parse(stored);
          return { data: { session: { user: { id: u.id, email: (u.dni || 'u') + '@banquito.local', role: u.rol, user_metadata: u } } }, error: null };
        } catch (e) {}
      }
      return { data: { session: null }, error: null };
    },
    async signOut() { localStorage.removeItem('currentUser'); return { error: null }; }
  },
  storage: {
    from(bucket) {
      return {
        async upload(path, file, opts) {
          const fd = new FormData(); fd.append('file', file);
          const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
            method: 'POST',
            headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY },
            body: fd
          });
          if (!res.ok) return { error: { message: 'Error upload' } };
          return { data: { path }, error: null };
        },
        getPublicUrl(path) { return { data: { publicUrl: `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` } }; }
      };
    }
  }
};

window.bcClient = bcClient;
console.log('✅ Supabase conectado (fetch directo)');