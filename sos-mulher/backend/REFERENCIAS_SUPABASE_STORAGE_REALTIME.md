# Supabase Storage e Realtime — SOS Mulher

## Implementação

Fotos novas de perfil são validadas no frontend e novamente no backend. A API aceita apenas JPEG, PNG e WebP, confere a assinatura binária real do arquivo e limita o tamanho a 5 MB. O backend cria ou verifica o bucket `fotos-perfil` como privado, envia o arquivo com nome aleatório e grava no campo `foto` somente o caminho do objeto. A resposta às telas contém URL assinada de leitura válida por 24 horas. Arquivos antigos que ainda estejam gravados como data URL continuam legíveis para compatibilidade; eles não são apagados nem convertidos automaticamente.

O servidor verifica o bucket ao iniciar. Se o bucket já existir como público, a integração falha de forma fechada e não altera a configuração existente: torne-o privado no Supabase antes de usar. Não é necessária migração SQL para estas funções.

Quando uma ocorrência é criada, aceita ou finalizada pelo backend, ele envia pelo REST do Supabase Realtime um Broadcast com payload vazio. O painel da agente assina o canal e, ao receber o sinal, consulta novamente a API Express com o JWT próprio do aplicativo. Nenhum nome, endereço, CPF, identificador de ocorrência ou outro dado pessoal vai no evento. A tela mantém consulta de contingência de 60 segundos. A tela da vítima consulta seus chamados a cada 15 segundos enquanto está aberta para refletir a finalização do atendimento; um novo chamado pode ser aberto depois que o anterior for finalizado, mas não enquanto houver outro ativo.

Como o aplicativo utiliza autenticação própria e não Supabase Auth, a assinatura é em canal público com tópico derivado por HMAC da chave administrativa e obtido pelo endpoint `/api/realtime/topic`, que exige papel de agente. Canais públicos podem ser assinados por qualquer pessoa que conheça o tópico; portanto a proteção não depende de o tópico ser segredo absoluto. Mesmo nesse cenário, o evento contém apenas `{}` e não dá acesso aos dados: a API de ocorrências continua exigindo JWT válido e autorização no backend. Não envie dados pessoais nem acrescente carga útil ao Broadcast.

## Configuração e segurança

O arquivo `backend/.env.example` contém somente placeholders. Copie-o para `backend/.env` e preencha `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `JWT_SECRET` no ambiente local/servidor. O arquivo `backend/.env` é ignorado pelo Git. A chave `SUPABASE_SECRET_KEY` deve permanecer exclusivamente no backend; a chave `sb_publishable_...` já usada na configuração do frontend é publicável e serve apenas para conectar o cliente Realtime. Não copie a chave secreta para `src/`, não a compartilhe em logs e não a inclua em commits.

Se for usada a chave legada `SUPABASE_SERVICE_ROLE_KEY`, o backend ainda a aceita por compatibilidade. Prefira a chave secreta atual do Supabase. A variável `SUPABASE_PHOTOS_BUCKET` é opcional e, por padrão, usa `fotos-perfil`.

## Fontes oficiais

- [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Storage Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals)
- [Storage: criação de buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets)
- [Storage: uploads padrão](https://supabase.com/docs/guides/storage/uploads/standard-uploads)
- [JavaScript Storage createSignedUrl](https://supabase.com/docs/reference/javascript/file-buckets-createsignedurl)
- [Realtime Broadcast e REST API](https://supabase.com/docs/guides/realtime/broadcast)
- [Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization)
- [Realtime: Database Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
- [Supabase API Keys](https://supabase.com/docs/guides/getting-started/api-keys)
