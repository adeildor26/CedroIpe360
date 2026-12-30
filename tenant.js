// CI360_V54 multiempresa: identifica a empresa do site (domínio, ?empresa= ou ?vitrine=),
// aplica as cores dela em todo o site e ajusta nome, contatos e catálogo.
(function(){
  const qs = new URLSearchParams(location.search);
  // A empresa escolhida pelo link vale para a navegação inteira na aba (detalhe do imóvel, simulador...)
  // Link de campanha (utm/gclid/fbclid) sem empresa/vitrine abre o site padrão: zera a empresa lembrada na aba
  if (!qs.get('empresa') && !qs.get('vitrine') && ['utm_source','utm_campaign','gclid','fbclid'].some(k => qs.get(k))) { try { sessionStorage.removeItem('ci360_empresa'); } catch (e) {} }
  let salvo = null; try { salvo = JSON.parse(sessionStorage.getItem('ci360_empresa') || 'null'); } catch (e) {}
  const tipo = qs.get('vitrine') ? 'vitrine' : qs.get('empresa') ? 'empresa' : (salvo && salvo.tipo);
  const pedido = qs.get('vitrine') || qs.get('empresa') || (salvo && salvo.valor);
  if (qs.get('vitrine') || qs.get('empresa')) try { sessionStorage.setItem('ci360_empresa', JSON.stringify({ tipo, valor: pedido })); } catch (e) {}
  const host = location.hostname;
  const ehVitrine = tipo === 'vitrine';

  const hexToRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbToHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));
  function hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }

  // Classifica cada cor da paleta CedroIpê (verdes, azuis-marinho, dourados) e troca pela cor equivalente da empresa.
  function trocarCor(rgb, cores) {
    const [h, s, l] = hsl(rgb);
    if (s < 0.12) return null;                         // cinzas e neutros ficam
    const marca = h >= 85 && h <= 260;                 // verdes, petróleo e azuis da CedroIpê
    const ouro = h >= 25 && h < 60 && s >= 0.3;        // dourados de destaque
    if (marca) {
      if (l < 0.24) return mix(cores.escura, '#000000', Math.max(0, (0.24 - l) * 1.5));
      if (l < 0.55) return l < 0.32 ? mix(cores.primaria, cores.escura, 0.45) : cores.primaria;
      if (l < 0.86) return mix(cores.primaria, '#ffffff', 0.55);
      return mix(cores.primaria, '#ffffff', 0.9);
    }
    if (ouro) return l > 0.8 ? mix(cores.destaque, '#ffffff', 0.85) : cores.destaque;
    return null;
  }

  function temaCss(css, cores) {
    css = css.replace(/#([0-9a-fA-F]{6})\b|#([0-9a-fA-F]{3})\b/g, (m, six, three) => {
      const hx = six ? '#' + six : '#' + three.split('').map(c => c + c).join('');
      return trocarCor(hexToRgb(hx), cores) || m;
    });
    return css.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g, (m, r, g, b, a) => {
      const novo = trocarCor([+r, +g, +b], cores);
      if (!novo) return m;
      const [nr, ng, nb] = hexToRgb(novo);
      return a ? `rgba(${nr},${ng},${nb}${a})` : `rgb(${nr},${ng},${nb})`;
    });
  }

  const lum = h => { const [r, g, b] = hexToRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  async function aplicarTema(cores) {
    // Destaque precisa aparecer sobre a cor escura (ex.: botão ADM); se a empresa só tem tons parecidos, clareia o destaque
    if (contraste(cores.destaque, cores.escura) < 3) cores = { ...cores, destaque: mix(cores.destaque, '#ffffff', 0.72) };
    const raiz = document.documentElement.style;
    raiz.setProperty('--ci-primaria', cores.primaria);
    raiz.setProperty('--ci-escura', cores.escura);
    raiz.setProperty('--ci-destaque', cores.destaque);
    const links = [...document.querySelectorAll('link[rel="stylesheet"]')].filter(l => new URL(l.href, location.href).origin === location.origin);
    await Promise.all(links.map(async l => {
      try {
        const css = await (await fetch(l.href)).text();
        const st = document.createElement('style');
        st.dataset.tema = l.getAttribute('href');
        st.textContent = temaCss(css, cores);
        l.after(st); l.disabled = true;
      } catch (e) { console.warn('Tema não aplicado em', l.href, e); }
    }));
    document.querySelectorAll('style:not([data-tema])').forEach(st => { st.textContent = temaCss(st.textContent, cores); });
    const meta = document.querySelector('meta[name="theme-color"]') || Object.assign(document.createElement('meta'), { name: 'theme-color' });
    meta.content = cores.escura; document.head.append(meta);
  }

  function trocarTextos(antigo, novo) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) if (n.nodeValue.includes(antigo)) n.nodeValue = n.nodeValue.split(antigo).join(novo);
    document.title = document.title.split(antigo).join(novo);
  }

  function aplicarIdentidade(e) {
    const nome = e.nome || 'Imobiliária';
    document.getElementById('razaoSocialFooter')?.remove(); // razão social é só da CedroIpê
    trocarTextos('CedroIpê Imóveis', nome);
    trocarTextos('CedroIpê', nome);
    trocarTextos('Falar com Adeildo', 'Falar com a equipe');
    trocarTextos('Adeildo — ', '');
    trocarTextos('Adeildo', 'Nossa equipe');
    // V153: textos fixos da equipe técnica CedroIpê (Tavares / CRECI 317363) viram o CRECI da empresa ou somem
    const cr = e.creci ? 'CRECI ' + e.creci : '';
    trocarTextos('Tavares e equipe técnica — CRECI-SP 317363:', cr ? cr + ':' : '');
    trocarTextos('Atendimento humano · CRECI-SP 317363.', 'Atendimento humano' + (cr ? ' · ' + cr : '') + '.');
    trocarTextos('CRECI-SP 317363', cr); trocarTextos('CRECI 317363', cr);
    trocarTextos(' · Tavares', ''); trocarTextos('Tavares · Equipe técnica', 'Equipe'); trocarTextos('Tavares', nome);
    const simbolo = document.querySelector('.brand-symbol');
    if (simbolo) simbolo.textContent = nome.replace(/^Imobili[aá]ria\s+/i, '').trim().charAt(0).toUpperCase();
    if (e.logo_url) {
      const img = document.createElement('img'); img.src = e.logo_url; img.alt = nome; img.style.cssText = 'max-height:44px;width:auto';
      simbolo?.replaceWith(img);
    }
    const sub = document.querySelector('.brand small'); if (sub) sub.textContent = e.slogan || '';
    // Contatos da equipe CedroIpê saem do site da empresa cliente
    document.querySelectorAll('a[href*="wa.me/5511940382866"], #navZapTecnico').forEach(a => a.closest('li,div,a')?.remove());
    document.querySelectorAll('a[href*="wa.me/"]').forEach(a => { if (e.whatsapp) a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + e.whatsapp); a.href = a.href.split(encodeURIComponent('CedroIpê Imóveis')).join(encodeURIComponent(nome)).split(encodeURIComponent('CedroIpê')).join(encodeURIComponent(nome)); });
    // V153b: números da CedroIpê escritos na tela viram o WhatsApp da empresa
    if (e.whatsapp) { const d = String(e.whatsapp).replace(/\D/g, '').replace(/^55/, ''); const fmt = '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
      ['(11) 99810-5322', '(11) 94038-2866', '11 99810-5322'].forEach(x => trocarTextos(x, fmt)); trocarTextos('Pessoa da equipe técnica', 'Atendimento'); trocarTextos('Pessoa da equipe', 'Atendimento'); }
    if (!e.creci) document.getElementById('creciFooter')?.remove();
    // Conteúdo que o catálogo desenha depois também recebe o nome da empresa
    new MutationObserver(ms => { for (const m of ms) for (const nd of m.addedNodes) {
      const alvo = nd.nodeType === 3 ? [nd] : nd.nodeType === 1 ? (() => { const a = [], w = document.createTreeWalker(nd, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) a.push(x); return a; })() : [];
      for (const t of alvo) if (/CedroIpê|Adeildo|317363|Tavares/.test(t.nodeValue)) t.nodeValue = t.nodeValue.split('CedroIpê Imóveis').join(nome).split('CedroIpê').join(nome).split('Adeildo').join('Nossa equipe').split('Atendimento humano · CRECI-SP 317363').join('Atendimento humano' + (cr ? ' · ' + cr : '')).split('CRECI-SP 317363').join(cr).split('Tavares').join(nome);
    } }).observe(document.body, { childList: true, subtree: true });
  }

  window.ci360Empresa = (async () => {
    try {
      const url = '/api/empresa?' + new URLSearchParams(pedido ? { slug: pedido } : { host });
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) return null;
      const e = await r.json();
      if (!e || !e.slug || e.slug === 'cedro-ipe') return null;
      e.vitrine = ehVitrine || e.site_modo === 'vitrine';
      // Contatos da empresa (modo próprio) valem para todos os botões de WhatsApp do site
      if (!e.vitrine && e.whatsapp && window.CONFIG) Object.assign(window.CONFIG, {
        marca: e.nome, responsavel: '', whatsapp: e.whatsapp, whatsappAdeildo: e.whatsapp, whatsappTecnico: e.whatsapp,
        telefoneComercial: e.whatsapp, creci: e.creci || '', creciResponsavel: ''
      });
      const pronto = () => {
        aplicarTema({ primaria: e.cor_primaria, escura: e.cor_escura || e.cor_primaria, destaque: e.cor_destaque || e.cor_primaria });
        if (/^#[0-9a-f]{6}$/i.test(e.cor_laterais || '')) {
          document.body.style.setProperty('background-color', e.cor_laterais, 'important');
        }
        if (!e.vitrine) aplicarIdentidade(e);
        document.documentElement.dataset.empresa = e.slug;
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pronto, { once: true }); else pronto();
      return e;
    } catch (err) { console.warn('Empresa do site não identificada', err); return null; }
  })();
})();
