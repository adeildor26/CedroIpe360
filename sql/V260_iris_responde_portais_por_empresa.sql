-- V260 | Iris atende os contatos dos portais no WhatsApp de cada empresa (imobiliaria ou construtora)
alter table public.ci360_portais_config add column if not exists iris_ativa boolean not null default true;
alter table private.ci360_wa_canais add column if not exists chave uuid not null default gen_random_uuid();

create table private.ci360_portais_iris(
 id bigint generated always as identity primary key, imobiliaria_id uuid not null references public.imobiliarias(id),
 lead_id uuid not null references public.leads(id) on delete cascade, telefone text not null, texto text not null,
 status text not null default 'pendente' check(status in('pendente','enviando','enviado','erro','cancelado')),
 criado_em timestamptz not null default now(), pego_em timestamptz, enviado_em timestamptz, erro text, ref text);
create index on private.ci360_portais_iris(status,criado_em);
create index on private.ci360_portais_iris(lead_id);
create index on private.ci360_portais_iris(imobiliaria_id,telefone,criado_em);
create table private.ci360_wa_recebidas(imobiliaria_id uuid not null references public.imobiliarias(id) on delete cascade, mensagem_id text not null, em timestamptz not null default now(), primary key(imobiliaria_id,mensagem_id));
create table private.ci360_wa_silencio(imobiliaria_id uuid not null references public.imobiliarias(id) on delete cascade, telefone text not null, ate timestamptz not null, primary key(imobiliaria_id,telefone));
alter table private.ci360_portais_iris enable row level security;
alter table private.ci360_wa_recebidas enable row level security;
alter table private.ci360_wa_silencio enable row level security;

create function private.ci360_wa_sessao(p_empresa uuid,p_tel text) returns text language sql immutable set search_path to '' as
$$ select 'wa-'||left(replace(p_empresa::text,'-',''),12)||'-'||p_tel $$;

-- Coloca na fila a primeira mensagem da Iris para quem pediu contato no portal
create function private.ci360_portal_iris_fila(p_empresa uuid,p_lead uuid,p_tel text,p_nome text,p_imovel text,p_portal text,p_origem text) returns boolean
language plpgsql security definer set search_path to '' as $f$
declare v_marca text; v_slug text; v_nome text; v_onde text;
begin
 if coalesce(p_tel,'') !~ '^55[1-9][0-9]9[0-9]{8}$' then return false; end if;
 if not exists(select from public.ci360_portais_config where imobiliaria_id=p_empresa and iris_ativa)
  or not exists(select from private.ci360_wa_canais where imobiliaria_id=p_empresa and ativo and instancia is not null)
  or not exists(select from public.leads where id=p_lead and imobiliaria_id=p_empresa and consentimento and status in('Novo','Em atendimento'))
  or exists(select from public.crm_atendimento_controle where lead_id=p_lead and modo='HUMANO')
  or exists(select from private.ci360_portais_iris where imobiliaria_id=p_empresa and telefone=p_tel and criado_em>now()-interval '24 hours') then return false; end if;
 select i.slug,coalesce(nullif(c.nome_exibicao,''),i.nome) into v_slug,v_marca from public.imobiliarias i left join public.tenant_configuracoes c on c.imobiliaria_id=i.id where i.id=p_empresa;
 v_nome:=initcap(substring(trim(coalesce(p_nome,'')) from '^[A-Za-zÀ-ÿ]{2,20}'));
 if v_nome ~* '^(contato|cliente|lead|teste|sem)$' then v_nome:=null; end if;
 v_onde:=case when p_portal='chavesnamao' then 'no Chaves na Mão' when p_origem ~* 'viva' then 'no VivaReal' when p_origem ~* 'zap' then 'no ZAP Imóveis' else 'no portal de imóveis' end;
 insert into private.ci360_portais_iris(imobiliaria_id,lead_id,telefone,texto) values(p_empresa,p_lead,p_tel,
  'Olá'||coalesce(', '||v_nome,'')||'! Aqui é a Íris, assistente digital '||case when v_slug='eduardo-miguel' then 'do ' else 'da ' end||v_marca||'. Recebi seu interesse '||
  coalesce('no *'||nullif(p_imovel,'')||'*','em um dos nossos imóveis')||' pelo anúncio '||v_onde||E'.\n\nQuer saber sobre valor, localização ou simulação?\n\n_Se não quiser receber mensagens, responda SAIR._');
 return true;
end $f$;

create function private.ci360_portal_iris_pegar() returns table(envio_id bigint,number text,text text,"messageId" text,instancia text)
language plpgsql security definer set search_path to '' as $f$
declare a record; t time:=(now() at time zone 'America/Sao_Paulo')::time;
begin
 update private.ci360_portais_iris set status='erro',erro='Sem confirmação do envio' where status='enviando' and pego_em<now()-interval '10 minutes';
 update private.ci360_portais_iris q set status='cancelado',erro='Atendido por pessoa, sem autorização, desligado ou passou de 24 h' where q.status='pendente' and (q.criado_em<now()-interval '24 hours'
  or not exists(select from public.leads l where l.id=q.lead_id and l.consentimento and l.status in('Novo','Em atendimento'))
  or exists(select from public.crm_atendimento_controle x where x.lead_id=q.lead_id and x.modo='HUMANO')
  or not exists(select from public.ci360_portais_config c where c.imobiliaria_id=q.imobiliaria_id and c.iris_ativa));
 if t<time '08:00' or t>=time '21:00' or exists(select from private.ci360_portais_iris where status='enviando') then return; end if;
 select q.id,q.telefone,q.texto,c.instancia inst into a from private.ci360_portais_iris q join private.ci360_wa_canais c on c.imobiliaria_id=q.imobiliaria_id and c.ativo and c.instancia is not null
  where q.status='pendente' order by q.criado_em,q.id limit 1 for update of q skip locked;
 if a.id is null then return; end if;
 update private.ci360_portais_iris set status='enviando',pego_em=now() where id=a.id;
 return query select -1000000000000-a.id,a.telefone,a.texto,'PORTAL-'||a.id::text,a.inst;
end $f$;

create function private.ci360_portal_iris_resultado(p_id bigint,p_ok boolean,p_ref text,p_erro text) returns integer
language plpgsql security definer set search_path to '' as $f$
declare q private.ci360_portais_iris; v_slug text;
begin
 update private.ci360_portais_iris set status=case when p_ok then 'enviado' else 'erro' end,enviado_em=case when p_ok then now() end,erro=case when p_ok then null else left(coalesce(nullif(p_erro,''),'Falha no envio'),300) end,ref=p_ref
  where id=p_id and status='enviando' returning * into q;
 if q.id is null then return 0; end if;
 if p_ok then
  select slug into v_slug from public.imobiliarias where id=q.imobiliaria_id;
  -- a conversa da Iris continua sabendo qual imovel a pessoa viu
  insert into public.ci360_agente_memoria(session_id,message) values(case when v_slug='cedro-ipe' then 'ci360-homologacao:'||q.imobiliaria_id||':'||q.telefone else 'ci360-site:'||v_slug||':'||private.ci360_wa_sessao(q.imobiliaria_id,q.telefone) end,
   jsonb_build_object('type','ai','content',q.texto,'tool_calls','[]'::jsonb,'additional_kwargs','{}'::jsonb,'response_metadata','{}'::jsonb,'invalid_tool_calls','[]'::jsonb));
  update public.leads set ultima_interacao_em=now(),primeira_resposta_em=coalesce(primeira_resposta_em,now()) where id=q.lead_id;
 end if;
 return 1;
end $f$;

-- Mensagem recebida no WhatsApp de uma empresa (menos a CedroIpe, que tem fluxo proprio)
create function public.ci360_wa_empresa_entrada(p_instancia text,p_chave text,p_tel text,p_nome text,p_texto text,p_msg text,p_dono boolean) returns jsonb
language plpgsql security definer set search_path to '' as $f$
declare e uuid; v_slug text; v_lead public.leads; v_ses text; c jsonb; v_txt text:=left(trim(coalesce(p_texto,'')),600); v_novo boolean:=false; v_nome text:=nullif(left(trim(coalesce(p_nome,'')),80),'');
begin
 select w.imobiliaria_id,i.slug into e,v_slug from private.ci360_wa_canais w join public.imobiliarias i on i.id=w.imobiliaria_id where w.ativo and w.instancia=p_instancia and w.chave::text=p_chave and i.slug<>'cedro-ipe';
 if e is null then return jsonb_build_object('ok',false,'motivo','canal'); end if;
 if coalesce(p_tel,'') !~ '^55[1-9][0-9][2-9][0-9]{7,8}$' or coalesce(p_msg,'')='' then return jsonb_build_object('ok',false,'motivo','entrada'); end if;
 if p_dono then
  insert into private.ci360_wa_silencio values(e,p_tel,now()+interval '24 hours') on conflict(imobiliaria_id,telefone) do update set ate=excluded.ate;
  return jsonb_build_object('ok',false,'motivo','dono');
 end if;
 insert into private.ci360_wa_recebidas(imobiliaria_id,mensagem_id) values(e,left(p_msg,120)) on conflict do nothing;
 if not found then return jsonb_build_object('ok',false,'motivo','repetida'); end if;
 delete from private.ci360_wa_recebidas where em<now()-interval '7 days';
 if v_txt='' then return jsonb_build_object('ok',false,'motivo','vazia'); end if;
 perform pg_advisory_xact_lock(hashtext('ci360_wa_'||e::text||p_tel));
 select * into v_lead from public.leads l where l.imobiliaria_id=e and regexp_replace(coalesce(l.telefone,''),'\D','','g') in(p_tel,substr(p_tel,3)) order by l.criado_em desc limit 1;
 if v_txt ~* '^\s*(sair|stop|parar|cancelar|descadastrar)[\s.!]*$' then
  if v_lead.id is not null then update public.leads set consentimento=false,status='Descartado',ultima_interacao_em=now() where id=v_lead.id; end if;
  return jsonb_build_object('ok',true,'fixa','Tudo bem! Não vamos mais enviar mensagens. Se precisar, é só chamar a nossa equipe.','lead_id',v_lead.id);
 end if;
 if exists(select from private.ci360_wa_silencio where imobiliaria_id=e and telefone=p_tel and ate>now()) then return jsonb_build_object('ok',false,'motivo','pessoa atendendo'); end if;
 if v_lead.id is null then
  insert into public.leads(nome,telefone,origem,canal_origem,mensagem,consentimento,status,imobiliaria_id,observacoes) values(coalesce(v_nome,'Contato do WhatsApp'),p_tel,'WhatsApp','whatsapp',v_txt,true,'Novo',e,'Chamou no WhatsApp da empresa e conversou com a Íris.') returning * into v_lead;
  v_novo:=true;
  begin perform 1 from private.ci360_recebimento_alocar(e,v_lead.id,null,false); exception when others then raise warning 'ci360 wa empresa: distribuicao falhou %',sqlerrm; end;
 else
  if not coalesce(v_lead.consentimento,false) then return jsonb_build_object('ok',false,'motivo','sem autorizacao'); end if;
  if exists(select from public.crm_atendimento_controle where lead_id=v_lead.id and modo='HUMANO') then return jsonb_build_object('ok',false,'motivo','pessoa atendendo'); end if;
  update public.leads set ultima_interacao_em=now() where id=v_lead.id;
 end if;
 v_ses:=private.ci360_wa_sessao(e,p_tel);
 if v_lead.nome not in('Contato do portal','Contato do WhatsApp','Visitante do site') then v_nome:=v_lead.nome; end if;
 insert into private.ci360_site_chat_sessoes(sessao,imobiliaria_id,lead_id,nome,telefone,pagina) values(v_ses,e,v_lead.id,v_nome,p_tel,'whatsapp')
  on conflict(sessao) do update set lead_id=excluded.lead_id,telefone=excluded.telefone,nome=coalesce(private.ci360_site_chat_sessoes.nome,excluded.nome),
   mensagens=case when private.ci360_site_chat_sessoes.atualizado_em<now()-interval '24 hours' then 0 else private.ci360_site_chat_sessoes.mensagens end;
 c:=public.ci360_site_chat_contexto(v_slug,v_ses,v_txt,v_nome,null);
 if not coalesce((c->>'ok')::boolean,false) then return c; end if;
 return c||jsonb_build_object('lead_novo',v_novo,'interesse',v_lead.empreendimento);
end $f$;

-- Encaixa a primeira mensagem na fila de envio que ja existe e no recebimento dos portais
do $d$
declare o text; n text;
begin
 o:=pg_get_functiondef('private.ci360_disparo_pegar()'::regprocedure);
 n:=replace(o,'  return query select * from private.ci360_aviso_pegar();','  -- V260: primeiro quem pediu contato no portal'||chr(10)||'  return query select * from private.ci360_portal_iris_pegar();'||chr(10)||'  if found then return; end if;'||chr(10)||'  return query select * from private.ci360_aviso_pegar();');
 if n=o then raise exception 'pegar'; end if; execute n;
 o:=pg_get_functiondef('private.ci360_disparo_resultado(bigint,boolean,text,text)'::regprocedure);
 n:=replace(o,'  if p_id<0 then','  if p_id< -1000000000000 then return private.ci360_portal_iris_resultado(-p_id-1000000000000,p_ok,p_ref,p_erro); end if;'||chr(10)||'  if p_id<0 then');
 if n=o then raise exception 'resultado'; end if; execute n;
 o:=pg_get_functiondef('public.ci360_portais_contato(uuid,text,jsonb)'::regprocedure);
 n:=replace(o,' return jsonb_build_object(''http'',200,''novo'',novo);',' if aceita then'||chr(10)||'  begin perform private.ci360_portal_iris_fila(e,id0,tel,v_nome,im.titulo,p_portal,p->>''leadOrigin'');'||chr(10)||'  exception when others then raise warning ''ci360 portais: Iris falhou para % (%)'',id0,sqlerrm; end;'||chr(10)||' end if;'||chr(10)||' return jsonb_build_object(''http'',200,''novo'',novo);');
 if n=o then raise exception 'contato'; end if; execute n;
end $d$;

revoke all on function private.ci360_wa_sessao(uuid,text),private.ci360_portal_iris_fila(uuid,uuid,text,text,text,text,text),private.ci360_portal_iris_pegar(),private.ci360_portal_iris_resultado(bigint,boolean,text,text),public.ci360_wa_empresa_entrada(text,text,text,text,text,text,boolean) from public,anon,authenticated;
revoke all on private.ci360_portais_iris,private.ci360_wa_recebidas,private.ci360_wa_silencio from public,anon,authenticated;
