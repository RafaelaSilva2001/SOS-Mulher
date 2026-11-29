-- Keep completed occurrences out of the one-active-call-per-victim index.
create unique index if not exists ocorrencias_uma_ativa_por_vitima_v2_idx
  on public.ocorrencias (usuario_vitima_id)
  where status <> 'finalizada';

drop index if exists public.ocorrencias_uma_ativa_por_vitima_idx;

alter index public.ocorrencias_uma_ativa_por_vitima_v2_idx
  rename to ocorrencias_uma_ativa_por_vitima_idx;