alter table public.perfis_vitimas
  add column cep text,
  add constraint perfis_vitimas_cep_format_check
    check (cep is null or cep ~ '^[0-9]{8}$');