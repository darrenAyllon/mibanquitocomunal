// js/supabase-client.js - Versión Definitiva Estable
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg'; // Tu clave real

let supabaseClient = null;

try {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    // Parche definitivo: Interceptamos getSession para usar localStorage
    const originalGetSession = supabaseClient.auth.getSession.bind(supabaseClient.auth);
    supabaseClient.auth.getSession = async function() {
      const stored = localStorage.getItem('currentUser');
      if (stored) {
        try {
          const u = JSON.parse(stored);
          return { 
            data: { session: { 
              user: { id: u.id, email: (u.dni||'u')+'@banquito.local', role: u.rol, user_metadata: u },
              access_token: 'local-'+u.id, refresh_token: 'local-'+u.id
            }}, 
            error: null 
          };
        } catch(e) {}
      }
      return originalGetSession();
    };

    console.log('✅ Supabase conectado y sesión local activa');
    window.bcClient = supabaseClient;
  } else {
    console.error('❌ Librería Supabase no cargada');
  }
} catch (e) {
  console.error('❌ Error crítico:', e);
}