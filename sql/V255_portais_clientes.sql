-- V255: portais para as empresas clientes: arquivo do Chaves na Mao e recebimento de contatos (Grupo OLX e Chaves na Mao)
alter table public.ci360_portais_config
 add column cnm_ativo boolean not null default false,
 add column cnm_ultima_leitura timestamptz,
 add column cnm_leituras integer not null default 0,
 add column leads_chave uuid not null unique default gen_random_uuid();

create table private.ci360_portais_contatos(
 id uuid primary key default gen_random_uuid(),
 imobiliaria_id uuid not null references public.imobiliarias(id) on delete cascade,
 portal text not null check(portal in('olx','chavesnamao')),
 externo_id text not null,
 lead_id uuid references public.leads(id) on delete set null,
 repetido boolean not null default false,
 imovel text, tipo text, payload jsonb not null,
 recebido_em timestamptz not null default now(),
 unique(imobiliaria_id,portal,externo_id));
create index on private.ci360_portais_contatos(lead_id);
alter table private.ci360_portais_contatos enable row level security;
revoke all on private.ci360_portais_contatos from public,anon,authenticated;

create or replace function private.ci360_portal_pendencias(i public.imoveis, a public.ci360_portais_anuncios) returns text[] language sql immutable set search_path to '' as $$
 select array_remove(array[
  case when not coalesce(i.publicado,false) then 'Imóvel não está publicado no site' end,
  case when coalesce(i.tipo,'') !~* '(apartamento|casa|sobrado|cobertura|st[uú]dio|kitnet|flat|loft)' then 'Tipo de imóvel ainda não aceito nos portais' end,
  case when coalesce(i.status,'') ~* '(breve|futuro|pendente)' then 'Breve ou futuro lançamento não pode ser anunciado' end,
  case when coalesce(i.preco,0)<=0 then 'Preço' end,
  case when coalesce(i.cep,'') !~ '^\d{5}-?\d{3}$' then 'CEP' end,
  case when coalesce(trim(i.bairro),'')='' or coalesce(trim(i.cidade),'')='' or coalesce(i.uf,'') !~ '^[A-Za-z]{2}$' then 'Bairro, cidade ou estado' end,
  case when coalesce(a.area,0)<=0 then 'Área útil' end,
  case when a.quartos is null then 'Quartos' end,
  case when coalesce(a.banheiros,0)<=0 then 'Banheiros' end,
  case when coalesce(length(trim(a.titulo)),0) not between 10 and 100 then 'Título (10 a 100 letras)' end,
  case when coalesce(length(trim(a.descricao)),0) not between 50 and 2500 then 'Descrição (50 a 2.500 letras)' end,
  case when coalesce(cardinality(a.fotos),0)<5 then 'Pelo menos 5 fotos escolhidas' end,
  case when i.cidade ilike 's_o paulo' and a.enquadramento is null then 'Tipo da unidade (HIS, HMP, R2V ou livre)' end,
  case when coalesce(i.status,'') !~* 'pronto' and coalesce(trim(a.registro_incorporacao),'')='' then 'Número do registro de incorporação' end,
  case when coalesce(trim(a.autorizacao),'')='' then 'Autorização da construtora ou do dono' end],null) $$;

drop function public.ci360_portais_feed(uuid);
create function public.ci360_portais_feed(p_chave uuid, p_portal text default 'olx', p_contar boolean default true) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.ci360_portais_config; r jsonb; ligada boolean;
begin
 if p_portal not in('olx','chavesnamao') then return null; end if;
 select * into c from public.ci360_portais_config where chave=p_chave;
 if not found then return null; end if;
 if p_contar then
  if p_portal='olx' then update public.ci360_portais_config set ultima_leitura=now(),leituras=leituras+1 where chave=p_chave;
  else update public.ci360_portais_config set cnm_ultima_leitura=now(),cnm_leituras=cnm_leituras+1 where chave=p_chave; end if;
 end if;
 ligada:=case when p_portal='olx' then c.ativo else c.cnm_ativo end;
 if ligada and private.ci360_tem_modulo(c.imobiliaria_id,'real_estate_operations') then
  select jsonb_agg(jsonb_build_object('id',a.id,'titulo',a.titulo,'descricao',a.descricao,'area',a.area,'quartos',a.quartos,'banheiros',a.banheiros,'vagas',a.vagas,'enquadramento',a.enquadramento,'registro',a.registro_incorporacao,'fotos',a.fotos,'preco',floor(i.preco),'bairro',i.bairro,'cidade',i.cidade,'uf',upper(i.uf),'cep',i.cep,'tipo',i.tipo,'imovel',i.id,'atualizado',to_char(a.atualizado_em at time zone 'America/Sao_Paulo','YYYY-MM-DD HH24:MI:SS')) order by a.id) into r
   from public.ci360_portais_anuncios a join public.imoveis i on i.id=a.imovel_id
   where a.imobiliaria_id=c.imobiliaria_id and a.ligado and i.id in(select private.ci360_imoveis_da_empresa(c.imobiliaria_id)) and cardinality(private.ci360_portal_pendencias(i,a))=0;
 end if;
 return jsonb_build_object('empresa',(select nome from public.imobiliarias where id=c.imobiliaria_id),'nome',c.contato_nome,'email',c.contato_email,'telefone',c.contato_telefone,'creci',c.creci,'site',rtrim(c.site,'/'),'itens',coalesce(r,'[]'));
end $$;

-- Recebe um contato do portal. Devolve o codigo HTTP que o portal deve ver.
create function public.ci360_portais_contato(p_chave uuid, p_portal text, p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare e uuid; ext text; tp text; ref text; im public.imoveis; v_nome text; tel text; mail text; msg text; obs text; id0 uuid; aceita boolean; novo boolean:=false; rede text;
begin
 select imobiliaria_id into e from public.ci360_portais_config where leads_chave=p_chave;
 if e is null then return jsonb_build_object('http',404); end if;
 if jsonb_typeof(p) is distinct from 'object' then return jsonb_build_object('http',400,'erro','Corpo invalido'); end if;
 if p_portal='olx' then
  ext:=p->>'originLeadId'; ref:=p->>'clientListingId'; rede:='Grupo OLX (ZAP, VivaReal, OLX)';
  tp:=case when p->>'leadOrigin'='MCMV_OLX' then 'MCMV_OLX' else p->'extraData'->>'leadType' end;
  if coalesce(trim(ref),'')='' and coalesce(tp,'') not in('MCMV_OLX','LEAD_FINANCING') then return jsonb_build_object('http',400,'erro','Falta clientListingId'); end if;
  tel:=regexp_replace(coalesce(p->>'phone',''),'\D','','g');
  if length(tel) in(8,9) then tel:=regexp_replace(coalesce(p->>'ddd',''),'\D','','g')||tel; end if;
  if length(tel)<10 then tel:=regexp_replace(coalesce(p->>'phoneNumber',''),'\D','','g'); end if;
 elsif p_portal='chavesnamao' then
  if coalesce(p->>'segment','REALTY')<>'REALTY' then return jsonb_build_object('http',200,'ignorado',true); end if;
  ext:=p->>'id'; ref:=p->'ad'->>'reference'; tp:=p->>'proposeTypeName'; rede:='Chaves na Mão';
  tel:=regexp_replace(coalesce(p->>'phone',''),'\D','','g');
 else return jsonb_build_object('http',404); end if;
 if coalesce(trim(ext),'')='' then return jsonb_build_object('http',400,'erro','Falta o codigo do contato'); end if;

 perform pg_advisory_xact_lock(hashtext('ci360_rodizio_'||e::text));
 if exists(select 1 from private.ci360_portais_contatos where imobiliaria_id=e and portal=p_portal and externo_id=ext) then return jsonb_build_object('http',200,'duplicado',true); end if;

 select i.* into im from public.ci360_portais_anuncios a join public.imoveis i on i.id=a.imovel_id where a.imobiliaria_id=e and a.id::text=lower(trim(ref));
 if length(tel) in(10,11) then tel:='55'||tel; end if;
 if tel !~ '^55[1-9][0-9][2-9][0-9]{7,8}$' then tel:=null; end if;
 v_nome:=left(trim(coalesce(p->>'name','')),120); if length(v_nome)<2 then v_nome:='Contato do portal'; end if;
 mail:=nullif(left(trim(coalesce(p->>'email','')),150),''); msg:=nullif(left(trim(coalesce(p->>'message','')),2000),'');
 -- Quem so viu o telefone ou fez simulacao nao pediu contato desta empresa: entra sem autorizacao e a gestao decide
 aceita:=coalesce(tp,'') not in('PHONE_VIEW','MCMV_OLX','LEAD_FINANCING');
 obs:=concat_ws(' ','Contato recebido do portal '||rede||'.','Tipo: '||nullif(tp,'')||'.','E-mail: '||mail||'.',case when im.id is null and nullif(trim(ref),'') is not null then 'Código do anúncio: '||left(ref,60)||'.' end);

 if tel is not null then select l.id into id0 from public.leads l where l.imobiliaria_id=e and l.telefone in(tel,substr(tel,3)) order by l.criado_em desc limit 1; end if;
 if id0 is not null then
  update public.leads set ultima_interacao_em=now(),consentimento=consentimento or aceita,
   observacoes=left(concat_ws(E'\n',observacoes,to_char(now() at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI')||': '||obs||coalesce(' Imóvel: '||im.titulo||'.','')||coalesce(' Mensagem: '||msg,'')),8000) where id=id0;
 else
  novo:=true;
  insert into public.leads(nome,telefone,empreendimento,origem,mensagem,consentimento,observacoes,utm_source,utm_medium,imobiliaria_id,canal_origem,anuncio_id)
   values(v_nome,tel,im.titulo,'Portal',msg,aceita,obs,case p_portal when 'olx' then 'grupo_olx' else 'chaves_na_mao' end,'portal',e,'portal',left(ref,100)) returning leads.id into id0;
 end if;
 insert into private.ci360_portais_contatos(imobiliaria_id,portal,externo_id,lead_id,repetido,imovel,tipo,payload) values(e,p_portal,ext,id0,not novo,im.titulo,tp,p);
 if novo and tel is not null then
  begin perform 1 from private.ci360_recebimento_alocar(e,id0,im.construtora,false);
  exception when others then raise warning 'ci360 portais: distribuicao falhou para % (%)',id0,sqlerrm; end;
 end if;
 return jsonb_build_object('http',200,'novo',novo);
end $$;

create or replace function public.ci360_portais_painel(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
 if not private.ci360_pode_portais(p_empresa) then raise exception 'Sem acesso aos portais desta empresa.' using errcode='42501'; end if;
 return jsonb_build_object(
  'config',(select to_jsonb(c)-'imobiliaria_id' from public.ci360_portais_config c where c.imobiliaria_id=p_empresa),
  'contatos',(select coalesce(jsonb_object_agg(q.portal,jsonb_build_object('total',q.n,'ultimo',q.u)),'{}') from (select portal,count(*) n,max(recebido_em) u from private.ci360_portais_contatos where imobiliaria_id=p_empresa group by portal) q),
  'itens',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'titulo',i.titulo,'construtora',i.construtora,'status',i.status,'bairro',i.bairro,'cidade',i.cidade,'cep',i.cep,'preco',i.preco,'area_min',i.area_min,'area_max',i.area_max,'quartos',i.quartos,'vagas',i.vagas_opcoes,'descricao',i.descricao,
    'anuncio',case when a.id is null then null else to_jsonb(a)-'imobiliaria_id'-'atualizado_por' end,'faltam',to_jsonb(private.ci360_portal_pendencias(i,a))) order by coalesce(a.ligado,false) desc,cardinality(private.ci360_portal_pendencias(i,a)),i.titulo),'[]')
   from public.imoveis i left join public.ci360_portais_anuncios a on a.imovel_id=i.id and a.imobiliaria_id=p_empresa
   where i.id in(select private.ci360_imoveis_da_empresa(p_empresa))));
end $$;

create or replace function public.ci360_portais_config_salvar(p_empresa uuid,p_dados jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare c public.ci360_portais_config;
begin
 if not private.ci360_pode_portais(p_empresa) then raise exception 'Somente o administrador pode mudar os portais.' using errcode='42501'; end if;
 insert into public.ci360_portais_config(imobiliaria_id) values(p_empresa) on conflict do nothing;
 update public.ci360_portais_config set
  contato_nome=case when p_dados?'contato_nome' then nullif(left(trim(p_dados->>'contato_nome'),100),'') else contato_nome end,
  contato_email=case when p_dados?'contato_email' then nullif(left(lower(trim(p_dados->>'contato_email')),150),'') else contato_email end,
  contato_telefone=case when p_dados?'contato_telefone' then nullif(left(trim(p_dados->>'contato_telefone'),30),'') else contato_telefone end,
  creci=case when p_dados?'creci' then nullif(left(trim(p_dados->>'creci'),30),'') else creci end,
  site=case when p_dados?'site' then nullif(rtrim(left(trim(p_dados->>'site'),200),'/'),'') else site end,
  ativo=case when p_dados?'ativo' then (p_dados->>'ativo')::boolean else ativo end,
  cnm_ativo=case when p_dados?'cnm_ativo' then (p_dados->>'cnm_ativo')::boolean else cnm_ativo end, atualizado_em=now()
  where imobiliaria_id=p_empresa returning * into c;
 if c.contato_email is not null and c.contato_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
 if c.site is not null and c.site !~ '^https://' then raise exception 'O site precisa começar com https://'; end if;
 if (c.ativo or c.cnm_ativo) and (c.contato_nome is null or c.contato_email is null or c.contato_telefone is null or c.creci is null) then raise exception 'Preencha nome, e-mail, telefone e CRECI antes de ligar.'; end if;
end $$;

revoke all on function public.ci360_portais_feed(uuid,text,boolean),public.ci360_portais_contato(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ci360_portais_feed(uuid,text,boolean),public.ci360_portais_contato(uuid,text,jsonb) to service_role;
