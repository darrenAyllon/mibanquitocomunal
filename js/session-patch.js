// js/session-patch.js
// Hace que los dashboards originales funcionen con el login por localStorage
(function(){
  function aplicar(){
    if(!window.bcClient || !window.bcClient.auth || window.bcClient.auth._patched) return;
    const original = window.bcClient.auth.getSession.bind(window.bcClient.auth);
    window.bcClient.auth.getSession = async function(){
      const stored = localStorage.getItem('currentUser');
      if(stored){
        try{
          const u = JSON.parse(stored);
          return { data: { session: {
            user: { id: u.id, email: (u.dni||'u')+'@banquito.local', role: u.rol, user_metadata: u },
            access_token: 'local-'+u.id, refresh_token: 'local-'+u.id
          }}, error: null };
        }catch(e){}
      }
      return original();
    };
    window.bcClient.auth._patched = true;
  }
  aplicar();
  if(!window.bcClient){
    const t = setInterval(()=>{ if(window.bcClient){ clearInterval(t); aplicar(); } }, 30);
    setTimeout(()=>clearInterval(t), 4000);
  }
})();