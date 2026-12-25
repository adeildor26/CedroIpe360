(()=>{
'use strict';

if(window.__CEDRO_FIELDHELP)return;
window.__CEDRO_FIELDHELP=true;

const rules=[
{
names:['nome da campanha','nome campanha','campaign name'],
help:'Escolha um nome que facilite identificar a campanha.',
example:'Apartamentos Itaquera - Dezembro'
},
{
names:['plataforma','plataforma de anuncios'],
help:'Escolha onde seus anuncios serao exibidos.',
example:'Google Ads ou Meta Ads.'
},
{
names:['objetivo','objetivo da campanha'],
help:'Defina o resultado que deseja obter com a campanha.',
example:'Receber contatos de interessados em apartamentos.'
},
{
names:['orcamento diario','verba diaria','daily budget'],
help:'Informe quanto pretende investir por dia.',
example:'R$ 30 por dia. Em 30 dias, aproximadamente R$ 900.'
},
{
names:['orcamento mensal','verba mensal','monthly budget'],
help:'Informe o limite mensal planejado para esta campanha.',
example:'R$ 900 por mes.'
},
{
names:['data inicial','data de inicio','inicio da campanha'],
help:'Escolha a data em que pretende iniciar os anuncios.',
example:'A partir de hoje, apos aprovacao.'
},
{
names:['data final','data de termino','fim da campanha'],
help:'Defina quando a campanha deve terminar ou ser revisada.',
example:'Apos 30 dias.'
},
{
names:['cidade','municipio'],
help:'Informe a cidade onde pretende divulgar os imoveis.',
example:'Sao Paulo.'
},
{
names:['bairro','bairros','regiao','regioes'],
help:'Informe as localidades relevantes para a campanha.',
example:'Itaquera e Vila Carrao.'
},
{
names:['raio','raio km','raio de alcance','raio de divulgacao'],
help:'Defina a distancia de alcance geografico, conforme as regras da plataforma.',
example:'5 km, quando permitido.'
},
{
names:['publico','publico alvo','segmentacao'],
help:'Defina o publico respeitando as politicas de anuncios imobiliarios.',
example:'Pessoas interessadas em imoveis, quando permitido.'
},
{
names:['faixa etaria','idade minima','idade maxima'],
help:'Confira as restricoes de segmentacao para anuncios de moradia.',
example:'Utilize somente as opcoes permitidas pela plataforma.'
},
{
names:['horario','horarios','horario de veiculacao'],
help:'Escolha os horarios em que os anuncios poderao aparecer.',
example:'24 horas, quando adequado.'
},
{
names:['categoria','tipo de imovel','categoria do imovel'],
help:'Informe qual tipo de oferta sera divulgado.',
example:'Apartamento novo, usado ou aluguel.'
},
{
names:['empreendimento','imovel'],
help:'Selecione o empreendimento correspondente ao anuncio.',
example:'Escolha um imovel autorizado do catalogo.'
},
{
names:['palavras chave','keywords'],
help:'Informe termos relevantes que os clientes pesquisam no Google.',
example:'Apartamentos em Itaquera.'
},
{
names:['palavras negativas','palavras chave negativas','negative keywords'],
help:'Exclua pesquisas que nao correspondem a sua oferta.',
example:'Temporada, se a campanha for de venda.'
},
{
names:['criativo','criativos','material do anuncio'],
help:'Selecione uma imagem ou video aprovado para divulgacao.',
example:'Video comercial do empreendimento.'
},
{
names:['destino','destino do lead','destino dos leads','canal de destino'],
help:'Escolha onde deseja receber os contatos interessados.',
example:'WhatsApp, site ou formulario.'
},
{
names:['aprovacao','responsavel pela aprovacao'],
help:'Confira os dados e encaminhe a campanha ao responsavel autorizado.',
example:'Aguardando aprovacao da superintendencia.'
}
];

const normalize=s=>(s||'')
.normalize('NFD')
.replace(/[\u0300-\u036f]/g,'')
.toLowerCase()
.replace(/[^a-z0-9 ]/g,' ')
.replace(/\s+/g,' ')
.trim();

function marketing(){
    const title=document.getElementById('titulo');
    const tab=document.querySelector('#submenus .active');

    return /marketing|campanha|anuncio|trafego/.test(
        normalize(
            (title?.textContent||'')+' '+
            (tab?.textContent||'')
        )
    );
}

function identify(input){
    const labels=Array.from(input.labels||[])
        .map(n=>n.textContent);

    const aria=input.getAttribute('aria-labelledby');

    if(aria){
        aria.split(/\s+/).forEach(id=>{
            const n=document.getElementById(id);
            if(n)labels.push(n.textContent);
        });
    }

    labels.push(input.getAttribute('aria-label')||'');
    labels.push(input.name||'');
    labels.push(input.id||'');

    const names=labels.map(s=>{
        return normalize(s.replace(/([a-z])([A-Z])/g,'$1 $2'));
    });

    return rules.find(r=>
        r.names.some(name=>names.includes(normalize(name)))
    );
}

function attach(input,rule){
    if(input.dataset.cedroHelp)return;

    const box=document.createElement('div');
    box.className='cedro-field-help';

    box.style.cssText=
        'display:block;margin:6px 0 12px;'+
        'font-size:12px;line-height:1.5;'+
        'color:inherit;max-width:100%';

    const short=document.createElement('div');
    short.textContent=rule.help;

    const details=document.createElement('details');
    details.style.cssText=
        'margin-top:5px;padding:6px 9px;'+
        'border-left:3px solid #16845b;'+
        'background:rgba(22,132,91,.07)';

    const summary=document.createElement('summary');
    summary.textContent='? Como preencher';
    summary.style.cssText=
        'cursor:pointer;font-weight:600;color:inherit';

    const example=document.createElement('div');
    example.textContent='Exemplo: '+rule.example;
    example.style.marginTop='6px';

    details.append(summary,example);
    box.append(short,details);

    input.insertAdjacentElement('afterend',box);
    input.dataset.cedroHelp='1';
}

function scan(){
    if(!marketing())return;

    const scope=document.getElementById('conteudo');

    if(!scope)return;

    scope.querySelectorAll('input,select,textarea').forEach(input=>{
        if(input.closest('dialog,#demo360-live-panel'))return;

        if(['hidden','password','file','submit','button','checkbox','radio']
            .includes(input.type))return;

        if(!input.getClientRects().length)return;

        const rule=identify(input);

        if(rule)attach(input,rule);
    });
}

let pending=false;

const observer=new MutationObserver(()=>{
    if(pending)return;
    pending=true;

    requestAnimationFrame(()=>{
        pending=false;
        scan();
    });
});

observer.observe(document.body,{
    subtree:true,
    childList:true,
    characterData:true,
    attributes:true,
    attributeFilter:['class','hidden','style']
});

scan();

window.addEventListener('pagehide',()=>{
    observer.disconnect();
});

})();