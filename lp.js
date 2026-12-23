/* CI360 V131 — Página única de campanha (imovel.html?id=...&lp=1).
   - A pessoa vê só este imóvel: sem catálogo, sem "voltar aos imóveis".
   - A Iris abre sozinha falando deste imóvel.
   - A origem do anúncio (utm, fbclid, gclid) vai junto com o cadastro feito na Iris, para o CRM. */
(function () {
  var modoLanding = document.documentElement.classList.contains('ci-lp');
  var q = new URLSearchParams(location.search);
  var ID = q.get('id') || '';
  if (!ID) return;

  // 1) Não sair para o catálogo nem para outros imóveis
  if (modoLanding) document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^(https?:)?\/\/|^mailto:|^tel:/i.test(href) && href.indexOf(location.host) < 0) return; // WhatsApp, plantas externas etc.
    if (/privacidade|termos|exclusao-dados/i.test(href)) return;
    var u; try { u = new URL(href, location.href); } catch (_) { return; }
    if (u.origin !== location.origin) return;
    var mesmo = /imovel(\.html)?$/.test(u.pathname) && (u.searchParams.get('id') || '') === ID;
    if (!mesmo && !/\.(jpe?g|png|webp|pdf|mp4)$/i.test(u.pathname)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // 2) Origem do anúncio
  function campanha() {
    var c = {}; try { c = (window.cedroCampanha && window.cedroCampanha()) || {}; } catch (_) {}
    var r = { id: ID, src: c.utm_source || (c.fbclid || q.get('fbclid') ? 'meta' : (c.gclid || c.gbraid || c.wbraid ? 'google' : '')), cmp: c.utm_campaign || q.get('utm_campaign') || '' };
    return r;
  }
  function tag() {
    var c = campanha();
    var t = '[camp lp=1 id=' + c.id + (c.src ? ' src=' + c.src.replace(/[^\w.-]/g, '').slice(0, 20) : '') + (c.cmp ? ' cmp=' + c.cmp.replace(/[^\w.-]/g, '').slice(0, 50) : '') + ']';
    return t;
  }
  // O cadastro feito pela Iris leva a marca da campanha (a conversa já leva o endereço completo da página)
  var f0 = window.fetch;
  var cadastros = new Map();
  window.fetch = function (url, opt) {
    var b;
    try {
      if (/\/functions\/v1\/ci360-site-chat(?:[?#]|$)/.test(String(url)) && typeof opt?.body === 'string') b = JSON.parse(opt.body);
    } catch (_) {}
    if (b?.acao !== 'contato_iris') return f0.apply(this, arguments);

    if (modoLanding && !String(b.interesse || '').startsWith('[camp lp=1 ')) {
      b.interesse = (tag() + ' ' + (b.interesse || '')).slice(0, 180);
      opt = Object.assign({}, opt, { body: JSON.stringify(b) });
    }
    var telefone = String(b.telefone || '').replace(/\D/g, '');
    if (!b.empresa || !b.sessao || !telefone || b.autorizo !== true) return f0.call(this, url, opt);
    var chave = JSON.stringify([b.empresa, b.sessao, telefone, b.nome, ID]);
    if (!cadastros.has(chave)) {
      var envio = f0.call(this, url, opt).then(async function (resposta) {
        var resultado = resposta.ok ? await resposta.clone().json().catch(() => null) : null;
        if (!resultado?.ok) cadastros.delete(chave);
        return resposta;
      }, function (erro) {
        cadastros.delete(chave);
        throw erro;
      });
      cadastros.set(chave, envio);
    }
    return cadastros.get(chave).then(resposta => resposta.clone());
  };

  // 3) A Iris abre sozinha falando deste imóvel (uma vez por visita)
  var chave = 'ci360_lp_iris_' + ID;
  function jaAbriu() { try { return sessionStorage.getItem(chave) === '1'; } catch (_) { return false; } }
  function formatarRespostas() {
    var conversa = document.querySelector('#ci360-iris .msgs');
    if (!conversa) return false;
    if (conversa.dataset.formatacaoNumerica) return true;
    conversa.dataset.formatacaoNumerica = 'ativa';
    var numeros = /(?:R\$\s*)?\d+(?:[.,]\d+)*(?:\s?(?:m²|%))?/g;
    function atualizar() {
      for (var mensagem of conversa.querySelectorAll('.m.ia')) {
        var walker = document.createTreeWalker(mensagem, NodeFilter.SHOW_TEXT);
        var textos = [];
        for (var no = walker.nextNode(); no; no = walker.nextNode()) {
          if (!no.parentElement.closest('strong,b,a,button,label,code,pre') && /\d/.test(no.data)) textos.push(no);
        }
        for (var texto of textos) {
          var parte = document.createDocumentFragment(), fim = 0;
          for (var valor of texto.data.matchAll(numeros)) {
            parte.append(texto.data.slice(fim, valor.index));
            var destaque = document.createElement('strong');
            destaque.textContent = valor[0];
            parte.append(destaque);
            fim = valor.index + valor[0].length;
          }
          parte.append(texto.data.slice(fim));
          texto.replaceWith(parte);
        }
      }
    }
    atualizar();
    new MutationObserver(atualizar).observe(conversa, { childList: true, subtree: true, characterData: true });
    return true;
  }
  function adicionarPedidoWhatsApp() {
    var chips = document.querySelector('#ci360-iris .chips');
    var titulo = document.querySelector('#detalhe h1')?.textContent.trim();
    var script = document.querySelector('script[data-whatsapp][src*="ci360-site-chat"]');
    var numero = script?.dataset.whatsapp.replace(/\D/g, '');
    if (!ID || !chips || !titulo || !numero) return false;
    if (document.querySelector('#ci360-iris [data-pedido-ficha]')) return true;

    var ficha = new URL('/imovel', location.origin);
    ficha.searchParams.set('id', ID);
    ficha.searchParams.set('lp', '1');
    for (var chaveEmpresa of ['empresa', 'vitrine']) {
      if (q.has(chaveEmpresa)) ficha.searchParams.set(chaveEmpresa, q.get(chaveEmpresa));
    }
    var item = (window.cedroImoveis || []).find(imovel => String(imovel.id) === ID);
    if (!item) return false;
    var bairroCidade = [item.bairro, item.cidade].filter(Boolean).join(', ');
    var areas = [...new Set([item.area_min, item.area_max].map(Number).filter(valor => valor > 0))];
    var area = areas.map(valor => valor.toLocaleString('pt-BR')).join(' a ');
    var preco = Number(item.preco);
    var linhas = [titulo, bairroCidade,
      area ? 'Área: ' + area + ' m²' : '',
      preco > 0 ? 'A partir de ' + preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '',
      preco > 0 ? 'Valor e disponibilidade sujeitos à confirmação.' : ''];
    linhas = linhas.filter(Boolean);
    var textoResumo = linhas.join('\n');
    var pedido = textoResumo + '\n\nFicha com fotos e plantas: ' + ficha.href;
    var grupo = document.createElement('details');
    grupo.dataset.pedidoFicha = '';
    grupo.className = 'iris-pedido-ficha';
    var resumo = document.createElement('summary');
    resumo.textContent = 'Resumo do imóvel no WhatsApp';
    var instrucao = document.createElement('p');
    instrucao.textContent = 'O WhatsApp da Iris abre com este resumo e o link da ficha. Você decide se quer enviar.';
    var mensagem = document.createElement('blockquote');
    for (var linha of linhas) {
      var parte = document.createElement(/^(Área:|A partir de )/.test(linha) ? 'strong' : 'span');
      parte.textContent = linha;
      mensagem.append(parte);
    }
    var link = document.createElement('a');
    link.textContent = 'Abrir no WhatsApp';
    link.href = 'https://wa.me/' + numero + '?text=' + encodeURIComponent(pedido);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    var abriu = false;
    link.addEventListener('click', function (evento) {
      if (abriu) { evento.preventDefault(); return; }
      abriu = true;
      link.setAttribute('aria-disabled', 'true');
      link.textContent = 'Envie a mensagem no WhatsApp';
    });
    grupo.append(resumo, instrucao, mensagem, link);
    chips.after(grupo);
    return true;
  }
  function abrirIris() {
    if (jaAbriu()) return;
    var btn = document.querySelector('#ci360-iris-btn');
    var h1 = document.querySelector('#detalhe h1');
    var box = document.querySelector('#ci360-iris');
    if (!btn || !h1) return false;
    if (box && box.classList.contains('on')) return true;
    try { sessionStorage.setItem(chave, '1'); } catch (_) {}
    var gatilho = document.createElement('button');
    gatilho.type = 'button'; gatilho.hidden = true; gatilho.setAttribute('data-lead', ID); gatilho.textContent = 'Falar com a equipe';
    h1.parentElement.appendChild(gatilho);
    gatilho.click(); // a Iris intercepta e abre com o nome do imóvel
    return true;
  }
  var tentativas = 0;
  var inicioAutomatico = Date.now() + (window.innerWidth < 700 ? 6000 : 3500);
  function esperar() {
    tentativas++;
    var pedidoPronto = adicionarPedidoWhatsApp();
    var formatacaoPronta = formatarRespostas();
    var irisPronta = !modoLanding || (Date.now() >= inicioAutomatico && abrirIris() !== false);
    if ((pedidoPronto && formatacaoPronta && irisPronta) || tentativas > 40) return;
    setTimeout(esperar, 500);
  }
  esperar();
})();
