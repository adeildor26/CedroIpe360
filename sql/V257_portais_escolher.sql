-- V257: o portal passa a ser escolhido por imovel. O texto completo de ci360_portais_escolher esta na migracao
-- ci360_v257_portais_escolher_por_imovel (Supabase); a leitura dos anuncios ganhou o filtro p_portal=any(a.portais).
alter table public.ci360_portais_anuncios add column if not exists portais text[] not null default '{olx,chavesnamao}' check(portais <@ array['olx','chavesnamao']);
