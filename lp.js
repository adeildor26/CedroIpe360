/* CI360 V131 — Página única de campanha (imovel.html?id=...&lp=1).
   - A pessoa vê só este imóvel: sem catálogo, sem "voltar aos imóveis".
   - A Iris abre sozinha falando deste imóvel.
   - A origem do anúncio (utm, fbclid, gclid) vai junto com o cadastro feito na Iris, para o CRM. */
(function () {
  if (!document.documentElement.classList.contains('ci-lp')) return;
  var q = new URLSearchParams(location.search);
  var ID = q.get('id') || '';

  // 1) Não sair para o catálogo nem para outros imóveis
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^(https?:)?\/\/|^mailto:|^tel:/i.test(href) && !/cedroipeimoveis\.pages\.dev/i.test(href)) return; // WhatsApp, plantas externas etc.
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
  window.fetch = function (url, opt) {
    try {
      if (String(url).indexOf('ci360-site-chat') >= 0 && opt && typeof opt.body === 'string') {
        var b = JSON.parse(opt.body);
        if (b && b.acao === 'contato_iris') { b.interesse = (tag() + ' ' + (b.interesse || '')).slice(0, 180); opt = Object.assign({}, opt, { body: JSON.stringify(b) }); }
      }
    } catch (_) {}
    return f0.apply(this, [url, opt]);
  };

  // 3) A Iris abre sozinha falando deste imóvel (uma vez por visita)
  var chave = 'ci360_lp_iris_' + ID;
  function jaAbriu() { try { return sessionStorage.getItem(chave) === '1'; } catch (_) { return false; } }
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
  function esperar() {
    tentativas++;
    if (abrirIris() !== false || tentativas > 40) return;
    setTimeout(esperar, 500);
  }
  window.addEventListener('load', function () { setTimeout(esperar, window.innerWidth < 700 ? 6000 : 3500); });
})();
