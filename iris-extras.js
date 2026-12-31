/* CI360 V132 — Atalhos extras da Iris na página do imóvel:
   "m² da região": preço por m² deste imóvel x lançamentos da região (catálogo CedroIpê).
   "Acesso": mostra as fotos georreferenciadas padrão (mapa, vista aérea com pino, metrô/shopping/parque) e pede à Iris o resumo de acesso. */
(function () {
  // V135: na página do imóvel usa o id do endereço; na página inicial descobre o imóvel pela conversa/detalhe aberto
  var ID_URL = new URLSearchParams(location.search).get('id') || '';
  var ID = ID_URL;
  function norm(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function resolver() {
    if (ID_URL) { ID = ID_URL; return ID; }
    var lista = window.cedroImoveis || [];
    var achar = function (t) { var n = norm(t); if (!n) return null; return lista.find(function (i) { return norm(i.titulo) === n; }) || lista.find(function (i) { return n.indexOf(norm(i.titulo)) >= 0; }); };
    var cands = [];
    var det = document.querySelector('#ciDetailTitle, .ci-detail-copy h2');
    var modal = det && det.closest('[hidden]');
    if (det && !modal) cands.push(det.textContent);
    var ms = [].slice.call(document.querySelectorAll('#ci360-iris .m.ia, #ci360-iris .m.eu')).reverse();
    ms.forEach(function (m) { var t = m.textContent; var r = /olhando o (.+?)\.\s|Sobre o (.+?):|\(([^)]+)\)\s*$/.exec(t); if (r) cands.push(r[1] || r[2] || r[3]); cands.push(t); });
    for (var k = 0; k < cands.length; k++) { var it = achar(cands[k]); if (it) { ID = String(it.id); return ID; } }
    ID = ''; return '';
  }
  var cfg = window.CONFIG || {};
  var brl = function (n) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }); };
  var slug = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  function item() { resolver(); return (window.cedroImoveis || []).find(function (i) { return String(i.id) === ID; }) || null; }
  function titulo() { var i = item(); var h = document.querySelector('#detalhe h1'); return (i && i.titulo) || (h && h.textContent.trim()) || 'empreendimento'; }

  function caixa() { return document.querySelector('#ci360-iris'); }
  function falaIris(no) {
    var box = caixa(); if (!box) return;
    var msgs = box.querySelector('.msgs');
    var foto = (box.querySelector('header img') || {}).src || '';
    var l = document.createElement('div'); l.className = 'linha';
    var im = document.createElement('img'); im.alt = ''; im.src = foto; l.appendChild(im);
    var m = document.createElement('div'); m.className = 'm ia'; m.appendChild(no); l.appendChild(m);
    msgs.appendChild(l); msgs.scrollTop = msgs.scrollHeight;
    return m;
  }
  function falaEu(t) { var box = caixa(); var d = document.createElement('div'); d.className = 'm eu'; d.textContent = t; box.querySelector('.msgs').appendChild(d); }
  function perguntarIris(t) {
    var box = caixa(); var inp = box && box.querySelector('form input'); var f = box && box.querySelector('form');
    if (!inp || !f) return; inp.value = t;
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  // m² da região
  function semImovel(rotulo) {
    var p = document.createElement('div');
    p.textContent = 'Claro! De qual empreendimento você quer ver ' + rotulo + '? Escreva o nome ou abra o imóvel e toque de novo neste botão 😊';
    falaIris(p);
  }
  async function m2() {
    falaEu('m² da região');
    if (!resolver()) return semImovel('o m² da região');
    var d = null;
    try {
      var r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/ci360_m2_regiao', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey }, body: JSON.stringify({ p_imovel: ID }) });
      d = r.ok ? await r.json() : null;
    } catch (_) {}
    var p = document.createElement('div');
    if (!d) { p.textContent = 'Não consegui consultar o m² agora. Quer que eu te passe o preço "a partir de" e a metragem do ' + titulo() + '?'; falaIris(p); return; }
    var linhas = [];
    linhas.push('📐 Preço por m² — ' + (d.imovel || titulo()));
    linhas.push(d.m2_imovel ? '• Este empreendimento: a partir de ' + brl(d.m2_imovel) + '/m²' : '• Este empreendimento: preço em atualização (me peça a simulação que a equipe confirma a tabela).');
    if (d.m2_regiao && d.amostra > 1) {
      linhas.push('• Lançamentos na ' + d.regiao + ' (nosso catálogo, ' + d.amostra + ' empreendimentos): média de ' + brl(d.m2_regiao) + '/m², de ' + brl(d.m2_min) + ' a ' + brl(d.m2_max) + '.');
      if (d.m2_imovel) linhas.push(d.m2_imovel <= d.m2_regiao ? '👉 Está abaixo ou na média da região.' : '👉 Está acima da média — normalmente por localização (metrô, shopping) e unidades compactas.');
    }
    linhas.push('Referência do preço "a partir de" ÷ menor metragem. Valores sujeitos à confirmação.');
    p.textContent = linhas.join('\n');
    falaIris(p);
  }

  // Acesso: fotos georreferenciadas + resumo da Iris
  var regiao = null;
  // V138: primeiro as fotos reais de localização do catálogo (vista aérea com a marcação do terreno), depois os cartões de acesso
  async function fotosCatalogo() {
    var i = item(), midias = (i && i.midias) || null;
    if (!midias || !midias.length) {
      try { var r = await fetch('/api/catalogo?id=' + encodeURIComponent(ID), { cache: 'no-store' }); var rows = r.ok ? await r.json() : []; var x = (rows || []).find(function (y) { return String(y.id) === String(ID); }); midias = (x && x.midias) || []; if (i && midias.length) i.midias = midias; } catch (_) { midias = []; }
    }
    return midias.filter(function (m) { return /locali|mapa|acesso|aere|drone|entorno/i.test((m.categoria || '') + ' ' + (m.descricao || '')) && !/\.(mp4|mov|webm)(\?|$)/i.test(m.url || '') && !/planta/i.test(m.categoria || ''); })
      .map(function (m) { var d = String(m.descricao || '').replace(/\be\d{6,}\b|\b\d+\b|rev\d+|web\b/gi, ' ').replace(/\s+/g, ' ').trim(); return { url: m.url, legenda: d && !/^localiza/i.test(d) ? d.charAt(0).toUpperCase() + d.slice(1) : 'Vista da localização', ia: false }; });
  }
  async function fotosRegiao() {
    var reais = await fotosCatalogo();
    if (!regiao) { try { var r = await fetch('/midia/regiao/index.json', { cache: 'no-store' }); regiao = r.ok ? await r.json() : {}; } catch (_) { regiao = {}; } }
    var lista = regiao[slug(titulo())] || [];
    var ordem = ['06-Mapa2', '06-Mapa', '08-Ponto-metro', '07-Perto', '08-Ponto-shopping', '08-Ponto-parque'];
    var cartoes = [];
    ordem.forEach(function (c) { lista.filter(function (x) { return x.categoria === c; }).forEach(function (x) {
      cartoes.push({ url: '/midia/regiao/' + slug(titulo()) + '/' + x.arq, legenda: (x.nome ? x.nome + (x.dist ? ' · ' + x.dist : '') : (c === '06-Mapa' ? 'Mapa de acesso' : c === '06-Mapa2' ? 'Vista aérea' : c === '07-Perto' ? 'O que tem perto' : '')), ia: !!x.ia });
    }); });
    return reais.slice(0, 3).concat(cartoes).slice(0, 7);
  }
  async function acesso() {
    falaEu('Acesso');
    if (!resolver()) return semImovel('o acesso e a localização');
    var fotos = await fotosRegiao();
    if (fotos.length) {
      var g = document.createElement('div');
      g.appendChild(document.createTextNode('📍 Localização e acesso do ' + titulo() + ':'));
      fotos.forEach(function (f) {
        var fig = document.createElement('figure'); fig.style.cssText = 'margin:.5em 0 0';
        var a = document.createElement('a'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-iris-skip', '1');
        var im = document.createElement('img'); im.src = f.url; im.alt = f.legenda || 'Localização'; im.loading = 'lazy';
        im.style.cssText = 'display:block;width:100%;height:auto;border-radius:.6em;border:1px solid #eadde2';
        a.appendChild(im); fig.appendChild(a);
        if (f.legenda || f.ia) { var c = document.createElement('figcaption'); c.style.cssText = 'font-size:.82em;color:#6b5560;margin-top:.2em'; c.textContent = [f.legenda, f.ia ? 'Imagem ilustrativa' : ''].filter(Boolean).join(' · '); fig.appendChild(c); }
        g.appendChild(fig);
      });
      var bolha = falaIris(g), linha = bolha && bolha.parentNode, msgs = linha && linha.parentNode;
      // V140: quando a resposta em texto da Iris chegar, as fotos voltam para baixo dela e ficam visíveis
      if (msgs && window.MutationObserver) {
        var mo = new MutationObserver(function () {
          var ult = msgs.lastElementChild;
          if (!ult || ult === linha || /digitando/i.test(ult.textContent || '') || ult.classList.contains('eu')) return;
          mo.disconnect(); msgs.appendChild(linha);
          setTimeout(function () { msgs.scrollTop = linha.offsetTop - 8; }, 60);
        });
        mo.observe(msgs, { childList: true });
        setTimeout(function () { mo.disconnect(); }, 30000);
      }
    }
    perguntarIris('Como é o acesso ao ' + titulo() + '? Metrô, ônibus, avenidas e o que tem perto.');
  }

  // Fotos reais do empreendimento (chip "Fotos" ou pedido por texto no chat)
  function resolverComTexto(texto) {
    var lista = window.cedroImoveis || [];
    var n = norm(texto);
    if (n) {
      var m = lista.find(function (i) { var t = norm(i.titulo); return t && (n === t || n.indexOf(t) >= 0); });
      if (!m) {
        var words = n.replace(/\b(quero|ver|manda|enviar|me|mostra|mostrar|foto|fotos|imagem|imagens|planta|plantas|decorado|fachada|lazer|galeria|do|da|de|dos|das|o|a|os|as|um|uma|empreendimento|imovel)\b/g, ' ').trim().split(/\s+/).filter(function (w) { return w.length >= 4; });
        if (words.length) m = lista.find(function (i) { var t = norm(i.titulo + ' ' + (i.bairro || '')); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
      }
      if (m) { ID = String(m.id); return ID; }
    }
    return resolver();
  }
  async function fotosEmpreendimento(textoPedido) {
    var ehPlanta = /planta/i.test(textoPedido || '');
    falaEu(textoPedido || 'Fotos do empreendimento');
    if (!resolverComTexto(textoPedido || '')) {
      var lista = (window.cedroImoveis || []).filter(function (i) { return i.capa_url || (i.imagens && i.imagens.length); }).slice(0, 6);
      var p = document.createElement('div');
      p.appendChild(document.createTextNode('Claro! De qual empreendimento você quer ver as fotos? Escolha abaixo ou escreva o nome:'));
      if (lista.length) {
        var wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;margin-top:6px';
        lista.forEach(function (it) {
          var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-iris-skip', '1');
          b.textContent = it.titulo;
          b.style.cssText = 'font:inherit;font-size:12px;padding:5px 8px;border-radius:8px;border:1px solid #0047FF;background:#fff;color:#003BE6;cursor:pointer';
          b.onclick = function () { ID = String(it.id); fotosEmpreendimento('Fotos de ' + it.titulo); };
          wrap.appendChild(b);
        });
        p.appendChild(wrap);
      }
      falaIris(p);
      return;
    }
    var i = item(), midias = (i && i.midias) || [];
    var alvoId = String(ID);
    if (!midias || midias.length < 2) {
      try {
        var r = await fetch('/api/catalogo?id=' + encodeURIComponent(alvoId), { cache: 'no-store' });
        var rows = r.ok ? await r.json() : [];
        var x = (rows || []).find(function (y) { return String(y.id) === alvoId; });
        if (x && Array.isArray(x.midias)) { midias = x.midias; if (i) i.midias = midias; }
      } catch (_) {}
    }
    var imgs = (midias || []).filter(function (m) {
      return m && m.url && !/\.(mp4|mov|webm)(\?|$)/i.test(m.url);
    });
    if (ehPlanta) {
      var soPlantas = imgs.filter(function (m) { return /planta/i.test((m.categoria || '') + ' ' + (m.descricao || '')); });
      if (soPlantas.length) imgs = soPlantas;
    }
    if (!imgs.length && i && i.capa_url) imgs = [{ url: i.capa_url, categoria: 'Fachada', descricao: i.titulo }];
    var g = document.createElement('div');
    if (!imgs.length) {
      g.textContent = 'As fotos do ' + titulo() + ' estão sendo atualizadas no catálogo. Clique no botão WhatsApp abaixo que a equipe te envia as fotos e tabela na hora!';
      falaIris(g);
      return;
    }
    g.appendChild(document.createTextNode('📸 Fotos oficiais — ' + titulo() + ' (toque para ampliar):'));
    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px';
    imgs.slice(0, 6).forEach(function (f) {
      var fig = document.createElement('figure'); fig.style.cssText = 'margin:0';
      var a = document.createElement('a'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-iris-skip', '1');
      var im = document.createElement('img'); im.src = f.url; im.alt = f.categoria || titulo(); im.loading = 'lazy';
      im.style.cssText = 'display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;border:1px solid #dce4ec';
      a.appendChild(im); fig.appendChild(a);
      var leg = f.categoria || '';
      if (leg) { var c = document.createElement('figcaption'); c.style.cssText = 'font-size:11px;color:#536679;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; c.textContent = leg; fig.appendChild(c); }
      grid.appendChild(fig);
    });
    g.appendChild(grid);
    var link = document.createElement('a');
    link.href = '/imovel?id=' + encodeURIComponent(alvoId);
    link.setAttribute('data-iris-skip', '1');
    link.textContent = 'Ver ficha completa e todas as fotos →';
    link.style.cssText = 'display:inline-block;margin-top:8px;font-size:12.5px;font-weight:700;color:#003BE6;text-decoration:underline';
    g.appendChild(link);
    falaIris(g);
  }

  function instalar() {
    var chips = document.querySelector('#ci360-iris .chips');
    if (!chips) return false;
    if (chips.querySelector('[data-extra]')) return true;
    [['Fotos', function () { fotosEmpreendimento(); }], ['m² da região', m2], ['Acesso', acesso]].forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.setAttribute('data-extra', '1'); b.setAttribute('data-iris-skip', '1');
      b.__acao = x[1];
      // fica antes de "Quero simular" (a vitrine da página inicial transforma o último botão em "Simular 3 cenários")
      var ancora = [].slice.call(chips.children).find(function (x) { return /simular/i.test(x.textContent) && !x.hasAttribute('data-extra'); });
      if (ancora) chips.insertBefore(b, ancora); else chips.appendChild(b);
    });
    var form = document.querySelector('#ci360-iris form');
    if (form && !form.__ciFotosHook) {
      form.__ciFotosHook = 1;
      form.addEventListener('submit', function (ev) {
        var inp = form.querySelector('input');
        var txt = (inp && inp.value || '').trim();
        if (!txt || !/\b(foto|fotos|imagem|imagens|planta|plantas|decorado|fachada|galeria)\b/i.test(txt)) return;
        ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
        inp.value = '';
        fotosEmpreendimento(txt);
      }, true);
    }
    return true;
  }
  // clique tratado antes de qualquer outro script (a vitrine da página inicial captura os botões da Iris)
  window.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('#ci360-iris [data-extra]');
    if (!b || !b.__acao) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    b.__acao();
  }, true);
  var n = 0; (function tenta() { if (instalar() || ++n > 60) return; setTimeout(tenta, 500); })();

  // V145: o botão verde "WhatsApp da ..." da Iris leva sempre para o WhatsApp da Iris (atendimento automático),
  // mesmo que a conversa troque o número. "Falar com atendente" continua indo para a pessoa.
  // V153: a Iris pode ser carregada depois (iris-loader.js), então lê o número na hora
  function numIris() { var tag = document.querySelector('script[data-whatsapp][src*="ci360-site-chat"]'); return tag ? String(tag.getAttribute('data-whatsapp') || '').replace(/\D/g, '') : ''; }
  function fixaWhats() {
    var IRIS = numIris();
    var box = caixa(); if (!box || !IRIS) return;
    [].forEach.call(box.querySelectorAll('a[href*="wa.me/"]'), function (a) {
      var m = a.getAttribute('href').match(/wa\.me\/(\d+)(.*)$/);
      if (m && m[1] !== IRIS) a.setAttribute('href', 'https://wa.me/' + IRIS + m[2]);
    });
  }
  (function vigia() {
    var box = caixa(); if (!box) { setTimeout(vigia, 500); return; }
    fixaWhats();
    new MutationObserver(fixaWhats).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  })();
})();

/* CI360 V151 — Iris com movimento: pisca os olhos, respira, mexe a cabeça e o olhar, e "fala" quando responde.
   Só troca o avatar padrão (desenho). Se a empresa usar foto própria (data-foto), a foto é mantida. */
(function () {
  if (window.__ciIrisAv) return; window.__ciIrisAv = 1;
  function irisSVG(p, cor, anim){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="ci-iris-av'+(anim?' anim':'')+'" aria-hidden="true">'+
 '<defs>'+
  '<radialGradient id="'+p+'bg" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#fff4f7"/><stop offset="1" stop-color="#f3cfdc"/></radialGradient>'+
  '<linearGradient id="'+p+'pele" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7d6bd"/><stop offset="1" stop-color="#ecbf9f"/></linearGradient>'+
  '<linearGradient id="'+p+'cab" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a3426"/><stop offset="1" stop-color="#2e1912"/></linearGradient>'+
  '<linearGradient id="'+p+'roupa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+cor+'"/><stop offset="1" stop-color="'+cor+'" stop-opacity=".85"/></linearGradient>'+
  '<radialGradient id="'+p+'olho" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#8a5a3a"/><stop offset="1" stop-color="#3d2416"/></radialGradient>'+
  '<clipPath id="'+p+'c"><circle cx="50" cy="50" r="50"/></clipPath>'+
 '</defs>'+
 '<g clip-path="url(#'+p+'c)">'+
  '<circle cx="50" cy="50" r="50" fill="url(#'+p+'bg)"/>'+
  '<g class="corpo">'+
   // cabelo de trás (longo)
   '<g class="cabelo"><path d="M22 46c0-20 12-32 28-32s28 12 28 32c0 16-3 28-7 36H29c-4-8-7-20-7-36z" fill="url(#'+p+'cab)"/></g>'+
   // pescoço e roupa
   '<path d="M43 66h14v10H43z" fill="#e6b493"/>'+
   '<path d="M14 100c2-16 15-26 36-26s34 10 36 26z" fill="url(#'+p+'roupa)"/>'+
   '<path d="M41 74l9 11 9-11" fill="#fff" opacity=".95"/>'+
   '<path d="M41 74l9 11 9-11" fill="none" stroke="'+cor+'" stroke-width="1.2" opacity=".5"/>'+
   // cabeça
   '<g class="cabeca">'+
    '<ellipse cx="29.5" cy="49" rx="3.2" ry="4.5" fill="#ebbd9c"/><ellipse cx="70.5" cy="49" rx="3.2" ry="4.5" fill="#ebbd9c"/>'+
    '<circle cx="29.5" cy="55" r="1.6" fill="#e3b24a"/><circle cx="70.5" cy="55" r="1.6" fill="#e3b24a"/>'+
    '<ellipse cx="50" cy="47" rx="20" ry="23" fill="url(#'+p+'pele)"/>'+
    // bochechas
    '<ellipse cx="38" cy="55" rx="4.5" ry="2.6" fill="#f2a0a8" opacity=".45"/><ellipse cx="62" cy="55" rx="4.5" ry="2.6" fill="#f2a0a8" opacity=".45"/>'+
    // sobrancelhas
    '<path class="sob" d="M35 38.5c3-2.2 7-2.4 10-.8" stroke="#3a2016" stroke-width="1.6" fill="none" stroke-linecap="round"/>'+
    '<path class="sob" d="M55 37.7c3-1.6 7-1.4 10 .8" stroke="#3a2016" stroke-width="1.6" fill="none" stroke-linecap="round"/>'+
    // olhos
    '<g class="olhos">'+
     '<ellipse cx="41" cy="46" rx="4.6" ry="3.6" fill="#fff"/><ellipse cx="59" cy="46" rx="4.6" ry="3.6" fill="#fff"/>'+
     '<g class="pupilas"><circle cx="41" cy="46.3" r="2.7" fill="url(#'+p+'olho)"/><circle cx="59" cy="46.3" r="2.7" fill="url(#'+p+'olho)"/>'+
     '<circle cx="41" cy="46.3" r="1.2" fill="#1a0f0a"/><circle cx="59" cy="46.3" r="1.2" fill="#1a0f0a"/>'+
     '<circle cx="42.1" cy="45.2" r=".8" fill="#fff"/><circle cx="60.1" cy="45.2" r=".8" fill="#fff"/></g>'+
     // pálpebras (piscar) — só na versão animada
     (anim?'<g class="palpebras"><ellipse cx="41" cy="46" rx="5.2" ry="4.4" fill="#f1c9ac"/><ellipse cx="59" cy="46" rx="5.2" ry="4.4" fill="#f1c9ac"/></g>':'')+
     // cílios
     '<path d="M36.2 45.2c2-3 7.6-3 9.6 0M35.6 44.6l-1.4-1M54.2 45.2c2-3 7.6-3 9.6 0M64.4 44.6l1.4-1" stroke="#2a160f" stroke-width="1.1" fill="none" stroke-linecap="round"/>'+
    '</g>'+
    // nariz
    '<path d="M50 49c-.6 2.6-1.4 4.2-2.4 5.2 1 .6 2.6.6 3.6 0" stroke="#d49a7c" stroke-width="1" fill="none" stroke-linecap="round"/>'+
    // boca (sorriso e falando)
    '<path class="sorriso" d="M43.5 59.5c3.6 3.4 9.4 3.4 13 0" stroke="#c24f6a" stroke-width="2" fill="none" stroke-linecap="round"/>'+
    (anim?'<ellipse class="fala" cx="50" cy="60.6" rx="3.6" ry="2.4" fill="#a5354f"/>':'')+
    // franja
    '<path d="M28 44c1-16 11-25 23-25 12 0 21 8 22 22-6-3-11-8-14-14-4 7-13 13-31 17z" fill="url(#'+p+'cab)"/>'+
    // headset
    '<path d="M26 47c0-15 10-26 24-26s24 11 24 26" stroke="#2b2b33" stroke-width="2.2" fill="none" opacity=".85"/>'+
    '<rect x="23" y="43" width="6" height="11" rx="3" fill="#2b2b33"/>'+
    '<path d="M26 54c0 7 5 10 12 10" stroke="#2b2b33" stroke-width="1.6" fill="none"/><circle cx="39" cy="64" r="2" fill="'+cor+'"/>'+
   '</g>'+
  '</g>'+
 '</g></svg>';
}

  var css = '' +
   '.ci-iris-wrap{display:inline-block;flex:none;border-radius:50%;overflow:hidden;border:2px solid #fff;background:#fde8ef;box-shadow:0 2px 8px rgba(0,0,0,.18);position:relative}' +
   '#ci360-iris-btn .ci-iris-wrap{width:56px;height:56px}' +
   '#ci360-iris .ci-iris-msg{border-width:1px;box-shadow:none;align-self:flex-end}' +
   '#ci360-iris header .ci-iris-wrap{width:42px;height:42px;box-shadow:0 0 0 2px rgba(255,255,255,.25),0 2px 8px rgba(0,0,0,.22)}' +
   '#ci360-iris header .ci-iris-wrap:after{content:"";position:absolute;right:1px;bottom:1px;width:11px;height:11px;border-radius:50%;background:#3ad16f;border:2px solid #fff}' +
   '.ci-iris-av{display:block;width:100%;height:100%;transform:scale(1.32) translateY(7%)}' +
   '#ci360-iris .ci-iris-wrap .ci-iris-photo,#ci360-iris-btn .ci-iris-wrap .ci-iris-photo{display:block!important;width:100%!important;height:100%!important;object-fit:cover;object-position:50% 0%;transform:translateY(-18%) scale(2.35);transform-origin:50% 0%;border:0!important;margin:0!important;border-radius:0!important}' +
   '.ci-iris-wrap .ci-iris-olhos{position:absolute;inset:0;pointer-events:none;mask-image:radial-gradient(ellipse 16% 8% at 51% 29%,#000 70%,transparent 100%);-webkit-mask-image:radial-gradient(ellipse 16% 8% at 51% 29%,#000 70%,transparent 100%)}' +
   '.ci-iris-av.anim .palpebras ellipse{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:ciPisca 4.8s infinite}' +
   '.ci-iris-av.anim .palpebras ellipse+ellipse{animation-delay:.02s}' +
   '.ci-iris-av.anim .cabeca{transform-box:view-box;transform-origin:50px 72px;animation:ciCabeca 7s ease-in-out infinite}' +
   '.ci-iris-av.anim .corpo{transform-box:view-box;transform-origin:50px 100px;animation:ciResp 4.2s ease-in-out infinite}' +
   '.ci-iris-av.anim .pupilas{animation:ciOlhar 8s ease-in-out infinite}' +
   '.ci-iris-av.anim .sob{animation:ciSob 8s ease-in-out infinite}' +
   '.ci-iris-av.anim .fala{opacity:0;transform-box:fill-box;transform-origin:50% 50%}' +
   '.falando .ci-iris-av.anim .fala{animation:ciFala .22s ease-in-out infinite alternate}' +
   '.falando .ci-iris-av.anim .sorriso{opacity:0}' +
   '@keyframes ciPisca{0%,90%,100%{transform:scaleY(0)}93%{transform:scaleY(1)}96%{transform:scaleY(0)}}' +
   '@keyframes ciCabeca{0%,100%{transform:rotate(0)}22%{transform:rotate(-3deg)}48%{transform:rotate(0) translateY(-.8px)}74%{transform:rotate(2.5deg)}}' +
   '@keyframes ciResp{0%,100%{transform:scale(1)}50%{transform:scale(1.018)}}' +
   '@keyframes ciOlhar{0%,18%,100%{transform:translate(0,0)}24%,40%{transform:translate(-1.3px,.2px)}50%,62%{transform:translate(1.3px,-.2px)}70%{transform:translate(0,0)}}' +
   '@keyframes ciSob{0%,46%,58%,100%{transform:translateY(0)}50%,54%{transform:translateY(-1px)}}' +
   '@keyframes ciFala{from{opacity:1;transform:scaleY(.25)}to{opacity:1;transform:scaleY(1)}}' +
   '@keyframes ciOi{0%,88%,100%{transform:translateY(0) rotate(0)}91%{transform:translateY(-3px) rotate(-6deg)}94%{transform:translateY(0) rotate(5deg)}97%{transform:rotate(0)}}' +
   '@media (prefers-reduced-motion:reduce){.ci-iris-av *,.ci-iris-wrap{animation:none!important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var n = 0, ESTATICO = null;
  function cor() { var h = document.querySelector('#ci360-iris header'); var c = h && getComputedStyle(h).backgroundColor; return c && c !== 'rgba(0, 0, 0, 0)' ? c : '#7a1f3d'; }
  function padrao(img) { return img && /^data:image\/svg/.test(img.getAttribute('src') || ''); }
  function estatico() { return '/assets/iris-estatica-v152.webp'; }
  function troca(img) {
    if (!img || img.__ciAv || !padrao(img)) return; img.__ciAv = 1;
    var w = document.createElement('span'); w.className = 'ci-iris-wrap'; w.innerHTML = irisSVG('a' + (n++) + '_', cor(), true);
    // V155: retrato fixo; somente os olhos piscam, sem troca de pose ou movimento de pescoco.
    var foto = new Image(); foto.alt = ''; foto.className = 'ci-iris-photo';
    foto.onload = function () { var svg = w.querySelector('svg'); if (svg) svg.remove(); w.appendChild(foto);
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var olhos = new Image(); olhos.alt = ''; olhos.className = 'ci-iris-photo ci-iris-olhos';
      olhos.onload = function () { w.appendChild(olhos); }; olhos.src = '/assets/iris-piscada-suave-v155.webp';
    };
    foto.src = estatico();
    img.parentNode.insertBefore(w, img); img.style.display = 'none'; img.src = estatico();
  }
  function aplica() {
    troca(document.querySelector('#ci360-iris-btn img'));
    troca(document.querySelector('#ci360-iris header img'));
    // V156: avatar pequeno das mensagens com o mesmo enquadramento do rosto (antes mostrava a foto inteira).
    [].forEach.call(document.querySelectorAll('#ci360-iris .msgs img'), function (i) {
      if (i.__ciAv || i.classList.contains('ci-iris-photo') || !(padrao(i) || /iris-estatica/.test(i.getAttribute('src') || ''))) return;
      i.__ciAv = 1; var t = i.offsetWidth || parseInt(getComputedStyle(i).width, 10) || 30;
      var w = document.createElement('span'); w.className = 'ci-iris-wrap ci-iris-msg'; w.style.width = w.style.height = t + 'px';
      var f = new Image(); f.alt = ''; f.className = 'ci-iris-photo'; f.src = estatico(); w.appendChild(f);
      i.parentNode.insertBefore(w, i); i.style.display = 'none';
    });
  }
  var tFala = 0;
  function falar(ms) {
    var hw = document.querySelector('#ci360-iris header .ci-iris-wrap'); if (!hw) return;
    hw.classList.add('falando'); clearTimeout(tFala); tFala = setTimeout(function () { hw.classList.remove('falando'); }, ms);
  }
  function vigia() {
    var box = document.getElementById('ci360-iris'); if (!box) { setTimeout(vigia, 400); return; }
    aplica();
    new MutationObserver(function (lista) {
      aplica();
      lista.forEach(function (m) { [].forEach.call(m.addedNodes || [], function (no) {
        if (no.nodeType !== 1) return;
        var ia = no.matches && no.matches('.m.ia') ? no : no.querySelector && no.querySelector('.m.ia');
        if (ia) falar(Math.min(4000, 900 + (ia.textContent || '').length * 25));
      }); });
    }).observe(box, { subtree: true, childList: true });
  }
  vigia();
})();

/* V332: no formulário rápido, a pessoa diz se quer comprar, vender ou se é corretor. O perfil segue junto do interesse. */
(function () {
  if (window.__ciPerfil) return; window.__ciPerfil = 1;
  var TXT = { comprar: ' (quero comprar)', corretor: ' (sou corretor)', vender: ' (quero vender meu imóvel)' };
  function poe() {
    [].forEach.call(document.querySelectorAll('label > input[type=tel]'), function (i) {
      var l = i.parentNode, c = l.parentNode; if (!c || l.closest('form [name=telefone]') || i.name === 'telefone' || c.querySelector('[data-ci-perfil]') || !/Autorizo/.test(c.textContent)) return;
      var n = document.createElement('label'), s = document.createElement('select'); s.setAttribute('data-ci-perfil', '1'); s.style.cssText = 'display:block;width:100%;padding:.6em;box-sizing:border-box;margin:.25em 0;border:1px solid #a5929a;background:#fff;color:#241c21;font:inherit';
      [['', 'Escolha'], ['comprar', 'Quero comprar'], ['corretor', 'Sou corretor'], ['vender', 'Quero vender meu imóvel']].forEach(function (o) { s.add(new Option(o[1], o[0])); });
      n.appendChild(document.createTextNode('Você quer')); n.appendChild(s); l.after(n);
    });
  }
  var t = 0; new MutationObserver(function () { clearTimeout(t); t = setTimeout(poe, 150); }).observe(document.documentElement, { childList: true, subtree: true }); poe();
  var f0 = window.fetch;
  window.fetch = function (u, o) {
    var eu = this, b; try { b = o && typeof o.body === 'string' && o.body.indexOf('contato_iris') > 0 ? JSON.parse(o.body) : null; } catch (e) { b = null; }
    if (!b || b.acao !== 'contato_iris') return f0.apply(eu, arguments);
    var v = ''; [].forEach.call(document.querySelectorAll('[data-ci-perfil]'), function (s) { if (s.value && s.offsetParent) v = s.value; });
    if (!v) return f0.apply(eu, arguments);
    b.interesse = String(b.interesse || 'Imóveis').slice(0, 90) + TXT[v];
    return f0.call(eu, u, Object.assign({}, o, { body: JSON.stringify(b) })).then(function (r) { return r.ok ? r : f0.call(eu, u, o); }); // se recusar, manda do jeito antigo: nunca perde o contato
  };
})();

/* V333: guarda por onde a pessoa chegou (rede, busca ou link) e manda junto com o chat, o formulário e o botão do WhatsApp. Não identifica a pessoa. */
(function () {
  if (window.__ciOrigem) return; window.__ciOrigem = 1;
  var NOME = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', google: 'Google', bing: 'Bing', olx: 'OLX', whatsapp: 'WhatsApp' }, K = 'ci360_origem';
  function acha() {
    var q = new URLSearchParams(location.search), u = (q.get('utm_source') || '').toLowerCase(), h = '', a = navigator.userAgent, m;
    var fix = { ig: 'instagram', fb: 'facebook', meta: 'instagram' }; if (u) { u = fix[u] || u; return NOME[u] ? u : ''; }
    if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) return 'google'; if (q.get('ttclid')) return 'tiktok';
    try { h = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {} if (h === location.hostname) h = '';
    if (/Instagram/i.test(a) || /instagram\.com$/.test(h)) return 'instagram'; if (/FBAN|FBAV/.test(a) || /(facebook\.com|fb\.com|fb\.me)$/.test(h)) return 'facebook'; if (/musical_ly|BytedanceWebview|TikTok/i.test(a) || /tiktok\.com$/.test(h)) return 'tiktok';
    if ((m = h.match(/(youtube|linkedin|bing|google|olx|whatsapp)\.[a-z.]+$/))) return m[1]; if (/youtu\.be$/.test(h)) return 'youtube'; if (/lnkd\.in$/.test(h)) return 'linkedin'; if (q.get('fbclid')) return 'facebook'; return '';
  }
  var src = ''; try { src = sessionStorage.getItem(K) || ''; } catch (e) {} if (!NOME[src]) { src = acha(); if (src) try { sessionStorage.setItem(K, src); } catch (e) {} } if (!src) return;
  var f0 = window.fetch;
  window.fetch = function (u, o) {
    var eu = this, b = null; try { if (/ci360-site-chat/.test(String(u && u.url || u)) && o && typeof o.body === 'string') b = JSON.parse(o.body); } catch (e) { b = null; } if (!b) return f0.apply(eu, arguments);
    if (b.acao === 'contato_iris') b.interesse = String(b.interesse || 'Imóveis').slice(0, 130) + ' [via ' + src + ']';
    else if (b.mensagem && !/[?&]utm_source=/.test(b.pagina || '')) { var p = String(b.pagina || location.href).split('#')[0].slice(0, 250); b.pagina = p + (p.indexOf('?') < 0 ? '?' : '&') + 'utm_source=' + src; } else return f0.apply(eu, arguments);
    return f0.call(eu, u, Object.assign({}, o, { body: JSON.stringify(b) })).then(function (r) { return r.ok ? r : f0.call(eu, u, o); });
  };
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com/send"]'); if (!a || src === 'whatsapp') return;
    try { var w = new URL(a.href), t = w.searchParams.get('text') || ''; if (!t || /vim pelo (Instagram|Facebook|TikTok|YouTube|LinkedIn|Google|Bing|OLX)/i.test(t)) return; w.searchParams.set('text', t + ' (Vim pelo ' + NOME[src] + ')'); a.href = w.href.replace(/\+/g, '%20'); } catch (e) {}
  }, true);
})();
