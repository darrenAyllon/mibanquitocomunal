// js/supabase-client.js

const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';

let supabaseClient = null;

try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase conectado correctamente');
        window.bcClient = supabaseClient;
    } else {
        console.error('❌ Librería de Supabase no cargada');
    }
} catch (e) {
    console.error('❌ Error al inicializar Supabase:', e);
}