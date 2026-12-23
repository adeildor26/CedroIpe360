(()=>{const cfg=window.CONFIG,modal=document.getElementById('leadModal');if(!modal)return;let destination='',db=null;const form=document.getElementById('crmLeadForm'),feedback=document.getElementById('leadFeedback');
let cadastroConcluido=false;
const consentimentoJaRegistrado=()=>cadastroConcluido||document.documentElement.dataset.irisParcelas==='liberadas';
let ultimoEncaminhamento=0;
function contatoWhatsApp(url){
 let link;try{link=new URL(url,location.href)}catch{return null}
 if(link.protocol!=='https:'||!['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(link.hostname))return null;
 return link;
}
function abrirWhatsApp(url,naMesmaAba=false){
 const link=contatoWhatsApp(url);
 if(!link)return false;
 const numero=link.hostname==='wa.me'?link.pathname.split('/').filter(Boolean)[0]:link.searchParams.get('phone');
 if(!/^\d{10,15}$/.test(numero||''))return false;
 if(Date.now()-ultimoEncaminhamento<1000)return true;
 ultimoEncaminhamento=Date.now();
 const celular=navigator.userAgentData?.mobile??/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
 const destino=new URL(celular?'https://wa.me/'+numero:'https://web.whatsapp.com/send');
 if(!celular)destino.searchParams.set('phone',numero);
 const mensagem=link.searchParams.get('text');
 if(mensagem)destino.searchParams.set('text',mensagem);
 if(naMesmaAba)location.assign(destino.href);else window.open(destino.href,'_blank','noopener');
 return true;
}
function open(url,interest){if(consentimentoJaRegistrado()&&abrirWhatsApp(url))return;destination=url;modal.hidden=false;document.body.style.overflow='hidden';form.elements.empreendimento.value=interest||'';document.getElementById('leadSkip').href=url;form.elements.nome.focus()}function close(){modal.hidden=true;document.body.style.overflow=''}document.querySelectorAll('[data-close-lead]').forEach(x=>x.addEventListener('click',close));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close()});document.addEventListener('cedro:lead',e=>{const d=e.detail||{};if(d.url)open(d.url,d.interest||'')});document.addEventListener('click',e=>{if(e.defaultPrevented)return;/* V143: a Iris ja atendeu este clique; nao abre o cadastro por cima */const a=e.target.closest('a[href]');if(!a||modal.contains(a))return;if(consentimentoJaRegistrado()&&abrirWhatsApp(a.href)){e.preventDefault();e.stopImmediatePropagation();return;}if(document.getElementById('ci360-iris')&&!a.closest('[data-iris-skip]')&&!a.__ci360Libera)return;/* V143b: com a Iris no site, ela atende o clique do WhatsApp */let u;try{u=new URL(a.href,location.href)}catch{return}if(!['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(u.hostname))return;if(!cfg.supabaseUrl||!cfg.supabaseAnonKey)return;e.preventDefault();const msg=u.searchParams.get('text')||'';open(a.href,msg.match(/(?:imóvel|empreendimento) ([^.(]+)/i)?.[1]?.trim()||'')},true);
form.addEventListener('submit',async e=>{e.preventDefault();const btn=form.querySelector('[type=submit]');if(btn.disabled)return;feedback.textContent='';const nome=form.elements.nome.value.trim(),tel=form.elements.telefone.value.replace(/\D/g,'');if(nome.length<2||tel.length<10||tel.length>13){feedback.textContent='Confira nome e telefone com DDD.';return}if(!form.elements.consentimento.checked){feedback.textContent='Precisamos de sua autorização para guardar os dados.';return}if(!cfg.supabaseUrl||!cfg.supabaseAnonKey){feedback.textContent='Cadastro ainda não ativado. Você pode continuar pelo WhatsApp sem salvar seus dados.';return}btn.disabled=true;let salvo=false;try{if(!db){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');db=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey)}const campanha=window.cedroCampanha?.()||{};const payload={nome,telefone:tel.startsWith('55')?tel:'55'+tel,empreendimento:form.elements.empreendimento.value.trim()||null,origem:campanha.utm_source||(campanha.fbclid?'meta_ads':campanha.gclid||campanha.gbraid||campanha.wbraid?'google_ads':(document.documentElement.dataset.empresa?'site:'+document.documentElement.dataset.empresa:'site')),consentimento:true,utm_source:campanha.utm_source||null,utm_medium:campanha.utm_medium||null,utm_campaign:campanha.utm_campaign||null,utm_content:campanha.utm_content||null,gclid:campanha.gclid||null};const {error}=await db.from('leads').insert(payload);if(error)throw error;salvo=true;cadastroConcluido=true;feedback.textContent='Interesse registrado! Abrindo conversa com a '+((window.CONFIG&&window.CONFIG.marca)||'CedroIpê').replace(/\s+Im[oó]veis$/i,'')+'…';const u=new URL(destination);u.searchParams.set('text',`Olá! Sou ${nome}. Meu WhatsApp é ${tel}. Tenho interesse em ${payload.empreendimento||'apartamentos'}. ${u.searchParams.get('text')||''}`);if(abrirWhatsApp(u.href,true))close();else location.href=u.href;}catch(err){feedback.textContent='Não foi possível salvar: '+err.message+'. Tente novamente ou continue sem cadastro.'}finally{if(!salvo)btn.disabled=false}});})();
