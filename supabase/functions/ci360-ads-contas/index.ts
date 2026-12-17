const env=(name:string)=>Deno.env.get(name)||'';
const base=env('SUPABASE_URL'),sr=env('SUPABASE_SERVICE_ROLE_KEY'),origin='https://cedroipeimoveis.pages.dev',callback=origin+'/api/meta/retorno';
// V148: todas as empresas (cada administrador só na própria empresa) · Meta pede ads_read + ads_management · token de 60 dias
const ORIGENS=[origin,'https://madami-kazzas.pages.dev'];
const mk=(o:string)=>({'Access-Control-Allow-Origin':ORIGENS.includes(o)?o:origin,'Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const rpc=async(name:string,body:object)=>{const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:sr,Authorization:'Bearer '+sr,'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error();return r.json()};
const rest=async(path:string,init:RequestInit={})=>{const r=await fetch(base+'/rest/v1/'+path,{...init,headers:{apikey:sr,Authorization:'Bearer '+sr,'Content-Type':'application/json',Prefer:'return=representation',...(init.headers||{})}});if(!r.ok)throw Error('db '+r.status);return r.json()};
const GRAPH='https://graph.facebook.com/v27.0';
const gcall=async(token:string,path:string,params:Record<string,unknown>={},method='POST')=>{const p=new URLSearchParams();for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null)p.set(k,typeof v==='string'?v:JSON.stringify(v));p.set('access_token',token);
 const r=method==='GET'?await fetch(GRAPH+path+'?'+p):await fetch(GRAPH+path,{method,body:p});const d=await r.json().catch(()=>({}));
 if(!r.ok||d.error){const e=d.error||{};throw Error((e.error_user_title?e.error_user_title+': ':'')+(e.error_user_msg||e.message||'Erro da Meta ('+r.status+')'))}return d};
const semAcento=(t:string)=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
// V150: publica na Meta uma campanha APROVADA no CRM — sempre PAUSADA (categoria especial Habitação, público amplo)
async function publicarMeta(empresa:string,campanha:string,uid:string,post=''){
 if(post&&!/^\d+(_\d+)?$/.test(post))throw Error('Post inválido.');
 if(!UUID.test(campanha))throw Error('Campanha inválida.');
 const [c]=await rest('ci360_ads_campanhas?id=eq.'+campanha+'&imobiliaria_id=eq.'+empresa+'&select=*');
 if(!c)throw Error('Campanha não encontrada nesta empresa.');
 if(c.id_externo_meta)throw Error('Esta campanha já foi enviada para a Meta (campanha '+c.id_externo_meta+').');
 if(c.status!=='aprovada')throw Error('Só campanhas aprovadas podem ser publicadas. Situação atual: '+c.status+'.');
 if(!(c.plataformas||[]).includes('meta_ads'))throw Error('Esta campanha não inclui Facebook/Instagram.');
 const cred=await rpc('ci360_ads_credencial',{p_empresa:empresa,p_provedor:'meta_ads'});
 if(!cred?.credencial)throw Error('Conecte a conta de anúncios da Meta em Marketing → Tráfego pago.');
 const [integ]=await rest('tenant_integracoes?imobiliaria_id=eq.'+empresa+'&provedor=eq.meta&select=identificador,configuracao,ativo');
 if(!integ?.identificador||integ.ativo===false)throw Error('Conecte a Página do Facebook da empresa (Redes sociais → Conectar Facebook e Instagram) antes de publicar.');
 const trava=await rest('ci360_ads_campanhas?id=eq.'+campanha+'&status=eq.aprovada&id_externo_meta=is.null',{method:'PATCH',body:JSON.stringify({status:'em_publicacao',atualizado_em:new Date().toISOString()})});
 if(!trava.length)throw Error('A campanha mudou de situação. Atualize a tela.');
 const tk=cred.credencial,act='/act_'+cred.conta,criados:string[]=[];
 try{
  // destino: página única da empresa (domínio próprio quando houver) com utm da Meta
  // V150g: na Meta o anúncio sempre leva à página única do imóvel (Iris + WhatsApp); sem imóvel, usa o destino da campanha
  const slug=String(c.nome||'imovel').split(' · ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40);
  let link=c.imovel_id?origin+'/imovel.html?id='+encodeURIComponent(c.imovel_id)+'&lp=1&utm_medium=paid&utm_campaign='+slug:(c.destino==='whatsapp'?'https://wa.me/'+String(c.whatsapp||'').replace(/\D/g,''):String(c.destino_url||''));
  if(!/^https:\/\//.test(link))throw Error('Campanha sem página de destino HTTPS.');
  const u=new URL(link);
  if(!/^https:\/\/wa\.me\//.test(link)){const [tc]=await rest('tenant_configuracoes?imobiliaria_id=eq.'+empresa+'&select=dominio_personalizado');const dom=tc?.dominio_personalizado;if(dom&&/\.pages\.dev$|cedroipe/i.test(u.host)&&u.host!==dom)u.host=dom;
   u.searchParams.set('utm_source','facebook');if(!u.searchParams.get('utm_medium'))u.searchParams.set('utm_medium','paid');}
  link=u.toString();
  // cidade (raio mínimo de 25 km exigido na categoria Habitação)
  const cidade=String(c.cidade||'').trim();if(!cidade)throw Error('Campanha sem cidade.');
  const busca=await gcall(tk,'/search',{type:'adgeolocation',location_types:['city'],q:cidade,country_code:'BR',limit:10},'GET');
  const alvo=(busca.data||[]).find((x:any)=>semAcento(x.name)===semAcento(cidade))||(busca.data||[])[0];
  if(!alvo?.key)throw Error('A Meta não encontrou a cidade "'+cidade+'".');
  const raio=Math.min(80,Math.max(25,Number(c.raio_km)||25));
  const pos:string[]=c.posicionamentos_meta||['facebook','instagram'];
  const targeting:Record<string,unknown>={geo_locations:{cities:[{key:alvo.key,radius:raio,distance_unit:'kilometer'}],location_types:['home','recent']},age_min:18,age_max:65,publisher_platforms:pos,targeting_automation:{advantage_audience:0}};
  if(pos.includes('facebook'))targeting.facebook_positions=['feed','story','facebook_reels'];
  if(pos.includes('instagram'))targeting.instagram_positions=['stream','story','reels'];
  const camp=await gcall(tk,act+'/campaigns',{name:c.nome,objective:'OUTCOME_TRAFFIC',status:'PAUSED',special_ad_categories:['HOUSING'],special_ad_category_country:['BR'],is_adset_budget_sharing_enabled:false});
  criados.push(camp.id);
  const hoje=new Date(),ini=c.data_inicio?new Date(c.data_inicio+'T09:00:00-03:00'):null,fim=c.data_fim?new Date(c.data_fim+'T23:59:00-03:00'):null;
  const conj=await gcall(tk,act+'/adsets',{name:c.nome+' · Conjunto',campaign_id:camp.id,daily_budget:String(Math.round(Number(c.orcamento_meta_diario)*100)),billing_event:'IMPRESSIONS',optimization_goal:'LINK_CLICKS',bid_strategy:'LOWEST_COST_WITHOUT_CAP',destination_type:'WEBSITE',status:'PAUSED',targeting,start_time:ini&&ini>hoje?ini.toISOString():undefined,end_time:fim&&fim>hoje?fim.toISOString():undefined});
  const texto=c.nome.split(' · ')[0]+' — veja fotos, localização e simule as parcelas com a Iris. Atendimento pelo WhatsApp.';
  const ld:Record<string,unknown>={link,message:texto,name:c.nome.split(' · ')[0].slice(0,80),call_to_action:{type:'LEARN_MORE',value:{link}}};
  // V150g: foto do Storage com link assinado vence em 1 h — gera um link novo de 7 dias na hora de publicar
  let foto=String(c.criativo_url||'');
  const mf=foto.match(/\/storage\/v1\/object\/(?:sign|public)\/([^?]+)/);
  if(mf){try{const r=await fetch(base+'/storage/v1/object/sign/'+mf[1],{method:'POST',headers:{apikey:sr,Authorization:'Bearer '+sr,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:604800})});const j=await r.json();if(j.signedURL)foto=base+'/storage/v1'+j.signedURL}catch{}}
  if(/^https:\/\//.test(foto)&&!/\.(mp4|mov)(\?|$)/i.test(foto))ld.picture=foto;
  const spec:Record<string,unknown>={page_id:integ.identificador,link_data:ld};
  const ig=integ.configuracao?.instagram_id;if(ig&&pos.includes('instagram'))spec.instagram_user_id=ig;
  // V150m: anúncio — (a) post já existente da Página (funciona com o app em teste) ou (b) post novo com foto e link.
  // Se a Meta recusar o anúncio, MANTÉM campanha e conjunto pausados e avisa para terminar o anúncio no Gerenciador ou com um post da Página.
  const base_meta={conta:cred.conta,campanha:camp.id,conjunto:conj.id,cidade:alvo.name,raio_km:raio,link,publicado_em:new Date().toISOString(),publicado_por:uid,situacao:'PAUSED'};
  let anuncio:any=null,falta='';
  try{anuncio=await criarAnuncio(tk,act,c,conj.id,integ,pos,post,spec,ld)}catch(e){falta=String((e as Error).message||e).slice(0,400)}
  const res:any={...(c.resultado_integracao||{}),meta:{...base_meta,...(anuncio||{}),...(falta?{falta_anuncio:true,motivo_anuncio:falta}:{})}};
  delete res.meta_erro;
  await rest('ci360_ads_campanhas?id=eq.'+campanha,{method:'PATCH',body:JSON.stringify({status:'pausada',id_externo_meta:camp.id,resultado_integracao:res,atualizado_em:new Date().toISOString()})});
  return {ok:true,parcial:!!falta,motivo:falta||undefined,campanha:camp.id,conta:cred.conta,link:'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+cred.conta+'&selected_campaign_ids='+camp.id};
 }catch(err){
  for(const id of criados.reverse()){try{await gcall(tk,'/'+id,{},'DELETE')}catch{}}
  const msg=String((err as Error).message||err).slice(0,500);
  await rest('ci360_ads_campanhas?id=eq.'+campanha,{method:'PATCH',body:JSON.stringify({status:'aprovada',resultado_integracao:{...(c.resultado_integracao||{}),meta_erro:{mensagem:msg,em:new Date().toISOString()}},atualizado_em:new Date().toISOString()})}).catch(()=>{});
  throw Error('A Meta recusou: '+msg);
 }
}async function criarAnuncio(tk:string,act:string,c:any,adset:string,integ:any,pos:string[],post:string,spec:Record<string,unknown>,ld:Record<string,unknown>){
 const ig=integ?.configuracao?.instagram_id;let cri;
 if(post){const sid=post.includes('_')?post:integ.identificador+'_'+post;
  const pr:Record<string,unknown>={name:c.nome+' · Criativo (post da Página)',object_story_id:sid};if(ig&&pos.includes('instagram'))pr.instagram_user_id=ig;
  cri=await gcall(tk,act+'/adcreatives',pr)}
 else{try{cri=await gcall(tk,act+'/adcreatives',{name:c.nome+' · Criativo',object_story_spec:spec})}
  catch(e){if(!ld.picture)throw e;delete ld.picture;cri=await gcall(tk,act+'/adcreatives',{name:c.nome+' · Criativo',object_story_spec:spec})}}
 const ad=await gcall(tk,act+'/ads',{name:c.nome+' · Anúncio',adset_id:adset,creative:{creative_id:cri.id},status:'PAUSED'});
 return {criativo:cri.id,anuncio:ad.id,post:post||undefined};
}
// V150m: completa o anúncio de uma campanha já criada na Meta (campanha+conjunto) usando um post da Página
async function completarMeta(empresa:string,campanha:string,post:string){
 if(!UUID.test(campanha))throw Error('Campanha inválida.');if(!/^\d+(_\d+)?$/.test(post))throw Error('Escolha um post da Página.');
 const [c]=await rest('ci360_ads_campanhas?id=eq.'+campanha+'&imobiliaria_id=eq.'+empresa+'&select=*');
 const mt=c?.resultado_integracao?.meta;if(!mt?.conjunto||!mt.falta_anuncio)throw Error('Esta campanha não está esperando anúncio.');
 const cred=await rpc('ci360_ads_credencial',{p_empresa:empresa,p_provedor:'meta_ads'});if(!cred?.credencial)throw Error('Conecte a conta de anúncios.');
 const [integ]=await rest('tenant_integracoes?imobiliaria_id=eq.'+empresa+'&provedor=eq.meta&select=identificador,configuracao,ativo');
 if(!integ?.identificador)throw Error('Conecte a Página do Facebook da empresa.');
 let an;try{an=await criarAnuncio(cred.credencial,'/act_'+cred.conta,c,mt.conjunto,integ,c.posicionamentos_meta||['facebook','instagram'],post,{},{})}catch(e){throw Error('A Meta recusou: '+(e as Error).message)}
 const meta={...mt,...an};delete meta.falta_anuncio;delete meta.motivo_anuncio;
 await rest('ci360_ads_campanhas?id=eq.'+campanha,{method:'PATCH',body:JSON.stringify({resultado_integracao:{...c.resultado_integracao,meta},atualizado_em:new Date().toISOString()})});
 return {ok:true,anuncio:an.anuncio};
}
// V150m: últimos posts da Página da empresa (para usar no anúncio)
async function postsPagina(empresa:string){
 const pc=await rpc('ci360_meta_pagina_credencial',{p_empresa:empresa});if(!pc?.token)throw Error('Conecte a Página do Facebook da empresa em Redes sociais.');
 const d=await gcall(pc.token,'/'+pc.pagina+'/published_posts',{fields:'id,message,full_picture,created_time,permalink_url',limit:20},'GET');
 return {pagina:pc.pagina,posts:(d.data||[]).map((p:any)=>({id:p.id,texto:String(p.message||'').slice(0,160),foto:p.full_picture,data:p.created_time,link:p.permalink_url}))};
}

Deno.serve(async req=>{
 const reqOrigin=req.headers.get('origin')||'';const headers=mk(reqOrigin);
 const answer=(v:unknown)=>Response.json(v,{headers});const fail=(erro:string)=>answer({erro});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method==='GET'){
 const q=new URL(req.url).searchParams;
 const params=new URLSearchParams({ads_state:q.get('state')||'',ads_code:q.get('code')||''});
 return new Response(null,{status:303,headers:{...headers,Location:origin+'/central-v48#'+params}});
 }
 if(req.method!=='POST'||!ORIGENS.includes(reqOrigin))return new Response(null,{status:403,headers});
 try{
 const auth=req.headers.get('authorization')||'';
 const who=await fetch(base+'/auth/v1/user',{headers:{apikey:sr,Authorization:auth}});
 if(!who.ok)return fail('Entre novamente no CRM.');
 const uid=(await who.json()).id;
 const b=await req.json(), empresa=String(b.empresa||'');
 if(!uid||!UUID.test(empresa))return fail('Empresa inválida.');
 const perm=await fetch(base+'/rest/v1/rpc/ci360_ads_permissoes',{method:'POST',headers:{apikey:sr,Authorization:auth,'content-type':'application/json'},body:JSON.stringify({p_empresa:empresa})});
 if(!perm.ok||(await perm.json()).cargo!=='administrador')return fail('Somente a administração desta empresa pode conectar contas e publicar.');
 const google=env('GOOGLE_ADS_CLIENT_ID'),secret=env('GOOGLE_ADS_CLIENT_SECRET'),dev=env('GOOGLE_ADS_DEVELOPER_TOKEN');
 const meta=env('META_APP_ID')||'2248470059062674',ms=env('META_APP_SECRET')||await rpc('ci360_meta_app_segredo',{});
 const ready={google_ads:Boolean(google&&secret&&dev),meta_ads:Boolean(meta&&ms)};
 if(b.acao==='estado')return answer(ready);
 if(b.acao==='publicar'){if(b.provedor!=='meta_ads')return fail('Publicação automática no Google Ads ainda não liberada (faltam as credenciais da API).');try{return answer(await publicarMeta(empresa,String(b.campanha||''),uid,String(b.post||'')))}catch(e){return fail((e as Error).message)}}
 if(b.acao==='posts'){try{return answer(await postsPagina(empresa))}catch(e){return fail((e as Error).message)}}
 if(b.acao==='completar'){try{return answer(await completarMeta(empresa,String(b.campanha||''),String(b.post||'')))}catch(e){return fail((e as Error).message)}}
 const g=b.provedor==='google_ads',id=b.conta;
 if((!g&&b.provedor!=='meta_ads')||typeof id!=='string'||!(g?/^\d{10}$/:/^\d{5,24}$/).test(id))return fail('Confira o número da conta.');
 const args={p_usuario:uid,p_empresa:empresa,p_provedor:b.provedor,p_conta:id};
 if(b.acao==='remover')return answer(await rpc('ci360_ads_oauth_admin',{...args,p_acao:'remover'}));
 if(!(g?ready.google_ads:ready.meta_ads))return fail('Integração ainda sem credenciais do aplicativo.');
 if(b.acao==='iniciar'){
 const {nonce}=await rpc('ci360_ads_oauth_admin',{...args,p_acao:'iniciar'});
 const q=new URLSearchParams({redirect_uri:callback,client_id:g?google:meta,state:nonce,response_type:'code',scope:g?'https://www.googleapis.com/auth/adwords':'ads_read,ads_management'});
 if(g){q.set('access_type','offline');q.set('prompt','consent select_account')}
 return answer({nonce,url:(g?'https://accounts.google.com/o/oauth2/v2/auth?':'https://www.facebook.com/v27.0/dialog/oauth?')+q});
 }
 if(b.acao!=='finalizar'||!b.code||!b.nonce)return fail('Autorização cancelada.');
 const graph='https://graph.facebook.com/v27.0';
 const body=new URLSearchParams({client_id:g?google:meta,client_secret:g?secret:ms,redirect_uri:callback,code:b.code,grant_type:'authorization_code'});
 const res=await fetch(g?'https://oauth2.googleapis.com/token':graph+'/oauth/access_token',{method:'POST',body});
 if(!res.ok)return fail('A autorização não foi concluída. Confira o aplicativo e o endereço de retorno.');
 const token=await res.json();
 if(!token.access_token||(g&&!token.refresh_token))return fail('Permissão incompleta. Autorize novamente.');
 if(!g){const lx=await fetch(graph+'/oauth/access_token?'+new URLSearchParams({grant_type:'fb_exchange_token',client_id:meta,client_secret:ms,fb_exchange_token:token.access_token}));if(lx.ok){const lt=await lx.json();if(lt.access_token)token.access_token=lt.access_token}}
 const h:Record<string,string>={Authorization:'Bearer '+token.access_token};
 if(g)h['developer-token']=dev;
 const verify=await fetch(g?'https://googleads.googleapis.com/v26/customers:listAccessibleCustomers':graph+'/act_'+id+'?fields=account_id,account_status', {headers:h});
 if(!verify.ok)return fail('A plataforma não confirmou acesso à conta de anúncios.');
 const data=await verify.json();
 if(g?!data.resourceNames?.includes('customers/'+id):data.account_id!==id||data.account_status!==1)return fail('Selecione uma conta ativa com acesso direto.');
 return answer(await rpc('ci360_ads_oauth_admin',{...args,p_acao:'finalizar',p_nonce:b.nonce,p_credencial:g?token.refresh_token:token.access_token}));
 }catch{return fail('Não foi possível confirmar a operação. Tente novamente pelo CRM.')}
});
