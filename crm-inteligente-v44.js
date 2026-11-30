import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const $=id=>document.getElementById(id);
const cfg=window.CONFIG||{};
const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const dia=86400000;
let leads=[],avisos=[],db=null,generation=0;
const date=s=>s?new Date(s).toLocaleString('pt-BR'):'Nao confirmado';
const dias=s=>s&&Number.isFinite(Date.parse(s))?Math.max(0,Math.floor((Date.now()-Date.parse(s))/dia))+' dia(s)':'Nao confirmado';

function add(parent,tag,text,cls){
 const x=document.createElement(tag);
 x.textContent=String(text??'');
 if(cls)x.className=cls;
 parent.append(x);return x;
}

function field(parent,label,value,cls='campo'){
 const x=add(parent,'div','',cls);
 add(x,'small',label);add(x,'strong',value);return x;
}

function campanha(l){
 if(l.bloqueado)return 'Bloqueada ou sem autorizacao';
 if(l.interesses.length>1)return 'Confirmar interesse prioritario';
 return ({
 Lancamentos:'Apresentar lancamentos',
 Usados:'Ofertas de usados',
 Locacao:'Ofertas de locacao',
 Prontos:'Imoveis prontos',
 'Venda propria':'Captacao de imovel',
 Investimento:'Oportunidades de investimento'
 })[l.interesses[0]]||'Qualificar necessidade';
}

async function api(id){
 const {data}=await db.auth.getSession();
 if(!data.session)throw Error('Login necessario');
 const res=await fetch('/api/crm-inteligente-v44'+(id?'?id='+encodeURIComponent(id):''),{
 headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'
 });
 const j=await res.json();
 if(!res.ok)throw Error(j.erro||'Consulta indisponivel');
 return j;
}

function render(){
 const period=Number($('periodo').value);
 const base=leads.filter(l=>!period||Date.parse(l.criado_em)>=Date.now()-period*dia);
 const sem=base.filter(l=>!l.atribuido_a).length;
 const inter=base.filter(l=>l.ultima_interacao).length;
 const hot=base.filter(l=>l.temperatura==='Quente');
 const agendaOk=base.every(l=>l.visitas!==null)&&!avisos.some(x=>x.includes('ci360_agendamentos'));
 const visitas=base.flatMap(l=>(l.visitas||[]).map(v=>({...v,cliente:l.nome})));
 const k=$('kpis');k.replaceChildren();

 for(const [t,v] of [
 ['Leads na carteira',base.length],
 ['Interacao registrada',inter],
 ['Sem interacao identificada',base.length-inter],
 ['Sem responsavel',sem],
 ['Quentes',hot.length],
 ['Mornos',base.filter(l=>l.temperatura==='Morno').length],
 ['Frios',base.filter(l=>l.temperatura==='Frio').length],
 ['Nao classificados',base.filter(l=>l.temperatura==='Nao classificado').length],
 ['Visitas registradas',agendaOk?visitas.length:'Indisponivel'],
 ['Visitas realizadas',agendaOk?visitas.filter(v=>/^(realizada|realizado|concluida|concluido)$/.test(norm(v.status))).length:'Indisponivel'],
 ['Negocios confirmados','Integracao pendente'],
 ['Conversao comercial','Dados insuficientes']
 ])field(k,t,v,'kpi');

 const a=$('alertas');a.replaceChildren();
 add(a,'h3',sem?'Atencao: existem leads sem responsavel':'Distribuicao: sem pendencias identificadas',sem?'alert':'ok');
 add(a,'p','Leads quentes sem responsavel: '+hot.filter(l=>!l.atribuido_a).length);
 add(a,'p','Mais de 72h desde a ultima interacao registrada: '+base.filter(l=>l.ultima_interacao&&Date.now()-Date.parse(l.ultima_interacao)>3*dia).length);
 add(a,'p','Cobertura de interacoes registradas: '+(base.length?Math.round(inter/base.length*100)+'%':'Nao aplicavel'));
 add(a,'p','Nota geral: dados insuficientes para avaliar metas e fechamentos.','note');
 for(const v of avisos)add(a,'p',v,'note');

 const lista=$('lista');lista.replaceChildren();
 const q=norm($('busca').value);
 const temp=$('temp').value;
 const tipo=$('interesse').value;
 const corretor=$('corretor').value;

 const filtered=base.filter(l=>
 norm([l.nome,l.telefone,l.corretor,l.empreendimento].join(' ')).includes(q)&&
 (!temp||temp===l.temperatura)&&
 (!corretor||corretor===l.corretor)&&
 (!tipo||l.interesses.includes(tipo)||(tipo==='A classificar'&&!l.interesses.length))
 );

 const peso={Quente:3,Morno:2,Frio:1};
 filtered.sort((a,b)=>(peso[b.temperatura]||0)-(peso[a.temperatura]||0));

 for(const l of filtered){
  const c=add(lista,'article','','card '+l.temperatura);
  add(c,'h3',l.nome||'Sem nome');
  field(c,'Temperatura sugerida',l.temperatura);
  field(c,'Interesse',l.interesses.join(' / ')||'A classificar');
  field(c,'Status CRM',l.status);
  field(c,'Corretor',l.corretor);
  field(c,'Cadastro',dias(l.criado_em));
  field(c,'Sem interacao registrada desde',dias(l.ultima_interacao));
  field(c,'Visitas',l.visitas===null?'Indisponivel':l.visitas.length);
  field(c,'Registros de envio de teste',l.envios===null?'Indisponivel':l.envios.length);
  field(c,'Campanha sugerida',campanha(l));
  const b=add(c,'button','Abrir ficha inteligente');
  b.onclick=()=>detail(l);
 }
 if(!filtered.length)add(lista,'p','Nenhum lead encontrado');

 const v=$('visitas');v.replaceChildren();
 if(!agendaOk)add(v,'p','Consulta de visitas indisponivel');
 else if(!visitas.length)add(v,'p','Nenhuma visita registrada para esta carteira');
 else for(const x of visitas.sort((a,b)=>Date.parse(a.inicio)-Date.parse(b.inicio))){
  field(v,x.cliente+' - '+x.titulo,[date(x.inicio),x.status,x.corretor].join(' | '));
 }

 const eq=$('equipe');eq.replaceChildren();
 for(const n of [...new Set(base.map(l=>l.corretor))]){
  const x=base.filter(l=>l.corretor===n);
  const c=add(eq,'div','','kpi');
  add(c,'h3',n);
  field(c,'Leads atribuidos',x.length);
  field(c,'Quentes na carteira',x.filter(l=>l.temperatura==='Quente').length);
  field(c,'Leads com interacao registrada',x.filter(l=>l.ultima_interacao).length);
  field(c,'Fechamentos atribuidos','Nao integrado');
 }
}

async function detail(l){
 const g=generation;
 $('nome').textContent=l.nome;
 const f=$('ficha');f.replaceChildren();
 for(const [k,v] of [
 ['Telefone',l.telefone],['Origem',l.origem],['Campanha de origem',l.utm_campaign||'Nao informada'],
 ['Empreendimento',l.empreendimento||'Nao identificado'],
 ['Corretor responsavel',l.corretor],['Data de cadastro',date(l.criado_em)],
 ['Ultima interacao',date(l.ultima_interacao)],
 ['Ultima resposta IA',date(l.ultima_resposta_ia)],
 ['Temperatura',l.temperatura],['Motivo',l.motivo],
 ['Fonte do interesse',l.fonte_interesse],
 ['Campanha sugerida',campanha(l)],
 ['Consentimento',l.consentimento?'Registrado':'Nao registrado']
 ])field(f,k,v);
 for(const v of l.visitas||[])field(f,'Visita: '+v.titulo,date(v.inicio)+' | '+v.status+' | '+v.corretor);
 for(const e of l.envios||[])field(f,'Registro de envio',date(e.data)+' | '+e.estado);
 const h=$('historico');h.replaceChildren();
 add(h,'p','Consultando memoria...');
 if(!$('detalhe').open)$('detalhe').showModal();
 try{
  const r=await api(l.id);
  if(g!==generation||!$('detalhe').open)return;
  h.replaceChildren();
  add(h,'p','Memoria IA: nao comprova entrega pelo WhatsApp.','note');
  if(r.aviso)add(h,'p',r.aviso);
  for(const m of r.historico||[])add(h,'div',date(m.data)+' | '+m.papel+'\n'+m.texto,'msg');
  if(!r.historico?.length)add(h,'p','Sem memoria encontrada nesta sessao.');
 }catch(e){if(g===generation)h.textContent=e.message}
}

function clear(){
 generation++;
 leads=[];avisos=[];
 $('painel').hidden=true;
 $('login').hidden=false;
 $('sair').hidden=true;
 if($('detalhe').open)$('detalhe').close();
 for(const id of ['lista','kpis','ficha','historico','equipe','visitas','alertas'])$(id).replaceChildren();
}

async function load(){
 const g=++generation;
 $('status').textContent='Consultando CRM...';
 try{
  const data=await api();
  if(g!==generation)return;
  leads=data.leads;avisos=data.avisos||[];
  const previous=$('corretor').value;
  $('corretor').replaceChildren(new Option('Todos os corretores',''));
  for(const n of [...new Set(leads.map(l=>l.corretor))].sort())$('corretor').add(new Option(n,n));
  $('corretor').value=previous;
  if($('corretor').selectedIndex<0)$('corretor').value='';
  $('login').hidden=true;$('painel').hidden=false;$('sair').hidden=false;
  render();
  $('status').textContent='V44 | Atualizado: '+new Date().toLocaleString('pt-BR');
 }catch(e){
  if(g!==generation)return;
  clear();$('status').textContent=e.message;
 }
}

if(!cfg.supabaseUrl||!cfg.supabaseAnonKey){
 $('status').textContent='Configuracao de acesso indisponivel';
 $('entrar').querySelector('button').disabled=true;
}else{
 db=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
 $('entrar').onsubmit=async e=>{
  e.preventDefault();
  const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('senha').value});
  $('senha').value='';
  if(error){$('status').textContent='Falha de autenticacao';return}
  load();
 };
 $('sair').onclick=async()=>{clear();await db.auth.signOut();$('status').textContent='Sessao encerrada'};
 $('atualizar').onclick=load;
 $('fechar').onclick=()=>$('detalhe').close();
 for(const id of ['periodo','temp','interesse','corretor'])$(id).onchange=render;
 $('busca').oninput=render;
 db.auth.getSession().then(({data})=>{if(data.session)load()});
 db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clear()});
}