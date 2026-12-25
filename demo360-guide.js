(function(){
'use strict';

if(window.CI360_GUIDE_REV006)return;
window.CI360_GUIDE_REV006=true;

const normalize=s=>String(s||'')
.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
.toLowerCase().trim();

const guides=[
{
name:'Painel Geral',
match:/painel geral|visao geral|inteligencia gerencial|executivo|mapa inteligente/,
steps:[
['Empresa','Confira a empresa selecionada. Os dados devem pertencer somente a sua operacao.'],
['Período','Escolha o periodo que deseja analisar.'],
['Regional','Filtre os resultados por regiao.'],
['Filial','Compare o desempenho das filiais.'],
['Mapa inteligente','Consulte a distribuicao geografica das oportunidades e vendas.'],
['VGV','Analise o valor geral de vendas.'],
['Ranking','Identifique os melhores resultados comerciais.'],
['Vendas realizadas','Consulte os detalhes das negociacoes concluidas.'],
['Minha operação','Utilize os dados reais autorizados da empresa.']
]},
{
name:'Marketing',
match:/marketing|campanha|anuncio/,
steps:[
['Criar campanha','Inicie uma campanha pela tela oficial.'],
['Empreendimento','Selecione o empreendimento correto.'],
['CEP','Confira o preenchimento automatico do endereco.'],
['Orçamento','Defina o investimento autorizado.'],
['Objetivo','Escolha o resultado esperado da campanha.'],
['Aprovação','Revise todas as informacoes antes de publicar.']
]},
{
name:'Atendimento',
match:/atendimento|conversa|whatsapp/,
steps:[
['Cliente','Identifique o cliente e seu historico.'],
['Atendimento','Confira as mensagens e a qualificacao.'],
['Assumir','Assuma a conversa quando necessario.'],
['Transferir','Transfira somente para um responsavel autorizado.'],
['Próximo contato','Registre o acompanhamento necessario.']
]},
{
name:'Leads',
match:/lead|captacao|distribuicao/,
steps:[
['Origem','Identifique o canal de entrada.'],
['Cliente','Confira os dados do contato.'],
['Responsável','Verifique o corretor responsavel.'],
['Status','Acompanhe a situacao comercial.'],
['Próximo contato','Planeje o retorno ao cliente.']
]},
{
name:'Funil',
match:/funil|kanban/,
steps:[
['Novo','Identifique os novos contatos.'],
['Qualificando','Confira o perfil e as necessidades.'],
['Agendado','Acompanhe os compromissos.'],
['Proposta','Analise as negociacoes.'],
['Fechado','Confira as vendas concluidas.']
]},
{
name:'Imóveis',
match:/imoveis|empreendimentos|catalogo/,
steps:[
['Cadastrar','Inicie o cadastro do imovel.'],
['Categoria','Escolha novo, usado ou locacao.'],
['Endereço','Informe a localizacao correta.'],
['Preço','Confira o valor autorizado.'],
['Fotos','Utilize imagens correspondentes ao imovel.'],
['Aprovar','Revise os dados antes da liberacao.']
]},
{
name:'Agenda',
match:/agenda|visita/,
steps:[
['Cliente','Selecione o cliente correto.'],
['Data','Escolha a data do compromisso.'],
['Horário','Confira a disponibilidade.'],
['Responsável','Identifique quem realizara o atendimento.'],
['Agendar','Revise os dados antes de confirmar.']
]},
{
name:'Financeiro',
match:/financeiro|simulacao|financiamento/,
steps:[
['Renda','Confira a renda familiar.'],
['Entrada','Informe os recursos disponiveis.'],
['FGTS','Verifique o saldo elegivel.'],
['Prazo','Compare os prazos de financiamento.'],
['Parcela','Analise o comprometimento de renda.']
]},
{
name:'Equipes',
match:/equipe|corretores|usuarios/,
steps:[
['Cadastrar','Identifique o profissional.'],
['Cargo','Defina a funcao correta.'],
['Gerência','Vincule a hierarquia autorizada.'],
['Permissões','Confira o nivel de acesso.'],
['Ativo','Verifique a disponibilidade operacional.']
]},
{
name:'Licenças',
match:/licenca|assinatura/,
steps:[
['Empresa','Identifique a empresa contratante.'],
['Plano','Confira os recursos autorizados.'],
['Validade','Verifique o periodo de acesso.'],
['Demonstração','Utilize somente dados ficticios no modo demonstrativo.']
]},
{
name:'Configurações',
match:/configuracao|integracao|permissao/,
steps:[
['Empresa','Confira o ambiente selecionado.'],
['Permissões','Respeite os acessos autorizados.'],
['Integração','Confira o estado da conexao.'],
['Salvar','Revise antes de confirmar qualquer alteracao.']
]},
{
name:'Fábrica',
match:/fabrica|video|geracao/,
steps:[
['Empreendimento','Selecione o empreendimento correto.'],
['Geração','Acompanhe a fila de producao.'],
['Pendentes','Confira os trabalhos aguardando processamento.'],
['Falhas','Identifique os erros de geracao.'],
['Aprovar','Revise o video antes de liberar.']
]},
{
name:'Redes sociais',
match:/rede social|redes sociais|publicacao|organico/,
steps:[
['Conta','Confira a conta da empresa.'],
['Publicação','Selecione o conteudo aprovado.'],
['Agendamento','Confira a data e o horario.'],
['Indicadores','Analise alcance e interacoes.']
]},
{
name:'Biblioteca Universal',
match:/biblioteca|importacao/,
steps:[
['Categoria','Classifique corretamente as imagens.'],
['Importar','Utilize o importador oficial.'],
['Imagens','Confira a qualidade e a pertinencia.'],
['Validar','Verifique a integridade e duplicidades.']
]},
{
name:'Gestão gerencial',
match:/diretoria|superintendencia|gerencia|ranking/,
steps:[
['Período','Selecione o intervalo da analise.'],
['Regional','Compare as regioes.'],
['Filial','Identifique os resultados por unidade.'],
['VGV','Analise os resultados financeiros.'],
['Ranking','Compare o desempenho comercial.']
]},
{
name:'Relatórios',
match:/relatorio|exportacao/,
steps:[
['Período','Defina o intervalo do relatorio.'],
['Filtros','Selecione os criterios da analise.'],
['Indicadores','Confira os resultados apresentados.'],
['Exportar','Exporte somente informacoes autorizadas.']
]}
];

let session=null;
let timer=null;

function context(){
const title=document.getElementById('titulo');
const sub=document.querySelector('#submenus .active');
return normalize((title?.textContent||'')+' '+(sub?.textContent||''));
}

function currentGuide(){
const c=context();
return guides.find(g=>g.match.test(c));
}

function visible(el){
return el.getClientRects().length>0;
}

function findTarget(label){
const root=document.getElementById('conteudo');
if(!root)return null;

const q=normalize(label);

const nodes=[...root.querySelectorAll(
'label,button,a,h2,h3,h4,strong,th,summary'
)].filter(el=>
visible(el)&&
!el.closest('#ci360-guide-bar')&&
!el.closest('[role="dialog"],dialog')&&
!el.closest('[id^="demo360"]')
);

return nodes.find(el=>normalize(el.textContent)===q)||
nodes.find(el=>
normalize(el.textContent).length<100&&
normalize(el.textContent).includes(q)
)||null;
}

function close(){
if(!session)return;
session.target?.classList.remove('ci360-guide-highlight');
session.bar.remove();
session=null;
}

function render(){
if(!session)return;

if(session.context!==context()){
close();
return;
}

session.target?.classList.remove('ci360-guide-highlight');

const step=session.steps[session.index];
const target=findTarget(step[0]);

session.target=target;
session.bar.querySelector('.ci360-guide-title').textContent=
session.name+' - '+(session.index+1)+'/'+session.steps.length;

session.bar.querySelector('.ci360-guide-label').textContent=step[0];
session.bar.querySelector('.ci360-guide-text').textContent=step[1];

if(target){
target.classList.add('ci360-guide-highlight');
target.scrollIntoView({behavior:'smooth',block:'center'});
}

session.bar.querySelector('[data-guide="back"]').disabled=
session.index===0;

session.bar.querySelector('[data-guide="next"]').textContent=
session.index===session.steps.length-1?'Finalizar':'Proximo';
}

function start(){
close();

const g=currentGuide();
if(!g)return;

const steps=g.steps.filter(s=>findTarget(s[0]));

if(!steps.length){
alert('Nenhum controle deste roteiro foi localizado nesta tela.');
return;
}

const bar=document.createElement('section');
bar.id='ci360-guide-bar';

bar.innerHTML=`
<div class="ci360-guide-title"></div>
<strong class="ci360-guide-label"></strong>
<p class="ci360-guide-text"></p>
<div class="ci360-guide-controls">
<button type="button" data-guide="back">Anterior</button>
<button type="button" data-guide="next">Proximo</button>
<button type="button" data-guide="reset">Reiniciar</button>
<button type="button" data-guide="close">Fechar</button>
</div>`;

document.body.append(bar);

session={
name:g.name,
steps,
index:0,
bar,
context:context(),
target:null
};

bar.addEventListener('click',ev=>{
const action=ev.target.dataset.guide;
if(!action||!session)return;

if(action==='close'){close();return;}
if(action==='reset')session.index=0;
if(action==='back')session.index=Math.max(0,session.index-1);

if(action==='next'){
if(session.index>=session.steps.length-1){
close();
return;
}
session.index++;
}
render();
});

render();
}

function install(){
if(session&&session.context!==context())close();

const title=document.getElementById('titulo');
if(!title)return;

const g=currentGuide();
let btn=document.getElementById('ci360-guide-start');

if(!g){
btn?.remove();
return;
}

if(!btn){
btn=document.createElement('button');
btn.id='ci360-guide-start';
btn.type='button';
btn.textContent='? Guia da tela';
btn.addEventListener('click',start);
title.insertAdjacentElement('afterend',btn);
}
}

const style=document.createElement('style');

style.textContent=`
#ci360-guide-start{
background:#17664d;color:#fff;border:0;
border-radius:8px;padding:9px 14px;
margin:8px;cursor:pointer;font-weight:600
}
#ci360-guide-bar{
position:fixed;bottom:20px;right:20px;
width:min(420px,calc(100vw - 40px));
box-sizing:border-box;padding:20px;
background:#fff;color:#17352c;
border:2px solid #198754;border-radius:14px;
box-shadow:0 8px 32px #0003;z-index:2147483000
}
.ci360-guide-title{
font-weight:700;margin-bottom:12px;color:#17664d
}
.ci360-guide-text{line-height:1.5}
.ci360-guide-controls{
display:flex;gap:7px;flex-wrap:wrap
}
.ci360-guide-controls button{
padding:8px 10px;border:1px solid #17664d;
border-radius:6px;background:#fff;
color:#17664d;cursor:pointer
}
.ci360-guide-controls button:disabled{opacity:.4}
.ci360-guide-highlight{
outline:3px solid #16a34a!important;
outline-offset:4px!important;
box-shadow:0 0 0 6px #16a34a22!important
}`;

document.head.append(style);

document.addEventListener('keydown',ev=>{
if(ev.key==='Escape')close();
});

function boot(){
install();

new MutationObserver(()=>{
clearTimeout(timer);
timer=setTimeout(install,200);
}).observe(document.body,{
childList:true,subtree:true
});
}

if(document.readyState==='loading'){
document.addEventListener('DOMContentLoaded',boot,{once:true});
}else{
boot();
}

})();