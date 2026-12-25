// CI360_V61: prévia de link (WhatsApp, Instagram, Facebook) na página do imóvel.
// Esses apps não executam JavaScript; o servidor insere título, descrição e foto no <head>.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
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
    const titulo = `${i.titulo} | ${[i.bairro, i.cidade].filter(Boolean).join(', ')}`;
    const desc = [preco, i.quartos ? i.quartos + ' dormitório(s)' : null, i.status, 'Fotos, simulação e atendimento pelo WhatsApp.'].filter(Boolean).join(' · ');
    const img = i.capa_url || (i.imagens || [])[0] || '';
    const tags = [
      `<meta property="og:type" content="website">`,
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
