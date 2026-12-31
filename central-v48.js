import {createClient} from
'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// V103: a empresa vem do login (administrador ou gerente), não fica mais fixa na CedroIpê
let T=null,EMPRESA='',CARGO='',SITE_EMPRESA=null;
// V104: módulos contratados. Cada área do menu depende de um módulo; 'plataforma' = só a administração da CedroIpê
const PLATAFORMA_ID='b3e02226-6602-4775-8d7a-6155b2c0f993';
let MODS=new Set(),ADMIN_PLATAFORMA=false,ADM_PLAT_GERAL=false;
const AREA_MOD={administracao:'users_permissions',equipes:'users_permissions',juridico:'documents_contracts',saas:'plataforma',portais:'real_estate_operations',
 leads:'leads_pipeline',hunter:'leads_pipeline',ia:'ai_assistant',comercial:'leads_pipeline',agenda:'tasks_calendar',negociacoes:'real_estate_operations',
 marketing:'digital_presence',studio:'digital_presence',redes:'digital_presence',conteudo:'reports_dashboard',
 imoveis:'real_estate_operations',parceiros:'real_estate_operations',mercado:'real_estate_operations',posvenda:'crm',
 documentos:'documents_contracts',financeiro:'finance',integracoes:'integrations'};
// V106: o que cada cargo vê (além do módulo contratado)
const CARGO_AREAS={
 superintendencia:['executivo','administracao','equipes','leads','hunter','comercial','agenda','negociacoes','ia','marketing','studio','redes','conteudo','imoveis'],
 gerente:['executivo','administracao','equipes','leads','hunter','comercial','agenda','negociacoes','ia','marketing','studio','redes','conteudo','imoveis'],
 coordenador:['executivo','leads','comercial','agenda','negociacoes','imoveis'],
 corretor:['executivo','leads','agenda','imoveis']};
const NOME_CARGO={administrador:'Administração',diretoria:'Diretoria',superintendencia:'Superintendência',gerente:'Gerência',coordenador:'Coordenação',corretor:'Corretor'};
const liberada=id=>{if(id==='mapas')return revAdmin();if(CARGO_AREAS[CARGO]&&!CARGO_AREAS[CARGO].includes(id))return false;if(id==='executivo')return MODS.has('reports_dashboard')||MODS.has('leads_pipeline');const m=AREA_MOD[id];if(!m)return true;if(m==='plataforma')return ADMIN_PLATAFORMA;return MODS.has(m)};
const Q='ci360_v48_homologacao';
const $=id=>document.getElementById(id);
const cfg=window.CONFIG||{};
let db,user,area='executivo',tab='Visão geral';
let catalog=[],fila=[],counts={},queueOK=false;
let catalogOK=false,authorized=false;
let seq=0; // evita que uma tela antiga desenhe por cima da atual

const groups=[
 ['Gestão e Administração',[
  ['administracao','Administração Geral','Resumo|Usuários|Permissões|Auditoria'],
  ['equipes','Gestão de Equipes','Corretores|Resumo|Metas|Desempenho'],
  ['juridico','Jurídico e Compliance','Resumo|LGPD|Garantias|Pendências'],
  ['saas','Planos e Licenças','Licenças|Pacotes|Módulos']
 ]],
 ['Comercial e Atendimento',[
  ['leads','Captação de Leads','Funil|Disparos WhatsApp|Resumo|Temperatura|Qualificação|Recuperação'],
  ['hunter','Íris Hunter','Hoje|Google Maps|Captados|Trabalho do agente|Fontes|Histórico'],
  ['ia','Atendimento com IA','Resumo|Conversas|Redes sociais|Campanhas|Portais|Central de Setup'],
  ['comercial','Gestão Comercial e Funil','Funil|Disparos WhatsApp|Resumo|Oportunidades|Conversões'],
  ['agenda','Agenda e Visitas','Resumo|Visitas|Compromissos|Publicações'],
  ['negociacoes','Propostas e Negociações','Resumo|Propostas|Negociações|Fechamentos']
 ]],
 ['Marketing e Divulgação',[
  ['marketing','Marketing e Campanhas','Resumo|Criar campanha|Campanhas|Aprovações|Agenda|Tráfego pago'],
  ['studio','Studio de Vídeos','Criar vídeos|Resumo|Criar roteiro|Biblioteca|Produção|Aprovações|Agenda'],
  ['redes','Redes Sociais','Publicações|TikTok|Conexões|Interações|Resumo|Facebook|Instagram|WhatsApp|YouTube|Pinterest|Agenda'],
  ['conteudo','Inteligência de Conteúdo','Resumo|Orgânico|Cliques|Retenção|Interações|Conversões']
 ]],
 ['Operações Imobiliárias',[
  ['imoveis','Imóveis e Empreendimentos','Catálogo|Cadastrar imóvel|Importar|Resumo'],
  ['portais','Portais de Imóveis','Anúncios|Resultado|Ligação'],
  ['parceiros','Construtoras e Parceiros','Construtoras|Importações'],
  ['mercado','Inteligência de Mercado e Regiões','Resumo|Bairros|Regiões|Mobilidade|Preços'],
  ['posvenda','Pós-venda','Resumo|Clientes|Pendências|Relacionamento'],
  ['documentos','Documentos e Contratos','Resumo|Documentos|Contratos|Assinaturas'],
  ['financeiro','Financeiro e Comissões','Resumo|Receitas|Despesas|Comissões|Faturamento']
 ]],
 ['Tecnologia',[
  ['integracoes','Central de Integrações','Resumo|Supabase|n8n|Docker|WhatsApp|Studio|Redes sociais|Cloudflare'],
  ['mapas','Mapas oficiais','Áreas|Telas e formulários|Automações|Infraestrutura|Manutenção']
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
 if(liberada('executivo'))$('menu').append(button('Painel Executivo',()=>open('executivo')));
 for(const [nome,items] of groups){
  const d=e('details');
  d.append(e('summary',nome));
  let total=0;
  for(const a of items){
   if(!liberada(a[0]))continue;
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

function open(id,t){
 if(!liberada(id)){aviso('Este módulo não está contratado para '+EMPRESA+'.');return}
 const tabsPermitidas=(typeof revTabs==='function'&&typeof revPode==='function')?revTabs(id).filter(x=>revPode(id,x)):areas[id][2].split('|');
 const alvo=(t&&(!tabsPermitidas.length||tabsPermitidas.includes(t)))?t:(tabsPermitidas[0]||areas[id][2].split('|')[0]);
 area=id;tab=alvo;marcarMenu('recentes');menu();render();
}

let MEUS_IMOVEIS=null;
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
 if(CENTRAL&&usaCentrais())render(); // V313: as centrais aparecem na hora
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
   // V268: cada empresa vê só os imóveis dela (cadastro único na CedroIpê; nada é duplicado)
   if(T!==PLATAFORMA_ID){const v=await db.rpc('ci360_crm_catalogo_ids',{p_empresa:T});if(v.error||!Array.isArray(v.data))throw Error('Catálogo da empresa indisponível');const meus=new Set(v.data.map(String));catalog=data.filter(i=>meus.has(String(i.id)))}else catalog=data;
   catalogOK=true;
   // V108: corretor vê só os imóveis da carteira dele
   if(CARGO==='corretor'){const m=await db.rpc('ci360_meus_imoveis',{p_empresa:T});MEUS_IMOVEIS=new Set((m.data||[]).map(x=>typeof x==='string'?x:Object.values(x)[0]));catalog=catalog.filter(i=>MEUS_IMOVEIS.has(String(i.id)))}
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

// CedroIpê · Planejamento de mídia
const adsReturn=location.hash.startsWith('#ads_state=')?new URLSearchParams(location.hash.slice(1)):null;
if(adsReturn)history.replaceState(null,'',location.pathname);
let adsMessage='';
async function contasAds(body){
 const {data,error}=await db.functions.invoke('ci360-ads-contas',{body:{empresa:T,...body}});
 if(error||data?.erro||!data)throw Error(data?.erro||'Não foi possível verificar a conexão. Entre novamente no CRM.');
 return data;
}
// V244: sites públicos das 4 empresas (botão no topo para a administração da CedroIpê, em qualquer empresa escolhida)
const SITES_PUBLICOS=[
 ['CedroIpê Imóveis','https://cedroipeimoveis.pages.dev/','Catálogo completo · todas as construtoras'],
 ['Madami','https://madami-kazzas.pages.dev/','Kazzas'],
 ['Plano&GO','https://planoego.pages.dev/','Plano&Plano · David Galante'],
 ['Eduardo Miguel','https://eduardo-miguel.pages.dev/','Site do Eduardo Miguel']
];
function cardsSites(host){
 const label=e('label','Filtrar empresa'),sel=e('select'),cards=e('div');
 sel.add(new Option('Todas as 4 empresas',''));for(const [n] of SITES_PUBLICOS)sel.add(new Option(n,n));
 sel.style.cssText='display:block;margin:6px 0 0;padding:10px;font-size:15px;min-width:240px';
 label.style.cssText='display:block;font-weight:700';label.append(sel);host.append(label,cards);
 cards.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px;margin-top:16px';
 const btn=(t,url,cor)=>{const a=e('a',t);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.style.cssText='background:'+cor+';color:#fff;display:inline-block;text-decoration:none;border-radius:8px;padding:10px 12px;font-weight:650;margin:4px 6px 0 0';return a};
 function draw(){cards.replaceChildren();for(const [n,url,info] of SITES_PUBLICOS){
  if(sel.value&&sel.value!==n)continue;
  const c=e('section','','panel');c.style.margin='0';
  const host=e('p',new URL(url).hostname);host.style.cssText='overflow-wrap:anywhere;color:#456;font-size:13px';
  const v=Date.now();
  c.append(e('h3',n),e('p',info),host,btn('Abrir site ↗',url+'?v='+v,'#135944'),btn('Central ↗',url+'central-v48?v='+v,'#092b45'));cards.append(c)
 }}
 sel.onchange=draw;draw();
}
async function usuariosAdmin(){
 const id=++seq;
 const cardEmp=panel('Cadastro de CRECI da empresa (opcional)');
 const cardUsr=panel('Usuários da empresa e CRECI');
 cardEmp.append(e('p','Carregando cadastro de usuários e CRECI…'));
 const {data,error}=await db.rpc('ci360_admin_usuarios_listar',{p_empresa:T});
 if(id!==seq)return;
 cardEmp.replaceChildren(e('h3','Cadastro de CRECI da empresa (opcional)'));
 if(error||!data){
  cardEmp.append(e('p','Não foi possível carregar os usuários: '+(error?.message||'sem permissão.')));
  return;
 }
 const usuarios=Array.isArray(data.usuarios)?data.usuarios:[];
 const convites=Array.isArray(data.convites)?data.convites:[];
 metric('Usuários ativos',usuarios.filter(x=>x.ativo).length);
 metric('Convites pendentes',convites.length);

 // Card 1: CRECI geral da empresa (exibido no site) — opcional
 const fEmp=e('form');
 const inEmp=e('input');inEmp.maxLength=60;inEmp.placeholder='Ex.: CRECI-SP 123456-J (opcional)';inEmp.value=data.creci_empresa||'';
 inEmp.disabled=!data.pode_editar_empresa;
 field(fEmp,'CRECI oficial da empresa (opcional — exibido no rodapé do site)',inEmp);
 const stEmp=e('p','');
 if(data.pode_editar_empresa){
  const bEmp=e('button','Salvar CRECI da empresa');
  fEmp.append(bEmp,stEmp);
  fEmp.onsubmit=async ev=>{
   ev.preventDefault();bEmp.disabled=true;stEmp.textContent='Salvando…';
   const r=await db.rpc('ci360_admin_empresa_creci_salvar',{p_empresa:T,p_creci:inEmp.value.trim()||null});
   bEmp.disabled=false;
   if(r.error){stEmp.textContent='Erro ao salvar: '+r.error.message;return;}
   stEmp.textContent='CRECI da empresa salvo com sucesso!';
   aviso('CRECI da empresa atualizado.');
  };
 }else{
  fEmp.append(e('p','Somente a administração da empresa pode alterar o CRECI institucional.'));
 }
 cardEmp.append(fEmp);

 // Card 2: Lista de usuários + edição rápida de CRECI (opcional) e WhatsApp
 cardUsr.replaceChildren(e('h3','Usuários da empresa e CRECI'));
 cardUsr.append(e('p','O campo CRECI é opcional (preserva todas as profissões). Usuários novos também podem informar o CRECI no primeiro acesso.'));
 const editor=e('div');cardUsr.append(editor);
 function abrirEditor(u){
  editor.replaceChildren();
  const box=e('div','','panel');
  box.append(e('h4','Atualizar cadastro · '+(u.nome||u.email)));
  const f=e('form');
  const inC=e('input');inC.maxLength=60;inC.placeholder='Ex.: CRECI-SP 123456-F (opcional)';inC.value=u.creci||'';
  const inW=e('input');inW.inputMode='tel';inW.placeholder='(11) 99999-9999';inW.value=u.whatsapp?foneTela(u.whatsapp):'';
  field(f,'CRECI (opcional)',inC);
  field(f,'WhatsApp com DDD',inW);
  const bOk=e('button','Salvar cadastro');
  const bCan=button('Cancelar',()=>editor.replaceChildren(),'sec');
  const ac=e('div','','actions');ac.append(bOk,bCan);
  f.append(ac);
  f.onsubmit=async ev=>{
   ev.preventDefault();bOk.disabled=true;
   const r=await db.rpc('ci360_admin_usuario_creci_salvar',{p_empresa:T,p_usuario_id:u.id,p_creci:inC.value.trim()||null,p_whatsapp:inW.value.trim()||null});
   bOk.disabled=false;
   if(r.error){aviso('Erro ao salvar: '+r.error.message);return;}
   aviso('Cadastro de '+(u.nome||u.email)+' atualizado.');
   usuariosAdmin();
  };
  box.append(f);editor.append(box);inC.focus();
 }
 if(!usuarios.length){
  cardUsr.append(e('p','Nenhum usuário vinculado a esta empresa.'));
 }else{
  const t=e('table','','tbl');
  const th=t.createTHead().insertRow();
  for(const col of ['Nome','E-mail','Cargo','WhatsApp','CRECI','Situação','Ação'])th.append(e('th',col));
  const tb=t.createTBody();
  for(const u of usuarios){
   const tr=tb.insertRow();
   const bt=button('Editar CRECI',()=>abrirEditor(u),'sec');
   tr.append(
    e('td',u.nome||'—'),
    e('td',u.email||'—'),
    e('td',NOME_CARGO[u.cargo]||u.cargo||'—'),
    e('td',u.whatsapp?foneTela(u.whatsapp):'—'),
    e('td',u.creci||'Não informado'),
    tdTag(u.ativo?'Ativo':'Inativo',u.ativo),
    (()=>{const td=e('td');td.append(bt);return td;})()
   );
  }
  const wrap=e('div','','tbl-wrap');wrap.append(t);cardUsr.append(wrap);
 }

 if(convites.length){
  const cardConv=panel('Convites pendentes de primeiro acesso');
  const t2=e('table','','tbl');
  const th2=t2.createTHead().insertRow();
  for(const col of ['Nome','E-mail','Cargo','WhatsApp','CRECI'])th2.append(e('th',col));
  const tb2=t2.createTBody();
  for(const c of convites){
   const tr=tb2.insertRow();
   tr.append(e('td',c.nome||'—'),e('td',c.email||'—'),e('td',NOME_CARGO[c.cargo]||c.cargo||'—'),e('td',c.telefone?foneTela(c.telefone):'—'),e('td',c.creci||'Informará no 1º acesso (opcional)'));
  }
  const w2=e('div','','tbl-wrap');w2.append(t2);cardConv.append(w2);
 }
}
function sitesPublicos(){const p=panel('Sites públicos');cardsSites(p)}
function abrirSitesPublicos(){
 document.getElementById('ciSitesBox')?.remove();
 const box=e('div');box.id='ciSitesBox';box.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,15,35,.55);display:flex;align-items:flex-start;justify-content:center;padding:40px 14px;overflow:auto';
 const card=e('div');card.style.cssText='background:#fff;color:#172b3b;border-radius:14px;max-width:1100px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.35)';
 const fechar=e('button','Fechar ✕');fechar.style.cssText='float:right';fechar.onclick=()=>box.remove();
 card.append(fechar,e('h2','🌐 Sites públicos'));cardsSites(card);box.append(card);
 box.onclick=ev=>{if(ev.target===box)box.remove()};document.body.append(box);
}
function resumoRitmo(r){
 const alt=r.ritmo==='alternado',dias=Math.ceil(((Date.parse(r.data_fim)-Date.parse(r.data_inicio))/86400000+1)/(alt?2:1));
 return (alt?'Dia sim, dia não':'Todos os dias')+' · '+dias+' dias ativos · Projeção '+(dias*Number(r.orcamento_diario_total)).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
}
function painelVerbas(parent){
 const el=e('div');el.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:14px 0';parent.append(el);
 return (dia,mes,previsto=0)=>{
 el.replaceChildren();const br=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 for(const [label,v,lim,fg,bg] of [['VERBA DIÁRIA',dia,30,'#114a94','#e7f1ff'],['VERBA MENSAL',mes,900,'#612897','#f4ebff']]){
 const bad=v>lim||(lim===900&&previsto>mes),c=e('div'),amount=e('strong',br(v));
 c.style.cssText='padding:16px;border-radius:12px;border-left:5px solid;line-height:1.5;background:'+(bad?'#fff1ef':bg)+';color:'+(bad?'#a01f15':fg);
 amount.style.cssText='display:block;font-size:clamp(24px,2vw,32px);color:inherit;font-weight:800';
 c.append(e('b',label),amount,e('div','Teto do CRM · '+br(lim)));
 if(bad)c.append(e('b','Acima do limite · ajuste necessário'));
 else if(v===lim)c.append(e('b','No limite'));
 if(lim===900&&previsto)c.append(e('div','Maior mês previsto · '+br(previsto)));
 el.append(c)
 }
 };
}
function acessoMidia(){return T===PLATAFORMA_ID&&CARGO==='gerente'?'midia':'marketing'}
async function aprovacoesAds(){
 const p=panel('Aprovação de campanhas pagas'),status=e('p','Consultando permissões…');p.append(status);
 const api=async r=>{const {data,error}=await r;if(error)throw error;return data};
 const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 try{
 const perm=await api(db.rpc('ci360_ads_permissoes',{p_empresa:T}));
 if(!p.isConnected)return;
 status.textContent=(perm.pode_aprovar?(CARGO==='gerente'?'Gerente autorizado':'Superintendência de campanhas'):'Acompanhamento')+' · '+EMPRESA;
 status.style.cssText='background:#e7f4ef;color:#164b40;border-radius:8px;padding:12px;font-weight:bold';
 p.append(e('p','Toda campanha paga precisa da decisão de outra pessoa autorizada. Aprovar libera o plano internamente. Não cria anúncios no Google ou na Meta, não publica e não inicia cobrança.'));
 const bar=e('div','','actions');bar.append(button('Planejar campanha',()=>open(acessoMidia(),'Tráfego pago')),button('Atualizar fila',()=>render(),'sec'));p.append(bar);
 if(perm.cargo==='administrador'){ /* V150h: vale para todas as empresas */
 const admin=e('section','','panel');admin.append(e('h3','Quem pode aprovar'),e('p','A Superintendência já pode decidir. Autorize um gerente ou outro administrador desta empresa. Quem cria a campanha nunca aprova a própria.'));
 const members=await api(db.rpc('ci360_ads_gestores',{p_empresa:T}));
 for(const u of members){
 const line=e('div','','actions');line.style.cssText='align-items:center;padding:10px 0;border-top:1px solid #dbe4ef';
 line.append(e('b',u.nome+' · '+({gerente:'Gerência',administrador:'Administração',superintendencia:'Superintendência'}[u.cargo]||u.cargo)+(u.eu?' (você)':'')+(u.permitido?' · Aprovador':' · Sem aprovação')));
 if(['gerente','administrador'].includes(u.cargo)&&!u.eu){
 const x=button(u.permitido?'Retirar permissão':'Permitir aprovação',async()=>{
 if(!confirm((u.permitido?'Retirar de ':'Conceder a ')+u.nome+' a permissão para aprovar campanhas de outras pessoas?'))return;
 x.disabled=true;try{await api(db.rpc('ci360_ads_gestores',{p_empresa:T,p_membro:u.id,p_permitir:!u.permitido}));render()}catch(err){aviso(err.message);x.disabled=false}
 },'sec');line.append(x)
 }
 admin.append(line)
 }
 p.append(admin);
 }
 const queue=await api(db.from('ci360_ads_campanhas').select('*').eq('imobiliaria_id',T).eq('status','aguardando_aprovacao').order('solicitado_em'));
 if(!p.isConnected)return;
 p.append(e('h3','Aguardando decisão · '+queue.length));
 if(!queue.length)p.append(e('p','Nenhum plano aguarda aprovação. Em Tráfego pago, salve um rascunho e escolha Enviar para aprovação interna.'));
 for(const r of queue){
 const d=e('section','','panel'),item=catalog.find(i=>String(i.id)===r.imovel_id);
 d.append(e('h3',r.nome),e('b',money(r.orcamento_diario_total)+'/dia · '+money(r.limite_mensal_total)+'/mês'),e('p',r.data_inicio+' a '+r.data_fim+' · '+r.objetivo+' · '+(item?.titulo||r.tipo_imovel)+' · '+r.categoria_imovel+' · '+r.finalidade),
 e('p',r.endereco+' · '+r.bairro+' · '+r.cidade+'/'+r.uf+' · '+r.regiao+' · '+r.raio_km+' km'),
 e('p','Público '+r.estrategia_publico+' · Idade de referência '+r.faixa_etaria_referencia+' · '+r.interesses.join(', ')),
 e('p','Google '+money(r.orcamento_google_diario)+'/dia · '+money(r.limite_google_mensal)+'/mês · Meta '+money(r.orcamento_meta_diario)+'/dia · '+money(r.limite_meta_mensal)+'/mês · '+r.posicionamentos_meta.join(', ')));
 if(r.plataformas.includes('google_ads'))d.append(e('p','CPC planejado '+money(r.cpc_planejado)+' · Revisão sem conversão '+money(r.revisao_sem_conversao)),e('p','Buscas: '+r.palavras_chave.join(', ')),e('p','Negativas: '+(r.palavras_negativas.join(', ')||'Nenhuma')));
 for(const [label,url] of [['Peça',r.criativo_url],['Destino',r.destino_url||r.whatsapp]]){
 const row=e('p',label+' · ');row.style.overflowWrap='anywhere';
 if(/^https:\/\//i.test(url)){const a=e('a',url);a.href=url;a.rel='noopener noreferrer';a.target='_blank';row.append(a)}else row.append(url||'Não informado');d.append(row)
 }
 d.append(e('p',resumoRitmo(r)));painelVerbas(d)(r.orcamento_diario_total,r.limite_mensal_total);p.append(d);
 if(r.criado_por===user.id&&!ADM_PLAT_GERAL){d.append(e('b','Você criou este plano. Outra pessoa autorizada precisa decidir.'));continue}
 if(r.criado_por===user.id)d.append(e('p','Você criou este plano. Como administrador da plataforma, pode aprovar mesmo assim: fica registrado como autoaprovação.','warn')); /* V150l */
 if(!perm.pode_aprovar&&!ADM_PLAT_GERAL){d.append(e('p','Somente a Superintendência ou um gerente autorizado pode decidir.'));continue}
 const why=e('textarea'),answer=e('p'),acts=e('div','','actions');why.placeholder='Motivo para devolver o plano (mínimo de 5 caracteres)';why.setAttribute('aria-label','Motivo da devolução');why.maxLength=800;
 async function decide(ok){
 if(!ok&&why.value.trim().length<5){answer.textContent='Explique o que precisa ser corrigido.';why.focus();return}
 if(!confirm((ok?'Aprovar internamente ':'Devolver para revisão ')+r.nome+'? Nenhum anúncio será publicado.'))return;
 acts.inert=true;try{await api(db.rpc('ci360_ads_decidir_aprovacao',{p_campanha:r.id,p_aprovada:ok,p_justificativa:ok?null:why.value.trim()}));
 /* V150j: aprovou → envia sozinha para a Meta (sempre PAUSADA). Se não der, fica o botão "Publicar na Meta" em Tráfego pago */
 if(ok&&r.plataformas.includes('meta_ads')&&CARGO==='administrador'){answer.textContent='Aprovada. Enviando para a Meta (pausada)…';
  try{const x=await contasAds({acao:'publicar',provedor:'meta_ads',campanha:r.id});aviso(x.parcial?'Aprovada. Campanha e conjunto criados na Meta (pausados); falta o anúncio: '+x.motivo+' Termine na lista abaixo com um post da Página.':'Aprovada e criada na Meta (pausada) · campanha '+x.campanha+'. Ative no Gerenciador de Anúncios.')}
  catch(err){aviso('Aprovada. Envio automático para a Meta não concluído: '+err.message+' Use "Publicar na Meta" em Tráfego pago.')}}
 render()}catch(err){answer.textContent=err.message;acts.inert=false}
 }
 acts.append(button('Aprovar plano',()=>decide(true),'ok'),button('Devolver para revisão',()=>decide(false),'sec'));d.append(why,acts,answer)
 }
 // V150k: todas as campanhas pagas da empresa num só lugar, com a ação de cada etapa
 const todas=await api(db.from('ci360_ads_campanhas').select('id,nome,status,criado_por,plataformas,orcamento_meta_diario,orcamento_google_diario,data_inicio,data_fim,id_externo_meta,resultado_integracao').eq('imobiliaria_id',T).order('atualizado_em',{ascending:false}).limit(50));
 if(!p.isConnected)return;
 const ST={rascunho:'Rascunho',aguardando_aprovacao:'Aguardando aprovação',aprovada:'Aprovada',reprovada:'Devolvida para ajuste',em_publicacao:'Enviando…',pausada:'Na Meta · pausada',ativa:'Ativa',encerrada:'Encerrada',erro:'Erro'};
 const sec=e('section','','panel');sec.append(e('h3','Campanhas pagas da empresa · '+todas.length));p.append(sec);
 if(!todas.length)sec.append(e('p','Nenhuma campanha paga. Use Planejar campanha.'));
 for(const r of todas){
  const ln=e('div','','actions');ln.style.cssText='align-items:center;padding:10px 0;border-top:1px solid #dbe4ef;flex-wrap:wrap';
  const mt=(r.resultado_integracao||{}).meta;
  ln.append(e('b',r.nome),e('span',' · '+(ST[r.status]||r.status)+' · '+r.data_inicio.split('-').reverse().join('/')+' a '+r.data_fim.split('-').reverse().join('/')+' · Meta '+money(r.orcamento_meta_diario)+'/dia'+(r.plataformas.includes('google_ads')?' · Google '+money(r.orcamento_google_diario)+'/dia':'')));
  if(['rascunho','reprovada'].includes(r.status)&&r.criado_por===user.id){const b=button('Enviar para aprovação',async()=>{if(!confirm('Enviar "'+r.nome+'" para aprovação? Não publica o anúncio.'))return;b.disabled=true;try{await api(db.rpc('ci360_ads_solicitar_aprovacao',{p_campanha:r.id}));aviso('Enviada para aprovação.');render()}catch(err){aviso(err.message);b.disabled=false}},'ok');ln.append(b)}
  if(['rascunho','reprovada'].includes(r.status))ln.append(button('Editar em Tráfego pago',()=>open(acessoMidia(),'Tráfego pago'),'sec'));
  // V150m: escolher o anúncio — post novo (precisa do app publicado) ou um post que já existe na Página (funciona com o app em teste)
  const seletorPost=()=>{const s=e('select');s.style.cssText='max-width:420px;margin:4px 8px 4px 0';s.add(new Option('Anúncio: criar post novo com a foto do imóvel',''));s.add(new Option('Carregando posts da Página…','',false,false));s.options[1].disabled=true;
   contasAds({acao:'posts'}).then(x=>{s.remove(1);for(const p of x.posts||[])s.add(new Option('Usar post de '+new Date(p.data).toLocaleDateString('pt-BR')+': '+(p.texto||'(sem texto)').slice(0,70),p.id))}).catch(err=>{s.options[1].text='Posts da Página indisponíveis: '+err.message});return s};
  const fimPublicar=x=>{aviso(x.parcial?'Campanha e conjunto criados na Meta (pausados). O anúncio não foi criado: '+x.motivo+' Termine abaixo com um post da Página ou no Gerenciador de Anúncios.':'Criada na Meta (pausada) · campanha '+x.campanha+'. Ative no Gerenciador de Anúncios.');render()};
  if(r.status==='aprovada'&&!r.id_externo_meta&&r.plataformas.includes('meta_ads')&&CARGO==='administrador'){const sp=seletorPost();const b=button('Publicar na Meta (pausada)',async()=>{if(!confirm('Criar "'+r.nome+'" na conta de anúncios da '+EMPRESA+'? Nasce PAUSADA.'))return;b.disabled=true;b.textContent='Enviando…';try{fimPublicar(await contasAds({acao:'publicar',provedor:'meta_ads',campanha:r.id,post:sp.value}))}catch(err){aviso(err.message);render()}},'ok');ln.append(sp,b)}
  if(mt&&mt.falta_anuncio&&CARGO==='administrador'){ln.append(e('small','Falta o anúncio: '+(mt.motivo_anuncio||'')+' ','warn'));const sp=seletorPost();sp.remove(0);const b=button('Criar anúncio com este post',async()=>{if(!sp.value){aviso('Escolha um post da Página.');return}b.disabled=true;try{await contasAds({acao:'completar',campanha:r.id,post:sp.value});aviso('Anúncio criado (pausado).');render()}catch(err){aviso(err.message);b.disabled=false}},'ok');ln.append(sp,b)}
  if(mt&&mt.campanha){const a2=e('a','Abrir no Gerenciador de Anúncios');a2.href='https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+mt.conta+'&selected_campaign_ids='+mt.campanha;a2.target='_blank';a2.rel='noopener';ln.append(a2)}
  const er=(r.resultado_integracao||{}).meta_erro;if(er&&!mt)ln.append(e('small','Última tentativa na Meta: '+er.mensagem,'warn'));
  sec.append(ln)}
 }catch(err){status.textContent='Não foi possível consultar a fila. '+err.message}
}
async function adsHome(){
 const home=panel('Tráfego pago · '+(EMPRESA||'Empresa'));
 home.classList.add('ads360');
 const style=e('style',`
 .ads360{--green:#116451;color:#18354a}
 .ads360 .ag{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:14px;margin:14px 0}
 .ads360 .ac{border:1px solid #d4e1e9;padding:16px;border-radius:14px;background:#fff;min-width:0}
 .ads360 h3{font-size:18px;margin:8px 0 12px}.ads360 p{line-height:1.48;margin:8px 0 12px}
 .ads360 small{display:block;font-size:14px;color:#455f74;line-height:1.4;font-weight:400;margin-top:5px}
 .ads360 label{display:block;font-weight:650;min-width:0}
 .ads360 :is(select,input,textarea){display:block;width:100%;min-width:0;max-width:100%;margin:6px 0;font-weight:400;background:#fff;color:#153448}
 .ads360 input[type=checkbox]{display:inline;width:20px;height:20px;vertical-align:middle;margin-right:9px;accent-color:var(--green)}
 .ads360 button{margin:5px 6px 4px 0;padding:11px 15px;white-space:normal}
 .ads360 .good{background:#e6f6ee;border-left:4px solid #13805e;color:#125443;padding:14px;border-radius:8px}
 .ads360 .warn{background:#fff2d7;color:#714309;border-left:4px solid #d99d28;padding:14px;border-radius:8px}
 .ads360 .ac strong{font-size:22px;display:block;overflow-wrap:anywhere}
 .ads360 .ac p{overflow-wrap:anywhere}.ads360 section{margin-top:18px}.ads360 details{padding:12px 0}.ads360 summary{cursor:pointer;font-weight:bold}
 `);home.append(style,e('p','Planeje, revise e envie para aprovação interna. Nenhuma ação nesta tela publica anúncios ou inicia cobranças.','good'));
 const msg=e('p','Consultando permissões e contas…');msg.setAttribute('role','status');home.append(msg);
 const note=(s,bad=false)=>{msg.textContent=s;msg.className=bad?'warn':'good';msg.scrollIntoView({block:'nearest'})};
 const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 const sect=(parent,title)=>{const a=e('section','','ac');a.append(e('h3',title));parent.append(a);return a};
 const grid=p=>{const g=e('div','','ag');p.append(g);return g};
 const api=async promise=>{const {data,error}=await promise;if(error)throw Error(error.message);return data};
 try{
 if(adsReturn&&!adsMessage){
  try{
   const saved=JSON.parse(sessionStorage.getItem('ads_pending')||'null');sessionStorage.removeItem('ads_pending');
   if(adsReturn.get('ads_erro'))throw Error('A Meta/Google recusou: '+adsReturn.get('ads_erro'));if(!saved)throw Error('Conexão expirada: a autorização voltou em outra aba ou depois de 10 minutos. Clique em Autorizar de novo nesta aba.');if(saved.nonce!==adsReturn.get('ads_state')||!adsReturn.get('ads_code'))throw Error('Conexão cancelada ou expirada.');
   await contasAds({...saved,acao:'finalizar',code:adsReturn.get('ads_code')});adsMessage='Conta verificada e vinculada.';
  }catch(err){adsMessage=err.message}
 }
 const [perm,accounts,list]=await Promise.all([api(db.rpc('ci360_ads_permissoes',{p_empresa:T})),api(db.from('ci360_ads_conexoes').select('provedor,conta_externa_id,status,ultima_verificacao_em').eq('imobiliaria_id',T)),api(db.from('ci360_ads_campanhas').select('*').eq('imobiliaria_id',T).order('criado_em',{ascending:false}).limit(100))]);
 if(!home.isConnected)return;
 msg.textContent=adsMessage||'Nenhum gasto é autorizado pelo CRM. Resultados e cobranças reais devem ser conferidos nas plataformas.';
 const acc=sect(home,'Contas de anúncios'),cards=grid(acc);
 acc.append(e('small','Conectar permite verificar o acesso à conta. Não altera campanhas. Para sair, remova o vínculo aqui e revogue a autorização no provedor. A conexão das redes para posts é separada.'));
 let state={};if(perm.cargo==='administrador')contasAds({acao:'estado'}).then(s=>{state=s;showAccounts()}).catch(err=>{state={erro:err.message};showAccounts()});
 function showAccounts(){
 cards.replaceChildren();
 for(const [prov,title] of [['google_ads','Google Ads'],['meta_ads','Meta Ads · Facebook e Instagram']]){
 const google=prov==='google_ads',card=sect(cards,title),active=accounts.filter(c=>c.provedor===prov&&c.status==='conectada');
 if(!active.length)card.append(e('p','Sem conta verificada','warn'));
 for(const x of active){
 card.append(e('p','Conta '+x.conta_externa_id+' · Acesso confirmado em '+new Date(x.ultima_verificacao_em).toLocaleString('pt-BR'),'good'));
 if(perm.cargo==='administrador')card.append(button('Remover vínculo',async()=>{if(!confirm('Remover esta conta do CRM? Anúncios existentes na plataforma continuarão ativos.'))return;try{await contasAds({acao:'remover',provedor:prov,conta:x.conta_externa_id});adsMessage='Vínculo removido.';render()}catch(err){note(err.message,true)}},'sec'));
 }
 if(perm.cargo!=='administrador'){card.append(e('small','A administração faz a conexão.'));continue}
 if(!state[prov]){
 card.append(e('small',state.erro||(!Object.keys(state).length?'Consultando integração…':google?'Configuração pendente. A administração técnica deve cadastrar o cliente OAuth, o segredo e o token de desenvolvedor do Google Ads.':'Faltam credenciais do aplicativo Meta.')));continue}
 const lb=e('label',google?'ID do cliente Google Ads':'ID da conta de anúncios Meta'),inp=e('input');inp.inputMode='numeric';inp.placeholder=google?'000-000-0000':'Somente números';lb.append(inp);card.append(lb,e('small',google?'Use uma conta com acesso direto. O Google solicita acesso ao Ads. O CRM só consulta as contas disponíveis.':'Informe o número da conta de anúncios, diferente do ID da página. O CRM pede leitura de anúncios.'));
 const go=button(google?'Autorizar no Google':'Autorizar na Meta',async()=>{
 const conta=inp.value.trim().replace(/[- ]/g,'');if(!(google?/^[0-9]{10}$/:/^[0-9]{5,24}$/).test(conta)){inp.focus();inp.setCustomValidity('Confira o ID da conta.');inp.reportValidity();return}
 if(!confirm('Vincular a conta '+conta+' à empresa '+EMPRESA+'?\n\nSe a conta for de outra empresa, cancele e troque a empresa no canto superior direito.'))return;
 if(form.dataset.dirty==='1'&&!confirm('Você sairá do CRM para autorizar. Alterações não salvas serão perdidas. Continuar?'))return;
 go.disabled=true;try{const r=await contasAds({acao:'iniciar',provedor:prov,conta});sessionStorage.setItem('ads_pending',JSON.stringify({empresa:T,provedor:prov,conta,nonce:r.nonce}));location.assign(r.url)}catch(err){note(err.message,true);go.disabled=false}
 });inp.oninput=()=>inp.setCustomValidity('');card.append(go,e('small','Abre a página oficial para você conferir as permissões e aceitar ou cancelar.'));
 }
 }
 showAccounts();
 home.append(button('Abrir aprovações',()=>{if(form.dataset.dirty!=='1'||confirm('Sair sem salvar alterações?'))open(acessoMidia(),'Aprovações')},'sec'));
 const box=sect(home,'Plano de campanha'),form=e('form');box.append(e('p','Sugestões editáveis · Google Ads, WhatsApp, público amplo, 5 km e 7 dias. CPC sugerido para teste de R$ 2 e revisão manual após R$ 10 sem contato. Selecione o imóvel para preencher o nome, a região, a peça e as buscas. Confira cada sugestão, principalmente categoria e endereço. Você escolhe quanto investir.','good'),form);
 const fields={},help={},groups={};
 function block(title,desc){const s=sect(form,title);s.append(e('p',desc));return grid(s)}
 function add(g,k,title,hint,type='text',opts=null,req=true){
 const l=e('label',title+(req||type==='checkbox'?'':' (opcional)')),x=e(opts?'select':'input');
 if(opts){for(const v of opts){let [a,b]=Array.isArray(v)?v:[v,v];x.add(new Option(b,a))}}
 else x.type=type;
 x.name=k;x.required=req&&type!=='checkbox';x.setAttribute('aria-label',title);
 if(type==='checkbox')l.prepend(x);else l.append(x);
 const small=e('small',hint);small.id='adsHelp_'+k;x.setAttribute('aria-describedby',small.id);l.append(small);g.append(l);fields[k]=x;groups[k]=l;help[k]=small;return x
 }
 const F=fields,V=k=>F[k].value.trim(),on=k=>F[k].checked,num=k=>Number(V(k))||0,tags=k=>[...new Set(V(k).split(',').map(v=>v.trim()).filter(Boolean))];
 let g=block('1 · Imóvel e resultado esperado','Dê um nome fácil de localizar e defina qual ação do cliente será considerada uma conversão.');
 add(g,'nome','Nome da campanha','Exemplo: Itaquera • visitas • dezembro').maxLength=180;
 add(g,'imovel_id','Empreendimento','Preenche a localização e sugere a foto de capa. Confira os dados.','text',[['','Selecione um imóvel'],...catalog.map(i=>[i.id,i.titulo+' · '+(i.bairro||i.cidade||'')])]);
 add(g,'finalidade','Finalidade','Indica o negócio oferecido.','text',[['venda','Venda'],['locacao','Locação']]);
 add(g,'categoria_imovel','Categoria','Escolha o estágio ou segmento do imóvel.','text',[['lancamento','Lançamento'],['na_planta','Na planta'],['pronto','Pronto'],['usado','Usado'],['locacao','Locação'],['comercial','Comercial']]);
 add(g,'tipo_imovel','Tipo de imóvel','Exemplo: apartamento, casa ou sala comercial.');
 add(g,'objetivo','Conversão desejada','O clique por si só não é uma conversão.','text',[['whatsapp','WhatsApp · conversa iniciada'],['formulario','Formulário · contato enviado'],['agendamento','Visita · agendamento confirmado'],['site','Site · cadastro concluído']]);
 add(g,'whatsapp','WhatsApp com DDD','Celular que vai receber os interessados. Confira antes de salvar.','tel');
 add(g,'destino_url','Página de destino','Link HTTPS para o cadastro, formulário ou agendamento.','url');
 add(g,'formato_anuncio','Formato da peça','Formato planejado para o material do anúncio.','text',[['imagem','Imagem'],['video_vertical','Vídeo vertical'],['video_feed','Vídeo de feed'],['carrossel','Carrossel']]);
 add(g,'criativo_url','Link da peça','Use um link HTTPS público para a imagem ou vídeo aprovado.','url');
 g=block('2 · Região e raio','O raio inicial é de 5 km em torno do endereço. É uma proposta de cobertura. A plataforma precisa aceitar o raio e confirmar o ponto no mapa.');
 add(g,'cep','CEP de referência','Vem do empreendimento. Digite outro CEP para preencher o endereço sozinho.','text',null,false);F.cep.maxLength=9;F.cep.inputMode='numeric';F.cep.placeholder='00000-000';
 for(const [k,t,h] of [['endereco','Endereço de referência','Rua e número do centro da área.'],['bairro','Bairro','Bairro do empreendimento.'],['cidade','Cidade','Município do imóvel.'],['uf','UF','Sigla do estado, como SP.'],['regiao','Região','Exemplo: Zona Leste.'],['raio_km','Raio em km','De 1 a 50 km. Quanto maior, mais ampla a região.']])add(g,k,t,h,k==='raio_km'?'number':'text');
 Object.assign(F.raio_km,{min:'1',max:'50',step:'0.5',defaultValue:'5'});F.uf.maxLength=2;
 g=block('3 · Público e canais','Para imóveis residenciais, mantenha a categoria Habitação. A idade é uma referência de planejamento. O CRM não exclui pessoas por idade, gênero ou perfil.');
 add(g,'estrategia_publico','Tipo de público','Amplo alcança a região. Interesses são sugestões. Remarketing e listas exigem base autorizada.','text',[['amplo','Amplo'],['interesses','Interesses'],['remarketing','Visitantes anteriores'],['personalizado','Lista própria autorizada']]);
 add(g,'faixa_etaria_referencia','Idade de referência','Somente para análise. Não é um filtro de veiculação.','text',[['amplo','Todos os adultos'],'18-24','25-34','35-44','45-54','55+']);
 add(g,'interesses','Interesses','Separe as ideias com vírgulas. Não informe dados pessoais.','text',null,false);
 for(const [k,t,h] of [['google','Google Ads','Planeja buscas por palavras-chave.'],['facebook','Facebook Ads','Usa a verba da Meta.'],['instagram','Instagram Ads','Divide a mesma verba com o Facebook quando ambos são selecionados.']])add(g,k,t,h,'checkbox');
 add(g,'palavras_chave','Palavras-chave do Google','Separe por vírgulas. Exemplo: apartamento Itaquera, imóvel perto do metrô.');
 add(g,'palavras_negativas','Palavras a excluir','Evita buscas sem interesse. Exemplo: emprego, grátis.','text',null,false);


 g=block('4 · Prazo e investimento em reais','Defina a verba de cada plataforma. Facebook e Instagram somam uma única verba. Os limites mensais são internos e não interrompem cobranças na plataforma.');
 add(g,'data_inicio','Início','Primeiro dia planejado, inclusive.','date').min=today();
 add(g,'ritmo','Rodízio de veiculação','O primeiro dia é ativo. Em dias alternados, a sequência continua na virada do mês. Programe também na plataforma.','text',[['diario','Todos os dias'],['alternado','Dia sim, dia não']]);
 const calendar=e('p','','good');g.parentNode.append(calendar);
 add(g,'data_fim','Fim','Último dia planejado. Não há renovação pelo CRM.','date');
 for(const [k,t] of [['google','Google Ads'],['meta','Meta Ads']]){
 for(const [field,label,hint] of [['orcamento_'+k+'_diario',' • média diária (R$)','Média por dia. O gasto real pode variar.'],['limite_'+k+'_mensal',' • verba mensal (R$)','Referência para cada mês. Deve cobrir a projeção dos dias selecionados.']]){
 Object.assign(add(g,field,t+label,hint,'number'),{min:'0.01',max:'10000000',step:'0.01'});
 }}
 const budget=painelVerbas(g.parentNode);
 g.parentNode.append(e('p','Planejamento do CRM · Google e Meta juntos. R$ 30 por dia e R$ 900 por mês. Ao solicitar e aprovar, o CRM também verifica os planos já liberados. Cobranças externas não são controladas por esta tela.','good'));
 const auction=sect(form,'Leilão de palavras-chave · Google');
 auction.append(e('p','CPC é o custo de um clique. No leilão, o preço varia por busca. R$ 1 a R$ 4 são exemplos para comparar custos, sem consulta de preço ao Google. O lance sugerido abaixo não é aplicado à conta.'));
 const ag=grid(auction);
 const ceiling=add(ag,'cpc_planejado','Máximo planejado por clique (R$)','Use o menor valor que deseja testar. Um lance baixo pode reduzir a entrega. Não vale para Meta.','number');
 Object.assign(ceiling,{min:'0.01',max:'100000',step:'0.01'});
 const risk=add(ag,'revisao_sem_conversao','Revisar sem conversão após (R$)','Valor acumulado que você aceita gastar no Google sem receber um contato antes de rever o anúncio. Não é uma trava na conta.','number');
 Object.assign(risk,{min:'0.01',max:'10000000',step:'0.01'});
 const scenario=grid(auction),warning=e('p','','warn');auction.append(warning);
 const planner=e('a','Consultar previsões no Planejador do Google Ads');planner.href='https://ads.google.com/home/tools/keyword-planner/';planner.target='_blank';planner.rel='noopener noreferrer';auction.append(planner);
 function auctionDraw(gg,errors,days){
 auction.hidden=!gg;ceiling.disabled=risk.disabled=!gg;if(!gg)return;
 const c=Math.round(num('cpc_planejado')*100),b=Math.round(num('orcamento_google_diario')*100),r=Math.round(num('revisao_sem_conversao')*100);
 scenario.replaceChildren();
 for(const price of [...new Set([100,200,300,400,c])].filter(Boolean).sort((a,b)=>a-b)){
 const item=e('div','','ac');item.append(e('b',money(price/100)+' por clique'),e('strong',b?Math.floor(b/price)+' cliques/dia':'—'),e('small',!c?'Informe o máximo para comparar.':price>c?'Acima do valor que você quer pagar.':'Dentro do valor planejado.'));
 scenario.append(item)
 }
 if(c>b&&b)errors.push('Um único clique supera a média diária do Google.');
 if(r<c&&c)errors.push('A revisão precisa comportar pelo menos um clique.');
 if(r>b&&b)errors.push('Para revisar cedo, escolha um valor de revisão até a média de um dia do Google.');
 warning.textContent=(c&&r?'A '+money(c/100)+' por clique, confira o resultado ao atingir '+Math.floor(r/c)+' cliques sem conversão. ':'')+(b&&days?'Se não houver nenhuma conversão, a despesa projetada do Google ainda será '+money(b*days/100)+' em '+days+' dias. ':'')+'Acompanhamento manual. Este simulador não monitora nem pausa anúncios externos.';
 }
 /* V150d: blocos longos do Google podem ser recolhidos (lembra a escolha neste navegador) */
 const recolhivel=(s,chave,fechado)=>{const h=s.querySelector('h3');const b=e('button');b.type='button';b.className='sec';b.style.cssText='float:right;margin:0;padding:6px 12px;font-size:14px';
  let st=fechado;try{const v=localStorage.getItem('ci360_recolher_'+chave);if(v!==null)st=v==='1'}catch{}
  const ap=()=>{for(const x of s.children)if(x!==h)x.style.display=st?'none':'';b.textContent=st?'Mostrar ▾':'Recolher ▴'};
  b.onclick=()=>{st=!st;try{localStorage.setItem('ci360_recolher_'+chave,st?'1':'0')}catch{}ap()};h.append(b);queueMicrotask(ap)};
 const risks=sect(form,'Onde a verba pode escapar · Google Ads');
 risks.append(e('p','O Google pode cobrar cliques mesmo sem venda. Abra cada item para ver como conferir. Estas recomendações não alteram sua conta.','warn'));
 const riskMsg=e('p');risks.append(riskMsg);
 const tips=[
 ['1. Pagar por buscas que não têm relação com o imóvel','Correspondência ampla pode incluir pesquisas relacionadas. Se vende apartamentos em Itaquera, procure por termos como “aluguel”, “vaga de emprego” e “curso de corretor”. No relatório Termos de pesquisa, confira custo e contatos antes de negativar. Compare frase e exata. Mesmo a exata pode incluir variações de intenção.','2472708'],
 ['2. Alcançar pessoas longe do raio de 5 km','Presença ou interesse pode alcançar quem demonstrou interesse na região à distância. Para uma ação local, avalie Presença nas opções de local. Para compradores que querem se mudar, compare separadamente. Confira locais dos usuários. O raio é aproximado.','9376662'],
 ['3. Confundir clique com cliente','Abrir o WhatsApp não confirma que houve mensagem. Teste o caminho até o contato no CRM. Revise as metas principais, retire cliques e visualizações que não representam o resultado e evite contar o mesmo contato duas vezes.','2472725'],
 ['4. Deixar o lance automático buscar o resultado errado','Maximizar cliques prioriza tráfego. Maximizar conversões depende dos eventos escolhidos e pode consumir o orçamento disponível. Confira a estratégia e se ela aceita o limite de CPC antes de confiar no valor planejado.','7381968'],
 ['5. Gastar mais em um dia do que o valor digitado','Na maioria das campanhas, a verba diária é uma média. O limite diário pode chegar ao dobro e o mensal costuma ser 30,4 vezes a média constante. Alterar o orçamento afeta esses limites. Confira o relatório de orçamento na conta.','10486637'],
 ['6. Misturar canais com retornos diferentes','Confira Redes e compare parceiros de pesquisa e outras redes disponíveis por custo e contatos qualificados. Para testar só a Pesquisa Google, revise as expansões habilitadas e desmarque as que não deseja testar.'],
 ['7. Aceitar mudanças sem revisar','Confira recomendações aplicadas automaticamente e o histórico de alterações. Revise novos termos, estratégias, público e expansão de alcance antes de aceitar uma sugestão.'],
 ['8. Continuar pagando por uma página quebrada','Abra o destino no celular, teste o número, o formulário e o cadastro no CRM. Se a página falhar, pause na plataforma antes de investigar. Não espere o fim do dia.'],
 ['9. Deixar a campanha rodar sem retorno','Defina data final e um valor para revisar sem conversão. Confira se há atraso nos registros. Se o gasto atingir esse valor sem contato confirmado, pause na plataforma e revise a medição e as buscas antes de aumentar a verba.']
 ];
 for(const [title,body,ref] of tips){const d=e('details');d.append(e('summary',title),e('p',body));if(ref){const link=e('a','Abrir orientação oficial do Google');link.href='https://support.google.com/google-ads/answer/'+ref+'?hl=pt-BR';link.target='_blank';link.rel='noopener noreferrer';d.append(link)}risks.append(d)}
 const calc=sect(risks,'Conferência manual de retorno'),cg=grid(calc);
 calc.append(e('small','Copie o gasto e os contatos únicos do mesmo período. Os números desta conferência não são salvos nem enviados ao Google.'));
 function manual(n,step){const lb=e('label',n),x=e('input');x.type='number';x.min='0';x.step=step;lb.append(x);cg.append(lb);return x}
 const spent=manual('Gasto real do Google (R$)','0.01'),leadsPaid=manual('Contatos confirmados no CRM','1'),result=e('p');calc.append(result);
 function report(){
  result.textContent='';result.className='';
  if(!spent.value||!leadsPaid.value||!spent.validity.valid||!leadsPaid.validity.valid)return;
  const s=Number(spent.value),n=Number(leadsPaid.value),hit=num('revisao_sem_conversao')>0&&s>=num('revisao_sem_conversao');
  result.className=n?'good':'warn';
  result.textContent=n?'Custo por contato confirmado: '+money(s/n)+'. Confira quantos avançaram para visita e venda.':s===0?'Nenhum gasto informado.':money(s)+' gastos sem contato. Custo por contato ainda não calculável. '+(hit?'Valor de revisão atingido. Pause no Google Ads e confira o rastreamento e as buscas.':'Confira a medição e os termos de pesquisa.');
 }
 const review=sect(form,'5 · Revise antes de salvar'),sums=grid(review),alert=e('p','','warn'),explain=e('p'),tracking=e('p','Medição não validada. Confira se o evento escolhido registra uma conversão de teste. O anúncio pode consumir verba sem gerar nenhum cliente. Não há pausa automática por falta de conversões.','warn');
 alert.setAttribute('role','status');review.append(explain,alert,tracking);
 const recap=painelVerbas(review);const submit=e('button','Salvar rascunho'),cancel=button('Novo plano',()=>{if(form.dataset.dirty!=='1'||confirm('Descartar as alterações não salvas?'))fill(null)},'sec'),feedback=e('p');feedback.setAttribute('role','status');
 review.append(submit,cancel,e('small','Salvar grava apenas no CRM. Novo plano limpa os campos. Enviar para aprovação é uma ação separada, sem publicar ou gastar.'),feedback);
 const saved=sect(home,'Campanhas salvas'),rows=e('div');saved.append(e('p','Abra um rascunho para revisar ou alterar. A decisão cabe à Superintendência ou a um gerente autorizado. O autor não pode liberar o próprio plano. Não há publicação automática.'),rows);
 let current=null,editing=false;
 const meta=()=>on('facebook')||on('instagram');
 function sync(){
 const gg=on('google'),mm=meta(),wa=V('objetivo')==='whatsapp',errors=[];
 for(const [k,visible] of Object.entries({whatsapp:wa,destino_url:!wa,palavras_chave:gg,palavras_negativas:gg,orcamento_google_diario:gg,limite_google_mensal:gg,orcamento_meta_diario:mm,limite_meta_mensal:mm})){
 groups[k].hidden=!visible;F[k].disabled=!visible;
 }
 F.data_fim.min=V('data_inicio')||today();
 const start=Date.parse(V('data_inicio')),end=Date.parse(V('data_fim')),range=(end-start)/86400000+1;
 let max=0,days=0;const sample=[],byMonth={},step=V('ritmo')==='alternado'?2:1;
 if(range>=1&&range<=3660){
 for(let d=start;d<=end;d+=step*86400000){const dt=new Date(d).toISOString(),month=dt.slice(0,7);
 days++;byMonth[month]=(byMonth[month]||0)+1;max=Math.max(max,byMonth[month]);if(sample.length<8)sample.push(dt.slice(8,10)+'/'+dt.slice(5,7))}
 }else errors.push('Confira as datas de início e fim.');
 calendar.textContent=max?days+' dias ativos de '+range+' · Datas previstas: '+sample.join(', ')+(days>8?'…':''):'Escolha o início e o fim.';
 if(!gg&&!mm)errors.push('Escolha ao menos um canal.');
 if(gg&&!tags('palavras_chave').length)errors.push('Informe as buscas desejadas no Google.');
 for(const key of ['google','meta']){
 const m=F['limite_'+key+'_mensal'],v=num('orcamento_'+key+'_diario');
 if(m.dataset.manual!=='1'&&!m.disabled)m.value=v&&max?(Math.round(v*100)*max/100).toFixed(2):''
 }
 let day=0,month=0;
 for(const [k,label,enabled] of [['google','Google',gg],['meta','Meta',mm]]){
 if(!enabled)continue;
 const d=Math.round(num('orcamento_'+k+'_diario')*100),m=Math.round(num('limite_'+k+'_mensal')*100);
 day+=d;month+=m;
 if(!d||!m)errors.push('Preencha as duas verbas de '+label+'.');
 else if(m<d*Math.max(1,max))errors.push(label+' excede a verba mensal em '+money((d*Math.max(1,max)-m)/100)+' no mês com mais dias de campanha. Reduza a média diária ou encurte o período.');
 }
 risks.hidden=!gg;spent.disabled=leadsPaid.disabled=!gg;
 riskMsg.textContent=[!tags('palavras_negativas').length?'Sem palavras negativas. Revise buscas indesejadas.':'',num('raio_km')>5?'O raio ultrapassa 5 km. Confira a cobertura.':'',tags('palavras_chave').some(x=>tags('palavras_negativas').some(n=>x.toLowerCase()===n.toLowerCase()))?'Há uma palavra na lista de inclusão e na de exclusão. Corrija antes de usar.':''].filter(Boolean).join(' ');riskMsg.hidden=!riskMsg.textContent;riskMsg.className='warn';report();
 budget(day/100,month/100,day*max/100);recap(day/100,month/100,day*max/100);
 if(day>3000)errors.push('A soma diária excede R$ 30. Divida a verba entre os canais.');
 if(month>90000||day*max>90000)errors.push('O teto mensal é R$ 900. '+(max?'Para '+max+' dias, use até '+money(Math.floor(90000/max)/100)+' por dia ou reduza o período.':''));
 auctionDraw(gg,errors,max?days:0);sums.replaceChildren();
 for(const [label,v] of [['Média diária total',money(day/100)],['Verba mensal total',money(month/100)],['Projeção para '+(max?days+' dias':'o período'),max?money(day*days/100):'A definir']]){
 const c=e('div','','ac');c.append(e('small',label),e('strong',v));sums.append(c)
 }
 explain.textContent=(gg?'Na maioria das campanhas Google, o gasto de um dia pode atingir '+money(num('orcamento_google_diario')*2)+' e a referência para um mês completo é '+money(num('orcamento_google_diario')*30.4)+' se a média não mudar. ':'')+(mm?'Meta inclui '+[on('facebook')?'Facebook':'',on('instagram')?'Instagram':''].filter(Boolean).join(' e ')+'. ':'')+'Projeção = média diária × dias ativos. Não é uma cobrança nem uma garantia de resultados.';
 alert.hidden=!errors.length;alert.textContent=errors.join(' ');
 return !errors.length
 }
 function fill(row){
 current=row;form.reset();lastSuggestion={};feedback.textContent='';
 for(const [k,x] of Object.entries(F)){
 if(x.type==='checkbox')x.checked=!!row&&(k==='google'?row.plataformas.includes('google_ads'):row.posicionamentos_meta.includes(k));
 else if(row&&row[k]!=null)x.value=Array.isArray(row[k])?row[k].join(', '):row[k];
 }
 if(!row)defaults();
 for(const k of ['limite_google_mensal','limite_meta_mensal'])F[k].dataset.manual=(row&&Number(row[k]))?'1':'0';F.data_fim.dataset.manual=row?'1':'0';
 form.dataset.dirty='0';submit.textContent=row?'Salvar alterações':'Salvar rascunho';sync();
 }
const suggested=(i)=>{
 const loc=i.bairro||i.cidade||'',type=i.tipo||'Imóvel',rent=/alug|loca/i.test(i.finalidade||''),deal=rent?'alugar':'comprar';
 const region=/itaquera|cidade ant[oô]nio est[eê]v[aã]o|artur alvim|vila matilde|tatuap[eé]|penha|s[aã]o miguel paulista|vila penteado|vila nova manchester|carr[aã]o|parque do carmo|guaianases|s[aã]o mateus|vila ema|vila prudente|mooca|bel[eé]m|jos[eé] bonif[aá]cio|vila r[eé]/i.test(loc+' '+i.titulo)?'Zona Leste':/pinheiros|alto da lapa|perdizes|vila leopoldina/i.test(loc)?'Zona Oeste':/santo amaro|interlagos|vila das merc[eê]s/i.test(loc)?'Zona Sul':loc;
 const phase=[i.condicao,i.status,i.aviso].join(' ');
 const end=String(i.endereco||'').split(/\s+Endere[cç]o do Terreno/i)[0].replace(/,?\s*CEP\s*\d{5}-?\d{3}.*$/i,'').trim();
 const apel=((i.titulo||'').match(/itaquera|penha|tatuap[eé]|mooca|pinheiros|moema|santo amaro|interlagos|butant[aã]|carr[aã]o|sacom[aã]|tiquatira|vila mariana|vila ol[ií]mpia/i)||[])[0],kl=(apel||loc).toLowerCase();
 const preco=Number(i.preco||i.preco_referencia)||0,metro=/metr[oô]|esta[cç][aã]o/i.test((i.descricao||'')+' '+(i.titulo||'')),tipoL=type.toLowerCase(),reg=i.cidade==='São Paulo'?region:loc;
 const extras=[reg&&reg!==loc?tipoL+' '+reg.toLowerCase():'',!rent&&preco&&preco<=275000?'minha casa minha vida '+kl:'',metro?tipoL+' perto do metrô '+kl:'',/planta|obra|lan[cç]amento/i.test(phase)?tipoL+' na planta '+(reg||loc).toLowerCase():''].filter(Boolean);
 return {cep:i.cep||'',nome:(i.titulo+' · '+loc+' · '+(rent?'Locação':'Venda')).slice(0,180),endereco:end,bairro:loc,cidade:i.cidade||'',uf:i.uf||'',regiao:i.cidade==='São Paulo'?region:loc,tipo_imovel:type,criativo_url:i.capa_url||'',finalidade:rent?'locacao':'venda',categoria_imovel:rent?'locacao':/usado/i.test(phase)?'usado':/pronto/i.test(phase)?'pronto':/planta|obra/i.test(phase)?'na_planta':'lancamento',destino_url:location.origin+'/imovel.html?id='+encodeURIComponent(i.id)+'&lp=1&utm_medium=paid&utm_campaign='+encodeURIComponent((i.titulo||'imovel').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40)),palavras_chave:[i.titulo,deal+' '+tipoL+' em '+kl,tipoL+' '+kl,...extras].join(', '),palavras_negativas:'curso de corretor, vaga de emprego, trabalhar na construtora'+(rent?'':', aluguel, para alugar, leilão, cohab, cdhu, temporada')+(/usado/i.test(phase)?'':', usado'),objetivo:'formulario',whatsapp:cfg.whatsapp||cfg.whatsappAdeildo||''}
 };
 /* V150e: fim padrão = início + 7 dias de teste (V150c: não reescreve o início enquanto a pessoa digita) */
 const fimPadrao=dt=>new Date(Date.parse(dt)+6*86400000).toISOString().slice(0,10);
 function periodo(){
 const dt=V('data_inicio')||today();if(!V('data_inicio'))F.data_inicio.value=dt;
 F.data_fim.value=fimPadrao(dt);F.data_fim.dataset.manual='0';
 }
 function defaults(){
 /* V147: padrão Google R$ 20/dia + Facebook e Instagram R$ 10/dia, lance máximo R$ 3 */F.google.checked=true;F.facebook.checked=true;F.instagram.checked=true;F.cpc_planejado.value='3';F.revisao_sem_conversao.value='20';F.orcamento_google_diario.value='20';F.limite_google_mensal.value='600';F.orcamento_meta_diario.value='10';F.limite_meta_mensal.value='300';F.whatsapp.value=cfg.whatsapp||cfg.whatsappAdeildo||'';periodo();
 }
 let lastSuggestion={};
 F.imovel_id.onchange=()=>{
 const i=catalog.find(p=>String(p.id)===V('imovel_id'));if(!i)return;
 const sug=suggested(i);
 for(const [k,v] of Object.entries(sug)){
 if(['nome','palavras_chave','palavras_negativas','objetivo','whatsapp'].includes(k)&&V(k)&&V(k)!==lastSuggestion[k])continue;
 F[k].value=v
 }
 lastSuggestion=sug;form.dataset.dirty='1';sync();
 if(!V('cep')&&sug.endereco){help.cep.textContent='Procurando o CEP pelo endereço…';cepPorEndereco(sug.endereco,sug.cidade,sug.uf).then(c=>{if(c&&!V('cep')){F.cep.value=c;help.cep.textContent='CEP encontrado pelo endereço. Confira.'}else if(!V('cep'))help.cep.textContent='Sem CEP no cadastro. Digite o CEP para completar o endereço.'})}
 else if(!V('cep'))help.cep.textContent='Sem CEP no cadastro. Digite o CEP para completar o endereço.';
 else help.cep.textContent='CEP do empreendimento.';
 };
 // V146: CEP de referência. Ao digitar um CEP, preenche endereço, bairro, cidade e UF (ViaCEP).
 // Ao escolher um empreendimento sem CEP, procura o CEP pelo endereço.
 const soDig=v=>String(v||'').replace(/\D/g,'');
 async function viaCep(cep){try{const r=await fetch('https://viacep.com.br/ws/'+cep+'/json/');const j=await r.json();return j&&!j.erro?j:null}catch(_){return null}}
 async function cepPorEndereco(end,cid,uf){
  const rua=String(end||'').split(/\s+-\s+|,/)[0].replace(/^(R\.|Rua|Av\.|Avenida|Estrada)\s+/i,'').replace(/\bEng\.\s*/i,'Engenheiro ').trim();
  if(rua.length<3||!cid||!/^[A-Z]{2}$/i.test(uf||''))return '';
  try{const r=await fetch('https://viacep.com.br/ws/'+uf.toUpperCase()+'/'+encodeURIComponent(cid)+'/'+encodeURIComponent(rua)+'/json/');const j=await r.json();
   const ok=(Array.isArray(j)?j:[]).filter(x=>!/-9\d\d$/.test(x.cep));return ok.length?ok[0].cep:''}catch(_){return ''}
 }
 F.cep.addEventListener('input',async()=>{
  let d=soDig(F.cep.value).slice(0,8);F.cep.value=d.length>5?d.slice(0,5)+'-'+d.slice(5):d;
  if(d.length!==8)return;help.cep.textContent='Buscando o CEP…';
  const j=await viaCep(d);
  if(!j){help.cep.textContent='CEP não encontrado. Confira os números.';return}
  help.cep.textContent='Endereço preenchido pelo CEP. Acrescente o número, se faltar.';
  if(!V('endereco')||!/\d/.test(V('endereco'))||!V('endereco').toLowerCase().includes(String(j.logradouro||'').toLowerCase().split(' ').pop()))F.endereco.value=j.logradouro||V('endereco');
  if(j.bairro&&!V('bairro'))F.bairro.value=j.bairro;
  F.cidade.value=j.localidade||V('cidade');F.uf.value=j.uf||V('uf');form.dataset.dirty='1';sync();
 });
 F.data_inicio.onchange=()=>{const v=V('data_inicio');if(v&&+v.slice(0,4)>=2024&&(F.data_fim.dataset.manual!=='1'||!V('data_fim')||V('data_fim')<v)){F.data_fim.value=fimPadrao(v);F.data_fim.dataset.manual='0'}sync()};
 F.data_fim.oninput=()=>{F.data_fim.dataset.manual='1'};F.data_fim.onblur=()=>{if(!V('data_fim')&&V('data_inicio')){F.data_fim.value=fimPadrao(V('data_inicio'));F.data_fim.dataset.manual='0';sync()}};
 for(const provider of ['google','meta']){
 const daily=F['orcamento_'+provider+'_diario'],monthly=F['limite_'+provider+'_mensal'];
 /* V150b: apagar o campo não o recalcula na hora (antes travava a digitação); vazio ao sair volta ao cálculo automático */monthly.oninput=()=>{monthly.dataset.manual='1'};monthly.onblur=()=>{if(!monthly.value){monthly.dataset.manual='0';sync()}};

 help[monthly.name].textContent='Divida o teto mensal de R$ 900 entre os canais. A projeção usa somente os dias planejados.';
 }
 form.oninput=ev=>{if(ev.target===spent||ev.target===leadsPaid){report();return}form.dataset.dirty='1';feedback.textContent='';sync()};
 function payload(){
 const obj={imobiliaria_id:T,plataformas:[],posicionamentos_meta:[],destino:V('objetivo'),categoria_especial_habitacao:V('categoria_imovel')!=='comercial',status:'rascunho'};
 if(on('google'))obj.plataformas.push('google_ads');
 if(meta())obj.plataformas.push('meta_ads');
 for(const k of ['facebook','instagram'])if(on(k))obj.posicionamentos_meta.push(k);
 for(const [k,x] of Object.entries(F)){
 if(x.type==='checkbox')continue;
 if(['palavras_chave','palavras_negativas','interesses'].includes(k))obj[k]=x.disabled?[]:tags(k);
 else if(x.type==='number')obj[k]=x.disabled?0:num(k);
 else obj[k]=x.disabled?null:V(k);
 }
 if(!on('google')){obj.cpc_planejado=null;obj.revisao_sem_conversao=null}
 obj.cep=soDig(obj.cep);if(obj.cep&&obj.cep.length!==8)throw Error('Confira o CEP: são 8 números.');obj.cep=obj.cep?obj.cep.slice(0,5)+'-'+obj.cep.slice(5):null;
 obj.uf=obj.uf.toUpperCase();if(obj.regiao.length<2||obj.regiao.length>100)throw Error('Preencha a região com 2 a 100 caracteres.');
 if(obj.nome.length<3||!/^[A-Z]{2}$/.test(obj.uf))throw Error('Confira o nome da campanha e a UF.');
 if(obj.destino==='whatsapp'){obj.whatsapp=obj.whatsapp.replace(/\D/g,'').replace(/^55(?=\d{11}$)/,'');if(!/^[1-9]\d9\d{8}$/.test(obj.whatsapp))throw Error('Informe um WhatsApp com DDD e nove dígitos.');obj.whatsapp='55'+obj.whatsapp}
 for(const u of [obj.destino_url,obj.criativo_url].filter(Boolean)){const url=new URL(u);if(url.protocol!=='https:'||url.username||url.password)throw Error('Use endereços HTTPS públicos, sem credenciais.')}
 if(obj.estrategia_publico==='interesses'&&!obj.interesses.length)throw Error('Descreva os interesses do público.');
 return obj
 }
 form.onsubmit=async ev=>{
 ev.preventDefault();if(editing||!perm.pode_criar)return;
 if(!sync()){alert.scrollIntoView({block:'center'});return}
 try{
 const obj=payload();editing=true;form.inert=true;feedback.textContent='Gravando no CRM…';
 const table=db.from('ci360_ads_campanhas');
 const op=current?table.update({...obj,aprovado_por:null,aprovado_em:null,justificativa_aprovacao:null,atualizado_em:new Date().toISOString()}).eq('id',current.id).eq('imobiliaria_id',T).eq('atualizado_em',current.atualizado_em).in('status',['rascunho','reprovada']):table.insert(obj);
 const row=await api(op.select('*').single());
 const idx=list.findIndex(x=>x.id===row.id);if(idx>=0)list[idx]=row;else list.unshift(row);
 current=row;form.dataset.dirty='0';submit.textContent='Salvar alterações';feedback.textContent='Rascunho salvo. Nenhum anúncio enviado. Nenhuma cobrança iniciada.';feedback.className='good';drawRows();
 }catch(err){feedback.className='warn';feedback.textContent='Não foi possível salvar. '+err.message}
 finally{editing=false;form.inert=false}
 };
 function drawRows(){
 rows.replaceChildren();if(!list.length)rows.append(e('p','Nenhuma campanha paga cadastrada.'));
 for(const r of list){
 const d=e('details'),title=e('summary',r.nome+' · '+r.status.replaceAll('_',' ')+' · '+money(r.orcamento_diario_total)+'/dia');d.append(title);rows.append(d);
 d.append(e('p',r.data_inicio+' a '+r.data_fim+' · '+r.regiao+' · '+r.raio_km+' km · '+r.objetivo+' · '+money(r.limite_mensal_total)+'/mês'));
 d.append(e('p','Google '+money(r.orcamento_google_diario)+'/dia · Meta '+money(r.orcamento_meta_diario)+'/dia · '+r.posicionamentos_meta.join(', ')));
 if(r.status==='reprovada')d.append(e('p','Ajustes solicitados: '+r.justificativa_aprovacao,'warn'));
 // V150: publicar na Meta (sempre PAUSADA) — campanha aprovada + conta de anúncios conectada
 {const ri=r.resultado_integracao||{},mt=ri.meta,conMeta=accounts.some(c=>c.provedor==='meta_ads'&&c.status==='conectada');
  if(mt&&mt.campanha){const p=e('p','','good');p.append(document.createTextNode('Enviada para a Meta em '+new Date(mt.publicado_em).toLocaleString('pt-BR')+' · campanha '+mt.campanha+' · PAUSADA · '+(mt.cidade||'')+' '+(mt.raio_km||'')+' km. Ative no Gerenciador de Anúncios depois de conferir. '));
   const a=e('a','Abrir no Gerenciador de Anúncios');a.href='https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+mt.conta+'&selected_campaign_ids='+mt.campanha;a.target='_blank';a.rel='noopener';p.append(a);d.append(p)}
  else if(r.status==='aprovada'){
   d.append(e('p','Aprovada internamente. Ainda não enviada para as plataformas.','good'));
   if(ri.meta_erro)d.append(e('p','Última tentativa na Meta ('+new Date(ri.meta_erro.em).toLocaleString('pt-BR')+'): '+ri.meta_erro.mensagem,'warn'));
   if(r.plataformas.includes('meta_ads')){
    if(perm.cargo!=='administrador')d.append(e('small','A administração publica na Meta.'));
    else if(!conMeta)d.append(e('small','Para publicar na Meta, conecte a conta de anúncios em "Contas de anúncios" (acima).'));
    else{const pb=button('Publicar na Meta (pausada)',async()=>{
     if(!confirm('Criar esta campanha na conta de anúncios da '+EMPRESA+'?\n\nEla nasce PAUSADA: nada é cobrado até alguém ativar no Gerenciador de Anúncios.\nVerba: '+money(r.orcamento_meta_diario)+'/dia · Categoria especial Habitação · público amplo.'))return;
     pb.disabled=true;pb.textContent='Enviando para a Meta…';
     try{const x=await contasAds({acao:'publicar',provedor:'meta_ads',campanha:r.id});adsMessage=x.parcial?'Campanha e conjunto criados na Meta (pausados), falta o anúncio: '+x.motivo+' Termine em Aprovações (post da Página) ou no Gerenciador.':'Campanha criada na Meta (pausada): '+x.campanha+'.';render()}
     catch(err){adsMessage=err.message;render()}},'ok');d.append(pb)}}
   if(r.plataformas.includes('google_ads'))d.append(e('small','Google Ads: publicação automática liberada quando o acesso à API do Google for aprovado.'));
  }}

 d.append(e('p',resumoRitmo(r)));painelVerbas(d)(r.orcamento_diario_total,r.limite_mensal_total);const mine=r.criado_por===user.id;
 if(mine&&['rascunho','reprovada'].includes(r.status)&&perm.pode_criar){
 d.append(button('Revisar e editar',()=>{if(form.dataset.dirty==='1'&&!confirm('Descartar alterações não salvas?'))return;fill(r);box.scrollIntoView()}));
 if(r.plataformas.includes('google_ads'))d.append(e('p','CPC planejado '+money(r.cpc_planejado)+' · Revisar após '+money(r.revisao_sem_conversao)+' sem conversão.'));
 if(!perm.aprovadores_disponiveis)d.append(e('small','Aprovação indisponível. Falta outro aprovador. A administração pode autorizar um gerente em Aprovações.'));
 else d.append(button('Enviar para aprovação interna',async()=>{if(form.dataset.dirty==='1'){note('Salve as alterações antes de enviar.',true);return}if(!confirm('Enviar o plano salvo à fila de aprovadores autorizados? Não publica o anúncio.'))return;try{await api(db.rpc('ci360_ads_solicitar_aprovacao',{p_campanha:r.id}));render()}catch(err){note(err.message,true)}},'sec'))
 }
 }
 }
 recolhivel(auction,'leilao',false);recolhivel(risks,'riscos',true);recolhivel(acc,'contas_'+T,accounts.some(c=>c.status==='conectada'));/* V150f: Contas de anúncios recolhe sozinho quando já há conta conectada */
 fill(null);box.hidden=!perm.pode_criar;drawRows();
 }catch(err){note('Não foi possível carregar as campanhas. '+err.message,true)}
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
// CedroIpê · Responsabilidade pelo atendimento
async function fluxoResponsabilidade(){
 const host=panel('Responsabilidade pelo atendimento');
 const msg=e('p','Carregando configuração…');msg.setAttribute('role','status');host.append(msg);
 const empresa=T;
 let resp=await db.rpc('ci360_responsabilidade',{p_empresa:empresa});
 if(!host.isConnected||T!==empresa)return;
 if(resp.error){msg.textContent='Não foi possível carregar a configuração. '+resp.error.message;return}
 let atual=resp.data;
 const form=e('form'),rows=[],roles=['gerente','coordenador','corretor'];
 host.append(form);
 form.append(e('p','Escolha quem recebe o lead primeiro. Se ninguém assumir no CRM dentro do prazo, o cartão passa ao próximo nível disponível. A resposta da Iris não interrompe o prazo.'));
 for(let i=0;i<3;i++){
  const line=e('div'),label=e('label','Etapa '+(i+1)),time=e('label','Prazo em minutos'),role=e('select'),mins=e('input');
  line.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:12px;margin:14px 0';
  for(const x of [...roles,''])role.add(new Option(x?x[0].toUpperCase()+x.slice(1):'Pular etapa',x));
  Object.assign(mins,{type:'number',min:'1',max:'1440',step:'1',required:true});
  role.style.width=mins.style.width='100%';label.append(role);time.append(mins);line.append(label,time);form.append(line);rows.push({role,mins});
 }
 const preview=e('p'),active=e('input'),toggle=e('label',' Ativar transferência automática'),actions=e('div','','actions');
 active.type='checkbox';active.style.width='auto';toggle.prepend(active);
 const save=button('Salvar configuração',()=>form.requestSubmit()),reset=button('Desfazer alterações',fill,'sec');
 actions.append(save,reset,button('Ver corretores',()=>open('equipes','Corretores'),'sec'));
 form.append(preview,toggle,e('p','A verificação ocorre a cada 30 segundos. Na última etapa, o sistema tenta outro profissional do mesmo nível. Sem outra opção, mantém o responsável atual.'),actions);
 function draw(){
  for(const r of rows)r.mins.disabled=!r.role.value;
  const used=rows.filter(r=>r.role.value),valid=used.length&&new Set(used.map(r=>r.role.value)).size===used.length;
  preview.textContent=valid?used.map(r=>r.role.selectedOptions[0].text+' · '+r.mins.value+' min').join(' → '):'Escolha ao menos um nível e evite repetições.';
  save.disabled=!valid;
 }
 function fill(){
  rows.forEach(({role,mins},i)=>{role.value=atual.ordem[i]||'';mins.value=atual.minutos[i]||5});
  active.checked=atual.ativo;
  msg.textContent=(atual.ativo?'Transferência ativa':'Transferência desativada')+' · Atendimento geral disponível na regra salva: '+atual.disponiveis;
  draw();
 }
 form.oninput=draw;fill();
 form.onsubmit=async ev=>{
  ev.preventDefault();if(save.disabled||empresa!==T)return;
  const used=rows.filter(r=>r.role.value);
  const cfg={versao:atual.versao,ativo:active.checked,ordem:used.map(r=>r.role.value),minutos:used.map(r=>Number(r.mins.value))};
  form.inert=true;save.disabled=true;msg.textContent='Salvando…';
  try{
   const {data,error}=await db.rpc('ci360_responsabilidade',{p_empresa:empresa,p_config:cfg});
   if(error)throw error;
   atual=data;fill();msg.textContent='Configuração salva. '+msg.textContent;
  }catch(err){msg.textContent='Não foi possível salvar. '+err.message}
  finally{form.inert=false;draw();msg.scrollIntoView({block:'nearest'})}
 };
}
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
 rodizioEquipe(p);
}

// ===== V104: Planos e Licenças (venda por módulo avulso e por pacote) =====
const brl=v=>v==null||v===''?'a definir':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const numOuNulo=v=>{const t=String(v??'').trim().replace(/\./g,'').replace(',','.');if(!t)return null;const n=Number(t);return Number.isFinite(n)&&n>=0?n:NaN};
const STATUS=[['teste','Teste grátis'],['ativa','Ativa (em dia)'],['atrasada','Atrasada (ainda liberada)'],['suspensa','Suspensa (bloqueada)'],['cancelada','Cancelada (bloqueada)']];
let LIC=null;
async function licencas(){
 const p=panel('Planos e Licenças');
 const holder=e('div');p.append(holder);
 holder.append(e('p','Carregando...'));
 const {data,error}=await db.rpc('ci360_licencas_painel');
 if(error){holder.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}
 LIC=data;holder.replaceChildren();
 const nomeMod=Object.fromEntries((LIC.modulos||[]).map(m=>[m.code,m.nome]));
 const recarregar=async msg=>{aviso(msg||'');render()};
 const chk=(code,checked,disabled)=>{const l=e('label','','chk');const c=e('input');c.type='checkbox';c.value=code;c.checked=checked;c.disabled=!!disabled;l.append(c,e('span',nomeMod[code]||code));return l};

 if(tab==='Módulos'){
  holder.append(e('p','Preço mensal de cada módulo vendido avulso. Deixe em branco enquanto não definir.'));
  const t=e('table');const h=t.createTHead().insertRow();for(const c of ['Módulo','Tipo','Para que serve','Preço mensal',''])h.append(e('th',c));
  const b=t.createTBody();
  for(const m of LIC.modulos||[]){
   const tr=b.insertRow();const inp=e('input');inp.inputMode='decimal';inp.placeholder='a definir';inp.value=m.preco??'';inp.style.maxWidth='130px';
   const td=e('td');td.append(inp);
   const bt=e('td');bt.append(button('Salvar',async()=>{const v=numOuNulo(inp.value);if(Number.isNaN(v)){aviso('Preço inválido.');return}
    const r=await db.rpc('ci360_licencas_preco_modulo',{p_modulo:m.code,p_preco:v});aviso(r.error?'Não salvou: '+r.error.message:'Preço de '+m.nome+' salvo.')},'sec'));
   tr.append(e('td',m.nome),e('td',m.tipo==='universal'?'Base':'Opcional'),e('td',m.descricao||''),td,bt);
  }
  const w=e('div','','scroll');w.append(t);holder.append(w);return;
 }

 if(tab==='Pacotes'){
  holder.append(e('p','Pacotes juntam vários módulos por um preço. Uma empresa pode ter um pacote e ainda comprar módulos avulsos.'));
  const lista=[...(LIC.planos||[]),{id:null,nome:'',descricao:'',preco:null,ativo:true,modulos:[]}];
  const grid=e('div','','grid');
  for(const pl of lista){
   const card=e('form','','panel');
   card.append(e('h3',pl.id?pl.nome:'+ Novo pacote'));
   const nome=e('input');nome.value=pl.nome;nome.placeholder='Nome do pacote';
   const preco=e('input');preco.inputMode='decimal';preco.placeholder='a definir';preco.value=pl.preco??'';
   const desc=e('input');desc.value=pl.descricao||'';desc.placeholder='Descrição curta';
   const ativo=e('input');ativo.type='checkbox';ativo.checked=pl.ativo!==false;ativo.style.width='auto';
   field(card,'Nome',nome);field(card,'Preço mensal (R$)',preco);field(card,'Descrição',desc);
   const box=e('div','','chks');for(const m of LIC.modulos||[])box.append(chk(m.code,(pl.modulos||[]).includes(m.code)));
   card.append(e('strong','Módulos do pacote'),box);
   const la=e('label','','chk');la.append(ativo,e('span','Pacote à venda'));card.append(la);
   const ok=e('button',pl.id?'Salvar pacote':'Criar pacote');ok.type='submit';ok.classList.add('btn-ok');card.append(e('div','','actions'));card.lastChild.append(ok);
   card.onsubmit=async ev=>{ev.preventDefault();const v=numOuNulo(preco.value);if(Number.isNaN(v)){aviso('Preço inválido.');return}
    const mods=[...box.querySelectorAll('input:checked')].map(x=>x.value);ok.disabled=true;
    const r=await db.rpc('ci360_licencas_salvar_pacote',{p_id:pl.id,p_nome:nome.value,p_descricao:desc.value,p_preco:v,p_modulos:mods,p_ativo:ativo.checked});
    ok.disabled=false;if(r.error){aviso('Não salvou: '+r.error.message);return}await recarregar('Pacote salvo.')};
   grid.append(card);
  }
  holder.append(grid);return;
 }

 // Licenças por empresa
 holder.append(e('p','Escolha o pacote de cada empresa e marque os módulos avulsos. O menu e o acesso da empresa mudam na hora. Suspensa ou cancelada bloqueia sem apagar dados.'));
 for(const emp of LIC.empresas||[]){
  const card=e('section','','panel');
  card.append(e('h3',emp.nome+(emp.tipo?' · '+(emp.tipo==='construtora'?'Construtora':'Imobiliária'):'')));
  if(emp.plataforma){card.append(e('p','Dona da plataforma: todos os módulos liberados, sem cobrança.'));holder.append(card);continue}
  const a=emp.assinatura||{};
  const plano=select([['','Sem pacote'],...(LIC.planos||[]).filter(x=>x.ativo||x.id===a.plano_id).map(x=>[x.id,x.nome+' ('+brl(x.preco)+')'])]);plano.value=a.plano_id||'';
  const st=select(STATUS);st.value=a.status||'teste';
  const fim=e('input');fim.type='date';if(a.fim)fim.value=String(a.fim).slice(0,10);
  const pc=e('input');pc.inputMode='decimal';pc.placeholder='preço do pacote';pc.value=a.preco??'';
  const linha=e('div','','grid');
  for(const [l,c] of [['Pacote',plano],['Situação',st],['Válido até (vazio = sem prazo)',fim],['Preço combinado (R$)',pc]]){const f=e('label','','field');f.append(e('span',l),c);linha.append(f)}
  card.append(linha);
  const doPacote=new Set(((LIC.planos||[]).find(x=>x.id===a.plano_id)||{}).modulos||[]);
  const extras=new Map((emp.extras||[]).map(x=>[x.code,x]));
  const box=e('div','','chks');
  for(const m of LIC.modulos||[]){
   const noPac=doPacote.has(m.code);const l=chk(m.code,noPac||extras.has(m.code),noPac);
   if(noPac)l.title='Já vem no pacote';else if(extras.get(m.code)?.origem==='cortesia')l.append(e('small',' (cortesia)'));
   box.append(l);
  }
  card.append(e('strong','Módulos avulsos (os do pacote aparecem marcados e travados)'),box);
  card.append(e('p','Liberados agora: '+((emp.efetivos||[]).map(c=>nomeMod[c]||c).join(', ')||'nenhum'),'muted'));
  const salvar=button('Salvar licença',async()=>{
   salvar.disabled=true;
   const v=numOuNulo(pc.value);if(Number.isNaN(v)){aviso('Preço inválido.');salvar.disabled=false;return}
   const fimIso=fim.value?new Date(fim.value+'T23:59:59-03:00').toISOString():null;
   let r=await db.rpc('ci360_licencas_assinatura',{p_empresa:emp.id,p_plano:plano.value||null,p_status:st.value,p_fim:fimIso,p_preco:v});
   if(!r.error){
    for(const c of box.querySelectorAll('input:not(:disabled)')){
     const tinha=extras.has(c.value);if(tinha===c.checked)continue;
     r=await db.rpc('ci360_licencas_avulso',{p_empresa:emp.id,p_modulo:c.value,p_ativo:c.checked,p_origem:extras.get(c.value)?.origem||'avulso',p_preco:null,p_fim:null});
     if(r.error)break;
    }
   }
   salvar.disabled=false;
   if(r.error){aviso('Não salvou: '+r.error.message);return}
   await recarregar('Licença de '+emp.nome+' salva.');
  },'ok');
  const acts=e('div','','actions');acts.append(salvar);card.append(acts);
  holder.append(card);
 }
}

// ===== V105: Funil em kanban (arrastar e soltar entre etapas) =====
const ETAPAS=['Novo','Em atendimento','Visita agendada','Proposta enviada','Ganho','Perdido','Descartado','Concluído'];
const atras=d=>{if(!d)return '';const m=Math.round((Date.now()-new Date(d))/60000);return m<60?m+' min':m<1440?Math.round(m/60)+' h':Math.round(m/1440)+' d'};
// V218: telas de acompanhamento se atualizam sozinhas a cada 10 s, sem atrapalhar quem está usando
function autoAtualizar(host,fn){
 const id=setInterval(async()=>{
  if(!host.isConnected){clearInterval(id);return}
  if(document.hidden||document.querySelector('dialog[open]')||host.querySelector('.arrastando')||host.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))return;
  try{await fn()}catch{}
 },10000);
}
// V305: Setups. Ficam minimizados no fim de cada tela e reunidos na Central de Setup, sem criar item de menu
async function setupCartoes(quais,aoSalvar={}){
 const k=[area,tab,T].join('|'),ativa=()=>[area,tab,T].join('|')===k,U=await import('./setup-ui360.js?v=1');if(!ativa())return {};
 const ver=async f=>{const {data,error}=await db.rpc(f,{p_empresa:T});if(error)throw error;return data},cs={};
 const L={
  iris:['Setup do atendimento da Íris','Fotos, preço, simulação, redes sociais e campanhas.',async h=>{const m=await import('./iris-setup360.js?v=6');await m.irisSetup({db,T,EMPRESA,e,button,panel:()=>{const d=e('div');h.append(d);return d},ativa})}],
  kanban:['Setup do Kanban','O que fazer com cliente parado e campanha sem resposta.',async(h,de)=>{const [m,D]=await Promise.all([import('./kanban-setup360.js?v=3'),ver('ci360_kanban_config_ver')]);m.kanbanSetup({db,T,D,e,button,host:h,fechar:d=>{if(d?.config){aoSalvar.kanban?.(d);de();aviso('Setup do Kanban salvo.')}else cs.kanban.mudar(false)}})}],
  acessos:['Acessos e liberação','Quem entra, o que cada pessoa vê, contas de demonstração e módulos.',async h=>{
   const bloco=(tit,txt,L)=>{const v=L.filter(x=>revPode(x[1],x[2]));if(!v.length)return;const d=e('div');d.style.cssText='border-bottom:1px solid #e2e8f0;padding:12px 0';const a=e('div','','actions');a.style.marginTop='8px';v.forEach((x,i)=>a.append(button(x[0],()=>open(x[1],x[2]),i?'sec':'ok')));d.append(e('b',tit),e('p',txt,'muted'),a);h.append(d)};
   bloco('1. Liberar uma pessoa','Informe nome, e-mail, WhatsApp e cargo. O sistema gera uma mensagem com o link do primeiro acesso, onde a pessoa cria a própria senha. O link vale 48 horas.',[['Lista de usuários','administracao','Usuários']]);if(revPode('administracao','Usuários')&&['administrador','diretoria'].includes(CARGO)){const b=button('Abrir Central da Equipe (cadastro e organograma)',()=>abrirCentral('equipe'),'ok');h.prepend(b)}
   bloco('2. Escolher o que cada cargo e cada pessoa vê','Cada cargo começa no básico. O ADM da empresa libera mais para o cargo inteiro ou só para uma pessoa.',[['Configurar acessos','administracao','Permissões']]);
   bloco('3. Contas de demonstração','Acesso com prazo e dados fictícios, para mostrar o sistema a um interessado.',[['Abrir contas DEMO','saas','Contas DEMO'],['Abrir contas DEMO','equipes','Contas DEMO']]);
   bloco('4. Módulos de cada empresa','O que a empresa contratou. Módulo desligado some do menu de todos dela.',[['Licença da empresa','saas','Licenças'],['Pacotes','saas','Pacotes'],['Módulos avulsos e cortesias','saas',typeof REV_EXTRAS==='undefined'?'Módulos':REV_EXTRAS]]);
   await cargosDaEmpresa(T);h.append(e('h4','O que cada cargo vê em '+EMPRESA));
   tabelaUsuarios(h,['Cargo','Centrais','Clientes','O que faz'],Object.keys(NOME_CARGO).map(c=>{const A=new Set(areasDoCargo(c));return [NOME_CARGO[c],CENTRAIS.filter(x=>x[0]!=='sistema'&&x[4].some(a=>A.has(a))).map(x=>x[2]).join(', '),CARGO_CLIENTES[c],CARGO_PODE[c]]}));
  }],
  videos:['Setup dos Vídeos','Estilo, voz, ritmo e assuntos dos vídeos da fábrica.',async(h,de)=>{const [m,D]=await Promise.all([import('./videos-setup360.js?v=1'),ver('ci360_video_config_ver')]);m.videosSetup({db,T,D,e,button,host:h,fechar:d=>{if(d?.config){de();aviso('Setup dos Vídeos salvo. Vale para os próximos vídeos.')}else cs.videos.mudar(false)}})}],
  hunter:['Setup da Íris Hunter','Quem procurar todo dia: compradores, imóveis ou parceiros.',async h=>{const [m,D]=await Promise.all([import('./hunter-setup360.js?v=1'),ver('ci360_hunter_config_ver')]);m.hunterSetup({db,T,D,e,button,host:h})}]
 };
 for(const id of quais)cs[id]=U.cartao({e,button,id,titulo:L[id][0],texto:L[id][1],carregar:L[id][2]});
 return cs;
}
async function centralSetup(){
 $('descricao').textContent='Como o sistema trabalha para a sua empresa';const c=$('conteudo');
 try{const cs=await setupCartoes(['iris','kanban','hunter',...(revPode('studio','Criar vídeos')?['videos']:[]),...(revPode('administracao','Usuários')?['acessos']:[])]),L=Object.values(cs);if(!L.length)return;const bar=e('div','','actions');bar.style.margin='0 0 14px';
  bar.append(button('Maximizar tudo',()=>L.forEach(x=>x.mudar(true)),'sec'),button('Minimizar tudo',()=>L.forEach(x=>x.mudar(false)),'sec'));c.append(...L,bar);
 }catch{aviso('Não foi possível abrir a Central de Setup. Atualize a página.')}
}
async function funil(){
 const p=panel('Funil de clientes');
 const bar=e('div','','actions');
 const busca=e('input');busca.placeholder='Buscar nome, telefone ou empreendimento';busca.style.maxWidth='340px';
 const origem=select([['','Todas as origens']]);origem.style.width='auto';
 bar.append(button('+ Cadastrar lead',()=>cadastrarLead(()=>carregar(true)),'ok'),busca,origem,button('Atualizar',()=>carregar(),'sec'));
 // V304: Setup do Kanban e filtro de quem precisa de ação
 let KB=null,KM={};const situ=select([['','Todos os clientes'],['*','Precisam de ação']]);situ.style.width='auto';situ.setAttribute('aria-label','Situação do cliente');origem.after(situ);
 // V307: cada etapa tem o seu período, a sua rolagem e a sua explicação. Abre em 7 dias; negócio em andamento abre completo
 const FIXAS=['Em atendimento','Visita agendada','Proposta enviada'],PRAZOS=[1,2,3,5,7,14,30],DIAS={},chaveDias='ci360:kanban-dias:'+T,diasDe=et=>DIAS[et]??(FIXAS.includes(et)?0:7);
 try{const g=JSON.parse(localStorage.getItem(chaveDias)||'{}');for(const et of ETAPAS)if([0,...PRAZOS].includes(g[et]))DIAS[et]=g[et]}catch{}
 const DICA={'Novo':'Chegou e ninguém assumiu','Em atendimento':'Corretor ou Íris conversando','Visita agendada':'Visita marcada','Proposta enviada':'Esperando resposta','Ganho':'Comprou','Perdido':'Não fechou','Descartado':'Pediu para sair','Concluído':'Encerrado'};
 const recente=r=>{const d=diasDe(r.status);return !d||Date.now()-new Date(r.ultima_interacao_em||r.criado_em)<d*864e5||r.status==='Novo'&&r.proximo_contato_em&&new Date(r.proximo_contato_em)<new Date()};
 async function situacao(){const {data}=await db.rpc('ci360_kanban_config_ver',{p_empresa:T});if(data)KB=data;if(!situ.options[2])try{KM=(await import('./kanban-setup360.js?v=3')).MOTIVOS;for(const k in KM)situ.add(new Option(KM[k],k))}catch{}}
 const disp=e('div');p.append(disp);minhaDisponibilidade(disp);
 const board=e('div','','kanban'),linha=e('div','','klinha');linha.setAttribute('role','status');
 p.append(e('p','Arraste o cartão para mudar a etapa. Clique no cartão para abrir a ficha: assumir, anotar, marcar retorno ou passar para outro corretor.','muted'),bar,linha,board);
 setupCartoes(['kanban'],{kanban:d=>{KB=d;desenhar()}}).then(c=>{if(c.kanban&&p.isConnected)p.after(c.kanban)}).catch(()=>{});
 let colMin=new Set();try{colMin=new Set(JSON.parse(localStorage.getItem('ci360:kanban-min:'+T)||'[]'))}catch{}
 let rows=[];const limite={};
 async function carregar(quieto){
  if(quieto!==true)board.replaceChildren(e('p','Carregando clientes...'));
  const [{data,error}]=await Promise.all([db.rpc('ci360_funil_listar',{p_empresa:T}),quieto===true&&KB?0:situacao()]);
  if(error&&quieto===true)return;
  if(quieto===true&&JSON.stringify(data||[])===JSON.stringify(rows))return;
  if(error){board.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}
  rows=data||[];
  const ors=[...new Set(rows.map(r=>r.origem).filter(Boolean))].sort();
  const atual=origem.value;origem.replaceChildren(new Option('Todas as origens',''),...ors.map(o=>new Option(o,o)));origem.value=ors.includes(atual)?atual:'';
  desenhar();
 }
 async function mover(id,etapa){
  const r=rows.find(x=>x.id===id);if(!r||r.status===etapa)return;
  const antes=r.status;r.status=etapa;desenhar();
  const {error}=await db.rpc('ci360_funil_mover',{p_empresa:T,p_lead:id,p_status:etapa});
  if(error){r.status=antes;desenhar();aviso('Não foi possível mover: '+error.message)}
  else{situacao().then(desenhar);aviso(r.nome+' → '+etapa);if(['Visita agendada','Proposta enviada','Ganho','Perdido'].includes(etapa)){aviso(r.nome+' → '+etapa+'. Preencha os dados na ficha para entrar no relatório.');fichaCliente(id,()=>carregar(true))}}
 }
 function desenhar(){
  const larg=[],rol={};for(const c of board.querySelectorAll('.kcol'))rol[c.dataset.etapa]=c.querySelector('.kbody')?.scrollTop||0;board.replaceChildren();
  $('indicadores').replaceChildren();
  const termo=busca.value.toLowerCase().trim();
  const sit=r=>KB?.clientes?.[r.id],some=KB?.config?.semaut==='ocultar';
  const base=rows.filter(r=>(!some||r.consentimento||!!termo||['Ganho','Perdido','Descartado','Concluído'].includes(r.status))&&(!situ.value||(situ.value==='*'?sit(r):sit(r)?.r===situ.value))&&(!origem.value||r.origem===origem.value)&&(!termo||[r.nome,r.telefone,r.empreendimento].join(' ').toLowerCase().includes(termo)));
  const livre=!!termo||!!situ.value;
  // V308: números só do que está na tela; os totais ficam no Resumo
  {const v=livre?base:base.filter(recente),n=f=>v.filter(f).length,item=(q,um,varios)=>{const x=e('span');x.append(e('b',String(q)),document.createTextNode(' '+(q===1?um:varios)));return x};
   linha.replaceChildren(item(v.length,'cliente na tela','clientes na tela'),item(n(r=>FIXAS.includes(r.status)),'em andamento','em andamento'),item(n(r=>sit(r)),'precisa de ação','precisam de ação'),item(n(r=>r.proximo_contato_em&&new Date(r.proximo_contato_em)<new Date()&&!['Ganho','Perdido','Descartado','Concluído'].includes(r.status)),'retorno vencido','retornos vencidos'))}
  for(const et of ETAPAS){
   const todos=base.filter(r=>r.status===et),lista=livre?todos:todos.filter(recente),fora=todos.length-lista.length;
   if(et==='Concluído'&&!todos.length)continue;
   const col=e('section','','kcol');col.dataset.etapa=et;
   const head=e('header','','khead');const min=colMin.has(et),bm=button(min?'+':'–',()=>{min?colMin.delete(et):colMin.add(et);try{localStorage.setItem('ci360:kanban-min:'+T,JSON.stringify([...colMin]))}catch{}desenhar()},'sec');bm.classList.add('kmin');bm.setAttribute('aria-expanded',String(!min));bm.setAttribute('aria-label',(min?'Maximizar ':'Minimizar ')+et);bm.title=min?'Maximizar':'Minimizar';
   head.append(e('b',et),e('span',String(lista.length),'tag'),bm);col.append(head);if(min)col.classList.add('kmini');larg.push(min?'58px':'minmax(var(--kcol,150px),1fr)');
   const info=e('div','','kinfo'),pe=select([...PRAZOS.map(d=>[String(d),d===1?'1 dia':d+' dias']),['0','Todos']]);pe.value=String(diasDe(et));pe.disabled=livre;pe.setAttribute('aria-label','Período de '+et);pe.onchange=()=>{DIAS[et]=Number(pe.value);try{localStorage.setItem(chaveDias,JSON.stringify(DIAS))}catch{}desenhar()};
   info.append(e('small',DICA[et]),pe);if(fora)info.append(e('small',fora+(fora===1?' mais antigo escondido':' mais antigos escondidos')));info.hidden=min;col.append(info);
   const body=e('div','','kbody');body.hidden=min;if(!lista.length)body.append(e('p','Nenhum cliente aqui.','kvazio'));
   col.ondragover=ev=>{ev.preventDefault();col.classList.add('alvo')};
   col.ondragleave=()=>col.classList.remove('alvo');
   col.ondrop=ev=>{ev.preventDefault();col.classList.remove('alvo');mover(ev.dataTransfer.getData('text/plain'),et)};
   const max=limite[et]||40;
   for(const r of lista.slice(0,max)){
    const c=e('article','','kcard');c.draggable=true;
    c.ondragstart=ev=>{ev.dataTransfer.setData('text/plain',r.id);c.classList.add('arrastando')};
    c.ondragend=()=>c.classList.remove('arrastando');
    c.append(e('strong',r.nome||'Sem nome'));
    if(r.empreendimento)c.append(e('small',r.empreendimento));
    const meta=e('div','','kmeta');
    meta.append(e('span',r.origem||'—'),e('span',atras(r.ultima_interacao_em||r.criado_em)));
    c.append(meta);
    if(r.corretor)c.append(e('small','Corretor: '+r.corretor));
    if(r.proximo_contato_em)c.append(e('small','Retorno: '+quando(r.proximo_contato_em)));
    if(!r.consentimento)c.append(e('span','Sem autorização de contato','tag tag-alerta'));
    if(sit(r)){c.style.borderLeft='4px solid #d97706';c.append(e('span',(KM[sit(r).r]||'Precisa de ação')+' · '+sit(r).d+' d','tag tag-alerta'))}
    c.onclick=()=>detalhe(r);
    body.append(c);
   }
   if(lista.length>max)body.append(button('Ver mais '+(lista.length-max),()=>{limite[et]=max+40;desenhar()},'sec'));
   col.append(body);board.append(col);
  }
  board.style.gridTemplateColumns=larg.join(' ');for(const c of board.querySelectorAll('.kcol'))c.querySelector('.kbody').scrollTop=rol[c.dataset.etapa]||0;
 }
 function detalhe(r){fichaCliente(r.id,()=>carregar(true))}
 busca.oninput=desenhar;origem.onchange=situ.onchange=desenhar;
 await carregar();autoAtualizar(p,()=>carregar(true));
}

// ===== V236: botão Central IA (prévia no ChatGPT), só para o administrador da plataforma =====
function menuCentralIA(){
 setTimeout(()=>{
  const atual=$('ci360CentralIaMenu');if(!(authorized&&CARGO==='administrador'&&ADMIN_PLATAFORMA)){atual?.remove();return}
  if(atual)return;const linha=document.querySelector('#cedroNavegacao #menuFav')?.parentElement;if(!linha)return;
  const b=button('Central IA',()=>window.open('https://cedroipe360-central-ia-previa.thrivingwood64.chatgpt.site/','_blank','noopener,noreferrer'));b.id='ci360CentralIaMenu';b.style.gridColumn='1 / -1';linha.append(b);
 },0);
}

// ===== V233: visita, proposta e venda do cliente =====
const reais=v=>v==null?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const diaBR=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const VISITA_TXT={agendado:'Marcada',concluido:'Realizada',cancelado:'Cancelada','cancelado: não compareceu':'Não compareceu'};
const NEGOCIO_TXT={aberta:'Em aberto',ganha:'Vendido',perdida:'Não fechou'};
const paraLocal=t=>{const z=new Date(t);return new Date(z-z.getTimezoneOffset()*60000).toISOString().slice(0,16)};
async function processoDaFicha(host,id,feito){
 const {data:r,error}=await db.rpc('ci360_lead_processo',{p_empresa:T,p_lead:id});if(!host.isConnected)return;host.replaceChildren();
 const x=e('details'),sm=e('summary','Visita, proposta e venda');x.open=true;x.style.cssText='border-top:1px solid #dce4eb;padding:10px 0;margin-top:10px';sm.style.cssText='cursor:pointer;font-weight:700;margin-bottom:10px';x.append(sm);host.append(x);
 if(error){x.append(e('p','Não foi possível abrir: '+error.message));return}
 const er=e('p','','notice');er.hidden=true;er.setAttribute('role','alert');
 const fazer=async(fn,args,t,bt)=>{if(bt)bt.disabled=true;const q=await db.rpc(fn,{p_empresa:T,p_lead:id,...args});if(bt)bt.disabled=false;if(q.error){er.textContent='Não foi salvo: '+q.error.message;er.hidden=false;er.scrollIntoView({block:'nearest'});return}feito(t)};
 const caixa=t=>{const c=e('div');c.style.cssText='border:1px solid #dce4eb;border-radius:10px;padding:12px;margin:0 0 10px';c.append(e('b',t));x.append(c);return c},num=(v)=>{const i=e('input');i.type='number';i.min='1';i.step='0.01';i.inputMode='decimal';i.value=v??'';i.required=true;return i};
 const imovel=v=>{const i=select([['','Não informar'],...r.imoveis.map(m=>[m.id,m.t])]);i.value=v||'';return i};
 const aberta=r.negocios.find(n=>n.status==='aberta'),fechado=r.negocios.find(n=>n.status==='ganha'),encerrado=['Ganho','Perdido','Descartado','Concluído'].includes(r.status),marcada=r.visitas.find(v=>v.status==='agendado');
 x.append(er);const area1=e('div');
 const abrirForm=f=>{area1.replaceChildren(f);f.querySelector('input,select,textarea')?.focus()};
 // visita
 const c1=caixa('Visita');if(!r.visitas.length)c1.append(e('p','Nenhuma visita marcada.','muted'));
 for(const v of r.visitas){const l=e('p',quando(v.inicio)+(v.local?' · '+v.local:'')+' · '+(VISITA_TXT[v.status]||v.status));l.style.margin='8px 0 4px';c1.append(l);if(v.obs)c1.append(e('small',v.obs,'muted'));
  if(v.status==='agendado'){const a=e('div','','actions');a.style.marginTop='4px';a.append(button('Realizada',()=>fazer('ci360_visita_baixa',{p_id:v.id,p_resultado:'concluido'},'Visita realizada.'),'ok'),button('Não compareceu',()=>fazer('ci360_visita_baixa',{p_id:v.id,p_resultado:'cancelado: não compareceu'},'Registrado: não compareceu.'),'sec'),button('Remarcar',()=>formVisita(v),'sec'),button('Cancelar visita',()=>{if(confirm('Cancelar esta visita?'))fazer('ci360_visita_baixa',{p_id:v.id,p_resultado:'cancelado'},'Visita cancelada.')},'sec'));c1.append(a)}}
 function formVisita(v){const f=e('form','','panel'),d=e('input'),lo=e('input'),ob=e('input');d.type='datetime-local';d.required=true;if(v)d.value=paraLocal(v.inicio);lo.value=v?.local||'';lo.maxLength=300;lo.placeholder='Ex.: stand de vendas';ob.value=v?.obs||'';ob.maxLength=1000;ob.placeholder='Opcional';
  f.append(e('h4',v?'Remarcar visita':'Marcar visita'));field(f,'Dia e hora',d);field(f,'Local',lo);field(f,'Observação',ob);const ok=e('button','Salvar visita'),a=e('div','','actions');a.append(ok,button('Fechar',()=>area1.replaceChildren(),'sec'));f.append(a);f.onsubmit=ev=>{ev.preventDefault();fazer('ci360_visita_salvar',{p_id:v?.id||null,p_inicio:new Date(d.value).toISOString(),p_local:lo.value,p_obs:ob.value},'Visita marcada para '+quando(new Date(d.value).toISOString())+'.',ok)};abrirForm(f)}
 // proposta e venda
 const c2=caixa('Proposta e venda');if(!r.negocios.length)c2.append(e('p','Nenhuma proposta registrada.','muted'));
 for(const n of r.negocios){const l=e('p',NEGOCIO_TXT[n.status]+': '+(n.status==='ganha'?reais(n.fechado)+' em '+quando(n.encerrada_em).split(',')[0]:n.status==='perdida'?(n.motivo||'sem motivo'):reais(n.proposto)+(n.previsao?' · fechar até '+diaBR(n.previsao):'')));l.style.margin='8px 0 2px';c2.append(l);if(n.imovel||n.obs)c2.append(e('small',[n.imovel,n.obs].filter(Boolean).join(' · '),'muted'))}
 function formProposta(){const f=e('form','','panel'),im=imovel(aberta?.imovel_id),v=num(aberta?.proposto),d=e('input'),ob=e('input');d.type='date';d.value=aberta?.previsao||'';ob.value=aberta?.obs||'';ob.maxLength=500;ob.placeholder='Opcional';f.append(e('h4',aberta?'Alterar proposta':'Registrar proposta'));field(f,'Imóvel',im);field(f,'Valor da proposta (R$)',v);field(f,'Previsão de fechar',d);field(f,'Próximo passo',ob);
  const ok=e('button','Salvar proposta'),a=e('div','','actions');a.append(ok,button('Fechar',()=>area1.replaceChildren(),'sec'));f.append(a);f.onsubmit=ev=>{ev.preventDefault();fazer('ci360_proposta_salvar',{p_imovel:im.value||null,p_valor:Number(v.value),p_previsao:d.value||null,p_obs:ob.value},'Proposta de '+reais(v.value)+' salva.',ok)};abrirForm(f)}
 function formVenda(){const f=e('form','','panel'),im=imovel(aberta?.imovel_id),v=num(aberta?.proposto),d=e('input');d.type='date';d.required=true;d.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});d.max=d.value;f.append(e('h4','Registrar venda'));field(f,'Imóvel vendido',im);field(f,'Valor da venda (R$)',v);field(f,'Data da venda',d);
  const ok=e('button','Confirmar venda'),a=e('div','','actions');ok.classList.add('btn-ok');a.append(ok,button('Fechar',()=>area1.replaceChildren(),'sec'));f.append(a);f.onsubmit=ev=>{ev.preventDefault();fazer('ci360_negocio_encerrar',{p_vendeu:true,p_imovel:im.value||null,p_valor:Number(v.value),p_data:d.value,p_motivo:null},'Venda de '+reais(v.value)+' registrada.',ok)};abrirForm(f)}
 function formPerda(){const f=e('form','','panel'),m=select([['','Escolha o motivo'],...['Crédito negado','Achou caro','Comprou outro imóvel','Desistiu da compra','Não respondeu mais','Localização','Outro'].map(z=>[z,z])]),o=e('input');m.required=true;o.maxLength=200;o.placeholder='Opcional';f.append(e('h4','Não fechou'));field(f,'Motivo',m);field(f,'Detalhe',o);
  const ok=e('button','Salvar'),a=e('div','','actions');a.append(ok,button('Fechar',()=>area1.replaceChildren(),'sec'));f.append(a);f.onsubmit=ev=>{ev.preventDefault();fazer('ci360_negocio_encerrar',{p_vendeu:false,p_imovel:null,p_valor:null,p_data:null,p_motivo:m.value+(o.value.trim()?': '+o.value.trim():'')},'Registrado: não fechou.',ok)};abrirForm(f)}
 const a=e('div','','actions');
 if(!encerrado){if(!marcada)a.append(button('Marcar visita',()=>formVisita(null)));a.append(button(aberta?'Alterar proposta':'Registrar proposta',formProposta))}
 if(!fechado&&!['Perdido','Descartado'].includes(r.status))a.append(button('Registrar venda',formVenda,'ok'));
 if(!encerrado||(r.status==='Perdido'&&!r.negocios.some(n=>n.status==='perdida')))a.append(button('Não fechou',formPerda,'sec'));
 if(r.gestor&&!aberta&&r.negocios.some(n=>n.status!=='aberta')&&['Ganho','Perdido'].includes(r.status))a.append(button('Desfazer fechamento',()=>{if(confirm('Desfazer este fechamento? A negociação volta a ficar aberta.'))fazer('ci360_negocio_reabrir',{},'Fechamento desfeito.')},'sec'));
 x.append(a,area1);
}
async function visitasTela(){
 const p=panel('Visitas de '+EMPRESA),bar=e('div','','actions'),f=select([['prox','Próximas'],['atras','Passaram e faltam baixa'],['feitas','Realizadas'],['todas','Todas']]),host=e('div');f.style.width='auto';f.setAttribute('aria-label','Quais visitas');p.append(e('p','Marque uma visita na ficha do cliente, no Funil.','muted'),bar,host);bar.append(f);let rows=[],antes='';host.append(e('p','Carregando...'));
 const des=()=>{const h=Date.now(),passou=v=>new Date(v.inicio)<h,q={prox:v=>v.status==='agendado'&&!passou(v),atras:v=>v.status==='agendado'&&passou(v),feitas:v=>v.status==='concluido',todas:()=>true},vis=rows.filter(q[f.value]);if(['feitas','todas'].includes(f.value))vis.reverse();$('indicadores').replaceChildren();metric('Próximas',rows.filter(q.prox).length);metric('Faltam baixa',rows.filter(q.atras).length);metric('Realizadas',rows.filter(q.feitas).length);host.replaceChildren();
  if(!vis.length){host.append(e('p','Nenhuma visita aqui.'));return}
  tabelaUsuarios(host,['Quando','Cliente','WhatsApp','Local','Responsável','Situação',''],vis.map(v=>{const a=e('td');a.append(button('Abrir ficha',()=>fichaCliente(v.lead_id,()=>car(true)),'sec'));return [quando(v.inicio),v.nome,v.telefone?foneTela(v.telefone):'',v.lugar||v.empreendimento||'',v.responsavel||'',v.status==='agendado'&&passou(v)?'Falta baixa':VISITA_TXT[v.status]||v.status,a]}))};
 const car=async quieto=>{const {data,error}=await db.rpc('ci360_visitas_listar',{p_empresa:T});if(!host.isConnected)return;if(error){if(!quieto)host.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}const j=JSON.stringify(data);if(quieto===true&&j===antes)return;antes=j;rows=data||[];des()};
 f.onchange=des;await car();autoAtualizar(p,()=>car(true));
}
async function negociosTela(){
 const vendas=tab==='Fechamentos',p=panel((vendas?'Fechamentos':'Propostas em aberto')+' de '+EMPRESA),host=e('div');p.append(e('p',vendas?'Vendas e negociações que não fecharam.':'Registre a proposta na ficha do cliente, no Funil.','muted'),host);host.append(e('p','Carregando...'));let antes='';
 const car=async quieto=>{const {data,error}=await db.rpc('ci360_negocios_listar',{p_empresa:T});if(!host.isConnected)return;if(error){if(!quieto)host.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}const j=JSON.stringify(data);if(quieto===true&&j===antes)return;antes=j;const rows=data||[],ab=rows.filter(n=>n.status==='aberta'),ga=rows.filter(n=>n.status==='ganha'),soma=(l,k)=>l.reduce((t,n)=>t+Number(n[k]||0),0),vis=vendas?rows.filter(n=>n.status!=='aberta'):ab;
  $('indicadores').replaceChildren();metric('Propostas abertas',ab.length);metric('Valor em proposta',reais(soma(ab,'proposto')));metric('Vendas',ga.length);metric('Total vendido',reais(soma(ga,'fechado')));host.replaceChildren();
  if(!vis.length){host.append(e('p',vendas?'Nenhum fechamento registrado ainda.':'Nenhuma proposta em aberto.'));return}
  tabelaUsuarios(host,['Cliente','Imóvel','Corretor',vendas?'Resultado':'Valor',vendas?'Valor ou motivo':'Previsão','Data',''],vis.map(n=>{const a=e('td');a.append(button('Abrir ficha',()=>fichaCliente(n.lead_id,()=>car(true)),'sec'));return [n.nome,n.imovel||'',n.corretor||'',vendas?NEGOCIO_TXT[n.status]:reais(n.proposto),vendas?(n.status==='ganha'?reais(n.fechado):n.motivo||''):diaBR(n.previsao),quando(n.encerrada_em||n.criado_em).split(',')[0],a]}))};
 await car();autoAtualizar(p,()=>car(true));
}

// ===== V232: histórico das conversas do cliente =====
const QUEM_FALA={cliente:'Cliente',iris:'Iris',campanha:'Campanha',automatico:'Resposta automática'};
function desenharConversa(host,linhas,altura){
 const box=e('div');box.style.cssText='display:flex;flex-direction:column;gap:8px;background:#eef3f7;border-radius:10px;padding:12px;overflow-y:auto;max-height:'+altura;box.tabIndex=0;box.setAttribute('role','log');box.setAttribute('aria-label','Mensagens da conversa');let dia='';
 for(const m of linhas){
  const dt=new Date(m.em),dd=dt.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});if(dd!==dia){dia=dd;const x=e('small',dd);x.style.cssText='align-self:center;background:#fff;border-radius:20px;padding:3px 12px;color:#5b7083';box.append(x)}
  const b=e('div'),meu=m.de!=='cliente',t=e('div',m.texto),q=e('small',QUEM_FALA[m.de]+' · '+m.canal+' · '+dt.toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}));
  b.style.cssText='max-width:82%;padding:8px 12px;border-radius:10px;align-self:'+(meu?'flex-end;background:#dcf3e6':'flex-start;background:#fff');t.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';q.style.color='#5b7083';b.append(t,q);box.append(b);
 }
 host.append(box);requestAnimationFrame(()=>{box.scrollTop=box.scrollHeight});
}
async function conversaDaFicha(host,id){
 const {data,error}=await db.rpc('ci360_conversa_ver',{p_empresa:T,p_lead:id});if(!host.isConnected)return;
 const x=e('details'),sm=e('summary','Conversa ('+(data?.total||0)+' mensagens)');x.style.cssText='border-top:1px solid #dce4eb;padding:10px 0;margin-top:10px';sm.style.cssText='cursor:pointer;font-weight:700;margin-bottom:10px';x.open=!!data?.total;x.append(sm);host.append(x);
 if(error)x.append(e('p','Não foi possível abrir a conversa: '+error.message));else if(!data.total)x.append(e('p','Nenhuma conversa guardada com este cliente.','muted'));else desenharConversa(x,data.linhas,'320px');
}
async function conversasTela(){
 const p=panel('Conversas de '+EMPRESA);p.append(e('p','O que os clientes falaram com a Iris no WhatsApp, no chat do site e nas redes. O que o corretor escreve pelo celular não aparece aqui.','muted'));
 const bar=e('div','','actions'),busca=e('input'),host=e('div');busca.placeholder='Buscar nome ou telefone';busca.style.maxWidth='300px';bar.append(busca);p.append(bar,host);host.append(e('p','Carregando conversas...'));let rows=null,antes='';
 const desenhar=()=>{
  const t=busca.value.toLowerCase().trim(),vis=rows.filter(r=>!t||[r.nome,r.telefone].join(' ').toLowerCase().includes(t));host.replaceChildren();
  $('indicadores').replaceChildren();metric('Clientes com conversa',rows.length);metric('Conversaram nos últimos 7 dias',rows.filter(r=>Date.now()-new Date(r.em)<7*864e5).length);metric('Com corretor atendendo',rows.filter(r=>r.modo==='HUMANO').length);
  if(!vis.length){host.append(e('p',t?'Ninguém encontrado com essa busca.':'Nenhuma conversa guardada ainda.'));return}
  tabelaUsuarios(host,['Cliente','WhatsApp','Última mensagem','Quando','Mensagens','Quem atende',''],vis.map(r=>{const a=e('td'),x=e('div','','actions');x.style.marginTop='0';x.append(button('Ver conversa',()=>abrir(r),'ok'),button('Abrir ficha',()=>fichaCliente(r.id,()=>carregar(true)),'sec'));a.append(x);
   return [r.nome,r.telefone?foneTela(r.telefone):'',QUEM_FALA[r.de]+': '+r.texto,quando(r.em)+' · '+r.canal,String(r.total),r.modo==='HUMANO'?(r.corretor||'Corretor'):'Iris',a]}));
 };
 async function abrir(r){
  const d=e('dialog','','kdlg'),c=e('div');d.style.width='min(720px,94vw)';d.append(e('h3','Conversa com '+r.nome),c);c.append(e('p','Abrindo...'));const ac=e('div','','actions');ac.append(button('Abrir ficha',()=>{d.close();fichaCliente(r.id,()=>carregar(true))}),button('Fechar',()=>d.close(),'sec'));d.append(ac);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  const {data,error}=await db.rpc('ci360_conversa_ver',{p_empresa:T,p_lead:r.id});c.replaceChildren();if(error){c.append(e('p','Não foi possível abrir: '+error.message));return}
  if(data.total>data.linhas.length)c.append(e('p','Mostrando as últimas '+data.linhas.length+' de '+data.total+' mensagens.','muted'));desenharConversa(c,data.linhas,'60vh');
 }
 async function carregar(quieto){
  const {data,error}=await db.rpc('ci360_conversas_listar',{p_empresa:T});if(!host.isConnected)return;
  if(error){if(!quieto)host.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}
  const j=JSON.stringify(data||[]);if(quieto===true&&j===antes)return;antes=j;rows=data||[];desenhar();
 }
 busca.oninput=()=>{if(rows)desenhar()};
 await carregar();autoAtualizar(p,()=>carregar(true));
}

// ===== V229: cadastro, ficha do cliente e corretor ocupado (sempre dentro da empresa aberta) =====
const OCUPADO_TXT={ocupado:'Ocupado','limite do dia':'Chegou no limite do dia','atendimentos cheios':'Atendimentos cheios'};
const situacaoCorretor=c=>!c.recebe?'Fora do rodízio':c.motivo?OCUPADO_TXT[c.motivo]+(c.motivo==='ocupado'&&c.ocupado_ate?' até '+quando(c.ocupado_ate):''):'Livre';
function perguntarOcupado(nome,fazer){
 const d=e('dialog','','kdlg'),acts=e('div','','actions');d.append(e('h3',nome?nome+' está ocupado':'Ficar ocupado'),e('p','Os próximos clientes vão para outro corretor livre da empresa. Os que chegaram nas últimas 24 horas e ninguém assumiu também passam.'));
 for(const [t,m] of [['30 minutos',30],['1 hora',60],['3 horas',180],['Até eu mudar',null]])acts.append(button(t,()=>{d.close();fazer(m)}));
 acts.append(button('Cancelar',()=>d.close(),'sec'));d.append(acts);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
async function mudarOcupado(codigo,ocupado,minutos,depois){
 const {data,error}=await db.rpc('ci360_corretor_ocupado',{p_empresa:T,p_codigo:codigo,p_ocupado:ocupado,p_minutos:minutos});
 if(error){aviso('Não foi alterado: '+error.message);return}
 const n=data?.movidos||0;aviso(ocupado?'Marcado como ocupado.'+(n?' '+n+' cliente(s) passaram para outro corretor.':''):'Livre para receber clientes.'+(n?' '+n+' cliente(s) que esperavam foram distribuídos.':''));depois();
}
async function minhaDisponibilidade(host){
 const {data}=await db.rpc('ci360_rodizio_painel',{p_empresa:T});if(!host.isConnected||!data?.meu)return;
 const eu=(data.corretores||[]).find(c=>c.codigo===data.meu);if(!eu||!eu.recebe)return;
 const de=()=>minhaDisponibilidade(host),l=e('div','','actions');l.style.cssText='margin:0 0 10px;align-items:center';l.append(e('span','Você no rodízio: '),tdTagSpan(situacaoCorretor(eu),!eu.motivo),
  eu.motivo==='ocupado'?button('Estou livre',()=>mudarOcupado(null,false,null,de),'ok'):button('Estou ocupado',()=>perguntarOcupado('',m=>mudarOcupado(null,true,m,de)),'sec'));
 host.replaceChildren(l);
}
const tdTagSpan=(t,ok)=>{const x=e('span',t,'tag');x.style.cssText=ok?'background:#e3f5ea;color:#17653b':'background:#fff0d6;color:#8a5200';return x};
async function rodizioEquipe(antes){
 const p=e('section','','panel');antes.after(p);p.append(e('h3','Quem está livre agora em '+EMPRESA),e('p','A Iris atende e filtra primeiro. Quando o cliente precisa de uma pessoa, vai para um corretor livre desta empresa. Se ele estiver ocupado, vai para outro.','muted'));
 const host=e('div');p.append(host);
 const carregar=async()=>{
  const {data,error}=await db.rpc('ci360_rodizio_painel',{p_empresa:T});if(!host.isConnected)return;host.replaceChildren();
  if(error){host.append(e('p','Não foi possível carregar: '+error.message));return}
  const cs=data.corretores||[],livres=cs.filter(c=>c.recebe&&!c.motivo);
  if(data.espera)host.append(e('p',data.espera+' cliente(s) esperando um corretor ficar livre.','notice'));
  if(!livres.length)host.append(e('p','Nenhum corretor livre agora. Os clientes esperam e entram assim que alguém ficar livre.','notice'));
  else if(livres.length===1)host.append(e('p','Só '+livres[0].nome+' está livre. Para o cliente passar para outro, coloque mais um corretor no rodízio.','notice'));
  tabelaUsuarios(host,['Corretor','Situação','Recebeu hoje','Atendendo','Esperando ele assumir','Limite por dia','Máximo ao mesmo tempo',''],cs.map(c=>{const a=e('td'),x=e('div','','actions'),st=e('td');st.append(tdTagSpan(situacaoCorretor(c),c.recebe&&!c.motivo));x.style.marginTop='0';
   if(c.recebe)x.append(c.motivo==='ocupado'?button('Marcar livre',()=>mudarOcupado(c.codigo,false,null,carregar),'ok'):button('Marcar ocupado',()=>perguntarOcupado(c.nome,m=>mudarOcupado(c.codigo,true,m,carregar)),'sec'));
   if(data.gestor)x.append(button('Limites',()=>limites(c),'sec'));a.append(x);
   return [c.nome,st,String(c.hoje),String(c.atendendo),String(c.aguardando),c.limite_dia?String(c.limite_dia):'Sem limite',c.max?String(c.max):'Sem limite',a]}));
 };
 function limites(c){
  const d=e('dialog','','kdlg'),f=e('form'),n=v=>{const i=e('input');i.type='number';i.min='1';i.max='200';i.value=v||'';i.placeholder='Sem limite';return i},a=n(c.limite_dia),b=n(c.max);
  d.append(e('h3','Limites de '+c.nome),f);field(f,'Quantos clientes por dia',a);field(f,'Quantos atendendo ao mesmo tempo',b);f.append(e('p','Quando chega no limite, o próximo cliente vai para outro corretor. Deixe vazio para não ter limite.','muted'));
  const ok=e('button','Salvar limites'),ac=e('div','','actions');ac.append(ok,button('Cancelar',()=>d.close(),'sec'));f.append(ac);
  f.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;const {error}=await db.rpc('ci360_corretor_limites',{p_empresa:T,p_codigo:c.codigo,p_limite_dia:a.value?Number(a.value):null,p_max:b.value?Number(b.value):null});ok.disabled=false;if(error){alert('Não foi salvo: '+error.message);return}d.close();aviso('Limites salvos.');carregar()};
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 }
 await carregar();autoAtualizar(p,carregar);
}
function campoEmpreendimento(v){
 const i=e('input'),dl=e('datalist');i.value=v||'';i.maxLength=160;i.placeholder='Comece a digitar';dl.id='lista-emp-'+Math.random().toString(36).slice(2);
 for(const t of [...new Set((typeof catalog!=='undefined'?catalog:[]).map(x=>x.titulo||x.nome).filter(Boolean))].sort())dl.append(new Option(t,t));i.setAttribute('list',dl.id);document.body.append(dl);return [i,dl];
}
async function cadastrarLead(depois){
 const {data:rod,error:er}=await db.rpc('ci360_rodizio_painel',{p_empresa:T});if(er){aviso('Não foi possível abrir o cadastro: '+er.message);return}
 const d=e('dialog','','kdlg'),f=e('form'),msg=e('p','','notice');msg.hidden=true;msg.setAttribute('role','alert');d.append(e('h3','Cadastrar lead · '+EMPRESA),f);
 const nome=e('input'),tel=e('input'),[emp,dl]=campoEmpreendimento(''),ori=select([['','Escolha'],...['Indicação','Telefone','Plantão','WhatsApp','Portal','Evento','Outro'].map(x=>[x,x])]),obs=e('textarea'),aut=e('input'),lab=e('label','','field');
 nome.required=tel.required=ori.required=true;nome.maxLength=120;tel.inputMode='tel';tel.placeholder='(11) 99999-9999';obs.rows=3;obs.maxLength=1500;obs.placeholder='Opcional';
 field(f,'Nome',nome);field(f,'WhatsApp com DDD',tel);field(f,'Empreendimento de interesse',emp);field(f,'De onde veio',ori);
 let quem=null;if(rod.gestor){quem=select([['rodizio','Rodízio: o próximo corretor livre'],['iris','Ninguém ainda: a Iris atende primeiro'],...(rod.corretores||[]).map(c=>[c.codigo,c.nome+(c.motivo?' ('+OCUPADO_TXT[c.motivo].toLowerCase()+')':'')])]);field(f,'Quem atende',quem)}
 field(f,'Anotação',obs);aut.type='checkbox';aut.style.width='auto';lab.style.cssText='display:flex;gap:8px;align-items:center';lab.append(aut,e('span','A pessoa autorizou contato pelo WhatsApp'));
 const ok=e('button','Cadastrar'),ac=e('div','','actions');ok.classList.add('btn-ok');ac.append(ok,button('Cancelar',()=>d.close(),'sec'));f.append(lab,msg,ac);
 f.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;msg.hidden=true;const {data,error}=await db.rpc('ci360_lead_cadastrar',{p_empresa:T,p_nome:nome.value,p_telefone:tel.value,p_empreendimento:emp.value,p_origem:ori.value,p_observacao:obs.value,p_autorizou:aut.checked,p_destino:quem?quem.value:null});ok.disabled=false;
  if(error){msg.textContent=error.message;msg.hidden=false;return}d.close();depois();
  if(data.ja_existia){aviso('Este WhatsApp já estava cadastrado. Abri a ficha dele.');fichaCliente(data.id,depois)}
  else aviso(nome.value.trim()+' foi cadastrado.'+(data.corretor?' Corretor: '+data.corretor+'.':quem?.value==='rodizio'?(aut.checked?' Nenhum corretor livre agora: ficou na espera.':' Ficou sem corretor: ninguém livre agora e a pessoa não autorizou contato.'):' Sem corretor por enquanto.'))};
 d.onclose=()=>{d.remove();dl.remove()};document.body.append(d);d.showModal();nome.focus();
}
async function fichaCliente(id,depois=()=>{}){
 const d=e('dialog','','kdlg');d.style.width='min(720px,94vw)';d.append(e('p','Abrindo a ficha...'));d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 const msg=e('p','','notice');msg.setAttribute('role','status');
 const fazer=async(fn,args,texto)=>{const {data,error}=await db.rpc(fn,{p_empresa:T,p_lead:id,...args});await carregar();msg.textContent=error?'Não foi feito: '+error.message:(typeof texto==='function'?texto(data):texto);msg.hidden=false;if(!error)depois();return !error};
 async function carregar(){
  const {data:r,error}=await db.rpc('ci360_lead_ficha',{p_empresa:T,p_lead:id});d.replaceChildren();
  if(error||!r){d.append(e('p','Não foi possível abrir: '+(error?.message||'cliente não encontrado')),button('Fechar',()=>d.close(),'sec'));return}
  msg.hidden=true;const encerrado=['Ganho','Perdido','Descartado','Concluído'].includes(r.status);
  {const x=button('✕ Fechar',()=>d.close(),'sec');x.style.cssText='float:right;margin:0';d.append(x)}d.append(e('h3',r.nome||'Cliente'),msg);
  const g=e('div','','grid'),linha=(l,v)=>{if(v){const x=e('p');x.style.margin='0';x.append(e('b',l+': '),document.createTextNode(v));g.append(x)}};
  linha('WhatsApp',r.telefone?foneTela(r.telefone):'Não informado');linha('Perfil',r.triagem==='corretor'||r.perfil==='corretor'?'🤝 Corretor parceiro':r.perfil==='comprar'?'Quer comprar':r.perfil==='vender'?'Quer vender um imóvel':r.parece?'🏷️ Parece corretor (confirme)':'Ainda não informou');linha('Empreendimento',r.empreendimento);linha('Origem',r.origem);linha('Chegou em',quando(r.criado_em));linha('Última conversa',r.ultima?quando(r.ultima):'');linha('Valor',r.valor?Number(r.valor).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'');linha('Retorno',r.retorno?quando(r.retorno):'');
  linha('Corretor',r.corretor?r.corretor+(r.motivo?' ('+OCUPADO_TXT[r.motivo].toLowerCase()+')':''):(r.espera?'Esperando um corretor livre':'Nenhum ainda'));
  linha('Quem atende agora',r.modo==='HUMANO'?(r.atendente||'Corretor')+', desde '+quando(r.assumido_em):'Iris, até alguém assumir');d.append(g);
  if(r.mensagem){const x=e('p');x.append(e('b','Mensagem: '),document.createTextNode(r.mensagem));d.append(x)}
  if(!r.consentimento)d.append(e('p','Este cliente não autorizou contato. Fale só se ele procurar a empresa.','notice'));
  const a=e('div','','actions');
  if(!encerrado)a.append(r.modo==='HUMANO'?button('Devolver para a Iris',()=>fazer('ci360_lead_assumir',{p_assumir:false},'Devolvido para a Iris.'),'sec'):button('Assumir atendimento',()=>fazer('ci360_lead_assumir',{p_assumir:true},'Você assumiu este cliente.'),'ok'),button(r.corretor?'Passar para outro livre':'Mandar para um corretor livre',()=>fazer('ci360_lead_transferir',{p_destino:null},n=>'Passou para '+n+'.'),'sec'));
  if(['administrador','diretoria'].includes(CARGO)){const ehC=r.triagem==='corretor';a.append(button(ehC?'Voltar para clientes':'É corretor',async()=>{const {error}=await db.rpc('ci360_triagem_marcar',{p_empresa:T,p_ids:[id],p_tipo:ehC?'cliente':'corretor'});await carregar();msg.textContent=error?'Não foi feito: '+error.message:ehC?'Voltou para a lista de clientes.':'Marcado como corretor parceiro.';msg.hidden=false;if(!error)depois()},'sec'))}
  if(r.telefone){const zap=e('a','Abrir WhatsApp');zap.className='btn-link';zap.href='https://wa.me/'+String(r.telefone).replace(/\D/g,'').replace(/^(?!55)/,'55');zap.target='_blank';zap.rel='noopener';a.append(zap)}
  d.append(a);
  const cv=e('div');d.append(cv);conversaDaFicha(cv,id);const pv=e('div');d.append(pv);processoDaFicha(pv,id,async t=>{await carregar();msg.textContent=t;msg.hidden=false;depois()});
  const bloco=(t,aberto)=>{const x=e('details'),c=e('div');x.open=!!aberto;x.style.cssText='border-top:1px solid #dce4eb;padding:10px 0;margin-top:10px';const sm=e('summary',t);sm.style.cssText='cursor:pointer;font-weight:700';c.style.paddingTop='10px';x.append(sm,c);d.append(x);return c};
  const c1=bloco('Etapa e corretor',true),et=select(ETAPAS.map(x=>[x,x]));et.value=r.status;field(c1,'Etapa',et);c1.append(button('Salvar etapa',async()=>{const {error}=await db.rpc('ci360_funil_mover',{p_empresa:T,p_lead:id,p_status:et.value});await carregar();msg.textContent=error?'Não foi salvo: '+error.message:'Etapa salva.';msg.hidden=false;if(!error)depois()}));
  if(r.gestor&&(r.corretores||[]).length&&!encerrado){const co=select([['','Escolha o corretor'],...r.corretores.filter(x=>x.codigo!==r.corretor_codigo).map(x=>[x.codigo,x.nome+(x.motivo?' ('+OCUPADO_TXT[x.motivo].toLowerCase()+')':'')])]);const w=e('div');w.style.marginTop='12px';c1.append(w);field(w,'Trocar corretor',co);w.append(button('Trocar',()=>{if(co.value)fazer('ci360_lead_transferir',{p_destino:co.value},n=>'Agora está com '+n+'.')},'sec'))}
  const c2=bloco('Anotar e marcar retorno',true),tipo=select(['Anotação','WhatsApp','Ligação','Visita','E-mail','Proposta'].map(x=>[x,x])),tx=e('textarea');tx.rows=3;tx.maxLength=1500;tx.placeholder='O que foi conversado';field(c2,'Tipo',tipo);field(c2,'Anotação',tx);c2.append(button('Salvar anotação',()=>fazer('ci360_lead_anotar',{p_tipo:tipo.value,p_texto:tx.value},'Anotação salva.')));
  const dt=e('input');dt.type='datetime-local';if(r.retorno){const z=new Date(r.retorno);dt.value=new Date(z-z.getTimezoneOffset()*60000).toISOString().slice(0,16)}const w2=e('div'),ar=e('div','','actions');w2.style.marginTop='12px';c2.append(w2);field(w2,'Falar de novo em',dt);ar.append(button('Marcar retorno',()=>{if(dt.value)fazer('ci360_lead_retorno',{p_quando:new Date(dt.value).toISOString()},'Retorno marcado.')},'sec'));if(r.retorno)ar.append(button('Tirar retorno',()=>fazer('ci360_lead_retorno',{p_quando:null},'Retorno retirado.'),'sec'));w2.append(ar);
  const c3=bloco('Corrigir cadastro'),f=e('form'),n=e('input'),t=e('input'),[em,dl]=campoEmpreendimento(r.empreendimento),v=e('input'),par=e('input'),lb=e('label','','field');n.value=r.nome||'';n.required=true;n.maxLength=120;t.value=r.telefone?foneTela(r.telefone):'';t.inputMode='tel';v.type='number';v.min='0';v.step='0.01';v.value=r.valor||'';c3.append(dl);
  field(f,'Nome',n);field(f,'WhatsApp com DDD',t);field(f,'Empreendimento',em);field(f,'Valor do interesse (R$)',v);if(r.consentimento){par.type='checkbox';par.style.width='auto';lb.style.cssText='display:flex;gap:8px;align-items:center';lb.append(par,e('span','O cliente pediu para não receber mais contato'));f.append(lb)}
  f.append(e('button','Salvar cadastro'));f.onsubmit=ev=>{ev.preventDefault();fazer('ci360_lead_editar',{p_nome:n.value,p_telefone:t.value,p_empreendimento:em.value,p_valor:v.value?Number(v.value):null,p_parar_contato:par.checked},'Cadastro salvo.')};c3.append(f);
  const c4=bloco('Histórico ('+(r.historico||[]).length+')');if(!(r.historico||[]).length)c4.append(e('p','Nada registrado ainda.','muted'));for(const h of r.historico||[]){const x=e('p');x.style.margin='0 0 8px';x.append(e('b',h.tipo+': '),document.createTextNode(h.texto),e('br'),e('small',quando(h.em)+(h.quem?' · '+h.quem:' · automático'),'muted'));c4.append(x)}
  const fim=e('div','','actions');fim.append(button('Fechar',()=>d.close(),'sec'));d.append(fim);
 }
 await carregar();
}

// ===== V222: Contas DEMO para quem tem a permissão extra =====
// V227: os botões Exportar do painel gerencial não funcionavam porque esta função não existia
function exportCSV(linhas,nome){const c=v=>{let t=String(v??'');if(/^[=+@\t]/.test(t)||/^-(?![\d.,]+$)/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};const u=URL.createObjectURL(new Blob(['\ufeff'+linhas.map(l=>l.map(c).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=nome||'CI360.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
// V228: relatório completo com os 20 leads de demonstração, disponível em todos os sistemas (números fictícios, fora do banco)
const REL_DEMO_TAB='Relatório completo (demo)';
const REL_DEMO_VISTAS=['Resumo','Visão geral','Diretoria','Superintendência','Gerências','Corretores','Funil e conversões','Atendimento e SLA','Marketing e origens','Negociações e VGV','Agenda e visitas','Apoio a decisões','Exportação','Mapa inteligente','Vendas realizadas','Ranking regional','Ranking por filial','Ranking de corretores','Agenda','Resultados','Pendências'];
let relDemoDias=30,relDemoVista='Resumo';
if(!areas.executivo[2].split('|').includes(REL_DEMO_TAB))areas.executivo[2]+='|'+REL_DEMO_TAB;
function relatorioDemoTela(){
 const nav=e('div','','actions'),host=e('div'),botoes=new Map();nav.style.cssText='flex-wrap:wrap;margin:0 0 12px';nav.setAttribute('aria-label','Telas do relatório de demonstração');$('conteudo').append(nav,host);
 const ver=v=>{relDemoVista=v;for(const [n,b] of botoes){b.className=n===v?'':'secondary';b.style.cssText=n===v?'background:#16334e;color:#fff':'background:#fff;color:#16334e;border:1px solid #c9d6e2';b.setAttribute('aria-pressed',String(n===v))}host.replaceChildren();relatorioDemo(v,ver,host).catch(err=>aviso('Relatório indisponível: '+err.message))};
 for(const v of REL_DEMO_VISTAS){const b=button(v,()=>ver(v),'sec');botoes.set(v,b);nav.append(b)}
 ver(relDemoVista);
}
async function relatorioDemo(tab,irPara,destino){
 const ticket=seq,active=()=>ticket===seq&&area==='executivo',root=e('section','','rel3');destino.append(root);
 $('descricao').textContent='Inteligência comercial · '+tab;
 const style=e('style',`
 /* REL013_COMPACTO */
.rel3 .rhead{
 padding:8px 14px!important;
 min-height:40px!important;
 margin-bottom:8px!important;
 border-radius:8px!important;
}
.rel3 .rhead h2{
 font-size:17px!important;
 line-height:1.2!important;
}
.rel3 .rhead p{
 display:none!important;
}
.rel3 .rbadge{
 padding:4px 8px!important;
 font-size:11px!important;
}
body:has(.rel3) #descricao{
 display:none!important;
}
body:has(.rel3) h1{
 display:none!important;
}
.rel3{--rnavy:#162d43;--rteal:#168a80;--rblue:#3874bb;--rtext:#172e44;--rmuted:#62768a;--rline:#dde6ef;color:var(--rtext);font-size:14px;min-width:0}
 .rel3 *{box-sizing:border-box}.rel3 h2,.rel3 h3,.rel3 p{margin:0}.rel3 .rhead{display:flex;align-items:center;justify-content:space-between;gap:12px;background:linear-gradient(106deg,#142e45,#25516a);color:#fff;border-radius:14px;padding:22px 24px;margin-bottom:14px}.rel3 .rhead h2{font-size:24px;line-height:1.15;color:#fff;font-weight:780}.rel3 .rhead p{color:#d6e3ef;margin-top:6px;font-size:13px}.rel3 .rbadge{color:#d1f2e4;background:#ffffff18;border:1px solid #ffffff30;padding:8px 12px;border-radius:8px;font-weight:650;white-space:nowrap}.rel3 .rfilters{position:sticky;top:0;z-index:2;padding:14px 16px;background:white;border:1px solid var(--rline);border-radius:12px;box-shadow:0 3px 10px #142e4507;margin-bottom:15px}.rel3 .rgridfilters{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;align-items:end}.rel3 .rfield{min-width:0}.rel3 label{display:block;color:var(--rmuted);font-weight:700;font-size:12px;margin-bottom:5px}.rel3 select,.rel3 input{margin:0;width:100%;height:42px;border:1px solid #cad7e4;border-radius:8px;background:#f9fbfc;color:var(--rtext);font-size:14px;padding:8px}.rel3 .rfilters button{margin:0;height:42px;font-size:13px}.rel3 .rstatus{margin-top:9px;color:var(--rmuted);font-size:12px}.rel3 .rkpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:15px}.rel3 .rkpi{background:#fff;border:1px solid var(--rline);border-top:3px solid #42829c;border-radius:11px;padding:16px;min-width:0}.rel3 .rkpi:nth-child(3n+2){border-top-color:#168a80}.rel3 .rkpi:nth-child(3n){border-top-color:#b18c44}.rel3 .rkpi span{display:block;font-size:12px;font-weight:700;color:var(--rmuted)}.rel3 .rkpi strong{display:block;font-size:clamp(20px,1.65vw,27px);letter-spacing:-.7px;margin:6px 0 3px;font-weight:780;overflow-wrap:anywhere}.rel3 .rkpi small{display:block;font-size:12px;color:#526b82}.rel3 .rcards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 14px}.rel3 .rcard{min-width:0;background:#fff;border:1px solid var(--rline);border-radius:12px;padding:18px;box-shadow:0 2px 6px #142e4505;overflow:hidden}.rel3 .rcard.rwide{grid-column:1/-1}.rel3 .rcard h3{font-size:17px;letter-spacing:-.15px;font-weight:750;color:var(--rtext)}.rel3 .rsub{font-size:12px;color:var(--rmuted);margin:5px 0 16px}.rel3 .rhbars{display:grid;gap:13px}.rel3 .rhbar{display:grid;grid-template-columns:minmax(115px,1fr) minmax(65px,1.55fr) 38px;align-items:center;gap:10px;font-size:13px}.rel3 .rtrack{height:15px;border-radius:4px;background:#edf2f7;overflow:hidden}.rel3 .rfill{height:100%;border-radius:4px;background:#208c82}.rel3 .rbarbtn{border:0;padding:0;background:transparent;text-align:left;min-height:0;font-size:13px;font-weight:650;color:#244d6a;white-space:normal}.rel3 .rvscroll{overflow-x:auto;padding-bottom:3px}.rel3 .rvchart{min-width:340px;height:250px;display:grid;grid-template-columns:28px minmax(0,1fr);gap:8px}.rel3 .raxis{height:216px;display:flex;flex-direction:column;justify-content:space-between;color:var(--rmuted);font-size:11px;text-align:right}.rel3 .rplot{height:216px;position:relative;display:flex;align-items:flex-end;gap:10px;justify-content:space-around;background:repeating-linear-gradient(to top,#dce6ee 0,#dce6ee 1px,transparent 1px,transparent 25%);border-bottom:1px solid #b2c3d4;padding:0 8px}.rel3 .rvgroup{height:100%;flex:1;min-width:23px;max-width:60px;display:flex;align-items:flex-end;justify-content:center;gap:3px;position:relative}.rel3 .rvbar{width:37%;min-width:8px;background:#3578b9;border-radius:5px 5px 0 0;position:relative;min-height:0}.rel3 .rvbar.green{background:#16a18b}.rel3 .rvbar b{position:absolute;top:-19px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:700;color:var(--rtext)}.rel3 .rvlabel{position:absolute;top:calc(100% + 6px);font-size:11px;white-space:nowrap;color:#5c6f82}.rel3 .rlegend{display:flex;gap:14px;font-size:12px;color:var(--rmuted);margin-top:8px}.rel3 .rlegend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.rel3 .rdonut{display:flex;align-items:center;gap:20px;flex-wrap:wrap;justify-content:center}.rel3 .rdonutRing{width:152px;height:152px;border-radius:50%;position:relative;display:grid;place-items:center}.rel3 .rdonutHole{width:118px;height:118px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#172e44}.rel3 .rdonutHole strong{font-size:30px;letter-spacing:-1px}.rel3 .rdonutHole span{font-size:12px;color:var(--rmuted)}.rel3 .rlegendList{flex:1;min-width:125px;display:grid;gap:10px}.rel3 .rlegrow{display:flex;gap:8px;align-items:center;font-size:13px}.rel3 .rlegrow i{height:11px;width:11px;border-radius:3px}.rel3 .rlegrow b{margin-left:auto}.rel3 .rtablewrap{overflow:auto}.rel3 table{width:100%;min-width:480px;border-collapse:collapse;font-size:13px}.rel3 th{background:#f3f6f9!important;color:#4c657b!important;text-align:left;padding:10px!important;font-weight:750;white-space:nowrap;border-bottom:1px solid #dfe7ef}.rel3 td{padding:10px!important;border-bottom:1px solid #e6edf3;color:#233b51;vertical-align:middle}.rel3 tbody tr:hover{background:#f5fafb}.rel3 .rprior{display:grid;gap:10px}.rel3 .rprio{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;border-radius:9px;background:#f6f8fb;border-left:4px solid #b58936}.rel3 .rprio strong{display:block;font-size:14px}.rel3 .rprio small{display:block;font-size:12px;color:#61768b;margin-top:4px}.rel3 .rprio b{font-size:23px;color:#243d54}.rel3 .rfoot{color:var(--rmuted);font-size:12px;padding:8px 4px}.rel3 .rsection{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:15px 0 10px}.rel3 .rsection h3{font-size:17px}.rel3 .raction{display:flex;gap:8px;flex-wrap:wrap}.rel3 .raction button{font-size:13px;margin:0}.rel3 .rchip{display:inline-block;padding:4px 8px;border-radius:20px;background:#edf6f4;color:#176c61;font-size:11px;font-weight:700}.rel3 .rchip.warn{background:#fff4df;color:#93601c}.rel3 .rchip.red{background:#fbece9;color:#9e4539}.rel3 .rempty{padding:22px;text-align:center;color:#64788b;background:#f6f8fa;border-radius:8px;font-size:13px}.rel3 .rheading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.rel3 .rheading h3{margin:0}.rel3 .rheading button{font-size:12px;padding:6px 10px;margin:0}.rel3 .rdisclaimer{background:#fff5de;border:1px solid #edd8a8;color:#795820;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:13px}.rel3 .rline{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}.rel3 .rline strong{font-size:16px}.rel3 .rline small{color:var(--rmuted)}
 @media(max-width:1100px){.rel3 .rcards{grid-template-columns:1fr}.rel3 .rgridfilters{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:700px){.rel3 .rhead{padding:16px;align-items:flex-start;flex-direction:column}.rel3 .rhead h2{font-size:20px}.rel3 .rgridfilters{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .rkpis{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .rcard{padding:13px}.rel3 .rfilters{position:static}.rel3 .rvchart{min-width:310px}.rel3 .rhead .rbadge{white-space:normal}}
 @media print{body *{visibility:hidden!important}.rel3,.rel3 *{visibility:visible!important}.rel3{position:absolute;top:0;left:0;width:100%;background:white}.rel3 .rfilters,.rel3 button{display:none!important}.rel3 .rcards{grid-template-columns:1fr 1fr}.rel3 .rcard{break-inside:avoid}.rel3 .rkpis{grid-template-columns:repeat(3,1fr)}}
 `);style.textContent+=".rel3 .r4heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:3px 0 12px}.rel3 .r4heading h3{font-size:18px;font-weight:760}.rel3 .r4heading span{color:var(--rmuted);font-size:12px}.rel3 .r4cardaction{display:flex;justify-content:flex-end;border-top:1px solid #e8eef4;margin-top:16px;padding-top:12px}.rel3 .r4cardaction button,.rel3 .r4more button{margin:0;font-size:13px;font-weight:700;min-height:40px}.rel3 .r4more{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin:0 0 15px}.rel3 .r4tile{padding:14px;border:1px solid var(--rline);border-radius:10px;background:white;display:flex;flex-direction:column;gap:8px;min-width:0}.rel3 .r4tile h3{font-size:14px;color:var(--rtext)}.rel3 .r4tile strong{font-size:22px;line-height:1.15;overflow-wrap:anywhere;letter-spacing:-.5px}.rel3 .r4tile p{font-size:12px;color:var(--rmuted);flex:1}.rel3 .r4tile button{align-self:stretch}.rel3 .r4back{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;border:1px solid #c9e2dc;background:#eef7f5;border-radius:10px;margin:0 0 13px}.rel3 .r4back strong{font-size:15px}.rel3 .r4back button{margin:0;font-size:13px}.rel3 .r4moneyrow{display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;font-size:13px;margin-bottom:15px}.rel3 .r4moneyrow .rtrack{grid-column:1/-1;height:18px}.rel3 .r4moneyrow b{font-size:15px}.rel3 .r4summary .rcard{min-height:280px}.rel3 .r4summary .rcard.rwide{min-height:0}.rel3 .r4summary .rcards{align-items:stretch}.rel3 .r4summary .rcard{display:flex;flex-direction:column}.rel3 .r4summary .r4cardaction{margin-top:auto;padding-top:15px;border-top:0}.rel3 .r4summary .rvscroll{margin-bottom:5px}.rel3 .r4summary .rlegend{margin-bottom:15px}.rel3 .r4summary .rhbars{margin-bottom:10px}.rel3 .r4summary .r4cardaction button{width:100%}@media(max-width:700px){.rel3 .r4heading{align-items:flex-start;flex-direction:column}.rel3 .r4back{align-items:flex-start;flex-direction:column}.rel3 .r4more{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .r4tile{padding:10px}.rel3 .r4tile strong{font-size:18px}}";style.textContent+=".rel3 .rmap{display:grid;grid-template-columns:repeat(3,minmax(85px,1fr));grid-template-areas:'. north .' 'west center east' '. south .';gap:8px;align-items:stretch;margin:13px 0 8px;min-height:280px}.rel3 .rzone{min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;padding:11px;border:1px solid #a9c6cf;border-radius:12px;color:#12344a;box-shadow:0 2px 5px #1b3f4f0d;font-size:13px;margin:0;min-height:90px;transition:box-shadow .15s,transform .15s}.rel3 .rzone:hover,.rel3 .rzone:focus-visible{box-shadow:0 0 0 3px #1d6b98;transform:translateY(-1px)}.rel3 .rzone b{font-size:clamp(13px,1.4vw,20px);line-height:1.2;word-break:break-word;margin:3px 0}.rel3 .rzone small{font-size:11px;opacity:.85}.rel3 .rzone.active{outline:3px solid #224b6d;outline-offset:1px}.rel3 .rmapcenter{grid-area:center;border:1px dashed #9fb3c5;background:#f6f8fb;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;padding:10px;min-width:0;color:#24445c}.rel3 .rmapcenter strong{font-size:20px}.rel3 .rmapcenter small{font-size:11px}.rel3 .rmaphead{display:flex;justify-content:space-between;align-items:center;gap:9px}.rel3 .rmaphead select{max-width:170px}.rel3 .rmaplegend{display:flex;gap:6px;align-items:center;justify-content:center;font-size:11px;color:#61768b}.rel3 .rmaplegend i{width:13px;height:13px;border-radius:3px}.rel3 .rrankrow{display:grid;grid-template-columns:25px minmax(120px,1fr) minmax(80px,1.5fr) minmax(75px,auto);gap:10px;align-items:center;margin:12px 0;font-size:13px}.rel3 .rrankrow .rankpos{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:#eef3f8;font-weight:750}.rel3 .rrankrow:first-child .rankpos{background:#f8e7b7;color:#775a17}.rel3 .rrankrow b{text-align:right;white-space:nowrap;font-size:13px}.rel3 .rqual{font-weight:670;color:#287969}.rel3 .rqual.warn{color:#9b6828}.rel3 .rqual.bad{color:#a64c45}@media(max-width:700px){.rel3 .rmap{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}.rel3 .rzone{padding:7px;min-height:90px}.rel3 .rzone b{font-size:13px}.rel3 .rzone small{font-size:10px}.rel3 .rmapcenter{padding:6px}.rel3 .rmapcenter strong{font-size:15px}.rel3 .rrankrow{grid-template-columns:20px minmax(80px,1fr) minmax(35px,1fr) auto;gap:5px}.rel3 .rrankrow b{font-size:12px}}";style.textContent+=".rel3 .rgeoLayout{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(255px,1fr);gap:14px;margin-top:14px;min-height:510px}.rel3 .rgeoCanvas{height:510px;min-width:0;z-index:0;border:1px solid #d5e1e9;border-radius:14px;overflow:hidden;background:#e8eef0}.rel3 .rgeoAside{border:1px solid #dce6ed;border-radius:14px;padding:15px;background:#f8fafc;display:flex;flex-direction:column;gap:8px;overflow:auto;max-height:510px}.rel3 .rgeoTotal{background:#123f45;color:white;padding:16px;border-radius:11px;display:flex;flex-direction:column;gap:5px}.rel3 .rgeoTotal span,.rel3 .rgeoTotal small{font-size:12px;color:#d4e6e7}.rel3 .rgeoTotal strong{font-size:26px;letter-spacing:-.7px}.rel3 .rgeoAside h4{color:#355367;font-size:13px;margin:9px 0 3px}.rel3 .rgeoRegion,.rel3 .rgeoPlantao{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;width:100%;background:white;color:#233b51;border:1px solid #dce6ed;border-left:4px solid #bdcbd8;border-radius:8px;padding:10px;margin:0;font-size:12px}.rel3 .rgeoRegion small{display:block;color:#657a8a;font-size:11px}.rel3 .rgeoRegion strong{white-space:nowrap}.rel3 .rgeoNote{font-size:11px;color:#61768b;margin-top:10px}.rel3 .rgeoLegend{display:flex;flex-wrap:wrap;gap:15px;margin-top:12px;color:#40576b;font-size:12px}.rel3 .rgeoLegend i{display:inline-block;height:10px;width:10px;margin-right:5px;border-radius:50%}.rel3 .rgeoTooltip{font-size:11px;font-weight:700;color:#203c52;border:0;border-radius:6px;box-shadow:0 2px 8px #253c4f33}.rel3 .rgeoLoading{padding:20px;text-align:center}.rel3 .rgeoPopup p{margin:6px 0;font-size:12px}.rel3 .rgeoPopup strong{font-size:15px}.rel3 .rgeoPopup b{font-size:17px}.rel3 .rgeoPopup button{margin:8px 0 0}.rel3 .r4summary .rcard.rwide{min-height:0}.rel3 .rkpi{padding:19px;border-top:4px solid #168a80}.rel3 .rkpi strong{font-size:clamp(22px,2vw,32px)}.rel3 .r4moneyrow .rtrack{height:24px}.rel3 .r4moneyrow b{font-size:17px}.rel3 .rrankrow .rtrack{height:20px}.rel3 table td:last-child{font-weight:700;font-variant-numeric:tabular-nums}@media(max-width:900px){.rel3 .rgeoLayout{grid-template-columns:1fr}.rel3 .rgeoCanvas{height:430px}.rel3 .rgeoAside{max-height:none}}";style.textContent+=".rel3 .r8sheet .rsub{margin-bottom:10px}.rel3 .r8tools{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.rel3 .r8tools select{max-width:160px;height:34px;font-size:12px}.rel3 .r8tools button{padding:7px 10px;margin:0;font-size:12px;white-space:nowrap}.rel3 .r8scroll{overflow:auto;border:1px solid #ccd9e3;border-radius:7px;max-height:355px}.rel3 table.r8table{border-collapse:separate;border-spacing:0;min-width:480px;width:100%;font-size:12px;font-variant-numeric:tabular-nums;line-height:1.35}.rel3 .r8table th{position:sticky;top:0;z-index:1;background:#e7eef4!important;padding:0!important;border-bottom:1px solid #bdcfdc;border-right:1px solid #d1dde6}.rel3 .r8table th button{padding:9px 5px;margin:0;border:none;background:transparent;color:#365369;font-size:11px;white-space:nowrap;width:100%;text-align:right;font-weight:750}.rel3 .r8table th:first-child button{text-align:left}.rel3 .r8table td{border-right:1px solid #e0e8ed;border-bottom:1px solid #dfe7ee;padding:8px 5px!important;text-align:right;white-space:nowrap;color:#233b51}.rel3 .r8table td:first-child{text-align:left;white-space:normal;min-width:68px;font-weight:650}.rel3 .r8table tbody tr:nth-child(even){background:#f4f7fa}.rel3 .r8table tbody tr:hover{background:#e6f4f0}.rel3 .r8table td.r8vgv{font-weight:750;color:#136d61}.rel3 .r8table td.r8pending{color:#a0502f;font-weight:750}.rel3 .r8table .r8name{padding:0!important;margin:0;background:transparent;border:none;font-size:12px;font-weight:700;text-align:left;color:#1f536f;white-space:normal}.rel3 .r8table tfoot td{background:#16384a;color:white!important;font-weight:750;border-color:#294c5c}.rel3 .r8note{font-size:11px;color:#60778b;margin:8px 0 2px}.rel3 .r8sheet .r4cardaction{margin-top:auto}";root.append(style);
 const hero=e('div','','rhead'),title=e('div'),badge=e('span','Consultando…','rbadge');title.append(e('h2',tab==='Visão geral'?'Painel de inteligência gerencial':tab),e('p','CedroIpê 360 · Gestão comercial e desempenho'));hero.append(title,badge);root.append(hero);
 const filters=e('div','','rfilters'),filterGrid=e('div','','rgridfilters'),status=e('div','Consultando empresas…','rstatus');filters.append(filterGrid,status);root.append(filters);
 const opt=(v,n)=>new Option(n,v), emp=e('select'),periodo=e('select'),canal=e('select'),responsavel=e('select'),etapa=e('select'),regional=e('select'),filial=e('select');emp.add(opt(T,EMPRESA));for(const n of [7,30,90,365])periodo.add(opt(String(n),'Últimos '+n+' dias'));periodo.value=String(relDemoDias);
 function field3(label,el){const w=e('div','','rfield'),l=e('label',label);l.append(el);w.append(l);filterGrid.append(w)}field3('Período',periodo);field3('Canal de origem',canal);field3('Responsável',responsavel);field3('Etapa comercial',etapa);field3('Regional',regional);field3('Filial',filial);const clear=button('Limpar filtros',()=>{canal.value=responsavel.value=etapa.value=regional.value=filial.value='';refreshFilial();drawCached()},'sec');filterGrid.append(clear);
 const quick=e('div','','raction');quick.style.cssText='margin:0 0 14px;gap:8px;flex-wrap:wrap';root.append(quick);const output=e('div');root.append(output);let empresas=[{imobiliaria_id:T,nome:EMPRESA,cargo:CARGO}],req=0,loaded=null,detailMode='',metricMapa='vgv';
 /* REL015_DEMO_LOCAL */
const demoID='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb';
const ir=irPara;
quick.append(button('Mapa inteligente',()=>ir('Mapa inteligente'),'sec'),
 button('Tabela de vendas realizadas',()=>ir('Vendas realizadas'),'sec'),
 button('Ranking de filiais',()=>ir('Ranking por filial'),'sec'));
function rel015Dados(now){
 const bairros=[
 ['Norte','Santana',400000],
 ['Norte','Tucuruvi',330000],
 ['Sul','Santo Amaro',435000],
 ['Oeste','Lapa',390000],
 ['Leste','Itaquera',305000],
 ['Norte','Santana',0],
 ['Norte','Tucuruvi',0],
 ['Sul','Ipiranga',0],
 ['Sul','Santo Amaro',0],
 ['Oeste','Butantã',0],
 ['Oeste','Lapa',0],
 ['Leste','Tatuapé',0],
 ['Leste','Carrão',0],
 ['Leste','Penha',0],
 ['Leste','Itaquera',0],
 ['Leste','Tatuapé',0],
 ['Leste','Carrão',0],
 ['Leste','Penha',0],
 ['Leste','Itaquera',0],
 ['Leste','Carrão',0]
 ];
 const iso=t=>new Date(t).toISOString();
 const l=bairros.map(([regional,filial,valor],i)=>{
 const id='DEMO-'+(i+1);
 const criado=now-(i%6+0.2)*86400000;
 const corretor='Corretor Demo '+(i%9+1);
 return {
 id,nome:'Cliente Demo '+String(i+1).padStart(2,'0'),
 status:valor?'Ganho':i<9?'Proposta enviada':i<14?'Visita agendada':'Em atendimento',
 empreendimento:'Empreendimento Demo '+(i%5+1),
 canal_origem:['whatsapp','instagram_direct','site_direto','facebook_comentario'][i%4],
 criado_em:iso(criado),
 primeiro_contato_em:iso(criado),
 primeira_resposta_em:i<17?iso(criado+(5+i)*60000):null,
 valor_potencial:valor||300000,
 atribuido_a:'demo:'+corretor,
 utm_campaign:'CI360-DEMO-REL001',
 _territorio:{demonstracao:true,lote:'REL001',regional,filial,
 plantao:'Plantão Demo — '+filial,corretor,
 equipe:'Equipe '+regional,diretoria:'Diretoria Comercial',
 superintendencia:'Superintendência '+regional,gerencia:'Gerência '+regional}
 };
 });
 const n=l.slice(0,9).map((x,i)=>({
 id:'NEG-DEMO-'+i,lead_id:x.id,corretor_id:x.atribuido_a,
 etapa:i<5?'fechamento':'proposta',
 status:i<5?'ganha':'aberta',
 valor_fechado:bairros[i][2],
 valor_proposto:i<5?bairros[i][2]:[300000,310000,320000,300000][i-5],
 criado_em:x.criado_em,encerrada_em:i<5?iso(now-3600000):null
 }));
 const a=l.slice(9,14).map((x,i)=>({
 id:'AGENDA-DEMO-'+i,lead_id:x.id,
 titulo:'Visita demonstrativa',tipo:'visita',
 status:'agendado',inicio:iso(now+i*3600000)
 }));
 return {l,n,a};
}
 const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}),num=v=>Number(v||0).toLocaleString('pt-BR'),pct=(a,b)=>b?(100*a/b).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—',soma=(a,f)=>a.reduce((s,x)=>s+(Number(f(x))||0),0),date=x=>x?new Date(x).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
 const stages=['Novo','Em atendimento','Visita agendada','Proposta enviada','Ganho','Concluído','Perdido','Descartado'];const colors=['#4b84b3','#59a5a6','#8279b9','#d4a14d','#168a80','#599871','#bf655d','#9cabb8'];
 const channels={site_direto:'Site',site_chat:'Chat do site',whatsapp:'WhatsApp',whatsapp_direto:'WhatsApp',instagram_direct:'Instagram',facebook_comentario:'Facebook',ia_busca:'Busca por IA',teste:'Teste',outro:'Outros'};const ch=x=>channels[x.canal_origem||x.origem]||x.canal_origem||x.origem||'Não informado';
 const group=(rows,key)=>Object.entries(rows.reduce((acc,x)=>{const k=key(x)||'Não informado';acc[k]=(acc[k]||0)+1;return acc;},Object.create(null))).sort((a,b)=>b[1]-a[1]);
 function selectOptions(el,rows,initial){el.replaceChildren(opt('',initial),...rows.map(([v,n])=>opt(v,n)));el.value=''}const rkey=x=>x._territorio?.corretor?'demo:'+x._territorio.corretor:(x.atribuido_a||'sem');function refreshFilial(){const old=filial.value,items=[...new Set((loaded?.l||[]).filter(x=>!regional.value||x._territorio?.regional===regional.value).map(x=>x._territorio?.filial).filter(Boolean))].sort();selectOptions(filial,items.map(x=>[x,x]),'Todas as filiais');filial.disabled=!items.length;if(items.includes(old))filial.value=old;}
 function load(){
 if(!active())return;
 const cc={nome:'CedroIpê 360',imobiliaria_id:demoID};
 relDemoDias=Number(periodo.value);
 output.replaceChildren();
 const now=Date.now();
 const cutoff=new Date(now-relDemoDias*86400000).toISOString();
 const previous=new Date(now-2*relDemoDias*86400000).toISOString();
 const d=rel015Dados(now);
 const person=id=>String(id||'Sem responsável').replace(/^demo:/,'');
 loaded={cc:{...cc,nome:EMPRESA+' — Demo',imobiliaria_id:demoID},
 l:d.l,n:d.n,a:d.a,u:[],person,now,cutoff,previous,restrito:false};
 selectOptions(canal,[...new Set(d.l.map(ch))].map(x=>[x,x]),'Todos os canais');
 selectOptions(responsavel,[...new Set(d.l.map(rkey))].map(x=>[x,person(x)]),'Todos os responsáveis');
 selectOptions(etapa,stages.map(x=>[x,x]),'Todas as etapas');
 selectOptions(regional,[...new Set(d.l.map(x=>x._territorio.regional))].map(x=>[x,x]),'Todas as regionais');
 regional.disabled=false;
 refreshFilial();
 drawCached();
 }
 function drawCached(){if(!loaded||!active())return;const {cc,l,n,a,u,person,now,cutoff,previous,restrito}=loaded;output.replaceChildren();const scoped=x=>(!canal.value||ch(x)===canal.value)&&(!responsavel.value||rkey(x)===responsavel.value)&&(!etapa.value||x.status===etapa.value)&&(!regional.value||x._territorio?.regional===regional.value)&&(!filial.value||x._territorio?.filial===filial.value);const all=l.filter(scoped),rows=all.filter(x=>x.criado_em>=cutoff),prev=all.filter(x=>x.criado_em<cutoff),ids=new Set(rows.map(x=>x.id)),pids=new Set(prev.map(x=>x.id)),filtered=!!(canal.value||responsavel.value||etapa.value||regional.value||filial.value);const neg=n?.filter(x=>x.criado_em>=cutoff&&(!filtered||ids.has(x.lead_id)))??null,prevNeg=n?.filter(x=>x.criado_em<cutoff&&(!filtered||pids.has(x.lead_id)))??null,agenda=a?.filter(x=>!filtered||ids.has(x.lead_id))??null;
 const win=rows.filter(x=>['Ganho','Concluído'].includes(x.status)),oldwin=prev.filter(x=>['Ganho','Concluído'].includes(x.status)),respond=rows.filter(x=>x.primeira_resposta_em),wait=rows.filter(x=>!x.primeira_resposta_em),late=wait.filter(x=>now-new Date(x.primeiro_contato_em||x.criado_em)>86400000),overdue=rows.filter(x=>x.proximo_contato_em&&new Date(x.proximo_contato_em)<now&&!['Ganho','Concluído','Perdido','Descartado'].includes(x.status));const times=respond.map(x=>(new Date(x.primeira_resposta_em)-new Date(x.primeiro_contato_em||x.criado_em))/60000).filter(x=>Number.isFinite(x)&&x>=0),avg=times.length?(soma(times,x=>x)/times.length).toLocaleString('pt-BR',{maximumFractionDigits:1})+' min':'—',vgv=neg?soma(neg,x=>x.valor_fechado):null,previousVgv=prevNeg?soma(prevNeg,x=>x.valor_fechado):null,prop=neg?.filter(x=>x.etapa==='proposta')||[],pot=soma(rows,x=>x.valor_potencial),demo=cc.nome?.toLowerCase().includes('demo')||rows.length&&rows.every(x=>x.utm_campaign==='CI360-DEMO-REL001');
 badge.textContent=demo?'REL001 · Demonstração':'Dados do CRM';status.textContent=cc.nome+' · '+rows.length+' leads no filtro · '+date(new Date(now))+(restrito?' · Carteira própria':' · Empresa selecionada');if(demo)output.append(e('div','Ambiente de demonstração — números fictícios, separados da operação real.','rdisclaimer'));if(restrito)output.append(e('div','Acesso limitado à sua carteira. A consolidação automática dos subordinados depende da homologação da hierarquia.','rdisclaimer'));
 const kpis=e('div','','rkpis');output.append(kpis);const delta=(a,b)=>b===0?'Anterior: '+num(b):((a>=b?'+':'')+((a-b)/b*100).toLocaleString('pt-BR',{maximumFractionDigits:0})+'% vs. anterior');function kpi(label,val,sub){const k=e('div','','rkpi');k.append(e('span',label),e('strong',val),e('small',sub));kpis.append(k)}const financial=['Resumo','Visão geral','Diretoria','Superintendência','Gerências','Corretores','Mapa inteligente','Vendas realizadas','Negociações e VGV','Resultados','Ranking regional','Ranking por filial','Ranking de corretores'].includes(tab);kpi('LEADS',num(rows.length),delta(rows.length,prev.length));kpi('CONVERSÃO',pct(win.length,rows.length),win.length+' vendas na carteira');if(financial){kpi('VGV REGISTRADO',vgv===null?'—':money(vgv),previousVgv===null?'Fonte indisponível':'Anterior: '+money(previousVgv));kpi('PROPOSTAS',neg===null?'—':money(soma(prop,x=>x.valor_proposto)),neg===null?'Fonte indisponível':prop.length+' propostas abertas');}else{kpi('VISITAS / AGENDA',agenda===null?'—':num(agenda.length),'Compromissos registrados');kpi('RETORNOS VENCIDOS',num(overdue.length),'Requer revisão da equipe');}kpi('RESPOSTA MÉDIA',avg,respond.length+' respondidos');kpi('SEM RESPOSTA',num(wait.length),late.length+' há mais de 24h');
 const grid=e('div','','rcards');output.append(grid);function card(t,s,wide=false){const p=e('section','','rcard'+(wide?' rwide':''));p.append(e('h3',t),e('div',s,'rsub'));grid.append(p);return p}function table(p,cols,records){if(!records.length){p.append(e('div','Nenhum registro no filtro.','rempty'));return}const w=e('div','','rtablewrap'),t=e('table'),head=t.createTHead().insertRow();cols.forEach(x=>head.append(e('th',x)));const b=t.createTBody();records.forEach(r=>{const tr=b.insertRow();r.forEach(x=>{const td=e('td');if(x instanceof Node)td.append(x);else td.textContent=String(x??'—');tr.append(td)})});w.append(t);p.append(w)}
 function chip(x){return e('span',x,'rchip'+(['Novo','Proposta enviada','Visita agendada'].includes(x)?' warn':['Perdido','Descartado'].includes(x)?' red':''))}
 function hbars(p,items,click){if(!items.length){p.append(e('div','Sem registros.','rempty'));return}const max=Math.max(1,...items.map(x=>x[1])),box=e('div','','rhbars');items.slice(0,12).forEach(([name,n],i)=>{const row=e('div','','rhbar'),label=click?e('button',name,'rbarbtn'):e('span',name);if(click){label.type='button';label.onclick=()=>click(name)}const tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*n/max)+'%';f.style.background=colors[i%colors.length];tr.append(f);row.append(label,tr,e('b',num(n)));box.append(row)});p.append(box)}
 function vertical(p,items,legend1='Leads',legend2='Vendas'){const max=Math.max(1,...items.flatMap(x=>[x[1],x[2]])),ceil=Math.max(4,Math.ceil(max/4)*4),scroll=e('div','','rvscroll'),wrap=e('div','','rvchart'),axis=e('div','','raxis'),plot=e('div','','rplot');for(let i=4;i>=0;i--)axis.append(e('span',num(ceil*i/4)));for(const [label,a,b] of items){const g=e('div','','rvgroup');for(const [v,c] of [[a,''],[b,'green']]){const bar=e('div','','rvbar '+c);bar.style.height=(v/ceil*100)+'%';bar.title=label+': '+v;if(v)bar.append(e('b',num(v)));g.append(bar)}g.append(e('span',label,'rvlabel'));plot.append(g)}wrap.append(axis,plot);scroll.append(wrap);p.append(scroll);const legend=e('div','','rlegend');for(const [t,c] of [[legend1,'#3578b9'],[legend2,'#16a18b']]){const x=e('span'),i=e('i');i.style.background=c;x.append(i,document.createTextNode(t));legend.append(x)}p.append(legend)}
 function donut(p,items){const total=soma(items,x=>x[1]),box=e('div','','rdonut'),ring=e('div','','rdonutRing'),hole=e('div','','rdonutHole'),list=e('div','','rlegendList');hole.append(e('strong',num(total)),e('span','clientes'));let pos=0;const seg=[];items.forEach(([name,n],i)=>{const start=pos;pos+=total?100*n/total:0;seg.push(colors[i%colors.length]+' '+start+'% '+pos+'%');const li=e('div','','rlegrow'),dot=e('i');dot.style.background=colors[i%colors.length];li.append(dot,e('span',name),e('b',num(n)));list.append(li)});ring.style.background=total?'conic-gradient('+seg.join(',')+')':'#e6edf3';ring.append(hole);box.append(ring,list);p.append(box)}
 function timeline(){const items=[],parts=relDemoDias===7?7:relDemoDias===30?6:relDemoDias===90?6:6;for(let i=0;i<parts;i++){const start=now-relDemoDias*86400000+(i/parts)*relDemoDias*86400000,end=now-relDemoDias*86400000+((i+1)/parts)*relDemoDias*86400000,l=rows.filter(x=>{const t=new Date(x.criado_em).getTime();return t>=start&&t<=end});items.push([new Date(start).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'}),l.length,l.filter(x=>['Ganho','Concluído'].includes(x.status)).length])}return items}
 const src=group(rows,ch),stageData=stages.map(x=>[x,rows.filter(y=>y.status===x).length]);const personRows=[...new Set(rows.map(rkey))].map(id=>{const r=rows.filter(x=>rkey(x)===id),w=r.filter(x=>['Ganho','Concluído'].includes(x.status));return [id==='sem'?'Sem responsável':person(id),r.length,r.filter(x=>x.primeira_resposta_em).length,w.length,pct(w.length,r.length),soma(r,x=>x.valor_potencial)]}).sort((a,b)=>b[3]-a[3]||b[1]-a[1]);


 const leadMap=new Map(rows.map(x=>[x.id,x]));const sales=(neg||[]).filter(x=>Number(x.valor_fechado)>0&&(['ganha','ganho','fechado','concluido'].includes(String(x.status).toLowerCase())||['Ganho','Concluído'].includes(leadMap.get(x.lead_id)?.status))).sort((a,b)=>Number(b.valor_fechado)-Number(a.valor_fechado));function salesTable(p,max=100){if(neg===null){p.append(e('div','Negociações indisponíveis para a sessão.','rempty'));return}table(p,['Cliente','Regional','Filial','Plantão','Corretor','Data de fechamento','VGV'],sales.slice(0,max).map(n=>{const l=leadMap.get(n.lead_id);return [l?.nome||'Cliente não disponível no filtro',l?._territorio?.regional||'Não vinculada',l?._territorio?.filial||'Não vinculada',l?._territorio?.plantao||(geoDemo&&l?._territorio?.filial?'Plantão Demo — '+l._territorio.filial:'Não vinculado'),l?._territorio?.corretor||person(n.corretor_id),date(n.encerrada_em),money(n.valor_fechado)]}));p.append(e('div','Total de vendas no filtro: '+sales.length+' · VGV: '+money(soma(sales,x=>x.valor_fechado)),'rfoot'));}
 const territorios=rows.filter(x=>x._territorio),geoDemo=loaded.cc.imobiliaria_id==='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb';
 function geoStats(key){const groups=new Map();for(const x of territorios){const k=x._territorio[key];if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}return [...groups].map(([name,list])=>{const ids=new Set(list.map(x=>x.id)),wins=list.filter(x=>['Ganho','Concluído'].includes(x.status)).length,ts=list.filter(x=>x.primeira_resposta_em).map(x=>(new Date(x.primeira_resposta_em)-new Date(x.primeiro_contato_em||x.criado_em))/60000).filter(x=>Number.isFinite(x)&&x>=0);return {name,leads:list.length,vendas:wins,vgv:neg===null?null:soma(neg.filter(x=>ids.has(x.lead_id)),x=>x.valor_fechado),conv:list.length?100*wins/list.length:0,sla:ts.length?soma(ts,x=>x)/ts.length:null,pendentes:list.filter(x=>!x.primeira_resposta_em).length}}).sort((a,b)=>(b.vgv||0)-(a.vgv||0)||b.vendas-a.vendas||b.leads-a.leads)}
 const regionStats=geoStats('regional'),filialStats=geoStats('filial'),brokerStats=geoStats('corretor'),equipeStats=geoStats('equipe');
 const qual=x=>x.pendentes?'Atenção: sem resposta':x.sla===null?'Sem medição':x.sla<=5?'Resposta rápida':x.sla<=15?'Até 15 min':'Revisar SLA';
 const rate=x=>x==null?'—':Number(x).toLocaleString('pt-BR',{maximumFractionDigits:1});
 function rankGraph(p,items,unit='vgv'){if(!items.length){p.append(e('div',geoDemo?'Sem dados territoriais no filtro.':'Região, filial e equipe ainda não vinculadas aos registros desta empresa.','rempty'));return}if(unit==='vgv'&&items.every(x=>x.vgv===null)){p.append(e('div','Dados de negociação indisponíveis.','rempty'));return}const vals=items.slice().sort((a,b)=>(b[unit]||0)-(a[unit]||0)),max=Math.max(1,...vals.map(x=>Number(x[unit])||0));for(const [i,x] of vals.slice(0,10).entries()){const row=e('div','','rrankrow'),tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*(Number(x[unit])||0)/max)+'%';f.style.background=i===0?'#168a80':'#4c83b0';tr.append(f);row.append(e('span',String(i+1),'rankpos'),e('span',x.name),tr,e('b',unit==='vgv'?(x.vgv===null?'—':money(x.vgv)):num(x[unit])));p.append(row)}}
 function mapPanel(p){
 if(!geoDemo){p.append(e('div','Georreferenciamento ainda não cadastrado para esta empresa. Vincule a filial e o plantão à venda para exibir o mapa real.','rempty'));return;}
 const locations={'Santana':[-23.500,-46.630],'Tucuruvi':[-23.476,-46.606],'Tatuapé':[-23.539,-46.567],'Itaquera':[-23.534,-46.456],'Carrão':[-23.551,-46.538],'Penha':[-23.523,-46.529],'Santo Amaro':[-23.642,-46.701],'Ipiranga':[-23.592,-46.603],'Lapa':[-23.523,-46.706],'Butantã':[-23.570,-46.726]};
 const accents={Norte:'#2563eb',Leste:'#0e9480',Sul:'#bc7522',Oeste:'#7958bd'};
 const hd=e('div','','rmaphead'),ms=e('select');
// REL010_MAPAS
const redValue=el=>{el.style.color='#15803D';el.style.fontWeight='800';return el};for(const [val,lab] of [['vgv','VGV realizado'],['vendas','Vendas fechadas'],['conv','Conversão'],['sla','Resposta média'],['leads','Volume de leads'],['pendentes','Sem resposta'],['potencial','Potencial financeiro'],['visitas','Compromissos'],['desempenho','Vendas por 100 leads'],['calor','Concentracao de leads']])ms.add(opt(val,lab));ms.value=metricMapa;ms.onchange=()=>{metricMapa=ms.value;drawCached()};hd.append(e('b','São Paulo • Mapa comercial'),ms);p.append(hd);
const modes=e('div');
modes.style.cssText='display:flex;flex-wrap:wrap;gap:7px;margin:12px 0';
for(const o of ms.options){
 const b=button(o.text,()=>{metricMapa=o.value;drawCached()},'sec');
 if(metricMapa===o.value)b.style.cssText='background:#174d65;color:white;font-weight:700';
 modes.append(b);
}
p.append(modes);
 const wrap=e('div','','rgeoLayout'),canvas=e('div','','rgeoCanvas'),side=e('aside','','rgeoAside'),info=e('div','','rgeoNote');canvas.setAttribute('aria-label','Mapa geográfico interativo de São Paulo');wrap.append(canvas,side);p.append(wrap,info);
 const legend=e('div','','rgeoLegend');for(const [name,color] of Object.entries(accents)){const d=e('span'),dot=e('i');dot.style.background=color;d.append(dot,document.createTextNode('Zona '+name));legend.append(d)}p.append(legend);
 info.textContent='Localizações aproximadas dos bairros no OpenStreetMap, não endereços de plantões. Plantões demonstrativos associados às filiais; nenhum endereço comercial real presumido.';
 for(const x of [...regionStats,...filialStats]){
 const key=regionStats.includes(x)?'regional':'filial';
 const list=territorios.filter(t=>t._territorio[key]===x.name);
 const ids=new Set(list.map(t=>t.id));
 x.potencial=soma(list,t=>t.valor_potencial);
 x.visitas=agenda===null?null:agenda.filter(a=>ids.has(a.lead_id)).length;
 x.desempenho=x.leads?100*x.vendas/x.leads:0;
 x.calor=x.leads;
}
const val=x=>x[metricMapa]==null?'—':['vgv','potencial'].includes(metricMapa)?money(x[metricMapa]):metricMapa==='desempenho'?rate(x.desempenho)+'%':metricMapa==='conv'?rate(x.conv)+'%':metricMapa==='sla'?rate(x.sla)+' min':num(x[metricMapa]);
 const choose=(key,value)=>{if(key==='regional'){regional.value=regional.value===value?'':value;filial.value='';refreshFilial()}else{filial.value=filial.value===value?'':value}drawCached()};
 const total=e('div','','rgeoTotal');total.append(e('span','VGV REALIZADO'),redValue(e('strong',vgv===null?'Indisponível':money(vgv))),e('small',sales.length+' negócios fechados · '+pct(sales.length,rows.length)+' conversão'));side.append(total,e('h4','Desempenho regional'));
 for(const x of regionStats){const b=button('',()=>choose('regional',x.name),'sec');b.classList.add('rgeoRegion');const tx=e('span');tx.append(e('b','Zona '+x.name),e('small',x.vendas+' vendas · '+x.leads+' leads'));const v=e('strong',val(x));if(metricMapa==='vgv'&&x.vgv>0)redValue(v);b.style.borderLeftColor=accents[x.name]||'#61768b';b.append(tx,v);side.append(b)}
 if(!regionStats.length)side.append(e('small','Nenhuma regional disponível.'));
 side.append(e('h4','Plantões com vendas'));for(const x of filialStats.filter(x=>x.vendas>0)){const b=button('',()=>choose('filial',x.name),'sec');b.classList.add('rgeoPlantao');b.append(e('span',x.name+' · '+x.vendas+' venda(s)'),redValue(e('b',x.vgv===null?'—':money(x.vgv))));side.append(b)}
 const loading=e('div','Carregando mapa de São Paulo…','rgeoLoading');canvas.append(loading);
 if(!window.ci360LeafletReady){window.ci360LeafletReady=new Promise((resolve,reject)=>{if(window.L?.map){resolve(window.L);return;}const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';css.crossOrigin='anonymous';document.head.append(css);const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';script.onload=()=>resolve(window.L);script.onerror=()=>{window.ci360LeafletReady=null;reject(Error('Biblioteca cartográfica indisponível'))};document.head.append(script);});}
 window.ci360LeafletReady.then(L=>{if(!canvas.isConnected||!active())return;loading.remove();const map=L.map(canvas,{scrollWheelZoom:false,zoomControl:true,minZoom:10,maxZoom:18}).setView([-23.55,-46.61],11);let tileErrors=0;L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>{if(++tileErrors===2&&canvas.isConnected)info.textContent='Mapa-base indisponível no momento. Os marcadores e a tabela continuam exibindo os dados autorizados. Posições aproximadas dos bairros.'}).addTo(map);
 const points=[];const max=Math.max(1,...filialStats.map(x=>Number(x[metricMapa])||0));for(const x of filialStats){const loc=locations[x.name];if(!loc)continue;const territory=territorios.find(t=>t._territorio.filial===x.name)?._territorio;const color=accents[territory?.regional]||'#547789';const size=24+Math.round(24*Math.sqrt((Number(x[metricMapa])||0)/max));const marker=L.circleMarker(loc,{radius:size/2,color:'#fff',weight:2,fillColor:color,fillOpacity:x.vendas ? .85 : .5}).addTo(map);points.push(loc);const tt=e('span');
tt.append(document.createTextNode(x.name+' · '));
const valueLabel=e('b',val(x));
if(metricMapa==='vgv'&&x.vgv>0)redValue(valueLabel);
tt.append(valueLabel);
if(metricMapa==='calor'){
 L.circle(loc,{radius:500+1200*(x.leads/max),stroke:false,fillColor:'#f59e0b',fillOpacity:.22,interactive:false}).addTo(map);
}marker.bindTooltip(tt,{permanent:true,direction:'top',offset:[0,-size/2],className:'rgeoTooltip'});const popup=e('div','','rgeoPopup');popup.append(e('strong',x.name+' · Zona '+(territory?.regional||'—')),e('p','Plantão Demo — '+x.name),redValue(e('b',x.vgv===null?'VGV indisponível':money(x.vgv))),e('p',x.vendas+' vendas · '+x.leads+' leads · '+rate(x.conv)+'% de conversão'),e('p','Resposta média: '+(x.sla==null?'—':rate(x.sla)+' min')+' · '+x.pendentes+' sem resposta'));for(const sale of sales.filter(s=>leadMap.get(s.lead_id)?._territorio?.filial===x.name)){const lead=leadMap.get(sale.lead_id);popup.append(e('p',(lead?._territorio?.corretor||'Sem responsável')+' · '+money(sale.valor_fechado)))}popup.append(button('Filtrar esta filial',()=>choose('filial',x.name),'sec'));marker.bindPopup(popup);}
 if(points.length>1)map.fitBounds(points,{padding:[45,45],maxZoom:13});else if(points.length===1)map.setView(points[0],13);L.control.scale({imperial:false}).addTo(map);const ro=new ResizeObserver(()=>{if(canvas.isConnected)map.invalidateSize()});ro.observe(canvas);const mo=new MutationObserver(()=>{if(!canvas.isConnected){ro.disconnect();mo.disconnect();map.remove()}});mo.observe(output,{childList:true});mo.observe(root.parentElement,{childList:true});
 }).catch(err=>{if(canvas.isConnected){loading.textContent='Mapa-base não carregou. Consulte o ranking ao lado.';info.textContent=err.message;}});
 }
 function geoTable(p,items){table(p,['Posição','Área / responsável','Leads','Vendas','VGV','Conversão','1ª resposta','Sem resposta','Qualidade'],items.map((x,i)=>[i+1,x.name,x.leads,x.vendas,x.vgv===null?'—':money(x.vgv),rate(x.conv)+'%',x.sla===null?'—':rate(x.sla)+' min',x.pendentes,qual(x)]));p.append(e('div','Qualidade: sem resposta = prioridade; até 5 min = rápida; até 15 min = acompanhamento; acima de 15 min = revisar. Critérios demonstrativos, não metas contratuais.','rfoot'))}

 const baseView=tab==='Resumo'?'Visão geral':tab==='Resultados'?'Negociações e VGV':tab==='Pendências'?'Apoio a decisões':tab==='Agenda'?'Agenda e visitas':tab;
 function detail(name){detailMode=name;drawCached();output.scrollIntoView({block:'start',behavior:'smooth'});}
 function back(){detailMode='';drawCached();output.scrollIntoView({block:'start',behavior:'smooth'});}
 function heading(label,note){const h=e('div','','r4heading');h.append(e('h3',label),e('span',note));output.insertBefore(h,grid);return h;}
 function more(p,name){const b=e('div','','r4cardaction');b.append(button('Abrir detalhes',()=>detail(name),'sec'));p.append(b);}
 function moneybars(p,items){const m=Math.max(1,...items.map(x=>Number(x[1])||0));for(const [label,v] of items){const row=e('div','','r4moneyrow'),tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(v==null?0:Math.max(0,Number(v)*100/m))+'%';tr.append(f);row.append(e('span',label),e('b',v==null?'Indisponível':money(v)),tr);p.append(row)}}
 function tile(label,value,note,target){const d=e('article','','r4tile');d.append(e('h3',label),e('strong',String(value)),e('p',note),button('Abrir detalhes',()=>detail(target),'sec'));return d;}
 if(!detailMode){
  heading('Resumo executivo','Selecione um indicador para investigar os dados');grid.classList.add('r4summary');
  const summary=e('div','','r4more');
  const financeChart=()=>{const p=card('VGV e propostas','Valores registrados no período');moneybars(p,[['VGV da carteira do período',vgv],['VGV da carteira anterior',previousVgv],['Propostas abertas',neg?soma(prop,x=>x.valor_proposto):null]]);more(p,'Negociações e VGV')};
  const evolution=()=>{const p=card('Evolução comercial','Leads e vendas na mesma coorte');vertical(p,timeline());more(p,'Funil e conversões')};
  const funilChart=()=>{const p=card('Funil comercial','Quantidade de clientes por etapa');hbars(p,stageData,s=>{etapa.value=s;detail('Funil e conversões')});more(p,'Funil e conversões')};
  const slaChart=()=>{const p=card('Atendimento e pendências','Quantidade de clientes e tempo de resposta');hbars(p,[['Respondidos',respond.length],['Sem resposta até 24h',wait.length-late.length],['Sem resposta +24h',late.length],['Retornos vencidos',overdue.length]]);more(p,'Atendimento e SLA')};
  const marketingChart=()=>{const p=card('Captação por canal','Volume de leads por origem registrada');hbars(p,src,s=>{canal.value=s;detail('Marketing e origens')});more(p,'Marketing e origens')};
  const peopleChart=()=>{const p=card('Produção por responsável','Leads e vendas por responsável registrado');vertical(p,personRows.slice(0,6).map(x=>[x[0].length>11?x[0].slice(0,10)+'…':x[0],x[1],x[3]]));more(p,'Produtividade')};
  const visitsChart=()=>{const p=card('Agenda e visitas','Compromissos por situação');if(agenda===null)p.append(e('div','Agenda indisponível para esta sessão.','rempty'));else hbars(p,group(agenda,x=>x.status));more(p,'Agenda e visitas')};
  const compareChart=()=>{const p=card('Comparativo de períodos','Período atual e anterior, com igual duração');vertical(p,[['Anterior',prev.length,oldwin.length],['Atual',rows.length,win.length]]);more(p,'Funil e conversões')};
  const mapChart=()=>{const p=card('Mapa de desempenho comercial','Visão geográfica · financeiro e qualidade por filial e plantão',true);mapPanel(p);more(p,'Mapa inteligente')};const resumoPlanilha=()=>{const p=card('Resumo por regional','Indicadores do período · valores e conversão');p.classList.add('r8sheet');const tools=e('div','','r8tools'),level=select([['regional','Regional'],['filial','Filial'],['plantao','Plantão (demo)'],['equipe','Equipe'],['corretor','Corretor']]),host=e('div');level.setAttribute('aria-label','Agrupar resumo por');tools.append(level,button('Exportar CSV',()=>{const lines=build();exportCSV([['Área','Leads','Vendas','VGV (R$)','Conversão (%)','Resposta média (min)','Sem resposta'],...lines.map(x=>[x.name,x.leads,x.vgv===null?'':x.vendas,x.vgv===null?'':x.vgv,rate(x.conv),rate(x.sla),x.pendentes]),['TOTAL',rows.length,neg===null?'':sales.length,vgv===null?'':vgv,rate(rows.length?100*sales.length/rows.length:null),rate(times.length?soma(times,x=>x)/times.length:null),wait.length]],'CI360-resumo-'+level.value+'.csv')},'sec'));p.append(tools,host);let order='vgv',dir=-1;function build(){const key=level.value,list=key==='regional'?regionStats:key==='filial'||key==='plantao'?filialStats:key==='equipe'?equipeStats:brokerStats;return list.map(x=>({...x,name:key==='plantao'?'Plantão Demo — '+x.name:x.name,raw:x.name})).sort((a,b)=>{const x=a[order],y=b[order];return dir*(typeof x==='string'?x.localeCompare(y,'pt-BR'):(Number(x)||0)-(Number(y)||0))})}function drawSheet(){host.replaceChildren();p.querySelector('h3').textContent='Resumo por '+({regional:'regional',filial:'filial',plantao:'plantão',equipe:'equipe',corretor:'corretor'}[level.value]);const wrap=e('div','','r8scroll'),t=e('table','','r8table'),h=t.createTHead().insertRow();const fields=[['name','Área'],['leads','Leads'],['vendas','Vendas'],['vgv','VGV'],['conv','Conv.'],['sla','SLA'],['pendentes','Pend.']];for(const [k,label] of fields){const th=e('th'),b=button(label+(order===k?(dir<0?' ↓':' ↑'):''),()=>{if(order===k)dir=-dir;else{order=k;dir=k==='name'?1:-1}drawSheet()},'sec');th.setAttribute('aria-sort',order===k?(dir<0?'descending':'ascending'):'none');th.append(b);h.append(th)}const body=t.createTBody(),lines=build();for(const x of lines){const tr=body.insertRow(),name=e('td');if(['regional','filial','plantao','corretor'].includes(level.value)){const a=button(x.name,()=>{const key=level.value;if(key==='regional'){regional.value=regional.value===x.raw?'':x.raw;filial.value='';refreshFilial()}else if(key==='corretor'){responsavel.value=responsavel.value==='demo:'+x.raw?'':'demo:'+x.raw}else{filial.value=filial.value===x.raw?'':x.raw}drawCached()},'sec');a.classList.add('r8name');name.append(a)}else name.textContent=x.name;tr.append(name);const vals=[num(x.leads),x.vgv===null?'—':num(x.vendas),x.vgv===null?'—':money(x.vgv),rate(x.conv)+'%',x.sla===null?'—':rate(x.sla)+' min',num(x.pendentes)];vals.forEach((v,i)=>{const td=e('td',v);if(i===2){td.className='r8vgv';td.style.color='#15803D';td.style.fontWeight='800';}if(i===5&&x.pendentes)td.className='r8pending';tr.append(td)})}const foot=t.createTFoot().insertRow();for(const v of ['TOTAL',num(rows.length),neg===null?'—':num(sales.length),vgv===null?'—':money(vgv),neg===null?'—':pct(sales.length,rows.length),avg,num(wait.length)])foot.append(e('td',v));wrap.append(t);host.append(wrap);if(!lines.length)host.append(e('p','Nenhuma área no filtro.','rfoot'));host.append(e('div','Conv. = conversão · SLA = resposta média · Pend. = leads sem resposta','r8note'))}level.onchange=()=>{order='vgv';dir=-1;drawSheet()};drawSheet();const footer=e('div','','r4cardaction');footer.append(button('Abrir detalhes',()=>detail(({regional:'Ranking regional',filial:'Ranking por filial',plantao:'Ranking por filial',corretor:'Ranking de corretores',equipe:'Mapa inteligente'})[level.value]),'sec'));p.append(footer)};const regionChart=()=>{const p=card('Ranking das regionais','Ordenado por VGV registrado');rankGraph(p,regionStats);more(p,'Ranking regional');resumoPlanilha()};const actionsChart=()=>{const p=card('Prioridades de gestão','Volume de pendências que requerem revisão');hbars(p,[['Sem resposta +24h',late.length],['Retornos vencidos',overdue.length],...(neg?[['Propostas abertas',prop.length]]:[])]);more(p,'Apoio a decisões')};
  if(['Visão geral','Diretoria'].includes(baseView)){if(geoDemo)mapChart();financeChart();evolution();if(geoDemo){regionChart();summary.append(tile('Filiais',num(filialStats.length),'Ranking e qualidade','Ranking por filial'),tile('Corretores',num(brokerStats.length),'Ranking de vendas e VGV','Ranking de corretores'),tile('Vendas realizadas',num(sales.length)+' vendas','Tabela de clientes e valores','Vendas realizadas'))}summary.append(tile('Valor da carteira',money(pot),'Total potencial cadastrado','Negociações e VGV'),tile('Captação por canal',num(rows.length)+' leads','Origem e conversão','Marketing e origens'),tile('Atendimento',pct(respond.length,rows.length),'Percentual respondido','Atendimento e SLA'),tile('Produtividade',num(personRows.length)+' carteira(s)','Responsáveis e resultado','Produtividade'),tile('Prioridades',num(late.length+overdue.length),'Pendências registradas','Apoio a decisões'))}
  else if(baseView==='Superintendência'){if(geoDemo)mapChart();funilChart();peopleChart();if(geoDemo){regionChart();summary.append(tile('Filiais',num(filialStats.length),'Ranking por VGV','Ranking por filial'))}summary.append(tile('Conversão',pct(win.length,rows.length),'Vendas da carteira','Funil e conversões'),tile('SLA',avg,'Tempo de resposta','Atendimento e SLA'),tile('Canais',num(src.length),'Origens de captação','Marketing e origens'),tile('VGV',vgv===null?'—':money(vgv),'Negociações registradas','Negociações e VGV'),tile('Equipe',num(personRows.length),'Responsáveis','Produtividade'))}
  else if(baseView==='Gerências'){if(geoDemo)mapChart();peopleChart();slaChart();if(geoDemo)regionChart();summary.append(tile('Funil da equipe',num(rows.length),'Carteira autorizada','Funil e conversões'),tile('Visitas',agenda===null?'—':num(agenda.length),'Compromissos cadastrados','Agenda e visitas'),tile('Propostas',neg===null?'—':num(prop.length),'Acompanhar resultado','Negociações e VGV'),tile('Hierarquia',u?num(u.filter(x=>x.ativo).length):'—','Vínculos cadastrados','Hierarquia'))}
  else if(baseView==='Corretores'){if(geoDemo)mapChart();funilChart();slaChart();if(geoDemo)regionChart();summary.append(tile('Agenda',agenda===null?'—':num(agenda.length),'Visitas e compromissos','Agenda e visitas'),tile('Propostas',neg===null?'—':num(prop.length),'Negociações abertas','Negociações e VGV'),tile('Carteira',num(rows.length),'Clientes e etapas','Carteira'),tile('Retornos',num(overdue.length),'Contatos vencidos','Apoio a decisões'))}
  else if(baseView==='Vendas realizadas'){const p=card('VGV das vendas realizadas','Valores fechados registrados na carteira do período');moneybars(p,[['Total das vendas',neg===null?null:soma(sales,x=>x.valor_fechado)],['Maior venda',sales.length?Number(sales[0].valor_fechado):0]]);more(p,'Vendas realizadas');const q=card('Vendas por regional','Resultados da demonstração');rankGraph(q,regionStats,'vendas');more(q,'Ranking regional');const t=card('Tabela de vendas realizadas','Clientes, filiais, corretores e valores fechados',true);salesTable(t,100);summary.append(tile('Vendas',num(sales.length),'Exportar e detalhar','Vendas realizadas'));}else if(baseView==='Mapa inteligente'){mapChart();regionChart();summary.append(tile('Filiais',num(filialStats.length),'Detalhar produção','Ranking por filial'),tile('Corretores',num(brokerStats.length),'Quem se destacou','Ranking de corretores'),tile('Regional',num(regionStats.length),'Comparar qualidade','Ranking regional'))}else if(['Ranking regional','Ranking por filial','Ranking de corretores'].includes(baseView)){const list=baseView==='Ranking regional'?regionStats:baseView==='Ranking por filial'?filialStats:brokerStats;const p=card('Ranking por VGV','Classificação financeira');rankGraph(p,list,'vgv');more(p,baseView);const q=card('Ranking por vendas','Quantidade de vendas confirmadas na carteira');rankGraph(q,list,'vendas');more(q,baseView);summary.append(tile('Destaque em VGV',list[0]?.name||'—',list[0]?.vgv==null?'Sem dados':money(list[0].vgv),baseView));}else if(baseView==='Funil e conversões'){funilChart();compareChart();summary.append(tile('Clientes',num(rows.length),'Lista por etapa','Carteira'),tile('Vendas',num(win.length),'Conversão da carteira','Funil e conversões'))}
  else if(baseView==='Atendimento e SLA'){slaChart();const p=card('Distribuição de tempos','Quantidade de respostas por intervalo');hbars(p,[['Até 5 minutos',times.filter(x=>x<=5).length],['5–15 minutos',times.filter(x=>x>5&&x<=15).length],['15–60 minutos',times.filter(x=>x>15&&x<=60).length],['Acima de 60 min',times.filter(x=>x>60).length]]);more(p,'Atendimento e SLA');summary.append(tile('Pendências',num(wait.length),'Clientes aguardando','Atendimento e SLA'),tile('Carteira',num(rows.length),'Consultar registros','Carteira'))}
  else if(baseView==='Marketing e origens'){marketingChart();const p=card('Conversão por origem','Leads e vendas por canal');vertical(p,src.slice(0,7).map(([k,c])=>[k.length>10?k.slice(0,9)+'…':k,c,win.filter(x=>ch(x)===k).length]));more(p,'Marketing e origens');summary.append(tile('Origem',num(src.length),'Relatório por canal','Marketing e origens'),tile('Leads',num(rows.length),'Consultar carteira','Carteira'))}
  else if(baseView==='Negociações e VGV'){financeChart();compareChart();summary.append(tile('Negociações',neg===null?'—':num(neg.length),'Consultar valores','Negociações e VGV'),tile('Propostas',neg===null?'—':num(prop.length),'Acompanhar negociação','Negociações e VGV'))}
  else if(baseView==='Agenda e visitas'){visitsChart();funilChart();summary.append(tile('Compromissos',agenda===null?'—':num(agenda.length),'Abrir agenda detalhada','Agenda e visitas'))}
  else if(baseView==='Apoio a decisões'){actionsChart();slaChart();summary.append(tile('Atendimento',num(wait.length),'Ver pendências','Atendimento e SLA'),tile('Prioridades',num(late.length+overdue.length),'Revisar alertas','Apoio a decisões'))}
  else{compareChart();marketingChart();summary.append(tile('Exportação CSV','Indicadores','Baixar tabelas agregadas','Exportação'),tile('Funil',num(rows.length),'Consultar detalhamento','Funil e conversões'))}
  if(geoDemo&&['Visão geral','Diretoria','Superintendência','Gerências','Corretores','Mapa inteligente','Negociações e VGV'].includes(baseView)){const tb=card('Vendas realizadas no período','VGV confirmado por negociação · por filial e plantão demonstrativo',true);salesTable(tb);more(tb,'Vendas realizadas')}/* REL012_CABECALHO */output.insertBefore(e('div','Aprofundar análise','r4heading'),grid);output.insertBefore(summary,grid);output.append(e('div','Fonte: Supabase · '+(demo?'Demonstração REL001':'Dados autorizados da empresa')+' · Os filtros acima se aplicam aos gráficos e aos detalhes.','rfoot'));return;
 }
 const backbar=e('div','','r4back');backbar.append(e('strong','Detalhamento · '+detailMode),button('Voltar ao resumo',back,'sec'));output.insertBefore(backbar,grid);const detailView=detailMode;
 if(detailView==='Vendas realizadas'){const p=card('Tabela de vendas realizadas','Todos os registros de valor fechado no filtro, até 100 linhas',true);salesTable(p);p.append(button('Exportar vendas CSV',()=>exportCSV([['Cliente','Regional','Filial','Plantão','Corretor','Fechamento','VGV'],...sales.map(n=>{const l=leadMap.get(n.lead_id);return [l?.nome||'—',l?._territorio?.regional||'Não vinculada',l?._territorio?.filial||'Não vinculada',l?._territorio?.plantao||(geoDemo&&l?._territorio?.filial?'Plantão Demo — '+l._territorio.filial:'Não vinculado'),l?._territorio?.corretor||person(n.corretor_id),date(n.encerrada_em),n.valor_fechado]})],'CI360-vendas.csv'),'sec'));}if(detailView==='Mapa inteligente'){const p=card('Mapa financeiro e qualitativo','São Paulo · indicadores geográficos por operação',true);mapPanel(p);const q=card('Ranking regional por VGV','Comparativo das regiões');rankGraph(q,regionStats);const t=card('Análise regional detalhada','Financeiro, conversão e qualidade',true);geoTable(t,regionStats);const t2=card('Ranking de filiais','Produção e SLA das filiais',true);geoTable(t2,filialStats);const t3=card('Ranking de corretores','Destaques comerciais simulados',true);geoTable(t3,brokerStats);const t4=card('Equipes','Resultados por equipe simulada',true);geoTable(t4,equipeStats);}if(['Ranking regional','Ranking por filial','Ranking de corretores'].includes(detailView)){const list=detailView==='Ranking regional'?regionStats:detailView==='Ranking por filial'?filialStats:brokerStats;const p=card('Ranking financeiro','VGV registrado');rankGraph(p,list);const q=card('Ranking comercial','Quantidade de vendas');rankGraph(q,list,'vendas');const t=card('Detalhamento do ranking','Classificação por VGV e qualidade',true);geoTable(t,list);t.append(button('Exportar ranking CSV',()=>exportCSV([['Posição','Nome','Leads','Vendas','VGV','Conversão (%)','Resposta média (min)','Sem resposta','Qualidade'],...list.map((x,i)=>[i+1,x.name,x.leads,x.vendas,x.vgv??'Indisponível',rate(x.conv),rate(x.sla),x.pendentes,qual(x)])],'CI360-ranking-REL001.csv'),'sec'));}
 if(detailView==='Carteira'){const p=card('Carteira detalhada','Registros mais recentes do filtro',true);table(p,['Cliente','Empreendimento','Canal','Etapa','Responsável','Valor potencial'],rows.slice().sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,100).map(x=>[x.nome,x.empreendimento,ch(x),chip(x.status),person(rkey(x)),money(x.valor_potencial)]));}
 if(detailView==='Hierarquia'){const p=card('Estrutura hierárquica','Vínculos ativos e superiores cadastrados',true);if(!u||!u.length)p.append(e('div','Nenhum vínculo disponível para esta sessão.','rempty'));else table(p,['Cargo','Ativos','Com superior'],group(u.filter(x=>x.ativo),x=>x.cargo).map(([key,c])=>[key,c,u.filter(x=>x.ativo&&x.cargo===key&&x.superior_id).length]));}
 const showFunnel=['Visão geral','Diretoria','Superintendência','Gerências','Corretores','Funil e conversões'].includes(detailView),showSLA=['Visão geral','Superintendência','Gerências','Corretores','Atendimento e SLA'].includes(detailView),showFinance=['Visão geral','Diretoria','Superintendência','Negociações e VGV'].includes(detailView),showMarketing=['Visão geral','Diretoria','Superintendência','Marketing e origens'].includes(detailView),showPeople=['Gerências','Corretores','Superintendência','Produtividade'].includes(detailView),showAgenda=['Gerências','Corretores','Agenda e visitas'].includes(detailView),showDecision=['Visão geral','Diretoria','Superintendência','Gerências','Apoio a decisões'].includes(detailView);
 if(showFunnel){const p=card('Evolução da carteira','Leads cadastrados e vendas da mesma coorte, por intervalo');vertical(p,timeline());const f=card('Funil comercial','Clique na etapa para filtrar o relatório');hbars(f,stageData,(s)=>{etapa.value=s;drawCached()})}
 if(showFinance){const p=card('VGV e carteira comercial','Valores registrados; VGV não representa receita');const vals=[['Potencial da carteira',pot],['Propostas em andamento',neg?soma(prop,x=>x.valor_proposto):null],['VGV registrado',vgv]];for(const [label,v] of vals){const rw=e('div','','rline');rw.append(e('small',label),e('strong',v===null?'Indisponível':money(v)));p.append(rw);if(v!==null){const tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*v/Math.max(1,...vals.map(x=>x[1]||0)))+'%';tr.append(f);tr.style.marginBottom='14px';p.append(tr)}}const p2=card('Comparativo entre períodos','Mesma duração: período atual versus anterior');vertical(p2,[['Anterior',prev.length,oldwin.length],['Atual',rows.length,win.length]],'Leads','Vendas');p2.append(e('div','VGV anterior: '+(previousVgv===null?'—':money(previousVgv))+' · VGV atual: '+(vgv===null?'—':money(vgv)),'rfoot'))}
 if(showMarketing){const p=card('Origem de captação','Participação dos canais nos leads');hbars(p,src);const t=card('Desempenho por canal','Conversão a partir dos status registrados');table(t,['Canal','Leads','Vendas','Conversão'],src.map(([name,n])=>{const w=win.filter(x=>ch(x)===name).length;return [name,n,w,pct(w,n)]}))}
 if(showSLA){const p=card('SLA de atendimento','Respondidos, pendentes recentes e pendentes há mais de 24h');hbars(p,[['Respondidos',respond.length],['Pendentes até 24h',wait.length-late.length],['Mais de 24h',late.length]]);const t=card('Acompanhamento de atendimento','Tempo médio: '+avg);hbars(t,[['Até 5 minutos',times.filter(x=>x<=5).length],['5–15 minutos',times.filter(x=>x>5&&x<=15).length],['15–60 minutos',times.filter(x=>x>15&&x<=60).length],['Acima de 60 min',times.filter(x=>x>60).length]]);t.append(e('p','Contatos vencidos: '+overdue.length,'rfoot'))}
 if(showPeople){const p=card('Ranking de responsáveis','Volume de leads na carteira',false);hbars(p,personRows.map(x=>[x[0],x[1]]));const f=card('Conversão por responsável','Vendas registradas, não desempenho histórico completo');hbars(f,personRows.map(x=>[x[0],x[3]]));const t=card('Produtividade detalhada','Dados por responsável real da empresa',true);table(t,['Responsável','Leads','Respondidos','Vendas','Conversão','Potencial'],personRows.map(x=>[...x.slice(0,5),money(x[5])]));if(u){const p2=card('Estrutura hierárquica','Cargos ativos e superiores cadastrados',true);table(p2,['Cargo','Ativos','Com superior'],group(u.filter(x=>x.ativo),x=>x.cargo).map(([key,c])=>[key,c,u.filter(x=>x.ativo&&x.cargo===key&&x.superior_id).length]))}}
 if(showAgenda){const p=card('Agenda por situação','Inclui compromissos futuros a partir do período selecionado');hbars(p,group(agenda||[],x=>x.status));const t=card('Próximos compromissos','Agenda registrada',true);if(!agenda)t.append(e('div','Agenda indisponível','rempty'));else table(t,['Compromisso','Tipo','Status','Data'],agenda.slice().sort((a,b)=>a.inicio.localeCompare(b.inicio)).slice(0,100).map(x=>[x.titulo,x.tipo,x.status,date(x.inicio)]))}
 if(showDecision){const p=card('Prioridades para decisão','Recomendações baseadas em regras dos indicadores',true);const pri=e('div','','rprior');for(const [t,n,msg] of [['Leads sem resposta há +24h',late.length,'Revisar atendimento e autorização de contato.'],['Retornos vencidos',overdue.length,'Reorganizar agenda e próximos contatos.'],['Propostas abertas',neg===null?'—':prop.length,'Acompanhar a negociação e previsão de fechamento.']]){const r=e('div','','rprio'),tx=e('div');tx.append(e('strong',t),e('small',msg));r.append(tx,e('b',String(n)));pri.append(r)}p.append(pri)}
 if(detailView==='Negociações e VGV'){const t=card('Negociações detalhadas','Registros no período de cadastro',true);if(!neg)t.append(e('div','Negociações indisponíveis','rempty'));else table(t,['Etapa','Situação','Pretendido','Proposto','Fechado','Encerramento'],neg.slice(0,100).map(x=>[x.etapa,x.status,money(x.valor_pretendido),x.valor_proposto==null?'—':money(x.valor_proposto),x.valor_fechado==null?'—':money(x.valor_fechado),date(x.encerrada_em)]))}
 if(['Visão geral','Funil e conversões','Corretores','Gerências','Atendimento e SLA'].includes(detailView)){const p=card('Carteira detalhada','Até 100 registros mais recentes do filtro atual',true);table(p,['Cliente','Empreendimento','Canal','Etapa','Responsável','Valor potencial'],rows.slice().sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,100).map(x=>[x.nome,x.empreendimento,ch(x),chip(x.status),person(rkey(x)),money(x.valor_potencial)]))}
 const toolbar=e('div','','rsection');toolbar.append(e('h3','Relatório do período'));const acts=e('div','','raction');acts.append(button('Exportar CSV',()=>exportCSV([['Empresa','Período','Indicador','Valor'],...[['Leads',rows.length],['Respondidos',respond.length],['Vendas',win.length],['Potencial',pot],['VGV',vgv??'Indisponível'],['Sem resposta',wait.length],['Resposta média',avg]].map(x=>[cc.nome,relDemoDias+' dias',...x])],'CI360-indicadores.csv'),'sec'),button('Exportar funil',()=>exportCSV([['Etapa','Quantidade'],...stageData],'CI360-funil.csv'),'sec'),button('Imprimir / PDF',()=>window.print(),'sec'));toolbar.append(acts);output.append(toolbar,e('div','Fonte: Supabase · Dados autorizados · Comparação pelo período de cadastro. Metas, ROI, comissões e hierarquia completa dependem de dados e permissões homologados.','rfoot'));
 }
 emp.onchange=load;periodo.onchange=load;canal.onchange=responsavel.onchange=etapa.onchange=filial.onchange=drawCached;regional.onchange=()=>{refreshFilial();drawCached()};load();
}
let PODE_DEMO=false,lic008Busy=false;
async function contasDemoTela(){
 if(!(authorized&&PODE_DEMO))return aviso('Você não tem permissão para Contas DEMO.');
 const atual=++seq;
 for(const id of ['submenus','indicadores','conteudo','aviso'])$(id).replaceChildren();
 $('titulo').textContent='Contas DEMO';$('breadcrumb').textContent=areas[area][1]+' / Contas DEMO';
 $('descricao').textContent='Vincule usuários já cadastrados no Supabase Auth.';
 for(const t of revTabs(area))revLink($('submenus'),area,t);
 const p=panel('Cadastrar conta DEMO');
 const form=e('form'),grid=e('div','','grid');
 const nome=e('input');nome.required=true;nome.maxLength=100;nome.placeholder='Nome do interessado';
 const email=e('input');email.type='email';email.required=true;email.placeholder='E-mail cadastrado no Auth';
 const dias=e('input');dias.type='number';dias.min='1';dias.max='365';dias.value='7';dias.required=true;
 field(grid,'Nome do usuário',nome);field(grid,'E-mail existente',email);field(grid,'Validade (dias)',dias);
 const submit=e('button','Vincular conta DEMO','btn-ok');submit.type='submit';
 const msg=e('p','','muted');msg.setAttribute('role','status');
 form.append(grid,submit,msg);p.append(form,e('p','A senha existente é mantida. O prazo começa no primeiro acesso demonstrativo.','muted'));
 const lista=panel('Licenças demonstrativas');const busca=e('input');busca.placeholder='Pesquisar nome ou e-mail';busca.setAttribute('aria-label','Pesquisar contas DEMO');
 const filtro=select([['','Todos os status'],['Aguardando primeiro acesso','Aguardando acesso'],['Ativa','Ativa'],['Vencida','Vencida'],['Bloqueada','Bloqueada']]);
 filtro.setAttribute('aria-label','Status da licença');
 const filtros=e('div','','grid');filtros.append(busca,filtro);const tabela=e('div');lista.append(filtros,tabela);
 let rows=[];
 const vivo=()=>authorized&&PODE_DEMO&&seq===atual&&p.isConnected;
 function desenhar(){
  if(!vivo())return;
  tabela.replaceChildren();$('indicadores').replaceChildren();
  metric('Contas DEMO',rows.length);metric('Ativas',rows.filter(x=>x.status==='Ativa').length);
  metric('Aguardando acesso',rows.filter(x=>x.status==='Aguardando primeiro acesso').length);
  metric('Vencidas / bloqueadas',rows.filter(x=>['Vencida','Bloqueada'].includes(x.status)).length);
  const q=busca.value.toLocaleLowerCase('pt-BR');
  revTabela(tabela,['Nome','E-mail','Tipo','Dias','Primeiro acesso','Vencimento','Status','Ações'],rows.filter(x=>(!filtro.value||x.status===filtro.value)&&[x.nome,x.email].join(' ').toLocaleLowerCase('pt-BR').includes(q)).map(x=>{
   const a=e('div','','actions');
   const prazo=e('input');prazo.type='number';prazo.min='1';prazo.max='365';prazo.value=String(x.validade_dias||7);prazo.style.width='80px';prazo.setAttribute('aria-label','Dias para renovar '+x.email);
   a.append(prazo,button('Renovar',()=>{if(prazo.reportValidity())acao('renovar',x.email,null,Number(prazo.value))},'sec'));
   if(x.status!=='Bloqueada')a.append(button('Bloquear',()=>acao('bloquear',x.email),'perigo'));
   a.append(button('Copiar link',async()=>{try{await navigator.clipboard.writeText('https://cedroipeimoveis.pages.dev/central-v48?demo=1');msg.textContent='Link de acesso copiado.'}catch{msg.textContent='https://cedroipeimoveis.pages.dev/central-v48?demo=1'}},'sec'));
   return [x.nome,x.email,'DEMO',x.validade_dias,lic008Fmt(x.primeiro_acesso_em),lic008Fmt(x.vencimento_em),x.status,a];
  }));
 }
 async function acao(a,mail,n=null,d=7){
  if(lic008Busy||!vivo())return;lic008Busy=true;submit.disabled=true;msg.textContent='Salvando...';
  try{rows=await lic008Rpc(a,mail,n,d);if(vivo()){msg.textContent='Alteração confirmada no banco.';desenhar();if(a==='vincular')form.reset()}}
  catch(err){if(vivo())msg.textContent=err.message}
  finally{lic008Busy=false;submit.disabled=false}
 }
 form.onsubmit=ev=>{ev.preventDefault();if(form.reportValidity())acao('vincular',email.value,nome.value.trim(),Number(dias.value))};
 busca.oninput=desenhar;filtro.onchange=desenhar;
 try{rows=await lic008Rpc('listar');desenhar()}catch(err){if(vivo())msg.textContent=err.message}
}

// ===== V221: Usuários e permissões da empresa =====
const CARGO_CLIENTES={administrador:'Todos os clientes da empresa',diretoria:'Todos os clientes da empresa',superintendencia:'Os próprios e os da equipe abaixo dele',gerente:'Os próprios e os da equipe abaixo dele',coordenador:'Os próprios e os da equipe abaixo dele',corretor:'Somente os próprios clientes'};
const CARGO_PODE={administrador:'Tudo, inclusive usuários e campanhas de WhatsApp',diretoria:'Tudo, inclusive campanhas de WhatsApp',superintendencia:'Acompanhar a equipe e atender clientes',gerente:'Acompanhar a equipe e atender clientes',coordenador:'Acompanhar a equipe e atender clientes, sem publicar',corretor:'Atender os próprios clientes'};
const CARGO_PADRAO=Object.fromEntries(Object.entries(CARGO_AREAS).map(([k,v])=>[k,[...v]]));
const areaExiste=(id,mods)=>!!areas[id]&&!['saas','mapas','midia'].includes(id)&&(!AREA_MOD[id]||mods.has(AREA_MOD[id]));
let PERM_ABRIR='';
let CARGO_EMP={}; // V319: padrão por cargo definido pelo ADM da empresa
const cargosDaEmpresa=async emp=>{const {data}=await db.rpc('ci360_cargos_areas',{p_empresa:emp});CARGO_EMP=data&&typeof data==='object'&&!Array.isArray(data)?data:{}};
const areasDoCargo=(c,mods=MODS)=>Object.keys(areas).filter(id=>(c!=='administrador'&&CARGO_EMP[c]?CARGO_EMP[c].includes(id):['administrador','diretoria'].includes(c)||(CARGO_PADRAO[c]||[]).includes(id))&&(!AREA_MOD[id]||(AREA_MOD[id]!=='plataforma'&&mods.has(AREA_MOD[id]))));
// V224: uma tela só para todas as empresas que a pessoa administra
let USU_EMPRESA='';
async function minhasEmpresas(){const {data}=await db.rpc('ci360_empresas_que_administro');return data?.length?data:[{imobiliaria_id:T,nome:EMPRESA,cargo:CARGO,site:location.origin}]}
async function usuariosDados(host,lista){
 const tela=[area,tab,T].join('|');host.replaceChildren(e('p','Carregando usuários...'));
 const res=await Promise.all(lista.map(async m=>{const {data,error}=await db.rpc('ci360_admin_usuarios_listar',{p_empresa:m.imobiliaria_id});return {m,data,error}}));
 if([area,tab,T].join('|')!==tela||!host.isConnected)return null;
 host.replaceChildren();const falhas=res.filter(x=>x.error||!x.data);
 if(falhas.length)host.append(e('p','Não foi possível carregar: '+falhas.map(x=>x.m.nome).join(', ')+'.','notice'));
 if(falhas.length===res.length)return null;
 const junta=k=>res.flatMap(x=>(x.data?.[k]||[]).map(u=>({...u,_e:x.m})));
 return {usuarios:junta('usuarios').filter(u=>u.tipo_licenca!=='DEMO'),convites:junta('convites'),porEmpresa:new Map(res.map(x=>[x.m.imobiliaria_id,x.data]))};
}
// V226: em tela estreita ou com zoom, cada pessoa vira um cartão e os botões ficam sempre à vista
function estiloUsuarios(){if(document.getElementById('estilo-usuarios'))return;const s=e('style');s.id='estilo-usuarios';s.textContent='@media(max-width:1200px){table.usu,table.usu tbody{display:block;width:100%}table.usu thead{display:none}table.usu tr{display:block;border:1px solid #dce4eb;border-radius:10px;padding:10px 12px;margin:0 0 10px}table.usu td{display:flex;gap:10px;border:0;padding:4px 0;overflow-wrap:anywhere;min-width:0}table.usu td[data-c]:not([data-c=""])::before{content:attr(data-c);flex:0 0 120px;color:#5b7083}table.usu td .actions{flex-wrap:wrap}}';document.head.append(s)}
function tabelaUsuarios(host,cols,linhas){estiloUsuarios();const sc=e('div','','scroll'),t=e('table','','usu'),h=t.createTHead().insertRow(),b=t.createTBody();for(const c of cols)h.append(e('th',c));for(const l of linhas){const tr=b.insertRow();for(const c of l){if(c instanceof Node&&c.tagName==='TD')tr.append(c);else tr.append(e('td',c||'—'))}[...tr.cells].forEach((c,i)=>c.dataset.c=cols[i]||'')}sc.append(t);host.append(sc)}
// V223: liberar pessoa nova, trocar cargo, desativar e cancelar convite direto na tela
const podeLiberar=m=>['administrador','diretoria'].includes(m.cargo);
const mensagemConvite=(x,t)=>'Olá, '+String(x.nome||'').split(' ')[0]+'! Seu acesso ao sistema da '+x._e.nome+' foi liberado.\n\n1. Abra este link: '+x._e.site+'/central-v48#convite='+t+'\n2. Confirme o seu WhatsApp e crie a sua senha\n\nO link é só seu, vale 48 horas e funciona uma vez. Não encaminhe para ninguém.';
async function copiarConvite(x){const {data,error}=await db.rpc('ci360_acesso_link_criar',{p_empresa:x._e.imobiliaria_id,p_email:x.email});if(error||!data?.token){aviso('Link não gerado: '+(error?.message||'tente de novo'));return}await copiarTexto(mensagemConvite(x,data.token))}
async function copiarTexto(t){try{await navigator.clipboard.writeText(t);aviso('Mensagem copiada. Cole no WhatsApp da pessoa.')}catch{prompt('Copie a mensagem:',t)}}
async function usuariosEmpresa(){
 const p=panel('Usuários das empresas');p.append(e('p','Pessoas com login no sistema. O que cada uma acessa está na aba Permissões.','muted'));
 const topo=e('div','','actions'),host=e('div');p.append(topo,host);host.append(e('p','Carregando...'));
 const emp=await minhasEmpresas();if(!host.isConnected)return;
 if(!emp.some(m=>m.imobiliaria_id===USU_EMPRESA))USU_EMPRESA='';
 const varias=emp.length>1,filtro=select([['','Todas as empresas'],...emp.map(m=>[m.imobiliaria_id,m.nome])]),busca=e('input');filtro.style.width='auto';filtro.value=USU_EMPRESA;filtro.setAttribute('aria-label','Empresa');busca.placeholder='Buscar nome ou e-mail';busca.style.maxWidth='260px';
 if(varias)topo.append(filtro);topo.append(busca);
 filtro.onchange=()=>{USU_EMPRESA=filtro.value;open('administracao','Usuários')};
 const escolhidas=emp.filter(m=>!USU_EMPRESA||m.imobiliaria_id===USU_EMPRESA),liberaveis=emp.filter(podeLiberar);
 const d=await usuariosDados(host,escolhidas);if(!d)return;
 $('indicadores').replaceChildren();metric('Empresas',escolhidas.length);metric('Acessos ativos',d.usuarios.filter(x=>x.ativo).length);metric('Nunca entraram',d.usuarios.filter(x=>x.ativo&&!x.ultimo_acesso_em).length);metric('Convites pendentes',d.convites.length);
 const editor=e('div'),cargosDe=m=>Object.entries(NOME_CARGO).filter(([c])=>m.cargo==='administrador'||!['administrador','diretoria'].includes(c));
 const campo=(f,l,v='',ph='')=>{const i=e('input');i.value=v;i.placeholder=ph;field(f,l,i);return i};
 const voltar=t=>{open('administracao','Usuários');aviso(t)};
 function nova(){
  const f=e('form','','panel');f.append(e('h4','Liberar acesso para uma pessoa'));
  const em=select([['','Escolha a empresa'],...liberaveis.map(m=>[m.imobiliaria_id,m.nome])]);em.required=true;em.value=USU_EMPRESA||(liberaveis.length===1?liberaveis[0].imobiliaria_id:'');field(f,'Empresa',em);
  const daEmpresa=()=>liberaveis.find(m=>m.imobiliaria_id===em.value);
  const n=campo(f,'Nome completo'),m=campo(f,'E-mail','','nome@exemplo.com'),w=campo(f,'WhatsApp com DDD','','(11) 99999-9999'),c=select([['','Escolha o cargo']]),dica=e('p','','muted');n.required=m.required=w.required=c.required=true;m.type='email';w.inputMode='tel';field(f,'Cargo',c);f.append(dica);
  em.onchange=()=>{const m=daEmpresa();c.replaceChildren(new Option('Escolha o cargo',''),...(m?cargosDe(m):[]).map(([k,v])=>new Option(v,k)));dica.textContent=''};em.onchange();
  c.onchange=()=>{dica.textContent=c.value?'Clientes: '+CARGO_CLIENTES[c.value]+'. Pode: '+CARGO_PODE[c.value]+'.':''};
  const k=campo(f,'CRECI (opcional)'),ok=e('button','Liberar acesso'),ac=e('div','','actions');ac.append(ok,button('Cancelar',()=>editor.replaceChildren(),'sec'));f.append(ac);
  f.onsubmit=async ev=>{ev.preventDefault();const m1=daEmpresa();if(!m1)return;
   if(['administrador','diretoria'].includes(c.value)&&!confirm(n.value.trim()+' vai ter acesso a tudo em '+m1.nome+'. Confirma?'))return;
   ok.disabled=true;const x={nome:n.value.trim(),email:m.value.trim().toLowerCase(),telefone:w.value};
   const {data,error}=await db.rpc('ci360_usuario_liberar',{p_empresa:m1.imobiliaria_id,p_nome:x.nome,p_email:x.email,p_telefone:x.telefone,p_cargo:c.value,p_creci:k.value.trim()||null});ok.disabled=false;
   if(error){aviso('Não foi liberado: '+error.message);return}
   voltar(data?.ja_tem_login?x.nome+' foi liberado em '+m1.nome+'. A pessoa já tem login e entra com a senha que já usa.':x.nome+' foi liberado em '+m1.nome+'. Agora clique em Copiar mensagem, na lista de convites, e mande para a pessoa.')};
  editor.replaceChildren(f);(em.value?n:em).focus();
 }
 if(liberaveis.length)host.append(button('+ Liberar pessoa',nova,'ok'));
 host.append(editor);
 function editar(u){
  const f=e('form','','panel');f.append(e('h4','Editar '+(u.nome||u.email)+' · '+u._e.nome));
  const c=campo(f,'CRECI',u.creci||'','Opcional'),w=campo(f,'WhatsApp com DDD',u.whatsapp?foneTela(u.whatsapp):'','(11) 99999-9999');c.maxLength=60;w.inputMode='tel';
  const mexe=podeLiberar(u._e)&&u.usuario_auth_id!==user.id&&(u._e.cargo==='administrador'||!['administrador','diretoria'].includes(u.cargo));let g=null;if(mexe){g=select(cargosDe(u._e));g.value=u.cargo;field(f,'Cargo',g)}
  const ok=e('button','Salvar'),ac=e('div','','actions');ac.append(ok,button('Cancelar',()=>editor.replaceChildren(),'sec'));f.append(ac);
  f.onsubmit=async ev=>{ev.preventDefault();
   if(g&&g.value!==u.cargo&&!confirm('Mudar '+u.nome+' de '+(NOME_CARGO[u.cargo]||u.cargo)+' para '+NOME_CARGO[g.value]+'?'))return;
   ok.disabled=true;let r=await db.rpc('ci360_admin_usuario_creci_salvar',{p_empresa:u._e.imobiliaria_id,p_usuario_id:u.id,p_creci:c.value.trim()||null,p_whatsapp:w.value.trim()||null});
   if(!r.error&&g&&g.value!==u.cargo)r=await db.rpc('ci360_usuario_acesso_alterar',{p_empresa:u._e.imobiliaria_id,p_usuario_id:u.id,p_cargo:g.value,p_ativo:u.ativo});
   ok.disabled=false;if(r.error){aviso('Não foi salvo: '+r.error.message);return}voltar('Cadastro de '+(u.nome||u.email)+' atualizado.')};
  editor.replaceChildren(f);f.scrollIntoView({block:'nearest'});c.focus();
 }
 async function situacao(u,ativo){
  if(!confirm(ativo?'Devolver o acesso de '+u.nome+' em '+u._e.nome+'?':'Desativar '+u.nome+' em '+u._e.nome+'? A pessoa deixa de ver os dados desta empresa.'))return;
  const {error}=await db.rpc('ci360_usuario_acesso_alterar',{p_empresa:u._e.imobiliaria_id,p_usuario_id:u.id,p_cargo:u.cargo,p_ativo:ativo});if(error){aviso('Não foi alterado: '+error.message);return}voltar(u.nome+(ativo?' foi reativado.':' foi desativado.'));
 }
 const tab1=e('div'),tab2=e('div');host.append(tab1);p.after(tab2);
 const listar=()=>{
  const t=busca.value.toLowerCase().trim(),bate=x=>!t||[x.nome,x.email,x._e.nome].join(' ').toLowerCase().includes(t);
  tab1.replaceChildren();tab2.replaceChildren();
  const us=d.usuarios.filter(bate),cv=d.convites.filter(bate),colE=varias?['Empresa']:[],celE=x=>varias?[x._e.nome]:[];
  if(!us.length)tab1.append(e('p',t?'Ninguém encontrado com essa busca.':'Nenhum usuário nesta empresa.'));
  else tabelaUsuarios(tab1,[...colE,'Nome','E-mail','Cargo','WhatsApp','CRECI','Situação','Último acesso',''],us.map(u=>{const a=e('td'),x=e('div','','actions');x.style.marginTop='0';x.append(button('Editar',()=>editar(u),'sec'),button('Permissões',()=>{USU_EMPRESA=u._e.imobiliaria_id;PERM_ABRIR=u.id;open('administracao','Permissões')},'sec'));if(podeLiberar(u._e)&&u.ativo&&!u.ultimo_acesso_em)x.append(button('Copiar link de acesso',()=>copiarConvite(u),'ok'));if(podeLiberar(u._e)&&u.usuario_auth_id!==user.id)x.append(u.ativo?button('Desativar',()=>situacao(u,false),'perigo'):button('Reativar',()=>situacao(u,true),'ok'));a.append(x);return [...celE(u),u.nome,u.email,NOME_CARGO[u.cargo]||u.cargo,u.whatsapp?foneTela(u.whatsapp):'',u.creci,tdTag(u.ativo?'Ativo':'Inativo',u.ativo),u.ultimo_acesso_em?quando(u.ultimo_acesso_em):'Nunca entrou',a]}));
  if(cv.length){const c=e('section','','panel');c.append(e('h3','Liberados que ainda não criaram a senha'));tab2.append(c);tabelaUsuarios(c,[...colE,'Nome','E-mail','Cargo','WhatsApp','Liberado em',''],cv.map(x=>{const a=e('td'),b=e('div','','actions');b.style.marginTop='0';b.append(button('Copiar mensagem',()=>copiarConvite(x),'ok'));
   if(podeLiberar(x._e))b.append(button('Cancelar convite',async()=>{if(!confirm('Cancelar o convite de '+(x.nome||x.email)+' em '+x._e.nome+'?'))return;const {error}=await db.rpc('ci360_usuario_convite_cancelar',{p_empresa:x._e.imobiliaria_id,p_email:x.email});if(error){aviso('Não foi cancelado: '+error.message);return}voltar('Convite cancelado.')},'perigo'));
   a.append(b);return [...celE(x),x.nome,x.email,NOME_CARGO[x.cargo]||x.cargo,x.telefone?foneTela(x.telefone):'',x.criado_em?quando(x.criado_em):'',a]}))}
 };
 busca.oninput=listar;listar();
 const so=escolhidas.length===1?escolhidas[0]:null,de=so&&d.porEmpresa.get(so.imobiliaria_id);
 if(de?.pode_editar_empresa){const q=panel('CRECI da empresa · '+so.nome),f=e('form');q.append(e('p','Aparece no site da empresa.','muted'));const i=campo(f,'CRECI',de.creci_empresa||'','Ex.: CRECI-SP 123456-J');i.maxLength=60;const ok=e('button','Salvar CRECI da empresa');f.append(ok);
  f.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;const {error}=await db.rpc('ci360_admin_empresa_creci_salvar',{p_empresa:so.imobiliaria_id,p_creci:i.value.trim()||null});ok.disabled=false;if(error){aviso('Não foi salvo: '+error.message);return}voltar('CRECI da empresa atualizado.')};q.append(f)}
 else if(varias&&!so)p.append(e('p','Para ver ou trocar o CRECI de uma empresa, escolha a empresa no filtro.','muted'));
}
async function permissoesEmpresa(){
 const nomeArea=id=>areas[id][1];
 const p=panel('O que cada pessoa acessa');p.append(e('p','O acesso depende do cargo e dos módulos contratados pela empresa.','muted'));
 const topo=e('div','','actions'),host=e('div');p.append(topo,host);host.append(e('p','Carregando...'));
 const emp=await minhasEmpresas();if(!host.isConnected)return;
 const m0=emp.find(m=>m.imobiliaria_id===USU_EMPRESA)||emp.find(m=>m.imobiliaria_id===T)||emp[0];
 if(emp.length>1){const f=select(emp.map(m=>[m.imobiliaria_id,m.nome]));f.style.width='auto';f.value=m0.imobiliaria_id;f.setAttribute('aria-label','Empresa');f.onchange=()=>{USU_EMPRESA=f.value;open('administracao','Permissões')};topo.append(e('span','Empresa: '),f)}
 const mm=m0.imobiliaria_id===T?null:await db.rpc('ci360_meus_modulos',{p_empresa:m0.imobiliaria_id}),mods=mm?new Set(mm.data||[]):MODS;if(!host.isConnected)return;
 await cargosDaEmpresa(m0.imobiliaria_id);
 const d=await usuariosDados(host,[m0]);
 if(d){
  const mostra=ADMIN_PLATAFORMA&&m0.imobiliaria_id===PLATAFORMA_ID,ativos=d.usuarios.filter(u=>u.ativo);
  const [ar,ex]=await Promise.all([db.rpc('ci360_usuarios_areas_listar',{p_empresa:m0.imobiliaria_id}),mostra?db.rpc('ci360_permissoes_extra_listar'):{data:[]}]);if(!host.isConnected)return;
  const proprias=new Map((ar.data||[]).map(x=>[x.usuario_id,x.areas])),extras=new Set((ex.data||[]).filter(i=>i.permissao==='contas_demo').map(i=>i.usuario_auth_id));
  const doUsuario=u=>u.cargo!=='administrador'&&proprias.has(u.id)?proprias.get(u.id).filter(id=>areaExiste(id,mods)):areasDoCargo(u.cargo,mods).filter(id=>areaExiste(id,mods));
  const podeMexer=u=>podeLiberar(m0)&&u.usuario_auth_id!==user.id&&u.cargo!=='administrador'&&(m0.cargo==='administrador'||u.cargo!=='diretoria');
  const editor=e('div');host.append(editor);
  const fim=t=>{open('administracao','Permissões');aviso(t)};
  function alterar(u){
   const f=e('form','','panel'),grid=e('div','','grid'),tem=new Set(doUsuario(u));f.append(e('h4','Permissões de '+u.nome+' · '+m0.nome),e('p','Marque o que esta pessoa pode abrir. Cargo: '+(NOME_CARGO[u.cargo]||u.cargo)+'. Clientes: '+(CARGO_CLIENTES[u.cargo]||'conforme o cargo')+'.','muted'));
   const cx=[];const caixa=(id,txt,on)=>{const l=e('label'),i=e('input');l.style.cssText='display:flex;gap:8px;align-items:center;padding:6px 0';i.type='checkbox';i.style.width='auto';i.checked=on;l.append(i,e('span',txt));grid.append(l);return i};
   for(const id of Object.keys(areas).filter(x=>areaExiste(x,mods)).sort((a,b)=>nomeArea(a).localeCompare(nomeArea(b),'pt-BR')))cx.push([id,caixa(id,nomeArea(id),tem.has(id))]);
   const cd=mostra?caixa('demo','Contas DEMO (liberar, renovar e bloquear)',extras.has(u.usuario_auth_id)):null;
   const ok=e('button','Salvar permissões'),ac=e('div','','actions');ac.append(ok);
   if(proprias.has(u.id))ac.append(button('Voltar ao padrão do cargo',async()=>{if(!confirm('Voltar '+u.nome+' ao padrão do cargo?'))return;const {error}=await db.rpc('ci360_usuario_areas_definir',{p_empresa:m0.imobiliaria_id,p_usuario_id:u.id,p_areas:null});if(error){aviso('Não foi alterado: '+error.message);return}fim(u.nome+' voltou ao padrão do cargo.')},'sec'));
   ac.append(button('Cancelar',()=>editor.replaceChildren(),'sec'));f.append(grid,ac);
   f.onsubmit=async ev=>{ev.preventDefault();const sel=cx.filter(x=>x[1].checked).map(x=>x[0]);
    const quer=cd?new Set(sel).add('equipes'):new Set(sel),final=cd&&cd.checked?[...quer]:sel;if(!final.length){aviso('Marque pelo menos um acesso.');return}
    ok.disabled=true;let q;const igual=final.length===tem.size&&final.every(x=>tem.has(x));
    if(!igual)q=await db.rpc('ci360_usuario_areas_definir',{p_empresa:m0.imobiliaria_id,p_usuario_id:u.id,p_areas:final});
    if(!q?.error&&cd&&cd.checked!==extras.has(u.usuario_auth_id))q=await db.rpc('ci360_permissao_demo_definir',{p_usuario:u.usuario_auth_id,p_liberar:cd.checked});
    ok.disabled=false;if(q?.error){aviso('Não foi salvo: '+q.error.message);return}fim('Permissões de '+u.nome+' salvas. Valem quando a pessoa abrir a Central de novo.')};
   editor.replaceChildren(f);f.scrollIntoView({block:'nearest'});
  }
  tabelaUsuarios(host,['Pessoa','Cargo','Clientes que vê','O que pode abrir',''],ativos.map(u=>{const c=e('td');if(podeMexer(u))c.append(button('Alterar permissões',()=>alterar(u),'ok'));else c.textContent=u.cargo==='administrador'?'Acesso total':'';
   const lista=doUsuario(u).map(nomeArea);if(mostra&&extras.has(u.usuario_auth_id))lista.push('Contas DEMO');
   return [u.nome,(NOME_CARGO[u.cargo]||u.cargo)+(proprias.has(u.id)?' (personalizado)':''),CARGO_CLIENTES[u.cargo]||'Cargo sem regra definida',u.cargo==='administrador'?'Tudo':lista.join(', '),c]}));
  if(PERM_ABRIR){const u=ativos.find(x=>x.id===PERM_ABRIR);PERM_ABRIR='';if(u&&podeMexer(u))alterar(u)}
 }
 const q=panel('O que cada cargo vê · '+m0.nome);
 const basico=c=>{const g=CARGO_EMP;CARGO_EMP={};const L=areasDoCargo(c,mods);CARGO_EMP=g;return L};
 import('./cargos-setup360.js?v=1').then(m=>{if(q.isConnected)m.cargosSetup({db,e,button,host:q,aviso,empresa:m0.imobiliaria_id,nomeEmpresa:m0.nome,cargos:Object.entries(NOME_CARGO).filter(x=>x[0]!=='administrador'),clientes:CARGO_CLIENTES,centrais:CENTRAIS.filter(x=>x[0]!=='sistema').map(x=>[x[2],x[4]]).concat([['Sistema',['integracoes']]]),nomeArea,basico,atual:CARGO_EMP,mods:id=>areaExiste(id,mods),pode:m0.cargo==='administrador',aoSalvar:(d,t)=>{open('administracao','Permissões');aviso(t)}})}).catch(()=>aviso('Não foi possível abrir o padrão dos cargos. Atualize a página.'));
}

// ===== V219: Cadastro de imóveis por data e galeria (tela de imóveis) =====
function cadastroPorData(){
 const p=panel('Meus imóveis');
 p.append(e('p','Busque um imóvel e abra o cadastro para consultar seus dados e a ficha pública.'));
 if(revPode('imoveis','Cadastrar imóvel')){const a=e('div','','actions');a.style.margin='0 0 14px';a.append(button('+ Cadastrar imóvel',()=>open('imoveis','Cadastrar imóvel'),'ok'),button('Importar da construtora',()=>open('imoveis','Importar'),'sec'));p.append(a)}
 if(!catalogOK){
  p.append(e('p','Catálogo indisponível. Não serão usados dados inventados.'));
  return;
 }
 const busca=e('input');
 busca.placeholder='Buscar empreendimento, construtora ou bairro';
 busca.setAttribute('aria-label','Buscar empreendimento');
 const view=e('div','','actions');
 const grid=e('div','','grid');
 const pg=e('div','','actions');
 let mode='galeria';
 let page=0;
 // V219: data do cadastro, mais novos primeiro e imóveis ainda não publicados da empresa
 const ordem=select([['novos','Mais novos primeiro'],['antigos','Mais antigos primeiro'],['nome','Nome (A a Z)']]);
 const quais=select([['','Todos'],['7','Cadastrados nos últimos 7 dias'],['30','Cadastrados nos últimos 30 dias'],['nao','Não publicados'],['preco','Sem preço'],['foto','Publicados sem foto']]);
 for(const [x,l] of [[ordem,'Ordem'],[quais,'Mostrar']]){x.style.width='auto';x.setAttribute('aria-label',l);x.onchange=()=>{page=0;draw()}}
 let itens=catalog.map(i=>({...i,_pub:true}));
 const empresa=T;
 db.from('imoveis').select('id,titulo,construtora,bairro,cidade,endereco,tipo,status,preco,quartos,area_min,area_max,dormitorios_opcoes,descricao,publicado,criado_em,imagens,propriedade_tipo').eq('imobiliaria_id',T).limit(1000).then(({data,error})=>{
  if(error||!data||T!==empresa||!p.isConnected)return;
  const porId=new Map(data.map(i=>[String(i.id),i]));
  for(const i of itens)i.criado_em=porId.get(String(i.id))?.criado_em||i.criado_em;
  const tem=new Set(itens.map(i=>String(i.id)));
  for(const i of data)if(!i.publicado&&!tem.has(String(i.id))&&(CARGO!=='corretor'||MEUS_IMOVEIS?.has(String(i.id))))itens.push({...i,capa_url:i.imagens?.[0],_pub:false});
  draw();
 });
 // V220: site que usa o catálogo de outra empresa também mostra a data
 db.rpc('ci360_imoveis_datas',{p_ids:catalog.map(i=>i.id).filter(Boolean)}).then(({data})=>{
  if(!data?.length||T!==empresa||!p.isConnected)return;
  const d=new Map(data.map(i=>[String(i.id),i.criado_em]));for(const i of itens)i.criado_em=i.criado_em||d.get(String(i.id));draw();
 });
 const lista=button('Lista',()=>{mode='lista';draw()});
 const galeria=button('Galeria',()=>{mode='galeria';draw()});
 view.append(ordem,quais,lista,galeria);
 const areaLabel=value=>Number(value)>0?`${Number(value).toLocaleString('pt-BR')} m²`:null;
 function draw(){
  grid.replaceChildren();pg.replaceChildren();
  lista.setAttribute('aria-pressed',String(mode==='lista'));
  galeria.setAttribute('aria-pressed',String(mode==='galeria'));
  grid.className=mode==='galeria'?'grid':'';
  const termo=busca.value.trim().toLowerCase();
  const q=quais.value,dia=i=>i.criado_em?Date.parse(i.criado_em):0;
  const rows=itens.filter(i=>[
   i.titulo,i.nome,i.bairro,i.cidade,i.construtora
  ].join(' ').toLowerCase().includes(termo)&&(!q||(q==='nao'?!i._pub:q==='preco'?!(Number(i.preco)>0):q==='foto'?i._pub&&!i.capa_url:dia(i)>Date.now()-Number(q)*864e5)));
  const nomeI=i=>String(i.titulo||i.nome||'');
  rows.sort((a,b)=>(ordem.value==='nome'?0:ordem.value==='novos'?dia(b)-dia(a):(dia(a)||Infinity)-(dia(b)||Infinity)||0)||nomeI(a).localeCompare(nomeI(b),'pt-BR'));
  page=Math.min(page,Math.max(0,Math.ceil(rows.length/12)-1));
  if(!rows.length)grid.append(e('p','Nenhum empreendimento encontrado.'));
  for(const i of rows.slice(page*12,page*12+12)){
   const card=e('article','','property');
   const src=i.capa_url;
   if(src&&mode==='galeria'){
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
   if(mode==='galeria'&&!card.querySelector('img')){const v=e('div','Sem foto','muted');v.style.cssText='display:grid;place-items:center;height:150px;background:#eef3f7;border-radius:8px';card.append(v)}
   card.append(e('h3',i.titulo||i.nome||'Empreendimento'));
   const info=e('p','','muted');
   info.append(e('span',i.criado_em?'Cadastrado em '+quando(i.criado_em):''));
   if(i.criado_em&&dia(i)>Date.now()-7*864e5)info.append(' ',e('span','Novo','tag'));
   if(!i._pub)info.append(' ',e('span','Não publicado','tag tag-alerta'));
   card.append(info);
   if(!i._pub&&i.propriedade_tipo==='corretor'&&i.imagens?.length&&revPode('imoveis','Cadastrar imóvel'))card.append(button('Publicar no site',async ev=>{const b=ev.currentTarget;b.disabled=true;const q=await db.rpc('ci360_imovel_fotos',{p_empresa:T,p_imovel:i.id,p_caminhos:[],p_publicar:true});if(q.error){b.disabled=false;aviso('Não foi possível publicar: '+q.error.message);return}await refresh();aviso((i.titulo||'Imóvel')+' publicado no site.')},'ok'));
   card.append(e('p',[i.bairro,i.cidade].filter(Boolean).join(' · ')));
   const price=Number(i.preco);
   card.append(e('p',price>0?
    price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):
    'Preço a consultar'));
   const details=e('details');
   details.append(e('summary','Ver cadastro do imóvel'));
   const fields=e('dl');
   const areas=[...new Set([areaLabel(i.area_min),areaLabel(i.area_max)].filter(Boolean))];
   const rooms=[...new Set((Array.isArray(i.dormitorios_opcoes)?i.dormitorios_opcoes:[])
    .map(Number).filter(value=>Number.isInteger(value)&&value>0))].sort((a,b)=>a-b);
   for(const [label,value] of [
    ['Construtora',i.construtora],['Endereço',i.endereco],['Tipo',i.tipo],
    ['Status',i.status],['Área',areas.join(' a ')],
    ['Dormitórios',rooms.join(' e ')||(Number(i.quartos)>0?i.quartos:null)]
   ]){
    fields.append(e('dt',label),e('dd',value||'Não informado'));
   }
   details.append(fields,e('h4','Descrição do imóvel'),e('p',String(i.descricao??'').trim()||'Descrição ainda não cadastrada.'));
   if(i.id&&i._pub){
    const link=e('a','Abrir ficha pública');
    link.href='/imovel.html?id='+encodeURIComponent(i.id);
    details.append(link);
   }
   card.append(details);
   if(i._pub){
   card.append(button('Criar campanha',()=>{
    open('marketing','Criar campanha');setProperty(i.id);
   }));
   card.append(button('Criar roteiro',()=>{
    open('studio','Criar roteiro');setProperty(i.id);
   }));
   }
   grid.append(card);
  }
  const back=button('Anterior',()=>{page--;draw()});
  back.disabled=page===0;
  const next=button('Próxima',()=>{page++;draw()});
  next.disabled=(page+1)*12>=rows.length;
  pg.append(back,e('span',`${rows.length} imóveis · página ${page+1}`),next);
 }
 busca.oninput=()=>{page=0;draw()};
 p.append(busca,view,grid,pg);draw();
}

// ===== V216: Disparos WhatsApp — controle das campanhas enviadas (somente consulta, não envia nada) =====
async function disparosWhatsApp(){
 const p=panel('Disparos WhatsApp');
 p.append(e('p','Campanhas enviadas pelo WhatsApp e a situação de cada contato.','muted'));
 const canal=e('div');p.append(canal);let podeParar=false;
 db.rpc('ci360_disparo_situacao',{p_empresa:T}).then(({data:s})=>{
  if(!s?.pode)return;podeParar=true;
  if(s.conectado)canal.append(e('p','Número de disparo: '+foneTela(s.telefone)+' · hoje: '+s.enviados_hoje+' de '+s.limite+' envios','muted'),button('Nova campanha',()=>novaCampanhaWhatsApp(s),'ok'));
  else canal.append(e('p','O número de disparo desta empresa ainda não está conectado'+(s.telefone?' (cadastrado: '+foneTela(s.telefone)+')':'')+'. A empresa precisa de um chip próprio para campanhas. Depois de conectado, o botão Nova campanha aparece aqui.','notice'));
  if(rows.length)desenhar();
 });
 const busca=e('input');busca.placeholder='Buscar campanha, nome ou telefone';busca.style.maxWidth='340px';
 const filtro=select([['','Todas as situações'],...['Respondeu','Não quer receber','Sem resposta','Na fila','Erro no envio','Cancelado'].map(x=>[x,x])]);filtro.style.width='auto';
 const bar=e('div','','actions');bar.append(busca,filtro,button('Atualizar',()=>carregar(),'sec'));
 const lista=e('div');p.append(bar,lista);
 const tela=[area,tab,T].join('|');let rows=[];const abertas=new Set();
 const dt=d=>d?new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
 const n=(l,s)=>l.filter(x=>x.situacao===s).length;
 async function carregar(quieto){
  if(quieto!==true)lista.replaceChildren(e('p','Carregando disparos...'));
  const {data,error}=await db.rpc('ci360_disparos_listar',{p_empresa:T});
  if([area,tab,T].join('|')!==tela)return;
  if(quieto===true&&(error||JSON.stringify(data||[])===JSON.stringify(rows)))return;
  if(error){lista.replaceChildren(e('p','Não foi possível carregar: '+error.message));return}
  rows=data||[];if(rows.length&&!abertas.size)abertas.add(rows[0].campanha_id);desenhar();
 }
 function desenhar(){
  lista.replaceChildren();$('indicadores').replaceChildren();
  metric('Campanhas',new Set(rows.map(r=>r.campanha_id)).size);metric('Enviadas',rows.filter(r=>r.enviado_em).length);
  metric('Responderam',n(rows,'Respondeu'));metric('Não querem receber',n(rows,'Não quer receber'));metric('Sem resposta',n(rows,'Sem resposta'));
  const termo=busca.value.toLowerCase().trim();
  const vis=rows.filter(r=>(!filtro.value||r.situacao===filtro.value)&&(!termo||[r.campanha,r.nome,r.telefone].join(' ').toLowerCase().includes(termo)));
  if(!vis.length){lista.append(e('p',rows.length?'Nenhum contato com esse filtro.':'Nenhum disparo registrado ainda.','muted'));return}
  for(const id of [...new Set(vis.map(r=>r.campanha_id))]){
   const g=vis.filter(r=>r.campanha_id===id),todos=rows.filter(r=>r.campanha_id===id),c=g[0];
   const d=e('details','','panel');d.open=abertas.has(id)||!!termo||!!filtro.value;
   d.ontoggle=()=>{d.open?abertas.add(id):abertas.delete(id)};
   d.append(e('summary',c.campanha+' · início '+dt(c.inicio)+' · '+todos.length+' contatos · '+n(todos,'Respondeu')+' responderam · '+n(todos,'Não quer receber')+' não querem · '+n(todos,'Sem resposta')+' sem resposta'));
   const sc=e('div','','scroll'),tb=e('table'),th=e('tr');
   for(const x of ['Cliente','WhatsApp','Enviado em','Situação','Etapa no funil','Última resposta',''])th.append(e('th',x));
   const head=e('thead'),body=e('tbody');head.append(th);tb.append(head,body);
   for(const r of g){
    const tr=e('tr');const sit=e('td');sit.append(e('span',r.situacao,'tag'+(r.situacao==='Não quer receber'||r.situacao==='Erro no envio'?' tag-alerta':'')));
    tr.append(e('td',r.nome||'Sem nome'),e('td',foneTela(r.telefone)),e('td',dt(r.enviado_em)),sit,e('td',r.etapa||'—'),e('td',r.resposta||'—'));
    const ac=e('td');if(r.situacao!=='Não quer receber'){const z=e('a','Abrir WhatsApp');z.href='https://wa.me/'+String(r.telefone||'').replace(/\D/g,'');z.target='_blank';z.rel='noopener';ac.append(z)}
    tr.append(ac);body.append(tr);
   }
   sc.append(tb);d.append(sc);
   if(podeParar&&n(todos,'Na fila')){const b=button('Parar envio ('+n(todos,'Na fila')+' na fila)',async()=>{
    if(!confirm('Parar esta campanha? As mensagens já enviadas não voltam.'))return;b.disabled=true;
    const {error}=await db.rpc('ci360_disparo_cancelar',{p_empresa:T,p_campanha:id});aviso(error?'Não foi possível parar: '+error.message:'Envio parado.');carregar()},'perigo');d.append(b)}
   lista.append(d);
  }
 }
 busca.oninput=desenhar;filtro.onchange=desenhar;
 await carregar();autoAtualizar(p,()=>carregar(true));
}

// ===== V217: Nova campanha de WhatsApp (sai do número da própria empresa, pelo servidor) =====
async function novaCampanhaWhatsApp(sit){
 $('conteudo').replaceChildren();$('indicadores').replaceChildren();aviso();
 const empresa=T,tela=[area,tab,T].join('|');
 const p=panel('Nova campanha de WhatsApp');p.append(button('← Voltar aos disparos',()=>open(area,area==='ia'?'Campanhas':'Disparos WhatsApp'),'sec'));
 const campo=(host,txt,el)=>{const l=e('label','','field');l.append(e('span',txt),el);host.append(l);return el};
 const s1=panel('1. Dados da campanha'),nome=campo(s1,'Nome da campanha',e('input'));nome.maxLength=100;nome.placeholder='Exemplo: Itaquera 3 - Janeiro';
 const imv=campo(s1,'Empreendimento',select([['','Carregando...']]));
 const s2=panel('2. Para quem enviar'),bar=e('div','','actions'),busca=e('input'),etapa=select([['','Todas as etapas']]),origem=select([['','Todas as origens']]),sit2=select([['livre','Só quem pode receber'],['','Mostrar todos']]);
 busca.placeholder='Buscar nome ou telefone';busca.style.maxWidth='260px';for(const x of [etapa,origem,sit2])x.style.width='auto';
 const cont=e('p','','muted'),sc=e('div','','scroll');sc.style.maxHeight='420px';bar.append(busca,etapa,origem,sit2);s2.append(bar,cont,sc);
 const s3=panel('3. Mensagem'),msg=e('textarea');msg.maxLength=1000;msg.setAttribute('aria-label','Mensagem da campanha');s3.append(msg,e('p','{nome} vira o primeiro nome de cada cliente. Diga sempre como a pessoa pode parar de receber.','muted'));
 const s4=panel('4. Conferir e enviar'),ver=e('div');ver.style.cssText='background:#e3f6d8;border-radius:10px;padding:12px;white-space:pre-wrap;max-width:520px;line-height:1.45';
 const quandoI=e('input');quandoI.type='datetime-local';quandoI.style.maxWidth='260px';
 s4.append(e('p','Como o cliente vai receber:','muted'),ver);campo(s4,'Começar em (vazio = agora)',quandoI);
 const res=e('p'),st=e('p');st.setAttribute('role','status');const acts=e('div','','actions');s4.append(res,acts,st);
 let pub=[],mexeu=false;const marc=new Set();
 const restam=Math.max(0,sit.limite-sit.enviados_hoje);
 const modelo=()=>{const i=imoveis.find(x=>x.id===imv.value);return 'Oi, {nome}! Aqui é '+(T===PLATAFORMA_ID?'o Adeildo, '+(i?.construtora==='Kazzas'?'corretor Kazzas':'da CedroIpê Imóveis'):'da '+EMPRESA)+'. Estou com '+(i?'o '+i.titulo+(i.bairro?', em '+i.bairro:''):'um lançamento')+'. Posso te mandar os detalhes? Se não tiver interesse, é só me avisar que não envio mais.'};
 let imoveis=[];
 function previa(){if(!mexeu)msg.value=modelo();const c=pub.find(x=>marc.has(x.lead_id));ver.textContent=msg.value.replaceAll('{nome}',c?String(c.nome||'').trim().split(/\s+/)[0]||'Maria':'Maria');
  const q=marc.size;res.textContent=q+(q===1?' cliente escolhido':' clientes escolhidos')+' · um envio por vez, de segunda a sábado, das 9h às 18h · limite de '+sit.limite+' por dia ('+restam+' ainda hoje)';b2.disabled=!q}
 function desenhar(){
  const t=busca.value.toLowerCase().trim(),num=t.replace(/\D/g,'');
  const vis=pub.filter(r=>(!sit2.value||!r.bloqueio)&&(!etapa.value||r.etapa===etapa.value)&&(!origem.value||r.origem===origem.value)&&(!t||String(r.nome||'').toLowerCase().includes(t)||(num&&String(r.telefone||'').includes(num))));
  const livres=pub.filter(r=>!r.bloqueio).length;cont.textContent=livres+' de '+pub.length+' clientes podem receber · '+marc.size+' escolhidos (até 50 por campanha)';
  const tb=e('table'),h=e('tr');for(const x of ['','Cliente','WhatsApp','Etapa','Origem','Situação'])h.append(e('th',x));const th=e('thead'),bd=e('tbody');th.append(h);tb.append(th,bd);
  for(const r of vis.slice(0,300)){const tr=e('tr'),c=e('input');c.type='checkbox';c.style.width='auto';c.checked=marc.has(r.lead_id);c.disabled=!!r.bloqueio;c.setAttribute('aria-label','Escolher '+(r.nome||'cliente'));
   c.onchange=()=>{if(c.checked&&marc.size>=50){c.checked=false;st.textContent='Escolha até 50 clientes por campanha.';return}c.checked?marc.add(r.lead_id):marc.delete(r.lead_id);cont.textContent=livres+' de '+pub.length+' clientes podem receber · '+marc.size+' escolhidos (até 50 por campanha)';previa()};
   const a=e('td');a.append(c);const z=e('td');z.append(e('span',r.bloqueio||'Pode receber','tag'+(r.bloqueio?' tag-alerta':'')));
   tr.append(a,e('td',r.nome||'Sem nome'),e('td',foneTela(r.telefone)),e('td',r.etapa||'—'),e('td',r.origem||'—'),z);bd.append(tr)}
  sc.replaceChildren(vis.length?tb:e('p','Nenhum cliente com esse filtro.','muted'));
 }
 async function enviar(teste){
  st.textContent='';if(nome.value.trim().length<3){st.textContent='Dê um nome para a campanha.';nome.focus();return}
  if(!imv.value){st.textContent='Escolha o empreendimento.';imv.focus();return}
  const ini=quandoI.value?new Date(quandoI.value):null;
  if(!teste&&!confirm('Enviar "'+nome.value.trim()+'" para '+marc.size+(marc.size===1?' cliente':' clientes')+' pelo número '+foneTela(sit.telefone)+(ini?', a partir de '+ini.toLocaleString('pt-BR'):', começando agora')+'?'))return;
  b1.disabled=b2.disabled=true;st.textContent=teste?'Enviando o teste...':'Colocando na fila...';
  const {data,error}=await db.rpc('ci360_disparo_criar',{p_empresa:empresa,p_nome:nome.value.trim(),p_imovel:imv.value,p_mensagem:msg.value.trim(),p_leads:teste?[]:[...marc],p_inicio:(ini||new Date()).toISOString(),p_teste:teste});
  if([area,tab,T].join('|')!==tela)return;
  b1.disabled=false;b2.disabled=!marc.size;
  if(error){st.textContent='Não foi possível: '+error.message;return}
  if(teste){st.textContent='Teste na fila. Chega em até 2 minutos no próprio número '+foneTela(sit.telefone)+' (conversa com você mesmo).';return}
  open(area,area==='ia'?'Campanhas':'Disparos WhatsApp');aviso('Campanha aprovada: '+data.envios+' na fila'+(data.fora?' e '+data.fora+' fora, porque não podem receber agora':'')+'.');
 }
 const b1=button('Enviar teste para mim',()=>enviar(true),'sec'),b2=button('Aprovar e enviar',()=>enviar(false),'ok');acts.append(b1,b2);
 msg.oninput=()=>{mexeu=true;previa()};imv.onchange=previa;busca.oninput=etapa.onchange=origem.onchange=sit2.onchange=desenhar;previa();sc.append(e('p','Carregando clientes...'));
 const [im,pb]=await Promise.all([db.from('imoveis').select('id,titulo,bairro,construtora').eq('imobiliaria_id',empresa).eq('publicado',true).order('titulo'),db.rpc('ci360_disparo_publico',{p_empresa:empresa})]);
 if([area,tab,T].join('|')!==tela)return;
 if(im.error||pb.error){st.textContent='Não foi possível carregar: '+(im.error||pb.error).message;sc.replaceChildren();return}
 imoveis=im.data||[];pub=pb.data||[];imv.replaceChildren(new Option('Escolha o empreendimento',''),...imoveis.map(i=>new Option(i.titulo,i.id)));
 for(const [el,k] of [[etapa,'etapa'],[origem,'origem']])for(const v of [...new Set(pub.map(r=>r[k]).filter(Boolean))].sort())el.append(new Option(v,v));
 desenhar();previa();
}

// ===== V106: Tela inteligente (bater o olho): números com comparação, gráficos e alertas =====
let PERIODO=30;
const NS='http://www.w3.org/2000/svg';
const svg=(tag,at={})=>{const n=document.createElementNS(NS,tag);for(const k in at)n.setAttribute(k,at[k]);return n};
function kpiCard(label,valor,antes,dica){
 const c=e('div','','kpi');c.append(e('span',label),e('strong',valor==null?'—':String(valor)));
 if(antes!=null&&valor!=null){const dlt=valor-antes;const pct=antes?Math.round(dlt/antes*100):null;
  const t=dlt===0?'igual ao período anterior':(dlt>0?'▲ ':'▼ ')+Math.abs(dlt)+(pct!=null?' ('+Math.abs(pct)+'%)':'')+' vs período anterior';
  c.append(e('small',t,dlt>0?'up':dlt<0?'down':'muted'))}
 else if(dica)c.append(e('small',dica,'muted'));
 $('indicadores').append(c);
}
function graficoDias(serie){
 const W=760,H=180,pad=24,max=Math.max(1,...serie.map(x=>x.n)),bw=(W-pad*2)/serie.length;
 const g=svg('svg',{viewBox:`0 0 ${W} ${H+24}`,class:'chart',role:'img','aria-label':'Clientes novos por dia'});
 for(const f of [0,.5,1]){const y=H-(H-pad)*f;g.append(svg('line',{x1:pad,x2:W-pad,y1:y,y2:y,class:'grid'}));
  const t=svg('text',{x:2,y:y+4,class:'ax'});t.textContent=Math.round(max*f);g.append(t)}
 serie.forEach((x,i)=>{const h=(H-pad)*x.n/max;const r=svg('rect',{x:pad+i*bw+2,y:H-h,width:Math.max(2,bw-4),height:h,rx:3,class:'bar'});
  const tt=svg('title');tt.textContent=x.dia.split('-').reverse().join('/')+': '+x.n+' cliente(s)';r.append(tt);g.append(r);
  const passo=Math.ceil(serie.length/8);if(i%passo===0&&serie.length-1-i>=passo/2||i===serie.length-1){const t=svg('text',{x:pad+i*bw+bw/2,y:H+16,class:'ax','text-anchor':'middle'});t.textContent=x.dia.slice(8)+'/'+x.dia.slice(5,7);g.append(t)}});
 return g;
}
function barras(itens,vazio){
 const box=e('div','','hbars');
 if(!itens.length){box.append(e('p',vazio,'muted'));return box}
 const max=Math.max(...itens.map(x=>x.n));
 for(const x of itens){const r=e('div','','hbar');r.append(e('span',x.nome));const tr=e('div','','trilho');const b=e('i');b.style.width=Math.max(3,x.n/max*100)+'%';tr.append(b);r.append(tr,e('b',String(x.n)));box.append(r)}
 return box;
}
async function painelInteligente(){
 const topo=e('div','','actions');topo.style.margin='0 0 6px';
 for(const d of [7,30,90])topo.append(button(d+' dias',()=>{PERIODO=d;render()},PERIODO===d?'':'sec'));
 $('conteudo').append(topo);
 const {data,error}=await db.rpc('ci360_painel_inteligente',{p_empresa:T,p_dias:PERIODO});
 if(error||!data){panel('Painel').append(e('p','Não foi possível carregar: '+(error?.message||'sem resposta')));return}
 const n=data.numeros||{},a=data.atencao||{};
 kpiCard('Clientes novos',n.novos,n.novos_antes);
 kpiCard('Conversas no período',n.conversas,n.conversas_antes);
 kpiCard('Em andamento',n.em_andamento,null,'atendimento, visita ou proposta');
 kpiCard('Vendas (Ganho)',n.ganhos,n.ganhos_antes);
 kpiCard('1ª resposta (média)',n.resposta_media_min==null?null:n.resposta_media_min+' min',null,n.resposta_media_min==null?'sem dados no período':'tempo até a 1ª resposta');
 // Precisa de atenção
 const at=panel('Precisa de atenção agora');
 const grid=e('div','','alertas');
 const alerta=(qtd,titulo,texto,acao)=>{const c=e('article','','alerta'+(qtd>0?' ativo':''));c.append(e('strong',String(qtd??0)),e('b',titulo),e('small',texto));
  if(qtd>0&&acao)c.append(button('Ver no funil',acao,'sec'));grid.append(c)};
 const irFunil=()=>open('leads','Funil');
 alerta(a.sem_resposta_24h,'Sem resposta há +24h','Clientes novos que autorizaram contato e ninguém respondeu.',irFunil);
 alerta(a.parados_7d,'Parados há +7 dias','Em atendimento, visita ou proposta sem conversa recente.',irFunil);
 alerta(a.contato_vencido,'Retorno vencido','Data de próximo contato já passou.',irFunil);
 alerta(a.sem_autorizacao,'Sem autorização','Novos sem consentimento: só fale se ele procurar a empresa.',null);
 at.append(grid);
 const g1=panel('Clientes novos por dia · últimos '+data.dias+' dias');g1.append(graficoDias(data.por_dia||[]));
 const dois=e('div','','grid');
 const etapas=Object.entries(data.por_etapa||{}).map(([nome,n])=>({nome,n})).sort((x,y)=>ETAPAS.indexOf(x.nome)-ETAPAS.indexOf(y.nome));
 for(const [t,it,v] of [['Funil por etapa',etapas,'Sem clientes.'],['De onde vêm (período)',data.por_origem||[],'Sem clientes no período.'],['Distribuição por corretor (período)',data.por_corretor||[],'Nenhum cliente distribuído pelo rodízio no período.']]){
  const pp=e('section','','panel');pp.append(e('h2',t),barras(it,v));dois.append(pp)}
 $('conteudo').append(dois);
 const ac=panel('Acesso rápido');const bar=e('div','','actions');
 for(const id of ['leads','equipes','marketing','imoveis','saas','integracoes'])if(liberada(id))bar.append(button(areas[id][1],()=>open(id),'sec'));
 ac.append(bar);
}

// ===== V107: motor das telas inteligentes (um formato para todas as áreas) =====
const TELA={'ia|Resumo':'ia','ia|SLA':'ia','agenda|Resumo':'agenda','negociacoes|Resumo':'negociacoes','imoveis|Resumo':'imoveis',
 'marketing|Resumo':'marketing','marketing|Tráfego pago':'marketing','redes|Resumo':'marketing','conteudo|*':'marketing',
 'equipes|Resumo':'equipes','equipes|Desempenho':'equipes','documentos|Resumo':'documentos','juridico|Resumo':'documentos',
 'financeiro|Resumo':'financeiro','leads|Resumo':'leads','leads|Temperatura':'leads','leads|Recuperação':'leads','comercial|Resumo':'leads','comercial|Conversões':'leads'};
const fmt=(v,f)=>v==null?null:f==='brl'?Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}):f==='pct'?String(v).replace('.',',')+'%':f==='min'?v+' min':Number(v).toLocaleString('pt-BR');
// V308: totais do funil, no Resumo
async function totaisFunil(host){
 const {data,error}=await db.rpc('ci360_funil_listar',{p_empresa:T});if(!host.isConnected)return;if(error){host.append(e('p','Não foi possível carregar: '+error.message));return}
 const R=data||[],n=s=>R.filter(r=>r.status===s).length,g=e('div','','kresumo');for(const [t,q] of [['Total de clientes',R.length],...ETAPAS.filter(x=>x!=='Concluído'||n(x)).map(x=>[x,n(x)]),['Sem autorização de contato',R.filter(r=>!r.consentimento).length]]){const c=e('div');c.append(e('span',t),e('strong',String(q)));g.append(c)}host.append(g);
}
async function telaInteligente(k){
 if(k==='leads'&&tab==='Resumo'){const h=panel('Todos os clientes do funil');h.append(e('p','Total guardado no sistema, sem filtro de período.','muted'));totaisFunil(h)}
 const topo=e('div','','actions');topo.style.margin='0 0 6px';
 for(const d of [7,30,90])topo.append(button(d+' dias',()=>{PERIODO=d;render()},PERIODO===d?'':'sec'));
 $('conteudo').append(topo);
 const {data,error}=await db.rpc('ci360_tela',{p_empresa:T,p_area:k,p_dias:PERIODO});
 if(error||!data){panel('Painel').append(e('p','Não foi possível carregar: '+(error?.message||'sem resposta')));return}
 for(const n of data.numeros||[]){
  const c=e('div','','kpi');c.append(e('span',n.rotulo),e('strong',fmt(n.valor,n.formato)??'—'));
  if(n.antes!=null&&n.valor!=null){const dlt=Number(n.valor)-Number(n.antes);const pct=Number(n.antes)?Math.round(dlt/Number(n.antes)*100):null;
   c.append(e('small',dlt===0?'igual ao período anterior':(dlt>0?'▲ ':'▼ ')+fmt(Math.abs(dlt),n.formato)+(pct!=null?' ('+Math.abs(pct)+'%)':'')+' vs período anterior',dlt>0?'up':dlt<0?'down':'muted'))}
  else if(n.dica)c.append(e('small',n.dica,'muted'));
  $('indicadores').append(c);
 }
 if((data.alertas||[]).length){
  const at=panel('Precisa de atenção agora');const grid=e('div','','alertas');
  for(const a of data.alertas){const c=e('article','','alerta'+(a.qtd>0?' ativo':''));c.append(e('strong',String(a.qtd??0)),e('b',a.titulo),e('small',a.texto));
   if(a.qtd>0&&a.ir&&liberada(a.ir)&&a.ir!==area)c.append(button('Abrir '+areas[a.ir][1],()=>open(a.ir,a.ir==='leads'?'Funil':undefined),'sec'));
   grid.append(c)}
  at.append(grid);
 }
 const caixa=e('div','','grid');
 for(const g of data.graficos||[]){
  if(g.tipo==='dias'){const pp=panel(g.titulo+' · últimos '+data.dias+' dias');
   if(!(g.itens||[]).some(x=>x.n>0))pp.append(e('p','Nenhum registro no período. Quando houver movimento, o gráfico aparece aqui.','muted'));else pp.append(graficoDias(g.itens));}
  else{const pp=e('section','','panel');pp.append(e('h2',g.titulo),barras(g.itens||[],g.vazio||'Sem dados.'));caixa.append(pp)}
 }
 if(caixa.childElementCount)$('conteudo').append(caixa);
}

// ===== V111: Publicações automáticas (Facebook e Instagram) =====
const SUPA_PUB='https://wrumtnnumqnchbrjagil.supabase.co/storage/v1/object/public/ci360-publicacoes/';
const ST_PUB={rascunho:['Rascunho',''],agendado:['Agendado','tag-ok'],publicando:['Publicando…','tag-alerta'],aguardando_instagram:['Instagram processando…','tag-alerta'],
 publicado:['Publicado','tag-ok'],parcial:['Publicado em parte','tag-alerta'],erro:['Erro','tag-erro'],cancelado:['Cancelado','']};
async function publicacoes(){
 const p=panel('Publicações automáticas');
 const holder=e('div');p.append(holder);holder.append(e('p','Carregando...'));
 const {data,error}=await db.rpc('ci360_publicacoes_listar',{p_empresa:T});
 if(error||!data){holder.replaceChildren(e('p','Não foi possível carregar: '+(error?.message||'sem resposta')));return}
 holder.replaceChildren();
 const con=data.conexao;
 // V113: conexão com um clique (login da Meta); a chave fica guardada no servidor
 const caixa=e('div',con&&con.ativo?'':'', con&&con.ativo?'panel':'notice');caixa.style.marginTop='0';
 if(con&&con.ativo){caixa.append(e('b','✅ Conectado'),document.createTextNode(' · Facebook: '+(con.pagina||con.pagina_id||'—')+' · Instagram: '+(con.instagram?'@'+con.instagram:(con.instagram_id?'ligado':'não ligado'))+'. Agende e o sistema posta sozinho.'))}
 else caixa.append(e('b','Facebook e Instagram não conectados. '),document.createTextNode('Os vídeos ficam em rascunho até conectar.'));
 if(['administrador','diretoria'].includes(CARGO)){caixa.append(document.createTextNode(' '),button(con&&con.ativo?'Reconectar':'Conectar Facebook e Instagram',async()=>{
   const r=await db.rpc('ci360_meta_iniciar',{p_empresa:T});if(r.error){aviso('Não foi possível iniciar: '+r.error.message);return}
   const q=new URLSearchParams({client_id:cfg.metaAppId||'2248470059062674',redirect_uri:location.origin+'/api/meta/retorno',state:r.data,response_type:'code'});
   if(cfg.metaConfigId)q.set('config_id',cfg.metaConfigId);else q.set('scope','pages_show_list,pages_read_engagement,pages_manage_posts,pages_read_user_content,pages_manage_engagement,pages_messaging,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_messages,business_management');
   location.href='https://www.facebook.com/v27.0/dialog/oauth?'+q},con&&con.ativo?'sec':'ok'))}
 caixa.append(document.createTextNode(' '),button('Conexões de todas as empresas',()=>open('redes','Conexões'),'sec'));
 holder.append(caixa);
 // V131: modo de postagem da empresa — manual (com aprovação) ou automático (a fábrica agenda sozinha nos horários)
 {const m=await db.rpc('ci360_publicacao_modo',{p_empresa:T});
  if(!m.error&&m.data){const x=m.data;const hs=(x.horarios||[]).join(' · ')||'horários padrão da empresa';
   const bx=e('div','',x.automatico?'panel':'notice');bx.style.marginTop='8px';
   bx.append(e('b',x.automatico?'⚡ Postagem automática ligada':'✋ Postagem manual (com aprovação)'),
    document.createTextNode(x.automatico?' · Cada vídeo da fábrica é agendado sozinho e sai nos horários: '+hs+'. ':' · Os vídeos da fábrica esperam em "A aprovar" até alguém aprovar. '));
   // chave liga/desliga: LIGADA = posta sozinho nos horários · DESLIGADA = espera aprovação
   const sw=e('label','','pubswitch');const ck=e('input');ck.type='checkbox';ck.checked=!!x.automatico;
   sw.append(ck,e('span','','pubswitch-trilho'),e('b',x.automatico?'Automático: LIGADO':'Automático: DESLIGADO'));
   ck.onchange=async()=>{
     const ligar=ck.checked;let pend=false;
     if(ligar){
      if(!confirm('Ligar a postagem automática?\n\nOs próximos vídeos da fábrica vão para o Facebook/Instagram sozinhos, nos horários: '+hs+'.')){ck.checked=false;return}
      if(x.pendentes>0)pend=confirm('Também agendar agora os '+x.pendentes+' vídeo(s) da fábrica que estão em "A aprovar"?\n\nOK = agendar · Cancelar = deixar esperando aprovação');
     }else if(!confirm('Desligar o automático?\n\nOs próximos vídeos vão esperar aprovação. Os que já estão agendados continuam agendados.')){ck.checked=true;return}
     ck.disabled=true;
     const r=await db.rpc('ci360_publicacao_modo_salvar',{p_empresa:T,p_automatico:ligar,p_agendar_pendentes:pend});
     ck.disabled=false;
     if(r.error){ck.checked=!ligar;aviso('Não foi possível mudar: '+r.error.message);return}
     const ag=r.data&&r.data.agendamento&&r.data.agendamento.agendados;
     aviso(ligar?'Automático ligado'+(ag?' · '+ag+' vídeo(s) agendado(s)':'')+'.':'Automático desligado: os próximos vídeos esperam aprovação.');render()};
   bx.append(e('br'),sw);
   bx.append(e('br'),e('small','Fábrica: 30s → Reels · 20s → Feed · 10s → Story (Instagram). Para mudar o formato de um vídeo, use o seletor no próprio vídeo.','muted'));
   holder.append(bx)}}
 // V119: chave secreta do app da Meta, colada uma vez (fica guardada no cofre do servidor)
 if(T===PLATAFORMA_ID&&CARGO==='administrador'&&!(con&&con.ativo)){const tem=await db.rpc('ci360_meta_app_segredo_existe');
  if(!tem.error&&!tem.data){const bx=e('div','','notice');bx.append(e('b','Passo único: '),document.createTextNode('cole aqui a Chave secreta do app da Meta (developers.facebook.com › app CedroIpê 360 › Configurações › Básico › Chave secreta › Mostrar). '));
   const inp=e('input');inp.type='password';inp.placeholder='Chave secreta (32 caracteres)';inp.autocomplete='off';inp.style.maxWidth='320px';
   bx.append(inp,document.createTextNode(' '),button('Salvar chave',async()=>{const r=await db.rpc('ci360_meta_app_segredo_salvar',{p_segredo:inp.value});inp.value='';
    if(r.error){aviso(r.error.message);return}aviso('Chave guardada. Agora clique em Conectar Facebook e Instagram.');render()},'ok'));holder.append(bx)}}
 const itens=data.itens||[];
 // subir vídeo próprio (fica no fim da tela, recolhido)
 const nova=e('details','','panel');nova.append(e('summary','+ Subir vídeo para publicar'));
 {const f=e('form');const tit=e('input');tit.required=true;tit.placeholder='Título interno';const leg=e('textarea');leg.placeholder='Legenda do post';
 const arq=e('input');arq.type='file';arq.accept='video/mp4,video/quicktime';arq.required=true;
 const fm=e('select');for(const [v,t] of [['reels','Reels'],['feed','Feed'],['story','Story']]){const o=e('option',t);o.value=v;fm.append(o)}
 const cf=e('input');cf.type='checkbox';cf.checked=true;cf.style.width='auto';const ci=e('input');ci.type='checkbox';ci.checked=true;ci.style.width='auto';
 field(f,'Título',tit);field(f,'Legenda',leg);field(f,'Vídeo (MP4 vertical, até 50 MB)',arq);field(f,'Formato',fm);
 const ch=e('div','','chks');const l1=e('label','','chk');l1.append(cf,e('span','Facebook'));const l2=e('label','','chk');l2.append(ci,e('span','Instagram'));ch.append(l1,l2);f.append(ch);
 const ok=e('button','Salvar para aprovar');ok.type='submit';ok.classList.add('btn-ok');f.append(ok);
 f.onsubmit=async ev=>{ev.preventDefault();const file=arq.files[0];if(!file)return;if(file.size>52428800){aviso('Vídeo maior que 50 MB.');return}
  ok.disabled=true;aviso('Enviando vídeo...');
  const path=T+'/'+crypto.randomUUID()+'.'+(file.name.split('.').pop()||'mp4').toLowerCase();
  const up=await db.storage.from('ci360-publicacoes').upload(path,file,{contentType:file.type||'video/mp4'});
  if(up.error){ok.disabled=false;aviso('Falha no envio: '+up.error.message);return}
  const canais=[cf.checked&&'facebook',ci.checked&&'instagram'].filter(Boolean);
  const r=await db.rpc('ci360_publicacao_salvar',{p_empresa:T,p_id:null,p_titulo:tit.value,p_legenda:leg.value,p_video_path:path,p_canais:canais,p_agendado_em:null,p_status:'rascunho'});
  if(!r.error&&fm.value!=='reels')await db.rpc('ci360_publicacao_formato',{p_empresa:T,p_id:r.data,p_formato:fm.value});
  ok.disabled=false;if(r.error){aviso('Não salvou: '+r.error.message);return}aviso('Vídeo salvo em A aprovar, com data sugerida.');PUBF.aba='aprovar';render()};
 nova.append(f);}
 // V120: navegação por abas (A aprovar / Aprovados / Publicados / Com erro / Cancelados / Biblioteca) + filtros por dia, formato e rede
 const F=PUBF;
 const diaSP=d=>d?new Date(d).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}):'';
 const hoje=diaSP(new Date()),amanha=diaSP(new Date(Date.now()+864e5));
 const ABAS=[['aprovar','A aprovar',x=>x.status==='rascunho'],['aprovados','Agendados',x=>x.status==='agendado'],
  ['publicados','Publicados',x=>['publicado','parcial'].includes(x.status)],['erro','Com erro',x=>x.status==='erro'],
  ['enviando','Publicando',x=>['publicando','aguardando_instagram'].includes(x.status)],['cancelados','Cancelados',x=>x.status==='cancelado']];
 const passaFiltro=x=>{const d=diaSP(x.agendado_em||x.publicado_em||x.criado_em);
  if(F.dia==='hoje'&&d!==hoje)return false;if(F.dia==='amanha'&&d!==amanha)return false;
  if(F.dia==='atrasados'&&!(x.status==='rascunho'&&x.agendado_em&&new Date(x.agendado_em)<new Date()))return false;
  if(F.dia==='data'&&F.data&&d!==F.data)return false;
  if(F.formato&&(x.formato||'reels')!==F.formato)return false;if(F.rede&&!(x.canais||[]).includes(F.rede))return false;return true};
 $('indicadores').replaceChildren();
 for(const [k,l,fn] of ABAS.slice(0,4))metric(l,itens.filter(fn).length);
 // barra de abas
 const nav=e('div','','pubnav');
 const abaBtn=(k,l,n)=>{const b=e('button',l+(n!=null?' ('+n+')':''),'pubaba'+(F.aba===k?' ativa':''));b.type='button';b.onclick=()=>{F.aba=k;render()};return b};
 for(const [k,l,fn] of ABAS)nav.append(abaBtn(k,l,itens.filter(x=>fn(x)&&passaFiltro(x)).length));
 nav.append(abaBtn('biblioteca','📚 Biblioteca',null));
 holder.append(nav);
 // filtros
 const fil=e('div','','pubfiltros');
 const sel=(op,val,on)=>{const s=e('select');for(const [v,t] of op){const o=e('option',t);o.value=v;s.append(o)}s.value=val;s.onchange=()=>on(s.value);return s};
 const dt=e('input');dt.type='date';dt.value=F.data||hoje;dt.style.display=F.dia==='data'?'':'none';dt.onchange=()=>{F.data=dt.value;render()};
 fil.append(e('span','Dia:','muted'),sel([['todos','Todos'],['hoje','Hoje'],['amanha','Amanhã'],['atrasados','Não aprovados com hora vencida'],['data','Escolher data…']],F.dia,v=>{F.dia=v;if(v==='data'&&!F.data)F.data=hoje;render()}),dt,
  e('span','Formato:','muted'),sel([['','Todos'],['reels','Reels'],['feed','Feed'],['story','Story']],F.formato,v=>{F.formato=v;render()}),
  e('span','Rede:','muted'),sel([['','Todas'],['facebook','Facebook'],['instagram','Instagram']],F.rede,v=>{F.rede=v;render()}));
 if(F.aba!=='biblioteca')holder.append(fil);
 if(F.aba==='biblioteca'){await biblioteca(holder);holder.append(nova);return}
 const aba=ABAS.find(a=>a[0]===F.aba)||ABAS[0];
 const lista=itens.filter(x=>aba[2](x)&&passaFiltro(x)).sort((a,b)=>String(a.agendado_em||'9').localeCompare(String(b.agendado_em||'9'))*(F.aba==='publicados'||F.aba==='cancelados'?-1:1));
 // ação em lote da aba
 if(F.aba==='aprovar'&&lista.length){const bl=e('div','','actions');bl.append(button('✔ Aprovar os '+lista.length+' desta lista',async()=>{
   if(!confirm('Aprovar '+lista.length+' vídeo(s)? Cada um sai na data e hora marcada; se a hora já passou, o sistema coloca no próximo horário livre.'))return;
   const r=await db.rpc('ci360_publicacoes_agendar_lote',{p_empresa:T,p_ids:lista.map(x=>x.id)});
   if(r.error){aviso('Não foi possível: '+r.error.message);return}
   aviso(r.data.agendados+' aprovado(s) — foram para a aba Aprovados'+((r.data.falhas||[]).length?' · '+r.data.falhas.length+' com problema':'')+'.');render()},'ok'),
   e('small','Assista e aprove. Aprovado sai daqui e vai para a aba Aprovados.','muted'));holder.append(bl)}
 const grid=e('div','','grid pubs');
 for(const it of lista){
  const c=e('article','','panel pub');
  if(it.video_path){const v=e('video');v.src=SUPA_PUB+it.video_path+'#t=0.5';v.controls=true;v.preload='metadata';v.playsInline=true;c.append(v)}
  const st=ST_PUB[it.status]||[it.status,''];
  const h=e('div','','kmeta');h.append(e('b',it.titulo),e('span',st[0],'tag '+st[1]));c.append(h);
  const FMT={reels:'Reels',feed:'Feed',story:'Story'};
  const linha=e('div','','pubinfo');linha.append(e('span',FMT[it.formato||'reels'],'tag'),e('span',(it.canais||[]).map(x=>x==='facebook'?'Facebook':'Instagram').join(' + ')),e('span',it.agendado_em?'📅 '+quando(it.agendado_em):'sem data'));
  if(it.status==='rascunho'&&it.agendado_em&&new Date(it.agendado_em)<new Date())linha.append(e('span','hora vencida','tag tag-alerta'));
  c.append(linha);
  const lg=e('details');lg.append(e('summary','Legenda'));const pre=e('p',it.legenda||'(sem legenda)');pre.style.whiteSpace='pre-wrap';lg.append(pre);c.append(lg);
  if(it.erro)c.append(e('p',it.erro,'notice'));
  const val=it.validacao||{};for(const x of (val.erros||[]))c.append(e('small','✖ '+x,'tag tag-erro'));
  const links=e('div','','actions');links.style.marginTop='0';
  if(it.link_facebook){const a=e('a','Ver no Facebook ↗','btn-link');a.href=it.link_facebook;a.target='_blank';a.rel='noopener';links.append(a)}
  if(it.link_instagram){const a=e('a','Ver no Instagram ↗','btn-link');a.href=it.link_instagram;a.target='_blank';a.rel='noopener';links.append(a)}
  if(links.childElementCount)c.append(links);
  if(it.verificado_em)c.append(e('small','✔ Conferido na rede em '+quando(it.verificado_em),'muted'));
  if(['rascunho','erro','agendado'].includes(it.status)){
   const quandoIn=e('input');quandoIn.type='datetime-local';
   if(it.agendado_em){const d=new Date(it.agendado_em);quandoIn.value=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)}
   const fmt=sel([['reels','Reels'],['feed','Feed'],['story','Story']],it.formato||'reels',async v=>{const r=await db.rpc('ci360_publicacao_formato',{p_empresa:T,p_id:it.id,p_formato:v});if(r.error)aviso(r.error.message);else{it.formato=v;aviso('Formato: '+FMT[v])}});
   const bar=e('div','','actions');
   const salvar=(status,ag)=>async()=>{const r=await db.rpc('ci360_publicacao_salvar',{p_empresa:T,p_id:it.id,p_titulo:it.titulo,p_legenda:it.legenda,p_video_path:it.video_path,p_canais:it.canais,p_agendado_em:ag,p_status:status});
    if(r.error){aviso('Não salvou: '+r.error.message);return}aviso(status==='agendado'?'Aprovado: foi para a aba Aprovados e sai sozinho na hora marcada.':status==='cancelado'?'Cancelado.':'Atualizado.');render()};
   bar.append(quandoIn,fmt,button(it.status==='agendado'?'Mudar horário':'✔ Aprovar',()=>{if(!quandoIn.value){aviso('Escolha dia e hora.');return}
     const d=new Date(quandoIn.value);if(d<new Date(Date.now()-60000)){aviso('Essa hora já passou. Escolha um horário futuro.');return}salvar('agendado',d.toISOString())()},'ok'));
   const mais=e('details','','pubmais');mais.append(e('summary','Mais'));const bm=e('div','','actions');
   bm.append(button('Publicar agora',()=>{if(confirm('Publicar "'+it.titulo+'" agora? Vai para as redes em até 5 minutos.'))salvar('agendado',new Date().toISOString())()},'sec'),
    button('Guardar na biblioteca',async()=>{const r=await db.rpc('ci360_biblioteca_guardar',{p_empresa:T,p_pub:it.id});aviso(r.error?r.error.message:'Guardado na biblioteca para reusar.')},'sec'),
    button('Cancelar',salvar('cancelado',null),'perigo'));
   mais.append(bm);c.append(bar,mais);
  }
  grid.append(c);
 }
 if(!lista.length)holder.append(e('p',itens.length?'Nada nesta aba com estes filtros.':'Nenhum vídeo ainda. A fábrica coloca os vídeos aqui automaticamente.','muted'));
 holder.append(grid);
 holder.append(nova);
}
// ===== V243: canal TikTok (a pessoa posta no app; o sistema entrega vídeo, legenda e controle) =====
function legendaTikTok(it){
 const fone=(String(it.legenda||'').match(/wa\.me\/55(\d{2})(\d{4,5})(\d{4})/)||[]).slice(1);
 let t=String(it.legenda||'').split('\n').filter(l=>!/https?:\/\//.test(l)&&!/comente quero/i.test(l)).join('\n').replace(/\n{3,}/g,'\n\n').trim();
 const zap=fone.length?'💬 WhatsApp: ('+fone[0]+') '+fone[1]+'-'+fone[2]:'💬 Me chame no WhatsApp do perfil';
 const bairro=((t.split('\n')[0]||'').split('—')[1]||'').split(',')[0].trim();
 const tag=x=>'#'+x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const i=t.search(/\n#/);const corpo=(i>=0?t.slice(0,i):t).trim();
 const tags=[bairro&&tag(bairro),'#apartamentonaplanta','#casapropria','#saopaulo','#corretordeimoveis'].filter(Boolean).join(' ');
 return corpo+'\n\n'+zap+'\n\n'+tags;
}
const TTK={aba:'fila'};
async function tiktokTela(){
 const p=panel('TikTok');const holder=e('div');p.append(holder);holder.append(e('p','Carregando...'));
 const emp=T;const {data,error}=await db.rpc('ci360_tiktok_listar',{p_empresa:emp});
 if(emp!==T||area!=='redes'||tab!=='TikTok')return;
 if(error||!data){holder.replaceChildren(e('p','Não foi possível carregar: '+(error?.message||'sem resposta')));return}
 holder.replaceChildren();$('indicadores').replaceChildren();
 const fila=data.fila||[],feitos=data.postados||[];
 metric('Para postar',fila.length);metric('Postados hoje',data.postados_hoje||0);metric('Postados no total',data.postados_total||0);
 const cx=e('div','',data.conta?'panel':'notice');cx.style.marginTop='0';
 const inp=e('input');inp.placeholder='usuário do TikTok, ex.: cedroipeimoveis';inp.value=data.conta||'';inp.style.maxWidth='280px';inp.setAttribute('aria-label','Usuário do TikTok desta empresa');
 if(data.conta){const a=e('a','@'+data.conta+' ↗');a.href='https://www.tiktok.com/@'+encodeURIComponent(data.conta);a.target='_blank';a.rel='noopener';cx.append(e('b','🎵 Conta desta empresa: '),a,document.createTextNode(' '))}
 else cx.append(e('b','Passo 1: '),document.createTextNode('crie a conta no aplicativo do TikTok e escreva aqui o usuário. Não coloque senha. '));
 cx.append(inp,document.createTextNode(' '),button(data.conta?'Trocar usuário':'Salvar conta',async()=>{const r=await db.rpc('ci360_tiktok_conta_salvar',{p_empresa:emp,p_usuario:inp.value});if(r.error){aviso(r.error.message);return}aviso('Conta @'+r.data+' ligada a esta empresa.');render()},data.conta?'sec':'ok'));
 holder.append(cx);
 const aj=e('details');aj.append(e('summary','Como postar em 4 passos'));const ol=e('ol');
 for(const t of ['Abra esta tela no celular, toque em Baixar vídeo e depois em Copiar legenda.','No TikTok, toque em +, escolha o vídeo e cole a legenda.','Em Mais opções, ligue "Divulgar conteúdo" (Sua marca) e, se o vídeo tem a Iris ou imagem feita por computador, "Conteúdo gerado por IA".','Volte aqui, cole o link do vídeo e toque em Já postei.'])ol.append(e('li',t));
 aj.append(ol,e('p','Poste de 1 a 2 vídeos por dia, sem repetir o mesmo imóvel seguido. Se o imóvel tem unidades HIS ou HMP, inclua o aviso confirmado pela construtora. A postagem automática depende da aprovação do TikTok: antes disso, ele deixa escondido o que um sistema novo publica.','muted'));holder.append(aj);
 const nav=e('div','','pubnav');for(const [k,l] of [['fila','Para postar ('+fila.length+')'],['feitos','Postados ('+feitos.length+')']]){const b=e('button',l,'pubaba'+(TTK.aba===k?' ativa':''));b.type='button';b.onclick=()=>{TTK.aba=k;render()};nav.append(b)}holder.append(nav);
 if(TTK.aba==='feitos'){if(!feitos.length){holder.append(e('p','Nenhum vídeo postado no TikTok ainda.','muted'));return}
  const tb=e('table'),h=e('tr');for(const x of ['Quando','Vídeo','Link'])h.append(e('th',x));tb.append(h);
  for(const x of feitos){const tr=e('tr'),td=e('td');if(x.link){const a=e('a','Ver no TikTok ↗');a.href=x.link;a.target='_blank';a.rel='noopener';td.append(a)}else td.textContent='—';tr.append(e('td',quando(x.feito_em)),e('td',x.titulo),td);tb.append(tr)}
  const w=e('div');w.style.overflowX='auto';w.append(tb);holder.append(w);return}
 if(!fila.length){holder.append(e('p','Nenhum vídeo disponível agora. Os próximos da fábrica aparecem aqui sozinhos.','muted'));return}
 const grid=e('div','','grid pubs');
 for(const it of fila){const c=e('article','','panel pub');const url=SUPA_PUB+it.video_path;
  const v=e('video');v.src=url+'#t=0.5';v.controls=true;v.preload='metadata';v.playsInline=true;c.append(v,e('b',it.titulo));
  const leg=e('textarea');leg.value=legendaTikTok(it);leg.rows=7;leg.setAttribute('aria-label','Legenda para o TikTok');c.append(leg);
  const ac=e('div','','actions');const bx=e('a','⬇ Baixar vídeo','btn-link');bx.href=url+'?download='+encodeURIComponent(it.titulo.replace(/[^\p{L}\p{N} _-]/gu,'').trim()+'.mp4');bx.rel='noopener';
  ac.append(bx,button('Copiar legenda',async()=>{try{await navigator.clipboard.writeText(leg.value)}catch{leg.focus();leg.select();document.execCommand('copy')}aviso('Legenda copiada. Agora é só colar no TikTok.')},'sec'));c.append(ac);
  const lk=e('input');lk.placeholder='Cole o link do vídeo (opcional)';lk.setAttribute('aria-label','Link do vídeo no TikTok');c.append(lk);
  const marcar=s=>async()=>{const r=await db.rpc('ci360_tiktok_marcar',{p_empresa:emp,p_publicacao:it.id,p_situacao:s,p_link:s==='postado'?lk.value:null});if(r.error){aviso(r.error.message);return}aviso(s==='postado'?'Registrado como postado no TikTok.':'Tirado da lista do TikTok.');render()};
  const a2=e('div','','actions');a2.append(button('✔ Já postei',marcar('postado'),'ok'),button('Não usar',marcar('pulado'),'sec'));c.append(a2);grid.append(c)}
 holder.append(grid);
}
const PUBF={aba:'aprovar',dia:'hoje',data:'',formato:'',rede:''};
// V120: biblioteca de vídeos prontos para reusar (economiza a fábrica)
async function biblioteca(holder){
 const r=await db.rpc('ci360_biblioteca_listar',{p_empresa:T});
 if(r.error){holder.append(e('p','Não foi possível carregar a biblioteca: '+r.error.message));return}
 const lista=r.data||[];
 holder.append(e('p','Vídeos que já foram publicados (ou que você guardou). Escolha e reuse quando quiser: eles voltam para "A aprovar" com data marcada.','muted'));
 const escolhidos=new Set();
 const bl=e('div','','actions');const bt=button('Reusar selecionados',async()=>{if(!escolhidos.size){aviso('Marque os vídeos.');return}
  const x=await db.rpc('ci360_biblioteca_reusar',{p_empresa:T,p_ids:[...escolhidos]});if(x.error){aviso(x.error.message);return}
  aviso(x.data+' vídeo(s) voltaram para A aprovar, com data marcada.');PUBF.aba='aprovar';render()},'ok');bl.append(bt);holder.append(bl);
 const grid=e('div','','grid pubs');
 for(const b of lista){const c=e('article','','panel pub');
  const v=e('video');v.src=SUPA_PUB+b.video_path;v.controls=true;v.preload='none';v.playsInline=true;c.append(v);
  const ck=e('input');ck.type='checkbox';ck.style.width='auto';ck.onchange=()=>ck.checked?escolhidos.add(b.id):escolhidos.delete(b.id);
  const lb=e('label','','chk');lb.append(ck,e('b',b.titulo));c.append(lb);
  c.append(e('small',({reels:'Reels',feed:'Feed',story:'Story'}[b.formato]||'Reels')+' · usado '+b.usos+'x'+(b.ultimo_uso?' · último '+quando(b.ultimo_uso):''),'muted'));
  c.append(button('Tirar da biblioteca',async()=>{const x=await db.rpc('ci360_biblioteca_remover',{p_empresa:T,p_id:b.id});if(x.error)aviso(x.error.message);else render()},'perigo'));
  grid.append(c)}
 if(!lista.length)holder.append(e('p','A biblioteca está vazia. Os vídeos entram nela sozinhos depois de publicados.','muted'));
 holder.append(grid);
}


// V121: comentários das redes (quem comentou QUERO recebe resposta e link do WhatsApp; vira lead quando manda a mensagem)
async function comentarios(){
 const p=panel('Comentários das redes');
 p.append(e('p','A cada 5 minutos o sistema lê os comentários dos posts publicados. Quem comenta QUERO ou pergunta valor, entrada ou FGTS recebe a resposta escolhida na Central de Setup, com o link do WhatsApp. Quem demonstra interesse entra no CRM.','muted'));
 const r=await db.rpc('ci360_comentarios_listar',{p_empresa:T});
 if(r.error){p.append(e('p','Não foi possível carregar: '+r.error.message));return}
 const lista=r.data||[];
 $('indicadores').replaceChildren();
 metric('Comentários',lista.length);metric('Pediram informação',lista.filter(x=>x.quero).length);metric('Respondidos',lista.filter(x=>x.status==='respondido'||x.status==='virou_lead').length);metric('Viraram lead',lista.filter(x=>x.status==='virou_lead').length);
 const ST={novo:'Novo',registrado:'Só registrado',responder:'Respondendo…',respondido:'Respondido',falhou:'Falhou',virou_lead:'Virou lead'};
 const t=e('table');const th=e('tr');for(const h of ['Quando','Rede','Pessoa','Comentário','Empreendimento','Situação'])th.append(e('th',h));t.append(th);
 for(const c of lista){const tr=e('tr');tr.append(e('td',quando(c.comentado_em||c.criado_em)),e('td',c.rede==='facebook'?'Facebook':'Instagram'),e('td',c.autor_nome||'—'),e('td',c.texto||''),e('td',c.empreendimento||''));
  const sit=e('td');sit.append(e('span',ST[c.status]||c.status,'tag '+(c.status==='falhou'?'tag-erro':c.status==='virou_lead'||c.status==='respondido'?'tag-ok':'')));if(c.erro)sit.append(e('small',' '+c.erro,'muted'));tr.append(sit);t.append(tr)}
 if(!lista.length)p.append(e('p','Nenhum comentário lido ainda.','muted'));else{const w=e('div','','tabela');w.append(t);p.append(w)}
 // V130: mensagens recebidas no Direct (Instagram) e Messenger
 const q=panel('Mensagens no Direct e Messenger');
 q.append(e('p','A cada 5 minutos o sistema lê as mensagens novas. A Íris responde quem pergunta sobre imóvel e ignora propaganda. A Central de Setup liga ou desliga essa resposta.','muted'));
 const rm=await db.rpc('ci360_mensagens_listar',{p_empresa:T});
 const ms=rm.data||[];
 metric('Mensagens no direct',ms.length);metric('Direct que virou lead',ms.filter(x=>x.status==='virou_lead').length);
 const STM={novo:'Nova',registrado:'Registrada',responder:'Respondendo…',respondido:'Respondida',falhou:'Falhou',virou_lead:'Virou lead'};
 const t2=e('table');const h2=e('tr');for(const h of ['Quando','Rede','Pessoa','Mensagem','Telefone','Situação'])h2.append(e('th',h));t2.append(h2);
 for(const m of ms){const tr=e('tr');tr.append(e('td',quando(m.recebido_em||m.criado_em)),e('td',m.rede==='facebook'?'Messenger':'Instagram'),e('td',m.autor_nome||'—'),e('td',m.texto||''),e('td',m.telefone||'—'));
  const sit=e('td');sit.append(e('span',STM[m.status]||m.status,'tag '+(m.status==='falhou'?'tag-erro':m.status==='virou_lead'||m.status==='respondido'?'tag-ok':'')));if(m.erro)sit.append(e('small',' '+m.erro,'muted'));tr.append(sit);t2.append(tr)}
 if(!ms.length)q.append(e('p','Nenhuma mensagem nova no direct ainda.','muted'));else{const w=e('div','','tabela');w.append(t2);q.append(w)}
}

// ===== V127: Tecnologia > Redes sociais — conectar as redes de cada cliente pedindo só o login =====
async function redesSociais(){
 const p=panel('Gerenciamento de redes sociais');
 p.append(e('p','Cada empresa conecta o próprio Facebook e Instagram uma vez. O cliente só entra com o Facebook dele no link que você manda; o sistema guarda a autorização no cofre e posta sozinho os vídeos aprovados. Ninguém da equipe vê ou guarda a senha do cliente.','muted'));
 const r=await db.rpc('ci360_redes_status');
 if(r.error){p.append(e('p','Não foi possível carregar: '+r.error.message));return}
 const lista=r.data||[];
 $('indicadores').replaceChildren();
 metric('Empresas',lista.length);metric('Conectadas',lista.filter(x=>x.conectado).length);metric('Aguardando cliente',lista.filter(x=>!x.conectado&&x.convite).length);
 const escopo='pages_show_list,pages_read_engagement,pages_manage_posts,pages_read_user_content,pages_manage_engagement,pages_messaging,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_messages,business_management';
 const linkDe=tk=>location.origin+'/conectar.html?c='+tk;
 const textoCliente=(emp,tk)=>'Olá! Para começarmos a postar os vídeos da '+emp+' nas suas redes, toque no link abaixo e entre com o seu Facebook (leva 1 minuto). Deixe marcadas a sua Página e o seu Instagram e toque em Continuar. Sua senha fica só no Facebook.\n\n'+linkDe(tk);
 for(const x of lista){
  const box=e('div','','panel');box.style.marginTop='12px';
  box.append(e('h3',x.empresa));
  const linha=(rede,ok,txt)=>{const d=e('div');d.style.cssText='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e6ebf0;padding:8px 0';
   const a=e('div');a.append(e('b',rede),e('br'),e('small',txt,'muted'));d.append(a,e('span',ok?'Conectado':'Aguardando autorização','tag '+(ok?'tag-ok':'')));return d};
  box.append(linha('Facebook',x.conectado,x.conectado?(x.pagina||x.pagina_id):'Página ainda não autorizada'));
  box.append(linha('Instagram',x.conectado&&!!x.instagram_id,x.conectado?(x.instagram?'@'+x.instagram:'Instagram não ligado à Página'):'Conta ainda não autorizada'));
  for(const fut of ['YouTube','TikTok','Pinterest']){const d=linha(fut,false,'Expansão futura');d.lastChild.textContent='Fase 2';box.append(d)}
  const info=e('p','','muted');
  if(x.conectado)info.textContent='Conectado'+(x.conectado_em?' em '+quando(x.conectado_em):'')+' · '+x.publicados+' publicados · '+x.aguardando+' aguardando aprovação.';
  else if(x.convite)info.textContent='Link enviado ao cliente — vale até '+quando(x.convite.expira_em)+(x.convite.aberto_em?' · o cliente já abriu o link em '+quando(x.convite.aberto_em):' · o cliente ainda não abriu.');
  else info.textContent='Ainda não conectado. Gere o link e mande para o cliente pelo WhatsApp.';
  box.append(info);
  const acoes=e('div','','grid');
  const gerar=async()=>{const g=await db.rpc('ci360_meta_convite_criar',{p_empresa:x.empresa_id});if(g.error){aviso(g.error.message);return null}return g.data.token};
  const tk0=x.convite&&x.convite.token;
  acoes.append(button(x.conectado?'Pedir nova autorização ao cliente':'Enviar link ao cliente (WhatsApp)',async()=>{
   const tk=(!x.conectado&&tk0)||await gerar();if(!tk)return;
   window.open('https://wa.me/?text='+encodeURIComponent(textoCliente(x.empresa,tk)),'_blank');redesSociais()},'ok'));
  acoes.append(button('Copiar link do cliente',async()=>{const tk=(!x.conectado&&tk0)||await gerar();if(!tk)return;
   try{await navigator.clipboard.writeText(textoCliente(x.empresa,tk));aviso('Mensagem com o link copiada. Cole no WhatsApp do cliente.')}catch{prompt('Copie o link:',linkDe(tk))}redesSociais()},'sec'));
  acoes.append(button(x.conectado?'Reconectar eu mesmo':'Conectar eu mesmo',async()=>{
   const s=await db.rpc('ci360_meta_iniciar',{p_empresa:x.empresa_id});if(s.error){aviso(s.error.message);return}
   const q=new URLSearchParams({client_id:cfg.metaAppId||'2248470059062674',redirect_uri:location.origin+'/api/meta/retorno',state:s.data,response_type:'code'});
   if(cfg.metaConfigId)q.set('config_id',cfg.metaConfigId);else q.set('scope',escopo);location.href='https://www.facebook.com/v27.0/dialog/oauth?'+q},'sec'));
  if(x.conectado)acoes.append(button('Desconectar',async()=>{if(!confirm('Desconectar as redes da '+x.empresa+'? Os vídeos param de ser postados até reconectar.'))return;
   const d=await db.rpc('ci360_meta_desconectar',{p_empresa:x.empresa_id});if(d.error){aviso(d.error.message);return}aviso('Desconectado.');redesSociais()},'sec'));
  box.append(acoes);p.append(box);
 }
 if(!lista.length)p.append(e('p','Você não é administrador de nenhuma empresa.','muted'));
}

// ===== V112: Criar vídeos pela Central (fábrica com a Íris) =====
async function fabrica(){
 const p=panel('Criar vídeos com a Íris');
 p.append(e('p','Escolha até 5 empreendimentos e as durações. A fábrica monta os Reels verticais com fotos reais, narração e legenda, e coloca tudo em Redes Sociais > Publicações para você conferir e agendar. Cada vídeo leva de 3 a 15 minutos; a fábrica faz um por vez. Os prontos já aparecem em Publicações enquanto os outros são gerados.','muted'));
 const st=e('div');p.append(st);
 const desenharStatus=async()=>{
  const r=await db.rpc('ci360_fabrica_status',{p_empresa:T});
  st.replaceChildren();
  for(const ped of (r.data||[]).slice(0,3)){
   const nomes={pendente:'Na fila (começa em até 2 min)',gerando:'Gerando vídeos…',pronto:'Pronto',erro:'Erro'};
   const box=e('div','','notice');box.append(e('b','Lote de '+quando(ped.criado_em)+': '+(nomes[ped.status]||ped.status)),
    document.createTextNode(' · '+(ped.prontos??ped.gerados??0)+' de '+ped.total+' vídeos prontos'+(ped.ultimo&&ped.status!=='pronto'?' · último às '+new Date(ped.ultimo).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'')+(ped.erro?' · '+ped.erro:'')));
   if(ped.prontos>0||ped.status==='pronto')box.append(document.createTextNode(' '),button('Ver em Publicações',()=>open('redes','Publicações'),'sec'));
   st.append(box);
  }
  return (r.data||[]).some(x=>['pendente','gerando'].includes(x.status));
 };
 const ativo=await desenharStatus();
 const {data:imv,error}=await db.rpc('ci360_fabrica_imoveis',{p_empresa:T});
 if(error){p.append(e('p','Não foi possível carregar: '+error.message));return}
 const f=e('form');
 f.append(e('strong','Empreendimentos (até 5)'));
 const box=e('div','','chks');
 for(const i of (imv||[]).filter(x=>x.fotos>=3)){const l=e('label','','chk');const c=e('input');c.type='checkbox';c.value=i.id;c.style.width='auto';
  c.onchange=()=>{if(box.querySelectorAll('input:checked').length>5){c.checked=false;aviso('Escolha no máximo 5.')}};
  l.append(c,e('span',i.titulo+' · '+(i.bairro||'')+' ('+i.fotos+' fotos)'));box.append(l)}
 if(!box.childElementCount)box.append(e('p','Nenhum empreendimento com fotos suficientes (mínimo 3).','muted'));
 f.append(box,e('strong','Durações'));
 const dur=e('div','','chks');for(const d of [10,20,30]){const l=e('label','','chk');const c=e('input');c.type='checkbox';c.value=d;c.checked=true;c.style.width='auto';l.append(c,e('span',d+' segundos'));dur.append(l)}
 f.append(dur);
 const dist=select([['alternar','Dividir: metade Facebook, metade Instagram'],['ambos','Cada vídeo no Facebook e no Instagram'],['facebook','Só Facebook'],['instagram','Só Instagram']]);
 field(f,'Onde postar',dist);
 const resumo=e('p','','muted');const calc=()=>{const n=box.querySelectorAll('input:checked').length*dur.querySelectorAll('input:checked').length;resumo.textContent=n?n+' vídeos serão gerados.':''};
 f.addEventListener('change',calc);f.append(resumo);
 const ok=e('button','Gerar vídeos');ok.type='submit';ok.classList.add('btn-ok');ok.disabled=ativo;f.append(ok);
 if(ativo)f.append(e('p','Já há um lote em andamento. Aguarde terminar para pedir outro.','muted'));
 f.onsubmit=async ev=>{ev.preventDefault();
  const ids=[...box.querySelectorAll('input:checked')].map(x=>x.value),ds=[...dur.querySelectorAll('input:checked')].map(x=>+x.value);
  if(!ids.length||!ds.length){aviso('Escolha empreendimentos e durações.');return}
  ok.disabled=true;const r=await db.rpc('ci360_fabrica_pedir',{p_empresa:T,p_imoveis:ids,p_duracoes:ds,p_distribuicao:dist.value});
  if(r.error){ok.disabled=false;aviso('Não foi possível pedir: '+r.error.message);return}
  aviso('Pedido feito! A fábrica começa em até 2 minutos. Esta tela se atualiza sozinha.');render()};
 p.append(f);
 setupCartoes(['videos']).then(c=>{if(c.videos&&p.isConnected)p.after(c.videos)}).catch(()=>{});
 if(ativo){const t=setInterval(async()=>{if(area!=='studio'||tab!=='Criar vídeos'){clearInterval(t);return}if(!(await desenharStatus())){clearInterval(t);render()}},20000)}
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
 const tabsVisiveis=revTabs(area).filter(t=>revPode(area,t));
 for(const t of (tabsVisiveis.length?tabsVisiveis:areas[area][2].split('|'))){
  const b=button(rotuloTela(area,t),()=>{tab=t;render()});
  if(tab===t)b.className='active';
  $('submenus').append(b);
 }

 // TEC-MAP003: catálogo de áreas, telas e processos da matriz.
 if(area==='mapas'){
  if(!revAdmin()){aviso('Acesso exclusivo da administração da plataforma.');return;}
  $('breadcrumb').textContent='Tecnologia / Mapas oficiais / '+tab;
  $('descricao').textContent='Inventário e manutenção da matriz oficial.';
  if(tab==='Automações'){tecN8nPainel();return;}
  const p=panel(tab==='Áreas'?'Mapa das áreas do CRM':tab);
  const docs='https://github.com/adeildor26/CedroIpe360/blob/main/arquitetura/MAPA_OFICIAL_TELAS_FORMULARIOS.md';
  if(tab==='Telas e formulários'){links(p,[['Consultar documentação oficial',docs]]);revMapa();return;}
  if(tab==='Infraestrutura'){
   revTabela(p,['Serviço','Finalidade','Acesso'],[['n8n','Automações e dependências',button('Inventário de workflows',()=>open('mapas','Automações'),'sec')],['Docker','Containers e serviços locais',button('Inventário Docker',()=>open('integracoes','Docker'),'sec')],['Supabase','Dados, autenticação e armazenamento',button('Consultar integração',()=>open('integracoes','Supabase'),'sec')],['Cloudflare','Sites e hospedagem',button('Ver sites cadastrados',()=>open('administracao','Sites públicos'),'sec')],['Evolution','WhatsApp',button('Consultar integração',()=>open('integracoes','WhatsApp'),'sec')],['Studio','Produção de vídeos',button('Fila e agenda',()=>open('studio',FAB011_TAB),'sec')]]);
   links(p,[['Repositório GitHub','https://github.com/adeildor26/CedroIpe360'],['Documentação oficial',docs]]);p.append(e('p','Os acessos não representam confirmação de saúde em tempo real.'));return;
  }
  if(tab==='Manutenção'){
   revTabela(p,['Etapa','Procedimento'],[['Inventariar','Localizar área, tela e workflow no mapa.'],['Proteger','Backup e versão anterior antes de modificar.'],['Corrigir','Alteração isolada na homologação; preservar permissões e RLS.'],['Validar','Testar a função afetada e navegação das áreas relacionadas.'],['Publicar','Liberar na matriz somente após validação; registrar revisão.']]);
   p.append(e('p','O formulário FAB037–FAB043 permanece pendente de recuperação do Windows. Não foi substituído por um formulário fictício.'));links(p,[['Procedimento e mapa mestre',docs]]);return;
  }
  const search=e('input');search.placeholder='Buscar área, tela ou formulário';search.setAttribute('aria-label','Buscar no mapa oficial');const body=e('div');p.append(search,body);
  const all=[['Executivo',[areas.executivo]],...groups];
  const allowed=all.flatMap(([g,a])=>a.filter(x=>x[0]!=='mapas'&&liberada(x[0])).map(x=>({group:g,id:x[0],name:x[1],tabs:revTabs(x[0]).filter(t=>revPode(x[0],t))}))).filter(x=>x.tabs.length);
  metric('Áreas autorizadas',allowed.length);metric('Telas e controles',allowed.reduce((s,x)=>s+x.tabs.length,0));metric('Departamentos',new Set(allowed.map(x=>x.group)).size);
  function desenharMapa(){body.replaceChildren();const norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const q=norm(search.value.trim());for(const name of [...new Set(allowed.map(x=>x.group))]){const rows=allowed.filter(x=>x.group===name&&norm([x.group,x.name,...x.tabs].join(' ')).includes(q));if(!rows.length)continue;const d=e('details','','panel');d.open=true;d.append(e('summary',name+' · '+rows.length+' áreas'));revTabela(d,['Área','Telas e controles'],rows.map(x=>{const a=e('div','','actions');for(const t of x.tabs)revLink(a,x.id,t);return [x.name,a];}));body.append(d);}if(!body.children.length)body.append(e('p','Nenhuma área corresponde à busca.'));}
  search.oninput=desenharMapa;desenharMapa();return;
 }

 if(area==='integracoes'&&revAdmin()){if(tab==='n8n'){tecN8nPainel();return;}tecCentralServico().catch(err=>{if(area==='integracoes')aviso('Consulta indisponível: '+err.message);});return;}

 if((area==='integracoes'&&tab==='Redes sociais')||(area==='redes'&&['Conexões','Facebook','Instagram'].includes(tab))){redesSociais();return}if(area==='redes'&&tab==='Publicações'){publicacoes();return}if(area==='redes'&&tab==='TikTok'){tiktokTela();return}if(area==='redes'&&tab==='Interações'){comentarios();return}
 if(area==='studio'&&tab==='Criar vídeos'){fabrica();return}
 if(revAdmin()&&area==='administracao'&&tab==='Sites públicos'){sitesPublicos();return}
 menuCentralIA();
 if(area==='administracao'&&tab==='Usuários'){usuariosEmpresa();return}
 if(area==='administracao'&&tab==='Permissões'){permissoesEmpresa();return}
 if(area==='equipes'&&tab==='Contas DEMO'&&PODE_DEMO){contasDemoTela();return}
 if(area==='executivo'&&tab===REL_DEMO_TAB){relatorioDemoTela();return}
 if(area==='ia'&&(tab==='Conversas'||tab==='WhatsApp')){conversasTela();return}
 if(area==='ia'&&tab==='Redes sociais'){$('descricao').textContent='Comentários e Direct respondidos pela Íris';comentarios();return}
 if(area==='ia'&&tab==='Campanhas'){$('descricao').textContent='Quem recebeu, quem respondeu e o que disse';disparosWhatsApp();return}
 if(area==='ia'&&tab==='Portais'){const k=[area,tab,T].join('|');$('descricao').textContent='Clientes que vieram dos portais';import('./portais360.js?v=6').then(m=>m.portais({db,T,tab:'Resultado',e,button,panel,metric,open:(a,t)=>a==='portais'&&t==='Resultado'?open('ia','Portais'):open(a,t),ativa:()=>[area,tab,T].join('|')===k})).catch(()=>aviso('Não foi possível abrir os Portais. Atualize a página.'));return}
 if(area==='ia'&&tab==='Central de Setup'){centralSetup();return}
 if(area==='agenda'&&(tab==='Visitas'||tab==='Compromissos')){visitasTela();return}
 if(area==='negociacoes'&&['Propostas','Negociações','Fechamentos'].includes(tab)){negociosTela();return}
 const n=(fn)=>queueOK?fila.filter(fn).length:null;

 if(area==='executivo'&&REL002_TABS.includes(tab)){rel002Gerencial().catch(err=>{if(area==='executivo')aviso('Relatórios indisponíveis: '+err.message)});return;}
 if(area==='hunter'){const k=[area,tab,T].join('|');$('descricao').textContent='Oportunidades do dia';import('./hunter360.js?v=11').then(m=>m.hunter({db,T,tab,e,button,open,panel,metric,ativa:()=>[area,tab,T].join('|')===k})).then(()=>setupCartoes(['hunter'])).then(c=>{if(c.hunter&&[area,tab,T].join('|')===k)$('conteudo').append(c.hunter)}).catch(()=>aviso('Não foi possível abrir o Íris Hunter. Atualize a página.'));return}
 if(area==='portais'){const k=[area,tab,T].join('|');$('descricao').textContent='Anúncios e contatos do ZAP, VivaReal, OLX e Chaves na Mão';import('./portais360.js?v=6').then(m=>m.portais({db,T,tab,e,button,panel,metric,open,ativa:()=>[area,tab,T].join('|')===k})).catch(()=>aviso('Não foi possível abrir os Portais. Atualize a página.'));return}
 if(area==='executivo'&&tab==='Resumo'){painelInteligente();return}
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

 if(area===acessoMidia()&&tab==='Aprovações'){
 $('descricao').textContent='Liberação interna de anúncios';aprovacoesAds();
 if(area==='marketing')listaFila(fila.filter(x=>x.status==='revisao'),'Fila de revisão de conteúdo');return}
 if(area===acessoMidia()&&tab==='Tráfego pago'){ $('descricao').textContent='Planejamento e revisão de campanhas pagas';adsHome();return}
 if((area==='leads'||area==='comercial')&&tab==='Funil'){funil();return}
 if((area==='leads'||area==='comercial')&&tab==='Disparos WhatsApp'){disparosWhatsApp();return}
 {const k=TELA[area+'|'+tab]||TELA[area+'|*'];if(k&&tab!=='Funil'&&tab!=='Corretores'&&tab!=='Catálogo'&&!(area==='marketing'&&tab==='Criar campanha')&&!(area==='studio')){telaInteligente(k);return}}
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

 if(tab==='Criar campanha'){if(liberada('marketing')){$('descricao').textContent='Campanhas pagas (Google Ads, Facebook e Instagram) e campanha de conteúdo';adsHome();const c=panel('Campanha de conteúdo (sem verba)');c.append(e('p','Para anúncios com orçamento use o formulário completo acima. Abaixo fica a campanha manual de conteúdo orgânico.'))}formDraft('campanha');return}
 if(tab==='Criar roteiro'){formDraft('video');return}
 if(area==='parceiros'&&tab!=='Importações'){construtorasTela();return}
 if(area==='imoveis'&&tab==='Cadastrar imóvel'){if(!revPode('imoveis','Cadastrar imóvel')){aviso('Seu cargo não permite cadastrar imóvel.');return}const k=[area,tab,T].join('|');$('descricao').textContent='Dados, fotos e publicação no site';import('./cadastro-imovel360.js?v=2').then(m=>{if([area,tab,T].join('|')===k)m.cadastroImovel({db,T,e,button,panel,open:(a,t)=>{open(a,t);if(t==='Catálogo')refresh()}})}).catch(()=>aviso('Não foi possível abrir o cadastro. Atualize a página.'));return}
 if((area==='imoveis'&&tab==='Importar')||(area==='parceiros'&&tab==='Importações')){importacoesTela();return}
 if((area==='imoveis'&&tab!=='Resumo')||tab==='Biblioteca'){cadastroPorData();return}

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

 if(area==='saas'){licencas();return}
 if(area==='equipes'&&tab==='Responsabilidade'&&revAdmin()){ $('descricao').textContent='Distribuição e prazos de atendimento';fluxoResponsabilidade();return}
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
   if(!liberada(id))continue;
   grid.append(button(areas[id][1],()=>open(id)));
  }
  p.append(grid);return;
 }

 const p=panel(tab);
 p.append(e('p','Área organizada. A integração específica deste submenu será validada antes de liberar suas operações.'));
}

// ===== Construtoras parceiras e importação de empreendimentos (V49) =====
// Tudo pela tela: o banco só aceita administrador ativo desta empresa (funções ci360_crm_*).
// Sem janelas confirm(): toda confirmação e todo motivo de bloqueio aparecem na própria página.
async function rpc(nome,args={}){
 const {data,error}=await db.rpc(nome,{p_imobiliaria:T,...args});
 if(error)throw error;
 return data;
}
const FOTOS_MINIMAS=15;

// Confirmação dentro da página: troca o botão por "Confirmar / Cancelar"
function confirmar(holder,pergunta,acao,cancelar){
 const box=e('div','','notice');
 box.append(e('p',pergunta));
 const bar=e('div','','actions');
 bar.append(button('Confirmar',async()=>{box.remove();await acao()}),
            button('Cancelar',()=>{box.remove();if(cancelar)cancelar()}));
 box.append(bar);holder.append(box);
}

function painelEspaco(esp){
 const p=panel('Espaço do banco de fotos');
 const bar=e('progress');bar.max=esp.plano_mb;bar.value=esp.usado_mb;bar.style.width='100%';
 p.append(e('p',`Usado: ${esp.usado_mb} MB de ${esp.plano_mb} MB (plano grátis). A importação de fotos pausa em ${esp.pausa_mb} MB para não estourar o plano.`),bar);
 p.append(e('p',`Fotos aguardando download: ${esp.fotos_na_fila}`));
 if(esp.pausado){
  p.append(e('p','⚠️ IMPORTAÇÃO DE FOTOS PAUSADA: o banco atingiu o limite de segurança. Os empreendimentos continuam em rascunho e voltam a receber fotos assim que houver espaço (otimizar fotos antigas ou ampliar o plano).','notice'));
 }else if(esp.usado_mb>=esp.pausa_mb-60){
  p.append(e('p',`Atenção: restam cerca de ${Math.max(0,esp.pausa_mb-esp.usado_mb)} MB antes da pausa automática.`,'notice'));
 }
}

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
 const rotulo={pendente_documento:'Pendente de documento (fotos liberadas até chegar o termo)',ativa:'Ativa',suspensa:'Suspensa (fotos fora do site e da TV)',revogada:'Revogada (fotos fora do site e da TV)'};
 for(const c of lista){
  const card=e('article','','property');
  card.append(e('h3',c.nome));
  card.append(e('p',[c.grupo,c.linha].filter(Boolean).join(' · ')||'Sem grupo'));
  card.append(e('p',`${c.imoveis} empreendimentos · ${c.publicados} no site · ${c.fotos} fotos`));
  card.append(e('p','Site autorizado: '+((c.fontes||[]).map(f=>f.descricao).join(', ')||'nenhum — cadastre o site oficial para importar')));
  card.append(e('p','Pasta: '+c.pasta));
  const atual=c.autorizacao||'pendente_documento';
  card.append(e('p','Autorização atual: '+(rotulo[atual]||atual)));
  const st=select(Object.entries(rotulo).map(([k,v])=>[k,v.split(' (')[0]]));
  st.value=atual;
  const lab=e('label','','field');lab.append(e('span','Mudar autorização de uso do material'),st);card.append(lab);
  const area=e('div');card.append(area);
  const salvar=async()=>{
   try{await rpc('ci360_crm_autorizacao',{p_construtora:c.id,p_status:st.value});render();aviso('Autorização de '+c.nome+': '+rotulo[st.value])}
   catch(err){st.value=atual;aviso('Falha: '+err.message)}
  };
  st.onchange=()=>{
   area.replaceChildren();
   if(st.value===atual)return;
   if(st.value==='revogada'||st.value==='suspensa'){
    confirmar(area,`Ao confirmar, TODAS as fotos de ${c.nome} saem do site e da TV imediatamente. Confirmar?`,salvar,()=>{st.value=atual});
   }else salvar();
  };
  card.append(button('Importar empreendimento',()=>{
   open('imoveis','Importar');
   setTimeout(()=>{const s=$('impConstrutora');if(s)s.value=c.id},800);
  }));
  grid.append(card);
 }
 if(!lista.length)p.append(e('p','Nenhuma construtora cadastrada.'));

 const f=panel('Cadastrar construtora parceira');
 f.append(e('p','Informe o site oficial da construtora. Só serão aceitos links e fotos desse site, e o material fica numa pasta exclusiva dela.'));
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
 const salvarC=e('button','Cadastrar construtora');salvarC.type='submit';form.append(salvarC);
 form.onsubmit=async ev=>{
  ev.preventDefault();salvarC.disabled=true;
  try{
   const r=await rpc('ci360_crm_salvar_construtora',{p_nome:nome.value,p_site:site.value,p_grupo:grupo.value||null,p_linha:linha.value||null});
   render();aviso('Construtora cadastrada. Pasta: '+r.pasta+' · autorização pendente de documento.');
  }catch(err){aviso('Falha: '+err.message)}
  finally{salvarC.disabled=false}
 };
 f.append(form);
}

async function importacoesTela(){
 const my=seq;
 let cons=[],imps=[],esp=null;
 try{[cons,imps,esp]=await Promise.all([rpc('ci360_crm_construtoras'),rpc('ci360_crm_importacoes'),rpc('ci360_crm_espaco')])}
 catch(err){if(my===seq)panel('Importar').append(e('p','Falha ao consultar: '+err.message));return}
 if(my!==seq)return;
 const nomes={pendente:'Na fila para leitura da página',lendo:'Lendo a página oficial',fotos_na_fila:'Baixando fotos',concluido:'Concluído',erro:'Erro',cancelado:'Cancelado'};
 metric('Pedidos',imps.length);
 metric('Baixando fotos',imps.filter(x=>x.status==='fotos_na_fila').length);
 metric('Prontos para publicar',imps.filter(x=>!x.publicado&&Number(x.fotos_baixadas)>=FOTOS_MINIMAS).length);
 metric('No site',imps.filter(x=>x.publicado).length);

 painelEspaco(esp);

 const f=panel('Importar empreendimento do site oficial');
 f.append(e('p','Cole o link da página oficial do empreendimento (um por vez). O sistema lê a página, cadastra como rascunho e baixa as fotos otimizadas para redes sociais. Nada vai para o site sem a sua aprovação.'));
 f.append(e('p','Formato do link — Kallas: grupokallas.com.br/empreendimento/NOME · Kazzas: kazzas.com.br/imoveis/NOME'));
 const form=e('form');
 const sc=select(cons.map(c=>[c.id,c.nome+(c.grupo?' ('+c.grupo+')':'')]));sc.id='impConstrutora';
 const url=e('input');url.type='url';url.required=true;url.placeholder='https://grupokallas.com.br/empreendimento/nome';
 field(form,'Construtora',sc);field(form,'Link oficial do empreendimento',url);
 const b=e('button','Importar');b.type='submit';form.append(b);
 form.onsubmit=async ev=>{
  ev.preventDefault();b.disabled=true;
  try{await rpc('ci360_crm_importar',{p_construtora:sc.value,p_url:url.value});render();aviso('Pedido criado. A leitura da página começa em até 2 minutos.')}
  catch(err){aviso('Não foi possível importar: '+err.message)}
  finally{b.disabled=false}
 };
 f.append(form);

 const l=panel('Andamento das importações');
 l.append(e('p',`Para publicar no site, o empreendimento precisa de pelo menos ${FOTOS_MINIMAS} fotos prontas.`));
 l.append(button('Atualizar andamento',()=>render()));
 const grid=e('div','','grid');l.append(grid);
 if(!imps.length)l.append(e('p','Nenhuma importação ainda.'));
 for(const x of imps){
  const prontas=Number(x.fotos_baixadas||0), total=Number(x.fotos_na_fila||0);
  const card=e('article','','property');
  card.append(e('h3',x.titulo||x.url.split('/').filter(Boolean).pop()));
  card.append(e('p',`${x.construtora} · ${nomes[x.status]||x.status} · ${x.publicado?'NO SITE':'rascunho (fora do site)'}`));
  if(total){
   const bar=e('progress');bar.max=total;bar.value=prontas;bar.style.width='100%';
   card.append(e('p',`Fotos prontas: ${prontas} de ${total}`+(x.fotos_com_erro?` · ${x.fotos_com_erro} com erro`:'')),bar);
   if(prontas<total&&esp.pausado)card.append(e('p','⏸ Download pausado: banco sem espaço (veja o quadro "Espaço do banco de fotos").','notice'));
  }
  const pr=x.preco_referencia;
  if(pr&&pr.valor)card.append(e('p',`Preço de referência: a partir de ${brl(pr.valor)} (${pr.fonte}, não oficial — confirmar com a construtora)`));
  else card.append(e('p','Preço: aguardando tabela oficial da construtora'));
  if(x.mensagem)card.append(e('p','Observação: '+x.mensagem));
  const a=e('a','Página oficial ↗');a.href=x.url;a.target='_blank';a.rel='noopener';card.append(a);
  const acoes=e('div');card.append(acoes);
  if(x.imovel_id){
   if(x.publicado){
    acoes.append(button('Tirar do site',()=>{
     acoes.replaceChildren();
     confirmar(acoes,'Tirar este empreendimento do site? Ele volta para rascunho.',async()=>{
      try{await rpc('ci360_crm_publicar_imovel',{p_imovel:x.imovel_id,p_publicar:false});render();aviso('Retirado do site.')}
      catch(err){aviso('Falha: '+err.message)}
     },()=>render());
    }));
   }else if(prontas<FOTOS_MINIMAS){
    const bt=button(`Publicar no site (aguardando fotos: ${prontas} de ${FOTOS_MINIMAS})`,()=>{});
    bt.disabled=true;
    acoes.append(bt,e('p',`Bloqueado: precisa de pelo menos ${FOTOS_MINIMAS} fotos prontas. ${esp.pausado?'O download está pausado por falta de espaço no banco.':'O download continua sozinho; clique em "Atualizar andamento".'}`));
   }else{
    acoes.append(button('Aprovar e publicar no site',()=>{
     acoes.replaceChildren();
     confirmar(acoes,`Publicar "${x.titulo}" no site com ${prontas} fotos? O preço aparece como "consulte" até chegar a tabela oficial.`,async()=>{
      try{await rpc('ci360_crm_publicar_imovel',{p_imovel:x.imovel_id,p_publicar:true});render();aviso('Publicado no site.')}
      catch(err){aviso('Falha: '+err.message)}
     },()=>render());
    }));
   }
  }else{
   acoes.append(e('p','Aguardando a leitura da página oficial para criar o cadastro.'));
  }
  grid.append(card);
 }
}

async function entrar(){
 const {data,error}=await db.auth.getUser();
 if(error||!data.user)return;
 user=data.user;

 const r=await db.rpc('ci360_minhas_empresas');
 const ehAdmRaiz=Array.isArray(r.data)&&r.data.some(x=>x.imobiliaria_id===PLATAFORMA_ID&&x.cargo==='administrador');
 if(Array.isArray(r.data)&&cfg.ci360TenantId&&!ehAdmRaiz)r.data=r.data.filter(x=>x.imobiliaria_id===cfg.ci360TenantId);
 if(r.error||!r.data?.length){
  $('loginStatus').textContent='Acesso restrito ao administrador ou gerente ativo de uma empresa.';
  return;
 }
 // Mais de uma empresa: usa a escolhida antes nesta aba, senão a primeira
 let escolha=null;try{escolha=sessionStorage.getItem('ci360_central_empresa')}catch{}
 // V338: no site de um cliente abre só a empresa daquele site; na matriz, o ADM começa pela própria empresa
 const DO_SITE=Object.entries({'madami-kazzas.pages.dev':'1cd6e553-95b9-475d-8cfe-bbde0719e831','eduardo-miguel.pages.dev':'792d5abb-57a7-4886-8dff-3bfdf5d5edfe','planoego.pages.dev':'c085dca5-f697-48bc-bcee-6207e58a8e02'}).find(([h])=>location.hostname===h||location.hostname.endsWith('.'+h))?.[1];
 SITE_EMPRESA=DO_SITE||null;
 SITE_EMPRESA=DO_SITE||null;
 const minhas=DO_SITE?r.data.filter(x=>x.imobiliaria_id===DO_SITE):r.data;
 if(!minhas.length){$('loginStatus').textContent='Seu acesso não é desta empresa. Entre pelo site da sua empresa.';return}
 const emp=minhas.find(x=>x.imobiliaria_id===escolha)||minhas.find(x=>x.imobiliaria_id===PLATAFORMA_ID)||minhas[0];
 T=emp.imobiliaria_id;EMPRESA=emp.nome;CARGO=emp.cargo;ADM_PLAT_GERAL=!DO_SITE&&r.data.some(x=>x.imobiliaria_id===PLATAFORMA_ID&&x.cargo==='administrador');
 const marca=document.querySelector('header b');if(marca)marca.textContent=EMPRESA.toUpperCase();
 const sub=document.querySelector('header small');if(sub)sub.textContent=(NOME_CARGO[CARGO]||CARGO)+' · V150m';
 if(minhas.length>1){
  const s=select(minhas.map(x=>[x.imobiliaria_id,x.nome]));s.value=T;s.style.width='auto';
  s.onchange=()=>{try{sessionStorage.setItem('ci360_central_empresa',s.value)}catch{}location.reload()};
  $('refresh').before(s);
 }
 ADMIN_PLATAFORMA=T===PLATAFORMA_ID&&CARGO==='administrador';
 if(!DO_SITE&&r.data.some(x=>x.imobiliaria_id===PLATAFORMA_ID&&x.cargo==='administrador')&&!document.getElementById('btnSites')){const b=e('button','🌐 Sites públicos');b.id='btnSites';b.onclick=abrirSitesPublicos;$('refresh').before(b)}
 if(ADMIN_PLATAFORMA&&!revTabs('administracao').includes('Sites públicos'))areas.administracao[2]+='|Sites públicos';
 if(ADMIN_PLATAFORMA&&!revTabs('equipes').includes('Responsabilidade'))areas.equipes[2]=areas.equipes[2].replace('Corretores','Corretores|Responsabilidade');
 const mm=await db.rpc('ci360_meus_modulos',{p_empresa:T});
 MODS=new Set(mm.data||[]);
 // V225: permissões marcadas para esta pessoa valem no lugar das do cargo
 if(CARGO!=='administrador'){const pa=await db.rpc('ci360_minhas_areas',{p_empresa:T});if(Array.isArray(pa.data)&&pa.data.length)CARGO_AREAS[CARGO]=pa.data}
 // V222: permissão extra só para Contas DEMO (o banco confere de novo a cada ação)
 PODE_DEMO=ADMIN_PLATAFORMA;
 if(T===PLATAFORMA_ID&&!ADMIN_PLATAFORMA){const px=await db.rpc('ci360_minhas_permissoes_extra');PODE_DEMO=(px.data||[]).includes('contas_demo');if(PODE_DEMO&&!revTabs('equipes').includes('Contas DEMO'))areas.equipes[2]+='|Contas DEMO'}
 if(T===PLATAFORMA_ID&&CARGO==='gerente'&&MODS.has('digital_presence')&&!areas.midia){
 const a=['midia','Campanhas pagas','Tráfego pago|Aprovações'];areas.midia=a;AREA_MOD.midia='digital_presence';CARGO_AREAS.gerente.push('midia');groups.find(g=>g[0]==='Marketing e Divulgação')[1].push(a)
 }
 authorized=true;
 $('login').hidden=true;
 $('app').hidden=false;
 if(adsReturn&&liberada('marketing')){area='marketing';tab='Tráfego pago'}
 if(location.hash.startsWith('#meta=ok')){const pg=decodeURIComponent((location.hash.match(/pagina=([^&]*)/)||[])[1]||'');history.replaceState(null,'',location.pathname);
  if(liberada('redes')){area='redes';tab='Publicações'}setTimeout(()=>aviso('Facebook e Instagram conectados'+(pg?' ('+pg+')':'')+'. Já pode agendar as publicações.'),400)}
 if(!liberada(area)){const prim=groups.flatMap(g=>g[1]).find(a=>liberada(a[0]));if(prim){area=prim[0];tab=prim[2].split('|')[0]}}
 const relLink=new URLSearchParams(location.search),relRoute={mapa:'Mapa inteligente',vendas:'Vendas realizadas',ranking:'Ranking por filial'}[relLink.get('rel')];if(typeof relRoute==='string'&&REL002_TABS.includes(relRoute)&&liberada('executivo')){area='executivo';tab=relRoute;if(relLink.get('demo')==='1'&&revAdmin())rel002Empresa='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb';}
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

// REV001_INVENTARIO_INTEGRAL
const REV_TAB='Revisão integral (18 áreas)';
const REV_SAAS='Empresas e acessos';
const REV_EXTRAS='Avulsos e cortesias';
const REV_LIMITES='Limites e consumo';
const revAdmin=()=>authorized&&ADMIN_PLATAFORMA&&T===PLATAFORMA_ID&&CARGO==='administrador';
const revTabs=id=>String(areas[id]?.[2]||'').split('|').filter(Boolean);
for(const t of [REV_TAB,REV_SAAS,REV_EXTRAS,REV_LIMITES]){
 if(!revTabs('saas').includes(t))areas.saas[2]+='|'+t;
}
const REV_BLOCOS=[
 ['REV001','Diretoria e inteligência executiva','executivo',['Resumo','Visão gerencial'],'Painel V18 original, VGV e comissão: recuperar e conferir.'],
 ['REV002','Relatórios e gráficos gerenciais','executivo',['Visão geral','Regionais','Diretorias','Superintendências','Gerências','Equipes','Corretores','Metas e rankings'],'Comparativos, gráficos ampliáveis e exportação: homologar.'],
 ['REV003','CRM e Kanban','leads',['Carteira de leads','Funil','Temperatura','Qualificação','Recuperação'],'Conferir ações por etapa e carteira real.'],
 ['REV004','Atendimento IA e humano','leads',['Operação da equipe','Acompanhamento e conversas'],'Conferir transferência, histórico, SLA e entrega real.'],
 ['REV005','Equipes e distribuição','equipes',['Corretores','Hierarquia','Metas','Desempenho'],'Separar cadastro de corretor, vínculo de login e rodízio.'],
 ['REV006','Imóveis e empreendimentos','imoveis',['Cadastrar imóvel','Catálogo','Importar'],'Homologar cadastro, mídia, aprovação e publicação.'],
 ['REV007','Simuladores financeiros','ia',['Central de Setup'],'Simulador 30/35 anos e 60 parcelas: validar cálculo e WhatsApp.'],
 ['REV008','Marketing orgânico e pago','marketing',['Acompanhamento de resultados','Tráfego pago','Campanhas'],'Meta parcial; Google Ads, CPC/CPL e atribuição: validar.'],
 ['REV009','Redes sociais','redes',['Publicações','TikTok','Conexões','Interações','Facebook','Instagram'],'Conferir métricas, agendamento e permissões.'],
 ['REV010','Fábrica de vídeos','studio',['Criar vídeos','Biblioteca','Produção','Aprovações','Agenda'],'Conferir render MP4, acervo e fila.'],
 ['REV011','Financeiro e comissões','financeiro',['Resumo','Comissões','Contas a pagar e receber','Faturas','Repasses'],'Validar receitas, custos, repasses e competência.'],
 ['REV012','Jurídico e contratos','documentos',['Contratos','Registro de contratos','Assinaturas'],'Validar documentos, LGPD e assinatura.'],
 ['REV013','Usuários e permissões','administracao',['Usuários','Permissões','Auditoria','Hierarquia'],'Conferir login, convite, bloqueio e escopo real.'],
 ['REV014','Pacotes e licenciamento','saas',['Licenças','Pacotes','Módulos',REV_SAAS,REV_EXTRAS],'Conferir preços, validade, liberação e cancelamento.'],
 ['REV015','Consumo, custos e rentabilidade','saas',[REV_LIMITES],'Limites de uso e medição de consumo ainda não homologados.'],
 ['REV016','Tecnologia e automações','integracoes',['Resumo','Supabase','n8n','Docker','WhatsApp','Studio','Redes sociais','Cloudflare'],'Conferir telemetria e saúde dos serviços.'],
 ['REV017','Segurança e backups','juridico',['LGPD','Pendências'],'Validar RLS, isolamento, logs, backups e restauração.'],
 ['REV018','Replicação e atualização dos clientes','saas',[REV_SAAS,REV_TAB],'Homologar matriz antes de replicar; sem publicação automática.']
];
const revPode=(id,t)=>!!areas[id]&&liberada(id)&&revTabs(id).includes(t)&&
 (id!=='saas'||revAdmin())&&
 (id!=='administracao'||t!=='Sites públicos'||revAdmin())&&
 (id!=='administracao'||!['Permissões','Auditoria'].includes(t)||['administrador','diretoria'].includes(CARGO))&&
 (id!=='imoveis'||t!=='Cadastrar imóvel'||['administrador','diretoria','superintendencia','gerente'].includes(CARGO))&&
 (id!=='marketing'||t!=='Acompanhamento de resultados'||['administrador','diretoria','superintendencia','gerente'].includes(CARGO))&&
 (id!=='financeiro'||!['Contas a pagar e receber','Faturas','Repasses'].includes(t)||['administrador','diretoria'].includes(CARGO))&&
 (id!=='documentos'||t!=='Registro de contratos'||['administrador','diretoria'].includes(CARGO));
function revLink(host,id,t,label=t){if(!revPode(id,t))return;const b=button(label,()=>open(id,t),'sec');if(area===id&&tab===t)b.classList.add('active');host.append(b);}
const menuAbertos=new Set(['atalhos']);
const ordemMenu=(a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base',numeric:true});
const chaveMenu=k=>'ci360-menu-'+T+'-'+user.id+'-'+k;
function lerMenu(k){
 try{return JSON.parse(localStorage.getItem(chaveMenu(k))||'[]').filter(v=>Array.isArray(v)&&v.length===2&&revPode(v[0],v[1]))}catch{return []}
}
function gravarMenu(k,itens){try{localStorage.setItem(chaveMenu(k),JSON.stringify(itens))}catch{aviso('O navegador não permitiu salvar as preferências do menu.')}}
function marcarMenu(k){
 if(!authorized||!T||!user?.id||!revPode(area,tab))return;
 const itens=lerMenu(k),fora=itens.filter(([a,t])=>a!==area||t!==tab);
 if(k==='recentes'||fora.length===itens.length)fora.unshift([area,tab]);
 gravarMenu(k,k==='recentes'?fora.slice(0,5):fora);
}
function rotuloTela(a,t){
 if(a==='imoveis'&&t==='Catálogo')return 'Meus imóveis';
 if(a==='imoveis'&&t==='Cadastrar imóvel')return '+ Cadastrar imóvel';
 if(a==='imoveis'&&t==='Importar')return 'Importar da construtora';
 if(a==='executivo'&&t===REL_DEMO_TAB)return 'Demonstração (20 clientes de exemplo)';
 if((a==='leads'||a==='comercial')&&t==='Funil')return 'Funil de vendas (Kanban)';
 return t;
}
function nomeMenu([a,t]){return areas[a][1]+' › '+rotuloTela(a,t)}

function controlesMenuCedro(nav){
 const busca=$('buscaMenu'),side=$('sidebar');
 if($('cedroNavegacao'))return;
 const wrap=e('div');wrap.id='cedroNavegacao';
 busca.before(wrap);wrap.append(busca);
 busca.placeholder='Acesso rápido: digite tela ou assunto';busca.setAttribute('aria-label','Acesso rápido no menu');
 const style=e('style',`
 #cedroNavegacao{position:sticky;top:-20px;z-index:3;background:#10263d;padding:10px 0 8px;border-bottom:1px solid #52657a;margin-bottom:8px}
 #cedroNavegacao input{margin:0 0 6px;width:100%}
 #cedroNavegacao div{display:grid;grid-template-columns:1fr 1fr;gap:5px}
 #cedroNavegacao button{font-size:13px;font-weight:650;padding:8px 3px;color:#fff;background:#294760;border:1px solid #55728a}
 #cedroNavegacao button:hover{background:#386387}
 #cedroNavegacao button:focus-visible{outline:2px solid #f5d58e}
 #menu details details{margin-left:6px;border-left:1px solid #54718c;padding-left:6px}
 #menu details details summary{color:#f3d293}
 @media(max-width:780px){#cedroNavegacao{position:static}}
 `);
 const row=e('div');
 function expandir(sim){
  busca.value='';menuAbertos.clear();
  if(sim){
   menu();
   for(const d of nav.querySelectorAll('details[data-rev]')){
    menuAbertos.add(d.dataset.rev);
    d.open=true;
   }
  }else{
   menu();
   for(const d of nav.querySelectorAll('details[data-rev]'))d.open=false;
  }
  side.scrollTop=0;
 }
 row.append(button('Abrir todos',()=>expandir(true)),button('Recolher todos',()=>expandir(false)));
 const fav=button('☆ Favoritar tela',()=>{marcarMenu('favoritos');menu()});
 fav.id='menuFav';fav.style.gridColumn='1 / -1';row.append(fav);
 wrap.append(style,row);
 busca.addEventListener('input',()=>{side.scrollTop=0});
 busca.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&busca.value.trim()){
   const first=nav.querySelector('button.btn-sec');
   if(first){ev.preventDefault();first.click();}
  }
 });
 nav.addEventListener('toggle',ev=>{
  const d=ev.target;if(!d.dataset.rev||!nav.contains(d)||busca.value.trim())return;
  if(d.open)menuAbertos.add(d.dataset.rev);else menuAbertos.delete(d.dataset.rev);
 },true);
}
// V160: menu rápido do dia a dia (só telas que existem; cada cargo vê o que pode)
function QUICK_DIA(){return [
 ['imoveis','Importar','Importar empreendimento'],
 ['leads','Qualificação','Qualificar clientes'],['leads','Recuperação','Recuperar clientes parados'],
 ['ia','Conversas','Conversas (Íris e WhatsApp)'],
 ['agenda','Visitas','Agenda de visitas'],['agenda','Compromissos','Compromissos'],
 ['negociacoes','Propostas','Propostas'],
 ['marketing','Criar campanha','Criar campanha'],['studio','Criar vídeos','Fábrica de vídeos'],
 ['redes','Publicações','Publicações nas redes'],['equipes','Corretores','Gestão de corretores']]}
// V310: Central de Setup no topo, para achar rápido sem crescer o menu
function botaoSetup(){
 let b=$('btnSetup');const pode=authorized&&['administrador','diretoria'].includes(CARGO)&&revPode('ia','Central de Setup');
 if(!pode){if(b)b.hidden=true;return}
 if(!b){b=button('⚙ Central de Setup',()=>{open('ia','Central de Setup');scrollTo(0,0)},'sec');b.id='btnSetup';$('refresh').before(b)}
 b.hidden=false;b.setAttribute('aria-current',area==='ia'&&tab==='Central de Setup'?'page':'false');
}
function revMenu(){
 botaoSetup();
 const nav=$('menu'),q=String($('buscaMenu').value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const match=x=>!q||q.split(/\s+/).every(w=>norm(x).includes(w));
 const cedro=authorized&&T===PLATAFORMA_ID;
 controlesMenuCedro(nav);
 {
  const f=$('menuFav'),saved=lerMenu('favoritos').some(([a,t])=>a===area&&t===tab);
  f.hidden=!authorized||!revPode(area,tab);f.textContent=saved?'★ Remover dos favoritos':'☆ Favoritar tela';
  f.title=areas[area]?nomeMenu([area,tab]):'';f.setAttribute('aria-pressed',String(saved));
 }
 const scroll=$('sidebar').scrollTop;
 nav.replaceChildren();
 // Menus iniciam minimizados; abrem ao clicar (menuAbertos) ou automaticamente ao digitar no acesso rápido (q)
 function group(host,key,title,fn){
  const d=e('details');d.dataset.rev=key;d.append(e('summary',title));fn(d);
  if(d.children.length>1){
   d.open=!!q||menuAbertos.has(key);
   host.append(d);
  }
 }
 const aliases={
  'Sites públicos':'clientes madami kazzas plano go eduardo miguel cedroipe vitrine',
  'Aprovações':'gestor superintendencia gerente liberar campanhas',
  'Tráfego pago':'google ads facebook instagram cpc palavras leilao orcamento campanha anuncios',
  'Responsabilidade':'equipes prazos transferencia rodizio gerente corretor',
  'Funil':'kanban vendas comercial leads',
  'Carteira de leads':'leads clientes carteira crm atendimento',
  'Operação da equipe':'atendimento iris whatsapp ia humano chat',
  'Acompanhamento e conversas':'conversas whatsapp mensagens iris historico',
  'Fila e agenda de vídeos':'fabrica publicacoes producao controle videos',
  'Criar vídeos':'fabrica videos mp4 studio reels shorts',
  'Usuários':'creci equipe cadastro convite login senha primeiro acesso usuarios',
  'Corretores':'equipe corretores vendedores cadastro creci',
  'Cadastrar imóvel':'imoveis empreendimentos catalogo fotos plantas cadastro',
  'Visão geral':'relatorios rel001 rel002 gerencial demo 20 clientes vendas ranking mapa indicadores'
 };
 const add=(host,id,t,label,context='')=>{if(match(label+' '+t+' '+context+' '+(aliases[t]||'')))revLink(host,id,t,label);};
 add(nav,'hunter','Hoje','🎯 Íris Hunter','oportunidades do dia agente prospecção prospeccao parceiros leads robô google maps mapa contatos captados origem busca');
 add(nav,'portais','Anúncios','📢 Portais: sites grátis, ZAP, VivaReal, OLX, Chaves na Mão','integração integracao anuncio anunciar portal viva real');
 const quick=[
  ['leads','Funil','Kanban comercial'],
  ['leads','Carteira de leads','Central de Leads'],
  ['leads','Operação da equipe','Atendimento IA / WhatsApp'],
  ['imoveis','Cadastrar imóvel','Cadastrar imóvel'],
  [acessoMidia(),'Tráfego pago','Tráfego pago (Anúncios)'],
  ['redes','Publicações','Publicações nas redes sociais'],
  ['studio','Criar vídeos','Fábrica de vídeos'],
  ['executivo','Visão geral','Relatórios e Mapa dinâmico'],
  ['administracao','Usuários','Usuários e CRECI'],
  ['equipes','Corretores','Gestão de corretores']
 ];
 if(cedro){
  quick.push(['administracao','Sites públicos','Sites públicos']);
 }
 if(!q)add(nav,'executivo','Resumo','Painel Executivo','inicio home');
 group(nav,'atalhos','⚡ Acessos rápidos',d=>{
  for(const [id,t,label] of quick)add(d,id,t,label,'acesso rapido atalhos');
 });
 group(nav,'favoritos','★ Favoritos',d=>{
  for(const pair of lerMenu('favoritos').sort((a,b)=>ordemMenu(nomeMenu(a),nomeMenu(b))))add(d,...pair,nomeMenu(pair),'favoritos');
 });
 group(nav,'recentes','Recentes',d=>{
  for(const pair of lerMenu('recentes'))add(d,...pair,nomeMenu(pair),'recentes');
 });
 if(revAdmin())group(nav,'saas-destaque','Gestão da Plataforma SaaS',d=>{
  for(const [t,label] of [[REV_TAB,'Revisão integral — 18 áreas'],[REV_SAAS,'Empresas e acessos'],['Licenças','Liberação de acesso e licenças'],['Pacotes','Pacotes comerciais'],['Módulos','Preços dos módulos'],[REV_EXTRAS,'Módulos avulsos e cortesias'],[REV_LIMITES,'Limites e consumo']])add(d,'saas',t,label,'plataforma saas licencas');
 });
 group(nav,'executivo','Relatórios Gerenciais',d=>{for(const t of revTabs('executivo').filter(t=>t!=='Resumo'))add(d,'executivo',t,t,'executivo relatorios gerenciais rel001 rel002 demo 20 leads');});
 for(const [title,items] of groups)group(nav,'g:'+title,title,d=>{
  for(const a of items){if(a[0]==='executivo'||a[0]==='saas'||!liberada(a[0]))continue;group(d,'a:'+a[0],a[1],h=>{for(const t of revTabs(a[0]))add(h,a[0],t,t,title+' '+a[1]);});}
 });
 if(!nav.children.length)nav.append(e('p','Nenhum acesso autorizado encontrado.'));
 $('sidebar').scrollTop=q?0:scroll;
}
function revTabela(p,cols,rows){const w=e('div','','scroll'),t=e('table'),h=t.createTHead().insertRow();for(const c of cols)h.append(e('th',c));const b=t.createTBody();for(const r of rows){const tr=b.insertRow();for(const v of r){const td=e('td');if(v instanceof Node)td.append(v);else td.textContent=String(v??'—');tr.append(td);}}w.append(t);p.append(w);if(!rows.length)p.append(e('p','Nenhum registro.'));}
function revMapa(){const p=panel('Revisão integral — 18 áreas');p.append(e('p','Inventário da matriz instalada. Acesso encontrado não equivale a homologação. Não cria registros de demonstração nem publica alterações.'));
 let total=0;const rows=REV_BLOCOS.map(([cod,nome,id,tabs,nota])=>{const d=e('div','','actions');for(const t of tabs)revLink(d,id,t);const n=d.children.length;total+=n;return [cod,nome,n+' / '+tabs.length+' rotas cadastradas',d,nota];});metric('Blocos de revisão',REV_BLOCOS.length);metric('Atalhos localizados',total);revTabela(p,['Código','Área','Rotas','Abrir controle','Validação pendente'],rows);
 const other=panel('Todos os controles registrados');for(const id of Object.keys(areas)){if(!liberada(id))continue;const d=e('details','','panel');d.append(e('summary',areas[id][1]));const acts=e('div','','actions');for(const t of revTabs(id))revLink(acts,id,t);if(acts.children.length){d.append(acts);other.append(d);}}
}
async function revPlataforma(){
 const p=panel(tab),v=seq,view=tab,active=()=>revAdmin()&&v===seq&&p.isConnected;
 const msg=e('p','Consultando dados autorizados...');p.append(msg);const {data,error}=await db.rpc('ci360_revisao_plataforma_v1');if(!active())return;if(error){msg.textContent='Consulta indisponível: '+error.message;return;}msg.remove();
 const lic=data.licencas||{},emps=lic.empresas||[],plans=lic.planos||[],mods=lic.modulos||[],limites=data.limites||[];
 const real=new Map((data.empresas||[]).map(x=>[x.id,x]));const nomePlano=id=>plans.find(x=>x.id===id)?.nome||'Sem pacote';const dinheiro=v=>v==null?'A definir':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const dataFim=x=>x?new Date(x).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem prazo';
 metric('Empresas',emps.length);metric('Pacotes ativos',plans.filter(x=>x.ativo).length);metric('Módulos cadastrados',mods.length);metric('Pacotes sem preço',plans.filter(x=>x.preco==null).length);
 const nav=e('div','','actions');for(const t of ['Licenças','Pacotes','Módulos',REV_SAAS,REV_EXTRAS,REV_LIMITES,REV_TAB])if(t!==view)revLink(nav,'saas',t);p.append(nav);
 if(view===REV_LIMITES){p.append(e('p','Configuração real dos pacotes. Limite ausente não significa uso ilimitado. Medição de consumo e aplicação das quotas não estão homologadas.'));revTabela(p,['Pacote','Limites cadastrados','Situação'],limites.map(x=>[x.nome,JSON.stringify(x.limites||{}),Object.keys(x.limites||{}).length?'Configuração existente — verificar aplicação':'Não definidos']));return;}
 if(view===REV_SAAS){revTabela(p,['Empresa','Situação','Pacote','Licença','Validade','Usuários ativos','Usuários inativos','Módulos efetivos','Mensalidade'],emps.map(x=>{const r=real.get(x.id)||{},a=x.assinatura||{};return [x.nome,r.status,x.plataforma?'Matriz':nomePlano(a.plano_id),x.plataforma?'Matriz':a.status||'Sem licença',dataFim(a.fim),r.usuarios_ativos,r.usuarios_inativos,r.modulos_efetivos,x.plataforma?'Sem cobrança':dinheiro(a.preco)];}));p.append(e('p','Contagem de vínculos ativos, não confirmação de login. Criação de usuários, bloqueio de conta, limites e cobrança precisam de homologação própria.'));return;}
 const emp=select([['','Selecione a empresa'],...emps.filter(x=>!x.plataforma).map(x=>[x.id,x.nome])]);field(p,'Empresa',emp);const body=e('div');p.append(body);let busy=false;
 function draw(){body.replaceChildren();const x=emps.find(y=>y.id===emp.value);if(!x||x.plataforma)return;const a=x.assinatura||{},r=real.get(x.id)||{};body.append(e('p','Situação cadastral: '+(r.status||'—')+' | Módulos efetivos: '+(r.modulos_efetivos??'—')));
 const form=e('div','','panel');body.append(form);
 async function salvar(fn,args,text){if(busy||!active()||!confirm(text))return;busy=true;for(const b of form.querySelectorAll('button,input,select'))b.disabled=true;try{const z=await db.rpc(fn,args);if(z.error)throw z.error;if(active())render();}catch(err){if(active()){aviso('Não foi possível salvar: '+err.message);draw();}}finally{busy=false;}}
 const parse=v=>{const s=v.trim().replace(',','.');return !s?null:/^\d+(\.\d{1,2})?$/.test(s)?Number(s):NaN;};const iso=v=>v?new Date(v+'T23:59:59-03:00').toISOString():null;
 if(view==='Licenças'){
 const plano=select([['','Sem pacote'],...plans.filter(y=>y.ativo||y.id===a.plano_id).map(y=>[y.id,y.nome])]);plano.value=a.plano_id||'';
 const st=select(STATUS);st.value=a.status||'teste';const fim=e('input');fim.type='date';fim.value=a.fim?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(a.fim)):'';const preco=e('input');preco.inputMode='decimal';preco.value=a.preco??'';
 field(form,'Pacote',plano);field(form,'Situação da licença',st);field(form,'Validade',fim);field(form,'Preço combinado (R$)',preco);
 form.append(e('p','Mudar a licença não muda módulos avulsos. Suspender ou cancelar pode bloquear o cliente. Situação cadastral inativa não é reativada por este formulário.'));
 form.append(button('Salvar licença',()=>{const valor=parse(preco.value);if(Number.isNaN(valor)||!st.value){aviso('Preço ou situação inválida.');return;}salvar('ci360_licencas_assinatura',{p_empresa:x.id,p_plano:plano.value||null,p_status:st.value,p_fim:iso(fim.value),p_preco:valor},'Confirma alterar a licença de '+x.nome+' para '+st.value+'?');},'ok'));return;
 }
 const mod=select([['','Selecione o módulo'],...mods.map(m=>[m.code,m.nome])]);const origem=select([['avulso','Avulso'],['cortesia','Cortesia']]);const preco=e('input');preco.inputMode='decimal';const fim=e('input');fim.type='date';const status=e('p');
 field(form,'Módulo',mod);field(form,'Origem',origem);field(form,'Preço mensal (R$)',preco);field(form,'Validade',fim);form.append(status);
 const sync=()=>{const y=(x.extras||[]).find(z=>z.code===mod.value);origem.value=y?.origem==='cortesia'?'cortesia':'avulso';preco.value=y?.preco??'';fim.value=y?.fim?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(y.fim)):'';status.textContent=!mod.value?'':(y?'Registro avulso: '+(y.ativo?'ativo':'inativo'):'Sem registro avulso')+' | Acesso efetivo: '+((x.efetivos||[]).includes(mod.value)?'sim':'não');};mod.onchange=sync;sync();
 function acao(ativo){if(!mod.value){aviso('Selecione o módulo.');return;}const valor=parse(preco.value);if(ativo&&(Number.isNaN(valor)||(origem.value==='cortesia'&&valor!=null&&valor!==0))){aviso('Preço inválido para esta modalidade. Cortesia deve ser gratuita.');return;}salvar('ci360_licencas_avulso',{p_empresa:x.id,p_modulo:mod.value,p_ativo:ativo,p_origem:origem.value,p_preco:ativo?(origem.value==='cortesia'?0:valor):null,p_fim:ativo?iso(fim.value):null},'Confirma '+(ativo?'liberar/atualizar':'remover o registro avulso de')+' '+mod.selectedOptions[0].textContent+' para '+x.nome+'?');}
 form.append(button('Liberar / atualizar módulo',()=>acao(true),'ok'),button('Remover módulo avulso',()=>acao(false),'perigo'));
 body.append(e('p','Remover um avulso não retira o acesso concedido pelo pacote.'));
 revTabela(body,['Módulo','Origem','Ativo','Preço','Validade','Acesso efetivo'],(x.extras||[]).map(y=>[mods.find(m=>m.code===y.code)?.nome||y.code,y.origem,y.ativo?'Sim':'Não',dinheiro(y.preco),dataFim(y.fim),(x.efetivos||[]).includes(y.code)?'Sim':'Não']));
 }
 emp.onchange=draw;draw();
}
const revRenderOriginal=render;
render=function(){
 if(area!=='saas'||!['Licenças',REV_TAB,REV_SAAS,REV_EXTRAS,REV_LIMITES].includes(tab))return revRenderOriginal();
 seq++;for(const id of ['submenus','indicadores','conteudo','aviso'])$(id).replaceChildren();$('titulo').textContent='Gestão da Plataforma SaaS';$('breadcrumb').textContent='Central administrativa / Plataforma SaaS';$('descricao').textContent='Administração da matriz · Homologação';if(!revAdmin()){aviso('Acesso exclusivo da administração da plataforma.');return;}
 for(const t of revTabs('saas'))revLink($('submenus'),'saas',t);
 if(tab===REV_TAB)revMapa();else revPlataforma().catch(err=>aviso('Consulta indisponível: '+err.message));
};
menu=revMenu;


// FAB011_CONTROLE_UNIFICADO
const FAB011_TAB='Fila e agenda de vídeos';
if(!areas.studio[2].split('|').includes(FAB011_TAB))areas.studio[2]+='|'+FAB011_TAB;
const fab011MenuAnterior=menu,fab011RenderAnterior=render;
menu=function(){
 fab011MenuAnterior();
};
render=function(){
 if(area!=='studio'||tab!==FAB011_TAB)return fab011RenderAnterior();
 seq++;for(const id of ['submenus','indicadores','conteudo','aviso'])$(id).replaceChildren();
 $('titulo').textContent='Controle da fábrica e publicações';
 $('breadcrumb').textContent='Central administrativa / Studio de Vídeos';
 $('descricao').textContent='Produção e agenda · Dados autorizados';
 if(!authorized||!liberada('studio'))return aviso('Acesso não autorizado.');
 for(const t of areas.studio[2].split('|')){const b=button(t,()=>open('studio',t));if(t===tab)b.classList.add('active');$('submenus').append(b);}
 fab011Tela();
};
function fab011Tela(){
 const v=seq,empresa=T,p=panel('Fila de produção e calendário de postagens');
 const ativo=()=>authorized&&T===empresa&&seq===v&&p.isConnected;
 const tz='America/Sao_Paulo',diaSP=x=>x?new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x)):'';
 const dt=x=>x?new Date(x).toLocaleString('pt-BR',{timeZone:tz}):'—';
 const dia=e('input');dia.type='date';dia.value=diaSP(new Date());
 const emp=select([['','Todas as empresas autorizadas']]);
 const st=e('p','Carregando...'),out=e('div');
 const bar=e('div','','actions');field(bar,'Data da agenda',dia);field(bar,'Empresa',emp);
 bar.append(button('Hoje',()=>{dia.value=diaSP(new Date());carregar();},'sec'),button('Atualizar',()=>carregar(),'sec'),button('Gerenciar produção da empresa selecionada na Central',()=>open('studio','Criar vídeos'),'sec'));
 if(liberada('redes'))bar.append(button('Gerenciar publicações da empresa selecionada na Central',()=>open('redes','Publicações'),'sec'));
 p.append(bar,e('small','Meta informada: 10 vídeos/dia por empresa. Consulta a cada 20 segundos. Os botões de gestão usam a empresa selecionada no cabeçalho da Central.'),st,out);
 let dados=[],req=0,loading=false,ultimaData='';
 const nomes={pendente:'Na fila',gerando:'Gerando',pronto:'Pronto',erro:'Erro',rascunho:'A aprovar',agendado:'Agendado',publicando:'Publicando',aguardando_instagram:'Instagram processando',publicado:'Publicado',parcial:'Parcial',cancelado:'Cancelado'};
 const estado=x=>nomes[x]||x||'—';
 function tabela(host,titulo,cols,rows){host.append(e('h3',titulo));const wrap=e('div','','scroll'),t=e('table'),h=t.createTHead().insertRow();for(const c of cols)h.append(e('th',c));const body=t.createTBody();for(const row of rows){const tr=body.insertRow();for(const x of row)tr.append(e('td',String(x??'—')));}wrap.append(t);host.append(wrap);if(!rows.length)host.append(e('p','Nenhum registro.','muted'));}
 function desenhar(){
  if(!ativo())return;out.replaceChildren();$('indicadores').replaceChildren();
  const vis=dados.filter(x=>!emp.value||emp.value===x.id),ok=vis.filter(x=>x.data);
  const lot=ok.flatMap(x=>x.data.lotes||[]),ag=ok.flatMap(x=>x.data.agenda||[]);
  const sum=(arr,k)=>arr.reduce((s,x)=>s+Number(x[k]||0),0);
  if(ok.length){metric('Lotes ativos',lot.filter(x=>['pendente','gerando'].includes(x.status)).length);metric('Vídeos restantes na fila ativa',sum(lot.filter(x=>['pendente','gerando'].includes(x.status)).map(x=>({n:Math.max(0,Number(x.total||0)-Number(x.gerados||0))})),'n'));metric('Lotes com erro no recorte',lot.filter(x=>x.status==='erro').length);metric('Agendados na data',ag.filter(x=>x.status==='agendado'&&diaSP(x.agendado_em)===dia.value).length);metric('Publicados na data',ag.filter(x=>x.status==='publicado'&&diaSP(x.publicado_em)===dia.value).length);metric('Publicações atrasadas',ag.filter(x=>x.atrasado).length);}
  for(const a of vis){
   const b=e('section','','panel');b.append(e('h2',a.nome));out.append(b);
   if(!a.data){b.append(e('p','Consulta indisponível: '+a.erro,'notice'));continue;}
   const d=a.data,m=d.modo||{},l=d.lotes||[],j=d.agenda||[];
   b.append(e('p','Postagem automática: '+(m.automatico===true?'LIGADA':m.automatico===false?'DESLIGADA':'indisponível')+' · Horários: '+((m.horarios||[]).join(' | ')||'não informados')));
   tabela(b,'Produção — ativos e lotes do dia selecionado',['Pedido','Duração','Situação','Gerados / total','Agendamento','Última atualização','Erro / alerta'],l.map(x=>[dt(x.criado_em),(x.duracoes||[]).join(', ')+' s',estado(x.status),`${x.gerados??0} / ${x.total??0}`,x.auto_agendar?'Automático':'Manual',dt(x.atualizado_em),x.erro||(x.status==='gerando'&&x.trava_ate&&Date.parse(x.trava_ate)<Date.now()?'Prazo da trava vencido; conferir motor':'—')]));
   tabela(b,'Agenda — data selecionada, rascunhos e pendências anteriores',['Agendado para','Publicado em','Título','Formato','Redes','Situação','Erro / alerta'],j.map(x=>[dt(x.agendado_em),dt(x.publicado_em),x.titulo,x.formato,(Array.isArray(x.canais)?x.canais:[]).join(', '),estado(x.status),x.erro||(x.atrasado?'Horário vencido; verificar publicador':'—')]));
  }
  if(!vis.length)out.append(e('p','Nenhuma empresa disponível para consulta.'));
 }
 async function carregar(){
  if(!ativo()||!dia.value)return;
  const n=++req,ref=dia.value;loading=true;st.textContent='Consultando '+ref+'...';
  if(ultimaData!==ref){dados=[];desenhar();}
  try{
   const r=await db.rpc('ci360_minhas_empresas');if(r.error)throw r.error;if(SITE_EMPRESA)r.data=(r.data||[]).filter(x=>x.imobiliaria_id===SITE_EMPRESA);
   const lista=(r.data||[]).filter(x=>['administrador','diretoria','superintendencia','gerente'].includes(x.cargo)&&(ADMIN_PLATAFORMA&&empresa===PLATAFORMA_ID||x.imobiliaria_id===empresa));
   const rs=await Promise.all(lista.map(async x=>{try{const z=await db.rpc('ci360_fabrica_controle_v1',{p_empresa:x.imobiliaria_id,p_dia:ref});return {id:x.imobiliaria_id,nome:x.nome,data:z.error?null:z.data,erro:z.error?.message||'Sem resposta'};}catch(err){return {id:x.imobiliaria_id,nome:x.nome,erro:err.message};}}));
   if(!ativo()||n!==req)return;dados=rs;ultimaData=ref;const old=emp.value;emp.replaceChildren(new Option('Todas as empresas autorizadas',''),...rs.map(x=>new Option(x.nome,x.id)));emp.value=old;if(emp.selectedIndex<0)emp.value='';
   st.textContent='Última consulta: '+dt(new Date())+' · Horário de Brasília';desenhar();
  }catch(err){if(ativo()&&n===req){dados=[];desenhar();st.textContent='Falha na consulta: '+err.message;}}
  finally{if(n===req)loading=false;}
 }
 emp.onchange=desenhar;dia.onchange=carregar;
 const timer=setInterval(()=>{if(!ativo()){clearInterval(timer);return;}if(!document.hidden&&!loading)carregar();},20000);
 carregar();
}



// TEC-N8N001: inventário FAB036, somente leitura, sem transmitir arquivos ou credenciais.
function tecN8nPainel(){
 if(!revAdmin()){aviso('Inventário n8n exclusivo da administração da matriz.');return;}
 $('descricao').textContent='Central de automações · Inventário FAB036 · Somente leitura';
 const p=panel('Central de automações n8n'), key='ci360-fab036:'+T+':'+user.id;
 const note=e('p','','notice'),bar=e('div','','actions'), file=e('input');file.type='file';file.accept='.html,.htm,.json,.csv';file.setAttribute('aria-label','Arquivo de inventário FAB036');file.style.display='none';
 const busca=e('input');busca.placeholder='Buscar workflow, módulo ou ID';busca.setAttribute('aria-label','Buscar workflow');
 const mod=select([['','Todos os módulos']]),est=select([['','Todos os estados'],['ATIVO','Ativos'],['INATIVO','Inativos'],['DESCONHECIDO','Não informado']]);
 const list=e('div'),info=e('p'),graf=e('div');graf.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:12px 0';
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const txt=v=>typeof v==='string'||typeof v==='number'?String(v).trim().slice(0,500):'';
 const count=v=>Array.isArray(v)?v.length:v!==null&&v!==undefined&&String(v).trim()!==''&&/^\d+$/.test(String(v).trim())?Number(v):null;
 const status=v=>[true,1,'true','1','ativo','active','sim','yes'].includes(typeof v==='string'?norm(v):v)?'ATIVO':[false,0,'false','0','inativo','inactive','nao','no'].includes(typeof v==='string'?norm(v):v)?'INATIVO':'DESCONHECIDO';
 function clean(o,m=''){
  if(!o||typeof o!=='object'||Array.isArray(o))return null;
  const x=Object.fromEntries(Object.entries(o).map(([k,v])=>[norm(k).replace(/[ _-]/g,''),v]));
  const name=txt(x.workflow??x.nome??x.name??x.workflownome??x.workflowname);if(!name)return null;
  const id=txt(x.id??x.workflowid);const link=txt(x.url??x.link??x.abrir??x.editor??x.editorurl??x.workflowurl);
  const fromLink=link.match(/\/workflow\/([A-Za-z0-9_-]+)(?:[/?#]|$)/)?.[1]||'';
  const ident=/^[A-Za-z0-9_-]{1,120}$/.test(id)?id:fromLink;
  const group=txt(x.modulo??x.module??x.area??x.categoria??x.grupo??x.group??m)||'Sem módulo informado';
  return {name,id:ident,group,status:status(x.active??x.ativo??x.estado??x.status),nodes:count(x.nos??x.nodes??x.nodecount??x.qtdnos??x.totalnos),deps:count(x.dependencias??x.dependencies??x.deps??x.dependencycount),updated:txt(x.atualizadoem??x.updatedat??x.ultimaalteracao)};
 }
 function extract(data,m='',depth=0){
  if(depth>8||data==null)return [];
  if(Array.isArray(data))return data.flatMap(o=>extract(o,m,depth+1));
  if(typeof data!=='object')return [];
  for(const k of ['workflows','rows','items','data','registros'])if(Array.isArray(data[k]))return extract(data[k],txt(data.modulo??data.module??data.area??data.nome??data.name)||m,depth+1);
  const direct=clean(data,m);if(direct)return [direct];
  return Object.entries(data).flatMap(([k,v])=>typeof v==='object'?extract(v,depth===0&&Array.isArray(v)?k:m,depth+1):[]);
 }
 function csv(s){
  const line=s.split(/\r?\n/)[0],sep=line.includes(';')?';':line.includes('\t')?'\t':',';const rows=[];let row=[],v='',quoted=false;
  for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){v+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===sep){row.push(v);v='';}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v='';}else v+=c;}
  row.push(v);if(row.some(x=>x.trim()))rows.push(row);const heads=rows.shift()||[];return rows.map(r=>Object.fromEntries(heads.map((k,i)=>[k,r[i]??''])));
 }
 function jsonCandidates(source){
  const out=[];for(const mt of source.matchAll(/(?:const|let|var)\s+[\w$]+\s*=\s*(\[|\{)/g)){
   const start=mt.index+mt[0].length-1;let depth=0,quote=false,escape=false;
   for(let i=start;i<source.length;i++){const c=source[i];if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quote=false;continue;}if(c==='"')quote=true;else if(c==='['||c==='{')depth++;else if(c===']'||c==='}'){if(--depth===0){try{out.push(JSON.parse(source.slice(start,i+1)));}catch{}break;}}}
  }return out;
 }
 function parse(s,name){
  s=s.replace(/^\uFEFF/,'');let rows=[];
  if(/\.json$/i.test(name))rows=extract(JSON.parse(s));
  else if(/\.csv$/i.test(name))rows=extract(csv(s));
  else{
   const inert=document.createElement('template');inert.innerHTML=s;let group='';
   for(const n of inert.content.querySelectorAll('h2,h3,h4,table')){
    if(n.tagName!=='TABLE'){group=txt(n.textContent);continue;}
    const header=norm(n.querySelector('tr')?.textContent);if(!header.includes('workflow')||!header.includes('estado'))continue;
    for(const tr of n.querySelectorAll('tr')){const cells=[...tr.querySelectorAll('td')];if(cells.length<4)continue;const a=cells[4]?.querySelector('a');const row=clean({nome:cells[0].textContent,estado:cells[1].textContent,nos:cells[2].textContent,dependencias:cells[3].textContent,link:a?.getAttribute('href')},group);if(row)rows.push(row);}
   }
   const embedded=[];for(const sc of inert.content.querySelectorAll('script')){const src=sc.textContent;try{embedded.push(...extract(JSON.parse(src)));}catch{}for(const d of jsonCandidates(src))embedded.push(...extract(d));}
   if(embedded.length>rows.length)rows=embedded;
  }
  if(!rows.length)throw Error('Nenhum workflow reconhecido. Use o inventário HTML FAB036 completo ou o CSV/JSON de inventário.');
  if(rows.length>5000)throw Error('Inventário excede 5.000 registros.');
  const seen=new Set();return rows.filter(r=>!r.id||(!seen.has(r.id)&&seen.add(r.id)));
 }
 let data=null;try{const raw=JSON.parse(sessionStorage.getItem(key)||'null');if(raw&&Array.isArray(raw.rows))data=raw;}catch{}
 function options(){const old=mod.value;mod.replaceChildren(new Option('Todos os módulos',''));for(const m of [...new Set((data?.rows||[]).map(r=>r.group))].sort((a,b)=>a.localeCompare(b,'pt-BR')))mod.add(new Option(m,m));mod.value=[...mod.options].some(o=>o.value===old)?old:'';}
 function draw(){
  if(!p.isConnected||!revAdmin())return;
  $('indicadores').replaceChildren();list.replaceChildren();graf.replaceChildren();
  if(!data){note.textContent='Inventário histórico FAB036 de 16/12/2026 às 15:18:58: 83 workflows, 21 ativos, 62 inativos, 11 módulos. A lista atual ainda não foi carregada.';for(const [l,v] of [['Total (histórico)',83],['Ativos (histórico)',21],['Inativos (histórico)',62],['Módulos (histórico)',11]])metric(l,v);info.textContent='Importe o arquivo original para exibir todos os processos, inclusive links individuais.';return;}
  const rows=data.rows,groups=[...new Set(rows.map(r=>r.group))],a=rows.filter(r=>r.status==='ATIVO').length,i=rows.filter(r=>r.status==='INATIVO').length;
  note.textContent='Inventário importado em '+new Date(data.loaded).toLocaleString('pt-BR')+' · '+data.file+' · Fotografia do arquivo, não telemetria ao vivo.';
  metric('Total importado',rows.length);metric('Ativos',a);metric('Inativos',i);metric('Módulos',groups.length);if(rows.length-a-i)metric('Estado não informado',rows.length-a-i);
  const q=norm(busca.value),visible=rows.filter(r=>(!mod.value||r.group===mod.value)&&(!est.value||r.status===est.value)&&norm([r.name,r.group,r.id].join(' ')).includes(q));
  info.textContent=visible.length+' de '+rows.length+' workflows · '+visible.filter(r=>r.status==='ATIVO').length+' ativos no filtro';
  for(const m of groups.sort((a,b)=>a.localeCompare(b,'pt-BR'))){const r=rows.filter(x=>x.group===m),n=r.filter(x=>x.status==='ATIVO').length,b=button(m+' · '+r.length+' ('+n+' ativos)',()=>{mod.value=m;draw();},'sec');b.style.cssText='text-align:left;white-space:normal';graf.append(b);}
  for(const m of [...new Set(visible.map(r=>r.group))].sort((a,b)=>a.localeCompare(b,'pt-BR'))){const part=visible.filter(r=>r.group===m),box=e('section');box.append(e('h3',m+' · '+part.length));
   revTabela(box,['Workflow','Estado','Nós','Dependências','Atualização','Ações'],part.map(r=>{const st=e('strong',r.status);st.style.color=r.status==='ATIVO'?'#08734f':r.status==='INATIVO'?'#94620c':'#52657a';const acts=e('div','','actions');if(r.id){links(acts,[['Abrir','http://localhost:5678/workflow/'+encodeURIComponent(r.id)],['Execuções','http://localhost:5678/workflow/'+encodeURIComponent(r.id)+'/executions']]);}else acts.append(e('small','ID não informado'));return [r.name,st,r.nodes,r.deps,r.updated||'—',acts];}));list.append(box);}
  if(!visible.length)list.append(e('p','Nenhum workflow corresponde ao filtro.'));
 }
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{if(f.size>10000000)throw Error('Arquivo maior que 10 MB.');const rows=parse(await f.text(),f.name);if(!p.isConnected||!revAdmin())return;data={rows,file:f.name,loaded:Date.now()};try{sessionStorage.setItem(key,JSON.stringify(data));}catch{}options();draw();}catch(err){if(p.isConnected)note.textContent='Importação não concluída: '+err.message;}finally{file.value='';}};
 busca.oninput=draw;mod.onchange=draw;est.onchange=draw;
 bar.append(button('Carregar inventário FAB036',()=>file.click()),button('Limpar filtros',()=>{busca.value='';mod.value='';est.value='';draw();},'sec'));links(bar,[['Abrir n8n local','http://localhost:5678/home/workflows']]);
 p.append(note,bar,file,e('small','Arquivo original: C:\\CedroIpe360\\00_SUPERVISOR\\AUTOMACOES_N8N\\index.html. Leitura no navegador; não envia arquivo ao servidor e não altera workflows.'),graf);const filters=e('div','','actions');field(filters,'Pesquisar',busca);field(filters,'Módulo',mod);field(filters,'Estado',est);p.append(filters,info,list);options();draw();
}


// TEC-MAP004: visão operacional por serviço, somente dados autorizados.
async function tecCentralServico(){
 if(!revAdmin())return;
 const view=tab,v=seq,p=panel(view==='Resumo'?'Visão geral de Tecnologia':view+' · Operação e manutenção');
 const live=()=>revAdmin()&&seq===v&&p.isConnected&&tab===view;
 $('descricao').textContent='Processos, dados verificados e pendências de integração';
 const note=e('p','Consultando empresas autorizadas…','notice'),filters=e('div','','actions'),sel=select([['','Todas as empresas autorizadas']]),out=e('div');
 p.append(note,filters,out);field(filters,'Escopo dos dados',sel);
 const rootLinks=(host,pairs)=>{const row=e('div','','actions');for(const [id,t,label] of pairs)revLink(row,id,t,label||t);host.append(row);};
 const box=(host,title,process,source,pending,actions=[])=>{const card=e('section','','panel');card.style.cssText='margin:0 0 14px;border-left:4px solid #245775';card.append(e('h3',title),e('p','Processo: '+process),e('p','Fonte: '+source),e('p','Atenção: '+pending));if(actions.length)rootLinks(card,actions);host.append(card);return card;};
 const line=(host,label,value)=>{const d=e('div','','kpi');d.append(e('span',label),e('strong',value==null?'Indisponível':String(value)));host.append(d);};
 const grid=(host)=>{const q=e('div','','grid');q.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:12px 0';host.append(q);return q;};
 let companies=[];let request=0;
 try{const r=await db.rpc('ci360_minhas_empresas');if(r.error)throw r.error;if(SITE_EMPRESA)r.data=(r.data||[]).filter(x=>x.imobiliaria_id===SITE_EMPRESA);companies=(r.data||[]).filter(x=>x.imobiliaria_id);for(const x of companies)sel.add(new Option(x.nome,x.imobiliaria_id));}catch{companies=[{imobiliaria_id:T,nome:EMPRESA}];sel.replaceChildren(new Option(EMPRESA,T));note.textContent='Lista de empresas indisponível; consulta restrita à empresa selecionada.';}
 if(!live())return;
 function scope(){return sel.value?[sel.value]:companies.map(x=>x.imobiliaria_id);}
 async function ct(table,filter,ids){if(!ids.length)return null;try{let q=db.from(table).select('imobiliaria_id',{count:'exact',head:true}).in('imobiliaria_id',ids);if(filter)q=filter(q);const r=await q;return r.error?null:r.count??null;}catch{return null;}}
 async function slate(host,spec,ids){const g=grid(host);for(const [label] of spec)line(g,label,'Consultando…');const vals=await Promise.all(spec.map(([,t,f])=>ct(t,f,ids)));if(!live()||!g.isConnected)return;g.replaceChildren();spec.forEach(([label],i)=>line(g,label,vals[i]));if(vals.some(x=>x===null))g.append(e('small','Indisponível = consulta não autorizada ou não respondida; não significa zero.'));}
 const fStatus=s=>q=>q.eq('status',s),fCanal=s=>q=>q.eq('canal',s);
 function docker(host){
  const card=box(host,'Docker · servidor Windows','Docker Desktop → containers → n8n / Evolution API / PostgreSQL / Ollama (quando instalados).','Inventário local; telemetria ainda não conectada.','O navegador da nuvem não consegue consultar o Docker do Windows. Não é possível afirmar quais containers estão rodando.');
  const text=e('textarea');text.rows=5;text.placeholder='Cole a saída JSON do docker ps -a';text.setAttribute('aria-label','Inventário Docker');const msg=e('p'),table=e('div');
  const command=e('code',"docker ps -a --format '{{json .}}' | Set-Clipboard");card.append(e('p','Comando de leitura no PowerShell (copia somente metadados dos containers):'),command,text,msg,table);
  const key='ci360-docker:'+T+':'+user.id;
  function renderDocker(rows,stamp){table.replaceChildren();const g=grid(table);line(g,'Containers',rows.length);line(g,'Em execução',rows.filter(x=>x.state==='running').length);line(g,'Outros estados',rows.filter(x=>x.state!=='running').length);msg.textContent='Inventário coletado em '+new Date(stamp).toLocaleString('pt-BR')+' · Não é telemetria ao vivo.';revTabela(table,['Container','Imagem','Estado','Status'],rows.map(x=>[x.name,x.image,x.state,x.status]));}
  try{const old=JSON.parse(sessionStorage.getItem(key)||'null');if(Array.isArray(old?.rows))renderDocker(old.rows,old.stamp);}catch{}
  card.append(button('Atualizar inventário Docker',()=>{try{const rows=text.value.trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l)).map(x=>({name:String(x.Names||'').slice(0,200),image:String(x.Image||'').slice(0,200),state:String(x.State||'desconhecido').slice(0,50),status:String(x.Status||'').slice(0,200)}));if(!rows.length||rows.length>500||rows.some(x=>!x.name))throw Error('Saída vazia ou inválida.');const stamp=Date.now();try{sessionStorage.setItem(key,JSON.stringify({rows,stamp}));}catch{}renderDocker(rows,stamp);text.value='';}catch(err){msg.textContent='Inventário não carregado: '+err.message;}},'sec'));
 }
 function draw(){
  if(!live())return;const n=++request,ids=scope();out.replaceChildren();note.textContent='Consulta somente leitura · '+(sel.value?companies.find(x=>x.imobiliaria_id===sel.value)?.nome||EMPRESA:companies.length+' empresas autorizadas')+' · '+new Date().toLocaleString('pt-BR');
  const overview=view==='Resumo';
  if(overview){
   const overviewGrid=grid(out);
   const items=[['Supabase','Dados, autenticação e armazenamento','Conta e sessão do CRM autenticadas. Catálogo: '+(catalogOK?'disponível':'indisponível'),'Saúde global do projeto não é confirmada por esta sessão.'],['n8n','Entrada de eventos → workflows → CRM','Inventário FAB036 disponível para leitura.','Sincronização e execuções ao vivo pendentes.'],['Docker','Containers e serviços locais','Inventário local disponível para carregar.','Host Windows não conectado à telemetria.'],['WhatsApp','Evolution → n8n → Íris/humano → CRM','Conversas armazenadas no banco.','Estado da instância Evolution não verificado.'],['Studio','Pedido → geração → revisão → agendamento → postagem','Fila e agenda integradas ao banco.','Saúde do motor/FFmpeg local não verificada.'],['Redes sociais','Autorização → conteúdo → publicação → interação','Registros e gerenciamento de redes existentes.','Autorização cadastrada não confirma entrega.'],['Cloudflare','GitHub → implantação → site público','Sites cadastrados e atalhos oficiais.','Status de deployment não conectado em tempo real.']];
   for(const [name,proc,source,pending] of items)box(overviewGrid,name,proc,source,pending,[['integracoes',name,'Abrir '+name]]);
   box(out,'Mapa e manutenção','Localizar área → tela → processo → backup → validar → publicar','Matriz oficial de telas e rotas.','Formulário de manutenção original ainda não recuperado.',[['mapas','Áreas','Áreas'],['mapas','Telas e formulários','Telas e formulários'],['mapas','Manutenção','Manutenção']]);
   slate(out,[['Leads','leads'],['Conversas WhatsApp','ci360_conversas',fCanal('whatsapp')],['Lotes em geração','ci360_fabrica_pedidos',fStatus('gerando')],['Lotes com erro','ci360_fabrica_pedidos',fStatus('erro')],['Publicações agendadas','ci360_publicacoes',fStatus('agendado')],['Sites cadastrados ativos','tenant_configuracoes',q=>q.eq('site_ativo',true)]],ids);return;
  }
  if(view==='Supabase'){
   const c=box(out,'Banco de dados, segurança e armazenamento','Login → permissões → RLS por empresa → dados do CRM → relatórios.','Sessão administrativa autenticada. Catálogo: '+(catalogOK?'disponível':'indisponível')+'; fila V48: '+(queueOK?'disponível':'indisponível')+'.','Saúde do projeto, storage, backups e Edge Functions requerem verificação administrativa própria.',[['administracao','Usuários','Usuários'],['administracao','Permissões','Permissões'],['imoveis','Catálogo','Catálogo'],['mapas','Manutenção','Manutenção']]);links(c,[['Painel Supabase','https://supabase.com/dashboard']]);slate(out,[['Leads','leads'],['Agendamentos','ci360_agendamentos'],['Usuários ativos','tenant_usuarios',q=>q.eq('ativo',true)],['Integrações cadastradas','tenant_integracoes'],['Conversas','ci360_conversas'],['Publicações','ci360_publicacoes']],ids);return;
  }
  if(view==='Docker'){docker(out);return;}
  if(view==='WhatsApp'){
   const c=box(out,'Atendimento WhatsApp','Evolution recebe → webhook n8n → Íris → lead no CRM → corretor responsável → SLA.','Conversas e leads do Supabase filtrados por empresa.','Conexão da instância, webhook e entrega ao vivo não verificados.',[['integracoes','n8n','Workflows'],['integracoes','Docker','Docker'],['ia','WhatsApp','Atendimento WhatsApp'],['leads','Operação da equipe','IA / humano'],['leads','Acompanhamento e conversas','Conversas']]);links(c,[['Evolution Manager local','http://localhost:8080/manager']]);slate(out,[['Conversas WhatsApp','ci360_conversas',fCanal('whatsapp')],['Conversas abertas','ci360_conversas',q=>q.eq('canal','whatsapp').eq('status','aberta')],['Leads de WhatsApp','leads',q=>q.eq('canal_origem','whatsapp')]],ids);return;
  }
  if(view==='Studio'){
   box(out,'Fábrica de vídeos','Biblioteca → roteiro → geração → validação → agenda → publicação → resultado.','Pedidos e publicações do Supabase.','Lote em geração não confirma que o motor está saudável; conferir filas e falhas.',[['studio','Biblioteca','Biblioteca'],['studio','Criar vídeos','Criar vídeos'],['studio',FAB011_TAB,'Fila e agenda'],['redes','Publicações','Publicações'],['integracoes','Docker','Motor local']]);slate(out,[['Lotes prontos','ci360_fabrica_pedidos',fStatus('pronto')],['Lotes em geração','ci360_fabrica_pedidos',fStatus('gerando')],['Lotes com erro','ci360_fabrica_pedidos',fStatus('erro')],['Agendadas','ci360_publicacoes',fStatus('agendado')],['Publicadas','ci360_publicacoes',fStatus('publicado')],['Rascunhos','ci360_publicacoes',fStatus('rascunho')]],ids);return;
  }
  if(view==='Redes sociais'){
   box(out,'Redes e publicações','Conta por empresa → autorização Meta → conteúdo aprovado → publicação → interação → lead.','Registros de integração, publicações e interações.','Conexão ativa cadastrada não garante postagem; verificar conta e resultado.',[['redes','Conexões','Gerenciar conexões'],['redes','Publicações','Publicações'],['redes','Interações','Comentários e mensagens'],['conteudo','Orgânico','Resultados orgânicos'],['marketing','Tráfego pago','Campanhas pagas']]);slate(out,[['Integrações Meta ativas','tenant_integracoes',q=>q.eq('provedor','meta').eq('ativo',true)],['Publicações realizadas','ci360_publicacoes',fStatus('publicado')],['Publicações agendadas','ci360_publicacoes',fStatus('agendado')],['Comentários registrados','ci360_social_comentarios'],['Mensagens registradas','ci360_social_mensagens']],ids);return;
  }
  if(view==='Cloudflare'){
   const c=box(out,'Sites, GitHub e implantação','Repositório → homologação → aprovação → publicação Cloudflare → site por empresa.','Cadastro de sites no Supabase e links públicos já registrados no CRM.','Site ativo no cadastro não equivale a HTTP disponível; telemetria Cloudflare não conectada.',[['administracao','Sites públicos','Catálogo de sites'],['mapas','Manutenção','Processo de manutenção']]);links(c,[['Cloudflare Dashboard','https://dash.cloudflare.com/'],['Repositório GitHub','https://github.com/adeildor26/CedroIpe360']]);cardsSites(out);slate(out,[['Sites ativos no cadastro','tenant_configuracoes',q=>q.eq('site_ativo',true)],['Sites desativados no cadastro','tenant_configuracoes',q=>q.eq('site_ativo',false)]],ids);
   const siteList=e('section','','panel');siteList.append(e('h3','Configuração por empresa'),e('p','Consultando…'));out.append(siteList);if(ids.length)db.from('tenant_configuracoes').select('imobiliaria_id,site_ativo,site_modo,dominio_personalizado').in('imobiliaria_id',ids).then(r=>{if(!live()||n!==request||!siteList.isConnected)return;siteList.replaceChildren(e('h3','Configuração por empresa'));if(r.error){siteList.append(e('p','Consulta indisponível.'));return;}revTabela(siteList,['Empresa','Cadastro','Modo','Domínio configurado'],(r.data||[]).map(x=>[companies.find(c=>c.imobiliaria_id===x.imobiliaria_id)?.nome||'Empresa autorizada',x.site_ativo===true?'Ativo':x.site_ativo===false?'Inativo':'Não informado',x.site_modo||'—',x.dominio_personalizado||'—']));});return;
  }
 }
 filters.append(button('Atualizar indicadores',draw,'sec'));sel.onchange=draw;draw();
}

// REL008 — Central de inteligência gerencial: visual executivo, filtros e gráficos.
const REL002_TABS=['Resumo','Visão geral','Diretoria','Superintendência','Gerências','Corretores','Funil e conversões','Atendimento e SLA','Marketing e origens','Negociações e VGV','Agenda e visitas','Apoio a decisões','Exportação','Mapa inteligente','Vendas realizadas','Ranking regional','Ranking por filial','Ranking de corretores','Agenda','Resultados','Pendências'];
for(const name of REL002_TABS)if(!areas.executivo[2].split('|').includes(name))areas.executivo[2]+='|'+name;
let rel002Empresa=null,rel002Dias=30;
async function rel002Gerencial(){
 const ticket=seq,active=()=>ticket===seq&&area==='executivo',root=e('section','','rel3');$('conteudo').append(root);
 $('descricao').textContent='Inteligência comercial · '+tab;
 const style=e('style',`
 .rel3{--rnavy:#162d43;--rteal:#168a80;--rblue:#3874bb;--rtext:#172e44;--rmuted:#62768a;--rline:#dde6ef;color:var(--rtext);font-size:14px;min-width:0}
 .rel3 *{box-sizing:border-box}.rel3 h2,.rel3 h3,.rel3 p{margin:0}.rel3 .rhead{display:flex;align-items:center;justify-content:space-between;gap:12px;background:linear-gradient(106deg,#142e45,#25516a);color:#fff;border-radius:14px;padding:22px 24px;margin-bottom:14px}.rel3 .rhead h2{font-size:24px;line-height:1.15;color:#fff;font-weight:780}.rel3 .rhead p{color:#d6e3ef;margin-top:6px;font-size:13px}.rel3 .rbadge{color:#d1f2e4;background:#ffffff18;border:1px solid #ffffff30;padding:8px 12px;border-radius:8px;font-weight:650;white-space:nowrap}.rel3 .rfilters{position:sticky;top:0;z-index:2;padding:14px 16px;background:white;border:1px solid var(--rline);border-radius:12px;box-shadow:0 3px 10px #142e4507;margin-bottom:15px}.rel3 .rgridfilters{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;align-items:end}.rel3 .rfield{min-width:0}.rel3 label{display:block;color:var(--rmuted);font-weight:700;font-size:12px;margin-bottom:5px}.rel3 select,.rel3 input{margin:0;width:100%;height:42px;border:1px solid #cad7e4;border-radius:8px;background:#f9fbfc;color:var(--rtext);font-size:14px;padding:8px}.rel3 .rfilters button{margin:0;height:42px;font-size:13px}.rel3 .rstatus{margin-top:9px;color:var(--rmuted);font-size:12px}.rel3 .rkpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:15px}.rel3 .rkpi{background:#fff;border:1px solid var(--rline);border-top:3px solid #42829c;border-radius:11px;padding:16px;min-width:0}.rel3 .rkpi:nth-child(3n+2){border-top-color:#168a80}.rel3 .rkpi:nth-child(3n){border-top-color:#b18c44}.rel3 .rkpi span{display:block;font-size:12px;font-weight:700;color:var(--rmuted)}.rel3 .rkpi strong{display:block;font-size:clamp(20px,1.65vw,27px);letter-spacing:-.7px;margin:6px 0 3px;font-weight:780;overflow-wrap:anywhere}.rel3 .rkpi small{display:block;font-size:12px;color:#526b82}.rel3 .rcards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 14px}.rel3 .rcard{min-width:0;background:#fff;border:1px solid var(--rline);border-radius:12px;padding:18px;box-shadow:0 2px 6px #142e4505;overflow:hidden}.rel3 .rcard.rwide{grid-column:1/-1}.rel3 .rcard h3{font-size:17px;letter-spacing:-.15px;font-weight:750;color:var(--rtext)}.rel3 .rsub{font-size:12px;color:var(--rmuted);margin:5px 0 16px}.rel3 .rhbars{display:grid;gap:13px}.rel3 .rhbar{display:grid;grid-template-columns:minmax(115px,1fr) minmax(65px,1.55fr) 38px;align-items:center;gap:10px;font-size:13px}.rel3 .rtrack{height:15px;border-radius:4px;background:#edf2f7;overflow:hidden}.rel3 .rfill{height:100%;border-radius:4px;background:#208c82}.rel3 .rbarbtn{border:0;padding:0;background:transparent;text-align:left;min-height:0;font-size:13px;font-weight:650;color:#244d6a;white-space:normal}.rel3 .rvscroll{overflow-x:auto;padding-bottom:3px}.rel3 .rvchart{min-width:340px;height:250px;display:grid;grid-template-columns:28px minmax(0,1fr);gap:8px}.rel3 .raxis{height:216px;display:flex;flex-direction:column;justify-content:space-between;color:var(--rmuted);font-size:11px;text-align:right}.rel3 .rplot{height:216px;position:relative;display:flex;align-items:flex-end;gap:10px;justify-content:space-around;background:repeating-linear-gradient(to top,#dce6ee 0,#dce6ee 1px,transparent 1px,transparent 25%);border-bottom:1px solid #b2c3d4;padding:0 8px}.rel3 .rvgroup{height:100%;flex:1;min-width:23px;max-width:60px;display:flex;align-items:flex-end;justify-content:center;gap:3px;position:relative}.rel3 .rvbar{width:37%;min-width:8px;background:#3578b9;border-radius:5px 5px 0 0;position:relative;min-height:0}.rel3 .rvbar.green{background:#16a18b}.rel3 .rvbar b{position:absolute;top:-19px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:700;color:var(--rtext)}.rel3 .rvlabel{position:absolute;top:calc(100% + 6px);font-size:11px;white-space:nowrap;color:#5c6f82}.rel3 .rlegend{display:flex;gap:14px;font-size:12px;color:var(--rmuted);margin-top:8px}.rel3 .rlegend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.rel3 .rdonut{display:flex;align-items:center;gap:20px;flex-wrap:wrap;justify-content:center}.rel3 .rdonutRing{width:152px;height:152px;border-radius:50%;position:relative;display:grid;place-items:center}.rel3 .rdonutHole{width:118px;height:118px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#172e44}.rel3 .rdonutHole strong{font-size:30px;letter-spacing:-1px}.rel3 .rdonutHole span{font-size:12px;color:var(--rmuted)}.rel3 .rlegendList{flex:1;min-width:125px;display:grid;gap:10px}.rel3 .rlegrow{display:flex;gap:8px;align-items:center;font-size:13px}.rel3 .rlegrow i{height:11px;width:11px;border-radius:3px}.rel3 .rlegrow b{margin-left:auto}.rel3 .rtablewrap{overflow:auto}.rel3 table{width:100%;min-width:480px;border-collapse:collapse;font-size:13px}.rel3 th{background:#f3f6f9!important;color:#4c657b!important;text-align:left;padding:10px!important;font-weight:750;white-space:nowrap;border-bottom:1px solid #dfe7ef}.rel3 td{padding:10px!important;border-bottom:1px solid #e6edf3;color:#233b51;vertical-align:middle}.rel3 tbody tr:hover{background:#f5fafb}.rel3 .rprior{display:grid;gap:10px}.rel3 .rprio{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;border-radius:9px;background:#f6f8fb;border-left:4px solid #b58936}.rel3 .rprio strong{display:block;font-size:14px}.rel3 .rprio small{display:block;font-size:12px;color:#61768b;margin-top:4px}.rel3 .rprio b{font-size:23px;color:#243d54}.rel3 .rfoot{color:var(--rmuted);font-size:12px;padding:8px 4px}.rel3 .rsection{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:15px 0 10px}.rel3 .rsection h3{font-size:17px}.rel3 .raction{display:flex;gap:8px;flex-wrap:wrap}.rel3 .raction button{font-size:13px;margin:0}.rel3 .rchip{display:inline-block;padding:4px 8px;border-radius:20px;background:#edf6f4;color:#176c61;font-size:11px;font-weight:700}.rel3 .rchip.warn{background:#fff4df;color:#93601c}.rel3 .rchip.red{background:#fbece9;color:#9e4539}.rel3 .rempty{padding:22px;text-align:center;color:#64788b;background:#f6f8fa;border-radius:8px;font-size:13px}.rel3 .rheading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.rel3 .rheading h3{margin:0}.rel3 .rheading button{font-size:12px;padding:6px 10px;margin:0}.rel3 .rdisclaimer{background:#fff5de;border:1px solid #edd8a8;color:#795820;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:13px}.rel3 .rline{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}.rel3 .rline strong{font-size:16px}.rel3 .rline small{color:var(--rmuted)}
 @media(max-width:1100px){.rel3 .rcards{grid-template-columns:1fr}.rel3 .rgridfilters{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:700px){.rel3 .rhead{padding:16px;align-items:flex-start;flex-direction:column}.rel3 .rhead h2{font-size:20px}.rel3 .rgridfilters{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .rkpis{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .rcard{padding:13px}.rel3 .rfilters{position:static}.rel3 .rvchart{min-width:310px}.rel3 .rhead .rbadge{white-space:normal}}
 @media print{body *{visibility:hidden!important}.rel3,.rel3 *{visibility:visible!important}.rel3{position:absolute;top:0;left:0;width:100%;background:white}.rel3 .rfilters,.rel3 button{display:none!important}.rel3 .rcards{grid-template-columns:1fr 1fr}.rel3 .rcard{break-inside:avoid}.rel3 .rkpis{grid-template-columns:repeat(3,1fr)}}
 `);style.textContent+=".rel3 .r4heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:3px 0 12px}.rel3 .r4heading h3{font-size:18px;font-weight:760}.rel3 .r4heading span{color:var(--rmuted);font-size:12px}.rel3 .r4cardaction{display:flex;justify-content:flex-end;border-top:1px solid #e8eef4;margin-top:16px;padding-top:12px}.rel3 .r4cardaction button,.rel3 .r4more button{margin:0;font-size:13px;font-weight:700;min-height:40px}.rel3 .r4more{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin:0 0 15px}.rel3 .r4tile{padding:14px;border:1px solid var(--rline);border-radius:10px;background:white;display:flex;flex-direction:column;gap:8px;min-width:0}.rel3 .r4tile h3{font-size:14px;color:var(--rtext)}.rel3 .r4tile strong{font-size:22px;line-height:1.15;overflow-wrap:anywhere;letter-spacing:-.5px}.rel3 .r4tile p{font-size:12px;color:var(--rmuted);flex:1}.rel3 .r4tile button{align-self:stretch}.rel3 .r4back{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;border:1px solid #c9e2dc;background:#eef7f5;border-radius:10px;margin:0 0 13px}.rel3 .r4back strong{font-size:15px}.rel3 .r4back button{margin:0;font-size:13px}.rel3 .r4moneyrow{display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;font-size:13px;margin-bottom:15px}.rel3 .r4moneyrow .rtrack{grid-column:1/-1;height:18px}.rel3 .r4moneyrow b{font-size:15px}.rel3 .r4summary .rcard{min-height:280px}.rel3 .r4summary .rcard.rwide{min-height:0}.rel3 .r4summary .rcards{align-items:stretch}.rel3 .r4summary .rcard{display:flex;flex-direction:column}.rel3 .r4summary .r4cardaction{margin-top:auto;padding-top:15px;border-top:0}.rel3 .r4summary .rvscroll{margin-bottom:5px}.rel3 .r4summary .rlegend{margin-bottom:15px}.rel3 .r4summary .rhbars{margin-bottom:10px}.rel3 .r4summary .r4cardaction button{width:100%}@media(max-width:700px){.rel3 .r4heading{align-items:flex-start;flex-direction:column}.rel3 .r4back{align-items:flex-start;flex-direction:column}.rel3 .r4more{grid-template-columns:repeat(2,minmax(0,1fr))}.rel3 .r4tile{padding:10px}.rel3 .r4tile strong{font-size:18px}}";style.textContent+=".rel3 .rmap{display:grid;grid-template-columns:repeat(3,minmax(85px,1fr));grid-template-areas:'. north .' 'west center east' '. south .';gap:8px;align-items:stretch;margin:13px 0 8px;min-height:280px}.rel3 .rzone{min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;padding:11px;border:1px solid #a9c6cf;border-radius:12px;color:#12344a;box-shadow:0 2px 5px #1b3f4f0d;font-size:13px;margin:0;min-height:90px;transition:box-shadow .15s,transform .15s}.rel3 .rzone:hover,.rel3 .rzone:focus-visible{box-shadow:0 0 0 3px #1d6b98;transform:translateY(-1px)}.rel3 .rzone b{font-size:clamp(13px,1.4vw,20px);line-height:1.2;word-break:break-word;margin:3px 0}.rel3 .rzone small{font-size:11px;opacity:.85}.rel3 .rzone.active{outline:3px solid #224b6d;outline-offset:1px}.rel3 .rmapcenter{grid-area:center;border:1px dashed #9fb3c5;background:#f6f8fb;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;padding:10px;min-width:0;color:#24445c}.rel3 .rmapcenter strong{font-size:20px}.rel3 .rmapcenter small{font-size:11px}.rel3 .rmaphead{display:flex;justify-content:space-between;align-items:center;gap:9px}.rel3 .rmaphead select{max-width:170px}.rel3 .rmaplegend{display:flex;gap:6px;align-items:center;justify-content:center;font-size:11px;color:#61768b}.rel3 .rmaplegend i{width:13px;height:13px;border-radius:3px}.rel3 .rrankrow{display:grid;grid-template-columns:25px minmax(120px,1fr) minmax(80px,1.5fr) minmax(75px,auto);gap:10px;align-items:center;margin:12px 0;font-size:13px}.rel3 .rrankrow .rankpos{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:#eef3f8;font-weight:750}.rel3 .rrankrow:first-child .rankpos{background:#f8e7b7;color:#775a17}.rel3 .rrankrow b{text-align:right;white-space:nowrap;font-size:13px}.rel3 .rqual{font-weight:670;color:#287969}.rel3 .rqual.warn{color:#9b6828}.rel3 .rqual.bad{color:#a64c45}@media(max-width:700px){.rel3 .rmap{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}.rel3 .rzone{padding:7px;min-height:90px}.rel3 .rzone b{font-size:13px}.rel3 .rzone small{font-size:10px}.rel3 .rmapcenter{padding:6px}.rel3 .rmapcenter strong{font-size:15px}.rel3 .rrankrow{grid-template-columns:20px minmax(80px,1fr) minmax(35px,1fr) auto;gap:5px}.rel3 .rrankrow b{font-size:12px}}";style.textContent+=".rel3 .rgeoLayout{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(255px,1fr);gap:14px;margin-top:14px;min-height:510px}.rel3 .rgeoCanvas{height:510px;min-width:0;z-index:0;border:1px solid #d5e1e9;border-radius:14px;overflow:hidden;background:#e8eef0}.rel3 .rgeoAside{border:1px solid #dce6ed;border-radius:14px;padding:15px;background:#f8fafc;display:flex;flex-direction:column;gap:8px;overflow:auto;max-height:510px}.rel3 .rgeoTotal{background:#123f45;color:white;padding:16px;border-radius:11px;display:flex;flex-direction:column;gap:5px}.rel3 .rgeoTotal span,.rel3 .rgeoTotal small{font-size:12px;color:#d4e6e7}.rel3 .rgeoTotal strong{font-size:26px;letter-spacing:-.7px}.rel3 .rgeoAside h4{color:#355367;font-size:13px;margin:9px 0 3px}.rel3 .rgeoRegion,.rel3 .rgeoPlantao{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;width:100%;background:white;color:#233b51;border:1px solid #dce6ed;border-left:4px solid #bdcbd8;border-radius:8px;padding:10px;margin:0;font-size:12px}.rel3 .rgeoRegion small{display:block;color:#657a8a;font-size:11px}.rel3 .rgeoRegion strong{white-space:nowrap}.rel3 .rgeoNote{font-size:11px;color:#61768b;margin-top:10px}.rel3 .rgeoLegend{display:flex;flex-wrap:wrap;gap:15px;margin-top:12px;color:#40576b;font-size:12px}.rel3 .rgeoLegend i{display:inline-block;height:10px;width:10px;margin-right:5px;border-radius:50%}.rel3 .rgeoTooltip{font-size:11px;font-weight:700;color:#203c52;border:0;border-radius:6px;box-shadow:0 2px 8px #253c4f33}.rel3 .rgeoLoading{padding:20px;text-align:center}.rel3 .rgeoPopup p{margin:6px 0;font-size:12px}.rel3 .rgeoPopup strong{font-size:15px}.rel3 .rgeoPopup b{font-size:17px}.rel3 .rgeoPopup button{margin:8px 0 0}.rel3 .r4summary .rcard.rwide{min-height:0}.rel3 .rkpi{padding:19px;border-top:4px solid #168a80}.rel3 .rkpi strong{font-size:clamp(22px,2vw,32px)}.rel3 .r4moneyrow .rtrack{height:24px}.rel3 .r4moneyrow b{font-size:17px}.rel3 .rrankrow .rtrack{height:20px}.rel3 table td:last-child{font-weight:700;font-variant-numeric:tabular-nums}@media(max-width:900px){.rel3 .rgeoLayout{grid-template-columns:1fr}.rel3 .rgeoCanvas{height:430px}.rel3 .rgeoAside{max-height:none}}";style.textContent+=".rel3 .r8sheet .rsub{margin-bottom:10px}.rel3 .r8tools{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.rel3 .r8tools select{max-width:160px;height:34px;font-size:12px}.rel3 .r8tools button{padding:7px 10px;margin:0;font-size:12px;white-space:nowrap}.rel3 .r8scroll{overflow:auto;border:1px solid #ccd9e3;border-radius:7px;max-height:355px}.rel3 table.r8table{border-collapse:separate;border-spacing:0;min-width:480px;width:100%;font-size:12px;font-variant-numeric:tabular-nums;line-height:1.35}.rel3 .r8table th{position:sticky;top:0;z-index:1;background:#e7eef4!important;padding:0!important;border-bottom:1px solid #bdcfdc;border-right:1px solid #d1dde6}.rel3 .r8table th button{padding:9px 5px;margin:0;border:none;background:transparent;color:#365369;font-size:11px;white-space:nowrap;width:100%;text-align:right;font-weight:750}.rel3 .r8table th:first-child button{text-align:left}.rel3 .r8table td{border-right:1px solid #e0e8ed;border-bottom:1px solid #dfe7ee;padding:8px 5px!important;text-align:right;white-space:nowrap;color:#233b51}.rel3 .r8table td:first-child{text-align:left;white-space:normal;min-width:68px;font-weight:650}.rel3 .r8table tbody tr:nth-child(even){background:#f4f7fa}.rel3 .r8table tbody tr:hover{background:#e6f4f0}.rel3 .r8table td.r8vgv{font-weight:750;color:#136d61}.rel3 .r8table td.r8pending{color:#a0502f;font-weight:750}.rel3 .r8table .r8name{padding:0!important;margin:0;background:transparent;border:none;font-size:12px;font-weight:700;text-align:left;color:#1f536f;white-space:normal}.rel3 .r8table tfoot td{background:#16384a;color:white!important;font-weight:750;border-color:#294c5c}.rel3 .r8note{font-size:11px;color:#60778b;margin:8px 0 2px}.rel3 .r8sheet .r4cardaction{margin-top:auto}";root.append(style);
 const hero=e('div','','rhead'),title=e('div'),badge=e('span','Consultando…','rbadge');title.append(e('h2',tab==='Visão geral'?'Painel de inteligência gerencial':tab),e('p','CedroIpê 360 · Gestão comercial e desempenho'));hero.append(title,badge);root.append(hero);
 const filters=e('div','','rfilters'),filterGrid=e('div','','rgridfilters'),status=e('div','Consultando empresas…','rstatus');filters.append(filterGrid,status);root.append(filters);
 const opt=(v,n)=>new Option(n,v), emp=e('select'),periodo=e('select'),canal=e('select'),responsavel=e('select'),etapa=e('select'),regional=e('select'),filial=e('select');emp.add(opt(T,EMPRESA));for(const n of [7,30,90,365])periodo.add(opt(String(n),'Últimos '+n+' dias'));periodo.value=String(rel002Dias);
 function field3(label,el){const w=e('div','','rfield'),l=e('label',label);l.append(el);w.append(l);filterGrid.append(w)}field3('Empresa',emp);field3('Período',periodo);field3('Canal de origem',canal);field3('Responsável',responsavel);field3('Etapa comercial',etapa);field3('Regional',regional);field3('Filial',filial);const clear=button('Limpar filtros',()=>{canal.value=responsavel.value=etapa.value=regional.value=filial.value='';refreshFilial();drawCached()},'sec');filterGrid.append(clear);
 const quick=e('div','','raction');quick.style.cssText='margin:0 0 14px;gap:8px;flex-wrap:wrap';root.append(quick);const output=e('div');root.append(output);let empresas=[{imobiliaria_id:T,nome:EMPRESA,cargo:CARGO}],req=0,loaded=null,detailMode='',metricMapa='vgv';
 if(revAdmin())try{const r=await db.rpc('ci360_minhas_empresas');if(r.error)throw r.error;if(SITE_EMPRESA)r.data=(r.data||[]).filter(x=>x.imobiliaria_id===SITE_EMPRESA);empresas=(r.data||[]).filter(x=>x.cargo==='administrador');if(!active())return;emp.replaceChildren(...empresas.map(x=>opt(x.imobiliaria_id,x.nome)));}catch{}if(!active())return;
 const demoID='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb';
 if(!empresas.some(x=>x.imobiliaria_id===demoID)){empresas.push({imobiliaria_id:demoID,nome:'Imobiliária Modelo Demo (20 leads)',cargo:'administrador',_demoRpc:true});emp.add(opt(demoID,'Imobiliária Modelo Demo (20 leads)'));}
 emp.value=empresas.some(x=>x.imobiliaria_id===rel002Empresa)?rel002Empresa:T;
 const ir=(v)=>{rel002Empresa=emp.value;open('executivo',v)};
 quick.append(button('Ver demonstração REL001 · 20 clientes',()=>{emp.value=demoID;rel002Empresa=demoID;periodo.value='365';detailMode='';load()},'ok'));
 if(T!==demoID)quick.append(button('Dados reais ('+EMPRESA+')',()=>{emp.value=T;rel002Empresa=T;detailMode='';load()},'sec'));
 quick.append(button('Mapa inteligente',()=>ir('Mapa inteligente'),'sec'),button('Tabela de vendas realizadas',()=>ir('Vendas realizadas'),'sec'),button('Ranking de filiais',()=>ir('Ranking por filial'),'sec'));
 const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}),num=v=>Number(v||0).toLocaleString('pt-BR'),pct=(a,b)=>b?(100*a/b).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—',soma=(a,f)=>a.reduce((s,x)=>s+(Number(f(x))||0),0),date=x=>x?new Date(x).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
 const stages=['Novo','Em atendimento','Visita agendada','Proposta enviada','Ganho','Concluído','Perdido','Descartado'];const colors=['#4b84b3','#59a5a6','#8279b9','#d4a14d','#168a80','#599871','#bf655d','#9cabb8'];
 const channels={site_direto:'Site',site_chat:'Chat do site',whatsapp:'WhatsApp',whatsapp_direto:'WhatsApp',instagram_direct:'Instagram',facebook_comentario:'Facebook',ia_busca:'Busca por IA',teste:'Teste',outro:'Outros'};const ch=x=>channels[x.canal_origem||x.origem]||x.canal_origem||x.origem||'Não informado';
 const group=(rows,key)=>Object.entries(rows.reduce((acc,x)=>{const k=key(x)||'Não informado';acc[k]=(acc[k]||0)+1;return acc;},Object.create(null))).sort((a,b)=>b[1]-a[1]);
 async function page(table,cols,company,adjust){const all=[];for(let i=0;i<20;i++){let q=db.from(table).select(cols).eq('imobiliaria_id',company);if(adjust)q=adjust(q);const r=await q.order('id',{ascending:true}).range(i*500,i*500+499);if(r.error)throw new Error(table+': '+r.error.message);if(!r.data?.length)return all;all.push(...r.data);if(r.data.length<500)return all}throw Error(table+': limite de consulta; reduza o período.')}
 function selectOptions(el,rows,initial){el.replaceChildren(opt('',initial),...rows.map(([v,n])=>opt(v,n)));el.value=''}const rkey=x=>x._territorio?.corretor?'demo:'+x._territorio.corretor:(x.atribuido_a||'sem');function refreshFilial(){const old=filial.value,items=[...new Set((loaded?.l||[]).filter(x=>!regional.value||x._territorio?.regional===regional.value).map(x=>x._territorio?.filial).filter(Boolean))].sort();selectOptions(filial,items.map(x=>[x,x]),'Todas as filiais');filial.disabled=!items.length;if(items.includes(old))filial.value=old;}
 async function load(){const v=++req,company=emp.value,cc=empresas.find(x=>x.imobiliaria_id===company);if(!cc||!active())return;rel002Empresa=company;rel002Dias=Number(periodo.value);loaded=null;output.replaceChildren();status.textContent='Consultando o Supabase…';badge.textContent='Carregando';const now=Date.now(),cutoff=new Date(now-rel002Dias*86400000).toISOString(),previous=new Date(now-2*rel002Dias*86400000).toISOString(),restrito=!['administrador','diretoria'].includes(cc.cargo);
 try{let l,n,a,u;if(company===demoID&&cc._demoRpc){const dr=await db.rpc('ci360_rel001_demo_ler');if(dr.error)throw dr.error;const dd=dr.data||{};l=Array.isArray(dd.leads)?dd.leads:[];n={status:'fulfilled',value:Array.isArray(dd.negociacoes)?dd.negociacoes:[]};a={status:'fulfilled',value:Array.isArray(dd.agendamentos)?dd.agendamentos:[]};u={status:'fulfilled',value:[]};}else{l=await page('leads','id,nome,status,empreendimento,canal_origem,origem,criado_em,primeiro_contato_em,primeira_resposta_em,ultima_interacao_em,proximo_contato_em,valor_potencial,atribuido_a,consentimento,utm_campaign,utm_content',company,q=>{q=q.gte('criado_em',previous);return restrito?q.eq('atribuido_a',user.id):q});[n,a,u]=await Promise.allSettled([page('negociacoes','id,lead_id,corretor_id,etapa,status,valor_pretendido,valor_proposto,valor_fechado,encerrada_em,criado_em',company,q=>{q=q.gte('criado_em',previous);return restrito?q.eq('corretor_id',user.id):q}),page('ci360_agendamentos','id,lead_id,titulo,tipo,status,inicio,responsavel_id',company,q=>{q=q.gte('inicio',cutoff);return restrito?q.eq('responsavel_id',user.id):q}),restrito?Promise.resolve([]):page('tenant_usuarios','id,usuario_auth_id,nome,cargo,ativo,superior_id',company)]);}if(v!==req||!active())return;for(const x of l){try{const t=JSON.parse(x.utm_content||'null');if(company==='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb'&&x.utm_campaign==='CI360-DEMO-REL001'&&t?.demonstracao===true&&t.lote==='REL001')x._territorio=t}catch{}}const users=u.status==='fulfilled'?u.value:null,known=new Map((users||[]).map(x=>[x.usuario_auth_id,x])),person=id=>id&&id!=='sem'?(id.startsWith('demo:')?id.slice(5):known.get(id)?.nome||(id===user.id?'Minha carteira':'Responsável '+id.slice(0,6))):'Sem responsável';loaded={cc,l,n:n.status==='fulfilled'&&(n.value.length||!l.some(x=>['Ganho','Concluído'].includes(x.status)))?n.value:null,a:a.status==='fulfilled'?a.value:null,u:users,person,now,cutoff,previous,restrito};selectOptions(canal,[...new Set(l.map(ch))].sort().map(x=>[x,x]),'Todos os canais');selectOptions(responsavel,[...new Set(l.map(rkey))].map(x=>[x,x==='sem'?'Sem responsável':person(x)]),'Todos os responsáveis');selectOptions(etapa,stages.map(x=>[x,x]),'Todas as etapas');const regions=[...new Set(l.map(x=>x._territorio?.regional).filter(Boolean))].sort();selectOptions(regional,regions.map(x=>[x,x]),'Todas as regionais');regional.disabled=!regions.length;refreshFilial();drawCached()}catch(err){if(active()&&v===req){status.textContent='Consulta indisponível: '+err.message;badge.textContent='Atenção';output.replaceChildren(e('div','Não foi possível consultar os dados autorizados. Tente novamente.','rempty'));}}}
 function exportCSV(rows,name){const s=v=>{let x=String(v??'');if(/^[=+@-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};const b=new Blob(['\uFEFF'+rows.map(r=>r.map(s).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),a=e('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 function drawCached(){if(!loaded||!active())return;const {cc,l,n,a,u,person,now,cutoff,previous,restrito}=loaded;output.replaceChildren();const scoped=x=>(!canal.value||ch(x)===canal.value)&&(!responsavel.value||rkey(x)===responsavel.value)&&(!etapa.value||x.status===etapa.value)&&(!regional.value||x._territorio?.regional===regional.value)&&(!filial.value||x._territorio?.filial===filial.value);const all=l.filter(scoped),rows=all.filter(x=>x.criado_em>=cutoff),prev=all.filter(x=>x.criado_em<cutoff),ids=new Set(rows.map(x=>x.id)),pids=new Set(prev.map(x=>x.id)),filtered=!!(canal.value||responsavel.value||etapa.value||regional.value||filial.value);const neg=n?.filter(x=>x.criado_em>=cutoff&&(!filtered||ids.has(x.lead_id)))??null,prevNeg=n?.filter(x=>x.criado_em<cutoff&&(!filtered||pids.has(x.lead_id)))??null,agenda=a?.filter(x=>!filtered||ids.has(x.lead_id))??null;
 const win=rows.filter(x=>['Ganho','Concluído'].includes(x.status)),oldwin=prev.filter(x=>['Ganho','Concluído'].includes(x.status)),respond=rows.filter(x=>x.primeira_resposta_em),wait=rows.filter(x=>!x.primeira_resposta_em),late=wait.filter(x=>now-new Date(x.primeiro_contato_em||x.criado_em)>86400000),overdue=rows.filter(x=>x.proximo_contato_em&&new Date(x.proximo_contato_em)<now&&!['Ganho','Concluído','Perdido','Descartado'].includes(x.status));const times=respond.map(x=>(new Date(x.primeira_resposta_em)-new Date(x.primeiro_contato_em||x.criado_em))/60000).filter(x=>Number.isFinite(x)&&x>=0),avg=times.length?(soma(times,x=>x)/times.length).toLocaleString('pt-BR',{maximumFractionDigits:1})+' min':'—',vgv=neg?soma(neg,x=>x.valor_fechado):null,previousVgv=prevNeg?soma(prevNeg,x=>x.valor_fechado):null,prop=neg?.filter(x=>x.etapa==='proposta')||[],pot=soma(rows,x=>x.valor_potencial),demo=cc.nome?.toLowerCase().includes('demo')||rows.length&&rows.every(x=>x.utm_campaign==='CI360-DEMO-REL001');
 badge.textContent=demo?'REL001 · Demonstração':'Dados do CRM';status.textContent=cc.nome+' · '+rows.length+' leads no filtro · '+date(new Date(now))+(restrito?' · Carteira própria':' · Empresa selecionada');if(demo)output.append(e('div','Ambiente de demonstração — números fictícios, separados da operação real.','rdisclaimer'));if(restrito)output.append(e('div','Acesso limitado à sua carteira. A consolidação automática dos subordinados depende da homologação da hierarquia.','rdisclaimer'));
 const kpis=e('div','','rkpis');output.append(kpis);const delta=(a,b)=>b===0?'Anterior: '+num(b):((a>=b?'+':'')+((a-b)/b*100).toLocaleString('pt-BR',{maximumFractionDigits:0})+'% vs. anterior');function kpi(label,val,sub){const k=e('div','','rkpi');k.append(e('span',label),e('strong',val),e('small',sub));kpis.append(k)}const financial=['Resumo','Visão geral','Diretoria','Superintendência','Gerências','Corretores','Mapa inteligente','Vendas realizadas','Negociações e VGV','Resultados','Ranking regional','Ranking por filial','Ranking de corretores'].includes(tab);kpi('LEADS',num(rows.length),delta(rows.length,prev.length));kpi('CONVERSÃO',pct(win.length,rows.length),win.length+' vendas na carteira');if(financial){kpi('VGV REGISTRADO',vgv===null?'—':money(vgv),previousVgv===null?'Fonte indisponível':'Anterior: '+money(previousVgv));kpi('PROPOSTAS',neg===null?'—':money(soma(prop,x=>x.valor_proposto)),neg===null?'Fonte indisponível':prop.length+' propostas abertas');}else{kpi('VISITAS / AGENDA',agenda===null?'—':num(agenda.length),'Compromissos registrados');kpi('RETORNOS VENCIDOS',num(overdue.length),'Requer revisão da equipe');}kpi('RESPOSTA MÉDIA',avg,respond.length+' respondidos');kpi('SEM RESPOSTA',num(wait.length),late.length+' há mais de 24h');
 const grid=e('div','','rcards');output.append(grid);function card(t,s,wide=false){const p=e('section','','rcard'+(wide?' rwide':''));p.append(e('h3',t),e('div',s,'rsub'));grid.append(p);return p}function table(p,cols,records){if(!records.length){p.append(e('div','Nenhum registro no filtro.','rempty'));return}const w=e('div','','rtablewrap'),t=e('table'),head=t.createTHead().insertRow();cols.forEach(x=>head.append(e('th',x)));const b=t.createTBody();records.forEach(r=>{const tr=b.insertRow();r.forEach(x=>{const td=e('td');if(x instanceof Node)td.append(x);else td.textContent=String(x??'—');tr.append(td)})});w.append(t);p.append(w)}
 function chip(x){return e('span',x,'rchip'+(['Novo','Proposta enviada','Visita agendada'].includes(x)?' warn':['Perdido','Descartado'].includes(x)?' red':''))}
 function hbars(p,items,click){if(!items.length){p.append(e('div','Sem registros.','rempty'));return}const max=Math.max(1,...items.map(x=>x[1])),box=e('div','','rhbars');items.slice(0,12).forEach(([name,n],i)=>{const row=e('div','','rhbar'),label=click?e('button',name,'rbarbtn'):e('span',name);if(click){label.type='button';label.onclick=()=>click(name)}const tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*n/max)+'%';f.style.background=colors[i%colors.length];tr.append(f);row.append(label,tr,e('b',num(n)));box.append(row)});p.append(box)}
 function vertical(p,items,legend1='Leads',legend2='Vendas'){const max=Math.max(1,...items.flatMap(x=>[x[1],x[2]])),ceil=Math.max(4,Math.ceil(max/4)*4),scroll=e('div','','rvscroll'),wrap=e('div','','rvchart'),axis=e('div','','raxis'),plot=e('div','','rplot');for(let i=4;i>=0;i--)axis.append(e('span',num(ceil*i/4)));for(const [label,a,b] of items){const g=e('div','','rvgroup');for(const [v,c] of [[a,''],[b,'green']]){const bar=e('div','','rvbar '+c);bar.style.height=(v/ceil*100)+'%';bar.title=label+': '+v;if(v)bar.append(e('b',num(v)));g.append(bar)}g.append(e('span',label,'rvlabel'));plot.append(g)}wrap.append(axis,plot);scroll.append(wrap);p.append(scroll);const legend=e('div','','rlegend');for(const [t,c] of [[legend1,'#3578b9'],[legend2,'#16a18b']]){const x=e('span'),i=e('i');i.style.background=c;x.append(i,document.createTextNode(t));legend.append(x)}p.append(legend)}
 function donut(p,items){const total=soma(items,x=>x[1]),box=e('div','','rdonut'),ring=e('div','','rdonutRing'),hole=e('div','','rdonutHole'),list=e('div','','rlegendList');hole.append(e('strong',num(total)),e('span','clientes'));let pos=0;const seg=[];items.forEach(([name,n],i)=>{const start=pos;pos+=total?100*n/total:0;seg.push(colors[i%colors.length]+' '+start+'% '+pos+'%');const li=e('div','','rlegrow'),dot=e('i');dot.style.background=colors[i%colors.length];li.append(dot,e('span',name),e('b',num(n)));list.append(li)});ring.style.background=total?'conic-gradient('+seg.join(',')+')':'#e6edf3';ring.append(hole);box.append(ring,list);p.append(box)}
 function timeline(){const items=[],parts=rel002Dias===7?7:rel002Dias===30?6:rel002Dias===90?6:6;for(let i=0;i<parts;i++){const start=now-rel002Dias*86400000+(i/parts)*rel002Dias*86400000,end=now-rel002Dias*86400000+((i+1)/parts)*rel002Dias*86400000,l=rows.filter(x=>{const t=new Date(x.criado_em).getTime();return t>=start&&t<=end});items.push([new Date(start).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'}),l.length,l.filter(x=>['Ganho','Concluído'].includes(x.status)).length])}return items}
 const src=group(rows,ch),stageData=stages.map(x=>[x,rows.filter(y=>y.status===x).length]);const personRows=[...new Set(rows.map(rkey))].map(id=>{const r=rows.filter(x=>rkey(x)===id),w=r.filter(x=>['Ganho','Concluído'].includes(x.status));return [id==='sem'?'Sem responsável':person(id),r.length,r.filter(x=>x.primeira_resposta_em).length,w.length,pct(w.length,r.length),soma(r,x=>x.valor_potencial)]}).sort((a,b)=>b[3]-a[3]||b[1]-a[1]);


 const leadMap=new Map(rows.map(x=>[x.id,x]));const sales=(neg||[]).filter(x=>Number(x.valor_fechado)>0&&(['ganha','ganho','fechado','concluido'].includes(String(x.status).toLowerCase())||['Ganho','Concluído'].includes(leadMap.get(x.lead_id)?.status))).sort((a,b)=>Number(b.valor_fechado)-Number(a.valor_fechado));function salesTable(p,max=100){if(neg===null){p.append(e('div','Negociações indisponíveis para a sessão.','rempty'));return}table(p,['Cliente','Regional','Filial','Plantão','Corretor','Data de fechamento','VGV'],sales.slice(0,max).map(n=>{const l=leadMap.get(n.lead_id);return [l?.nome||'Cliente não disponível no filtro',l?._territorio?.regional||'Não vinculada',l?._territorio?.filial||'Não vinculada',l?._territorio?.plantao||(geoDemo&&l?._territorio?.filial?'Plantão Demo — '+l._territorio.filial:'Não vinculado'),l?._territorio?.corretor||person(n.corretor_id),date(n.encerrada_em),money(n.valor_fechado)]}));p.append(e('div','Total de vendas no filtro: '+sales.length+' · VGV: '+money(soma(sales,x=>x.valor_fechado)),'rfoot'));}
 const territorios=rows.filter(x=>x._territorio),geoDemo=loaded.cc.imobiliaria_id==='7bb36f3a-ccc9-4fe9-a65c-2607d8ce17cb';
 function geoStats(key){const groups=new Map();for(const x of territorios){const k=x._territorio[key];if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}return [...groups].map(([name,list])=>{const ids=new Set(list.map(x=>x.id)),wins=list.filter(x=>['Ganho','Concluído'].includes(x.status)).length,ts=list.filter(x=>x.primeira_resposta_em).map(x=>(new Date(x.primeira_resposta_em)-new Date(x.primeiro_contato_em||x.criado_em))/60000).filter(x=>Number.isFinite(x)&&x>=0);return {name,leads:list.length,vendas:wins,vgv:neg===null?null:soma(neg.filter(x=>ids.has(x.lead_id)),x=>x.valor_fechado),conv:list.length?100*wins/list.length:0,sla:ts.length?soma(ts,x=>x)/ts.length:null,pendentes:list.filter(x=>!x.primeira_resposta_em).length}}).sort((a,b)=>(b.vgv||0)-(a.vgv||0)||b.vendas-a.vendas||b.leads-a.leads)}
 const regionStats=geoStats('regional'),filialStats=geoStats('filial'),brokerStats=geoStats('corretor'),equipeStats=geoStats('equipe');
 const qual=x=>x.pendentes?'Atenção: sem resposta':x.sla===null?'Sem medição':x.sla<=5?'Resposta rápida':x.sla<=15?'Até 15 min':'Revisar SLA';
 const rate=x=>x==null?'—':Number(x).toLocaleString('pt-BR',{maximumFractionDigits:1});
 function rankGraph(p,items,unit='vgv'){if(!items.length){p.append(e('div',geoDemo?'Sem dados territoriais no filtro.':'Região, filial e equipe ainda não vinculadas aos registros desta empresa.','rempty'));return}if(unit==='vgv'&&items.every(x=>x.vgv===null)){p.append(e('div','Dados de negociação indisponíveis.','rempty'));return}const vals=items.slice().sort((a,b)=>(b[unit]||0)-(a[unit]||0)),max=Math.max(1,...vals.map(x=>Number(x[unit])||0));for(const [i,x] of vals.slice(0,10).entries()){const row=e('div','','rrankrow'),tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*(Number(x[unit])||0)/max)+'%';f.style.background=i===0?'#168a80':'#4c83b0';tr.append(f);row.append(e('span',String(i+1),'rankpos'),e('span',x.name),tr,e('b',unit==='vgv'?(x.vgv===null?'—':money(x.vgv)):num(x[unit])));p.append(row)}}
 function mapPanel(p){
 if(!geoDemo){const box=e('div','','rempty');box.append(e('p','Georreferenciamento ainda não cadastrado para esta empresa. Vincule a filial e o plantão à venda para exibir o mapa real.'),button('Abrir Mapa dinâmico · Demo REL001 (20 leads)',()=>{emp.value=demoID;rel002Empresa=demoID;periodo.value='365';detailMode='';load()},'ok'));p.append(box);return;}
 const locations={'Santana':[-23.500,-46.630],'Tucuruvi':[-23.476,-46.606],'Tatuapé':[-23.539,-46.567],'Itaquera':[-23.534,-46.456],'Carrão':[-23.551,-46.538],'Penha':[-23.523,-46.529],'Santo Amaro':[-23.642,-46.701],'Ipiranga':[-23.592,-46.603],'Lapa':[-23.523,-46.706],'Butantã':[-23.570,-46.726]};
 const accents={Norte:'#2563eb',Leste:'#0e9480',Sul:'#bc7522',Oeste:'#7958bd'};
 const hd=e('div','','rmaphead'),ms=e('select');for(const [val,lab] of [['vgv','VGV realizado'],['vendas','Vendas fechadas'],['conv','Conversão'],['sla','Resposta média'],['leads','Volume de leads'],['pendentes','Sem resposta']])ms.add(opt(val,lab));ms.value=metricMapa;ms.onchange=()=>{metricMapa=ms.value;drawCached()};hd.append(e('b','São Paulo • 10 pontos de operação'),ms);p.append(hd);
 const wrap=e('div','','rgeoLayout'),canvas=e('div','','rgeoCanvas'),side=e('aside','','rgeoAside'),info=e('div','','rgeoNote');canvas.setAttribute('aria-label','Mapa geográfico interativo de São Paulo');wrap.append(canvas,side);p.append(wrap,info);
 const legend=e('div','','rgeoLegend');for(const [name,color] of Object.entries(accents)){const d=e('span'),dot=e('i');dot.style.background=color;d.append(dot,document.createTextNode('Zona '+name));legend.append(d)}p.append(legend);
 info.textContent='Localizações aproximadas dos bairros no OpenStreetMap, não endereços de plantões. Plantões demonstrativos associados às filiais; nenhum endereço comercial real presumido.';
 const val=x=>x[metricMapa]==null?'—':metricMapa==='vgv'?money(x.vgv):metricMapa==='conv'?rate(x.conv)+'%':metricMapa==='sla'?rate(x.sla)+' min':num(x[metricMapa]);
 const choose=(key,value)=>{if(key==='regional'){regional.value=regional.value===value?'':value;filial.value='';refreshFilial()}else{filial.value=filial.value===value?'':value}drawCached()};
 const total=e('div','','rgeoTotal');total.append(e('span','VGV REALIZADO'),e('strong',vgv===null?'Indisponível':money(vgv)),e('small',sales.length+' negócios fechados · '+pct(sales.length,rows.length)+' conversão'));side.append(total,e('h4','Desempenho regional'));
 for(const x of regionStats){const b=button('',()=>choose('regional',x.name),'sec');b.classList.add('rgeoRegion');const tx=e('span');tx.append(e('b','Zona '+x.name),e('small',x.vendas+' vendas · '+x.leads+' leads'));const v=e('strong',val(x));b.style.borderLeftColor=accents[x.name]||'#61768b';b.append(tx,v);side.append(b)}
 if(!regionStats.length)side.append(e('small','Nenhuma regional disponível.'));
 side.append(e('h4','Plantões com vendas'));for(const x of filialStats.filter(x=>x.vendas>0)){const b=button('',()=>choose('filial',x.name),'sec');b.classList.add('rgeoPlantao');b.append(e('span',x.name+' · '+x.vendas+' venda(s)'),e('b',x.vgv===null?'—':money(x.vgv)));side.append(b)}
 const loading=e('div','Carregando mapa de São Paulo…','rgeoLoading');canvas.append(loading);
 if(!window.ci360LeafletReady){window.ci360LeafletReady=new Promise((resolve,reject)=>{if(window.L?.map){resolve(window.L);return;}const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';css.crossOrigin='anonymous';document.head.append(css);const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';script.onload=()=>resolve(window.L);script.onerror=()=>{window.ci360LeafletReady=null;reject(Error('Biblioteca cartográfica indisponível'))};document.head.append(script);});}
 window.ci360LeafletReady.then(L=>{if(!canvas.isConnected||!active())return;loading.remove();const map=L.map(canvas,{scrollWheelZoom:false,zoomControl:true,minZoom:10,maxZoom:18}).setView([-23.55,-46.61],11);let tileErrors=0;L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>{if(++tileErrors===2&&canvas.isConnected)info.textContent='Mapa-base indisponível no momento. Os marcadores e a tabela continuam exibindo os dados autorizados. Posições aproximadas dos bairros.'}).addTo(map);
 const points=[];const max=Math.max(1,...filialStats.map(x=>Number(x[metricMapa])||0));for(const x of filialStats){const loc=locations[x.name];if(!loc)continue;const territory=territorios.find(t=>t._territorio.filial===x.name)?._territorio;const color=accents[territory?.regional]||'#547789';const size=24+Math.round(24*Math.sqrt((Number(x[metricMapa])||0)/max));const marker=L.circleMarker(loc,{radius:size/2,color:'#fff',weight:2,fillColor:color,fillOpacity:x.vendas ? .85 : .5}).addTo(map);points.push(loc);const tt=e('span',x.name+' · '+val(x));marker.bindTooltip(tt,{permanent:true,direction:'top',offset:[0,-size/2],className:'rgeoTooltip'});const popup=e('div','','rgeoPopup');popup.append(e('strong',x.name+' · Zona '+(territory?.regional||'—')),e('p','Plantão Demo — '+x.name),e('b',x.vgv===null?'VGV indisponível':money(x.vgv)),e('p',x.vendas+' vendas · '+x.leads+' leads · '+rate(x.conv)+'% de conversão'),e('p','Resposta média: '+(x.sla==null?'—':rate(x.sla)+' min')+' · '+x.pendentes+' sem resposta'));for(const sale of sales.filter(s=>leadMap.get(s.lead_id)?._territorio?.filial===x.name)){const lead=leadMap.get(sale.lead_id);popup.append(e('p',(lead?._territorio?.corretor||'Sem responsável')+' · '+money(sale.valor_fechado)))}popup.append(button('Filtrar esta filial',()=>choose('filial',x.name),'sec'));marker.bindPopup(popup);}
 if(points.length>1)map.fitBounds(points,{padding:[45,45],maxZoom:13});else if(points.length===1)map.setView(points[0],13);L.control.scale({imperial:false}).addTo(map);const ro=new ResizeObserver(()=>{if(canvas.isConnected)map.invalidateSize()});ro.observe(canvas);const mo=new MutationObserver(()=>{if(!canvas.isConnected){ro.disconnect();mo.disconnect();map.remove()}});mo.observe(output,{childList:true});mo.observe(root.parentElement,{childList:true});
 }).catch(err=>{if(canvas.isConnected){loading.textContent='Mapa-base não carregou. Consulte o ranking ao lado.';info.textContent=err.message;}});
 }
 function geoTable(p,items){table(p,['Posição','Área / responsável','Leads','Vendas','VGV','Conversão','1ª resposta','Sem resposta','Qualidade'],items.map((x,i)=>[i+1,x.name,x.leads,x.vendas,x.vgv===null?'—':money(x.vgv),rate(x.conv)+'%',x.sla===null?'—':rate(x.sla)+' min',x.pendentes,qual(x)]));p.append(e('div','Qualidade: sem resposta = prioridade; até 5 min = rápida; até 15 min = acompanhamento; acima de 15 min = revisar. Critérios demonstrativos, não metas contratuais.','rfoot'))}

 const baseView=tab==='Resumo'?'Visão geral':tab==='Resultados'?'Negociações e VGV':tab==='Pendências'?'Apoio a decisões':tab==='Agenda'?'Agenda e visitas':tab;
 function detail(name){detailMode=name;drawCached();output.scrollIntoView({block:'start',behavior:'smooth'});}
 function back(){detailMode='';drawCached();output.scrollIntoView({block:'start',behavior:'smooth'});}
 function heading(label,note){const h=e('div','','r4heading');h.append(e('h3',label),e('span',note));output.insertBefore(h,grid);return h;}
 function more(p,name){const b=e('div','','r4cardaction');b.append(button('Abrir detalhes',()=>detail(name),'sec'));p.append(b);}
 function moneybars(p,items){const m=Math.max(1,...items.map(x=>Number(x[1])||0));for(const [label,v] of items){const row=e('div','','r4moneyrow'),tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(v==null?0:Math.max(0,Number(v)*100/m))+'%';tr.append(f);row.append(e('span',label),e('b',v==null?'Indisponível':money(v)),tr);p.append(row)}}
 function tile(label,value,note,target){const d=e('article','','r4tile');d.append(e('h3',label),e('strong',String(value)),e('p',note),button('Abrir detalhes',()=>detail(target),'sec'));return d;}
 if(!detailMode){
  heading('Resumo executivo','Selecione um indicador para investigar os dados');grid.classList.add('r4summary');
  const summary=e('div','','r4more');
  const financeChart=()=>{const p=card('VGV e propostas','Valores registrados no período');moneybars(p,[['VGV da carteira do período',vgv],['VGV da carteira anterior',previousVgv],['Propostas abertas',neg?soma(prop,x=>x.valor_proposto):null]]);more(p,'Negociações e VGV')};
  const evolution=()=>{const p=card('Evolução comercial','Leads e vendas na mesma coorte');vertical(p,timeline());more(p,'Funil e conversões')};
  const funilChart=()=>{const p=card('Funil comercial','Quantidade de clientes por etapa');hbars(p,stageData,s=>{etapa.value=s;detail('Funil e conversões')});more(p,'Funil e conversões')};
  const slaChart=()=>{const p=card('Atendimento e pendências','Quantidade de clientes e tempo de resposta');hbars(p,[['Respondidos',respond.length],['Sem resposta até 24h',wait.length-late.length],['Sem resposta +24h',late.length],['Retornos vencidos',overdue.length]]);more(p,'Atendimento e SLA')};
  const marketingChart=()=>{const p=card('Captação por canal','Volume de leads por origem registrada');hbars(p,src,s=>{canal.value=s;detail('Marketing e origens')});more(p,'Marketing e origens')};
  const peopleChart=()=>{const p=card('Produção por responsável','Leads e vendas por responsável registrado');vertical(p,personRows.slice(0,6).map(x=>[x[0].length>11?x[0].slice(0,10)+'…':x[0],x[1],x[3]]));more(p,'Produtividade')};
  const visitsChart=()=>{const p=card('Agenda e visitas','Compromissos por situação');if(agenda===null)p.append(e('div','Agenda indisponível para esta sessão.','rempty'));else hbars(p,group(agenda,x=>x.status));more(p,'Agenda e visitas')};
  const compareChart=()=>{const p=card('Comparativo de períodos','Período atual e anterior, com igual duração');vertical(p,[['Anterior',prev.length,oldwin.length],['Atual',rows.length,win.length]]);more(p,'Funil e conversões')};
  const mapChart=()=>{const p=card('Mapa de desempenho comercial','Visão geográfica · financeiro e qualidade por filial e plantão',true);mapPanel(p);more(p,'Mapa inteligente')};const resumoPlanilha=()=>{const p=card('Resumo por regional','Indicadores do período · valores e conversão');p.classList.add('r8sheet');const tools=e('div','','r8tools'),level=select([['regional','Regional'],['filial','Filial'],['plantao','Plantão (demo)'],['equipe','Equipe'],['corretor','Corretor']]),host=e('div');level.setAttribute('aria-label','Agrupar resumo por');tools.append(level,button('Exportar CSV',()=>{const lines=build();exportCSV([['Área','Leads','Vendas','VGV (R$)','Conversão (%)','Resposta média (min)','Sem resposta'],...lines.map(x=>[x.name,x.leads,x.vgv===null?'':x.vendas,x.vgv===null?'':x.vgv,rate(x.conv),rate(x.sla),x.pendentes]),['TOTAL',rows.length,neg===null?'':sales.length,vgv===null?'':vgv,rate(rows.length?100*sales.length/rows.length:null),rate(times.length?soma(times,x=>x)/times.length:null),wait.length]],'CI360-resumo-'+level.value+'.csv')},'sec'));p.append(tools,host);let order='vgv',dir=-1;function build(){const key=level.value,list=key==='regional'?regionStats:key==='filial'||key==='plantao'?filialStats:key==='equipe'?equipeStats:brokerStats;return list.map(x=>({...x,name:key==='plantao'?'Plantão Demo — '+x.name:x.name,raw:x.name})).sort((a,b)=>{const x=a[order],y=b[order];return dir*(typeof x==='string'?x.localeCompare(y,'pt-BR'):(Number(x)||0)-(Number(y)||0))})}function drawSheet(){host.replaceChildren();p.querySelector('h3').textContent='Resumo por '+({regional:'regional',filial:'filial',plantao:'plantão',equipe:'equipe',corretor:'corretor'}[level.value]);const wrap=e('div','','r8scroll'),t=e('table','','r8table'),h=t.createTHead().insertRow();const fields=[['name','Área'],['leads','Leads'],['vendas','Vendas'],['vgv','VGV'],['conv','Conv.'],['sla','SLA'],['pendentes','Pend.']];for(const [k,label] of fields){const th=e('th'),b=button(label+(order===k?(dir<0?' ↓':' ↑'):''),()=>{if(order===k)dir=-dir;else{order=k;dir=k==='name'?1:-1}drawSheet()},'sec');th.setAttribute('aria-sort',order===k?(dir<0?'descending':'ascending'):'none');th.append(b);h.append(th)}const body=t.createTBody(),lines=build();for(const x of lines){const tr=body.insertRow(),name=e('td');if(['regional','filial','plantao','corretor'].includes(level.value)){const a=button(x.name,()=>{const key=level.value;if(key==='regional'){regional.value=regional.value===x.raw?'':x.raw;filial.value='';refreshFilial()}else if(key==='corretor'){responsavel.value=responsavel.value==='demo:'+x.raw?'':'demo:'+x.raw}else{filial.value=filial.value===x.raw?'':x.raw}drawCached()},'sec');a.classList.add('r8name');name.append(a)}else name.textContent=x.name;tr.append(name);const vals=[num(x.leads),x.vgv===null?'—':num(x.vendas),x.vgv===null?'—':money(x.vgv),rate(x.conv)+'%',x.sla===null?'—':rate(x.sla)+' min',num(x.pendentes)];vals.forEach((v,i)=>{const td=e('td',v);if(i===2)td.className='r8vgv';if(i===5&&x.pendentes)td.className='r8pending';tr.append(td)})}const foot=t.createTFoot().insertRow();for(const v of ['TOTAL',num(rows.length),neg===null?'—':num(sales.length),vgv===null?'—':money(vgv),neg===null?'—':pct(sales.length,rows.length),avg,num(wait.length)])foot.append(e('td',v));wrap.append(t);host.append(wrap);if(!lines.length)host.append(e('p','Nenhuma área no filtro.','rfoot'));host.append(e('div','Conv. = conversão · SLA = resposta média · Pend. = leads sem resposta','r8note'))}level.onchange=()=>{order='vgv';dir=-1;drawSheet()};drawSheet();const footer=e('div','','r4cardaction');footer.append(button('Abrir detalhes',()=>detail(({regional:'Ranking regional',filial:'Ranking por filial',plantao:'Ranking por filial',corretor:'Ranking de corretores',equipe:'Mapa inteligente'})[level.value]),'sec'));p.append(footer)};const regionChart=()=>{const p=card('Ranking das regionais','Ordenado por VGV registrado');rankGraph(p,regionStats);more(p,'Ranking regional');resumoPlanilha()};const actionsChart=()=>{const p=card('Prioridades de gestão','Volume de pendências que requerem revisão');hbars(p,[['Sem resposta +24h',late.length],['Retornos vencidos',overdue.length],...(neg?[['Propostas abertas',prop.length]]:[])]);more(p,'Apoio a decisões')};
  if(['Visão geral','Diretoria'].includes(baseView)){if(geoDemo)mapChart();financeChart();evolution();if(geoDemo){regionChart();summary.append(tile('Filiais',num(filialStats.length),'Ranking e qualidade','Ranking por filial'),tile('Corretores',num(brokerStats.length),'Ranking de vendas e VGV','Ranking de corretores'),tile('Vendas realizadas',num(sales.length)+' vendas','Tabela de clientes e valores','Vendas realizadas'))}summary.append(tile('Valor da carteira',money(pot),'Total potencial cadastrado','Negociações e VGV'),tile('Captação por canal',num(rows.length)+' leads','Origem e conversão','Marketing e origens'),tile('Atendimento',pct(respond.length,rows.length),'Percentual respondido','Atendimento e SLA'),tile('Produtividade',num(personRows.length)+' carteira(s)','Responsáveis e resultado','Produtividade'),tile('Prioridades',num(late.length+overdue.length),'Pendências registradas','Apoio a decisões'))}
  else if(baseView==='Superintendência'){if(geoDemo)mapChart();funilChart();peopleChart();if(geoDemo){regionChart();summary.append(tile('Filiais',num(filialStats.length),'Ranking por VGV','Ranking por filial'))}summary.append(tile('Conversão',pct(win.length,rows.length),'Vendas da carteira','Funil e conversões'),tile('SLA',avg,'Tempo de resposta','Atendimento e SLA'),tile('Canais',num(src.length),'Origens de captação','Marketing e origens'),tile('VGV',vgv===null?'—':money(vgv),'Negociações registradas','Negociações e VGV'),tile('Equipe',num(personRows.length),'Responsáveis','Produtividade'))}
  else if(baseView==='Gerências'){if(geoDemo)mapChart();peopleChart();slaChart();if(geoDemo)regionChart();summary.append(tile('Funil da equipe',num(rows.length),'Carteira autorizada','Funil e conversões'),tile('Visitas',agenda===null?'—':num(agenda.length),'Compromissos cadastrados','Agenda e visitas'),tile('Propostas',neg===null?'—':num(prop.length),'Acompanhar resultado','Negociações e VGV'),tile('Hierarquia',u?num(u.filter(x=>x.ativo).length):'—','Vínculos cadastrados','Hierarquia'))}
  else if(baseView==='Corretores'){if(geoDemo)mapChart();funilChart();slaChart();if(geoDemo)regionChart();summary.append(tile('Agenda',agenda===null?'—':num(agenda.length),'Visitas e compromissos','Agenda e visitas'),tile('Propostas',neg===null?'—':num(prop.length),'Negociações abertas','Negociações e VGV'),tile('Carteira',num(rows.length),'Clientes e etapas','Carteira'),tile('Retornos',num(overdue.length),'Contatos vencidos','Apoio a decisões'))}
  else if(baseView==='Vendas realizadas'){const p=card('VGV das vendas realizadas','Valores fechados registrados na carteira do período');moneybars(p,[['Total das vendas',neg===null?null:soma(sales,x=>x.valor_fechado)],['Maior venda',sales.length?Number(sales[0].valor_fechado):0]]);more(p,'Vendas realizadas');const q=card('Vendas por regional','Resultados da demonstração');rankGraph(q,regionStats,'vendas');more(q,'Ranking regional');const t=card('Tabela de vendas realizadas','Clientes, filiais, corretores e valores fechados',true);salesTable(t,100);summary.append(tile('Vendas',num(sales.length),'Exportar e detalhar','Vendas realizadas'));}else if(baseView==='Mapa inteligente'){mapChart();regionChart();summary.append(tile('Filiais',num(filialStats.length),'Detalhar produção','Ranking por filial'),tile('Corretores',num(brokerStats.length),'Quem se destacou','Ranking de corretores'),tile('Regional',num(regionStats.length),'Comparar qualidade','Ranking regional'))}else if(['Ranking regional','Ranking por filial','Ranking de corretores'].includes(baseView)){const list=baseView==='Ranking regional'?regionStats:baseView==='Ranking por filial'?filialStats:brokerStats;const p=card('Ranking por VGV','Classificação financeira');rankGraph(p,list,'vgv');more(p,baseView);const q=card('Ranking por vendas','Quantidade de vendas confirmadas na carteira');rankGraph(q,list,'vendas');more(q,baseView);summary.append(tile('Destaque em VGV',list[0]?.name||'—',list[0]?.vgv==null?'Sem dados':money(list[0].vgv),baseView));}else if(baseView==='Funil e conversões'){funilChart();compareChart();summary.append(tile('Clientes',num(rows.length),'Lista por etapa','Carteira'),tile('Vendas',num(win.length),'Conversão da carteira','Funil e conversões'))}
  else if(baseView==='Atendimento e SLA'){slaChart();const p=card('Distribuição de tempos','Quantidade de respostas por intervalo');hbars(p,[['Até 5 minutos',times.filter(x=>x<=5).length],['5–15 minutos',times.filter(x=>x>5&&x<=15).length],['15–60 minutos',times.filter(x=>x>15&&x<=60).length],['Acima de 60 min',times.filter(x=>x>60).length]]);more(p,'Atendimento e SLA');summary.append(tile('Pendências',num(wait.length),'Clientes aguardando','Atendimento e SLA'),tile('Carteira',num(rows.length),'Consultar registros','Carteira'))}
  else if(baseView==='Marketing e origens'){marketingChart();const p=card('Conversão por origem','Leads e vendas por canal');vertical(p,src.slice(0,7).map(([k,c])=>[k.length>10?k.slice(0,9)+'…':k,c,win.filter(x=>ch(x)===k).length]));more(p,'Marketing e origens');summary.append(tile('Origem',num(src.length),'Relatório por canal','Marketing e origens'),tile('Leads',num(rows.length),'Consultar carteira','Carteira'))}
  else if(baseView==='Negociações e VGV'){financeChart();compareChart();summary.append(tile('Negociações',neg===null?'—':num(neg.length),'Consultar valores','Negociações e VGV'),tile('Propostas',neg===null?'—':num(prop.length),'Acompanhar negociação','Negociações e VGV'))}
  else if(baseView==='Agenda e visitas'){visitsChart();funilChart();summary.append(tile('Compromissos',agenda===null?'—':num(agenda.length),'Abrir agenda detalhada','Agenda e visitas'))}
  else if(baseView==='Apoio a decisões'){actionsChart();slaChart();summary.append(tile('Atendimento',num(wait.length),'Ver pendências','Atendimento e SLA'),tile('Prioridades',num(late.length+overdue.length),'Revisar alertas','Apoio a decisões'))}
  else{compareChart();marketingChart();summary.append(tile('Exportação CSV','Indicadores','Baixar tabelas agregadas','Exportação'),tile('Funil',num(rows.length),'Consultar detalhamento','Funil e conversões'))}
  if(geoDemo&&['Visão geral','Diretoria','Superintendência','Gerências','Corretores','Mapa inteligente','Negociações e VGV'].includes(baseView)){const tb=card('Vendas realizadas no período','VGV confirmado por negociação · por filial e plantão demonstrativo',true);salesTable(tb);more(tb,'Vendas realizadas')}output.append(e('div','Aprofundar análise','r4heading'),summary,e('div','Fonte: Supabase · '+(demo?'Demonstração REL001':'Dados autorizados da empresa')+' · Os filtros acima se aplicam aos gráficos e aos detalhes.','rfoot'));return;
 }
 const backbar=e('div','','r4back');backbar.append(e('strong','Detalhamento · '+detailMode),button('Voltar ao resumo',back,'sec'));output.insertBefore(backbar,grid);const detailView=detailMode;
 if(detailView==='Vendas realizadas'){const p=card('Tabela de vendas realizadas','Todos os registros de valor fechado no filtro, até 100 linhas',true);salesTable(p);p.append(button('Exportar vendas CSV',()=>exportCSV([['Cliente','Regional','Filial','Plantão','Corretor','Fechamento','VGV'],...sales.map(n=>{const l=leadMap.get(n.lead_id);return [l?.nome||'—',l?._territorio?.regional||'Não vinculada',l?._territorio?.filial||'Não vinculada',l?._territorio?.plantao||(geoDemo&&l?._territorio?.filial?'Plantão Demo — '+l._territorio.filial:'Não vinculado'),l?._territorio?.corretor||person(n.corretor_id),date(n.encerrada_em),n.valor_fechado]})],'CI360-vendas.csv'),'sec'));}if(detailView==='Mapa inteligente'){const p=card('Mapa financeiro e qualitativo','São Paulo · indicadores geográficos por operação',true);mapPanel(p);const q=card('Ranking regional por VGV','Comparativo das regiões');rankGraph(q,regionStats);const t=card('Análise regional detalhada','Financeiro, conversão e qualidade',true);geoTable(t,regionStats);const t2=card('Ranking de filiais','Produção e SLA das filiais',true);geoTable(t2,filialStats);const t3=card('Ranking de corretores','Destaques comerciais simulados',true);geoTable(t3,brokerStats);const t4=card('Equipes','Resultados por equipe simulada',true);geoTable(t4,equipeStats);}if(['Ranking regional','Ranking por filial','Ranking de corretores'].includes(detailView)){const list=detailView==='Ranking regional'?regionStats:detailView==='Ranking por filial'?filialStats:brokerStats;const p=card('Ranking financeiro','VGV registrado');rankGraph(p,list);const q=card('Ranking comercial','Quantidade de vendas');rankGraph(q,list,'vendas');const t=card('Detalhamento do ranking','Classificação por VGV e qualidade',true);geoTable(t,list);t.append(button('Exportar ranking CSV',()=>exportCSV([['Posição','Nome','Leads','Vendas','VGV','Conversão (%)','Resposta média (min)','Sem resposta','Qualidade'],...list.map((x,i)=>[i+1,x.name,x.leads,x.vendas,x.vgv??'Indisponível',rate(x.conv),rate(x.sla),x.pendentes,qual(x)])],'CI360-ranking-REL001.csv'),'sec'));}
 if(detailView==='Carteira'){const p=card('Carteira detalhada','Registros mais recentes do filtro',true);table(p,['Cliente','Empreendimento','Canal','Etapa','Responsável','Valor potencial'],rows.slice().sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,100).map(x=>[x.nome,x.empreendimento,ch(x),chip(x.status),person(rkey(x)),money(x.valor_potencial)]));}
 if(detailView==='Hierarquia'){const p=card('Estrutura hierárquica','Vínculos ativos e superiores cadastrados',true);if(!u||!u.length)p.append(e('div','Nenhum vínculo disponível para esta sessão.','rempty'));else table(p,['Cargo','Ativos','Com superior'],group(u.filter(x=>x.ativo),x=>x.cargo).map(([key,c])=>[key,c,u.filter(x=>x.ativo&&x.cargo===key&&x.superior_id).length]));}
 const showFunnel=['Visão geral','Diretoria','Superintendência','Gerências','Corretores','Funil e conversões'].includes(detailView),showSLA=['Visão geral','Superintendência','Gerências','Corretores','Atendimento e SLA'].includes(detailView),showFinance=['Visão geral','Diretoria','Superintendência','Negociações e VGV'].includes(detailView),showMarketing=['Visão geral','Diretoria','Superintendência','Marketing e origens'].includes(detailView),showPeople=['Gerências','Corretores','Superintendência','Produtividade'].includes(detailView),showAgenda=['Gerências','Corretores','Agenda e visitas'].includes(detailView),showDecision=['Visão geral','Diretoria','Superintendência','Gerências','Apoio a decisões'].includes(detailView);
 if(showFunnel){const p=card('Evolução da carteira','Leads cadastrados e vendas da mesma coorte, por intervalo');vertical(p,timeline());const f=card('Funil comercial','Clique na etapa para filtrar o relatório');hbars(f,stageData,(s)=>{etapa.value=s;drawCached()})}
 if(showFinance){const p=card('VGV e carteira comercial','Valores registrados; VGV não representa receita');const vals=[['Potencial da carteira',pot],['Propostas em andamento',neg?soma(prop,x=>x.valor_proposto):null],['VGV registrado',vgv]];for(const [label,v] of vals){const rw=e('div','','rline');rw.append(e('small',label),e('strong',v===null?'Indisponível':money(v)));p.append(rw);if(v!==null){const tr=e('div','','rtrack'),f=e('div','','rfill');f.style.width=(100*v/Math.max(1,...vals.map(x=>x[1]||0)))+'%';tr.append(f);tr.style.marginBottom='14px';p.append(tr)}}const p2=card('Comparativo entre períodos','Mesma duração: período atual versus anterior');vertical(p2,[['Anterior',prev.length,oldwin.length],['Atual',rows.length,win.length]],'Leads','Vendas');p2.append(e('div','VGV anterior: '+(previousVgv===null?'—':money(previousVgv))+' · VGV atual: '+(vgv===null?'—':money(vgv)),'rfoot'))}
 if(showMarketing){const p=card('Origem de captação','Participação dos canais nos leads');hbars(p,src);const t=card('Desempenho por canal','Conversão a partir dos status registrados');table(t,['Canal','Leads','Vendas','Conversão'],src.map(([name,n])=>{const w=win.filter(x=>ch(x)===name).length;return [name,n,w,pct(w,n)]}))}
 if(showSLA){const p=card('SLA de atendimento','Respondidos, pendentes recentes e pendentes há mais de 24h');hbars(p,[['Respondidos',respond.length],['Pendentes até 24h',wait.length-late.length],['Mais de 24h',late.length]]);const t=card('Acompanhamento de atendimento','Tempo médio: '+avg);hbars(t,[['Até 5 minutos',times.filter(x=>x<=5).length],['5–15 minutos',times.filter(x=>x>5&&x<=15).length],['15–60 minutos',times.filter(x=>x>15&&x<=60).length],['Acima de 60 min',times.filter(x=>x>60).length]]);t.append(e('p','Contatos vencidos: '+overdue.length,'rfoot'))}
 if(showPeople){const p=card('Ranking de responsáveis','Volume de leads na carteira',false);hbars(p,personRows.map(x=>[x[0],x[1]]));const f=card('Conversão por responsável','Vendas registradas, não desempenho histórico completo');hbars(f,personRows.map(x=>[x[0],x[3]]));const t=card('Produtividade detalhada','Dados por responsável real da empresa',true);table(t,['Responsável','Leads','Respondidos','Vendas','Conversão','Potencial'],personRows.map(x=>[...x.slice(0,5),money(x[5])]));if(u){const p2=card('Estrutura hierárquica','Cargos ativos e superiores cadastrados',true);table(p2,['Cargo','Ativos','Com superior'],group(u.filter(x=>x.ativo),x=>x.cargo).map(([key,c])=>[key,c,u.filter(x=>x.ativo&&x.cargo===key&&x.superior_id).length]))}}
 if(showAgenda){const p=card('Agenda por situação','Inclui compromissos futuros a partir do período selecionado');hbars(p,group(agenda||[],x=>x.status));const t=card('Próximos compromissos','Agenda registrada',true);if(!agenda)t.append(e('div','Agenda indisponível','rempty'));else table(t,['Compromisso','Tipo','Status','Data'],agenda.slice().sort((a,b)=>a.inicio.localeCompare(b.inicio)).slice(0,100).map(x=>[x.titulo,x.tipo,x.status,date(x.inicio)]))}
 if(showDecision){const p=card('Prioridades para decisão','Recomendações baseadas em regras dos indicadores',true);const pri=e('div','','rprior');for(const [t,n,msg] of [['Leads sem resposta há +24h',late.length,'Revisar atendimento e autorização de contato.'],['Retornos vencidos',overdue.length,'Reorganizar agenda e próximos contatos.'],['Propostas abertas',neg===null?'—':prop.length,'Acompanhar a negociação e previsão de fechamento.']]){const r=e('div','','rprio'),tx=e('div');tx.append(e('strong',t),e('small',msg));r.append(tx,e('b',String(n)));pri.append(r)}p.append(pri)}
 if(detailView==='Negociações e VGV'){const t=card('Negociações detalhadas','Registros no período de cadastro',true);if(!neg)t.append(e('div','Negociações indisponíveis','rempty'));else table(t,['Etapa','Situação','Pretendido','Proposto','Fechado','Encerramento'],neg.slice(0,100).map(x=>[x.etapa,x.status,money(x.valor_pretendido),x.valor_proposto==null?'—':money(x.valor_proposto),x.valor_fechado==null?'—':money(x.valor_fechado),date(x.encerrada_em)]))}
 if(['Visão geral','Funil e conversões','Corretores','Gerências','Atendimento e SLA'].includes(detailView)){const p=card('Carteira detalhada','Até 100 registros mais recentes do filtro atual',true);table(p,['Cliente','Empreendimento','Canal','Etapa','Responsável','Valor potencial'],rows.slice().sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,100).map(x=>[x.nome,x.empreendimento,ch(x),chip(x.status),person(rkey(x)),money(x.valor_potencial)]))}
 const toolbar=e('div','','rsection');toolbar.append(e('h3','Relatório do período'));const acts=e('div','','raction');acts.append(button('Exportar CSV',()=>exportCSV([['Empresa','Período','Indicador','Valor'],...[['Leads',rows.length],['Respondidos',respond.length],['Vendas',win.length],['Potencial',pot],['VGV',vgv??'Indisponível'],['Sem resposta',wait.length],['Resposta média',avg]].map(x=>[cc.nome,rel002Dias+' dias',...x])],'CI360-indicadores.csv'),'sec'),button('Exportar funil',()=>exportCSV([['Etapa','Quantidade'],...stageData],'CI360-funil.csv'),'sec'),button('Imprimir / PDF',()=>window.print(),'sec'));toolbar.append(acts);output.append(toolbar,e('div','Fonte: Supabase · Dados autorizados · Comparação pelo período de cadastro. Metas, ROI, comissões e hierarquia completa dependem de dados e permissões homologados.','rfoot'));
 }
 emp.onchange=load;periodo.onchange=load;canal.onchange=responsavel.onchange=etapa.onchange=filial.onchange=drawCached;regional.onchange=()=>{refreshFilial();drawCached()};load();
}

// V311: menu por centrais. A lateral fica curta e cada central mostra tudo o que tem dentro dela.
const CENTRAIS=[
 ['atendimento','💬','Clientes e atendimento','Conversas, Íris e visitas',['leads','ia','agenda']],
 ['vendas','🤝','Vendas e contratos','Propostas e pós-venda',['comercial','negociacoes','documentos','posvenda']],
 ['captacao','🎯','Buscar novos clientes','Hunter, empresas e parceiros',['hunter','prospeccao','parceiros']],
 ['imoveis','🏢','Imóveis e portais','Cadastro, OLX, ZAP e VivaReal',['imoveis','portais','mercado']],
 ['marketing','📣','Marketing e divulgação','Vídeos, posts e anúncios',['marketing','midia','studio','redes','conteudo']],
 ['equipe','👥','Equipe e acessos','Cadastro, organograma e cargos',['administracao','equipes']],
 ['resultados','🧭','Resultados e ranking','Os melhores e onde agir',['executivo']],
 ['gestao','📊','Financeiro e jurídico','Comissões, despesas e LGPD',['financeiro','juridico']],
 ['sistema','🛠','Sistema e licenças','Custos, planos e conexões',['saas','integracoes']]
];
const AREA_TXT={midia:'Anúncios pagos e aprovações.',leads:'Funil, campanhas de WhatsApp e recuperação de clientes.',ia:'O que a Íris respondeu e como ela trabalha.',agenda:'Visitas, compromissos e publicações.',comercial:'Funil de vendas e conversões.',negociacoes:'Propostas em aberto e vendas fechadas.',documentos:'Contratos, documentos e assinaturas.',posvenda:'Relacionamento depois da venda.',hunter:'Contatos novos para chamar todo dia.',prospeccao:'Base de empresas e oportunidades.',parceiros:'Construtoras e importações.',imoveis:'Cadastro, fotos, plantas e vídeos.',portais:'Anúncios na OLX, ZAP, VivaReal e Chaves na Mão.',mercado:'Bairros, preços e mobilidade.',marketing:'Criar, aprovar e acompanhar campanhas.',studio:'Criar vídeos, aprovar e agendar.',redes:'Publicações, conexões e interações.',conteudo:'O que dá mais resultado nas redes.',executivo:'Painel geral e relatórios.',equipes:'Corretores, metas e desempenho.',financeiro:'Receitas, despesas e comissões.',administracao:'Usuários, permissões e sites.',juridico:'LGPD, garantias e pendências.',saas:'Empresas, pacotes e licenças.',integracoes:'Situação dos serviços conectados.'};
let vigiaLigado=false;
let CENTRAL=/^#(ads_state=|meta=ok)/.test(location.hash)?'':'inicio'; // V312: abre em Todas as centrais
const chaveCurto='ci360:menu-completo',menuCurto=()=>{try{return localStorage.getItem(chaveCurto)!=='1'}catch{return true}};
const telasDe=id=>revTabs(id).filter(t=>revPode(id,t)&&!(id==='saas'&&!revAdmin()));
const areasDe=c=>c[4].filter(id=>areas[id]&&telasDe(id).length),lideraEquipe=()=>['administrador','diretoria','superintendencia','gerente','coordenador'].includes(CARGO),centraisVisiveis=()=>CENTRAIS.filter(c=>areasDe(c).length||c[0]==='equipe'&&lideraEquipe());
const usaCentrais=()=>authorized&&(typeof lic008Dados==='undefined'||!lic008Dados?.liberada);
// V330: Voltar e Fechar em todas as telas. Usa o histórico do navegador, então o voltar do celular também funciona
let navIdx=0,navIndo=false,novasAbrir=false;
const navChave=s=>s?(s.c||s.a+'/'+s.t):'';
function navMarca(){
 if(!authorized||!usaCentrais())return;const s={ci:1,c:CENTRAL,a:area,t:CENTRAL?'':tab},h=history.state;
 if(!h||h.ci!==1||navChave(h)!==navChave(s)){if(h&&h.ci===1&&!navIndo){navIdx=h.i+1;history.pushState({...s,i:navIdx},'')}else{navIdx=h&&h.ci===1?h.i:0;history.replaceState({...s,i:navIdx},'')}}else navIdx=h.i;
 let n=$('navTela');if(!n){n=e('nav');n.id='navTela';n.setAttribute('aria-label','Navegação');const w=document.querySelector('.workspace');w.prepend(n)}
 const v=button('← Voltar',()=>{if(navIdx>0)history.back();else abrirCentral('inicio')},'sec'),f=button('✕ Fechar',()=>abrirCentral('inicio'),'sec');n.replaceChildren(v,f);n.hidden=CENTRAL==='inicio'&&!navIdx;f.hidden=CENTRAL==='inicio';f.title='Fecha esta tela e volta para o Início';
}
addEventListener('popstate',ev=>{const s=ev.state,d=[...document.querySelectorAll('dialog[open]')].pop();if(!authorized)return;
 if(d){d.close();history.pushState({ci:1,c:CENTRAL,a:area,t:CENTRAL?'':tab,i:navIdx},'');return}
 if(!s||s.ci!==1)return;navIdx=s.i;navIndo=true;try{if(s.c)abrirCentral(s.c);else open(s.a,s.t)}finally{navIndo=false}});
const irNovidade=k=>{if(!k)return;if(k.startsWith('lead:'))return fichaCliente(k.slice(5),()=>{});if(k==='demo')return open(revPode('saas','Contas DEMO')?'saas':'equipes','Contas DEMO');if(k==='imoveis')return open('imoveis','Catálogo');abrirCentral(k)};
let distAbrir=false; // V325: Meu dia, distribuir clientes e Marketing por tarefa
const comDia=(host,f,x={})=>{const q=e('div');host.append(q);import('./meudia360.js?v=5').then(m=>{if(q.isConnected)return m[f]({db,T,e,button,host:q,aviso,ficha:id=>fichaCliente(id,()=>{}),abrir:open,pode:revPode,lidera:lideraEquipe(),...x})}).catch(()=>{})},temFunil=()=>revPode('leads','Funil')||revPode('comercial','Funil'),podeDist=()=>['administrador','diretoria'].includes(CARGO)&&temFunil();
function abrirCentral(id){CENTRAL=id;const c=CENTRAIS.find(x=>x[0]===id);area=(c&&areasDe(c)[0])||area;tab='';$('buscaMenu').value='';menu();render();scrollTo(0,0)}
const menuV311=menu,renderV311=render,openV311=open;
open=function(id,t){CENTRAL='';if(usaCentrais()&&menuCurto())$('buscaMenu').value='';return openV311(id,t)};
menu=function(){
 if(CENTRAL&&usaCentrais())tab='';
 menuV311();if(usaCentrais()&&!vigiaLigado){vigiaLigado=true;import('./meudia360.js?v=5').then(m=>m.ligaSino({db,empresa:()=>T,e,button,aviso,antes:$('refresh'),abrir:()=>{novasAbrir=true;abrirCentral('inicio')}})).catch(()=>{});import('./iris-vigia360.js?v=1').then(m=>m.vigiaIris({db,T,e,button,antes:$('btnSetup')||$('refresh'),topo:document.querySelector('main>header')})).catch(()=>{vigiaLigado=false})}
 const nav=$('menu'),side=$('sidebar'),curto=usaCentrais()&&menuCurto(),q=$('buscaMenu').value.trim();
 side.classList.toggle('mcurto',curto);if(!usaCentrais())return;
 const troca=button(curto?'Ver menu completo':'Usar menu por centrais',()=>{try{localStorage.setItem(chaveCurto,curto?'1':'0')}catch{}$('buscaMenu').value='';menu()});troca.classList.add('mtroca');
 if(!curto){nav.prepend(troca);return}
 $('buscaMenu').placeholder='Buscar qualquer tela';if(q)return;
 nav.replaceChildren();const da=CENTRAL||(CENTRAIS.find(c=>c[4].includes(area))||[])[0];
 const item=(ic,nome,sub,fn,on)=>{const b=button('',fn);b.classList.add('mcentral');const i=e('span',ic);i.setAttribute('aria-hidden','true');const tx=e('span',nome,'mnome');tx.append(e('small',sub));b.append(i,tx);b.setAttribute('aria-label',nome+': '+sub);if(on){b.classList.add('active');b.setAttribute('aria-current','true')}nav.append(b)};
 item('🏠','Início','Tudo em um lugar só',()=>abrirCentral('inicio'),da==='inicio');
 for(const c of centraisVisiveis())item(c[1],c[2],c[3],()=>abrirCentral(c[0]),da===c[0]);
 const fav=lerMenu('favoritos');if(fav.length){nav.append(e('p','★ Favoritos','mtitulo'));for(const [a,t] of fav)revLink(nav,a,t,rotuloTela(a,t)+' · '+areas[a][1])}
 nav.append(troca);side.scrollTop=0;
};
render=function(){
 if(!usaCentrais()||!CENTRAL){renderV311();
  if(usaCentrais()){const c=CENTRAIS.find(x=>x[4].includes(area));if(c&&!$('breadcrumb').querySelector('button')){const b=button('← '+c[2],()=>abrirCentral(c[0]));b.classList.add('mvolta');$('breadcrumb').replaceChildren(b,document.createTextNode(' / '+areas[area][1]))}}return}
 const c=CENTRAIS.find(x=>x[0]===CENTRAL&&(areasDe(x).length||x[0]==='equipe'&&lideraEquipe()));seq++;for(const x of ['submenus','indicadores','conteudo','aviso'])$(x).replaceChildren();
 const host=$('conteudo'),g=e('div','','cgrade');
 const cartao=(tit,txt,abrir,links)=>{const s=e('section','','ccartao'),h=e('h3'),b=button(tit,abrir);b.classList.add('ctit');h.append(b);s.append(h,e('p',txt));const d=e('div','','clinks');for(const [n,f] of links)d.append(button(n,f,'sec'));s.append(d);g.append(s)};
 if(c){
  $('titulo').textContent=c[2];$('descricao').textContent=c[3];const b=button('← Todas as centrais',()=>abrirCentral('inicio'));b.classList.add('mvolta');$('breadcrumb').replaceChildren(b,document.createTextNode(' / '+c[2]));
  // V312: o que mais se procura vem primeiro
  const destaque=(tit,txt,L)=>{const x=e('section','','ccartao cdestaque');x.append(e('h3',tit),e('p',txt));const d=e('div','','clinks');for(const [n,f,k] of L)d.append(button(n,f,k||'sec'));x.append(d);host.append(x)};
  if(c[0]==='equipe')comDia(host,'licenca');
  if(c[0]==='equipe'&&lideraEquipe()||c[0]==='resultados'&&(revPode('leads','Funil')||revPode('comercial','Funil'))){const q=e('div');host.append(q);import('./equipe360.js?v=5').then(m=>{if(q.isConnected)return m.centralEquipe({modo:c[0],lidera:lideraEquipe(),irResultados:()=>abrirCentral('resultados'),ficha:id=>fichaCliente(id,()=>{}),adm:['administrador','diretoria'].includes(CARGO),irFunil:()=>open(revPode('leads','Funil')?'leads':'comercial','Funil'),db,T,EMPRESA,e,button,host:q,aviso,fone:foneTela,abrir:(t,id)=>{USU_EMPRESA=T;PERM_ABRIR=id||'';open('administracao',t)},convite:async(p,site)=>{const {data,error}=await db.rpc('ci360_acesso_link_criar',{p_empresa:T,p_email:p.email});if(error||!data?.token)throw new Error(error?.message||'Link não gerado.');return mensagemConvite({nome:p.nome,_e:{nome:EMPRESA,site:site||location.origin}},data.token)}})}).catch(()=>aviso('Não foi possível abrir. Atualize a página.'))}
  if(c[0]==='atendimento'&&podeDist()){comDia(host,'distribuir',{abrir:distAbrir});distAbrir=false;comDia(host,'triagem')}
  if(c[0]==='marketing')comDia(host,'marketing');
  if(c[0]==='atendimento'){const q=e('div');host.append(q);import('./iris-vigia360.js?v=1').then(m=>{if(q.isConnected)m.quadroStatus({e,button,host:q})}).catch(()=>{})}
  if(c[0]==='imoveis'&&revPode('imoveis','Cadastrar imóvel'))destaque('Cadastrar imóvel','Escolha como quer colocar o imóvel no sistema.',[['+ Cadastrar com meus dados e fotos',()=>open('imoveis','Cadastrar imóvel'),'ok'],['Importar da construtora pelo link',()=>open('imoveis','Importar')],['Ver meus imóveis',()=>open('imoveis','Catálogo')]]);
  if(c[0]==='resultados'&&revPode('executivo',REL_DEMO_TAB)){const v=x=>()=>{relDemoVista=x;open('executivo',REL_DEMO_TAB)};destaque('Apresentar o sistema','Exemplo com 20 clientes fictícios, sempre atualizado. Não mistura com os clientes reais.',[['Painel completo de exemplo',v('Resumo'),'ok'],['Mapa gerencial',v('Mapa inteligente')],['Vendas realizadas',v('Vendas realizadas')],['Ranking de corretores',v('Ranking de corretores')],['Funil e conversões',v('Funil e conversões')]])}
  for(const id of areasDe(c)){const L=telasDe(id);cartao(areas[id][1],AREA_TXT[id]||'',()=>open(id,L[0]),L.map(t=>[rotuloTela(id,t),()=>open(id,t)]))}
  if(c[0]==='sistema'&&revAdmin())cartao('Outros sistemas','Abrem em outra janela.',()=>window.open('/marketplace360','_blank','noopener'),[['Marketplace 360',()=>window.open('/marketplace360','_blank','noopener')],['Marketplace 360 (demonstração)',()=>window.open('/marketplace360?demo','_blank','noopener')],...($('ci360CentralIaMenu')?[['Central IA',()=>$('ci360CentralIaMenu').click()]]:[])]);
 }else{
  $('titulo').textContent='Todas as centrais';$('descricao').textContent='Tudo o que o sistema tem, em um lugar só';$('breadcrumb').textContent='Início';
  comDia(host,'novidades',{irPara:irNovidade,abrir:novasAbrir});novasAbrir=false;
  if(temFunil())comDia(host,'meuDia',{distribuir:podeDist()?()=>{distAbrir=true;abrirCentral('atendimento')}:null});
  if(temFunil())comDia(host,'carteira',{empresa:EMPRESA,eu:''});
  const P=[['➕','Cadastrar imóvel',['imoveis','Cadastrar imóvel']],['🗂','Funil de clientes',[revPode('leads','Funil')?'leads':'comercial','Funil']],['💬','Conversas da Íris',['ia','Conversas']],['🗺','Mapa gerencial (exemplo)',['executivo',REL_DEMO_TAB],'Mapa inteligente'],['📈','Painel completo (exemplo)',['executivo',REL_DEMO_TAB],'Resumo'],['📊','Painel da empresa',['executivo','Resumo']]].filter(x=>revPode(...x[2]));
  if(P.length){const r=e('div','','cprincipais');for(const [ic,nome,tela,vista] of P){const b=button('',()=>{if(vista)relDemoVista=vista;open(...tela)}),i=e('span',ic);i.setAttribute('aria-hidden','true');b.append(i,e('b',nome));r.append(b)}if(lideraEquipe()){const b=button('',()=>abrirCentral('equipe')),i=e('span','👥');i.setAttribute('aria-hidden','true');b.append(i,e('b','Minha equipe'));r.append(b)}if(revPode('leads','Funil')||revPode('comercial','Funil')){const b=button('',()=>abrirCentral('resultados')),i=e('span','🧭');i.setAttribute('aria-hidden','true');b.append(i,e('b','Resultados e decisões'));r.append(b)}host.append(r)}
  {const q=e('div');host.append(q);import('./iris-vigia360.js?v=1').then(m=>{if(q.isConnected)m.quadroStatus({e,button,host:q})}).catch(()=>{})}
  const rec=lerMenu('recentes').slice(0,5);if(rec.length){const r=e('div','','crecentes');r.append(e('b','Usadas por último'));for(const [a,t] of rec)revLink(r,a,t,rotuloTela(a,t)+' · '+areas[a][1]);host.append(r)}
  for(const x of centraisVisiveis())cartao(x[1]+' '+x[2],x[3],()=>abrirCentral(x[0]),areasDe(x).map(id=>[areas[id][1],()=>open(id,telasDe(id)[0])]).concat(x[0]==='imoveis'&&revPode('imoveis','Cadastrar imóvel')?[['+ Cadastrar imóvel',()=>open('imoveis','Cadastrar imóvel')]]:x[0]==='resultados'&&revPode('executivo',REL_DEMO_TAB)?[['Mapa gerencial (exemplo)',()=>{relDemoVista='Mapa inteligente';open('executivo',REL_DEMO_TAB)}]]:[]));
 }
 if(c&&['resultados','marketing'].includes(c[0])){const x=e('details','','su-sec');x.append(e('summary',c[0]==='marketing'?'Ver tudo de Marketing':'Todos os relatórios'));g.style.padding='14px';x.append(g);host.append(x)}else host.append(g);
};
const renderV330=render;render=function(){const x=renderV330();try{navMarca()}catch{}return x};

init();
const lic008Fmt=x=>x?new Date(x).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const lic008Moeda=x=>Number(x||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
async function lic008Rpc(p_acao,p_email=null,p_nome=null,p_dias=7){
 const r=await db.rpc('ci360_lic008_contas',{p_acao,p_email,p_nome,p_dias});
 if(r.error)throw new Error(r.error.message);
 if(!Array.isArray(r.data))throw new Error('Resposta de licencas invalida.');
 return r.data;
}
async function lic008TelaContas(){
 if(!revAdmin())return aviso('Acesso exclusivo da administracao.');
 const atual=++seq;
 for(const id of ['submenus','indicadores','conteudo','aviso'])$(id).replaceChildren();
 $('titulo').textContent='Contas DEMO';$('breadcrumb').textContent='Planos e Licenças / Contas DEMO';
 $('descricao').textContent='Vincule usuários já cadastrados no Supabase Auth.';
 for(const t of revTabs('saas'))revLink($('submenus'),'saas',t);
 const p=panel('Cadastrar conta DEMO');
 const form=e('form'),grid=e('div','','grid');
 const nome=e('input');nome.required=true;nome.maxLength=100;nome.placeholder='Nome do interessado';
 const email=e('input');email.type='email';email.required=true;email.placeholder='E-mail cadastrado no Auth';
 const dias=e('input');dias.type='number';dias.min='1';dias.max='365';dias.value='7';dias.required=true;
 field(grid,'Nome do usuário',nome);field(grid,'E-mail existente',email);field(grid,'Validade (dias)',dias);
 const submit=e('button','Vincular conta DEMO','btn-ok');submit.type='submit';
 const msg=e('p','','muted');msg.setAttribute('role','status');
 form.append(grid,submit,msg);p.append(form,e('p','A senha existente é mantida. O prazo começa no primeiro acesso demonstrativo.','muted'));
 const lista=panel('Licenças demonstrativas');const busca=e('input');busca.placeholder='Pesquisar nome ou e-mail';busca.setAttribute('aria-label','Pesquisar contas DEMO');
 const filtro=select([['','Todos os status'],['Aguardando primeiro acesso','Aguardando acesso'],['Ativa','Ativa'],['Vencida','Vencida'],['Bloqueada','Bloqueada']]);
 filtro.setAttribute('aria-label','Status da licença');
 const filtros=e('div','','grid');filtros.append(busca,filtro);const tabela=e('div');lista.append(filtros,tabela);
 let rows=[];
 const vivo=()=>revAdmin()&&seq===atual&&p.isConnected;
 function desenhar(){
  if(!vivo())return;
  tabela.replaceChildren();$('indicadores').replaceChildren();
  metric('Contas DEMO',rows.length);metric('Ativas',rows.filter(x=>x.status==='Ativa').length);
  metric('Aguardando acesso',rows.filter(x=>x.status==='Aguardando primeiro acesso').length);
  metric('Vencidas / bloqueadas',rows.filter(x=>['Vencida','Bloqueada'].includes(x.status)).length);
  const q=busca.value.toLocaleLowerCase('pt-BR');
  revTabela(tabela,['Nome','E-mail','Tipo','Dias','Primeiro acesso','Vencimento','Status','Ações'],rows.filter(x=>(!filtro.value||x.status===filtro.value)&&[x.nome,x.email].join(' ').toLocaleLowerCase('pt-BR').includes(q)).map(x=>{
   const a=e('div','','actions');
   const prazo=e('input');prazo.type='number';prazo.min='1';prazo.max='365';prazo.value=String(x.validade_dias||7);prazo.style.width='80px';prazo.setAttribute('aria-label','Dias para renovar '+x.email);
   a.append(prazo,button('Renovar',()=>{if(prazo.reportValidity())acao('renovar',x.email,null,Number(prazo.value))},'sec'));
   if(x.status!=='Bloqueada')a.append(button('Bloquear',()=>acao('bloquear',x.email),'perigo'));
   a.append(button('Copiar link',async()=>{try{await navigator.clipboard.writeText('https://cedroipeimoveis.pages.dev/central-v48?demo=1');msg.textContent='Link de acesso copiado.'}catch{msg.textContent='https://cedroipeimoveis.pages.dev/central-v48?demo=1'}},'sec'));
   return [x.nome,x.email,'DEMO',x.validade_dias,lic008Fmt(x.primeiro_acesso_em),lic008Fmt(x.vencimento_em),x.status,a];
  }));
 }
 async function acao(a,mail,n=null,d=7){
  if(lic008Busy||!vivo())return;lic008Busy=true;submit.disabled=true;msg.textContent='Salvando...';
  try{rows=await lic008Rpc(a,mail,n,d);if(vivo()){msg.textContent='Alteração confirmada no banco.';desenhar();if(a==='vincular')form.reset()}}
  catch(err){if(vivo())msg.textContent=err.message}
  finally{lic008Busy=false;submit.disabled=false}
 }
 form.onsubmit=ev=>{ev.preventDefault();if(form.reportValidity())acao('vincular',email.value,nome.value.trim(),Number(dias.value))};
 busca.oninput=desenhar;filtro.onchange=desenhar;
 try{rows=await lic008Rpc('listar');desenhar()}catch(err){if(vivo())msg.textContent=err.message}
}

/* CI360_LIC010_ADMIN */
(function(){
'use strict';

function instalarContasDemo(){

    if(!revAdmin())return;

    const titulo=document.getElementById('titulo');
    const menu=document.getElementById('submenus');

    if(!titulo||!menu)return;

    const nome=titulo.textContent.trim();

    if(!/Gestão da Plataforma SaaS|Contas DEMO/i.test(nome)){
        return;
    }

    if(document.getElementById('lic010-contas-demo')){
        return;
    }

    const b=document.createElement('button');

    b.id='lic010-contas-demo';
    b.type='button';
    b.className='sec';
    b.textContent='Contas DEMO';
    b.style.cssText=
        'background:#198754;color:white;border:0;padding:12px 18px;border-radius:8px;cursor:pointer;font-weight:600';

    b.addEventListener('click',async()=>{

        if(!revAdmin())return;

        try{
            await lic008TelaContas();
        }catch(err){
            aviso('Contas DEMO: '+err.message);
        }
    });

    menu.append(b);
}

let timer;

function iniciar(){

    instalarContasDemo();

    new MutationObserver(()=>{
        clearTimeout(timer);
        timer=setTimeout(instalarContasDemo,150);
    }).observe(document.body,{
        childList:true,
        subtree:true
    });
}

if(document.readyState==='loading'){
    document.addEventListener(
        'DOMContentLoaded',iniciar,{once:true}
    );
}else{
    iniciar();
}

})();
/* FIM CI360_LIC010_ADMIN */
