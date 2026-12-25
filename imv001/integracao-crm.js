(function(){
    const normal = s => String(s).normalize("NFD")
        .replace(/[\u0300-\u036f]/g,"")
        .replace(/[^a-zA-Z0-9 ]/g,"")
        .replace(/\s+/g," ").trim().toLowerCase();

    function integrar(){
        if(document.getElementById("mat001-imoveis")) return;

        const itens = [...document.querySelectorAll(
            "aside button,aside a,nav button,nav a"
        )];

        const alvo = itens.find(e =>
            normal(e.textContent)==="imoveis e empreendimentos"
        ) || itens.find(e =>
            normal(e.textContent)==="imoveis"
        );

        if(!alvo) return;

        const b = document.createElement("button");
        b.id = "mat001-imoveis";
        b.type = "button";
        b.textContent = "+ Cadastrar novo im\u00f3vel";
        b.className = alvo.className;
        b.style.cssText =
            "width:100%;text-align:left;padding:12px;" +
            "background:transparent;color:#f3d18b;" +
            "border:0;cursor:pointer";

        b.onclick = function(e){
            e.preventDefault();
            e.stopPropagation();

            if(document.getElementById("mat001-painel")) return;

            const d = document.createElement("dialog");
            d.id = "mat001-painel";
            d.style.cssText =
                "width:96vw;height:94vh;max-width:none;" +
                "max-height:none;padding:0;border:0;" +
                "border-radius:10px";

            const fechar = document.createElement("button");
            fechar.textContent = "Voltar ao CRM";
            fechar.style.cssText =
                "width:100%;padding:14px;background:#173a60;" +
                "color:white;cursor:pointer";
            fechar.onclick = () => d.close();

            const f = document.createElement("iframe");
            f.src = "./imv001/cadastro-imoveis.html";
            f.title = "Cadastro de Imoveis";
            f.style.cssText =
                "width:100%;height:calc(100% - 48px);border:0";

            f.onload = () => {
                const doc = f.contentDocument;
                if(!doc) return;
                doc.querySelectorAll("a").forEach(a => {
                    if(normal(a.textContent)==="voltar a central"){
                        a.onclick = ev => {
                            ev.preventDefault();
                            d.close();
                        };
                    }
                });
            };

            d.append(fechar,f);
            d.addEventListener("close",()=>d.remove());
            document.body.appendChild(d);
            d.showModal();
        };

        alvo.insertAdjacentElement("afterend",b);
    }

    integrar();
    new MutationObserver(integrar).observe(document.body,{
        childList:true,subtree:true
    });
})();