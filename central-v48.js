import {createClient} from
'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const T='b3e02226-6602-4775-8d7a-6155b2c0f993';
const Q='ci360_v48_homologacao';
const $=id=>document.getElementById(id);
const cfg=window.CONFIG||{};
let db,user,area='executivo',tab='Resumo';
let catalog=[],fila=[],counts={},queueOK=false;
let catalogOK=false,authorized=false;
let seq=0; // evita que uma tela antiga desenhe por cima da atual

const groups=[
 ['Gestão e Administração',[
  ['administracao','Administração Geral','Resumo|Usuários|Permissões|Auditoria'],
  ['equipes','Gestão de Equipes','Resumo|Corretores|Metas|Desempenho'],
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
  ['imoveis','Imóveis e Empreendimentos','Resumo|Catálogo|Importar|Fotos|Plantas|Vídeos'],
  ['parceiros','Construtoras e Parceiros','Construtoras|Importações'],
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

const button=(text,fn)=>{
 const b=e('button',text);
 b.type='button';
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
 $('menu').append(button('Painel Executivo',()=>open('executivo')));
 for(const [nome,items] of groups){
  const d=e('details');
  d.append(e('summary',nome));
  let total=0;
  for(const a of items){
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

function render(){
 seq++;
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
 if(area==='parceiros'&&tab!=='Importações'){construtorasTela();return}
 if((area==='imoveis'&&tab==='Importar')||(area==='parceiros'&&tab==='Importações')){importacoesTela();return}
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

// ===== Construtoras parceiras e importação de empreendimentos (V49) =====
// Tudo pela tela: o banco só aceita administrador ativo desta empresa (funções ci360_crm_*).
async function rpc(nome,args={}){
 const {data,error}=await db.rpc(nome,{p_imobiliaria:T,...args});
 if(error)throw error;
 return data;
}
const brl=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

async function construtorasTela(){
 const my=seq;
 let lista=[];
 try{lista=await rpc('ci360_crm_construtoras')}
 catch(err){if(my===seq)panel('Construtoras').append(e('p','Falha ao consultar: '+err.message));return}
 if(my!==seq)return;
 metric('Construtoras',lista.length);
 metric('Empreendimentos',lista.reduce((s,c)=>s+c.imoveis,0));
 metric('No site',lista.reduce((s,c)=>s+c.publicados,0));
 metric('Fotos no banco',lista.reduce((s,c)=>s+c.fotos,0));

 const p=panel('Construtoras parceiras');
 p.append(e('p','Cada construtora fica separada: pasta própria, site oficial autorizado e autorização de uso do material. Mesmo grupo não mistura material.'));
 const grid=e('div','','grid');p.append(grid);
 for(const c of lista){
  const card=e('article','','property');
  card.append(e('h3',c.nome));
  card.append(e('p',[c.grupo,c.linha].filter(Boolean).join(' · ')||'Sem grupo'));
  card.append(e('p',`${c.imoveis} empreendimentos · ${c.publicados} no site · ${c.fotos} fotos`));
  card.append(e('p','Site autorizado: '+((c.fontes||[]).map(f=>f.descricao).join(', ')||'nenhum')));
  card.append(e('p','Pasta: '+c.pasta));
  const st=select([['pendente_documento','Pendente de documento'],['ativa','Ativa'],['suspensa','Suspensa'],['revogada','Revogada']]);
  st.value=c.autorizacao||'pendente_documento';
  const lab=e('label','','field');lab.append(e('span','Autorização de uso do material'),st);card.append(lab);
  st.onchange=async()=>{
   if((st.value==='revogada'||st.value==='suspensa')&&
      !confirm('As fotos desta construtora vão sair do site e da TV. Confirmar?')){st.value=c.autorizacao||'pendente_documento';return}
   try{await rpc('ci360_crm_autorizacao',{p_construtora:c.id,p_status:st.value});c.autorizacao=st.value;aviso('Autorização de '+c.nome+' atualizada.')}
   catch(err){st.value=c.autorizacao||'pendente_documento';aviso('Falha: '+err.message)}
  };
  card.append(button('Importar empreendimento',()=>{
   open('imoveis','Importar');
   setTimeout(()=>{const s=$('impConstrutora');if(s)s.value=c.id},800);
  }));
  grid.append(card);
 }
 if(!lista.length)p.append(e('p','Nenhuma construtora cadastrada.'));

 const f=panel('Cadastrar construtora parceira');
 const form=e('form');
 const nome=e('input');nome.required=true;nome.placeholder='ex.: Kazzas';
 const site=e('input');site.required=true;site.placeholder='ex.: kazzas.com.br';
 const grupo=e('input');grupo.placeholder='ex.: Grupo Kallas';
 const linha=select([['','—'],['economico (MCMV)','Econômico (MCMV)'],['medio padrao','Médio padrão'],
  ['alto e medio padrao','Alto e médio padrão'],['alto padrao','Alto padrão'],['loteamento','Loteamento']]);
 field(form,'Nome da construtora',nome);
 field(form,'Site oficial (de onde vêm fotos e dados)',site);
 field(form,'Grupo empresarial (opcional)',grupo);
 field(form,'Linha de produto',linha);
 const salvar=e('button','Cadastrar construtora');salvar.type='submit';form.append(salvar);
 form.onsubmit=async ev=>{
  ev.preventDefault();salvar.disabled=true;
  try{
   const r=await rpc('ci360_crm_salvar_construtora',{p_nome:nome.value,p_site:site.value,p_grupo:grupo.value||null,p_linha:linha.value||null});
   render();aviso('Construtora cadastrada. Pasta: '+r.pasta+' · autorização pendente de documento.');
  }catch(err){aviso('Falha: '+err.message)}
  finally{salvar.disabled=false}
 };
 f.append(form);
}

async function importacoesTela(){
 const my=seq;
 let cons=[],imps=[];
 try{[cons,imps]=await Promise.all([rpc('ci360_crm_construtoras'),rpc('ci360_crm_importacoes')])}
 catch(err){if(my===seq)panel('Importar').append(e('p','Falha ao consultar: '+err.message));return}
 if(my!==seq)return;
 const nomes={pendente:'Na fila',lendo:'Lendo a página',fotos_na_fila:'Baixando fotos',concluido:'Concluído',erro:'Erro',cancelado:'Cancelado'};
 metric('Pedidos',imps.length);
 metric('Baixando fotos',imps.filter(x=>x.status==='fotos_na_fila').length);
 metric('Concluídos',imps.filter(x=>x.status==='concluido').length);
 metric('No site',imps.filter(x=>x.publicado).length);

 const f=panel('Importar empreendimento do site oficial');
 f.append(e('p','Cole o link da página oficial do empreendimento. O sistema lê a página, cadastra como rascunho e baixa as fotos otimizadas para redes sociais. Nada vai para o site sem a sua aprovação.'));
 const form=e('form');
 const sc=select(cons.map(c=>[c.id,c.nome+(c.grupo?' ('+c.grupo+')':'')]));sc.id='impConstrutora';
 const url=e('input');url.type='url';url.required=true;url.placeholder='https://kazzas.com.br/imoveis/nome-do-empreendimento';
 field(form,'Construtora',sc);field(form,'Link oficial do empreendimento',url);
 const b=e('button','Importar');b.type='submit';form.append(b);
 form.onsubmit=async ev=>{
  ev.preventDefault();b.disabled=true;
  try{await rpc('ci360_crm_importar',{p_construtora:sc.value,p_url:url.value});render();aviso('Pedido criado. A leitura começa em até 2 minutos.')}
  catch(err){aviso('Falha: '+err.message)}
  finally{b.disabled=false}
 };
 f.append(form);

 const l=panel('Andamento das importações');
 l.append(button('Atualizar andamento',()=>render()));
 const grid=e('div','','grid');l.append(grid);
 if(!imps.length)l.append(e('p','Nenhuma importação ainda.'));
 for(const x of imps){
  const card=e('article','','property');
  card.append(e('h3',x.titulo||x.url.split('/').filter(Boolean).pop()));
  card.append(e('p',`${x.construtora} · ${nomes[x.status]||x.status} · ${x.publicado?'NO SITE':'rascunho'}`));
  if(x.fotos_na_fila)card.append(e('p',`Fotos: ${x.fotos_baixadas} de ${x.fotos_na_fila}`+(x.fotos_com_erro?` · ${x.fotos_com_erro} com erro`:'')));
  const pr=x.preco_referencia;
  if(pr&&pr.valor)card.append(e('p',`Preço de referência: a partir de ${brl(pr.valor)} (${pr.fonte}, não oficial)`));
  else card.append(e('p','Preço: aguardando tabela oficial da construtora'));
  if(x.mensagem)card.append(e('p',x.mensagem));
  const a=e('a','Página oficial ↗');a.href=x.url;a.target='_blank';a.rel='noopener';card.append(a);
  if(x.imovel_id){
   card.append(button(x.publicado?'Tirar do site':'Aprovar e publicar no site',async()=>{
    if(!x.publicado&&Number(x.fotos_baixadas)<15&&!confirm('Este empreendimento tem menos de 15 fotos prontas. Publicar mesmo assim?'))return;
    try{await rpc('ci360_crm_publicar_imovel',{p_imovel:x.imovel_id,p_publicar:!x.publicado});render();aviso(x.publicado?'Retirado do site.':'Publicado no site.')}
    catch(err){aviso('Falha: '+err.message)}
   }));
  }
  grid.append(card);
 }
}

async function entrar(){
 const {data,error}=await db.auth.getUser();
 if(error||!data.user)return;
 user=data.user;

 const r=await db.from('tenant_usuarios')
 .select('imobiliaria_id,cargo,ativo')
 .eq('usuario_auth_id',user.id)
 .eq('imobiliaria_id',T)
 .eq('cargo','administrador')
 .eq('ativo',true);

 if(r.error||!r.data?.length){
  $('loginStatus').textContent='Acesso restrito ao administrador ativo da CEDROIPE.';
  return;
 }
 authorized=true;
 $('login').hidden=true;
 $('app').hidden=false;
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