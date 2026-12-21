// js/supabase-client.js

// ⚠️ CONFIGURACIÓN DIRECTA PARA VERCEL (Opción A)
// Estas credenciales son PÚBLICAS (anon key), por lo que es seguro tenerlas aquí.
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co'; 
const SUPABASE_ANON_KEY = 'egodbeftzzwfszeowzze'

// Inicializar cliente
let supabaseClient = null;

try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase conectado correctamente');
    } else {
        console.error('❌ Librería de Supabase no cargada. Verifica el script en index.html');
    }
} catch (e) {
    console.error('❌ Error al inicializar Supabase:', e);
}

// Exportar para uso global
window.bcClient = supabaseClient;