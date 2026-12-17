/* CI360 V153 — carrega a Iris da empresa dona do site (pelo domínio ou ?empresa=), sem precisar de versão própria do site.
   Cliente novo = cadastro no banco (tenant_configuracoes.dominio_personalizado) + projeto no Cloudflare ligado à main. */
(function () {
  if (window.__ciIrisLoader) return; window.__ciIrisLoader = 1;
  var IRIS_PADRAO = '5511998105322'; // WhatsApp da Iris (atendimento automático), igual em todas as empresas
  function carrega(slug) {
    if (document.querySelector('script[src*="ci360-site-chat"]')) return;
    var s = document.createElement('script');
    s.src = 'https://wrumtnnumqnchbrjagil.supabase.co/functions/v1/ci360-site-chat?widget=1';
    s.setAttribute('data-empresa', slug || 'cedro-ipe');
    s.setAttribute('data-whatsapp', IRIS_PADRAO);
    document.body.appendChild(s);
  }
  var p = window.ci360Empresa;
  if (p && typeof p.then === 'function') {
    var feito = false;
    p.then(function (e) { if (!feito) { feito = true; carrega(e && e.slug); } }, function () { if (!feito) { feito = true; carrega('cedro-ipe'); } });
    setTimeout(function () { if (!feito) { feito = true; carrega('cedro-ipe'); } }, 6000);
  } else carrega('cedro-ipe');
})();
