-- Login de agentes por matrícula, sem exigir CPF para novas contas de agente.
-- Valores de CPF existentes são preservados; esta migração não apaga dados.

alter table public.usuarios
  alter column cpf drop not null;

create or replace function public.normalizar_matricula_agente()
returns trigger
language plpgsql
as $$
begin
  new.matricula := upper(regexp_replace(btrim(new.matricula), '[[:space:]]+', '', 'g'));
  if new.matricula is null
     or length(new.matricula) < 2
     or length(new.matricula) > 32
     or new.matricula !~ '^[A-Z0-9][A-Z0-9._/-]*$' then
    raise exception 'Matrícula de agente inválida.';
  end if;
  return new;
end;
$$;

drop trigger if exists agentes_normalizar_matricula on public.agentes;
create trigger agentes_normalizar_matricula
before insert or update of matricula on public.agentes
for each row execute function public.normalizar_matricula_agente();

-- Canonicaliza registros existentes antes de impor unicidade sem diferenciar caixa/espaços.
update public.agentes
set matricula = upper(regexp_replace(btrim(matricula), '[[:space:]]+', '', 'g'))
where matricula is distinct from upper(regexp_replace(btrim(matricula), '[[:space:]]+', '', 'g'));

do $$
begin
  if exists (
    select 1
    from public.agentes
    group by upper(regexp_replace(btrim(matricula), '[[:space:]]+', '', 'g'))
    having count(*) > 1
  ) then
    raise exception 'Há matrículas duplicadas após normalização; corrija os registros de agentes antes de aplicar esta migração.';
  end if;
end;
$$;

create unique index if not exists agentes_matricula_normalizada_uidx
  on public.agentes (upper(regexp_replace(btrim(matricula), '[[:space:]]+', '', 'g')));

comment on column public.agentes.matricula is 'Identificador de login dos agentes; normalizado em maiúsculas e sem espaços.';
comment on column public.usuarios.cpf is 'CPF usado no login de vítimas; opcional para contas de agente.';
