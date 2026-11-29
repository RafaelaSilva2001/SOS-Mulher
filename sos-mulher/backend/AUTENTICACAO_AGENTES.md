# Autenticação de agentes

O login da aplicação agora usa identificadores diferentes por perfil:

- **Vítima:** CPF e senha (`role: "victim"`, `cpf`, `password`). O cadastro público continua exclusivo para vítimas.
- **Agente:** matrícula institucional e senha (`role: "agent"`, `registration`, `password`). A matrícula é normalizada para maiúsculas e sem espaços antes da comparação.

A API localiza a matrícula em `public.agentes`, segue o vínculo `usuario_id` e exige que a conta correspondente em `public.usuarios` tenha papel de agente. A senha continua validada por hash bcrypt. O CPF não é incluído nas sessões de agente nem nas respostas de ocorrências; aparece somente na sessão/perfil da própria vítima. O CPF permanece necessário para autenticação de vítimas e não é mais exigido para novas contas de agente.

## Migração do banco

Antes de publicar uma versão com este contrato, aplique `supabase/migrations/20261129172000_login_agentes_por_matricula.sql` ao projeto Supabase. Ela torna o CPF opcional na tabela de usuários, normaliza as matrículas existentes e cria unicidade para a matrícula normalizada. Valores de CPF que já estejam cadastrados são preservados. Se houver matrículas duplicadas após normalização, a migração falha com uma mensagem explícita para que os registros sejam corrigidos antes da aplicação.

## Provisionamento de agentes

Não há cadastro público de agentes. Uma pessoa administradora deve provisionar a conta em canal confiável, criar um hash bcrypt para a senha e vincular a conta à equipe em `public.agentes`. Não compartilhe senha inicial nem matrícula junto com dados de ocorrências; entregue credenciais individualmente e exija troca de senha em um fluxo futuro de primeiro acesso. O backend não deve aceitar criação de conta de agente sem autenticação administrativa.
