(()=>{
'use strict';

if(window.__DEMO360_TRAINING)return;
window.__DEMO360_TRAINING=true;

const rules={
 imovel_id:['','Selecione o empreendimento. O sistema recupera os dados cadastrados.'],
 empreendimento:['','Escolha o empreendimento que deseja anunciar.'],
 nome:['Campanha Itaquera - DEMO','Nome sugerido para identificar a campanha.'],
 cep:['00000-000','O CEP vem do cadastro ou da consulta pelo endereco. Este valor e apenas ilustrativo.'],
 endereco:['Rua Demonstrativa, 100','Endereco recuperado automaticamente do cadastro.'],
 bairro:['Itaquera','Bairro recuperado do empreendimento.'],
 cidade:['Sao Paulo','Cidade recuperada do cadastro ou CEP.'],
 uf:['SP','Estado preenchido automaticamente.'],
 raio:['5','Raio sugerido de cinco quilometros.'],
 raio_km:['5','Raio sugerido de cinco quilometros.'],
 google:['true','Seleciona o Google Ads.'],
 facebook:['true','Seleciona anuncios no Facebook.'],
 instagram:['true','Seleciona anuncios no Instagram.'],
 objetivo:['formulario','Define o objetivo da campanha.'],
 orcamento_google_diario:['20','Exemplo de investimento diario no Google.'],
 limite_google_mensal:['600','Limite mensal demonstrativo do Google.'],
 orcamento_meta_diario:['10','Exemplo de investimento diario na Meta.'],
 limite_meta_mensal:['300','Limite mensal demonstrativo da Meta.'],
 cpc_planejado:['3','Custo por clique planejado.'],
 revisao_sem_conversao:['20','Limite de revisao sem conversao.'],
 palavras_chave:['Apartamentos em Itaquera','Sugestao de termos relacionados ao empreendimento.'],
 palavras_negativas:['aluguel, temporada','Exemplo de pesquisas que devem ser excluidas.'],
 whatsapp:['(11) 00000-0000','Na operacao real, utilize o contato autorizado da empresa.'],
 data_inicio:['','Data inicial da campanha.'],
 data_fim:['','Data final ou revisao da campanha.'],
 categoria:['','Categoria recuperada do cadastro.'],
 plataforma:['','Selecione a plataforma de anuncios.'],
 destino:['','Canal autorizado para receber os leads.']
};

let state=null;

const el=(tag,text)=>{
 const n=document.createElement(tag);
 if(text)n.textContent=text;
 return n;
};

const norm=s=>(s||'').normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'')
 .toLowerCase().trim();

function button(text,fn){
 const b=el('button',text);
 b.type='button';
 b.style.cssText='padding:10px 15px;margin:4px;border:0;'+
 'border-radius:7px;background:#176b50;color:white;cursor:pointer';
 b.onclick=fn;
 return b;
}

function label(input){
 return input.labels?.[0]?.querySelector('span')?.textContent ||
 input.labels?.[0]?.textContent ||
 input.getAttribute('aria-label') ||
 input.name || input.id || input.placeholder || 'Campo';
}

function identify(input){
 const raw=norm(input.name||input.id);
 if(rules[raw])return raw;

 const l=norm(label(input));

 const aliases=[
 [/empreendimento/,'imovel_id'],
 [/cep/,'cep'],
 [/endereco/,'endereco'],
 [/bairro/,'bairro'],
 [/cidade/,'cidade'],
 [/estado|^uf$/,'uf'],
 [/raio/,'raio'],
 [/orcamento.*google|google.*diario/,'orcamento_google_diario'],
 [/limite.*google|google.*mensal/,'limite_google_mensal'],
 [/orcamento.*meta|meta.*diario/,'orcamento_meta_diario'],
 [/limite.*meta|meta.*mensal/,'limite_meta_mensal'],
 [/palavras.*negativas/,'palavras_negativas'],
 [/palavras.*chave/,'palavras_chave'],
 [/data.*inicio|data inicial/,'data_inicio'],
 [/data.*fim|data final/,'data_fim'],
 [/nome.*campanha/,'nome'],
 [/objetivo/,'objetivo'],
 [/whatsapp/,'whatsapp'],
 [/categoria/,'categoria'],
 [/plataforma/,'plataforma']
 ];

 return aliases.find(a=>a[0].test(l))?.[1]||raw;
}

function example(input,key){
 const rule=rules[key];

 if(input.type==='checkbox'||input.type==='radio'){
  return 'Marcado';
 }

 if(input.tagName==='SELECT'){
  const options=Array.from(input.options)
   .filter(o=>!o.disabled&&o.value);

  const selected=options.find(o=>o.value===rule?.[0]) ||
   options.find(o=>o.value===input.value) ||
   options[0];

  return selected?.textContent||'Nenhuma opcao disponivel';
 }

 if(input.type==='date'){
  const d=new Date();
  if(key==='data_fim')d.setDate(d.getDate()+6);
  return d.toISOString().slice(0,10);
 }

 if(rule?.[0])return rule[0];

 if(input.type==='number'||input.type==='range'){
  return input.value||input.min||'1';
 }

 if(input.type==='email')return 'treinamento@example.com';
 if(input.type==='url')return 'https://example.com';
 if(input.type==='tel')return '(11) 00000-0000';
 if(input.type==='time')return '08:00';

 return 'Exemplo demonstrativo';
}

function place(){
 if(!state)return;

 for(const item of state.overlays){
  if(!item.input.isConnected){
   finish();
   return;
  }

  const r=item.input.getBoundingClientRect();

  Object.assign(item.overlay.style,{
   left:r.left+'px',
   top:r.top+'px',
   width:r.width+'px',
   height:r.height+'px',
   display:r.width&&r.height?'flex':'none'
  });
 }
}

function finish(){
 if(!state)return;

 const old=state;
 state=null;

 old.overlays.forEach(x=>x.overlay.remove());
 old.bar.remove();

 for(const [input,outline,offset] of old.original){
  input.style.outline=outline;
  input.style.outlineOffset=offset;
 }

 old.scope.inert=old.inert;
}

function addVisual(step){
 const overlay=el('span',step.value);

 overlay.style.cssText=
 'position:fixed;display:flex;align-items:center;'+
 'box-sizing:border-box;background:#e8f8ee;color:#14543a;'+
 'border:2px solid #16845b;border-radius:5px;'+
 'z-index:2147483000;pointer-events:none;'+
 'overflow:hidden;padding:4px 8px;font-size:13px';

 if(['checkbox','radio'].includes(step.input.type)){
  overlay.textContent='✓';
  overlay.style.padding='0';
  overlay.style.justifyContent='center';
 }

 document.body.append(overlay);
 state.overlays.push({input:step.input,overlay});
}

function show(){
 if(!state)return;

 const s=state;

 s.overlays.forEach(x=>x.overlay.remove());
 s.overlays=[];

 for(const [input,outline,offset] of s.original){
  input.style.outline=outline;
  input.style.outlineOffset=offset;
 }

 const current=s.steps[s.position];

 if(!current||!current.input.isConnected){
  finish();
  return;
 }

 for(let i=0;i<=s.position;i++){
  addVisual(s.steps[i]);
 }

 current.input.style.outline='3px solid #16845b';
 current.input.style.outlineOffset='3px';

 s.progress.textContent=
 'TREINAMENTO - ETAPA '+(s.position+1)+' DE '+s.steps.length;

 s.description.textContent=
 current.label+': '+current.help;

 s.example.textContent=
 'Exemplo ficticio: '+current.value;

 s.previous.disabled=s.position===0;
 s.next.textContent=s.position===s.steps.length-1?
 'Finalizar':'Proximo';

 current.input.scrollIntoView({
  behavior:'smooth',
  block:'center'
 });

 place();
}

function start(){
 if(state)return;

 const scope=document.getElementById('conteudo');
 if(!scope)return;

 const inputs=Array.from(
 scope.querySelectorAll('input,select,textarea')
 ).filter(n=>
 n.getClientRects().length &&
 !n.closest('dialog,#demo360-live-panel') &&
 !['hidden','password','file','submit','button','reset']
 .includes(n.type)
 );

 if(!inputs.length){
 alert('Abra Criar campanha para iniciar o treinamento.');
 return;
 }

 const steps=inputs.map(input=>{
 const key=identify(input);
 return {
 input,key,
 label:label(input),
 value:example(input,key),
 help:rules[key]?.[1]||
 'Confira esta informacao conforme a finalidade do campo.'
 };
 });

 const bar=el('section');
 bar.id='cedro-training-bar';

 bar.style.cssText=
 'position:sticky;top:0;z-index:2147483001;'+
 'background:#edf8f0;color:#174b37;padding:14px;'+
 'border:1px solid #16845b;border-radius:8px;margin:10px 0';

 const progress=el('strong');
 const description=el('p');
 const exampleText=el('p');

 const previous=button('Anterior',()=>{
 state.position=Math.max(0,state.position-1);
 show();
 });

 const next=button('Proximo',()=>{
 if(state.position<state.steps.length-1){
 state.position++;
 show();
 }else{
 finish();
 alert('Treinamento concluido. Nenhum dado foi salvo.');
 }
 });

 bar.append(
 progress,description,exampleText,
 previous,next,
 button('Reiniciar',()=>{state.position=0;show()}),
 button('X Encerrar treinamento',finish)
 );

 state={
 scope,bar,progress,description,
 example:exampleText,previous,next,
 steps,position:0,overlays:[],
 inert:scope.inert,
 original:inputs.map(n=>[
 n,n.style.outline,n.style.outlineOffset
 ])
 };

 scope.inert=true;
 scope.insertAdjacentElement('beforebegin',bar);
 show();
}

function install(){
 const title=document.getElementById('titulo');
 const existing=document.getElementById('demo360-training-start');

 const marketing=/marketing|campanha|anuncio/.test(
 norm(title?.textContent)
 );

 if(!marketing){
 existing?.remove();
 finish();
 return;
 }

 if(!title||existing)return;

 const b=button('Treinamento passo a passo',start);
 b.id='demo360-training-start';
 title.insertAdjacentElement('afterend',b);
}

let pending=false;

const observer=new MutationObserver(()=>{
 if(pending)return;
 pending=true;

 requestAnimationFrame(()=>{
 pending=false;

 if(state&&!state.scope.isConnected)finish();

 install();
 place();
 });
});

observer.observe(document.body,{
 childList:true,
 subtree:true,
 attributes:true,
 attributeFilter:['class','hidden']
});

window.addEventListener('scroll',place,true);
window.addEventListener('resize',place);

document.addEventListener('keydown',e=>{
 if(state&&e.key==='Escape'){
 e.preventDefault();
 finish();
 }
},true);

window.addEventListener('pagehide',finish);

install();

})();