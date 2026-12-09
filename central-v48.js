import {createClient} from
'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// V103: a empresa vem do login (administrador ou gerente), não fica mais fixa na CedroIpê
let T=null,EMPRESA='',CARGO='';
const Q='ci360_v48_homologacao';
const $=id=>document.getElementById(id);
const cfg=window.CONFIG||{};
let db,user,area='executivo',tab='Resumo';
let catalog=[],fila=[],counts={},queueOK=false;
let catalogOK=false,authorized=false;

const groups=[
 ['Gestão e Administração',[
  ['administracao','Administração Geral','Resumo|Usuários|Permissões|Auditoria'],
  ['equipes','Gestão de Equipes','Corretores|Resumo|Metas|Desempenho'],
  ['juridico','Jurídico e Compliance','Resumo|LGPD|Garantias|Pendências'],
  ['saas','Gestão SaaS e Assinaturas','Resumo|Imobiliárias|Planos|Cobranças']
 ]],
 ['Comercial e Atendimento',[
  ['leads','Captação de Leads','Resumo|Carteira|Temperatura|Qualificação|Recuperação'],
  ['ia','Atendimento com IA','Resumo|WhatsApp|Íris e Ravi|Conversas|SLA'],
  ['comercial','Gestão Comercial e Funil','Resumo|Funil|Oportunidades|Conversões'],
  ['agenda','Agenda e Visitas','Resumo|Visitas|Compromissos|Publicações'],
  ['negociacoes','Propostas e Negociações','Resumo|Propostas|Negociações|Fechamentos']
 ]],
 ['Marketing e Divulgação',[
  ['marketing','Marketing e Campanhas','Resumo|Criar campanha|Campanhas|Aprovações|Agenda|Tráfego pago'],
  ['studio','Studio de Vídeos','Resumo|Criar roteiro|Biblioteca|Produção|Aprovações|Agenda'],
  ['redes','Redes Sociais','Resumo|Facebook|Instagram|WhatsApp|YouTube|TikTok|Pinterest|Interações|Agenda'],
  ['conteudo','Inteligência de Conteúdo','Resumo|Orgânico|Cliques|Retenção|Interações|Conversões']
 ]],
 ['Operações Imobiliárias',[
  ['imoveis','Imóveis e Empreendimentos','Resumo|Catálogo|Fotos|Plantas|Vídeos'],
  ['parceiros','Construtoras e Parceiros','Resumo|Construtoras|Parceiros|Empreendimentos'],
  ['mercado','Inteligência de Mercado e Regiões','Resumo|Bairros|Regiões|Mobilidade|Preços'],
  ['posvenda','Pós-venda','Resumo|Clientes|Pendências|Relacionamento'],
  ['documentos','Documentos e Contratos','Resumo|Documentos|Contratos|Assinaturas'],
  ['financeiro','Financeiro e Comissões','Resumo|Receitas|Despesas|Comissões|Faturamento']
 ]],
 ['Tecnologia',[
  ['integracoes','Central de Integrações','Resumo|Supabase|n8n|WhatsApp|Studio|Redes sociais|Cloudflare']
 ]]
];

const areas=Object.fromEntries(groups.flatMap(g=>g[1])
.map(x=>[x[0],x]));

areas.executivo=[
 'executivo','Painel Executivo',
 'Resumo|Pendências|Aprovações|Agenda|Resultados'
];

const canais=['facebook','instagram','whatsapp',
'youtube','tiktok','pinterest'];

const e=(tag,text='',cls='')=>{
 const n=document.createElement(tag);
 n.textContent=text;
 if(cls)n.className=cls;
 return n;
};

// V103 botões universais: mesma aparência em todas as telas.
// kind: '' (principal), 'sec' (secundário), 'ok' (confirmar), 'perigo' (desativar/excluir)
const button=(text,fn,kind='')=>{
 const b=e('button',text);
 b.type='button';
 if(kind)b.classList.add('btn-'+kind);
 b.onclick=fn;
 return b;
};

const panel=(title)=>{
 const p=e('section','','panel');
 p.append(e('h2',title));
 $('conteudo').append(p);
 return p;
};

function aviso(text=''){
 $('aviso').replaceChildren();
 if(text)$('aviso').append(e('div',text,'notice'));
}

function metric(label,value){
 const c=e('div','','kpi');
 c.append(e('span',label),e('strong',String(value??'—')));
 $('indicadores').append(c);
}

function menu(){
 $('menu').replaceChildren();
 const termo=$('buscaMenu').value.toLowerCase();
 if(CARGO!=='gerente')$('menu').append(button('Painel Executivo',()=>open('executivo')));
 for(const [nome,items] of groups){
  const d=e('details');
  d.append(e('summary',nome));
  let total=0;
  for(const a of items){
   if(CARGO==='gerente'&&!['equipes'].includes(a[0]))continue;
   if(termo&&!(`${nome} ${a[1]}`.toLowerCase().includes(termo)))continue;
   const b=button(a[1],()=>open(a[0]));
   if(area===a[0])b.className='active';
   d.append(b);total++;
  }
  if(total){
   d.open=!!termo||items.some(a=>a[0]===area);
   $('menu').append(d);
  }
 }
}

function open(id,t='Resumo'){
 area=id;tab=t;menu();render();
}

async function count(table,filter){
 try{
  let q=db.from(table).select('id',{count:'exact',head:true})
    .eq('imobiliaria_id',T);
  if(filter)q=filter(q);
  const {count,error}=await q;
  return error?null:count;
 }catch{return null}
}

async function loadQueue(){
 queueOK=false;
 fila=[];
 try{
  const {data,error}=await db.from(Q).select('*')
   .eq('imobiliaria_id',T)
   .order('criado_em',{ascending:false}).limit(500);
  if(error)throw error;
  fila=data||[];
  queueOK=true;
 }catch{}
}

async function refresh(){
 if(!authorized)return;
 $('refresh').disabled=true;
 aviso('Consultando os dados autorizados...');
 try{
  const [l,c,s,a,t]=await Promise.all([
   count('leads'),
   count('leads',q=>q.eq('consentimento',true)),
   count('leads',q=>q.is('atribuido_a',null)),
   count('ci360_agendamentos'),
   count('tenant_usuarios',q=>q.eq('ativo',true))
  ]);
  counts={leads:l,consent:c,semCorretor:s,agenda:a,equipe:t};
  catalog=[];catalogOK=false;
  try{
   const res=await fetch('/api/catalogo',{cache:'no-store'});
   if(!res.ok)throw Error('Catálogo indisponível');
   const data=await res.json();
   if(!Array.isArray(data))throw Error('Formato inválido');
   catalog=data;catalogOK=true;
  }catch{}
  await loadQueue();
 }finally{
  $('refresh').disabled=false;
  render();
 }
}

function links(p,items){
 const bar=e('div','','actions');
 for(const [label,url] of items){
  const a=e('a',label);
  a.href=url;a.target='_blank';a.rel='noopener';
  bar.append(a);
 }
 p.append(bar);
}

function catalogo(){
 const p=panel('Biblioteca de empreendimentos');
 if(!catalogOK){
  p.append(e('p','Catálogo indisponível. Não serão usados dados inventados.'));
  return;
 }
 const busca=e('input');
 busca.placeholder='Buscar empreendimento, construtora ou bairro';
 const grid=e('div','','grid');
 const pg=e('div','','actions');
 let page=0;
 function draw(){
  grid.replaceChildren();pg.replaceChildren();
  const termo=busca.value.toLowerCase();
  const rows=catalog.filter(i=>[
   i.titulo,i.nome,i.bairro,i.cidade,i.construtora
  ].join(' ').toLowerCase().includes(termo));
  page=Math.min(page,Math.max(0,Math.ceil(rows.length/12)-1));
  for(const i of rows.slice(page*12,page*12+12)){
   const card=e('article','','property');
   const src=i.capa_url;
   if(src){
    try{
     const u=new URL(src,location.origin);
     if(u.protocol==='https:'||u.origin===location.origin){
      const img=e('img');
      img.src=u.href;img.loading='lazy';
      img.alt='Foto do empreendimento';
      card.append(img);
     }
    }catch{}
   }
   card.append(e('h3',i.titulo||i.nome||'Empreendimento'));
   card.append(e('p',[i.bairro,i.cidade].filter(Boolean).join(' · ')));
   const price=Number(i.preco);
   card.append(e('p',price>0?
    price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):
    'Preço a consultar'));
   card.append(button('Criar campanha',()=>{
    open('marketing','Criar campanha');setProperty(i.id);
   }));
   card.append(button('Criar roteiro',()=>{
    open('studio','Criar roteiro');setProperty(i.id);
   }));
   grid.append(card);
  }
  const back=button('Anterior',()=>{page--;draw()});
  back.disabled=page===0;
  const next=button('Próxima',()=>{page++;draw()});
  next.disabled=(page+1)*12>=rows.length;
  pg.append(back,e('span',`${rows.length} imóveis · página ${page+1}`),next);
 }
 busca.oninput=()=>{page=0;draw()};
 p.append(busca,grid,pg);draw();
}

function setProperty(id){
 const select=$('empreendimento');
 if(select)select.value=String(id);
}

function field(form,label,control){
 const d=e('label','','field');
 d.append(e('span',label),control);form.append(d);
}

function select(items){
 const s=e('select');
 for(const [value,label] of items)s.add(new Option(label,value));
 return s;
}

function formDraft(tipo){
 const p=panel(tipo==='video'?'Preparar roteiro de Reel':'Campanha manual');
 if(!queueOK){
  p.append(e('p','Execute a migração V48_BANCO.sql para habilitar a fila.'));
  return;
 }
 const form=e('form');
 const title=e('input');title.required=true;
 const prop=select([['','Tema geral'],...catalog.map(i=>[
  String(i.id),i.titulo||i.nome||String(i.id)
 ])]);
 prop.id='empreendimento';
 const canal=select(canais.map(x=>[x,x]));
 const publico=e('input');
 publico.placeholder='Ex.: interessados em imóveis de 2 dormitórios';
 const text=e('textarea');text.required=true;

 field(form,'Título',title);
 field(form,'Empreendimento',prop);
 field(form,'Canal',canal);
 field(form,'Público pretendido',publico);
 field(form,tipo==='video'?'Roteiro e legenda':'Mensagem da campanha',text);

 const gerar=button('Preparar modelo',()=>{
  const i=catalog.find(x=>String(x.id)===prop.value);
  const nome=i?.titulo||i?.nome||'Seu próximo imóvel';
  if(!title.value)title.value=nome;
  text.value=tipo==='video'?
   `REEL VERTICAL 9:16 | 30 segundos\n`+
   `00–04s: Abertura com Íris ou Ravi: conheça ${nome}.\n`+
   `04–12s: Fachada e localização, usando fotos oficiais.\n`+
   `12–22s: Plantas, decorado e lazer disponíveis.\n`+
   `22–30s: Consulte a CEDROIPE e agende sua visita.\n`+
   `Legenda: Conheça as opções disponíveis. Fale com nossa equipe.\n`+
   `Revisar dados e mídias antes de renderizar.`:
   `Olá! Conheça ${nome} com a CEDROIPE. `+
   `Podemos apresentar as opções disponíveis, fotos, plantas `+
   `e orientações sobre financiamento. Deseja conversar com nossa equipe?`;
 });
 const save=e('button','Salvar rascunho');
 save.type='submit';
 form.append(gerar,save);
 form.onsubmit=async ev=>{
  ev.preventDefault();save.disabled=true;
  try{
   const {error}=await db.from(Q).insert({
    imobiliaria_id:T,tipo,titulo:title.value.trim(),
    empreendimento_id:prop.value||null,
    canal:canal.value,publico:publico.value,
    conteudo:text.value,status:'rascunho'
   });
   if(error)throw error;
   await loadQueue();
   open(area,tipo==='video'?'Produção':'Campanhas');
   aviso('Rascunho salvo. Nenhum envio ou publicação realizado.');
  }catch(err){aviso('Falha ao salvar: '+err.message)}
  finally{save.disabled=false}
 };
 p.append(form);
}

async function change(row,status,date=null){
 const {data,error}=await db.from(Q).update({
  status,agendado_em:date,atualizado_em:new Date().toISOString()
 }).eq('id',row.id).eq('imobiliaria_id',T)
 .eq('status',row.status).select('id');

 if(error||!data?.length){
  aviso(error?.message||'Registro alterado por outro usuário.');
  return;
 }
 await loadQueue();render();
 aviso('Estado de homologação atualizado. Nenhuma publicação executada.');
}

function listaFila(rows,titulo){
 const p=panel(titulo);
 if(!queueOK){
  p.append(e('p','Fila indisponível. Aplique o SQL V48 ou verifique as permissões.'));
  return;
 }
 const filtro=select([
  ['','Todos os estados'],['rascunho','Rascunho'],
  ['revisao','Em revisão'],['aprovado','Aprovado'],
  ['reprovado','Reprovado'],['agendado','Agendado']
 ]);
 const holder=e('div');
 function draw(){
  holder.replaceChildren();
  const list=rows.filter(x=>!filtro.value||x.status===filtro.value);
  if(!list.length)holder.append(e('p','Nenhum registro nesta seleção.'));
  for(const r of list){
   const box=e('article','','panel');
   box.append(e('h3',r.titulo));
   box.append(e('p',`${r.tipo} · ${r.canal} · ${r.status}`));
   if(r.publico)box.append(e('p','Público: '+r.publico));
   const preview=e('details');preview.append(e('summary','Visualizar conteúdo'));
   const body=e('p',r.conteudo);body.style.whiteSpace='pre-wrap';
   preview.append(body);box.append(preview);

   if(r.agendado_em)box.append(e('p',
    'Agenda: '+new Date(r.agendado_em).toLocaleString('pt-BR',{
     timeZone:'America/Sao_Paulo'
    })));

   const bar=e('div','','actions');
   if(r.status==='rascunho'||r.status==='reprovado'){
    bar.append(button('Enviar para revisão',()=>change(r,'revisao')));
   }
   if(r.status==='revisao'){
    bar.append(button(r.tipo==='video'?'Aprovar roteiro':'Aprovar rascunho',
     ()=>change(r,'aprovado')));
    bar.append(button('Reprovar',()=>change(r,'reprovado')));
   }
   if(r.status==='aprovado'){
    const date=e('input');date.type='datetime-local';
    bar.append(date,button('Agendar homologação',()=>{
     if(!date.value){aviso('Informe data e horário.');return}
     const d=new Date(date.value+':00-03:00');
     if(!Number.isFinite(d.getTime())||d<=new Date()){
      aviso('Escolha um horário futuro.');return
     }
     change(r,'agendado',d.toISOString());
    }));
   }
   if(r.status==='agendado'){
    bar.append(button('Cancelar agenda',()=>change(r,'aprovado')));
   }
   box.append(bar);holder.append(box);
  }
 }
 filtro.onchange=draw;p.append(filtro,holder);draw();
}

// ===== V103: Gestão de Equipes > Corretores (cada empresa cadastra os seus) =====
const foneTela=t=>{const d=String(t||'').replace(/^55/,'');return d.length>=10?`(${d.slice(0,2)}) ${d.slice(2,-4)}-${d.slice(-4)}`:t||'—'};
const quando=d=>d?new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}):'—';
const tdTag=(t,ok)=>{const td=e('td');td.append(e('span',t,ok?'tag tag-ok':'tag'));return td};
async function equipe(){
 const p=panel('Corretores de '+EMPRESA);
 p.append(e('p','Quem está no rodízio recebe, um de cada vez, os clientes que pedem para falar com um corretor no WhatsApp. O mesmo cliente volta sempre para o mesmo corretor.'));
 const bar=e('div','','actions');
 const form=e('form','','panel');form.hidden=true;
 const holder=e('div','','scroll');
 bar.append(button('+ Novo corretor',()=>editar(null)));
 p.append(bar,form,holder);
 let lista=[];
 async function carregar(){
  holder.replaceChildren(e('p','Carregando equipe...'));
  const {data,error}=await db.rpc('ci360_equipe_listar',{p_empresa:T});
  if(error){holder.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}
  lista=data||[];
  $('indicadores').replaceChildren();
  metric('Corretores ativos',lista.filter(x=>x.ativo).length);
  metric('No rodízio',lista.filter(x=>x.ativo&&x.recebe_leads).length);
  metric('Clientes distribuídos',lista.reduce((a,x)=>a+(x.clientes||0),0));
  desenhar();
 }
 function desenhar(){
  holder.replaceChildren();
  if(!lista.length){holder.append(e('p','Nenhum corretor cadastrado. Clique em "+ Novo corretor".'));return}
  if(!lista.some(x=>x.ativo&&x.recebe_leads))aviso('Ninguém no rodízio: os pedidos de corretor vão para o número padrão da central.');
  const t=e('table');
  const h=t.createTHead().insertRow();
  for(const c of ['Nome','Função','CRECI','WhatsApp','Situação','Rodízio','Clientes','Último cliente',''])h.append(e('th',c));
  const b=t.createTBody();
  for(const r of lista){
   const tr=b.insertRow();
   tr.append(e('td',r.nome||'—'),e('td',r.funcao||'—'),e('td',r.creci||'—'),e('td',foneTela(r.telefone)),
    tdTag(r.ativo?'Ativo':'Inativo',r.ativo),
    tdTag(r.ativo&&r.recebe_leads?'Sim':'Não',r.ativo&&r.recebe_leads),
    e('td',String(r.clientes||0)),e('td',quando(r.ultimo_lead_em)));
   const td=e('td');const acts=e('div','','actions');acts.style.marginTop='0';
   acts.append(button('Editar',()=>editar(r),'sec'));
   if(r.ativo)acts.append(r.recebe_leads?button('Tirar do rodízio',()=>salvar(r,{recebe:false}),'sec'):button('Pôr no rodízio',()=>salvar(r,{recebe:true}),'ok'));
   acts.append(r.ativo?button('Desativar',()=>{if(confirm('Desativar '+r.nome+'? Ele sai do rodízio e não recebe mais clientes.'))salvar(r,{ativo:false,recebe:false})},'perigo'):button('Reativar',()=>salvar(r,{ativo:true}),'ok'));
   td.append(acts);tr.append(td);
  }
  holder.append(t);
 }
 async function salvar(r,mud={},campos=null){
  const v=campos||{nome:r.nome,funcao:r.funcao,creci:r.creci,telefone:r.telefone};
  const {error}=await db.rpc('ci360_equipe_salvar',{p_empresa:T,p_codigo:r?.codigo||null,
   p_nome:v.nome,p_funcao:v.funcao||null,p_creci:v.creci||null,p_telefone:v.telefone,
   p_ativo:mud.ativo??r?.ativo??true,p_recebe_leads:mud.recebe??r?.recebe_leads??true});
  if(error){aviso('Não foi salvo: '+error.message);return false}
  aviso('Equipe atualizada.');await carregar();return true;
 }
 function editar(r){
  form.replaceChildren();form.hidden=false;
  form.append(e('h3',r?'Editar '+r.nome:'Novo corretor'));
  const nome=e('input');nome.required=true;nome.maxLength=120;nome.value=r?.nome||'';
  const funcao=e('input');funcao.placeholder='Ex.: Corretor, Gerente';funcao.value=r?.funcao||'Corretor';
  const creci=e('input');creci.placeholder='Opcional';creci.value=r?.creci||'';
  const tel=e('input');tel.required=true;tel.inputMode='tel';tel.placeholder='(11) 99999-9999';tel.value=r?foneTela(r.telefone):'';
  const rod=e('input');rod.type='checkbox';rod.checked=r?!!r.recebe_leads:true;rod.style.width='auto';
  field(form,'Nome',nome);field(form,'Função',funcao);field(form,'CRECI',creci);field(form,'WhatsApp com DDD',tel);
  const lb=e('label','','field');lb.style.display='flex';lb.style.gap='8px';lb.style.alignItems='center';
  lb.append(rod,e('span','Entra no rodízio de clientes'));form.append(lb);
  const ok=e('button','Salvar');ok.type='submit';ok.classList.add('btn-ok');
  const acts=e('div','','actions');acts.append(ok,button('Cancelar',()=>{form.hidden=true},'sec'));form.append(acts);
  form.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;
   const feito=await salvar(r,{ativo:r?r.ativo:true,recebe:rod.checked},{nome:nome.value,funcao:funcao.value,creci:creci.value,telefone:tel.value});
   ok.disabled=false;if(feito)form.hidden=true;};
  nome.focus();
 }
 await carregar();
}

function render(){
 $('titulo').textContent=areas[area][1];
 $('breadcrumb').textContent='Central administrativa / '+areas[area][1];
 $('descricao').textContent='Gestão integrada · Dados autorizados · Homologação';
 $('submenus').replaceChildren();
 $('indicadores').replaceChildren();
 $('conteudo').replaceChildren();
 aviso();
 for(const t of areas[area][2].split('|')){
  const b=button(t,()=>{tab=t;render()});
  if(tab===t)b.className='active';
  $('submenus').append(b);
 }

 const n=(fn)=>queueOK?fila.filter(fn).length:null;

 if(area==='executivo'){
  metric('Leads',counts.leads);
  metric('Empreendimentos',catalogOK?catalog.length:null);
  metric('Consentimentos',counts.consent);
  metric('Sem corretor',counts.semCorretor);
  metric('Em revisão',n(x=>x.status==='revisao'));
  metric('Agenda comercial',counts.agenda);
  metric('Roteiros',n(x=>x.tipo==='video'));
  metric('Agendados',n(x=>x.status==='agendado'));
 }

 if(area==='leads'||area==='comercial'||area==='ia'){
  metric('Leads cadastrados',counts.leads);
  metric('Consentimentos',counts.consent);
  metric('Sem responsável',counts.semCorretor);
  const p=panel('CRM existente');
  p.append(e('p','Acesse a carteira e as funções comerciais já implantadas.'));
  links(p,[['Abrir CRM de Leads','monitor-crm.html'],['Área de acesso','acesso.html?legacy=1']]);
  return;
 }

 if(area==='marketing'||area==='studio'||area==='redes'){
  metric('Campanhas',n(x=>x.tipo==='campanha'));
  metric('Roteiros',n(x=>x.tipo==='video'));
  metric('Em revisão',n(x=>x.status==='revisao'));
  metric('Aprovados',n(x=>x.status==='aprovado'));
  metric('Agendados',n(x=>x.status==='agendado'));
 }

 if(tab==='Criar campanha'){formDraft('campanha');return}
 if(tab==='Criar roteiro'){formDraft('video');return}
 if(area==='imoveis'||tab==='Biblioteca'){catalogo();return}

 if(tab==='Aprovações'||tab==='Pendências'){
  listaFila(fila.filter(x=>x.status==='revisao'),'Fila de revisão');return;
 }

 if(tab==='Agenda'||tab==='Publicações'){
  listaFila(fila.filter(x=>x.status==='agendado'),'Agenda de homologação');return;
 }

 if(area==='marketing'&&tab!=='Tráfego pago'){
  const p=panel('Operação de campanhas');
  p.append(button('Nova campanha',()=>open('marketing','Criar campanha')));
  listaFila(fila.filter(x=>x.tipo==='campanha'),'Campanhas manuais');return;
 }

 if(area==='studio'){
  const p=panel('Produção de conteúdo');
  p.append(e('p','Roteiros disponíveis. A renderização MP4 ainda não está conectada ao Studio.'));
  p.append(button('Novo roteiro',()=>open('studio','Criar roteiro')));
  listaFila(fila.filter(x=>x.tipo==='video'),'Roteiros e revisão');return;
 }

 if(area==='redes'&&canais.includes(tab.toLowerCase())){
  const p=panel('Canal: '+tab);
  p.append(e('p','Publicação automática bloqueada. Métricas aguardam integração autorizada.'));
  for(const k of ['Alcance','Visualizações','Cliques','Interações','Mensagens','Leads']){
   metric(k,null);
  }
  listaFila(fila.filter(x=>x.canal===tab.toLowerCase()),'Conteúdo do canal');
  return;
 }

 if(area==='conteudo'||tab==='Tráfego pago'||tab==='Interações'||tab==='Resultados'){
  for(const k of ['Alcance','Cliques','Comentários','Mensagens','Conversões','Receita']){
   metric(k,null);
  }
  const p=panel('Inteligência de resultados');
  p.append(e('p','Aguardando métricas verificáveis dos canais. Valores não disponíveis são exibidos como —.'));
  return;
 }

 if(area==='equipes'&&(tab==='Corretores'||(CARGO==='gerente'&&tab==='Resumo'))){equipe();return}

 if(area==='agenda')metric('Agendamentos CRM',counts.agenda);
 if(area==='equipes'||area==='administracao')metric('Vínculos ativos',counts.equipe);

 if(area==='integracoes'){
  const p=panel('Integrações');
  p.append(e('p','Supabase: sessão administrativa validada.'));
  p.append(e('p','Catálogo: '+(catalogOK?'respondendo':'indisponível')));
  p.append(e('p','Fila V48: '+(queueOK?'disponível':'migração ou permissão pendente')));
  p.append(e('p','n8n, Evolution, Studio e redes: telemetria ainda não conectada ao painel.'));
  links(p,[['n8n local','http://localhost:5678'],
   ['Evolution Manager','http://localhost:8080/manager']]);
  return;
 }

 if(area==='executivo'){
  const p=panel('Acesso rápido');
  const grid=e('div','','grid');
  for(const id of ['leads','marketing','studio','redes','imoveis','integracoes']){
   grid.append(button(areas[id][1],()=>open(id)));
  }
  p.append(grid);return;
 }

 const p=panel(tab);
 p.append(e('p','Área organizada. A integração específica deste submenu será validada antes de liberar suas operações.'));
}

async function entrar(){
 const {data,error}=await db.auth.getUser();
 if(error||!data.user)return;
 user=data.user;

 const r=await db.rpc('ci360_minhas_empresas');
 if(r.error||!r.data?.length){
  $('loginStatus').textContent='Acesso restrito ao administrador ou gerente ativo de uma empresa.';
  return;
 }
 // Mais de uma empresa: usa a escolhida antes nesta aba, senão a primeira
 let escolha=null;try{escolha=sessionStorage.getItem('ci360_central_empresa')}catch{}
 const emp=r.data.find(x=>x.imobiliaria_id===escolha)||r.data[0];
 T=emp.imobiliaria_id;EMPRESA=emp.nome;CARGO=emp.cargo;
 const marca=document.querySelector('header b');if(marca)marca.textContent=EMPRESA.toUpperCase();
 const sub=document.querySelector('header small');if(sub)sub.textContent=(CARGO==='gerente'?'Gerência':'Administração')+' · V103';
 if(r.data.length>1){
  const s=select(r.data.map(x=>[x.imobiliaria_id,x.nome]));s.value=T;s.style.width='auto';
  s.onchange=()=>{try{sessionStorage.setItem('ci360_central_empresa',s.value)}catch{}location.reload()};
  $('refresh').before(s);
 }
 authorized=true;
 $('login').hidden=true;
 $('app').hidden=false;
 if(CARGO==='gerente'){area='equipes';tab='Corretores'}
 menu();await refresh();
}

async function init(){
 try{
  if(!cfg.supabaseUrl||!cfg.supabaseAnonKey){
   throw Error('Configuração pública Supabase não encontrada.');
  }
  if(cfg.supabaseAnonKey.startsWith('sb_secret_')){
   throw Error('Chave privilegiada não permitida no navegador.');
  }
  if(cfg.supabaseAnonKey.includes('.')){
   try{
    const jwt=cfg.supabaseAnonKey.split('.')[1]
      .replace(/-/g,'+').replace(/_/g,'/');
    if(JSON.parse(atob(jwt)).role==='service_role'){
     throw Error('Chave privilegiada não permitida no navegador.');
    }
   }catch(err){
    if(err.message.includes('privilegiada'))throw err;
   }
  }

  db=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);

  $('loginForm').onsubmit=async ev=>{
   ev.preventDefault();
   $('loginStatus').textContent='Validando acesso...';
   const {error}=await db.auth.signInWithPassword({
    email:$('email').value,password:$('senha').value
   });
   $('senha').value='';
   if(error){$('loginStatus').textContent=error.message;return}
   await entrar();
  };

  $('logout').onclick=async()=>{
   await db.auth.signOut();location.reload();
  };
  $('refresh').onclick=refresh;
  $('toggleMenu').onclick=()=>$('app').classList.toggle('collapsed');
  $('buscaMenu').oninput=menu;

  db.auth.onAuthStateChange(event=>{
   if(event==='SIGNED_OUT'&&authorized)location.reload();
  });

  await entrar();
 }catch(err){$('loginStatus').textContent=err.message}
}

init();