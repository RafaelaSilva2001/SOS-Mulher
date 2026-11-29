alter table public.usuarios
  add column if not exists cpf text;

alter table public.usuarios
  alter column cpf drop not null;

-- Keep any legacy values while allowing victim rows to omit matricula.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'usuarios'
      and column_name = 'matricula'
  ) then
    alter table public.usuarios
      alter column matricula drop not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.usuarios'::regclass
      and contype = 'c'
      and position('^[0-9]{11}$' in pg_get_constraintdef(oid)) > 0
  ) then
    alter table public.usuarios
      add constraint usuarios_cpf_format_check
      check (cpf is null or cpf ~ '^[0-9]{11}$');
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_attribute a
      on a.attrelid = i.indrelid
      and a.attnum = i.indkey[0]
    where i.indrelid = 'public.usuarios'::regclass
      and i.indisunique
      and i.indnatts = 1
      and a.attname = 'cpf'
      and not a.attisdropped
  ) then
    create unique index if not exists usuarios_cpf_unique_idx
      on public.usuarios (cpf)
      where cpf is not null;
  end if;
end
$$;