// js/supabase-client.js

// ⚠️ CONFIGURACIÓN DIRECTA PARA VERCEL
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co'; 
const SUPABASE_ANON_KEY = 'egodbeftzzwfszeowzze'; 

let supabaseClient = null;

try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase conectado correctamente');
    } else {
        console.error('❌ Librería de Supabase no cargada');
    }
} catch (e) {
    console.error('❌ Error al inicializar Supabase:', e);
}

window.bcClient = supabaseClient;