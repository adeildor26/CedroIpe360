(()=>{
'use strict';

if(window.__DEMO360_LIVE)return;
window.__DEMO360_LIVE=true;

const scenarios={
atendimento:{
title:'Central de Atendimento',
headers:['Cliente','Responsavel','Situacao'],
rows:[
['Mariana - DEMO','Iris','Novo atendimento'],
['Carlos - DEMO','Ravi','Qualificacao'],
['Juliana - DEMO','Corretor','Visita agendada']
],
events:[
[0,'Iris','Mensagem recebida','Ola! Gostaria de conhecer um apartamento.'],
[0,'Iris','Atendimento iniciado','Ola Mariana! Qual regiao voce procura?'],
[0,'Iris','Qualificacao','Renda familiar informada: R$ 4.500.'],
[0,'Ravi','Simulacao financeira','Entrada e financiamento em analise simulada.'],
[0,'Corretor','Distribuido','Cliente encaminhado ao corretor responsavel.'],
[0,'Corretor','Visita agendada','Visita confirmada para sabado.'],
[1,'Ravi','Simulacao concluida','Cenarios financeiros apresentados.'],
[2,'Corretor','Proposta registrada','Proposta comercial demonstrativa.']
]},
marketing:{
title:'Central de Marketing',
headers:['Campanha','Plataforma','Situacao'],
rows:[
['Apartamentos Zona Leste','Google Ads','Rascunho'],
['Minha Casa Minha Vida','Instagram','Rascunho']
],
events:[
[0,'Google Ads','Configuracao','Orcamento demonstrativo de R$ 30 por dia.'],
[0,'Google Ads','Segmentacao','Regiao e palavras-chave configuradas.'],
[0,'Google Ads','Em aprovacao','Campanha encaminhada ao gestor.'],
[0,'Google Ads','Aprovada','Configuracao aprovada na simulacao.'],
[0,'Google Ads','Ativa - DEMO','Veiculacao ficticia iniciada.'],
[1,'Instagram','Criativo aprovado','Video demonstrativo selecionado.'],
[1,'Instagram','Ativa - DEMO','Campanha ficticia em veiculacao.'],
[1,'Instagram','5 leads simulados','Resultados demonstrativos recebidos.']
]},
leads:{
title:'Controle de Leads',
headers:['Cliente','Origem','Situacao'],
rows:[
['Mariana - DEMO','Instagram','Aguardando entrada'],
['Carlos - DEMO','Google Ads','Aguardando entrada'],
['Juliana - DEMO','Facebook','Aguardando entrada'],
['Pedro - DEMO','Site','Aguardando entrada'],
['Ana - DEMO','WhatsApp','Aguardando entrada']
],
events:[
[0,'Instagram','Recebido','Novo cliente captado pelo Instagram.'],
[1,'Google Ads','Recebido','Lead identificado pela campanha.'],
[2,'Facebook','Recebido','Contato recebido pelo Facebook.'],
[3,'Site','Recebido','Formulario demonstrativo preenchido.'],
[4,'WhatsApp','Recebido','Contato direto recebido.'],
[0,'Instagram','Em atendimento','Iris iniciou o atendimento.'],
[1,'Google Ads','Qualificado','Perfil financeiro identificado.'],
[2,'Facebook','Distribuido','Corretor responsavel definido.'],
[3,'Site','Visita agendada','Agendamento demonstrativo concluido.'],
[4,'WhatsApp','Proposta','Cliente em negociacao.']
]}
};

let panel=null;
let timer=null;
let index=0;
let rows=[];
let current=null;
let history=[];

function node(tag,text){
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
}

function normalize(s){
    return (s||'').normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').toLowerCase();
}

function identify(){
    const title=document.getElementById('titulo');
    const tab=document.querySelector('#submenus .active');
    const key=normalize(
        (title?.textContent||'')+' '+(tab?.textContent||'')
    );

    if(/marketing|campanha|trafego|anuncio/.test(key))
        return scenarios.marketing;

    if(/lead|captacao|funil/.test(key))
        return scenarios.leads;

    if(/atendimento|conversa|iris|ravi|sla/.test(key))
        return scenarios.atendimento;

    return null;
}

function pause(){
    clearInterval(timer);
    timer=null;
}

function close(){
    pause();
    panel?.remove();
    panel=null;
    rows=[];
    history=[];
    current=null;
}

function button(text,fn){
    const b=node('button',text);
    b.type='button';
    b.onclick=fn;
    b.style.cssText=
    'padding:9px 13px;margin:4px;border:0;border-radius:6px;background:#16845b;color:white;cursor:pointer';
    return b;
}

function next(){
    if(!current)return;

    if(index>=current.events.length){
        pause();
        render();
        return;
    }

    const e=current.events[index++];

    rows[e[0]][1]=e[1];
    rows[e[0]][2]=e[2];

    history.unshift({
        time:new Date().toLocaleTimeString('pt-BR'),
        text:e[3]
    });

    if(index>=current.events.length)pause();

    render();
}

function play(){
    if(timer||index>=current.events.length)return;
    next();
    if(index<current.events.length){
        timer=setInterval(next,2500);
    }
}

function reset(){
    pause();
    index=0;
    history=[];
    rows=current.rows.map(r=>[...r]);
    render();
}

function render(){
    if(!panel||!current)return;

    panel.replaceChildren();

    const badge=node('div','AMBIENTE DEMONSTRATIVO - SEM GRAVACAO NO BANCO');
    badge.style.cssText=
    'background:#fff0c2;color:#765500;padding:10px;border-radius:6px;font-weight:bold';

    panel.append(badge,node('h2',current.title));

    panel.append(node('p',
        'Etapa '+index+' de '+current.events.length
    ));

    const progress=node('progress');
    progress.max=current.events.length;
    progress.value=index;
    progress.style.width='100%';
    panel.append(progress);

    const controls=node('div');
    controls.append(
        button('Iniciar',play),
        button('Pausar',pause),
        button('Proxima etapa',()=>{
            pause();
            next();
        }),
        button('Reiniciar',reset),
        button('Finalizar',close)
    );

    panel.append(controls);

    const table=node('table');
    table.style.cssText=
    'width:100%;border-collapse:collapse;margin:16px 0';

    const head=node('tr');

    current.headers.forEach(h=>{
        const th=node('th',h);
        th.style.cssText=
        'padding:10px;text-align:left;background:#e8eef3';
        head.append(th);
    });

    table.append(head);

    rows.forEach(r=>{
        const tr=node('tr');

        r.forEach(v=>{
            const td=node('td',v);
            td.style.cssText=
            'padding:10px;border-bottom:1px solid #dce4ec';
            tr.append(td);
        });

        table.append(tr);
    });

    panel.append(table,node('h3','Acompanhamento em tempo real'));

    history.slice(0,6).forEach(h=>{
        const line=node('p',h.time+' - '+h.text);
        line.style.cssText=
        'padding:10px;background:#edf7f1;border-left:3px solid #16845b';
        panel.append(line);
    });

    if(index===current.events.length){
        panel.append(node('strong','Simulacao concluida com sucesso.'));
    }
}

function open(scenario){
    close();

    current=scenario;
    index=0;
    rows=current.rows.map(r=>[...r]);

    panel=node('section');
    panel.id='demo360-live-panel';
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label','Simulacao operacional');

    panel.style.cssText=
    'position:fixed;right:24px;bottom:24px;'+
    'width:min(720px,calc(100vw - 48px));'+
    'max-height:80vh;overflow:auto;background:white;'+
    'color:#18354a;padding:22px;border:2px solid #16845b;'+
    'border-radius:14px;z-index:2147483647;'+
    'box-shadow:0 12px 40px #0003';

    document.body.append(panel);
    render();
}

document.addEventListener('click',ev=>{
    const target=ev.target.closest?.('#demo360-start');

    if(!target)return;

    const scenario=identify();

    if(!scenario)return;

    ev.preventDefault();
    ev.stopImmediatePropagation();

    open(scenario);

},true);

document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&panel)close();
});

window.addEventListener('pagehide',close);

})();