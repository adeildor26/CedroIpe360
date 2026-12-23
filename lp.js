/* CI360 V131 — Página única de campanha (imovel.html?id=...&lp=1).
   - A pessoa vê só este imóvel: sem catálogo, sem "voltar aos imóveis".
   - A Iris abre sozinha falando deste imóvel.
   - A origem do anúncio (utm, fbclid, gclid) vai junto com o cadastro feito na Iris, para o CRM. */
(function () {
  var modoLanding = document.documentElement.classList.contains('ci-lp');
  var q = new URLSearchParams(location.search);
  var ID = q.get('id') || '';
  if (!ID) return;
  var raiz = document.documentElement;
  raiz.dataset.irisAutorizaParcelas = 'sim';
  var lojaIris = () => document.querySelector('script[data-empresa][src*="ci360-site-chat"]')?.dataset.empresa;
  function liberarParcelas(empresa) {
    if (!empresa || empresa !== lojaIris()) return;
    raiz.dataset.irisParcelas = 'liberadas';
    try { sessionStorage.setItem('ci360_iris_parcelas_' + empresa, '1'); } catch (_) {}
    window.dispatchEvent(new Event('cedro:iris-autorizada'));
  }
  function recuperarAutorizacao() {
    var empresa = lojaIris();
    if (!empresa || raiz.dataset.irisParcelas === 'liberadas') return;
    try {
      var confirmacaoIris = sessionStorage.getItem('iris-full-' + empresa);
      var sessaoIris = localStorage.getItem('ci360_iris_sessao_' + empresa) || localStorage.getItem('ci360_iris_sessao');
      if (sessionStorage.getItem('ci360_iris_parcelas_' + empresa) === '1' || (confirmacaoIris && confirmacaoIris === sessaoIris)) liberarParcelas(empresa);
    } catch (_) {}
  }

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
        if (resultado?.ok) liberarParcelas(b.empresa); else cadastros.delete(chave);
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
    if (!ID || !chips || !titulo || !script) return false;
    if (document.querySelector('#ci360-iris [data-pedido-ficha]')) return true;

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
    var grupo = document.createElement('details');
    grupo.dataset.pedidoFicha = '';
    grupo.className = 'iris-pedido-ficha';
    var resumo = document.createElement('summary');
    resumo.textContent = 'Prévia do resumo do imóvel';
    var instrucao = document.createElement('p');
    instrucao.textContent = 'Veja os dados do imóvel. Para liberar as parcelas, cadastre seu nome e WhatsApp e confirme a autorização.';
    var mensagem = document.createElement('blockquote');
    for (var linha of linhas) {
      var parte = document.createElement(/^(Área:|A partir de )/.test(linha) ? 'strong' : 'span');
      parte.textContent = linha;
      mensagem.append(parte);
    }
    var fotos = document.createElement('div');
    fotos.className = 'iris-previa-fotos';
    for (var src of (item.imagens || []).slice(0, 3)) {
      var fotoUrl;
      try { fotoUrl = new URL(src, location.origin); } catch (_) { continue; }
      if (fotoUrl.protocol !== 'https:' && fotoUrl.origin !== location.origin) continue;
      var foto = document.createElement('img');
      foto.src = fotoUrl.href;
      foto.alt = 'Foto de ' + titulo;
      foto.loading = 'lazy';
      fotos.append(foto);
    }
    var continuar = document.createElement('button');
    continuar.type = 'button';
    var atualizarBotao = function () {
      var autorizado = raiz.dataset.irisParcelas === 'liberadas';
      continuar.textContent = autorizado ? 'Ver simulação de parcelas' : 'Cadastrar e autorizar';
      if (autorizado) instrucao.textContent = 'Autorização registrada. A simulação de parcelas está disponível.';
    };
    atualizarBotao();
    window.addEventListener('cedro:iris-autorizada', atualizarBotao);
    continuar.addEventListener('click', function () {
      var simular = document.querySelector('#detalhe [data-sim]');
      if (!simular) return;
      simular.click();
      var aceite = document.querySelector('dialog.ci-simulator .iris-register input[type="checkbox"]');
      if (aceite) aceite.parentElement.replaceChildren(aceite, ' Autorizo o registro do meu nome e WhatsApp no CRM e o contato neste número para receber o resumo e a simulação deste imóvel.');
    });
    var simulacao = document.createElement('blockquote');
    simulacao.hidden = true;
    function mostrarCenarios(resultado) {
      if (raiz.dataset.irisParcelas !== 'liberadas' || String(resultado?.id) !== ID || !resultado.cenarios.length) return;
      simulacao.hidden = false;
      simulacao.textContent = 'Cenários da sua simulação · estimativas\n\n' + resultado.cenarios.join('\n\n');
    }
    window.addEventListener('cedro:simulacao-pronta', function (evento) { mostrarCenarios(evento.detail); });
    mostrarCenarios(document.querySelector('dialog.ci-simulator')?.cedroSimulacao);
    grupo.append(resumo, instrucao, fotos, mensagem, simulacao, continuar);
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
    recuperarAutorizacao();
    var pedidoPronto = adicionarPedidoWhatsApp();
    var formatacaoPronta = formatarRespostas();
    var irisPronta = !modoLanding || (Date.now() >= inicioAutomatico && abrirIris() !== false);
    if ((pedidoPronto && formatacaoPronta && irisPronta) || tentativas > 40) return;
    setTimeout(esperar, 500);
  }
  esperar();
})();
