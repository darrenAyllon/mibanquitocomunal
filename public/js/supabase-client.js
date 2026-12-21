(function() {
    'use strict';
    const SUPABASE_URL = 'https://egodbeftzzwfszeowzze.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_1H6FYo3aSaQJMIu0RHYLVA_2rj24ncg';

    if (typeof window.supabase === 'undefined') {
        console.error('❌ Error: La librería de Supabase no se cargó.');
        return;
    }

    try {
        window.bcClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true,
                storageKey: 'bc_auth_token'
            }
        });
        console.log('✅ Banco Comunal: Conexión a Supabase establecida correctamente.');
    } catch (error) {
        console.error('❌ Error al inicializar Supabase:', error);
    }
})();