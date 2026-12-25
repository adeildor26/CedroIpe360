const base='https://wrumtnnumqnchbrjagil.supabase.co';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const phone=v=>{let n=String(v||'').replace(/\D/g,'');return [10,11].includes(n.length)?'55'+n:n};

export async function onRequestGet({request,env}){
 const token=request.headers.get('Authorization')||'';
 const key=(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY);
 if(!/^Bearer \S+$/.test(token))return json({erro:'Login necessario'},401);
 if(!key)return json({erro:'Backend nao configurado'},503);
 try{
  const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:token}});
  if(!auth.ok)return json({erro:'Sessao invalida'},401);
  const u=await auth.json();
  if(!uuid.test(u.id||''))return json({erro:'Acesso negado'},403);
  async function db(t,p){
   const r=await fetch(base+'/rest/v1/'+t+'?'+new URLSearchParams(p),{headers:{apikey:key,Authorization:'Bearer '+key}});
   if(!r.ok)throw Error('Consulta indisponivel');
   const a=await r.json();
   if(!Array.isArray(a))throw Error('Retorno invalido');
   return a;
  }
  const admin=await db('staff_profiles',{select:'user_id',user_id:'eq.'+u.id,papel:'eq.admin',ativo:'eq.true'});
  if(admin.length!==1)return json({erro:'Acesso administrativo necessario'},403);
  const vinc=await db('tenant_usuarios',{select:'imobiliaria_id',usuario_auth_id:'eq.'+u.id,ativo:'eq.true',cargo:'in.(admin,administrador)'});
  const tenants=[...new Set(vinc.map(x=>x.imobiliaria_id).filter(x=>uuid.test(x)))];
  if(!tenants.length)return json({erro:'Sem vinculo administrativo ativo'},403);
  const p=new URL(request.url).searchParams;
  const tenant=p.get('tenant');
  if(!tenant)return json({tenants});
  if(!tenants.includes(tenant))return json({erro:'Imobiliaria nao autorizada'},403);
  const leads=[];
  for(let i=0;i<5000;i+=200){
   const a=await db('leads',{select:'id,nome,telefone,status,consentimento,atribuido_a,criado_em,origem,empreendimento,mensagem',imobiliaria_id:'eq.'+tenant,order:'id.asc',limit:'200',offset:String(i)});
   leads.push(...a);
   if(a.length<200)break;
   if(i===4800)throw Error('Limite de carteira');
  }
  const id=p.get('lead');
  // CI360_V43
if(!id){
 const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const tipos=s=>{
  const t=norm(s),a=[];
  if(/\b(nao quero|nao procuro|nao tenho interesse)\b/.test(t))return a;
  if(/\b(aluguel|alugar|locacao|locar)\b/.test(t))a.push('Locacao');
  if(/\b(usado|usados|seminovo|revenda)\b/.test(t))a.push('Usados');
  if(/\b(lancamento|na planta|em construcao)\b/.test(t))a.push('Lancamentos');
  if(/\b(pronto para morar|mudanca imediata)\b/.test(t))a.push('Prontos');
  if(/\b(vender meu|minha casa a venda|vender minha|anunciar meu)\b/.test(t))a.push('Venda propria');
  if(/\b(investir|investimento|investidor)\b/.test(t))a.push('Investimento');
  if(!a.length&&/\b(comprar|compra|aquisicao)\b/.test(t))a.push('Compra a qualificar');
  return a;
 };
 const map=new Map(),freq=new Map(),sessions=[];
 for(const l of leads){
  const n=phone(l.telefone);
  freq.set(n,(freq.get(n)||0)+1);
 }
 for(const l of leads){
  const n=phone(l.telefone);
  if(/^55\d{10,11}$/.test(n)&&freq.get(n)===1){
   sessions.push('ci360-homologacao:'+tenant+':'+n);
  }
 }
 for(let i=0;i<Math.min(sessions.length,300);i+=30){
  const batch=sessions.slice(i,i+30);
  try{
   const rows=await db('ci360_agente_memoria',{
    select:'session_id,id,message,criado_em',
    session_id:'in.('+batch.join(',')+')',
    order:'id.desc',limit:'1000'
   });
   for(const x of rows){
    if(!batch.includes(x.session_id))continue;
    const a=map.get(x.session_id)||{ultima:null,ia:null,texto:'',bloqueio:false};
    const m=x.message||{},t=m.type||m.role;
    const s=m.data?.content??m.content;
    if(['human','user'].includes(t)&&typeof s==='string'){
     if(!a.ultima){a.ultima=x.criado_em;a.texto=s}
     if(/\b(sair|descadastrar|stop|nao quero mais contato|nao me contate|pare de enviar)\b/.test(norm(s)))a.bloqueio=true;
    }
    if(['ai','assistant'].includes(t)&&!a.ia)a.ia=x.criado_em;
    map.set(x.session_id,a);
   }
  }catch{}
 }
 return json({leads:leads.map(l=>{
  const n=phone(l.telefone);
  const a=freq.get(n)===1?map.get('ci360-homologacao:'+tenant+':'+n):null;
  const interesses=tipos(a?.texto||l.mensagem||'');
  const bloqueado=l.consentimento!==true||a?.bloqueio===true||/descadastr|bloquead|sem interesse|nao deseja|concluid|vendido|encerrad|perdido/.test(norm(l.status));
  const {mensagem,...publico}=l;
  return {...publico,
   interesses,
   origem_classificacao:a?.texto?'Conversa registrada':'Mensagem cadastral',
   ultima_interacao:a?.ultima||null,
   ultima_resposta_ia:a?.ia||null,
   campanha_bloqueada:bloqueado
  };
 })});
}
  const l=leads.find(x=>x.id===id);
  if(!l)return json({erro:'Lead inexistente ou nao autorizado'},404);
  const n=phone(l.telefone);
  if(!/^55\d{10,11}$/.test(n)||leads.filter(x=>phone(x.telefone)===n).length!==1)return json({erro:'Telefone invalido ou duplicado'},409);
  const rows=await db('ci360_agente_memoria',{select:'id,message,criado_em',session_id:'eq.ci360-homologacao:'+tenant+':'+n,order:'id.desc',limit:'100'});
  const historico=rows.reverse().flatMap(x=>{
   const m=x.message||{},t=m.type||m.role,s=m.data?.content??m.content;
   if(!['human','user','ai','assistant'].includes(t)||typeof s!=='string')return [];
   const texto=s.split(/\[\[CI360_/i)[0].trim();
   return texto?[{papel:['human','user'].includes(t)?'CLIENTE':'IA',texto,data:x.criado_em}]:[];
  });
  return json({historico});
 }catch{return json({erro:'Falha na consulta ao Supabase'},503)}
}