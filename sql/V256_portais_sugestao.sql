-- V256: tela de portais ja vem com os dados do cadastro da empresa
create or replace function public.ci360_portais_painel(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
 if not private.ci360_pode_portais(p_empresa) then raise exception 'Sem acesso aos portais desta empresa.' using errcode='42501'; end if;
 return jsonb_build_object(
  'config',(select to_jsonb(c)-'imobiliaria_id' from public.ci360_portais_config c where c.imobiliaria_id=p_empresa),
  'sugestao',(select jsonb_build_object('contato_nome',e.nome,'contato_telefone',t.whatsapp,'creci',case when t.creci !~* 'teste' then t.creci end,'site','https://'||nullif(trim(t.dominio_personalizado),'')) from public.imobiliarias e left join public.tenant_configuracoes t on t.imobiliaria_id=e.id where e.id=p_empresa),
  'contatos',(select coalesce(jsonb_object_agg(q.portal,jsonb_build_object('total',q.n,'ultimo',q.u)),'{}') from (select portal,count(*) n,max(recebido_em) u from private.ci360_portais_contatos where imobiliaria_id=p_empresa group by portal) q),
  'itens',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'titulo',i.titulo,'construtora',i.construtora,'status',i.status,'bairro',i.bairro,'cidade',i.cidade,'cep',i.cep,'preco',i.preco,'area_min',i.area_min,'area_max',i.area_max,'quartos',i.quartos,'vagas',i.vagas_opcoes,'descricao',i.descricao,
    'anuncio',case when a.id is null then null else to_jsonb(a)-'imobiliaria_id'-'atualizado_por' end,'faltam',to_jsonb(private.ci360_portal_pendencias(i,a))) order by coalesce(a.ligado,false) desc,cardinality(private.ci360_portal_pendencias(i,a)),i.titulo),'[]')
   from public.imoveis i left join public.ci360_portais_anuncios a on a.imovel_id=i.id and a.imobiliaria_id=p_empresa
   where i.id in(select private.ci360_imoveis_da_empresa(p_empresa))));
end $$;
