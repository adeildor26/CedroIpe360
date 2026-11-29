const cfg=window.CONFIG, demo=window.DEMO_IMOVEIS;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const zap=(txt='OlÃ¡! Vi os empreendimentos no site CedroIpÃª ImÃ³veis e gostaria de mais informaÃ§Ãµes.')=>`https://wa.me/${cfg.whatsappAdeildo||cfg.whatsapp}?text=${encodeURIComponent(txt)}`;
const money=v=>!(Number(v)>0)?'Consulte valores':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const priceLabel=i=>Number(i.preco)>0?((i.finalidade==='alugar'?'Aluguel: ':'A partir de ')+money(i.preco)):'PreÃ§o em atualizaÃ§Ã£o';
const area=v=>v==null?'Consulte':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2})+' mÂ²';
// HF-045: commercial facts from approved API fields.
const options=(i,k)=>{const fields={quartos:'dormitorios_opcoes',banheiros:'banheiros_opcoes',vagas:'vagas_opcoes'};const a=i[fields[k]];if(Array.isArray(a)&&a.length)return [...new Set(a.filter(v=>v!==null&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=(k==='quartos'?1:0)).map(Number))].sort((a,b)=>a-b);const v=i[k];return v!=null&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=(k==='quartos'?1:0)?[Number(v)]:[];};
const optionText=(i,k)=>options(i,k).join(' e ')||null;
const bedroomLabel=i=>optionText(i,'quartos')?optionText(i,'quartos')+' dormitÃ³rio(s)':'DormitÃ³rios em atualizaÃ§Ã£o';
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
  const rows=await res.json();if(!Array.isArray(rows))throw Error('Resposta invÃ¡lida');
  const items=rows.map(r=>({...r,id:String(r.id),finalidade:/alug|locaÃ§/i.test(r.tipo||'')?'alugar':'comprar',imagens:(r.midias||[]).length?r.midias.filter(m=>!isVideo(m.url)).map(m=>m.url):(Array.isArray(r.imagens)?r.imagens:[]),caracteristicas:Array.isArray(r.caracteristicas)?r.caracteristicas:[],status:r.status||'Consulte disponibilidade'}));
  if(status)status.textContent=items.length+' empreendimentos publicados no catÃ¡logo.';
  return items;
 }catch(e){if(status)status.textContent='CatÃ¡logo temporariamente indisponÃ­vel. Tente novamente.';console.error(e);return [];}
}
function isVideo(url){try{return new URL(url,location.href).pathname.toLowerCase().endsWith('.mp4')}catch{return false}}
function isPlant(media){return /planta/i.test(media?.categoria||'')||/\/plantas\//i.test(media?.storage_path||'')}
async function carregarMidias(i){
 const res=await fetch('/api/catalogo?id='+encodeURIComponent(i.id),{cache:'no-store'});
 if(!res.ok)throw Error('Galeria indisponÃ­vel');
 const rows=await res.json();const r=rows.find(x=>String(x.id)===String(i.id));if(!r)throw Error('Empreendimento nÃ£o disponÃ­vel');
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
function contatoImovel(i,acao,tecnico=false){const nome=i.titulo||'Empreendimento';const local=[i.bairro,i.cidade].filter(Boolean).join(', ');const texto=`OlÃ¡! Tenho interesse no empreendimento ${nome}${local?' ('+local+')':''}. ${acao} Vi no site CedroIpÃª ImÃ³veis.`;return 'https://wa.me/'+(tecnico?cfg.whatsappTecnico:cfg.whatsappAdeildo||cfg.whatsapp)+'?text='+encodeURIComponent(texto)}
function card(i){return `<article class="property"><button type="button" class="property-image" data-detail="${esc(i.id)}" aria-label="Ver detalhes de ${esc(i.titulo)}"><img loading="lazy" src="${esc(imgUrl(i))}" alt="Imagem do imÃ³vel ${esc(i.titulo)}"><span class="tag">${esc(i.tipo||'Empreendimento')}</span></button><div class="property-body"><div class="property-location">${esc([i.bairro,i.cidade].filter(Boolean).join(', '))}${i.construtora?' Â· '+esc(i.construtora):''}</div><h3>${esc(i.titulo)}</h3><div class="property-meta"><span>âŒ‚ ${esc(bedroomLabel(i))}</span><span>â–§ ${esc(areaRange(i)||'Ãrea em atualizaÃ§Ã£o')}</span></div><div class="property-bottom"><div><div><b style="font-size:1.25rem;color:#102747">${esc(priceLabel(i))}</b></div></div><button type="button" class="ci-text-button" data-detail="${esc(i.id)}">Ver detalhes</button></div><div class="ci-card-actions"><button type="button" class="btn btn-primary" data-lead="${esc(i.id)}">Falar com Adeildo Â· atendimento humano</button><button type="button" class="btn btn-outline ci-sim" data-sim="${esc(i.id)}">Simular parcelas</button></div></div></article>`}

function wireZap(){for(const id of ['#navZap','#ctaZap','#topZap','#stripZap','#floatZap','#mobileZap'])if($(id))$(id).href=zap();if($('#navZapTecnico'))$('#navZapTecnico').href='https://wa.me/'+cfg.whatsappTecnico;if($('#creciFooter')&&cfg.creci)$('#creciFooter').textContent='CRECI '+cfg.creci+' Â· '+(cfg.creciResponsavel||'');}
function renderLaunches(items){const grid=$('#launchesGrid');if(!grid)return;const title=$('#launchesTitle'),summary=$('#launchesSummary');const count=items.length;if(title)title.textContent=`${count} opÃ§Ãµes de imÃ³veis`;if(summary)summary.textContent=`Consulte ${count} opÃ§Ãµes disponÃ­veis no catÃ¡logo e fale diretamente com nossa equipe.`;let page=0;const size=6;const pager=$('#catalogPager');function paint(){const visible=items.slice(page*size,(page+1)*size);grid.innerHTML=visible.map(i=>{const image=imgUrl(i);const name=i.titulo||'Empreendimento';const place=[i.bairro,i.cidade].filter(Boolean).join(' Â· ')||'LocalizaÃ§Ã£o sob consulta';return `<article class="launch-card"><a class="launch-image" aria-label="Ver ${esc(name)}" href="imovel.html?id=${encodeURIComponent(i.id)}"><img data-cover-id="${esc(i.id)}" src="${esc(image)}" alt="Imagem de ${esc(name)}" loading="lazy" onerror="this.onerror=null;this.src='assets/capa-indisponivel.svg'"><span>EMPREENDIMENTO</span></a><div class="launch-content"><p class="launch-place">${esc(place)}</p><h3>${esc(name)}</h3><strong style="display:block;font-size:1.25rem;color:#102747">${esc(priceLabel(i))}</strong><p>${esc(bedroomLabel(i))} Â· ${esc(areaRange(i)||'Ãrea em atualizaÃ§Ã£o')}</p><p>${esc(String(i.descricao||'InformaÃ§Ãµes complementares em atualizaÃ§Ã£o.').replace(/https?:\/\/\S+/gi,'').trim())}</p><div class="launch-actions"><a class="launch-primary" href="imovel.html?id=${encodeURIComponent(i.id)}">Ver empreendimento</a><button type="button" class="launch-secondary" data-lead="${esc(i.id)}">Falar com Adeildo Â· atendimento humano</button><button type="button" class="ci-sim" data-sim="${esc(i.id)}">Simular parcelas</button></div></div></article>`}).join(');visible.filter(i=>!i.imagens?.length).forEach(i=>carregarCapa(i).then(()=>{const image=grid.querySelector(`[data-cover-id="${i.id}"]`);if(image&&i.imagens?.length)image.src=imgUrl(i)}));if(pager){pager.innerHTML=`<button type="button" ${page===0?'disabled':''} data-step="-1">â€¹ Anterior</button><span>PÃ¡gina ${page+1} de ${Math.max(1,Math.ceil(count/size))}</span><button type="button" ${page+1>=Math.ceil(count/size)?'disabled':''} data-step="1">PrÃ³xima â€º</button>`;pager.querySelectorAll('button').forEach(b=>b.onclick=()=>{page+=Number(b.dataset.step);paint()})}}paint();}

function initCatalog(items){
 const grid=$('#grid'),busca=$('#busca'),q=$('#quartos'),boxes=$('#ciFilterBoxes');
 const availablePurpose=[...new Set(items.map(i=>String(i.finalidade||'').trim()).filter(Boolean))];
 let finalidade=availablePurpose.includes('comprar')?'comprar':(availablePurpose[0]||'comprar');
 document.querySelectorAll('[data-purpose]').forEach(b=>{b.hidden=availablePurpose.length>0&&!availablePurpose.includes(b.dataset.purpose);});
 const specs=[
  ['construtora','Construtora'],['tipo','Tipo de imÃ³vel'],['bairro','Bairro'],['cidade','Cidade'],
  ['quartos','DormitÃ³rios'],['banheiros','Banheiros'],['vagas','Vagas'],['status','Disponibilidade']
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
   // O seletor rÃ¡pido de dormitÃ³rios tambÃ©m usa exclusivamente os valores do catÃ¡logo.
   if(q){q.innerHTML='<option value="">Quartos</option>';unique(items.flatMap(i=>options(i,'quartos'))).forEach(v=>q.add(new Option(v+' quarto(s)',v)));}
   if(!boxes.children.length){boxes.innerHTML='<p class="ci-filter-empty">Os filtros detalhados serÃ£o exibidos quando houver esses dados cadastrados.</p>';}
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
   $('#contador').textContent=`${list.length} ${list.length===1?'imÃ³vel encontrado':'imÃ³veis encontrados'}`;
   $('#vazio').hidden=!!list.length;
   const lp=list.filter(i=>/planta|lanÃ§amento/i.test(i.tipo||'')),lr=list.filter(i=>/pronto/i.test(i.tipo||''));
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
 // AÃ§Ãµes permanecem dentro do site; detalhes sÃ£o exibidos em modal.
 document.addEventListener('click',e=>{
   const detail=e.target.closest('[data-detail]');if(detail){const item=items.find(x=>String(x.id)===detail.dataset.detail);if(item)location.href='imovel.html?id='+encodeURIComponent(item.id);}
   const lead=e.target.closest('[data-lead]');if(lead){const item=items.find(x=>String(x.id)===lead.dataset.lead);const interest=item?.titulo||lead.dataset.lead||'empreendimentos CedroIpÃª';const message=item?contatoImovel(item,'Gostaria de receber informaÃ§Ãµes, valores e condiÃ§Ãµes.'):zap('OlÃ¡! Tenho interesse em '+interest+'. Gostaria de conversar com a equipe CedroIpÃª.');document.dispatchEvent(new CustomEvent('cedro:lead',{detail:{url:message,interest}}));}
 });
 render();
}
async function openDetailModal(i){
 const modal=$('#ciDetailModal'),content=$('#ciDetailContent');if(!modal||!content)return;
 modal.hidden=false;document.body.style.overflow='hidden';content.textContent='Carregando fotos do empreendimentoâ€¦';modal.querySelectorAll('[data-close-detail]').forEach(b=>b.onclick=()=>{modal.hidden=true;document.body.style.overflow='';});
 const token=Symbol();modal.ciRequest=token;try{await carregarMidias(i)}catch(e){if(modal.ciRequest===token&&!modal.hidden)content.textContent='NÃ£o foi possÃ­vel carregar as fotos. Feche e tente novamente.';return;}if(modal.ciRequest!==token||modal.hidden)return;
 const photos=(i.imagens||[]).filter(Boolean);
 const img=photos[0]||imgUrl(i);
 content.innerHTML=`<div class="ci-detail-layout"><div><img class="ci-detail-image" src="${esc(img)}" alt="Imagem de ${esc(i.titulo)}"><div class="ci-detail-thumbs">${photos.slice(1,5).map((p,n)=>`<button type="button" data-photo="${esc(p)}" aria-label="Ver foto ${n+2}"><img src="${esc(p)}" alt=""></button>`).join('')}</div></div><div class="ci-detail-copy"><span class="section-kicker">${esc(i.construtora||'CEDROIPÃŠ IMÃ“VEIS')}</span><h2 id="ciDetailTitle">${esc(i.titulo)}</h2><p>${esc([i.bairro,i.cidade].filter(Boolean).join(', ')||'LocalizaÃ§Ã£o sob consulta')}</p><p>${esc(i.descricao||'Consulte as informaÃ§Ãµes e condiÃ§Ãµes atualizadas com nossa equipe.')}</p><h3>${esc(money(i.preco))}</h3><p>${esc(bedroomLabel(i))} Â· ${esc(areaRange(i)||'Ãrea em atualizaÃ§Ã£o')}</p><div class="ci-detail-actions"><button type="button" class="btn btn-primary" data-lead="${esc(i.id)}">Falar com Adeildo Â· atendimento humano</button><button type="button" class="btn btn-outline ci-sim" data-sim="${esc(i.id)}">Simular parcelas</button></div><small>Valores, unidades e condiÃ§Ãµes sujeitos Ã  confirmaÃ§Ã£o. Atendimento realizado pela CedroIpÃª.</small></div></div>`;
 const gallery=document.createElement('div');gallery.className='ci-category-gallery';
 for(const cat of [...new Set((i.midias||[]).map(m=>m.categoria||'MÃ­dias'))]){
  const section=document.createElement('details');const label=document.createElement('summary');const group=i.midias.filter(m=>(m.categoria||'MÃ­dias')===cat);label.textContent=cat+' ('+group.length+')';section.append(label);
  const grid=document.createElement('div');grid.className='ci-category-grid';section.append(grid);section.addEventListener('toggle',()=>{if(!section.open||grid.children.length)return;for(const m of group){if(isVideo(m.url)){const v=document.createElement('video');v.controls=true;v.preload='none';v.src=m.url;grid.append(v);}else{const b=document.createElement('button');b.type='button';const im=document.createElement('img');im.loading='lazy';im.src=m.url;im.alt=m.descricao||cat;b.append(im);b.onclick=()=>{content.querySelector('.ci-detail-image').src=m.url;};grid.append(b);}}});gallery.append(section);
 }
 content.append(gallery);
 content.querySelectorAll('[data-photo]').forEach(b=>b.addEventListener('click',()=>{content.querySelector('.ci-detail-image').src=b.dataset.photo;}));
 modal.hidden=false;document.body.style.overflow='hidden';
 modal.querySelectorAll('[data-close-detail]').forEach(b=>b.onclick=()=>{modal.hidden=true;document.body.style.overflow='';});
}

async function initDetail(items){
 const id=new URLSearchParams(location.search).get('id')||new URLSearchParams(location.search).get('imovel');const el=$('#detalhe');let i=items.find(x=>String(x.id)===id);
 if(!i){el.innerHTML='<h1>ImÃ³vel nÃ£o encontrado ou catÃ¡logo indisponÃ­vel</h1><a href="index.html#imoveis">Voltar ao catÃ¡logo</a>';return;}
 try{await carregarMidias(i)}catch(e){console.error(e)}
 document.title=i.titulo+' | CedroIpÃª ImÃ³veis';
 const photoEntries=(i.midias||[]).filter(m=>!isVideo(m.url)&&!isPlant(m)&&mediaUrl(m.url)).map(m=>({url:mediaUrl(m.url),categoria:m.categoria||'Fotos'}));
 if(!photoEntries.length)for(const url of (i.imagens||[]).map(mediaUrl).filter(Boolean))photoEntries.push({url,categoria:'Fotos'});
 const photos=[...new Set(photoEntries.map(x=>x.url))];const price=Number(i.preco)>0;const loc=[i.bairro,i.cidade,i.uf].filter(Boolean).join(' Â· ');
 const galleryGroups=[...new Set(photoEntries.map(x=>x.categoria))].map(category=>[category,photoEntries.filter(x=>x.categoria===category)]);
 const galleryHtml=photos.length?`<section class="ci40-gallery" aria-label="Galeria organizada do empreendimento"><div class="ci40-gallery-head"><div><span class="kicker">GALERIA DO EMPREENDIMENTO</span><h2>Fotos organizadas por ambiente</h2></div><span>${photos.length} ${photos.length===1?'imagem':'imagens'}</span></div>${galleryGroups.map(([category,entries])=>`<div class="ci40-group"><h3>${esc(category)} <small>${entries.length}</small></h3><div class="ci40-thumbs">${entries.map((entry,n)=>`<button type="button" data-ci40-photo="${esc(entry.url)}" aria-label="Abrir ${esc(category)}, imagem ${n+1}"><img loading="lazy" src="${esc(entry.url)}" alt="${esc(category)} de ${esc(i.titulo)}"></button>`).join('')}</div></div>`).join('')}</section>`:'';
 const fact=(label,value)=>`<div><small>${label}</small><strong>${esc(value??'Em atualizaÃ§Ã£o')}</strong></div>`;
 const description=String(i.descricao||'InformaÃ§Ãµes complementares em atualizaÃ§Ã£o.').replace(/https?:\/\/\S+/gi,'').trim();
 el.innerHTML=`<section class="ci36-hero" aria-label="Carrossel de fotos"><div class="ci36-stage">${photos.length?'<img class="ci36-photo" alt="Foto do empreendimento">':'<p>Fotos em atualizaÃ§Ã£o</p>'}</div>${photos.length>1?'<button class="ci36-prev" aria-label="Foto anterior">â€¹</button><button class="ci36-next" aria-label="PrÃ³xima foto">â€º</button><div class="ci36-controls"><span class="ci36-count"></span><button class="ci36-pause">Pausar</button></div>':''}</section>
 ${galleryHtml}<section class="ci36-heading"><div><span class="kicker">${esc(i.construtora||'CedroIpÃª ImÃ³veis')}</span><h1>${esc(i.titulo)}</h1><p>${esc(loc)}</p></div><div class="ci36-price"><small>${price?'A partir de':'PreÃ§o inicial em atualizaÃ§Ã£o'}</small><strong>${price?esc(money(i.preco)):'Valor nÃ£o confirmado'}</strong><small>Valores e disponibilidade sujeitos Ã  confirmaÃ§Ã£o.</small></div></section>
 <section class="ci36-facts">${fact('DormitÃ³rios',optionText(i,'quartos'))}${fact('Ãrea',areaRange(i))}${fact('Tipo',i.tipo)}${fact('Status',i.status)}${fact('Banheiros',optionText(i,'banheiros'))}${fact('Vagas',optionText(i,'vagas'))}${i.previsao_entrega?fact('PrevisÃ£o de entrega',String(i.previsao_entrega).slice(0,10).split('-').reverse().join('/')):''}</section>
 <section class="ci36-actions"><button class="btn btn-primary" data-sim="${esc(i.id)}">Simular financiamento</button><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de consultar entrada e subsÃ­dio.'))}">Entrada e subsÃ­dio</a><a class="btn btn-primary" href="${esc(contatoImovel(i,'Gostaria de agendar uma visita.'))}">Agendar visita</a><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de informaÃ§Ãµes sobre documentaÃ§Ã£o e contrato.',true))}">Contratos e documentaÃ§Ã£o</a><a class="btn btn-outline" href="${esc(contatoImovel(i,'Gostaria de falar com a equipe comercial.'))}">Falar com Adeildo</a></section>
 <section class="ci36-info"><article><h2>Sobre o empreendimento</h2><p>${esc(description||'InformaÃ§Ãµes complementares em atualizaÃ§Ã£o.')}</p>${i.caracteristicas?.length?'<h3>Diferenciais</h3><div class="chips">'+i.caracteristicas.map(x=>`<span>${esc(x)}</span>`).join('')+'</div>':''}</article><article><h2>Compra e documentaÃ§Ã£o</h2><p>Consulte condiÃ§Ãµes de entrada, financiamento, anÃ¡lise de crÃ©dito e documentaÃ§Ã£o. A equipe tÃ©cnica orienta sobre o contrato aplicÃ¡vel antes da assinatura.</p><p>Atendimento humano Â· CRECI-SP 317363.</p></article></section>${videosHtml(i)?'<section><h2>VÃ­deos</h2><div class="v181-videos">'+videosHtml(i)+'</div></section>':''}`;
 if(i.plantas?.length){const plantas=document.createElement('section');plantas.className='ci36-plants';plantas.innerHTML='<h2>Plantas do empreendimento</h2><div class="ci-category-grid">'+i.plantas.map((src,n)=>`<a href="${esc(src)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(src)}" alt="Planta ${n+1} de ${esc(i.titulo)}"></a>`).join('')+'</div>';el.append(plantas)}
 if(!photos.length)return;const img=el.querySelector('.ci36-photo');let index=0,timer,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;const count=el.querySelector('.ci36-count'),pause=el.querySelector('.ci36-pause');
 function show(n){index=(n+photos.length)%photos.length;img.src=photos[index];img.alt=`Foto ${index+1} de ${i.titulo}`;if(count)count.textContent=`${index+1} / ${photos.length}`;el.querySelectorAll('[data-ci40-photo]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.ci40Photo===photos[index])));}
 function start(){clearInterval(timer);if(!paused&&photos.length>1&&!document.hidden)timer=setInterval(()=>show(index+1),2000);if(pause)pause.textContent=paused?'Reproduzir':'Pausar';}
 el.querySelectorAll('[data-ci40-photo]').forEach(b=>b.onclick=()=>{const n=photos.indexOf(b.dataset.ci40Photo);if(n>=0){show(n);paused=true;start();el.querySelector('.ci36-hero').scrollIntoView({behavior:'smooth',block:'center'})}});
 show(0);if(pause){pause.onclick=()=>{paused=!paused;start()};el.querySelector('.ci36-prev').onclick=()=>{show(index-1);start()};el.querySelector('.ci36-next').onclick=()=>{show(index+1);start()};document.addEventListener('visibilitychange',start);start();}
}
function initFeatured(items){const box=$('#featured');if(!box)return;const priced=items.filter(i=>Number(i.preco)>0);const list=priced.filter(i=>i.destaque);const all=list.length?list:priced.length?priced:items;if(!all.length){box.innerHTML='<p>Novos imÃ³veis serÃ£o divulgados em breve.</p>';return;}let idx=0;function render(){const i=all[idx];box.innerHTML=`<div class="featured-photo"><img src="${esc(imgUrl(i))}" alt="Imagem de ${esc(i.titulo)}"><span class="featured-badge">EM DESTAQUE</span></div><div class="featured-copy"><div class="featured-kicker">${esc(i.construtora||'Empreendimento')} Â· ${esc(i.bairro||'')}</div><h3>${esc(i.titulo)}</h3><p>${esc(i.descricao||'Consulte as informaÃ§Ãµes deste empreendimento.')}</p><div class="featured-stats"><span>âŒ‚ ${esc(bedroomLabel(i))}</span><span>â–¦ ${esc(areaRange(i)||'Ãrea em atualizaÃ§Ã£o')}</span><span>âŒ– ${esc(i.cidade||'')}</span></div><div class="featured-price">${esc(priceLabel(i))}</div><div class="featured-buttons"><button class="btn btn-primary" type="button" data-detail="${esc(i.id)}">Conhecer empreendimento â†’</button><button class="btn btn-outline" type="button" data-lead="${esc(i.id)}">â˜Ž Tenho interesse</button></div><small>PreÃ§os, imagens e disponibilidade sujeitos a confirmaÃ§Ã£o.</small></div>`;}$('#slidePrev').onclick=()=>{idx=(idx-1+all.length)%all.length;render()};$('#slideNext').onclick=()=>{idx=(idx+1)%all.length;render()};render();}
function initLead(){const f=$('#leadForm');if(!f)return;f.addEventListener('submit',e=>{e.preventDefault();const nome=$('#leadNome').value.trim(),reg=$('#leadRegiao').value.trim(),tipo=$('#leadTipo').value;if(!nome)return;const msg=`OlÃ¡! Meu nome Ã© ${nome}. Procuro: ${tipo}. RegiÃ£o de interesse: ${reg||'a definir'}. Gostaria de conhecer as opÃ§Ãµes disponÃ­veis. Aguardo seu retorno assim que possÃ­vel.`;document.dispatchEvent(new CustomEvent('cedro:lead',{detail:{url:zap(msg),interest:msg}}));});}
wireZap();const items=(await getImoveis()).sort((a,b)=>completeness(b)-completeness(a));
const first=items.find(i=>i.imagens.length);if(first){const hero=$('.hero-visual img');if(hero){hero.src=imgUrl(first);hero.alt=first.titulo;}const label=$('.hero-photo-label');if(label){label.innerHTML='<span>'+esc(first.construtora)+'</span><strong>'+esc(first.titulo)+'</strong><small>'+esc([first.bairro,first.cidade].filter(Boolean).join(' Â· '))+'</small><strong>'+esc(priceLabel(first))+'</strong><small>'+esc(bedroomLabel(first))+'</small>';}const reel=$('#reelPhoto');if(reel){reel.src=imgUrl(first);reel.alt=first.titulo;$('#reelTitle').textContent=first.titulo;$('#reelOpen').dataset.detail=first.id;}}window.cedroImoveis=items;renderLaunches(items);initFeatured(items);initLead();if($('#grid'))initCatalog(items);if($('#detalhe'))await initDetail(items);window.dispatchEvent(new CustomEvent("cedro:imoveis"));


