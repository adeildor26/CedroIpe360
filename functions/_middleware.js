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

// V283 (Google): foto com endereço fixo, texto do imóvel já pronto no HTML e lista de empreendimentos na página inicial.
const FOTO = /^\/foto\/([0-9a-f-]{36})$/i;
const texto = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const reais = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

async function fotoFixa(context, url, id) {
  const chave = new Request(url.origin + '/foto/' + id.toLowerCase()), cache = caches.default;
  const guardada = await cache.match(chave);
  if (guardada) return guardada;
  const r = await fetch(new URL('/api/catalogo?id=' + id, url), { headers: { accept: 'application/json' } });
  const i = r.ok ? (await r.json())[0] : null, origem = i && (i.capa_url || (i.imagens || [])[0]);
  if (!origem) return new Response('Foto indisponivel', { status: r.ok ? 404 : 503 });
  const f = await fetch(origem), tipo = f.headers.get('content-type') || '';
  if (!f.ok || !tipo.startsWith('image/')) return new Response('Foto indisponivel', { status: 503 });
  const saida = new Response(f.body, { headers: { 'content-type': tipo, 'cache-control': 'public, max-age=86400' } });
  context.waitUntil(cache.put(chave, saida.clone()));
  return saida;
}

async function listaEmpreendimentos(context, url) {
  const chave = new Request(url.origin + '/__lista-seo'), cache = caches.default;
  const guardada = await cache.match(chave);
  if (guardada) return guardada.json();
  const r = await fetch(new URL('/api/catalogo', url), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(1500) });
  if (!r.ok) return [];
  const lista = (await r.json()).filter(i => uuid.test(i.id) && i.titulo).map(i => ({ id: i.id, t: texto(i.titulo), b: texto(i.bairro), c: texto(i.cidade) }));
  context.waitUntil(cache.put(chave, new Response(JSON.stringify(lista), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=21600' } })));
  return lista;
}

function blocoEmpreendimentos(lista) {
  if (!lista.length) return '';
  const itens = [...lista].sort((a, b) => (a.b || a.c).localeCompare(b.b || b.c, 'pt-BR')).map(i =>
    `<li><a href="/imovel?id=${i.id}">${esc(i.t)}</a> · ${esc([i.b, i.c].filter(Boolean).join(', '))}</li>`).join('');
  return `<section class="wrap" id="listaEmpreendimentos"><details style="margin:18px 0;padding:14px 18px;border:1px solid #dce4ec;border-radius:14px;background:#fff"><summary style="cursor:pointer;font-weight:700">Ver todos os ${lista.length} empreendimentos por bairro</summary><ul style="columns:280px;margin:14px 0 0;padding-left:18px;line-height:1.9">${itens}</ul></details></section>`;
}

async function mapaDoSite(url) {
  const r = await fetch(new URL('/api/catalogo', url), { headers: { accept: 'application/json' } });
  if (!r.ok) return new Response('Catalogo indisponivel', { status: 503, headers: { 'retry-after': '600' } });
  const lista = await r.json();
  const locais = [url.origin + '/'].concat((Array.isArray(lista) ? lista : []).filter(i => uuid.test(i.id)).map(i => url.origin + '/imovel?id=' + i.id));
  return arquivo('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + locais.map(l => '<url><loc>' + esc(l) + '</loc></url>').join('\n') + '\n</urlset>\n', 'application/xml');
}

function inicioParaBusca(resposta, url, marca, lista) {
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
    .on('section#atendimento', { element(el) { const b = blocoEmpreendimentos(lista); if (b) el.before(b, { html: true }); } })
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
    const foto = url.pathname.match(FOTO);
    if (foto && uuid.test(foto[1])) { try { return await fotoFixa(context, url, foto[1]); } catch (e) { return new Response('Foto indisponivel', { status: 503 }); } }
    if (INTERNAS.test(url.pathname)) {
      const r = await next(), c = new Response(r.body, r);
      c.headers.set('X-Robots-Tag', 'noindex');
      return c;
    }
    if (request.method === 'GET' && url.pathname === '/' && !url.searchParams.get('empresa') && !url.searchParams.get('vitrine')) {
      const [r, lista] = await Promise.all([next(), listaEmpreendimentos(context, url).catch(() => [])]);
      return r.status === 200 && (r.headers.get('content-type') || '').includes('text/html') ? inicioParaBusca(r, url, marca, lista) : r;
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
    const temFoto = i.capa_url || (i.imagens || [])[0];
    const img = !temFoto ? '' : MARCAS[url.hostname] ? url.origin + '/foto/' + id.toLowerCase() : temFoto;
    // V283: o mesmo conteúdo da ficha, pronto para quem lê sem JavaScript (site.js troca pelo visual completo)
    const area = [i.area_min, i.area_max].map(Number).filter(n => n > 0).map(n => n.toLocaleString('pt-BR'));
    const fatos = [
      ['Preço', Number(i.preco) > 0 ? 'A partir de ' + reais(i.preco) + '. Valores e disponibilidade sujeitos à confirmação.' : 'Consulte condições'],
      ['Tipo', texto(i.tipo)], ['Dormitórios', dorm], ['Área', area.length ? [...new Set(area)].join(' a ') + ' m²' : ''],
      ['Vagas', texto(i.vagas_texto)], ['Situação', situacao], ['Construtora', texto(i.construtora)], ['Endereço', texto(i.endereco)], ['Previsão de entrega', texto(i.previsao_entrega)]
    ].filter(f => f[1]);
    const ficha = `<h1>${esc(texto(i.titulo))}</h1><p>${esc(oque + (onde ? ' em ' + onde : ''))}</p>`
      + (img ? `<img src="${esc(img)}" alt="${esc(texto(i.titulo) + (onde ? ', ' + onde : ''))}" style="max-width:100%;max-height:420px;border-radius:18px">` : '')
      + (texto(i.descricao) ? `<h2>Sobre o empreendimento</h2><p>${esc(texto(i.descricao))}</p>` : '')
      + `<h2>Informações</h2><ul>${fatos.map(f => `<li>${esc(f[0])}: ${esc(f[1])}</li>`).join('')}</ul><p><a href="/#imoveis">Ver outros apartamentos</a></p>`;
    const canonica = url.origin + '/imovel?id=' + id;
    const casa = { '@type': 'Apartment', name: texto(i.titulo), address: { '@type': 'PostalAddress', streetAddress: texto(i.endereco) || undefined, addressLocality: texto(i.cidade) || undefined, addressRegion: texto(i.uf) || undefined, postalCode: texto(i.cep) || undefined, addressCountry: 'BR' } };
    const dadosImovel = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'RealEstateListing', name: titulo, url: canonica, description: texto(i.descricao) || desc, image: img || undefined, about: casa,
        offers: Number(i.preco) > 0 ? { '@type': 'AggregateOffer', lowPrice: Math.floor(Number(i.preco)), priceCurrency: 'BRL' } : undefined },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Apartamentos', item: url.origin + '/' }, { '@type': 'ListItem', position: 2, name: texto(i.titulo), item: canonica }] }
    ] };
    const tags = [
      `<meta property="og:type" content="website">`,
      MARCAS[url.hostname] ? `<link rel="canonical" href="${esc(url.origin + '/imovel?id=' + id)}">` : '',
      `<meta property="og:title" content="${esc(titulo)}">`,
      `<meta property="og:description" content="${esc(desc)}">`,
      `<meta property="og:url" content="${esc(url.href)}">`,
      img ? `<meta property="og:image" content="${esc(img)}">` : '',
      `<meta name="description" content="${esc(desc)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
      `<script type="application/ld+json">${JSON.stringify(dadosImovel).replace(/</g, '\\u003c')}</script>`
    ].join('');
    return new HTMLRewriter()
      .on('head', { element(el) { el.append(tags, { html: true }); } })
      .on('title', { element(el) { el.setInnerContent(titulo); } })
      .on('main#detalhe', { element(el) { el.setInnerContent(ficha, { html: true }); } })
      .transform(resposta);
  } catch (e) {
    return resposta;
  }
}
