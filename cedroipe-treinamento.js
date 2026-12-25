(()=>{
"use strict";
if(window.__CI360_TREINAMENTO__)return;
window.__CI360_TREINAMENTO__=true;

const css=document.createElement("style");
css.textContent=`
#ciTreinoBtn{position:fixed;right:22px;bottom:22px;z-index:999990;background:#12344b;color:white;border:0;border-radius:10px;padding:13px 18px;font-weight:700;cursor:pointer;box-shadow:0 4px 18px #0003}
#ciTreinoBox{display:none;position:fixed;inset:0;background:#071827aa;z-index:999999;align-items:center;justify-content:center;padding:15px}
#ciTreinoBox.aberto{display:flex}
#ciTreinoBox .ciPainel{background:white;color:#263b4b;border-radius:14px;padding:24px;width:min(680px,96vw);max-height:85vh;overflow:auto}
#ciTreinoBox button{padding:10px 14px;border-radius:8px;border:1px solid #ccd8df;margin:4px;cursor:pointer}
#ciTreinoBox .ciAtivo{background:#e9f5f1;border:2px solid #168a68}
.ciCampoDestaque{outline:3px solid #e4aa32!important;outline-offset:4px!important;scroll-margin:100px}
`;
document.head.appendChild(css);

const btn=document.createElement("button");
btn.id="ciTreinoBtn";
btn.textContent="? Ajuda / Treinamento";
document.body.appendChild(btn);

const box=document.createElement("div");
box.id="ciTreinoBox";
box.innerHTML=`
<div class="ciPainel">
<h2>Treinamento CedroIpê 360</h2>
<p id="ciTela"></p>
<div id="ciLista"></div>
<div id="ciExp" style="background:#edf5f8;padding:15px;border-radius:9px;margin:15px 0;line-height:1.6"></div>
<button id="ciAnt">Anterior</button>
<button id="ciProx" class="ciAtivo">Próximo</button>
<button id="ciFim">Encerrar</button>
<p><small>Treinamento somente orientativo. Nenhum dado será gravado.</small></p>
</div>`;
document.body.appendChild(box);

let campos=[],indice=0,selecionado=null;

function visivel(e){
return e.getClientRects().length>0 &&
getComputedStyle(e).visibility!=="hidden" &&
!e.disabled && !e.closest("#ciTreinoBox") &&
!e.closest("nav,aside,header,[role=navigation]");
}
function nome(e){
return (e.labels?.[0]?.innerText ||
e.getAttribute("aria-label") ||
e.placeholder || e.name || e.id ||
e.innerText || e.tagName).trim().slice(0,100);
}
function instrucao(e){
const n=nome(e);
if(e.tagName==="SELECT")
return "Selecione a opção correspondente a "+n+". Confira a empresa, o empreendimento e a informação antes de continuar.";
if(e.type==="email")
return "Informe um e-mail válido e confira a grafia.";
if(e.type==="tel")
return "Informe o telefone com DDD e confira os números.";
if(e.type==="date")
return "Selecione a data correta e confira os prazos.";
if(e.tagName==="TEXTAREA")
return "Descreva as informações com clareza. Revise antes de enviar.";
if(e.tagName==="BUTTON")
return "Este botão executa a ação indicada. Confira os dados antes de confirmar.";
return "Preencha "+n+" com a informação solicitada. Confira os campos obrigatórios e o formato esperado.";
}
function limpar(){
if(selecionado)selecionado.classList.remove("ciCampoDestaque");
selecionado=null;
}
function render(){
limpar();
const lista=document.getElementById("ciLista");
lista.replaceChildren();

campos.forEach((e,i)=>{
const b=document.createElement("button");
b.textContent=(i+1)+". "+nome(e);
b.className=i===indice?"ciAtivo":"";
b.onclick=()=>{indice=i;render()};
lista.appendChild(b);
});

if(campos.length){
selecionado=campos[indice];
selecionado.classList.add("ciCampoDestaque");
selecionado.scrollIntoView({behavior:"smooth",block:"center"});
document.getElementById("ciExp").textContent=
nome(selecionado)+": "+instrucao(selecionado);
}else{
document.getElementById("ciExp").textContent=
"Esta tela não possui campos visíveis para orientar. Consulte o título e as opções disponíveis.";
}
document.getElementById("ciTela").textContent=
"Tela atual: "+(document.querySelector("main h1,main h2,h1")?.innerText||document.title);
}
function abrir(){
campos=[...document.querySelectorAll("input,select,textarea,main button")]
.filter(visivel);
indice=0;
box.classList.add("aberto");
render();
}
function fechar(){
limpar();
box.classList.remove("aberto");
}
btn.onclick=abrir;
document.getElementById("ciFim").onclick=fechar;
document.getElementById("ciAnt").onclick=()=>{
indice=Math.max(0,indice-1);render();
};
document.getElementById("ciProx").onclick=()=>{
indice=Math.min(campos.length-1,indice+1);render();
};
document.addEventListener("keydown",e=>{
if(e.key==="Escape")fechar();
});
})();