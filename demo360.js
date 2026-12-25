(()=>{
'use strict';
if(window.__DEMO360_INSTALLED)return;
window.__DEMO360_INSTALLED=true;

const $=id=>document.getElementById(id);
const make=(tag,text)=>{
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
};
const normalize=s=>(s||'').normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').toLowerCase();

const guides=[
[/atendimento|iris|ravi|conversa|sla/,
'Atendimento inteligente',
'Confira a entrada do cliente, atendimento da IA, qualificacao, responsavel e tempo de resposta.'],
[/marketing|campanha|trafego|aprovac/,
'Marketing e campanhas',
'Selecione o empreendimento, objetivo, plataforma, regiao, orcamento e criativo. Revise antes de enviar para aprovacao.'],
[/lead|funil|captacao|qualifica/,
'Controle de leads',
'Acompanhe a origem, temperatura, qualificacao, distribuicao e evolucao comercial dos clientes.'],
[/equipe|corretor|gerencia|superintendencia/,
'Gestao de equipes',
'Confira os responsaveis, permissoes, metas, distribuicao e desempenho comercial.'],
[/studio|video|roteiro|biblioteca/,
'Fabrica de videos',
'Selecione o empreendimento, roteiro e materiais. Acompanhe a geracao, aprovacao e publicacao.'],
[/rede|publicac|organico|conteudo/,
'Redes sociais',
'Confira os canais, publicacoes, interacoes e indicadores de desempenho.'],
[/agenda|visita|compromisso/,
'Agenda comercial',
'Acompanhe compromissos, visitas, responsaveis e horarios.'],
[/negocia|proposta|fechamento/,
'Negociacoes',
'Acompanhe propostas, andamento comercial e fechamento.'],
[/imove|empreendimento|catalogo/,
'Catalogo imobiliario',
'Consulte os empreendimentos, imagens, plantas e informacoes comerciais.'],
[/finance|comiss|faturamento/,
'Financeiro',
'Acompanhe receitas, despesas, comissoes e faturamento.'],
[/licenca|usuario|permiss|administra/,
'Administracao',
'Gerencie acessos, modulos contratados e permissoes conforme seu perfil.'],
[/integrac|tecnologia|automac/,
'Integracoes',
'Consulte a disponibilidade dos servicos e conexoes autorizadas.'],
[/executivo|resultado|mapa|relatorio|diretoria/,
'Painel gerencial',
'Analise indicadores, resultados, rankings e desempenho da operacao.']
];

let box=null,steps=[],index=0,focus=null,locked=[];

function finish(){
    if(focus)focus.classList.remove('demo360-focus');
    focus=null;
    locked.forEach(n=>n.inert=false);
    locked=[];
    box?.remove();
    box=null;
}

function action(text,fn){
    const b=make('button',text);
    b.type='button';
    b.onclick=fn;
    return b;
}

function visible(n){
    return n.getClientRects().length>0;
}

function show(){
    if(!box)return;
    if(focus)focus.classList.remove('demo360-focus');
    const step=steps[index];
    focus=step.node;
    if(focus){
        focus.classList.add('demo360-focus');
        focus.scrollIntoView({block:'center',behavior:'smooth'});
    }
    box.replaceChildren();
    box.append(make('small','DEMO360 | Manual interativo'));
    box.append(make('h2',step.title));
    box.append(make('p',step.text));
    box.append(make('p',`Etapa ${index+1} de ${steps.length}`));

    const progress=make('div');
    progress.id='demo360-progress';
    const fill=make('i');
    fill.style.width=((index+1)/steps.length*100)+'%';
    progress.append(fill);
    box.append(progress);

    const back=action('Anterior',()=>{
        if(index>0){index--;show()}
    });
    back.disabled=index===0;

    box.append(back,action(
        index===steps.length-1?'Finalizar':'Proximo',
        ()=>{
            if(index<steps.length-1){index++;show()}
            else finish();
        }
    ));
    box.append(action('Reiniciar',()=>{index=0;show()}));
    box.append(action('Sair',finish));
}

function start(){
    finish();
    const title=$('titulo')?.textContent||'Central Inteligente';
    const tab=$('submenus')?.querySelector('.active')?.textContent||'';
    const key=normalize(title+' '+tab);
    const guide=guides.find(g=>g[0].test(key));

    steps=[{
        node:$('titulo'),
        title:title+' '+tab,
        text:guide?guide[2]:'Conheca os recursos e controles desta tela.'
    }];

    for(const id of ['submenus','indicadores']){
        const n=$(id);
        if(n&&n.children.length&&visible(n)){
            steps.push({
                node:n,
                title:id==='submenus'?'Navegacao':'Indicadores',
                text:id==='submenus'
                    ?'Estas abas organizam as funcionalidades do departamento.'
                    :'Estes indicadores apresentam o resumo da operacao.'
            });
        }
    }

    const content=$('conteudo');
    if(content){
        const controls=[...content.querySelectorAll(
            'label,button,a[href]'
        )].filter(visible).slice(0,35);

        controls.forEach(n=>{
            const label=(n.innerText||n.textContent||'').trim()
                .replace(/\s+/g,' ').slice(0,120);
            if(!label)return;
            steps.push({
                node:n,
                title:label,
                text:n.tagName==='LABEL'
                    ?'Campo utilizado na configuracao desta funcionalidade.'
                    :'Este controle faz parte da operacao. No manual, nenhuma acao real sera executada.'
            });
        });
    }

    steps.push({
        node:null,
        title:'Orientacao concluida',
        text:'Voce conheceu os controles desta tela. Finalize para retornar a operacao normal.'
    });

    for(const id of ['sidebar','submenus','conteudo','indicadores']){
        const n=$(id);
        if(n&&!n.inert){
            n.inert=true;
            locked.push(n);
        }
    }

    box=make('section');
    box.id='demo360-box';
    box.setAttribute('role','dialog');
    box.setAttribute('aria-label','Manual interativo');
    document.body.append(box);
    index=0;
    show();
}

function install(){
    const title=$('titulo');
    if(!title||$('demo360-start'))return;
    const b=action('▶ Demonstracao',start);
    b.id='demo360-start';
    title.insertAdjacentElement('afterend',b);
}

document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&box)finish();
});
document.addEventListener('click',ev=>{
    if(box&&ev.target.closest('#logout'))finish();
},true);

if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',install,{once:true});
}else install();

})();