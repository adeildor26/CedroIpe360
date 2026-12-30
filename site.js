const cfg=window.CONFIG, demo=window.DEMO_IMOVEIS;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const marca=()=>window.CONFIG?.marca||'CedroIpê Imóveis';
const marcaCurta=()=>marca().replace(/\s+Im[oó]veis$/i,'');
const zap=(txt='Olá! Vi os empreendimentos no site '+marca()+' e gostaria de mais informações.')=>`https://wa.me/${cfg.whatsappAdeildo||cfg.whatsapp}?text=${encodeURIComponent(txt)}`;
const money=v=>!(Number(v)>0)?'Consulte valores':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const priceLabel=i=>Number(i.preco)>0?((i.finalidade==='alugar'?'Aluguel: ':'A partir de ')+money(i.preco)):'Preço em atualização';
const area=v=>v==null?'Consulte':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2})+' m²';
// HF-045: commercial facts from approved API fields.
const options=(i,k)=>{const fields={quartos:'dormitorios_opcoes',banheiros:'banheiros_opcoes',vagas:'vagas_opcoes'};const a=i[fields[k]];if(Array.isArray(a)&&a.length)return [...new Set(a.filter(v=>v!==null&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=(k==='quartos'?1:0)).map(Number))].sort((a,b)=>a-b);const v=i[k];return v!=null&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=(k==='quartos'?1:0)?[Number(v)]:[];};
const optionText=(i,k)=>options(i,k).join(' e ')||null;
const bedroomLabel=i=>optionText(i,'quartos')?optionText(i,'quartos')+(optionText(i,'quartos')==='1'?' dormitório':' dormitórios'):'Dormitórios em atualização';
const areaRange=i=>Number(i.area_min)>0?(area(i.area_min)+(Number(i.area_max)>Number(i.area_min)?' a '+area(i.area_max):'')):(Number(i.area_max)>0?area(i.area_max):null);
const fieldValues=(i,k)=>['quartos','banheiros','vagas'].includes(k)?options(i,k):[i[k]];
const completeness=i=>Number(Number(i.preco)>0)*4+Number(options(i,'quartos').length>0)*2+Number(!!areaRange(i))+Number(!!i.imagens?.length);
let db=null;
async function getDB(){if(!cfg.supabaseUrl||!cfg.supabaseAnonKey)return null;const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');return createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);}
async function getImoveis(){
 const status=$('#catalogStatus');
 try {
  const res=await fetch('/api/catalogo',{cache:'no-store'});
  if(!res.ok)throw Error('HTTP '+res.status);
  let rows=await res.json();if(!Array.isArray(rows))throw Error('Resposta inválida');
  // CI360_V54: catálogo da empresa do site (filtro por construtora e/ou bairro)
  const emp=await (window.ci360Empresa||Promise.resolve(null)).catch(()=>null);
  /* V163: imóvel cadastrado por corretor (WhatsApp) aparece só no site da empresa dele */{const meu=(emp&&emp.slug)||'cedro-ipe';rows=rows.filter(r=>!r.empresa_slug||r.empresa_slug===meu);}
  if(emp&&emp.site_filtro){const k=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'');const fc=(emp.site_filtro.construtoras||[]).map(k),fb=(emp.site_filtro.bairros||[]).map(k),fi=(emp.site_filtro.imoveis||[]).map(String);/* V152: lista fixa de imóveis por empresa */const f=rows.filter(r=>r.empresa_slug||(!fi.length||fi.includes(String(r.id)))&&(!fc.length||fc.includes(k(r.construtora)))&&(!fb.length||fb.includes(k(r.bairro))));if(f.length)rows=f;}
  let vit=new URLSearchParams(location.search).get('vitrine');
  if(!vit){try{const sv=JSON.parse(sessionStorage.getItem('ci360_empresa')||'null');if(sv&&sv.tipo==='vitrine')vit=sv.valor}catch(e){}}
  if(vit){const k=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'');const f=rows.filter(r=>k(r.construtora)===k(vit));if(f.length)rows=f;}
  const items=rows.map(r=>({...r,id:String(r.id),finalidade:r.finalidade||(/alug|locaç/i.test(r.tipo||'')?'alugar':'comprar'),imagens:(r.midias||[]).length?r.midias.filter(m=>!isVideo(m.url)).map(m=>m.url):(Array.isArray(r.imagens)?r.imagens:[]),caracteristicas:Array.isArray(r.caracteristicas)?r.caracteristicas:[],status:(!r.status||/^[a-z_]+$/.test(r.status))?'Consulte disponibilidade':r.status}));
  if(status)status.textContent=items.length+' empreendimentos publicados no catálogo.';
  return items;
 }catch(e){if(status)status.textContent='Catálogo temporariamente indisponível. Tente novamente.';console.error(e);return [];}
}
function isVideo(url){try{return new URL(url,location.href).pathname.toLowerCase().endsWith('.mp4')}catch{return false}}
function isPlant(media){return /planta/i.test(media?.categoria||'')||/\/plantas\//i.test(media?.storage_path||'')}
async function carregarMidias(i){
 const res=await fetch('/api/catalogo?id='+encodeURIComponent(i.id),{cache:'no-store'});
 if(!res.ok)throw Error('Galeria indisponível');
 const rows=await res.json();const r=rows.find(x=>String(x.id)===String(i.id)&&["plano&plano"].includes(String(x.construtora||'').trim().toLowerCase()));if(!r)throw Error('Empreendimento não disponível');
 Object.assign(i,Object.fromEntries(Object.entries(r).filter(([k,v])=>!['id','midias','imagens'].includes(k)&&v!=null&&v!=='')));i.midias=r.midias||i.midias||[];i.plantas=i.midias.filter(isPlant).map(m=>m.url);i.imagens=i.midias.length?i.midias.filter(m=>!isVideo(m.url)&&!isPlant(m)).map(m=>m.url):i.imagens;i.videos=i.midias.filter(m=>isVideo(m.url)).map(m=>m.url);return i;
}
const coverLoads=new Map();
async function carregarCapa(i){
 if(i?.imagens?.length)return i;
 const id=String(i?.id||'');if(!id)return i;
 if(!coverLoads.has(id))coverLoads.set(id,carregarMidias(i).catch(error=>{console.warn('Capa indisponível',id,error);return i}));
 return coverLoads.get(id);
}
function imgUrl(i){const x=i?.imagens?.[0];return x||'assets/capa-indisponivel.svg'}
function mediaUrl(src){if(!src)return '';try{const u=new URL(src,location.href);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
function videosHtml(i){return (Array.isArray(i.videos)?i.videos:[]).map((raw,j)=>{const url=mediaUrl(raw);if(!url)return '';try{if(new URL(url).pathname.toLowerCase().endsWith('.mp4'))return `<video controls preload="metadata" src="${esc(url)}"></video>`}catch{}return ''}).join('')}
function contatoImovel(i,acao,tecnico=false){const nome=i.titulo||'Empreendimento';const local=[i.bairro,i.cidade].filter(Boolean).join(', ');const texto=`Olá! Tenho interesse no empreendimento ${nome}${local?' ('+local+')':''}. ${acao} Vi no site ${marca()}.`;return 'https://wa.me/'+(tecnico?cfg.whatsappTecnico:cfg.whatsappAdeildo||cfg.whatsapp)+'?text='+encodeURIComponent(texto)}
function card(i){return `<article class="property"><button type="button" class="property-image" data-detail="${esc(i.id)}" aria-label="Ver detalhes de ${esc(i.titulo)}"><img loading="lazy" src="${esc(i.capa_leve||imgUrl(i))}" alt="Imagem do imóvel ${esc(i.titulo)}"><span class="tag">${esc(i.tipo||'Empreendimento')}</span></button><div class="property-body"><div class="property-location">${esc([i.bairro,i.cidade].filter(Boolean).join(', '))}${i.construtora?' · '+esc(i.construtora):''}</div><h3>${esc(i.titulo)}</h3><div class="property-meta"><span>⌂ ${esc(bedroomLabel(i))}</span><span>▧ ${esc(areaRange(i)||'Área em atualização')}</span></div><div class="property-bottom"><div><div><b style="font-size:1.25rem;color:#102747">${esc(priceLabel(i))}</b></div></div><button type="button" class="ci-text-button" data-detail="${esc(i.id)}">Ver detalhes</button></div><div class="ci-card-actions"><button type="button" class="btn btn-primary" data-lead="${esc(i.id)}">Falar com ${esc(window.CONFIG?.responsavel||'a equipe')} · atendimento humano</button><button type="button" class="btn btn-outline ci-sim" data-sim="${esc(i.id)}">Simular parcelas</button></div></div></article>`}

function wireZap(){for(const id of ['#navZap','#ctaZap','#topZap','#stripZap','#floatZap','#mobileZap'])if($(id))$(id).href=zap();if($('#navZapTecnico'))$('#navZapTecnico').href='https://wa.me/'+cfg.whatsappTecnico;if($('#creciFooter')&&cfg.creci)$('#creciFooter').textContent=(/^CRECI/i.test(cfg.creci)?cfg.creci:'CRECI '+cfg.creci)+(cfg.creciResponsavel?' · '+cfg.creciResponsavel:'');}
// CI360_V46_R1
function renderLaunches(items){
 const grid=document.getElementById('launchesGrid');
 if(!grid)return;

 const title=document.getElementById('launchesTitle');
 const summary=document.getElementById('launchesSummary');
 const pager=document.getElementById('catalogPager');

 const clean=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

 let page=0,category='todos',timer;
 const size=8;

 function node(tag,text,cls){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  return e;
 }

 function matches(i){
  const p=clean(i.finalidade);
  const t=clean([i.tipo,i.condicao,i.status].join(' '));
  const rental=/alug|locac/.test(p+' '+t);

  if(category==='todos')return true;
  if(category==='aluguel')return rental;
  if(rental)return false;
  if(category==='compra')return true;
  if(category==='planta')return /planta|lancamento|construcao/.test(t);
  if(category==='usados')return /usado|seminovo|revenda/.test(t);
  if(category==='prontos')return /pronto|entregue/.test(t);
  return true;
 }

 const nav=node('div',null,'ci46nav');
 const buttons=[];

 for(const [key,label] of [
  ['todos','Todos os imóveis'],
  ['planta','Na planta'],
  ['usados','Usados'],
  ['prontos','Prontos'],
  ['aluguel','Aluguel'],
  ['compra','Comprar']
 ]){
  const btn=node('button',label);
  btn.type='button';
  btn.onclick=()=>{
   category=key;
   page=0;
   paint();
  };
  buttons.push({btn,key});
  nav.append(btn);
 }

 for(const [label,interest] of [
  ['Quero vender','Venda de imovel proprio'],
  ['Simular','Simulacao de financiamento'],
  ['Visitas','Solicitar visita']
 ]){
  const btn=node('button',label);
  btn.type='button';
  btn.onclick=()=>{
   document.dispatchEvent(new CustomEvent('cedro:lead',{
    detail:{interest,url:zap('Ola! Tenho interesse em '+interest+'.')}
   }));
  };
  nav.append(btn);
 }

 const controls=node('div',null,'ci46filters');
 const construtora=node('select');
 const bairro=node('select');
 const quartos=node('select');
 const ordem=node('select');

 construtora.add(new Option('Todas as construtoras',''));
 for(const v of [...new Set(items.map(i=>i.construtora).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')))construtora.add(new Option(v,v));
 // CI360_V52: link direto por construtora (?construtora=kazzas)
 const slugC=v=>clean(v).replace(/[^a-z0-9]+/g,'');
 const qs=new URLSearchParams(location.search);
 // CI360_V53: modo vitrine (?vitrine=kazzas) - apresentação de uma construtora parceira, fora do menu e sem indexação
 const vitrine=qs.get('vitrine');
 const pedida=vitrine||qs.get('construtora');
 if(pedida){const o=[...construtora.options].find(o=>o.value&&slugC(o.value)===slugC(pedida));if(o)construtora.value=o.value;}
 const modoVitrine=!!(vitrine&&construtora.value);
 if(modoVitrine){
  const m=document.createElement('meta');m.name='robots';m.content='noindex,nofollow';document.head.append(m);
  document.title=construtora.value+' | Vitrine de empreendimentos - CedroIpê Imóveis';
  construtora.hidden=true;
  const faixa=node('div',null,'ci53-vitrine');
  faixa.innerHTML='<small>Vitrine de parceiro · CedroIpê 360</small><strong></strong><p>Empreendimentos comercializados com atendimento, simulação e acompanhamento da equipe CedroIpê Imóveis.</p>';
  faixa.querySelector('strong').textContent='Empreendimentos '+construtora.value;
  const st=document.createElement('style');st.textContent='.ci53-vitrine{box-sizing:border-box;width:100%;flex:1 1 100%;grid-column:1/-1;writing-mode:horizontal-tb;margin:0 0 14px;padding:16px 20px;border-radius:14px;background:var(--ci-escura,#0f3d2e);color:#fff}.ci53-vitrine small{opacity:.75;letter-spacing:.06em;text-transform:uppercase;font-size:11px}.ci53-vitrine strong{display:block;font-size:22px;margin:4px 0}.ci53-vitrine p{margin:0;opacity:.85;font-size:14px;color:#fff}.ci53-vitrine strong{color:#fff}';
  document.head.append(st);
  const sec=(title||grid).closest('section')||(title?.parentElement||grid);
  sec.prepend(faixa);
 }
 bairro.add(new Option('Todos os bairros',''));
 quartos.add(new Option('Todos os dormitórios',''));
 ordem.add(new Option('Ordenação padrão',''));
 ordem.add(new Option('Menor preço','asc'));
 ordem.add(new Option('Maior preço','desc'));

 const bairros=[...new Set(items.map(i=>i.bairro).filter(Boolean))].sort();
 for(const v of bairros)bairro.add(new Option(v,v));

 function bedrooms(i){
  return [...new Set([
   ...(Array.isArray(i.dormitorios_opcoes)?i.dormitorios_opcoes:[]),
   i.quartos
  ].filter(v=>Number(v)>0).map(Number))];
 }

 const nums=[...new Set(items.flatMap(bedrooms))].sort((a,b)=>a-b);
 for(const v of nums)quartos.add(new Option(v+(v===1?' dormitório':' dormitórios'),String(v)));

 construtora.setAttribute('aria-label','Construtora');
 bairro.setAttribute('aria-label','Bairro');
 quartos.setAttribute('aria-label','Dormitórios');
 ordem.setAttribute('aria-label','Ordenar por preço');

 construtora.addEventListener('change',()=>{const u=new URL(location.href);if(construtora.value)u.searchParams.set('construtora',slugC(construtora.value));else u.searchParams.delete('construtora');history.replaceState(null,'',u)});
 for(const e of [construtora,bairro,quartos,ordem]){
  e.onchange=()=>{page=0;paint()};
  controls.append(e);
 }

 const reset=node('button','Limpar filtros');
 reset.type='button';
 reset.onclick=()=>{
  category='todos';
  if(!modoVitrine)construtora.value='';
  bairro.value='';
  quartos.value='';
  ordem.value='';
  page=0;
  paint();
 };
 controls.append(reset);

 const originalReel=document.getElementById('homeReel');
 const anchor=originalReel||pager||grid;
 anchor.before(nav,controls);

 const reel=originalReel?originalReel.cloneNode(false):node('div',null,'home-reel');

 if(originalReel)originalReel.replaceWith(reel);
 else anchor.before(reel);

 function carousel(list){
  clearInterval(timer);
  reel.replaceChildren();

  const slides=list.filter(i=>i.capa_url||i.imagens?.length).slice(0,8);
  reel.hidden=!slides.length;
  if(!slides.length)return;

  const visual=node('div',null,'reel-visual');
  const photo=node('img');
  const overlay=node('div',null,'reel-overlay');
  const count=node('span');
  const name=node('strong');
  const sub=node('p');
  const link=node('a','Ver empreendimento','ci46reelLink');
  const prev=node('button','\u2039','reel-arrow left');
  const next=node('button','\u203a','reel-arrow right');

  prev.type=next.type='button';
  prev.setAttribute('aria-label','Anterior');
  next.setAttribute('aria-label','Próxima foto');

  overlay.append(count,name,sub,link);
  visual.append(photo,overlay,prev,next);
  reel.append(visual);

  let idx=0;

  function show(n){
   idx=(n+slides.length)%slides.length;
   const i=slides[idx];

   photo.src=(innerWidth<=760&&i.capa_leve)||i.capa_url||imgUrl(i);
   photo.alt=i.titulo;
   name.textContent=i.titulo;
   sub.textContent=[i.bairro,i.construtora,priceLabel(i)].filter(Boolean).join(' \u00b7 ');
   count.textContent=(idx+1)+' / '+slides.length;
   link.href='imovel.html?id='+encodeURIComponent(i.id);
  }

  prev.onclick=()=>show(idx-1);
  next.onclick=()=>show(idx+1);

  show(0);

  if(slides.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   timer=setInterval(()=>{
    if(!document.hidden&&!reel.matches(':hover')&&!reel.contains(document.activeElement)){
     show(idx+1);
    }
   },4000);
  }
 }

 function paint(){
  let list=items.filter(i=>
   matches(i)&&
   (!construtora.value||i.construtora===construtora.value)&&
   (!bairro.value||i.bairro===bairro.value)&&
   (!quartos.value||bedrooms(i).includes(Number(quartos.value)))
  );

  if(ordem.value){
   list.sort((a,b)=>{
    const x=Number(a.preco),y=Number(b.preco);
    if(!(x>0))return y>0?1:0;
    if(!(y>0))return -1;
    return ordem.value==='asc'?x-y:y-x;
   });
  }

  for(const {btn,key} of buttons){
   btn.classList.toggle('active',key===category);
   btn.setAttribute('aria-pressed',String(key===category));
  }

  const total=list.length;
  const pages=Math.max(1,Math.ceil(total/size));
  page=Math.min(page,pages-1);

  if(title)title.textContent=total+' op\u00e7\u00f5es de im\u00f3veis'+(construtora.value?' \u00b7 '+construtora.value:'');
  if(summary)summary.textContent='Selecione um empreendimento para conhecer os detalhes.';

  grid.replaceChildren();

  for(const i of list.slice(page*size,(page+1)*size)){
   const card=node('article',null,'launch-card');
   const href='imovel.html?id='+encodeURIComponent(i.id);

   const imageLink=node('a',null,'launch-image');
   imageLink.href=href;

   const image=node('img');
   image.src=i.capa_leve||i.capa_url||imgUrl(i);
   image.alt=i.titulo;
   image.loading='lazy';
   image.onerror=()=>{
    image.onerror=null;
    image.src='assets/capa-indisponivel.svg';
   };

   imageLink.append(image);

   const body=node('div',null,'launch-content');
   body.append(
    node('p',[i.bairro,i.cidade].filter(Boolean).join(' \u00b7 '),'launch-place'),
    node('h3',i.titulo),
    node('strong',priceLabel(i),'ci46price'),
    node('p',bedroomLabel(i)+' \u00b7 '+(areaRange(i)||'Metragem em atualiza\u00e7\u00e3o')),
    node('p',String(i.descricao||'').replace(/https?:\/\/\S+/g,'').slice(0,180))
   );

   const actions=node('div',null,'launch-actions');

   const detail=node('a','Ver empreendimento','launch-primary');
   detail.href=href;

   const lead=node('button','Falar com corretor','launch-secondary');
   lead.type='button';
   lead.dataset.lead=i.id;

   const sim=node('button','Simular parcelas','ci-sim');
   sim.type='button';
   sim.dataset.sim=i.id;

   actions.append(detail,lead,sim);
   body.append(actions);
   card.append(imageLink,body);
   grid.append(card);
  }

  if(!total){
   grid.append(node('p','Nenhum imovel publicado corresponde aos filtros. Consulte nossa equipe.'));
  }

  if(pager){
   pager.replaceChildren();

   const prev=node('button','Anterior');
   const next=node('button','Próxima');
   const count=node('span','Página '+(page+1)+' de '+pages);

   prev.type=next.type='button';
   prev.disabled=page===0;
   next.disabled=page+1>=pages;

   prev.onclick=()=>{page--;paint()};
   next.onclick=()=>{page++;paint()};

   pager.append(prev,count,next);
  }

  carousel(list);
 }

 paint();
 if(construtora.value)setTimeout(()=>(title||grid).scrollIntoView({behavior:'smooth',block:'start'}),400);
}

function initCatalog(items){
 const grid=$('#grid'),busca=$('#busca'),q=$('#quartos'),boxes=$('#ciFilterBoxes');
 const availablePurpose=[...new Set(items.map(i=>String(i.finalidade||'').trim()).filter(Boolean))];
 let finalidade=availablePurpose.includes('comprar')?'comprar':(availablePurpose[0]||'comprar');
 document.querySelectorAll('[data-purpose]').forEach(b=>{b.hidden=availablePurpose.length>0&&!availablePurpose.includes(b.dataset.purpose);});
 const specs=[
  ['construtora','Construtora'],['tipo','Tipo de imóvel'],['bairro','Bairro'],['cidade','Cidade'],
  ['quartos','Dormitórios'],['banheiros','Banheiros'],['vagas','Vagas'],['status','Disponibilidade']
 ];
 const norm=v=>String(v??'').trim();
 const unique=values=>[...new Set(values.map(norm).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 const controls={};
 function makeSelect(key,label,values,first){
   if(!values.length)return null;
   const wrap=document.createElement('label');wrap.className='ci-filter-box';
   const caption=document.createElement('span');caption.textContent=label;
   const select=document.createElement('select');select.setAttribute('aria-label',label);select.dataset.filter=key;
   select.add(new Option(first,''));
   values.forEach(v=>select.add(new Option(v,v)));
   wrap.append(caption,select);boxes.append(wrap);controls[key]=select;select.addEventListener('change',render);return select;
 }
 if(boxes){
   boxes.innerHTML='';
   for(const [key,label] of specs){
     const vals=unique(items.flatMap(i=>fieldValues(i,key)));
     makeSelect(key,label,vals,'Todos');
   }
   // O seletor rápido de dormitórios também usa exclusivamente os valores do catálogo.
   if(q){q.innerHTML='<option value="">Quartos</option>';unique(items.flatMap(i=>options(i,'quartos'))).forEach(v=>q.add(new Option(v+' quarto(s)',v)));}
   if(!boxes.children.length){boxes.innerHTML='<p class="ci-filter-empty">Os filtros detalhados serão exibidos quando houver esses dados cadastrados.</p>';}
 }
 function render(){
   const t=busca?.value.trim().toLocaleLowerCase('pt-BR')||'';
   const list=items.filter(i=>{
     const text=[i.titulo,i.bairro,i.cidade,i.construtora,i.endereco].join(' ').toLocaleLowerCase('pt-BR');
     if(availablePurpose.length&&i.finalidade!==finalidade)return false;
     if(!availablePurpose.length&&finalidade==='alugar'&&i.finalidade!=='alugar')return false;
     if(t&&!text.includes(t))return false;
     if(q?.value&&!options(i,'quartos').includes(Number(q.value)))return false;
     for(const [key,control] of Object.entries(controls)){if(control.value&&!fieldValues(i,key).map(norm).includes(control.value))return false;}
     return true;
   });
   grid.innerHTML=list.map(card).join('');
   $('#contador').textContent=`${list.length} ${list.length===1?'imóvel encontrado':'imóveis encontrados'}`;
   $('#vazio').hidden=!!list.length;
   const lp=list.filter(i=>/planta|lançamento/i.test(i.tipo||'')),lr=list.filter(i=>/pronto/i.test(i.tipo||''));
   $('#vitrinePlanta').innerHTML=lp.length?lp.map(card).join(''):'';
   $('#vitrineProntos').innerHTML=lr.length?lr.map(card).join(''):'';
   $('#vitrinePlantaTitulo').hidden=!lp.length;$('#vitrineProntosTitulo').hidden=!lr.length;
   $('#vitrinePlanta').hidden=!lp.length;$('#vitrineProntos').hidden=!lr.length;
   const buttons=$('#botoesProjetos');buttons.innerHTML='';
   buttons.hidden=true;
 }
 document.querySelectorAll('[data-purpose]').forEach(b=>b.addEventListener('click',()=>{finalidade=b.dataset.purpose;document.querySelectorAll('[data-purpose]').forEach(x=>x.classList.toggle('purpose-active',x===b));render()}));
 $('#buscar').onclick=()=>{$('#imoveis').scrollIntoView({behavior:'smooth'});render()};
 $('#limpar').onclick=()=>{finalidade='comprar';document.querySelectorAll('[data-purpose]').forEach(b=>b.classList.toggle('purpose-active',b.dataset.purpose===finalidade));if(busca)busca.value='';if(q)q.value='';Object.values(controls).forEach(x=>x.value='');render()};
 if(busca)busca.addEventListener('input',render);if(q)q.addEventListener('change',render);
 // Ações permanecem dentro do site; detalhes são exibidos em modal.
 document.addEventListener('click',e=>{
   const detail=e.target.closest('[data-detail]');if(detail){const item=items.find(x=>String(x.id)===detail.dataset.detail);if(item)location.href='imovel.html?id='+encodeURIComponent(item.id);}
   const lead=e.target.closest('[data-lead]');if(lead){const item=items.find(x=>String(x.id)===lead.dataset.lead);const interest=item?.titulo||lead.dataset.lead||'empreendimentos '+marcaCurta();const message=item?contatoImovel(item,'Gostaria de receber informações, valores e condições.'):zap('Olá! Tenho interesse em '+interest+'. Gostaria de conversar com a equipe '+marcaCurta()+'.');document.dispatchEvent(new CustomEvent('cedro:lead',{detail:{url:message,interest}}));}
 });
 render();
}
async function openDetailModal(i){
 const modal=$('#ciDetailModal'),content=$('#ciDetailContent');if(!modal||!content)return;
 modal.hidden=false;document.body.style.overflow='hidden';content.textContent='Carregando fotos do empreendimento…';modal.querySelectorAll('[data-close-detail]').forEach(b=>b.onclick=()=>{modal.hidden=true;document.body.style.overflow='';});
 const token=Symbol();modal.ciRequest=token;try{await carregarMidias(i)}catch(e){if(modal.ciRequest===token&&!modal.hidden)content.textContent='Não foi possível carregar as fotos. Feche e tente novamente.';return;}if(modal.ciRequest!==token||modal.hidden)return;
 const photos=(i.imagens||[]).filter(Boolean);
 const img=photos[0]||imgUrl(i);
 content.innerHTML=`<div class="ci-detail-layout"><div><img class="ci-detail-image" src="${esc(img)}" alt="Imagem de ${esc(i.titulo)}"><div class="ci-detail-thumbs">${photos.slice(1,5).map((p,n)=>`<button type="button" data-photo="${esc(p)}" aria-label="Ver foto ${n+2}"><img src="${esc(p)}" alt=""></button>`).join('')}</div></div><div class="ci-detail-copy"><span class="section-kicker">${esc(i.construtora||'CEDROIPÊ IMÓVEIS')}</span><h2 id="ciDetailTitle">${esc(i.titulo)}</h2><p>${esc([i.bairro,i.cidade].filter(Boolean).join(', ')||'Localização sob consulta')}</p><p>${esc(i.descricao||'Consulte as informações e condições atualizadas com nossa equipe.')}</p><h3>${esc(money(i.preco))}</h3><p>${esc(bedroomLabel(i))} · ${esc(areaRange(i)||'Área em atualização')}</p><div class="ci-detail-actions"><button type="button" class="btn btn-primary" data-lead="${esc(i.id)}">Falar com ${esc(window.CONFIG?.responsavel||'a equipe')} · atendimento humano</button><button type="button" class="btn btn-outline ci-sim" data-sim="${esc(i.id)}">Simular parcelas</button></div><small>Valores, unidades e condições sujeitos à confirmação. Atendimento realizado pela ${esc(marcaCurta())}.</small></div></div>`;
 const gallery=document.createElement('div');gallery.className='ci-category-gallery';
 for(const cat of [...new Set((i.midias||[]).map(m=>m.categoria||'Mídias'))]){
  const section=document.createElement('details');const label=document.createElement('summary');const group=i.midias.filter(m=>(m.categoria||'Mídias')===cat);label.textContent=cat+' ('+group.length+')';section.append(label);
  const grid=document.createElement('div');grid.className='ci-category-grid';section.append(grid);section.addEventListener('toggle',()=>{if(!section.open||grid.children.length)return;for(const m of group){if(isVideo(m.url)){const v=document.createElement('video');v.controls=true;v.preload='none';v.src=m.url;grid.append(v);}else{const b=document.createElement('button');b.type='button';const im=document.createElement('img');im.loading='lazy';im.src=m.url;im.alt=m.descricao||cat;b.append(im);b.onclick=()=>{content.querySelector('.ci-detail-image').src=m.url;};grid.append(b);}}});gallery.append(section);
 }
 content.append(gallery);
 content.querySelectorAll('[data-photo]').forEach(b=>b.addEventListener('click',()=>{content.querySelector('.ci-detail-image').src=b.dataset.photo;}));
 modal.hidden=false;document.body.style.overflow='hidden';
 modal.querySelectorAll('[data-close-detail]').forEach(b=>b.onclick=()=>{modal.hidden=true;document.body.style.overflow='';});
}

async function initDetail(items){
 const id=new URLSearchParams(location.search).get('id')||new URLSearchParams(location.search).get('imovel');const el=$('#detalhe');let i=items.find(x=>String(x.id)===id);
 // V63: link de campanha abre o imóvel mesmo se a lista não carregou ou veio filtrada nesta aba
 if(!i&&id&&/^[0-9a-f-]{36}$/i.test(id)){for(let t=0;t<2&&!i;t++){try{const r=await fetch('/api/catalogo?id='+encodeURIComponent(id),{cache:'no-store'});const rows=r.ok?await r.json():[];const x=Array.isArray(rows)&&rows.find(y=>String(y.id)===id);if(x)i={...x,id:String(x.id),imagens:(x.midias||[]).filter(m=>!isVideo(m.url)).map(m=>m.url),caracteristicas:Array.isArray(x.caracteristicas)?x.caracteristicas:[],status:(!x.status||/^[a-z_]+$/.test(x.status))?'Consulte disponibilidade':x.status};}catch(e){}if(!i)await new Promise(ok=>setTimeout(ok,800));}if(i)items.push(i);}
 if(!i){el.innerHTML='<h1>Imóvel não encontrado ou catálogo indisponível</h1><a href="index.html#imoveis">Voltar ao catálogo</a>';return;}
 try{await carregarMidias(i)}catch(e){console.error(e)}
 {const d=String(i.dormitorios_texto||i.quartos||'').trim(),o=[i.bairro,i.cidade].filter(Boolean).join(', ');document.title=i.titulo+': '+(i.tipo||'Imóvel').toLowerCase()+(d?' de '+d+(d==='1'?' quarto':' quartos'):'')+(o?' em '+o:'')+' | '+marca();}
 const photoEntries=(i.midias||[]).filter(m=>!isVideo(m.url)&&!isPlant(m)&&mediaUrl(m.url)).map(m=>({url:mediaUrl(m.url),categoria:m.categoria||'Fotos'}));
 if(!photoEntries.length)for(const url of (i.imagens||[]).map(mediaUrl).filter(Boolean))photoEntries.push({url,categoria:'Fotos'});
 const photos=[...new Set(photoEntries.map(x=>x.url))];const price=Number(i.preco)>0;const loc=[i.bairro,i.cidade,i.uf].filter(Boolean).join(' · ');
 const rotulo=c=>{const t=String(c||'Fotos').replace(/^\d+\s*[-_.]\s*/,'').replace(/[-_]+/g,' ').trim().toLowerCase();const fix={'areas de lazer':'Áreas de lazer','area de lazer':'Área de lazer','localizacao':'Localização','implantacao':'Implantação','fachadas':'Fachadas','decorados':'Decorados','plantas':'Plantas','fotos':'Fotos'};return fix[t]||t.charAt(0).toUpperCase()+t.slice(1)};
 photoEntries.forEach(x=>x.categoria=rotulo(x.categoria));
 const galleryGroups=[...new Set(photoEntries.map(x=>x.categoria))].map(category=>[category,photoEntries.filter(x=>x.categoria===category)]);
 const galleryHtml=photos.length?`<section class="ci40-gallery" aria-label="Galeria organizada do empreendimento"><div class="ci40-gallery-head"><div><span class="kicker">GALERIA DO EMPREENDIMENTO</span><h2>Fotos organizadas por ambiente</h2></div><span>${photos.length} ${photos.length===1?'imagem':'imagens'}</span></div>${galleryGroups.map(([category,entries])=>`<div class="ci40-group"><h3>${esc(category)} <small>${entries.length}</small></h3><div class="ci40-thumbs">${entries.map((entry,n)=>`<button type="button" data-ci40-photo="${esc(entry.url)}" aria-label="Abrir ${esc(category)}, imagem ${n+1}"><img loading="lazy" src="${esc(entry.url)}" alt="${esc(category)} de ${esc(i.titulo)}"></button>`).join('')}</div></div>`).join('')}</section>`:'';
 const fact=(label,value)=>`<div><small>${label}</small><strong>${esc(value??'Em atualização')}</strong></div>`;
 const description=String(i.descricao||'Informações complementares em atualização.').replace(/https?:\/\/\S+/gi,'').trim();
 el.innerHTML=`<section class="ci36-hero" aria-label="Carrossel de fotos"><div class="ci36-stage">${photos.length?'<img class="ci36-photo" alt="Foto do empreendimento">':'<p>Fotos em atualização</p>'}</div>${photos.length>1?'<button class="ci36-prev" aria-label="Foto anterior">‹</button><button class="ci36-next" aria-label="Próxima foto">›</button><div class="ci36-controls"><span class="ci36-count"></span><button class="ci36-pause">Pausar</button></div>':''}</section>
 <section class="ci36-heading"><div><span class="kicker">${esc(i.construtora||marca())}</span><h1>${esc(i.titulo)}</h1><p>${esc(loc)}</p></div><div class="ci36-price"><small>${price?'A partir de':'Preço inicial em atualização'}</small><strong>${price?esc(money(i.preco)):'Valor não confirmado'}</strong><small>Valores e disponibilidade sujeitos à confirmação.</small></div></section>
 <section class="ci36-facts">${fact('Dormitórios',optionText(i,'quartos'))}${fact('Área',areaRange(i))}${fact('Tipo',i.tipo)}${fact('Status',i.status)}${fact('Banheiros',optionText(i,'banheiros'))}${fact('Vagas',optionText(i,'vagas'))}${i.previsao_entrega?fact('Previsão de entrega',String(i.previsao_entrega).slice(0,10).split('-').reverse().join('/')):''}</section>
 <section class="ci36-actions"><button class="btn btn-primary" data-sim="${esc(i.id)}">Simular financiamento</button><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de consultar entrada e subsídio.'))}">Entrada e subsídio</a><a class="btn btn-primary" href="${esc(contatoImovel(i,'Gostaria de agendar uma visita.'))}">Agendar visita</a><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de informações sobre documentação e contrato.',true))}">Contratos e documentação</a><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de falar com a equipe comercial.'))}">Falar com ${esc(window.CONFIG?.responsavel||'a equipe')}</a></section>
 ${galleryHtml}<section class="ci36-info"><article><h2>Sobre o empreendimento</h2><p>${esc(description||'Informações complementares em atualização.')}</p>${i.caracteristicas?.length?'<h3>Diferenciais</h3><div class="chips">'+i.caracteristicas.map(x=>`<span>${esc(x)}</span>`).join('')+'</div>':''}</article><article><h2>Compra e documentação</h2><p>Consulte condições de entrada, financiamento, análise de crédito e documentação. A equipe técnica orienta sobre o contrato aplicável antes da assinatura.</p><p>Atendimento humano · CRECI-SP 335746.</p></article></section>${videosHtml(i)?'<section><h2>Vídeos</h2><div class="v181-videos">'+videosHtml(i)+'</div></section>':''}`;
 if(i.plantas?.length){const plantas=document.createElement('section');plantas.className='ci36-plants';plantas.innerHTML='<h2>Plantas do empreendimento</h2><div class="ci-category-grid">'+i.plantas.map((src,n)=>`<a href="${esc(src)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(src)}" alt="Planta ${n+1} de ${esc(i.titulo)}"></a>`).join('')+'</div>';el.append(plantas)}
 if(!photos.length)return;const img=el.querySelector('.ci36-photo');let index=0,timer,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;const count=el.querySelector('.ci36-count'),pause=el.querySelector('.ci36-pause');
 function show(n){index=(n+photos.length)%photos.length;img.src=photos[index];img.alt=`Foto ${index+1} de ${i.titulo}`;if(count)count.textContent=`${index+1} / ${photos.length}`;el.querySelectorAll('[data-ci40-photo]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.ci40Photo===photos[index])));}
 function start(){clearInterval(timer);if(!paused&&photos.length>1&&!document.hidden)timer=setInterval(()=>show(index+1),2000);if(pause)pause.textContent=paused?'Reproduzir':'Pausar';}
 el.querySelectorAll('[data-ci40-photo]').forEach(b=>b.onclick=()=>{const n=photos.indexOf(b.dataset.ci40Photo);if(n>=0){show(n);paused=true;start();el.querySelector('.ci36-hero').scrollIntoView({behavior:'smooth',block:'center'})}});
 show(0);if(pause){pause.onclick=()=>{paused=!paused;start()};el.querySelector('.ci36-prev').onclick=()=>{show(index-1);start()};el.querySelector('.ci36-next').onclick=()=>{show(index+1);start()};document.addEventListener('visibilitychange',start);start();}
}
function initFeatured(items){const box=$('#featured');if(!box)return;const priced=items.filter(i=>Number(i.preco)>0);const list=priced.filter(i=>i.destaque);const all=list.length?list:priced.length?priced:items;if(!all.length){box.innerHTML='<p>Novos imóveis serão divulgados em breve.</p>';return;}let idx=0;function render(){const i=all[idx];box.innerHTML=`<div class="featured-photo"><img src="${esc(imgUrl(i))}" alt="Imagem de ${esc(i.titulo)}"><span class="featured-badge">EM DESTAQUE</span></div><div class="featured-copy"><div class="featured-kicker">${esc(i.construtora||'Empreendimento')} · ${esc(i.bairro||'')}</div><h3>${esc(i.titulo)}</h3><p>${esc(i.descricao||'Consulte as informações deste empreendimento.')}</p><div class="featured-stats"><span>⌂ ${esc(bedroomLabel(i))}</span><span>▦ ${esc(areaRange(i)||'Área em atualização')}</span><span>⌖ ${esc(i.cidade||'')}</span></div><div class="featured-price">${esc(priceLabel(i))}</div><div class="featured-buttons"><button class="btn btn-primary" type="button" data-detail="${esc(i.id)}">Conhecer empreendimento →</button><button class="btn btn-outline" type="button" data-lead="${esc(i.id)}">☎ Tenho interesse</button></div><small>Preços, imagens e disponibilidade sujeitos a confirmação.</small></div>`;}$('#slidePrev').onclick=()=>{idx=(idx-1+all.length)%all.length;render()};$('#slideNext').onclick=()=>{idx=(idx+1)%all.length;render()};render();}
function initLead(){const f=$('#leadForm');if(!f)return;f.addEventListener('submit',e=>{e.preventDefault();const nome=$('#leadNome').value.trim(),reg=$('#leadRegiao').value.trim(),tipo=$('#leadTipo').value;if(!nome)return;const msg=`Olá! Meu nome é ${nome}. Procuro: ${tipo}. Região de interesse: ${reg||'a definir'}. Gostaria de conhecer as opções disponíveis. Aguardo seu retorno assim que possível.`;document.dispatchEvent(new CustomEvent('cedro:lead',{detail:{url:zap(msg),interest:msg}}));});}
wireZap();const items=(await getImoveis()).sort((a,b)=>completeness(b)-completeness(a));
const first=items.find(i=>i.imagens.length);if(first){const hero=$('.hero-visual img');if(hero){hero.src=imgUrl(first);hero.alt=first.titulo;}const label=$('.hero-photo-label');if(label){label.innerHTML='<span>'+esc(first.construtora)+'</span><strong>'+esc(first.titulo)+'</strong><small>'+esc([first.bairro,first.cidade].filter(Boolean).join(' · '))+'</small><strong>'+esc(priceLabel(first))+'</strong><small>'+esc(bedroomLabel(first))+'</small>';}const reel=$('#reelPhoto');if(reel){reel.src=imgUrl(first);reel.alt=first.titulo;$('#reelTitle').textContent=first.titulo;$('#reelOpen').dataset.detail=first.id;}}window.cedroImoveis=items;renderLaunches(items);initFeatured(items);initLead();if($('#grid'))initCatalog(items);if($('#detalhe'))await initDetail(items);window.dispatchEvent(new CustomEvent("cedro:imoveis"));


