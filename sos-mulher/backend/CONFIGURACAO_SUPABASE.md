# Configuração do Supabase no backend

1. Acesse [Settings > API Keys do projeto](https://supabase.com/dashboard/project/lbgqnpsryhodphchjpxu/settings/api-keys).
2. Na seção de chaves secretas, copie uma chave `sb_secret_...`. Se ainda não existir uma, crie uma pelo painel.
3. Abra `backend/.env` e cole a chave depois do sinal `=` nesta linha, sem aspas:

   ```dotenv
   SUPABASE_SECRET_KEY=sb_secret_sua_chave_aqui
   ```

4. Salve o arquivo e reinicie o backend (`npm start` na raiz do projeto ou `npm --prefix backend run dev`). Não cole essa chave no frontend, no Git ou em conversas.

O código envia a chave secreta nova somente no cabeçalho `apikey`. Também continua aceitando a chave legada `service_role` pela variável `SUPABASE_SERVICE_ROLE_KEY`, caso necessário. A documentação oficial recomenda chaves secretas para servidores; elas concedem acesso elevado aos dados e ignoram RLS, portanto devem permanecer no servidor: [documentação oficial de chaves de API do Supabase](https://supabase.com/docs/guides/getting-started/api-keys).
