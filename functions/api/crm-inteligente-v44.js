const BASE='https://wrumtnnumqnchbrjagil.supabase.co';
const TENANT='b3e02226-6602-4775-8d7a-6155b2c0f993';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json=(data,status=200)=>new Response(JSON.stringify(data),{
 status,headers:{
 'Content-Type':'application/json; charset=utf-8',
 'Cache-Control':'private, no-store',
 'X-Content-Type-Options':'nosniff'
 }
});

const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const phone=s=>{
 let n=String(s||'').replace(/\D/g,'');
 return n.length===10||n.length===11?'55'+n:n;
};

function interests(s){
 const t=norm(s),a=[];
 if(/\bnao (quero|procuro|tenho interesse)\b/.test(t))return a;
 if(/\b(aluguel|alugar|locacao|locar)\b/.test(t))a.push('Locacao');
 if(/\b(usado|usados|seminovo|revenda)\b/.test(t))a.push('Usados');
 if(/\b(lancamento|na planta|em construcao)\b/.test(t))a.push('Lancamentos');
 if(/\b(pronto para morar|mudanca imediata)\b/.test(t))a.push('Prontos');
 if(/\b(vender meu|vender minha)\b/.test(t))a.push('Venda propria');
 if(/\b(investir|investimento|investidor)\b/.test(t))a.push('Investimento');
 return a;
}

export async function onRequestGet({request,env}){
 const key=(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY);
 const token=request.headers.get('Authorization')||'';
 if(!token.startsWith('Bearer '))return json({erro:'Login necessario'},401);
 if(!key)return json({erro:'Configuracao indisponivel'},503);

 try{
 const auth=await fetch(BASE+'/auth/v1/user',{
 headers:{apikey:key,Authorization:token}
 });
 if(!auth.ok)return json({erro:'Sessao invalida'},401);
 const user=await auth.json();
 if(!uuid.test(user.id||''))return json({erro:'Sessao invalida'},401);

 async function db(table,query){
  const res=await fetch(BASE+'/rest/v1/'+table+'?'+new URLSearchParams(query),{
   headers:{apikey:key,Authorization:'Bearer '+key}
  });
  if(!res.ok)throw Error('Consulta indisponivel: '+table);
  const rows=await res.json();
  if(!Array.isArray(rows))throw Error('Retorno invalido');
  return rows;
 }

 async function all(table,query){
  const out=[];
  for(let offset=0;offset<5000;offset+=500){
   const rows=await db(table,{...query,limit:'500',offset:String(offset)});
   out.push(...rows);
   if(rows.length<500)return out;
  }
  throw Error('Limite de consulta atingido');
 }

 const staff=await db('staff_profiles',{
 select:'user_id',user_id:'eq.'+user.id,
 papel:'eq.admin',ativo:'eq.true'
 });
 if(staff.length!==1)return json({erro:'Acesso restrito'},403);

 const membership=await db('tenant_usuarios',{
 select:'imobiliaria_id',
 usuario_auth_id:'eq.'+user.id,
 imobiliaria_id:'eq.'+TENANT,
 ativo:'eq.true',
 cargo:'in.(admin,administrador)'
 });
 if(!membership.length)return json({erro:'Empresa nao autorizada'},403);

 const scope={imobiliaria_id:'eq.'+TENANT};

 const leads=await all('leads',{
 ...scope,
 select:'id,nome,telefone,status,consentimento,atribuido_a,criado_em,origem,empreendimento,mensagem,utm_campaign',
 order:'id.asc'
 });

 const freq=new Map();
 for(const l of leads){
  const n=phone(l.telefone);
  freq.set(n,(freq.get(n)||0)+1);
 }

 const sessions=new Map();
 for(const l of leads){
  const n=phone(l.telefone);
  if(/^55\d{10,11}$/.test(n)&&freq.get(n)===1)
   sessions.set('ci360-homologacao:'+TENANT+':'+n,l.id);
 }

 const id=new URL(request.url).searchParams.get('id');
 if(id){
  const l=leads.find(x=>x.id===id);
  if(!l)return json({erro:'Lead nao encontrado'},404);
  const session='ci360-homologacao:'+TENANT+':'+phone(l.telefone);
  if(sessions.get(session)!==id)return json({historico:[],aviso:'Vinculo de telefone nao confirmado'});
  const h=await db('ci360_agente_memoria',{
   select:'id,message,criado_em',
   session_id:'eq.'+session,
   order:'id.desc',limit:'100'
  });
  return json({historico:h.reverse().map(x=>{
   const m=x.message||{};
   return {
    data:x.criado_em,
    papel:m.type||m.role,
    texto:String(m.data?.content??m.content??'').split('[[CI360_')[0]
   };
  })});
 }

 const avisos=[];
 async function optional(table,q){
  try{return await all(table,q)}
  catch{avisos.push(table+' indisponivel');return null}
 }

 const membros=await all('tenant_usuarios',{
 ...scope,select:'usuario_auth_id',order:'id.asc'
 });
 const ids=[...new Set(membros.map(x=>x.usuario_auth_id).filter(x=>uuid.test(x)))];
 const nomes=new Map();

 for(let i=0;i<ids.length;i+=50){
  const rows=await db('staff_profiles',{
   select:'user_id,nome',
   user_id:'in.('+ids.slice(i,i+50).join(',')+')'
  });
  for(const x of rows)nomes.set(x.user_id,x.nome);
 }

 const agenda=await optional('ci360_agendamentos',{
 ...scope,
 select:'id,lead_id,titulo,tipo,status,inicio,responsavel_id',
 order:'id.asc'
 });

 const conv=await optional('ci360_conversas',{
 ...scope,
 select:'id,lead_id,ultima_interacao_em,responsavel_id',
 order:'id.asc'
 });

 const envios=await optional('ci360_teste_envios',{
 ...scope,
 select:'id,lead_id,estado,criado_em,mensagem_id',
 order:'id.asc'
 });

 const mem=new Map();
 try{
 const rows=await db('ci360_agente_memoria',{
 select:'session_id,message,criado_em',
 session_id:'like.ci360-homologacao:'+TENANT+':*',
 order:'id.desc',limit:'1000'
 });
 if(rows.length===1000)avisos.push('Memoria limitada aos 1000 registros recentes');
 for(const x of rows){
  const lid=sessions.get(x.session_id);
  if(!lid)continue;
  const a=mem.get(lid)||{};
  const m=x.message||{};
  const t=m.type||m.role;
  const s=m.data?.content??m.content;
  if(['human','user'].includes(t)&&typeof s==='string'&&!a.data){
   a.data=x.criado_em;
   a.texto=s;
  }
  if(['human','user'].includes(t)&&typeof s==='string'&&/\b(sair|descadastrar|stop|nao quero mais contato|nao me contate|pare de enviar)\b/.test(norm(s)))a.bloqueio=true;
  if(['ai','assistant'].includes(t)&&!a.ia)a.ia=x.criado_em;
  mem.set(lid,a);
 }
 }catch{avisos.push('Memoria indisponivel')}

 const result=leads.map(l=>{
  const a=mem.get(l.id)||{};
  const v=(agenda||[]).filter(x=>x.lead_id===l.id&&/\bvisita\b/.test(norm(x.tipo)));
  const c=(conv||[]).filter(x=>x.lead_id===l.id);
  const e=(envios||[]).filter(x=>x.lead_id===l.id);
  const last=[a.data,...c.map(x=>x.ultima_interacao_em)].filter(Boolean).sort().pop()||null;
  const t=norm(a.texto||l.mensagem);
  const status=norm(l.status);
  const active=!/descadastr|bloquead|encerrad|vendido|concluid|perdido/.test(status);
  let temp='Nao classificado';
  let motivo='Sem evidencias suficientes';

  if(active){
   if(/\b(adiar|desisti|nao tenho interesse|nao quero comprar)\b/.test(t)){
    temp='Frio';motivo='Indicacao de adiamento ou desinteresse';
   }else if(v.some(x=>norm(x.status)==='confirmado'&&Date.parse(x.inicio)>=Date.now())||/\b(negociacao|proposta)\b/.test(status)){
    temp='Quente';motivo='Visita confirmada ou etapa comercial avancada';
   }else if(/\b(simulacao|financiamento|fotos|plantas|preco|valor|quero visitar)\b/.test(t)){
    temp='Morno';motivo='Interesse demonstrado no historico';
   }
  }

  const bloqueado=!active||l.consentimento!==true||a.bloqueio===true;
  const {mensagem,...dados}=l;

  return {...dados,
   corretor:l.atribuido_a?(nomes.get(l.atribuido_a)||'Responsavel nao identificado'):'Sem responsavel',
   interesses:interests(a.texto||mensagem),
   fonte_interesse:a.texto?'Conversa registrada':'Mensagem cadastral',
   temperatura:temp,motivo,
   ultima_interacao:last,
   ultima_resposta_ia:a.ia||null,
   bloqueado,
   visitas:agenda===null?null:v.map(x=>({
    titulo:x.titulo,status:x.status,inicio:x.inicio,
    corretor:x.responsavel_id?nomes.get(x.responsavel_id)||'Nao identificado':'Nao atribuido'
   })),
   envios:envios===null?null:e.map(x=>({estado:x.estado,data:x.criado_em})),
   conversas:c.map(x=>({ultima:x.ultima_interacao_em,
    responsavel:nomes.get(x.responsavel_id)||'Nao identificado'}))
  };
 });

 return json({versao:'V44',empresa:'CEDROIPE',leads:result,avisos});
 }catch{
 return json({erro:'Nao foi possivel consultar a carteira'},502);
 }
}