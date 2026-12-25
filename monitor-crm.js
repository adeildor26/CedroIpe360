import{createClient}from'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const $=id=>document.getElementById(id);
const db=createClient(window.CONFIG.supabaseUrl,window.CONFIG.supabaseAnonKey);
let leads=[],id='',busy=false,ver=0;
const status=t=>$('status').textContent=t;

function clear(){
 ver++;id='';leads=[];
 $('lista').replaceChildren();
 $('chat').replaceChildren();
 $('ficha').textContent='';
 $('nome').textContent='Selecione um lead';
 $('kpi').textContent='';
 $('busca').value='';
 $('tenant').replaceChildren();
 $('painel').hidden=true;
 $('login').hidden=false;
}
async function api(p={}){
 const {data}=await db.auth.getSession();
 if(!data.session)throw Error('Entre com seu login administrativo');
 const r=await fetch('/api/monitor-crm?'+new URLSearchParams(p),{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'});
 const j=await r.json();
 if(!r.ok){
  if([401,403].includes(r.status))clear();
  throw Error(j.erro||'Consulta indisponivel');
 }
 return j;
}
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
// CI360_V43
const campanhas={
 'Locacao':'Ofertas de locacao',
 'Usados':'Imoveis usados disponiveis',
 'Lancamentos':'Novos empreendimentos',
 'Prontos':'Imoveis prontos para morar',
 'Venda propria':'Captacao de imovel',
 'Investimento':'Oportunidades de investimento',
 'Compra a qualificar':'Qualificacao de compra'
};

const dias=v=>{
 const t=Date.parse(v||'');
 return Number.isFinite(t)?Math.max(0,Math.floor((Date.now()-t)/86400000)):null;
};
const tempo=v=>dias(v)===null?'Nao confirmado':dias(v)+' dia(s)';
const textoData=v=>v?new Date(v).toLocaleString('pt-BR'):'Nao confirmado';

function recomendacao(l){
 if(l.campanha_bloqueada)return 'Nao recomendar envio';
 if((l.interesses||[]).length>1)return 'Confirmar interesse prioritario';
 return campanhas[l.interesses?.[0]]||'Qualificar necessidade do cliente';
}

function contato(l){
 if(l.ultima_interacao)return 'Interacao registrada';
 if(l.ultima_resposta_ia)return 'Resposta IA registrada';
 return 'Sem interacao identificada';
}

function campo(parent,k,v){
 const e=document.createElement('div');
 e.className='ci43campo';
 const s=document.createElement('small');
 s.textContent=k;
 const b=document.createElement('strong');
 b.textContent=v;
 e.append(s,b);
 parent.append(e);
}

function render(){
 const list=$('lista');
 list.classList.add('ci43galeria');

 let filtro=$('ci43filtro');
 if(!filtro){
  filtro=document.createElement('select');
  filtro.id='ci43filtro';
  filtro.replaceChildren(...[
   'Todos os interesses','Lancamentos','Usados','Locacao','Prontos',
   'Venda propria','Investimento','Compra a qualificar','A classificar'
  ].map(t=>new Option(t,t)));
  filtro.onchange=render;
  list.before(filtro);
 }

 $('kpi').replaceChildren();
 campo($('kpi'),'Total de leads',String(leads.length));
 campo($('kpi'),'Com consentimento',String(leads.filter(l=>l.consentimento===true).length));
 campo($('kpi'),'Sem responsavel',String(leads.filter(l=>!l.atribuido_a).length));
 campo($('kpi'),'Com interacao registrada',String(leads.filter(l=>l.ultima_interacao).length));
 campo($('kpi'),'Sem interacao identificada',String(leads.filter(l=>!l.ultima_interacao).length));

 for(const tipo of ['Lancamentos','Usados','Locacao','Prontos','Venda propria','Investimento']){
  campo($('kpi'),tipo,String(leads.filter(l=>(l.interesses||[]).includes(tipo)).length));
 }

 list.replaceChildren();

 const term=norm($('busca').value);
 const f=filtro.value;

 const rows=leads.filter(l=>{
  const match=norm(l.nome+' '+l.telefone+' '+(l.empreendimento||'')).includes(term);
  const i=l.interesses||[];
  return match&&(f==='Todos os interesses'||i.includes(f)||(f==='A classificar'&&!i.length));
 });

 for(const l of rows){
  const card=document.createElement('article');
  card.className='ci43card'+(id===l.id?' selecionado':'');

  const h=document.createElement('h3');
  h.textContent=l.nome||'Sem nome';
  card.append(h);

  campo(card,'Telefone',l.telefone||'-');
  campo(card,'Etapa',l.status||'Nao definida');
  campo(card,'Interesse sugerido',(l.interesses||[]).join(' / ')||'A classificar');
  campo(card,'Tempo de cadastro',tempo(l.criado_em));
  campo(card,'Sem interacao',tempo(l.ultima_interacao));
  campo(card,'Situacao',contato(l));
  campo(card,'Responsavel',l.atribuido_a?'Atribuido':'Sem responsavel');
  campo(card,'Consentimento',l.consentimento===true?'Registrado':'Nao registrado');
  campo(card,'Campanha sugerida',recomendacao(l));

  const b=document.createElement('button');
  b.textContent='Abrir painel do lead';
  b.onclick=async()=>{
   id=l.id;
   ver++;
   $('chat').replaceChildren();
   render();
   await history();
   if(id===l.id)$('nome').scrollIntoView({behavior:'smooth',block:'start'});
  };
  card.append(b);
  list.append(card);
 }
 if(!rows.length)list.textContent='Nenhum lead encontrado.';
}

function fichaInteligente(l){
 const e=$('ficha');
 e.replaceChildren();
 campo(e,'Origem',l.origem||'Nao informada');
 campo(e,'Empreendimento',l.empreendimento||'Nao identificado');
 campo(e,'Cadastro',textoData(l.criado_em));
 campo(e,'Ultima interacao registrada',textoData(l.ultima_interacao));
 campo(e,'Ultima resposta IA registrada',textoData(l.ultima_resposta_ia));
 campo(e,'Interesses sugeridos',(l.interesses||[]).join(' / ')||'A classificar');
 campo(e,'Fonte da classificacao',l.origem_classificacao||'Nao confirmada');
 campo(e,'Campanha recomendada',recomendacao(l));
 campo(e,'Consentimento',l.consentimento===true?'Registrado':'Nao registrado');

 const nota=document.createElement('p');
 nota.textContent='Classificacao preliminar. Confirmar interesse, ofertas e elegibilidade antes de aprovar qualquer campanha. Entrega e historico completo de envios ainda nao confirmados.';
 e.append(nota);
}

async function history(){
 const v=ver;
 await historyOriginal();
 if(v!==ver)return;
 const l=leads.find(x=>x.id===id);
 if(l&&!$('painel').hidden)fichaInteligente(l);
}
async function historyOriginal(){
 const v=ver,l=leads.find(x=>x.id===id);
 if(!l)return;
 $('nome').textContent=l.nome;
 $('ficha').textContent=(l.consentimento?'Consentimento registrado':'Sem consentimento')+' | '+(l.atribuido_a?'Responsavel atribuido':'Sem responsavel');
 try{
  const j=await api({tenant:$('tenant').value,lead:id});
  if(v!==ver)return;
  $('chat').replaceChildren();
  for(const m of j.historico){
   const e=document.createElement('div'),s=document.createElement('small');
   e.className='msg '+(m.papel==='IA'?'ia':'');
   s.textContent=m.papel+' | '+new Date(m.data).toLocaleString('pt-BR');
   e.append(s,document.createTextNode(m.texto));
   $('chat').append(e);
  }
  if(!j.historico.length)$('chat').textContent='Nenhuma conversa registrada.';
 }catch(e){if(v===ver)$('chat').textContent=e.message}
}
async function refresh(){
 if(busy||$('painel').hidden)return;
 busy=true;const v=ver;
 try{
  const j=await api({tenant:$('tenant').value});
  if(v!==ver)return;
  leads=j.leads;render();
  status('Atualizado: '+new Date().toLocaleTimeString('pt-BR'));
  if(id)await history();
 }catch(e){status(e.message);$('chat').replaceChildren()}
 finally{busy=false}
}
async function entrar(){
 const v=++ver;
 try{
  const j=await api();
  if(v!==ver)return;
  $('tenant').replaceChildren(...j.tenants.map((t,i)=>new Option('Imobiliaria '+(i+1),t)));
  $('login').hidden=true;
  $('painel').hidden=false;
  await refresh();
 }catch(e){clear();status(e.message)}
}
$('form').onsubmit=async e=>{
 e.preventDefault();
 const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('senha').value});
 $('senha').value='';
 if(error){status('Login nao autorizado. Confira seus dados.');return}
 await entrar();
};
$('sair').onclick=async()=>{clear();await db.auth.signOut();status('Sessao encerrada')};
$('busca').oninput=render;
$('atualizar').onclick=refresh;
$('tenant').onchange=()=>{
 ver++;id='';leads=[];render();
 $('chat').replaceChildren();
 $('ficha').textContent='';
 $('nome').textContent='Selecione um lead';
 refresh();
};
db.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'){clear();status('Sessao encerrada')}});
entrar();
setInterval(()=>{if(!document.hidden)refresh()},45000);