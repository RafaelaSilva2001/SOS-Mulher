-- Tradução do esquema já criado, preservando os registros existentes.
-- Nomes e valores persistidos ficam em português; a API do aplicativo permanece compatível.

alter table public.teams rename to equipes;
alter table public.users rename to usuarios;
alter table public.victim_profiles rename to perfis_vitimas;
alter table public.agents rename to agentes;
alter table public.occurrences rename to ocorrencias;
alter table public.support_requests rename to solicitacoes_apoio;

alter table public.equipes rename column name to nome;
alter table public.equipes rename column members to membros;
alter table public.usuarios rename column role to papel;
alter table public.usuarios rename column name to nome;
alter table public.usuarios rename column password_hash to hash_senha;
alter table public.usuarios rename column phone to telefone;
alter table public.usuarios rename column photo to foto;
alter table public.perfis_vitimas rename column user_id to usuario_id;
alter table public.perfis_vitimas rename column address to endereco;
alter table public.perfis_vitimas rename column district to bairro;
alter table public.perfis_vitimas rename column city to cidade;
alter table public.perfis_vitimas rename column state to uf;
alter table public.perfis_vitimas rename column emergency_contact_name to nome_contato_emergencia;
alter table public.perfis_vitimas rename column emergency_contact_phone to telefone_contato_emergencia;
alter table public.agentes rename column user_id to usuario_id;
alter table public.agentes rename column registration to matricula;
alter table public.agentes rename column team_id to equipe_id;
alter table public.ocorrencias rename column victim_user_id to usuario_vitima_id;
alter table public.ocorrencias rename column created_at to criada_em;
alter table public.ocorrencias rename column assigned_team_id to equipe_designada_id;
alter table public.ocorrencias rename column accepted_at to aceita_em;
alter table public.ocorrencias rename column finished_at to finalizada_em;
alter table public.solicitacoes_apoio rename column protocol to protocolo;
alter table public.solicitacoes_apoio rename column agent_user_id to usuario_agente_id;
alter table public.solicitacoes_apoio rename column assigned_team_id to equipe_designada_id;
alter table public.solicitacoes_apoio rename column estimated_arrival_minutes to minutos_estimados_chegada;
alter table public.solicitacoes_apoio rename column distance_km to distancia_km;
alter table public.solicitacoes_apoio rename column created_at to criada_em;

alter table public.equipes drop constraint teams_status_check;
alter table public.usuarios drop constraint users_role_check;
alter table public.ocorrencias drop constraint occurrences_status_check;
alter table public.solicitacoes_apoio drop constraint support_requests_status_check;

update public.equipes set status = case status when 'available' then 'disponivel' when 'en-route' then 'a_caminho' when 'in-service' then 'em_atendimento' else status end;
update public.usuarios set papel = case papel when 'victim' then 'vitima' when 'agent' then 'agente' else papel end;
update public.ocorrencias set status = case status when 'open' then 'aberta' when 'accepted' then 'aceita' when 'finished' then 'finalizada' else status end;
update public.solicitacoes_apoio set status = case status when 'searching' then 'buscando' when 'assigned' then 'atribuida' else status end;

alter table public.equipes add constraint equipes_status_check check (status in ('disponivel', 'a_caminho', 'em_atendimento'));
alter table public.usuarios add constraint usuarios_papel_check check (papel in ('vitima', 'agente'));
alter table public.ocorrencias add constraint ocorrencias_status_check check (status in ('aberta', 'aceita', 'finalizada'));
alter table public.solicitacoes_apoio add constraint solicitacoes_apoio_status_check check (status in ('buscando', 'atribuida'));

alter index public.occurrences_status_created_idx rename to ocorrencias_status_criada_em_idx;
alter index public.occurrences_victim_created_idx rename to ocorrencias_vitima_criada_em_idx;
alter index public.occurrences_one_active_per_victim_idx rename to ocorrencias_uma_ativa_por_vitima_idx;
alter index public.support_requests_agent_created_idx rename to solicitacoes_apoio_agente_criada_em_idx;

comment on table public.equipes is 'Equipes de atendimento e sua disponibilidade.';
comment on table public.usuarios is 'Contas do aplicativo; acesso somente pelo backend confiável.';
comment on table public.perfis_vitimas is 'Endereço e contato de emergência das vítimas.';
comment on table public.agentes is 'Vínculo entre agentes e suas equipes.';
comment on table public.ocorrencias is 'Chamados de ajuda e andamento do atendimento.';
comment on table public.solicitacoes_apoio is 'Pedidos de apoio feitos pelos agentes.';
