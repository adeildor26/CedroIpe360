// CI360 tema e identidade do cliente
(() => {
  const hexToRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbToHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));
  const hsl = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const trocarCor = (rgb, cores) => {
    const [h, s, l] = hsl(rgb);
    if (s < 0.12) return null;
    const marca = h >= 85 && h <= 260;
    const ouro = h >= 25 && h < 60 && s >= 0.3;
    if (marca) {
      if (l < 0.24) return mix(cores.escura, '#000000', Math.max(0, (0.24 - l) * 1.5));
      if (l < 0.55) return l < 0.32 ? mix(cores.primaria, cores.escura, 0.45) : cores.primaria;
      if (l < 0.86) return mix(cores.primaria, '#ffffff', 0.55);
      return mix(cores.primaria, '#ffffff', 0.9);
    }
    if (ouro) return l > 0.8 ? mix(cores.destaque, '#ffffff', 0.85) : cores.destaque;
    return null;
  };
  const temaCss = (css, cores) => {
    css = css.replace(/#([0-9a-fA-F]{6})\b|#([0-9a-fA-F]{3})\b/g, (m, six, three) => {
      const hx = six ? '#' + six : '#' + three.split('').map(x => x + x).join('');
      return trocarCor(hexToRgb(hx), cores) || m;
    });
    return css.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g, (m, r, g, b, a) => {
      const novo = trocarCor([+r, +g, +b], cores);
      if (!novo) return m;
      const [nr, ng, nb] = hexToRgb(novo);
      return a ? `rgba(${nr},${ng},${nb}${a})` : `rgb(${nr},${ng},${nb})`;
    });
  };
  const lum = h => { const [r, g, b] = hexToRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const aplicarTema = async cores => {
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
      } catch (err) { console.warn('Tema nao aplicado em', l.href, err); }
    }));
    document.querySelectorAll('style:not([data-tema])').forEach(st => { st.textContent = temaCss(st.textContent, cores); });
    const meta = document.querySelector('meta[name="theme-color"]') || Object.assign(document.createElement('meta'), { name: 'theme-color' });
    meta.content = cores.escura; document.head.append(meta);
  };
  const run = async () => {
    const e = await (window.ci360Empresa || Promise.resolve(null));
    if (!e) return;
    aplicarTema({ primaria: e.cor_primaria, escura: e.cor_escura || e.cor_primaria, destaque: e.cor_destaque || e.cor_primaria });
    const nome = e.nome || 'Imobiliária';
    const trocar = (a, b) => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n; while ((n = w.nextNode())) if (n.nodeValue.includes(a)) n.nodeValue = n.nodeValue.split(a).join(b);
      document.title = document.title.split(a).join(b);
    };
    trocar('CedroIpê Imóveis', nome);
    trocar('CedroIpê', nome);
    trocar('Falar com Adeildo', 'Falar com a equipe');
    trocar('Adeildo — ', '');
    trocar('Adeildo', 'Nossa equipe');
    const sim = document.querySelector('.brand-symbol');
    if (sim) sim.textContent = nome.replace(/^Imobili[aá]ria\s+/i, '').trim().charAt(0).toUpperCase();
    if (e.logo_url && sim) {
      const img = document.createElement('img'); img.src = e.logo_url; img.alt = nome; img.style.cssText = 'max-height:44px;width:auto';
      sim.replaceWith(img);
    }
    const sub = document.querySelector('.brand small'); if (sub && e.slogan) sub.textContent = e.slogan;
    document.querySelectorAll('a[href*="wa.me/5511940382866"]').forEach(a => a.closest('li,div,a')?.remove());
    if (!e.creci) document.getElementById('creciFooter')?.remove();
    new MutationObserver(ms => { for (const m of ms) for (const nd of m.addedNodes) {
      const alvo = nd.nodeType === 3 ? [nd] : nd.nodeType === 1 ? (() => { const a = [], w = document.createTreeWalker(nd, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) a.push(x); return a; })() : [];
      for (const t of alvo) if (/CedroIpê|Adeildo/.test(t.nodeValue)) t.nodeValue = t.nodeValue.split('CedroIpê Imóveis').join(nome).split('CedroIpê').join(nome).split('Adeildo').join('Nossa equipe');
    } }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true }); else run();
})();
