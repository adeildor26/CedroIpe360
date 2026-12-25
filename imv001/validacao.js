
const URL_DB="https://wrumtnnumqnchbrjagil.supabase.co";
const API_KEY="sb_publishable_eooVc4ZQrkUNp2sbw6FYtg_-ToF9zAR";
const TABELA="/rest/v1/ci360_cadastro_imoveis_v1";
const BUCKET="ci360-imoveis-cadastro-v1";

const $=id=>document.getElementById(id);
const empresa=()=>$("empresa").value;

let token="", atual=null, registros=[], ocupado=false;
let urls=[];

const nomes={
"b3e02226-6602-4775-8d7a-6155b2c0f993":"CedroIpe",
"1cd6e553-95b9-475d-8cfe-bbde0719e831":"Madami",
"792d5abb-57a7-4886-8dff-3bfdf5d5edfe":"Eduardo Miguel"
};

function aviso(texto,tipo="info"){
    const cores={
        sucesso:["#137447","#ffffff"],
        erro:["#b42332","#ffffff"],
        info:["#173a60","#ffffff"]
    };
    const cor=cores[tipo]||cores.info;
    $("mensagem").textContent=texto;
    let caixa=document.getElementById("imvConfirmacao");
    if(!caixa){
        caixa=document.createElement("div");
        caixa.id="imvConfirmacao";
        caixa.setAttribute("role","status");
        caixa.style.cssText="position:fixed;bottom:20px;right:20px;z-index:99999;padding:20px;border-radius:10px;box-shadow:0 4px 20px #0004;max-width:calc(100vw - 40px);font-weight:bold;white-space:pre-wrap";
        document.body.appendChild(caixa);
    }
    caixa.style.background=cor[0];
    caixa.style.color=cor[1];
    caixa.textContent=texto;
    caixa.hidden=false;
    clearTimeout(window.imvTimer);
    if(tipo!=="erro"){
        window.imvTimer=setTimeout(()=>caixa.hidden=true,8000);
    }
}

async function api(path,method="GET",body=null,extra={}){
    const headers={apikey:API_KEY,...extra};
    if(token)headers.Authorization="Bearer "+token;

    const op={method,headers,cache:"no-store"};

    if(body!==null){
        if(body instanceof Blob){
            op.body=body;
        }else{
            headers["Content-Type"]="application/json";
            op.body=JSON.stringify(body);
        }
    }

    const r=await fetch(URL_DB+path,op);

    if(!r.ok){
        const t=await r.text();
        throw new Error("HTTP "+r.status+" - "+t.slice(0,350));
    }

    return r;
}

async function json(...args){
    return (await api(...args)).json();
}

function executar(fn){
    return async e=>{
        e?.preventDefault();
        if(ocupado)return;
        ocupado=true;
        const botoes=[...document.querySelectorAll("button,#empresa")].filter(b=>!b.disabled);
        botoes.forEach(b=>b.disabled=true);
        aviso("Processando...");
        try{await fn();}
        catch(err){aviso("ERRO: "+err.message,"erro");}
        finally{
            botoes.forEach(b=>b.disabled=false);
            ocupado=false;
        }
    };
}

$("formLogin").onsubmit=executar(async()=>{
    const auth=await json("/auth/v1/token?grant_type=password","POST",{
        email:$("email").value.trim(),
        password:$("senha").value
    });

    token=auth.access_token;
    $("senha").value="";

    const vinculos=await json(
        "/rest/v1/tenant_usuarios?select=imobiliaria_id,cargo&ativo=eq.true"
    );

    const cargos=["administrador","diretoria","superintendencia","gerente"];

    $("empresa").replaceChildren();

    const ids=new Set();

    for(const v of vinculos){
        if(!cargos.includes(v.cargo)||ids.has(v.imobiliaria_id))continue;
        ids.add(v.imobiliaria_id);
        $("empresa").add(new Option(
            nomes[v.imobiliaria_id]||v.imobiliaria_id,
            v.imobiliaria_id
        ));
    }

    if(!ids.size){
        token="";
        throw new Error("Conta sem permissao para cadastrar imoveis.");
    }

    $("login").hidden=true;
    $("sistema").hidden=false;
    await carregar();
});

function limparGaleria(){
    urls.forEach(u=>URL.revokeObjectURL(u));
    urls=[];
    $("galeria").replaceChildren();
}

function fecharEditor(){
    atual=null;
    limparGaleria();
    $("editor").hidden=true;
    $("midias").hidden=true;
    $("arquivos").value="";
    $("camera").value="";
}

async function carregar(){
    fecharEditor();
    registros=await json(
        TABELA+"?select=*&imobiliaria_id=eq."+empresa()+
        "&order=criado_em.desc"
    );
    desenhar();
    aviso("Catalogo carregado: "+registros.length+" cadastro(s).");
}

function desenhar(){
    $("lista").replaceChildren();
    const busca=$("pesquisa").value.toLowerCase();

    for(const item of registros){
        const texto=[item.titulo,item.bairro,item.status].join(" ");
        if(!texto.toLowerCase().includes(busca))continue;

        const card=document.createElement("div");
        card.className="card";

        const h=document.createElement("h3");
        h.textContent=item.titulo;

        const p=document.createElement("p");
        p.textContent=item.bairro+" | "+item.finalidade+" | "+
        Number(item.preco).toLocaleString("pt-BR",{
            style:"currency",currency:"BRL"
        });

        const status=document.createElement("span");
        status.className="tag";
        status.textContent=item.status;

        const b=document.createElement("button");
        b.textContent="Editar / Ver fotos";
        b.onclick=executar(()=>editar(item));

        card.append(h,p,status,b);
        $("lista").append(card);
    }
}

async function editar(item){
    fecharEditor();
    atual=item;
    $("editor").hidden=false;
    $("midias").hidden=!item;
    $("formImovel").reset();

    if(item){
        for(const campo of $("formImovel").elements){
            if(campo.name)campo.value=item[campo.name]??"";
        }
    }

    $("estado").textContent=item?
        "Status: "+item.status:"Novo cadastro - rascunho";

    if(item)await galeria();

    $("editor").scrollIntoView({behavior:"smooth"});
}

function rotaAtual(){
    if(!atual||atual.imobiliaria_id!==empresa()){
        throw new Error("Selecione um imovel desta empresa.");
    }
    return TABELA+"?id=eq."+atual.id+
        "&imobiliaria_id=eq."+empresa();
}

$("formImovel").onsubmit=executar(async()=>{
    const dados=Object.fromEntries(
        new FormData($("formImovel"))
    );

    for(const n of [
        "area","quartos","suites","banheiros","vagas",
        "preco","condominio","iptu"
    ]){
        dados[n]=dados[n]===""?null:Number(dados[n]);
    }

    dados.uf=dados.uf.toUpperCase();
    dados.titulo=dados.titulo.trim();
    dados.bairro=dados.bairro.trim();
    dados.cidade=dados.cidade.trim();

    if(!dados.bairro||!dados.cidade){
        throw new Error("Informe bairro e cidade.");
    }

    const headers={Prefer:"return=representation"};

    let r;

    if(atual){
        dados.status=atual.status==="aprovado"?
            "em_revisao":atual.status;
        r=await json(rotaAtual(),"PATCH",dados,headers);
    }else{
        dados.imobiliaria_id=empresa();
        dados.status="rascunho";
        r=await json(TABELA,"POST",dados,headers);
    }

    if(r.length!==1)throw new Error("Cadastro nao confirmado.");

    const item=r[0];
    await carregar();
    await editar(item);
    aviso("CADASTRO SALVO COM SUCESSO! Codigo: "+(item.codigo||item.id),"sucesso");
});

function mostrarFoto(blob,legenda){
    const url=URL.createObjectURL(blob);
    urls.push(url);

    const card=document.createElement("div");
    const img=document.createElement("img");
    const p=document.createElement("p");

    img.src=url;
    img.alt=legenda;
    p.textContent=legenda;

    card.append(img,p);
    $("galeria").append(card);
}

async function listarFotosPasta(prefix){
    const itens=[];
    for(let offset=0;;offset+=100){
        const lote=await json(
            "/storage/v1/object/list/"+BUCKET,
            "POST",{prefix,limit:100,offset}
        );
        itens.push(...lote);
        if(lote.length<100)break;
    }
    return itens;
}

async function galeria(){
    limparGaleria();
    if(!atual)return;
    const prefixo=empresa()+"/"+atual.id;
    const raiz=await listarFotosPasta(prefixo);

    for(const f of raiz){
        if(f.id){
            const path=(prefixo+"/"+f.name)
                .split("/").map(encodeURIComponent).join("/");
            const r=await api(
                "/storage/v1/object/authenticated/"+BUCKET+"/"+path
            );
            mostrarFoto(await r.blob(),"Arquivo anterior: "+f.name);
        }else if(/^\d{2}-[a-z-]+$/.test(f.name)){
            const subpasta=prefixo+"/"+f.name;
            const fotos=await listarFotosPasta(subpasta);
            for(const foto of fotos){
                if(!foto.id)continue;
                const path=(subpasta+"/"+foto.name)
                    .split("/").map(encodeURIComponent).join("/");
                const r=await api(
                    "/storage/v1/object/authenticated/"+BUCKET+"/"+path
                );
                mostrarFoto(await r.blob(),f.name);
            }
        }
    }

    const zap=await json(
        "/rest/v1/ci360_imovel_whatsapp_fotos"+
        "?select=id,categoria,mime,ordem&imovel_id=eq."+atual.id+
        "&order=ordem.asc"
    );

    for(const f of zap){
        const card=document.createElement("div");
        const b=document.createElement("button");

        b.textContent="Foto WhatsApp "+f.ordem+" - "+f.categoria;

        b.onclick=executar(async()=>{
            const r=await json(
                "/rest/v1/ci360_imovel_whatsapp_fotos"+
                "?select=conteudo&id=eq."+f.id
            );

            const hex=r[0]?.conteudo;

            if(!hex||!hex.startsWith("\\x")){
                throw new Error("Formato de fotografia nao reconhecido.");
            }

            const bytes=Uint8Array.from(
                hex.slice(2).match(/.{2}/g)||[],
                h=>parseInt(h,16)
            );

            mostrarFoto(new Blob([bytes],{type:f.mime}),f.categoria);
            card.remove();
        });

        card.append(b);
        $("galeria").append(card);
    }
}

$("enviarFotos").onclick=executar(async()=>{
    rotaAtual();

    if(atual.status==="arquivado"){
        throw new Error("Imovel arquivado.");
    }

    const arquivos=[
        ...$("arquivos").files,
        ...$("camera").files
    ];

    if(!arquivos.length)throw new Error("Selecione as fotos.");
    const pastaCategoria=$("categoriaFoto").value;
    if(!/^(0[1-9]|1[0-7])-[a-z-]+$/.test(pastaCategoria)){
        throw new Error("Selecione a categoria das fotografias.");
    }

    const tipos={
        "image/jpeg":"jpg",
        "image/png":"png",
        "image/webp":"webp"
    };

    let total=0;

    for(const f of arquivos){
        if(!tipos[f.type]||f.size>10485760){
            aviso("Arquivo ignorado: "+f.name+" - formato ou tamanho invalido.");
            continue;
        }

        const nome=$("categoriaFoto").value+"-"+
            crypto.randomUUID()+"."+tipos[f.type];

const categoriasIMV = {
    fachada:"01-fachada",
    portaria:"02-portaria",
    sala:"03-sala",
    cozinha:"04-cozinha",
    quarto:"05-quartos",
    quartos:"05-quartos",
    suites:"06-suites",
    banheiro:"07-banheiros",
    banheiros:"07-banheiros",
    varanda:"08-varanda",
    lavanderia:"09-lavanderia",
    garagem:"10-garagem",
    piscina:"11-piscina",
    academia:"12-academia",
    playground:"13-playground",
    lazer:"14-areas-de-lazer",
    "areas-de-lazer":"14-areas-de-lazer",
    planta:"15-plantas",
    plantas:"15-plantas",
    localizacao:"16-localizacao",
    geral:"17-revisao-manual",
    "revisao-manual":"17-revisao-manual"
};

const categoriaIMV = $("categoriaFoto").value
    .replace(/^\d{2}-/, "");

const destinoIMV = categoriasIMV[categoriaIMV];

if(!destinoIMV){
    throw new Error("Selecione uma categoria valida.");
}

const path=empresa()+"/"+atual.id+"/"+destinoIMV+"/"+nome;

        await api(
            "/storage/v1/object/"+BUCKET+"/"+path,
            "POST",f,{"Content-Type":f.type,"x-upsert":"false"}
        );

        total++;
    }

    $("arquivos").value="";
    $("camera").value="";
    await galeria();
    aviso(total+" fotografia(s) enviadas.",total>0?"sucesso":"erro");
});

async function alterarStatus(status){
    const r=await json(
        rotaAtual(),"PATCH",{status},
        {Prefer:"return=representation"}
    );

    if(r.length!==1)throw new Error("Alteracao nao confirmada.");

    atual=r[0];
    const i=registros.findIndex(x=>x.id===atual.id);
    if(i>=0)registros[i]=atual;

    $("estado").textContent="Status: "+atual.status;
    desenhar();
    aviso(({aprovado:"IMOVEL APROVADO COM SUCESSO!",em_revisao:"CADASTRO ENVIADO PARA REVISAO!",arquivado:"IMOVEL ARQUIVADO COM SUCESSO!"})[atual.status]||"STATUS ATUALIZADO!","sucesso");
}

$("novo").onclick=executar(()=>editar(null));
$("atualizar").onclick=executar(carregar);
$("empresa").onchange=executar(carregar);
$("pesquisa").oninput=desenhar;
$("verFotos").onclick=executar(galeria);
$("revisao").onclick=executar(()=>alterarStatus("em_revisao"));
$("aprovar").onclick=executar(()=>alterarStatus("aprovado"));

$("arquivar").onclick=executar(async()=>{
    if(confirm("Arquivar este imovel?")){
        await alterarStatus("arquivado");
    }
});

$("sair").onclick=executar(async()=>{
    try{await api("/auth/v1/logout","POST");}
    finally{token="";location.reload();}
});
