// V158: publica o site de cada cliente pela Central (sem entrar no Cloudflare/GitHub).
// Só o administrador da plataforma. Cria o projeto Cloudflare Pages ligado ao GitHub (ramificação main),
// grava a chave do Supabase como segredo do projeto e manda publicar. Token do Cloudflare fica no cofre.
const env=(n:string)=>Deno.env.get(n)||'';
const base=env('SUPABASE_URL'),sr=env('SUPABASE_SERVICE_ROLE_KEY');
const CONTA='f621217f2c53ea597c76e84c8beb439f',CF='https://api.cloudflare.com/client/v4/accounts/'+CONTA+'/pages/projects';
const REPO={owner:'adeildor26',repo_name:'CedroIpe360'};
const PLATAFORMA='b3e02226-6602-4775-8d7a-6155b2c0f993';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOME=/^[a-z0-9](?:[a-z0-9-]{0,50}[a-z0-9])?$/;
// projetos com ramificação própria: só republica, nunca recria
const PROPRIOS:Record<string,string>={cedroipeimoveis:'main','madami-kazzas':'madami','eduardo-miguel':'eduardo'};
const cors=(o:string)=>({'Access-Control-Allow-Origin':/^https:\/\/[a-z0-9.-]+$/i.test(o)?o:'https://cedroipeimoveis.pages.dev','Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'});
const svc=async(path:string,init:RequestInit={})=>{const r=await fetch(base+'/rest/v1/'+path,{...init,headers:{apikey:sr,Authorization:'Bearer '+sr,'Content-Type':'application/json',Prefer:'return=representation',...(init.headers||{})}});const t=await r.text();if(!r.ok)throw Error('Banco: '+t.slice(0,200));return t?JSON.parse(t):null};
let TOKEN='';
async function cf(path:string,init:RequestInit={}){
 const r=await fetch(CF+path,{...init,headers:{Authorization:'Bearer '+TOKEN,...(init.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(init.headers||{})}});
 const d=await r.json().catch(()=>({}));
 if(r.status===404)return null;
 if(!r.ok||d.success===false){const m=(d.errors||[]).map((e:any)=>e.message).join('; ');throw Error('Cloudflare: '+(m||('erro '+r.status)))}
 return d.result;
}
const resumo=(p:any)=>p&&({nome:p.name,endereco:'https://'+(p.subdomain||p.name+'.pages.dev'),git:p.source?.type==='github',ramificacao:p.source?.config?.production_branch||p.production_branch||null,
 ultima:p.latest_deployment?{situacao:p.latest_deployment.latest_stage?.status,etapa:p.latest_deployment.latest_stage?.name,quando:p.latest_deployment.created_on,commit:p.latest_deployment.deployment_trigger?.metadata?.commit_hash?.slice(0,7)||null}:null});

async function criar(nome:string){
 const vars={SUPABASE_SERVICE_ROLE_KEY:{type:'secret_text',value:sr}};
 return await cf('',{method:'POST',body:JSON.stringify({name:nome,production_branch:'main',
  source:{type:'github',config:{...REPO,production_branch:'main',pr_comments_enabled:false,deployments_enabled:true,production_deployments_enabled:true,preview_deployment_setting:'none'}},
  build_config:{build_command:'',destination_dir:'.',root_dir:''},
  deployment_configs:{production:{env_vars:vars},preview:{env_vars:vars}}})});
}
async function publicar(nome:string){const f=new FormData();f.set('branch',PROPRIOS[nome]||'main');return await cf('/'+nome+'/deployments',{method:'POST',body:f});}

Deno.serve(async req=>{
 const o=req.headers.get('origin')||'',headers=cors(o),answer=(v:unknown)=>Response.json(v,{headers}),fail=(erro:string,extra={})=>answer({erro,...extra});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return new Response(null,{status:405,headers});
 try{
  const auth=req.headers.get('authorization')||'';
  const minhas=await fetch(base+'/rest/v1/rpc/ci360_minhas_empresas',{method:'POST',headers:{apikey:sr,Authorization:auth,'Content-Type':'application/json'},body:'{}'});
  if(!minhas.ok)return fail('Entre novamente no CRM.');
  if(!(await minhas.json()).some((x:any)=>x.imobiliaria_id===PLATAFORMA&&x.cargo==='administrador'))return fail('Somente a administração da plataforma publica sites de clientes.');
  TOKEN=(await svc('rpc/ci360_cf_token',{method:'POST',body:'{}'}))||'';
  const b=await req.json().catch(()=>({}));
  const emps=await svc('imobiliarias?select=id,nome,slug,tenant_configuracoes(dominio_personalizado,site_ativo)&order=nome');
  const lista=emps.map((e:any)=>{const c=Array.isArray(e.tenant_configuracoes)?e.tenant_configuracoes[0]:e.tenant_configuracoes;const dom=String(c?.dominio_personalizado||'');
   return {id:e.id,nome:e.nome,slug:e.slug,dominio:dom,projeto:(dom.match(/^([a-z0-9-]+)\.pages\.dev$/)||[])[1]||(e.id===PLATAFORMA?'cedroipeimoveis':''),site_ativo:c?.site_ativo!==false}});
  if(b.acao==='estado'){
   if(!TOKEN)return answer({token:false,empresas:lista});
   const out=[];for(const x of lista){let p=null;try{p=x.projeto?resumo(await cf('/'+x.projeto)):null}catch(e){p={erro:String((e as Error).message)}}out.push({...x,site:p})}
   return answer({token:true,empresas:out});
  }
  if(b.acao!=='publicar')return fail('Ação inválida.');
  if(!TOKEN)return fail('Falta guardar o token do Cloudflare (passo único nesta tela).');
  const emp=lista.find((x:any)=>x.id===String(b.empresa||''));
  if(!emp||!UUID.test(emp.id))return fail('Empresa inválida.');
  const nome=String(b.projeto||emp.projeto||'').trim().toLowerCase();
  if(!NOME.test(nome))return fail('Nome do site inválido: use letras minúsculas, números e hífen (ex.: planoego).');
  const dono=lista.find((x:any)=>x.projeto===nome&&x.id!==emp.id);
  if(dono)return fail('Esse endereço já é de '+dono.nome+'.');
  let p=await cf('/'+nome);
  if(p&&!p.source){
   if(PROPRIOS[nome])return fail('Projeto protegido.');
   if(!b.recriar)return fail('O site '+nome+' foi criado por envio manual e não se atualiza sozinho. Confirme para recriá-lo ligado à atualização automática (o endereço continua o mesmo).',{precisa_recriar:true});
   await cf('/'+nome,{method:'DELETE'});p=null;
  }
  if(!p)p=await criar(nome);
  const dep=await publicar(nome);
  const dominio=(p.subdomain||nome+'.pages.dev');
  if(emp.id!==PLATAFORMA)await svc('tenant_configuracoes?imobiliaria_id=eq.'+emp.id,{method:'PATCH',body:JSON.stringify({dominio_personalizado:dominio,site_ativo:true,atualizado_em:new Date().toISOString()})});
  return answer({ok:true,endereco:'https://'+dominio,publicacao:dep?.id||null});
 }catch(e){return fail(String((e as Error).message||e))}
});
