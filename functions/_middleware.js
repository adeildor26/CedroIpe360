// CI360_V61: prévia de link (WhatsApp, Instagram, Facebook) na página do imóvel.
// Esses apps não executam JavaScript; o servidor insere título, descrição e foto no <head>.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// V247 (Google): robots.txt, sitemap.xml, endereço oficial, título e descrição de busca. Nada muda no visual.
const MARCAS = {
  'cedroipeimoveis.pages.dev': { nome: 'CedroIpê Imóveis', regioes: true, tel: '+5511998105322', google: 'google2ec5e10ffde0787c.html', redes: ['https://www.instagram.com/cedroipe/', 'https://www.facebook.com/profile.php?id=61597879689200'] },
  'seo-teste.cedroipeimoveis.pages.dev': { nome: 'CedroIpê Imóveis', regioes: true, tel: '+5511998105322' },
  'madami-kazzas.pages.dev': { nome: 'Madami Corretora de Imóveis' },
  'eduardo-miguel.pages.dev': { nome: 'Eduardo Miguel' },
  'planoego.pages.dev': { nome: 'Plano&GO' }
};
const INTERNAS = /^\/(central|acesso|monitor-crm|conectar|demo-|recuperar-senha|primeiro-acesso)/;
const arquivo = (corpo, tipo) => new Response(corpo, { headers: { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

// V283 (Google): foto com endereço fixo, texto do imóvel já pronto no HTML e lista de empreendimentos na página inicial.
const FOTO = /^\/foto\/([0-9a-f-]{36})$/i;
const texto = v => String(v ?? '').replace(/\s+/g, ' ').trim();
// Nome com acento só na apresentação; o cadastro continua igual
const NOMES = { 'Duetto Sao Domingos': 'Duetto São Domingos', 'Eliseu De Almeida': 'Eliseu de Almeida', 'Plano Bosque Do Carmo': 'Plano Bosque do Carmo', 'Plano Caminhos Jacana': 'Plano Caminhos Jaçanã', 'Plano Essencia': 'Plano Essência', 'Romao Puiggari': 'Romão Puiggari', 'Unni Bras': 'Unni Brás' };
const nomeCerto = t => NOMES[t] || t;
const reais = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

async function fotoFixa(context, url, id) {
  const chave = new Request(url.origin + '/foto/v290/' + id.toLowerCase()), cache = caches.default;
  const guardada = await cache.match(chave);
  if (guardada) return guardada;
  const r = await fetch(new URL('/api/catalogo?id=' + id, url), { headers: { accept: 'application/json' } });
  const i = r.ok ? (await r.json())[0] : null, origem = i && (i.capa_url || (i.imagens || [])[0]);
  if (!origem) return new Response('Foto indisponivel', { status: r.ok ? 404 : 503 });
  const f = await fetch(origem), tipo = f.headers.get('content-type') || '';
  if (!f.ok || !tipo.startsWith('image/')) return new Response('Foto indisponivel', { status: 503 });
  const saida = new Response(f.body, { headers: { 'content-type': tipo, 'cache-control': 'public, max-age=3600, s-maxage=86400' } });
  context.waitUntil(cache.put(chave, saida.clone()));
  return saida;
}

async function listaEmpreendimentos(context, url, limite = 1500) {
  const chave = new Request(url.origin + '/__lista-seo-v296'), cache = caches.default;
  const guardada = await cache.match(chave);
  if (guardada) return guardada.json();
  const r = await fetch(new URL('/api/catalogo', url), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(limite) });
  if (!r.ok) return [];
  const lista = (await r.json()).filter(i => uuid.test(i.id) && i.titulo).map(i => ({ id: i.id, t: nomeCerto(texto(i.titulo)), b: texto(i.bairro), c: texto(i.cidade), k: texto(i.construtora), s: /revis|penden/i.test(i.status || '') ? '' : texto(i.status), p: Number(i.preco) || 0, d: texto(i.dormitorios_texto || i.quartos), a: [i.area_min, i.area_max].map(Number).filter(n => n > 0), v: texto(i.vagas_texto), f: !!(i.capa_url || (i.imagens || [])[0]), m: /^\/capas\/[0-9a-z]{16}\.webp$/.test(i.capa_leve || '') ? i.capa_leve : '' }));
  context.waitUntil(cache.put(chave, new Response(JSON.stringify(lista), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } })));
  return lista;
}

// V284 (Google): páginas por região. Só usam dados do catálogo publicado; região sem imóvel não abre.
const SP = (...bairros) => i => i.c === 'São Paulo' && bairros.includes(i.b);
const TIQUATIRA = 'f3fefaa5-d63a-4e54-bcb5-0babee81dbaf'; // a construtora informa Zona Leste; o bairro do cadastro está em conferência
const ZL = SP('Cidade Antônio Estêvão de Carvalho', 'Itaquera', 'Parque Artur Alvim', 'Parque do Carmo', 'Penha', 'São Mateus', 'Vila Ema', 'Vila Nova Manchester', 'Mooca');
const REGIOES = {
  'zona-leste': { nome: 'Zona Leste', em: 'na Zona Leste de São Paulo', abre: 'Compare apartamentos novos em Itaquera, Penha, Mooca, São Mateus, Vila Ema e outros bairros da Zona Leste.', tem: i => i.id === TIQUATIRA || ZL(i) },
  'zona-sul': { nome: 'Zona Sul', em: 'na Zona Sul de São Paulo', abre: 'Compare apartamentos novos em Santo Amaro, Vila Olímpia, Vila Mariana, Saúde, Vila das Mercês e outros bairros da Zona Sul.', tem: SP('Campo Belo', 'Campo Grande', 'Indianópolis', 'Jardim Celeste', 'Moema', 'Panamby', 'Paraíso', 'Santo Amaro', 'Saúde', 'Vila Andrade', 'Vila das Mercês', 'Vila do Castelo', 'Vila Mariana', 'Vila Olímpia', 'Vila Vermelha') },
  'zona-oeste': { nome: 'Zona Oeste', em: 'na Zona Oeste de São Paulo', abre: 'Compare apartamentos novos em Pinheiros, Butantã, Rio Pequeno, Alto da Lapa e Vila dos Remédios.', tem: SP('Alto da Lapa', 'Butantã', 'Caxingui', 'Pinheiros', 'Rio Pequeno', 'Vila dos Remédios') },
  'zona-norte': { nome: 'Zona Norte', em: 'na Zona Norte de São Paulo', abre: 'Compare apartamentos novos no Bairro do Limão, no Jaçanã e no Parque São Domingos.', tem: SP('Bairro do Limão', 'Jaçanã', 'Parque São Domingos') },
  'centro': { nome: 'Centro', em: 'no Centro de São Paulo', abre: 'Compare apartamentos novos na Bela Vista, no Brás e em Campos Elíseos.', tem: SP('Bela Vista', 'Brás', 'Campos Elíseos') },
  'itaquera': { nome: 'Itaquera', em: 'em Itaquera e região', abre: 'Compare apartamentos novos em Itaquera, no Parque do Carmo e em Artur Alvim. O Arena Kazzas Itaquera 3 fica em frente ao metrô Corinthians-Itaquera e o Arena Kazzas Itaquera 4, a poucos passos.', tem: SP('Cidade Antônio Estêvão de Carvalho', 'Itaquera', 'Parque Artur Alvim', 'Parque do Carmo') },
  'santo-amaro': { nome: 'Santo Amaro', em: 'em Santo Amaro', abre: 'Compare apartamentos novos em Santo Amaro, na Zona Sul de São Paulo. O Kazzas Santo Amaro fica a 230 metros do metrô Adolfo Pinheiro.', tem: SP('Santo Amaro') },
  'ate-250-mil': { nome: 'Até R$ 250 mil', em: 'até R$ 250 mil em São Paulo', abre: 'Compare os apartamentos novos com preço inicial de até R$ 250 mil na cidade de São Paulo.', tem: i => i.c === 'São Paulo' && i.p > 0 && i.p <= 250000 }
};
const num = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const quartosTxt = d => !d ? '' : d.replace(/ e (?=.* e )/g, ', ') + (d === '1' ? ' quarto' : ' quartos');
const areaTxt = a => a.length ? [...new Set(a.map(num))].join(' a ') + ' m²' : '';
const regioesCom = lista => Object.entries(REGIOES).map(([slug, r]) => ({ slug, ...r, itens: lista.filter(r.tem) })).filter(r => r.itens.length > 1);
const linksRegioes = (lista, atual) => regioesCom(lista).filter(r => r.slug !== atual).map(r => `<a href="/apartamentos/${r.slug}">${esc(r.nome)}</a>`).join('');

function paginaRegiao(url, marca, lista, slug) {
  const r = regioesCom(lista).find(x => x.slug === slug);
  if (!r) return null;
  const itens = [...r.itens].sort((a, b) => (a.p || 1e12) - (b.p || 1e12) || a.t.localeCompare(b.t, 'pt-BR'));
  const barato = itens.find(i => i.p > 0), areas = itens.flatMap(i => i.a), endereco = url.origin + '/apartamentos/' + slug;
  const faixa = areas.length ? `de ${num(Math.min(...areas))} a ${num(Math.max(...areas))} m²` : '';
  const comVaga = itens.filter(i => /[1-9]/.test(i.v)), dois = itens.filter(i => /2/.test(i.d));
  const nomes = l => l.map(i => i.t).join(', ').replace(/, ([^,]*)$/, ' e $1');
  const titulo = `Apartamentos novos ${r.em}${barato && slug !== 'ate-250-mil' ? ' a partir de ' + reais(barato.p) : ''} | ${marca.nome}`;
  const desc = `${itens.length} empreendimentos ${r.em}${faixa ? ', ' + faixa : ''}${barato ? ', a partir de ' + reais(barato.p) : ''}. Veja fotos, compare e simule pelo WhatsApp.`;
  const perguntas = [
    barato && slug !== 'ate-250-mil' && [`Qual é o menor preço de apartamento novo ${r.em}?`, `No nosso catálogo, o menor preço inicial é o do ${barato.t}, a partir de ${reais(barato.p)}. Valores e disponibilidade sujeitos à confirmação.`],
    dois.length && [`Quais têm opção de 2 quartos?`, `${nomes(dois)}.`],
    comVaga.length && [`Quais têm opção de vaga de garagem?`, `${nomes(comVaga)}. A vaga pode não valer para todas as unidades, por isso confirme antes.`]
  ].filter(Boolean);
  const zap = 'https://wa.me/' + marca.tel.replace(/\D/g, '') + '?text=' + encodeURIComponent('Olá! Vi no site os apartamentos ' + r.em + ' e quero mais informações.');
  const primeira = itens.find(i => i.f);
  const dados = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: titulo, url: endereco, description: desc, primaryImageOfPage: primeira ? { '@type': 'ImageObject', contentUrl: fotoDe(url, primeira), url: fotoDe(url, primeira) } : undefined, mainEntity: { '@type': 'ItemList', numberOfItems: itens.length, itemListElement: itens.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.t, url: url.origin + '/imovel?id=' + i.id, image: i.f ? fotoDe(url, i) : undefined })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Apartamentos', item: url.origin + '/' }, { '@type': 'ListItem', position: 2, name: r.nome, item: endereco }] }
  ] };
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title>${FOTO_GRANDE}${ICONE(marca)}<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(endereco)}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="${esc(marca.nome)}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(endereco)}">${primeira ? `<meta property="og:image" content="${esc(url.origin)}/foto/${primeira.id}"><meta name="twitter:card" content="summary_large_image">` : ''}<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.55 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:#102747;background:#fafbff}a{color:#087a50}a:focus-visible{outline:3px solid #d4ac58;outline-offset:3px}
.w{width:min(1160px,calc(100% - 32px));margin:auto}header{background:#0b2355}header .w{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:76px}header a{color:#fff;text-decoration:none;font-weight:700}header .n{display:flex;align-items:center;gap:12px;font-size:20px}header img{border-radius:10px}
.b{display:inline-flex;align-items:center;min-height:44px;padding:10px 18px;border-radius:10px;background:#087a50;color:#fff;text-decoration:none;font-weight:700}
h1{font-size:clamp(28px,4.4vw,42px);line-height:1.15;margin:36px 0 12px;max-width:22ch;text-wrap:balance}h2{font-size:24px;margin:44px 0 14px}.i{max-width:68ch;margin:0 0 8px}.r{color:#4b5d78;margin:0 0 20px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:20px;margin:28px 0 0;padding:0;list-style:none}.g a{display:block;height:100%;background:#fff;border:1px solid #dce4ec;border-radius:14px;overflow:hidden;color:inherit;text-decoration:none}.g a:hover{border-color:#087a50}.g img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#e8eef3}.g div{padding:14px 16px 18px}.g h3{margin:0;font-size:18px}.g p{margin:4px 0 0;color:#4b5d78;font-size:15px}.g strong{display:block;margin-top:10px;font-size:19px;color:#0b2355}
.q h3{font-size:17px;margin:18px 0 4px}.q p{margin:0;max-width:72ch}.l{display:flex;flex-wrap:wrap;gap:10px}.l a{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border:1px solid #afcfc0;border-radius:10px;background:#fff;text-decoration:none;font-weight:600}
footer{margin-top:52px;padding:26px 0;background:#0b2355;color:#e4ebf0;font-size:14px}footer a{color:#fff}
</style></head><body><header><div class="w"><a class="n" href="/"><img src="/assets/cedroipe-icone-192.png" alt="" width="48" height="48">${esc(marca.nome)}</a><a href="/#imoveis">Todos os imóveis</a></div></header><main class="w"><h1>Apartamentos novos ${esc(r.em)}</h1><p class="i">${esc(r.abre)}</p><p class="r">${itens.length} empreendimentos${faixa ? ', ' + faixa : ''}${barato ? ', com preços a partir de ' + esc(reais(barato.p)) : ''}.</p><a class="b" href="${esc(zap)}">Falar no WhatsApp</a><ul class="g">${itens.map((i, n) => `<li><a href="/imovel?id=${i.id}">${i.f ? `<img src="${i.m || '/foto/' + i.id}" alt="${esc(i.t + ', ' + i.b)}" width="400" height="300"${n > 2 ? ' loading="lazy"' : ''}>` : ''}<div><h3>${esc(i.t)}</h3><p>${esc([i.b, i.c !== 'São Paulo' ? i.c : ''].filter(Boolean).join(', '))}</p><p>${esc([quartosTxt(i.d), areaTxt(i.a), i.s].filter(Boolean).join(' · '))}</p><strong>${i.p > 0 ? 'A partir de ' + esc(reais(i.p)) : 'Consulte o valor'}</strong></div></a></li>`).join('')}</ul>${perguntas.length ? `<section class="q"><h2>Dúvidas comuns</h2>${perguntas.map(p => `<h3>${esc(p[0])}</h3><p>${esc(p[1])}</p>`).join('')}</section>` : ''}<h2>Veja outras regiões</h2><nav class="l" aria-label="Outras regiões">${linksRegioes(lista, slug)}</nav></main><footer><div class="w"><strong>${esc(marca.nome)}</strong><p>Adeildo, comercial: <a href="${esc(zap)}">(11) 99810-5322</a><br>Tavares e equipe técnica, CRECI-SP 317363: <a href="https://wa.me/5511940382866">(11) 94038-2866</a></p><p>Empresa responsável: ADEILDO RODRIGUES. Valores, unidades e condições sujeitos à confirmação. <a href="/privacidade.html">Privacidade</a></p></div></footer></body></html>`;
}

function blocoEmpreendimentos(lista, marca) {
  if (!lista.length) return '';
  const itens = [...lista].sort((a, b) => (a.b || a.c).localeCompare(b.b || b.c, 'pt-BR')).map(i =>
    `<li><a href="/imovel?id=${i.id}">${esc(i.t)}</a> · ${esc([i.b, i.c].filter(Boolean).join(', '))}</li>`).join('');
  const regioes = marca.regioes ? linksRegioes(lista).replace(/<a /g, '<a style="display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border:1px solid #afcfc0;border-radius:10px;background:#fff;color:#087a50;text-decoration:none;font-weight:600" ') : '';
  return `<section class="wrap" id="listaEmpreendimentos">${regioes ? `<h2 style="margin:18px 0 12px">Apartamentos por região</h2><nav aria-label="Apartamentos por região" style="display:flex;flex-wrap:wrap;gap:10px">${regioes}</nav>` : ''}<details style="margin:18px 0;padding:14px 18px;border:1px solid #dce4ec;border-radius:14px;background:#fff"><summary style="cursor:pointer;font-weight:700">Ver todos os ${lista.length} empreendimentos por bairro</summary><ul style="columns:280px;margin:14px 0 0;padding-left:18px;line-height:1.9">${itens}</ul></details></section>`;
}

async function mapaDoSite(context, url, marca) {
  const r = await fetch(new URL('/api/catalogo', url), { headers: { accept: 'application/json' } });
  if (!r.ok) return new Response('Catalogo indisponivel', { status: 503, headers: { 'retry-after': '600' } });
  const lista = await r.json();
  const comId = (Array.isArray(lista) ? lista : []).filter(i => uuid.test(i.id)), temFoto = i => i.capa_url || (i.imagens || [])[0];
  const locais = [{ l: url.origin + '/', f: [] }].concat(comId.map(i => ({ l: url.origin + '/imovel?id=' + i.id, f: temFoto(i) ? [fotoDe(url, i)] : [] })));
  if (marca.regioes) locais.push(...regioesCom(await listaEmpreendimentos(context, url, 8000)).map(r => ({ l: url.origin + '/apartamentos/' + r.slug, f: r.itens.filter(i => i.f).map(i => fotoDe(url, i)) })));
  return arquivo('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    + locais.map(p => '<url><loc>' + esc(p.l) + '</loc>' + p.f.map(f => '<image:image><image:loc>' + esc(f) + '</image:loc></image:image>').join('') + '</url>').join('\n') + '\n</urlset>\n', 'application/xml');
}

// V288 (Google): libera foto grande na pesquisa e aponta a foto principal de cada página
const FOTO_GRANDE = '<meta name="robots" content="max-image-preview:large">';
const ICONE = marca => marca && marca.regioes ? '<link rel="icon" type="image/png" sizes="192x192" href="/assets/cedroipe-icone-192.png"><link rel="icon" type="image/png" sizes="48x48" href="/assets/cedroipe-icone-48.png"><link rel="apple-touch-icon" href="/assets/cedroipe-icone-192.png">' : '';
const fotoDe = (url, i) => url.origin + '/foto/' + i.id;

function inicioParaBusca(resposta, url, marca, lista) {
  const capa = lista.find(i => i.f && i.id === 'df65a89c-33ca-4658-8e2d-a1bf8b3bbc99') || lista.find(i => i.f);
  const titulo = 'Apartamentos novos em São Paulo | ' + marca.nome;
  const desc = 'Apartamentos novos e na planta em São Paulo, com opções do Minha Casa, Minha Vida. Veja fotos, faça a simulação e fale pelo WhatsApp. ' + marca.nome + '.';
  const dados = { '@context': 'https://schema.org', '@type': 'RealEstateAgent', name: marca.nome, url: url.origin + '/', areaServed: { '@type': 'City', name: 'São Paulo' } };
  if (marca.tel) dados.telephone = marca.tel;
  if (capa) dados.image = fotoDe(url, capa);
  if (marca.regioes) dados.logo = url.origin + '/assets/cedroipe-logo.png';
  if (marca.redes) dados.sameAs = marca.redes;
  const tags = `${FOTO_GRANDE}${ICONE(marca)}${capa ? `<meta property="og:image" content="${esc(fotoDe(url, capa))}"><meta name="twitter:card" content="summary_large_image">` : ''}<link rel="canonical" href="${esc(url.origin)}/"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">`
    + `<meta property="og:site_name" content="${esc(marca.nome)}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url.origin)}/">`
    + `<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`;
  return new HTMLRewriter()
    .on('head > title', { element(el) { el.setInnerContent(titulo); } })
    .on('meta[name="description"]', { element(el) { el.setAttribute('content', desc); } })
    .on('head', { element(el) { el.append(tags, { html: true }); } })
    .on('section#atendimento', { element(el) { const b = blocoEmpreendimentos(lista, marca); if (b) el.before(b, { html: true }); } })
    .transform(resposta);
}

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const marca = MARCAS[url.hostname];
  if (marca && (request.method === 'GET' || request.method === 'HEAD')) {
    if (marca.google && url.pathname === '/' + marca.google) return arquivo('google-site-verification: ' + marca.google, 'text/html');
    if (url.pathname === '/robots.txt') return arquivo('User-agent: *\nAllow: /\n\nSitemap: ' + url.origin + '/sitemap.xml\n', 'text/plain');
    if (url.pathname === '/sitemap.xml') { try { return await mapaDoSite(context, url, marca); } catch (e) { return new Response('Indisponivel', { status: 503 }); } }
    const foto = url.pathname.match(FOTO);
    if (foto && uuid.test(foto[1])) { try { return await fotoFixa(context, url, foto[1]); } catch (e) { return new Response('Foto indisponivel', { status: 503 }); } }
    const regiao = marca.regioes && url.pathname.match(/^\/apartamentos\/([a-z0-9-]+)\/?$/);
    if (regiao && REGIOES[regiao[1]]) {
      const lista = await listaEmpreendimentos(context, url, 8000).catch(() => []);
      if (!lista.length) return new Response('Indisponivel, tente de novo em instantes.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '600' } });
      const html = paginaRegiao(url, marca, lista, regiao[1]);
      return html ? new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' } }) : new Response('Pagina nao encontrada', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (/^\/capas\/[0-9a-z]{16}\.webp$/.test(url.pathname)) {
      const r = await next(), c = new Response(r.body, r);
      if (r.ok) c.headers.set('cache-control', 'public, max-age=31536000, immutable');
      return c;
    }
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
    const achados = await r.json(), i = achados[0];
    // V294: imóvel fora do catálogo responde 404, para o Google tirar da pesquisa
    if (!i) return Array.isArray(achados) && marca ? new Response(resposta.body, { status: 404, headers: resposta.headers }) : resposta;
    i.titulo = nomeCerto(texto(i.titulo));
    const preco = Number(i.preco) > 0 ? 'A partir de ' + Number(i.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Consulte condições';
    // V248: nome + tipo + quartos + bairro, do jeito que o cliente pesquisa no Google
    const dorm = String(i.dormitorios_texto || i.quartos || '').trim().replace(/ e (?=.* e )/g, ', ');
    const oque = [i.tipo || 'Imóvel', dorm ? `de ${dorm} ${dorm === '1' ? 'quarto' : 'quartos'}` : ''].filter(Boolean).join(' ');
    const onde = [...new Set([i.bairro, i.cidade].filter(Boolean))].join(', ');
    const nomeMarca = (MARCAS[url.hostname] || {}).nome;
    const titulo = `${i.titulo}: ${oque.toLowerCase()}${onde ? ' em ' + onde : ''}${nomeMarca ? ' | ' + nomeMarca : ''}`;
    const situacao = /revis|penden/i.test(i.status || '') ? null : i.status;
    // V284: textos novos abrem com o principal (metrô, bairro); a primeira frase vira o resumo do Google
    const frase = /Fale com a nossa equipe no WhatsApp/.test(i.descricao || '') ? (texto(i.descricao).match(/^.{40,150}?\.(?= [A-ZÀ-Ú])/) || [])[0] : '';
    const desc = frase ? [frase, preco + '.', 'Fotos e simulação pelo WhatsApp.'].join(' ') : [`${oque}${onde ? ' em ' + onde : ''}`, preco, situacao, 'Fotos, simulação e atendimento pelo WhatsApp.'].filter(Boolean).join(' · ');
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
      MARCAS[url.hostname] ? FOTO_GRANDE + ICONE(MARCAS[url.hostname]) : '',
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
