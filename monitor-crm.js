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
function render(){
 $('kpi').textContent=leads.length+' leads | '+leads.filter(x=>x.consentimento===true).length+' com consentimento | '+leads.filter(x=>!x.atribuido_a).length+' sem responsavel';
 $('lista').replaceChildren();
 for(const l of leads.filter(x=>norm(x.nome+' '+x.telefone).includes(norm($('busca').value)))){
  const b=document.createElement('button');
  b.textContent=l.nome+' | '+l.telefone+' | '+(l.status||'');
  b.onclick=()=>{id=l.id;ver++;$('chat').replaceChildren();history()};
  $('lista').append(b);
 }
 if(!$('lista').children.length)$('lista').textContent='Nenhum lead localizado';
}
async function history(){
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
setInterval(()=>{if(!document.hidden)refresh()},15000);