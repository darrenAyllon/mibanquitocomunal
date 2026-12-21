// js/supabase-client.js
const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';

let supabaseClient = null;
try {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    window.bcClient = supabaseClient;
    console.log('✅ Supabase conectado');
  } else {
    console.error('❌ Librería Supabase no cargada. Verifica el <script> en el HTML.');
  }
} catch (e) {
  console.error('❌ Error Supabase:', e);
}