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

  function instalar() {
    var chips = document.querySelector('#ci360-iris .chips');
    if (!chips) return false;
    if (chips.querySelector('[data-extra]')) return true;
    [['m² da região', m2], ['Acesso', acesso]].forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.setAttribute('data-extra', '1'); b.setAttribute('data-iris-skip', '1');
      b.__acao = x[1];
      // fica antes de "Quero simular" (a vitrine da página inicial transforma o último botão em "Simular 3 cenários")
      var ancora = [].slice.call(chips.children).find(function (x) { return /simular/i.test(x.textContent) && !x.hasAttribute('data-extra'); });
      if (ancora) chips.insertBefore(b, ancora); else chips.appendChild(b);
    });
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
  var tag = document.querySelector('script[data-whatsapp][src*="ci360-site-chat"]');
  var IRIS = tag ? String(tag.getAttribute('data-whatsapp') || '').replace(/\D/g, '') : '';
  function fixaWhats() {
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
