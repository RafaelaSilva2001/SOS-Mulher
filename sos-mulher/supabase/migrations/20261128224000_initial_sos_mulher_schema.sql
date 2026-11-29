-- SOS Mulher: esquema inicial derivado de backend/src/database.ts e src/app/models/app.models.ts.
-- Este SQL deve ser aplicado ao projeto Supabase pelo SQL Editor ou Supabase CLI.
-- RLS fica habilitado sem políticas para bloquear acesso direto via anon/publishable key.
-- O backend confiável deve usar a chave service_role apenas em ambiente de servidor.

create extension if not exists pgcrypto;

create table if not exists public.teams (
  id text primary key,
  name text not null,
  members jsonb not null default '[]'::jsonb check (jsonb_typeof(members) = 'array'),
  status text not null default 'available' check (status in ('available', 'en-route', 'in-service')),
  base text not null
);

-- Compatibilidade com o backend atual, que mantém autenticação própria.
-- Não habilite leitura/escrita direta desta tabela pelo cliente: contém hash de senha e CPF.
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('victim', 'agent')),
  name text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  password_hash text not null,
  phone text not null,
  photo text
);

create table if not exists public.victim_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  address text not null default '',
  district text not null default '',
  city text not null default 'Recife',
  state text not null default 'PE',
  emergency_contact_name text not null default '',
  emergency_contact_phone text not null default ''
);

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  registration text not null,
  team_id text not null references public.teams(id)
);

create table if not exists public.occurrences (
  id uuid primary key default gen_random_uuid(),
  victim_user_id uuid not null references public.users(id),
  status text not null default 'open' check (status in ('open', 'accepted', 'finished')),
  created_at timestamptz not null default now(),
  latitude double precision,
  longitude double precision,
  assigned_team_id text references public.teams(id),
  accepted_at timestamptz,
  finished_at timestamptz
);

create index if not exists occurrences_status_created_idx
  on public.occurrences(status, created_at desc);
create index if not exists occurrences_victim_created_idx
  on public.occurrences(victim_user_id, created_at desc);
create unique index if not exists occurrences_one_active_per_victim_idx
  on public.occurrences(victim_user_id)
  where status <> 'finished';

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  agent_user_id uuid not null references public.users(id),
  status text not null default 'searching' check (status in ('searching', 'assigned')),
  assigned_team_id text references public.teams(id),
  estimated_arrival_minutes integer check (estimated_arrival_minutes is null or estimated_arrival_minutes >= 0),
  distance_km double precision check (distance_km is null or distance_km >= 0),
  created_at timestamptz not null default now()
);
create index if not exists support_requests_agent_created_idx
  on public.support_requests(agent_user_id, created_at desc);

insert into public.teams (id, name, members, status, base) values
  ('alpha', 'Equipe Alfa', '["Agente Lima", "Agente Souza"]'::jsonb, 'available', 'Central Recife'),
  ('bravo', 'Equipe Bravo', '["Agente Ribeiro", "Agente Costa"]'::jsonb, 'available', 'Setor Sul'),
  ('charlie', 'Equipe Charlie', '["Agente Oliveira", "Agente Melo"]'::jsonb, 'in-service', 'Setor Centro'),
  ('delta', 'Equipe Delta', '["Agente Nunes", "Agente Barbosa"]'::jsonb, 'available', 'Setor Norte')
on conflict (id) do nothing;

alter table public.teams enable row level security;
alter table public.users enable row level security;
alter table public.victim_profiles enable row level security;
alter table public.agents enable row level security;
alter table public.occurrences enable row level security;
alter table public.support_requests enable row level security;
