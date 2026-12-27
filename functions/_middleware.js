// CI360_V61: prévia de link (WhatsApp, Instagram, Facebook) na página do imóvel.
// Esses apps não executam JavaScript; o servidor insere título, descrição e foto no <head>.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// V247 (Google): robots.txt, sitemap.xml, endereço oficial, título e descrição de busca. Nada muda no visual.
const MARCAS = {
  'cedroipeimoveis.pages.dev': { nome: 'CedroIpê Imóveis', tel: '+5511998105322', google: 'google2ec5e10ffde0787c.html', redes: ['https://www.instagram.com/cedroipe/', 'https://www.facebook.com/profile.php?id=61597879689200'] },
  'madami-kazzas.pages.dev': { nome: 'Madami Corretora de Imóveis' },
  'eduardo-miguel.pages.dev': { nome: 'Eduardo Miguel' },
  'planoego.pages.dev': { nome: 'Plano&GO' }
};
const INTERNAS = /^\/(central|acesso|monitor-crm|conectar|demo-|recuperar-senha|primeiro-acesso)/;
const arquivo = (corpo, tipo) => new Response(corpo, { headers: { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

async function mapaDoSite(url) {
  const r = await fetch(new URL('/api/catalogo', url), { headers: { accept: 'application/json' } });
  if (!r.ok) return new Response('Catalogo indisponivel', { status: 503, headers: { 'retry-after': '600' } });
  const lista = await r.json();
  const locais = [url.origin + '/'].concat((Array.isArray(lista) ? lista : []).filter(i => uuid.test(i.id)).map(i => url.origin + '/imovel?id=' + i.id));
  return arquivo('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + locais.map(l => '<url><loc>' + esc(l) + '</loc></url>').join('\n') + '\n</urlset>\n', 'application/xml');
}

function inicioParaBusca(resposta, url, marca) {
  const titulo = 'Apartamentos novos em São Paulo | ' + marca.nome;
  const desc = 'Apartamentos novos e na planta em São Paulo, com opções do Minha Casa, Minha Vida. Veja fotos, faça a simulação e fale pelo WhatsApp. ' + marca.nome + '.';
  const dados = { '@context': 'https://schema.org', '@type': 'RealEstateAgent', name: marca.nome, url: url.origin + '/', areaServed: { '@type': 'City', name: 'São Paulo' } };
  if (marca.tel) dados.telephone = marca.tel;
  if (marca.redes) dados.sameAs = marca.redes;
  const tags = `<link rel="canonical" href="${esc(url.origin)}/"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">`
    + `<meta property="og:site_name" content="${esc(marca.nome)}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url.origin)}/">`
    + `<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`;
  return new HTMLRewriter()
    .on('head > title', { element(el) { el.setInnerContent(titulo); } })
    .on('meta[name="description"]', { element(el) { el.setAttribute('content', desc); } })
    .on('head', { element(el) { el.append(tags, { html: true }); } })
    .transform(resposta);
}

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const marca = MARCAS[url.hostname];
  if (marca && (request.method === 'GET' || request.method === 'HEAD')) {
    if (marca.google && url.pathname === '/' + marca.google) return arquivo('google-site-verification: ' + marca.google, 'text/html');
    if (url.pathname === '/robots.txt') return arquivo('User-agent: *\nAllow: /\n\nSitemap: ' + url.origin + '/sitemap.xml\n', 'text/plain');
    if (url.pathname === '/sitemap.xml') { try { return await mapaDoSite(url); } catch (e) { return new Response('Indisponivel', { status: 503 }); } }
    if (INTERNAS.test(url.pathname)) {
      const r = await next(), c = new Response(r.body, r);
      c.headers.set('X-Robots-Tag', 'noindex');
      return c;
    }
    if (request.method === 'GET' && url.pathname === '/' && !url.searchParams.get('empresa') && !url.searchParams.get('vitrine')) {
      const r = await next();
      return r.status === 200 && (r.headers.get('content-type') || '').includes('text/html') ? inicioParaBusca(r, url, marca) : r;
    }
  }
  const resposta = await next();
  if (request.method !== 'GET' || !/^\/imovel(\.html)?$/.test(url.pathname)) return resposta;
  const id = url.searchParams.get('id');
  if (!id || !uuid.test(id) || !(resposta.headers.get('content-type') || '').includes('text/html')) return resposta;
  try {
    const r = await fetch(new URL('/api/catalogo?id=' + id, url), { headers: { accept: 'application/json' } });
    if (!r.ok) return resposta;
    const i = (await r.json())[0];
    if (!i) return resposta;
    const preco = Number(i.preco) > 0 ? 'A partir de ' + Number(i.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Consulte condições';
    // V248: nome + tipo + quartos + bairro, do jeito que o cliente pesquisa no Google
    const dorm = String(i.dormitorios_texto || i.quartos || '').trim();
    const oque = [i.tipo || 'Imóvel', dorm ? `de ${dorm} ${dorm === '1' ? 'quarto' : 'quartos'}` : ''].filter(Boolean).join(' ');
    const onde = [i.bairro, i.cidade].filter(Boolean).join(', ');
    const nomeMarca = (MARCAS[url.hostname] || {}).nome;
    const titulo = `${i.titulo}: ${oque.toLowerCase()}${onde ? ' em ' + onde : ''}${nomeMarca ? ' | ' + nomeMarca : ''}`;
    const situacao = /revis|penden/i.test(i.status || '') ? null : i.status;
    const desc = [`${oque}${onde ? ' em ' + onde : ''}`, preco, situacao, 'Fotos, simulação e atendimento pelo WhatsApp.'].filter(Boolean).join(' · ');
    const img = i.capa_url || (i.imagens || [])[0] || '';
    const tags = [
      `<meta property="og:type" content="website">`,
      MARCAS[url.hostname] ? `<link rel="canonical" href="${esc(url.origin + '/imovel?id=' + id)}">` : '',
      `<meta property="og:title" content="${esc(titulo)}">`,
      `<meta property="og:description" content="${esc(desc)}">`,
      `<meta property="og:url" content="${esc(url.href)}">`,
      img ? `<meta property="og:image" content="${esc(img)}">` : '',
      `<meta name="description" content="${esc(desc)}">`,
      `<meta name="twitter:card" content="summary_large_image">`
    ].join('');
    return new HTMLRewriter()
      .on('head', { element(el) { el.append(tags, { html: true }); } })
      .on('title', { element(el) { el.setInnerContent(titulo); } })
      .transform(resposta);
  } catch (e) {
    return resposta;
  }
}
