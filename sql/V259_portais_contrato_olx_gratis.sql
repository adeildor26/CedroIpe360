-- V259: resumo. O texto completo esta na migracao ci360_v259_portais_contrato_e_olx_gratis (Supabase).
alter table public.ci360_portais_config add column if not exists contratados text[] not null default '{}' check(contratados <@ array['olx','chavesnamao']);
alter table public.ci360_portais_anuncios add column if not exists olx_gratis_link text, add column if not exists olx_gratis_em timestamptz;
