// js/supabase-client.js

const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co'; 
const SUPABASE_ANON_KEY = 'egodbeftzzwfszeowzze'; // <-- PEGA TU CLAVE DE SUPABASE AQUÍ

let supabaseClient = null;

try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase conectado');
        window.bcClient = supabaseClient;
    } else {
        console.error('❌ Librería Supabase no cargada');
    }
} catch (e) {
    console.error('❌ Error:', e);
}