/* ===========================================================================
   Credenciais do banco de dados (Supabase).

   Preencha os dois valores abaixo com os dados do SEU projeto:
     url      -> botão "Connect" no painel, ou Settings -> Data API
     anonKey  -> Settings -> API Keys -> "Publishable key" (sb_publishable_...)

   Este arquivo pode ser editado depois da publicação, sem recompilar nada.

   A Publishable key é pública por natureza — quem protege os dados é o login
   e as regras de segurança (RLS) do banco. Pode ficar aqui sem problema.

   NUNCA coloque aqui a "Secret key" (sb_secret_...) nem a service_role:
   elas ignoram as regras de segurança e dariam acesso total ao banco.
   =========================================================================== */
window.GALINHAS_CONFIG = {
  url: 'COLE_AQUI_A_URL',
  anonKey: 'COLE_AQUI_A_PUBLISHABLE_KEY',
}
