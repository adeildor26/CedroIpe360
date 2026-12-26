(function(){
"use strict";

const url = new URL(location.href);

if(!["/","/index.html"].includes(url.pathname))return;
if(url.searchParams.has("id"))return;
if(url.searchParams.has("empresa"))return;
if(window.__IRIS_V188_FINAL)return;

window.__IRIS_V188_FINAL=true;
window.__IRIS_V189=true;window.__IRIS_V190=true;

const css=document.createElement("style");

css.textContent=`
#ci360-iris.on{
 width:min(580px,calc(100vw - 20px))!important;
 height:min(820px,92vh)!important;
 display:flex!important;
 flex-direction:column!important;
}
#ci360-iris .msgs{
 flex:1!important;
 min-height:65px!important;
 overflow:auto!important;
}
#ci360-iris .chips,
#ci360-iris select{
 display:none!important;
}
#iris188final{
 background:#fff!important;
 color:#252525!important;
 padding:12px!important;
 max-height:60vh!important;
 overflow:auto!important;
 font-size:18px!important;
 line-height:1.5!important;
 flex-shrink:0!important;
}
#iris188final *{
 box-sizing:border-box!important;
}
#iris188final button{
 display:block!important;
 width:100%!important;
 min-height:48px!important;
 font-size:18px!important;
 font-weight:600!important;
 line-height:1.4!important;
 padding:12px!important;
 margin:7px 0!important;
 border:1px solid #791e40!important;
 border-radius:9px!important;
 background:white!important;
 color:#791e40!important;
 cursor:pointer!important;
 white-space:normal!important;
}
#iris188final button.principal{
 background:#791e40!important;
 color:white!important;
}
#iris188final button.verde{
 background:#18783b!important;
 color:white!important;
 border-color:#18783b!important;
}
#iris188final input{
 width:100%!important;
 min-height:48px!important;
 font-size:18px!important;
 padding:12px!important;
 border:1px solid #bbb!important;
 border-radius:8px!important;
}
#iris188final .produto{
 border:1px solid #ddd!important;
 border-radius:12px!important;
 padding:12px!important;
 margin:12px 0!important;
}
#iris188final .preco{
 color:#18783b!important;
 font-size:24px!important;
 font-weight:700!important;
 margin:8px 0!important;
}
#iris188final .grade{
 display:grid!important;
 grid-template-columns:1fr 1fr!important;
 gap:8px!important;
}
#iris188final img{
 width:100%!important;
 height:150px!important;
 object-fit:cover!important;
 border-radius:8px!important;
}
#ci360-iris form input,
#ci360-iris form button{
 font-size:18px!important;
 min-height:48px!important;
}
/* V240: o topo (nome e X) fica sempre a vista; so a lista do meio encolhe e rola */
@media (min-width:601px) and (min-height:551px){
 html body #ci360-iris.on{height:min(820px,86dvh)!important}
}
html body #ci360-iris.on :is(header,#iris-cadastro,.wa,form,.lgpd){flex-shrink:0!important}
html body #ci360-iris.on .msgs{flex:1 1 65px!important}
html body #ci360-iris.on #iris188final{
 flex:0 1 auto!important;
 min-height:140px!important;
 max-height:none!important;
}
`;

document.head.appendChild(css);

function instalar(){

 const box=document.querySelector("#ci360-iris");
 if(!box)return false;

 const form=box.querySelector("form");
 const input=form&&form.querySelector("input");
 const msgs=box.querySelector(".msgs");

 if(!form||!input||!msgs)return false;

 if(document.getElementById("iris188final"))
  return true;

 const painel=document.createElement("div");
 painel.id="iris188final";
 form.parentNode.insertBefore(painel,form);

 let tela="inicio";
 let historico=[];
 let modoLivre=false;
 let pagina=0;

 let perfil={
  intencao:"",
  regiao:"",
  tipo:"Todos",
  familia:"",
  id:"",
  dia:"",
  periodo:""
 };

 function norm(v){
  return String(v||"")
   .normalize("NFD")
   .replace(/[\u0300-\u036f]/g,"")
   .toLowerCase().trim();
 }

 function txt(t,local,classe){
  const e=document.createElement("div");
  e.textContent=t;
  if(classe)e.className=classe;
  (local||painel).appendChild(e);
  return e;
 }

 function btn(t,fn,classe,local){
  const b=document.createElement("button");
  b.type="button";
  b.textContent=t;
  b.className=classe||"";
  b.addEventListener("click",fn);
  (local||painel).appendChild(b);
  return b;
 }

 function grade(){
  const g=document.createElement("div");
  g.className="grade";
  painel.appendChild(g);
  return g;
 }

 function ir(n,alteracoes){

  historico.push({
   tela,
   perfil:{...perfil},
   pagina
  });

  Object.assign(perfil,alteracoes||{});

  tela=n;
  pagina=0;
  modoLivre=false;
  render();
 }

 function voltar(){

  const a=historico.pop();
  if(!a)return;

  const familia=perfil.familia;

  tela=a.tela;
  perfil={...a.perfil,familia};
  pagina=a.pagina;
  modoLivre=false;

  render();
 }

 function inicio(){

  tela="inicio";
  historico=[];
  pagina=0;
  modoLivre=false;

  perfil={
   intencao:"",
   regiao:"",
   tipo:"Todos",
   familia:"",
   id:"",
   dia:"",
   periodo:""
  };

  render();
 }

 function catalogo(){
  return Array.isArray(window.cedroImoveis)
   ?window.cedroImoveis:[];
 }

 function finalidade(x){
  return norm([
   x.finalidade,x.operacao,x.tipo_negocio
  ].filter(Boolean).join(" "));
 }

 function tipo(x){
  return norm([
   x.tipo,x.categoria,x.condicao,
   x.status,x.tipo_imovel
  ].filter(Boolean).join(" "));
 }

 // V240: nome conhecido do bairro, para o cliente achar o imovel pelo lugar que ele fala
 const CONHECIDO={
  "cidade antonio estevao de carvalho":"Itaquera",
  "parque artur alvim":"Artur Alvim",
  "vila nova manchester":"Vila Carrão",
  "vila penteado":"Penha",
  "vila vermelha":"Sacomã",
  "vila do castelo":"Interlagos",
  "caxingui":"Butantã",
  "indianopolis":"Moema"
 };

 function bairroConhecido(x){
  return CONHECIDO[norm(x.bairro)]||x.bairro;
 }

 function local(x){
  return norm([
   CONHECIDO[norm(x.bairro)],
   x.bairro,x.cidade,x.regiao,
   x.endereco,x.titulo,x.nome
  ].filter(Boolean).join(" "));
 }

 function operacao(x){

  const f=finalidade(x);

  if(perfil.intencao==="Alugar")
   return /alug|loca/.test(f);

  return !/alug|loca/.test(f)||
         /vend|compr/.test(f);
 }

 function zona(x){

 const grupos={
  "Zona Leste":[
   "itaquera","vila carrao","carrao",
   "tatuape","penha","vila matilde",
   "artur alvim","sao mateus",
   "sao miguel","sao miguel paulista",
   "guaianases","cidade tiradentes",
   "jardim helena","itaim paulista",
   "ermelino matarazzo","ponte rasa",
   "vila prudente","sapopemba",
   "sao lucas","mooca","belem",
   "agua rasa","aricanduva",
   "parque do carmo","vila formosa",
   "vila curuca","jose bonifacio",
   "cidade lider","vila re",
   "cidade antonio estevao de carvalho",
   "parque artur alvim","vila nova manchester",
   "vila penteado","belenzinho","vila ema"
  ],
  "Zona Oeste":[
   "butanta","lapa","pinheiros",
   "vila leopoldina","jaguare",
   "perdizes","pompeia","rio pequeno",
   "raposo tavares","vila sonia",
   "alto de pinheiros","vila madalena",
   "barra funda","jardim paulista",
   "alto da lapa","caxingui","vila dos remedios"
  ],
  "Zona Norte":[
   "santana","tucuruvi","vila maria",
   "vila guilherme","vila medeiros",
   "casa verde","cachoeirinha",
   "lim ao","limao","freguesia do o",
   "brasilandia","pirituba","jaragua",
   "perus","mandaqui","tremembe",
   "jardim sao paulo","parada inglesa",
   "jaçana","jacana",
   "bairro do limao","parque sao domingos"
  ],
  "Zona Sul":[
   "santo amaro","campo limpo",
   "jabaquara","vila mariana",
   "saude","ipiranga","sacomã",
   "sacoma","cursino","moema",
   "vila olimpia","brooklin",
   "campo belo","morumbi","socorro",
   "cidade ademar","pedreira",
   "interlagos","grajau","parelheiros",
   "capao redondo","vila andrade",
   "jardim angela","jardim sao luis",
   "cambuci","vila das merces",
   "campo grande","chacara santo antonio",
   "guarapiranga","indianopolis","panamby",
   "paraiso","vila do castelo","vila vermelha",
   "jardim celeste"
  ],
  "Centro":[
   "se","republica","bela vista",
   "liberdade","consolacao",
   "santa cecilia","bom retiro",
   "bras","pari","campos eliseos"
  ]
 };

 const b=norm(x.bairro||"");

 for(const [z,lista] of Object.entries(grupos)){
  if(lista.some(n=>norm(n)===b))return z;
 }

 const declarado=norm([
  x.zona,x.regiao,x.regional,
  x.zona_geografica
 ].filter(Boolean).join(" "));

 if(/\bleste\b/.test(declarado))return "Zona Leste";
 if(/\boeste\b/.test(declarado))return "Zona Oeste";
 if(/\bnorte\b/.test(declarado))return "Zona Norte";
 if(/\bsul\b/.test(declarado))return "Zona Sul";
 if(/\bcentro\b/.test(declarado))return "Centro";

 return "Outras regiões";
}
function quartos(x){
 const n=parseInt(
  x.dormitorios??x.quartos??x.bedrooms??0,10
 );
 return Number.isFinite(n)?n:0;
}

function buscar(){

  const r=norm(perfil.regiao);

  return catalogo().filter(x=>{

   if(!operacao(x))return false;

if(perfil.zona&&
   perfil.zona!=="Todas as regiões"&&
   zona(x)!==perfil.zona)return false;

if(perfil.quartos&&
   !perfil.quartos.includes(quartos(x)))return false;

   if(r&&!local(x).includes(r))
    return false;

   const t=tipo(x);

   if(perfil.tipo==="Novos"&&
      !/novo|planta|lancamento|construcao/.test(t))
    return false;

   if(perfil.tipo==="Usados"&&
      !/usado|seminovo/.test(t))
    return false;

   return true;
  });
 }

 function selecionado(){
  return catalogo().find(
   x=>String(x.id)===String(perfil.id)
  );
 }

 function dinheiro(v){

  if(v===null||v===undefined||v==="")
   return "Valor sob consulta";

  let n=Number(v);

  if(!Number.isFinite(n)){
   n=Number(String(v)
    .replace(/R\$\s*/g,"")
    .replace(/\./g,"")
    .replace(",","."));
  }

  if(!Number.isFinite(n)||n<=0)
   return "Valor sob consulta";

  return n.toLocaleString("pt-BR",{
   style:"currency",
   currency:"BRL"
  });
 }

 function preco(x){

  if(perfil.intencao==="Alugar"){
   return dinheiro(
    x.valor_aluguel||x.preco_aluguel||x.preco
   );
  }

  return dinheiro(
   x.preco||x.preco_referencia||x.valor
  );
 }

 function foto(x){

  const lista=[
   x.foto,x.imagem,x.capa,x.foto_url,
   x.imagem_url,x.url_imagem,
   Array.isArray(x.fotos)?x.fotos[0]:null,
   Array.isArray(x.imagens)?x.imagens[0]:null
  ];

  for(let f of lista){

   if(f&&typeof f==="object")
    f=f.url||f.src||f.public_url;

   if(typeof f!=="string"||!f)continue;

   try{
    const u=new URL(f,location.href);

    if(["http:","https:"].includes(u.protocol))
     return u.href;
   }catch(e){}
  }

  return "";
 }

 function controle(a,id){

  return Array.from(
   document.querySelectorAll("["+a+"]")
  ).find(e=>
   !box.contains(e)&&
   e.getAttribute(a)===String(id)
  );
 }

 function motor(t){

  modoLivre=true;
  input.value=t;
  form.requestSubmit();
 }

 function simular(x){

  ir("simulacao",{id:String(x.id)});

  const c=controle("data-sim",x.id);

  if(c){
   c.click();
  }else{
   txt(
    "Abra a ficha completa para utilizar "+
    "o simulador deste imóvel."
   );

   btn("Abrir ficha e simulador",()=>{
    window.open(
     "/imovel?id="+encodeURIComponent(x.id),
     "_blank","noopener"
    );
   },"principal");
  }
 }

 function corretor(){

  const x=selecionado();
  const c=x&&controle("data-lead",x.id);

  if(c){
   c.click();
   return;
  }

  motor(
   "Quero falar com um corretor sobre "+
   (x?x.titulo:perfil.regiao||"um imóvel")+
   ". Solicite autorização de contato."
  );
 }

 function produto(x,localPai){

  const d=document.createElement("div");
  d.className="produto";

  const f=foto(x);

  if(f){
   const img=document.createElement("img");
   img.src=f;
   img.alt=x.titulo||x.nome||"Imóvel";
   img.onerror=()=>img.remove();
   d.appendChild(img);
  }

  txt(x.titulo||x.nome||"Imóvel",d);

  txt(preco(x),d,"preco");

  txt([
   x.bairro,
   x.dormitorios?x.dormitorios+" dormitórios":"",
   x.metragem?x.metragem+" m²":""
  ].filter(Boolean).join(" · "),d);

  // V239: um clique só — abre a página do imóvel, que começa pelas fotos
  btn("Ver fotos e plantas",()=>{
   perfil.id=String(x.id);
   window.open(
    "/imovel?id="+encodeURIComponent(x.id),
    "_blank","noopener"
   );
  },"",d);

  if(perfil.intencao==="Comprar"){

   btn("Simular os 3 cenários",()=>{
    simular(x);
   },"principal",d);

  }else{

   btn("Consultar condições de locação",()=>{
    ir("locacao",{id:String(x.id)});
   },"principal",d);
  }

  btn("Agendar visita",()=>{
   ir("visita",{id:String(x.id)});
  },"verde",d);

  (localPai||painel).appendChild(d);
 }

 function render(){

  painel.replaceChildren();

  input.placeholder="Digite sua pergunta...";

  if(tela!=="inicio"){

   const g=grade();

   btn("← Voltar",voltar,"",g);
   btn("Menu inicial",inicio,"",g);
  }

  if(tela==="inicio"){

   txt(
    "Olá! 😊 Você procura comprar "+
    "ou alugar um imóvel?"
   );

   btn("Comprar imóvel",()=>{
    ir("zona",{
     intencao:"Comprar",
zona:"",
quartos:null,
     tipo:"Todos",
     regiao:"",
     id:""
    });
   },"principal");

   btn("Alugar imóvel",()=>{
    ir("zona",{
     intencao:"Alugar",
zona:"",
quartos:null,
     tipo:"Todos",
     regiao:"",
     id:""
    });
   });

  }else if(tela==="zona"){

 txt("Em qual região você gostaria de morar?");

 const base=catalogo().filter(operacao);

 const ordem=[
  "Zona Leste","Zona Oeste","Zona Norte",
  "Zona Sul","Centro","Outras regiões"
 ];

 ordem.forEach(z=>{

  const total=base.filter(x=>zona(x)===z).length;

  if(total){
   btn(z+" ("+total+")",()=>{
    ir("regiao",{
     zona:z,regiao:"",id:"",quartos:null
    });
   },"principal");
  }
 });

 btn("Todas as regiões ("+base.length+")",()=>{
  ir("regiao",{
   zona:"Todas as regiões",
   regiao:"",id:"",quartos:null
  });
 });

}else if(tela==="zona"){

 const z=norm(t);

 const mapa={
  "zona leste":"Zona Leste",
  "leste":"Zona Leste",
  "zona oeste":"Zona Oeste",
  "oeste":"Zona Oeste",
  "zona norte":"Zona Norte",
  "norte":"Zona Norte",
  "zona sul":"Zona Sul",
  "sul":"Zona Sul",
  "centro":"Centro"
 };

 if(mapa[z]){

  e.preventDefault();
  e.stopImmediatePropagation();

  input.value="";

  ir("regiao",{
   zona:mapa[z],regiao:"",id:""
  });

  return;
 }
}

if(tela==="regiao"){

   txt("Em qual bairro você gostaria de morar?");

   const bairros=[...new Set(
    catalogo()
     .filter(operacao)
     .filter(x=>
 !perfil.zona||
 perfil.zona==="Todas as regiões"||
 zona(x)===perfil.zona
)
.map(bairroConhecido)
     .filter(Boolean)
   )].sort();

   const g=grade();

   bairros.forEach(b=>{
    btn(b,()=>{
     ir("imoveis",{regiao:b,id:""});
    },"",g);
   });

   const campo=document.createElement("input");
   campo.placeholder="Digite o bairro ou cidade";
   campo.value=perfil.regiao;
   painel.appendChild(campo);

   function pesquisar(){
    if(campo.value.trim())
     ir("imoveis",{
      regiao:campo.value.trim(),
      id:""
     });
   }

   campo.addEventListener("keydown",e=>{
    if(e.key==="Enter"){
     e.preventDefault();
     pesquisar();
    }
   });

   btn("Encontrar imóveis",pesquisar,"principal");

btn("Ver todos os imóveis da região",()=>{
 ir("imoveis",{regiao:"",id:""});
});

btn("Mudar zona",()=>{
 ir("zona",{zona:"",regiao:""});
});

  }else if(tela==="imoveis"){

   txt(
    "Veja as oportunidades de "+
    (perfil.intencao==="Comprar"?"compra":"locação")+
    " em "+(perfil.regiao||perfil.zona||"todas as regiões")+"."
   );

   if(perfil.intencao==="Comprar"){

    const g=grade();

    ["Todos","Novos","Usados"].forEach(t=>{

     btn(t,()=>{
      perfil.tipo=t;
      pagina=0;
      render();
     },perfil.tipo===t?"principal":"",g);
    });
   }

   const itens=buscar();

if(perfil.quartos){
 txt("Preferência: "+
 perfil.quartos.join(" ou ")+" dormitórios");

 btn("Remover filtro de dormitórios",()=>{
  perfil.quartos=null;
  pagina=0;
  render();
 });
}

   if(!catalogo().length){

    txt("O catálogo ainda não está disponível.");

    btn("Atualizar catálogo",render);

   }else if(!itens.length){

    txt(
     "Não encontrei imóveis cadastrados "+
     "com esses critérios."
    );

    btn("Mudar região",()=>ir("regiao"));

   }else{

    txt(itens.length+" imóvel(is) encontrado(s).");

    itens.slice(pagina*3,pagina*3+3)
     .forEach(x=>produto(x));

    if(pagina>0){
     btn("Imóveis anteriores",()=>{
      pagina--;
      render();
     });
    }

    if((pagina+1)*3<itens.length){
     btn("Mostrar mais imóveis",()=>{
      pagina++;
      render();
     });
    }
   }

   btn("Opções para minha família",()=>{
    ir("familia");
   });

   btn("Conhecer outras oportunidades",()=>{
    ir("alternativas");
   });

  }else if(tela==="familia"){

 txt("Para ajudar a escolher um imóvel confortável, você tem filhos?");

 [
  "Não tenho filhos",
  "1 filho",
  "2 filhos",
  "3 ou mais filhos"
 ].forEach(v=>{

  btn(v,()=>{
   ir("recomendacao",{familia:v});
  });
 });

 btn("Prefiro ver todos os imóveis",()=>{
  ir("imoveis",{quartos:null});
 });

}else if(tela==="recomendacao"){

 let opcoes;

 if(perfil.familia==="3 ou mais filhos"){

  txt("Para sua família, recomendo imóveis de 3 dormitórios. Também podemos avaliar opções de 2 dormitórios.");

  opcoes=[3,2];

 }else if(perfil.familia==="2 filhos"){

  txt("Vamos conhecer imóveis de 2 e 3 dormitórios, buscando conforto para sua família.");

  opcoes=[2,3];

 }else if(perfil.familia==="1 filho"){

  txt("Um imóvel de 2 dormitórios pode oferecer um ótimo espaço para vocês.");

  opcoes=[2,3];

 }else{

  txt("Podemos avaliar imóveis de 1 ou 2 dormitórios.");

  opcoes=[1,2];
 }

 const anterior=perfil.quartos;
 perfil.quartos=null;
 const disponiveis=buscar();
 perfil.quartos=anterior;

 opcoes.forEach(n=>{

  const total=disponiveis.filter(
   x=>quartos(x)===n
  ).length;

  if(total){

   btn("Ver "+n+" dormitórios ("+total+")",()=>{
    ir("imoveis",{quartos:[n]});
   },"principal");

  }else{

   txt("Sem imóveis de "+n+
       " dormitórios identificados nesta seleção.");
  }
 });

 btn("Comparar opções recomendadas",()=>{
  ir("imoveis",{quartos:opcoes});
 });

 btn("Buscar em outras regiões",()=>{
  ir("zona",{regiao:"",quartos:opcoes});
 });

 btn("Ver todos os imóveis",()=>{
  ir("imoveis",{quartos:null});
 });
}else if(tela==="detalhes"){

   const x=selecionado();

   if(x){

    produto(x);

    if(x.descricao)
     txt(String(x.descricao).slice(0,500));

    btn("Abrir fotos, plantas e ficha completa",()=>{
     window.open(
      "/imovel?id="+encodeURIComponent(x.id),
      "_blank","noopener"
     );
    });

   }else{
    txt("Selecione um imóvel.");
   }

  }else if(tela==="simulacao"){

   txt("Vamos comparar três possibilidades:");

   [
    "1. Financiamento em 30 anos",
    "2. Financiamento em 35 anos",
    "3. Condições da construtora, se disponíveis"
   ].forEach(t=>txt(t));

   txt(
    "Utilize o simulador oficial e autorize "+
    "o contato se desejar atendimento personalizado."
   );

   btn("Reabrir simulador",()=>{

    const x=selecionado();
    const c=x&&controle("data-sim",x.id);

    if(c)c.click();
    else if(x)window.open(
     "/imovel?id="+encodeURIComponent(x.id),
     "_blank","noopener"
    );

   },"principal");

   btn("Quero agendar visita",()=>{
    ir("visita");
   },"verde");

   btn("Preciso de condições melhores",()=>{
    ir("alternativas");
   });

  }else if(tela==="locacao"){

   txt("Vamos verificar as condições de locação.");

   btn("Continuar com aluguel",()=>{
    ir("corretor");
   },"principal");

   btn("Avaliar também opções de compra",()=>{
    ir("imoveis",{
     intencao:"Comprar",
zona:"",
quartos:null,
     tipo:"Todos",
     id:""
    });
   });

  }else if(tela==="alternativas"){

   txt("Vamos buscar melhores oportunidades.");

   if(perfil.intencao==="Comprar"){

    btn("Conhecer imóveis novos",()=>{
     ir("imoveis",{tipo:"Novos",id:""});
    });

    btn("Conhecer imóveis usados",()=>{
     ir("imoveis",{tipo:"Usados",id:""});
    });

   }else{

    btn("Avaliar possibilidades de compra",()=>{
     ir("imoveis",{
      intencao:"Comprar",
zona:"",
quartos:null,
      tipo:"Todos",
      id:""
     });
    });
   }

   btn("Buscar outras regiões",()=>{
    ir("regiao");
   });

   btn("Conversar sobre melhores condições",()=>{
    ir("corretor");
   });

  }else if(tela==="visita"){

   txt("Qual dia seria melhor para sua visita?");

   ["Durante a semana","Sábado","Domingo"]
    .forEach(d=>btn(d,()=>{
     ir("periodo",{dia:d});
    }));

  }else if(tela==="periodo"){

   txt("Qual período você prefere?");

   ["Manhã","Tarde","Flexível"]
    .forEach(h=>btn(h,()=>{
     ir("confirmar",{periodo:h});
    }));

  }else if(tela==="confirmar"){

   txt(
    "Preferência: "+perfil.dia+
    " · "+perfil.periodo
   );

   txt(
    "O corretor deverá confirmar "+
    "a disponibilidade da visita."
   );

   btn("Solicitar visita",()=>{

    const x=selecionado();

    motor(
     "Quero solicitar visita ao imóvel "+
     (x?x.titulo:perfil.regiao)+
     ". Preferência: "+perfil.dia+
     ", "+perfil.periodo+
     ". Solicite autorização de contato. "+
     "Não confirme sem verificar disponibilidade."
    );

   },"verde");

  }else if(tela==="corretor"){

   txt(
    "Nosso corretor pode ajudar "+
    "com as melhores condições."
   );

   btn("Solicitar atendimento",corretor,"verde");
  }

  if(tela!=="corretor"){
   btn("Falar com corretor",()=>{
    ir("corretor");
   },"verde");
  }

  btn("Tirar uma dúvida",()=>{
   modoLivre=true;
   input.focus();
  });

  painel.scrollTop=0;
 }

 form.addEventListener("submit",e=>{

  if(modoLivre)return;

  const t=input.value.trim();

  if(!t)return;

  const n=norm(t);

  if(tela==="inicio"&&
     /compr|adquir|alug|loca/.test(n)){

   e.preventDefault();
   e.stopImmediatePropagation();

   input.value="";

   ir("zona",{
    intencao:/compr|adquir/.test(n)
     ?"Comprar":"Alugar",
    tipo:"Todos"
   });

   return;
  }

  if(tela==="zona"){

 const z=norm(t);

 const mapa={
  "zona leste":"Zona Leste",
  "leste":"Zona Leste",
  "zona oeste":"Zona Oeste",
  "oeste":"Zona Oeste",
  "zona norte":"Zona Norte",
  "norte":"Zona Norte",
  "zona sul":"Zona Sul",
  "sul":"Zona Sul",
  "centro":"Centro"
 };

 if(mapa[z]){

  e.preventDefault();
  e.stopImmediatePropagation();

  input.value="";

  ir("regiao",{
   zona:mapa[z],regiao:"",id:""
  });

  return;
 }
}

if(tela==="regiao"){

   e.preventDefault();
   e.stopImmediatePropagation();

   input.value="";
   ir("imoveis",{regiao:t,id:""});

   return;
  }

  if(tela==="familia"){

   e.preventDefault();
   e.stopImmediatePropagation();

   input.value="";
   const n=parseInt(t,10);

const f=Number.isFinite(n)
 ?(n>=3?"3 ou mais filhos":
   n===2?"2 filhos":
   n===1?"1 filho":"Não tenho filhos")
 :t;

ir("recomendacao",{familia:f});
  }

 },true);

 msgs.replaceChildren();

 render();

 window.addEventListener("cedro:imoveis",()=>{
  if(["zona","regiao","imoveis"].includes(tela))
   render();
 });

 console.info("IRIS V188 FINAL ATIVA");

 return true;
}

let tentativas=0;

(function iniciar(){
 if(instalar()||++tentativas>=60)return;
 setTimeout(iniciar,500);
})();

})();