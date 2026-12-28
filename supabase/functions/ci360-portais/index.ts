// V255: portais de imoveis. GET /<chave>.xml = VRSync (ZAP, VivaReal, OLX); GET /<chave>/chavesnamao.xml = Chaves na Mao;
// POST /contatos/<olx|chavesnamao>/<chave de contatos> = contato do portal entra no CRM. A chave no link identifica a empresa.
const BASE = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const U = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
const limpo = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
const u8 = (v: unknown) => limpo(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const x = (v: unknown) => u8(v).replace(/[^\x00-\x7F]/gu, (c) => '&#' + c.codePointAt(0) + ';');
const cdata = (v: unknown) => '<![CDATA[' + limpo(v).replace(/]]>/g, ']] >') + ']]>';
const UF: Record<string, string> = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
// [tipo no cadastro, VRSync, Chaves na Mao]; o primeiro que combinar vale
const TIPOS: [RegExp, string, string][] = [[/cobertura/i, 'Penthouse', 'Cobertura'], [/st[uú]dio/i, 'Studio', 'Kitnet / Stúdio'], [/kitnet/i, 'Kitnet', 'Kitnet / Stúdio'], [/flat/i, 'Flat', 'Flat'], [/loft/i, 'Loft', 'Loft'], [/sobrado/i, 'Sobrado', 'Casa / Sobrado'], [/casa/i, 'Home', 'Casa / Sobrado'], [/./, 'Apartment', 'Apartamento']];
const tipo = (t: string) => TIPOS.find(([r]) => r.test(t || 'Apartamento'))!;
const foto = (f: string) => BASE + '/storage/v1/object/public/ci360-portais/' + f;

// deno-lint-ignore no-explicit-any
const texto = (i: any, c: any) => i.descricao + '\n\n' + [i.enquadramento && i.enquadramento !== 'Livre' ? 'Unidade enquadrada como ' + i.enquadramento + ', sujeita às regras do programa.' : '', i.registro ? 'Registro de incorporação: ' + i.registro + '.' : '', 'Preço e disponibilidade sujeitos a confirmação. Imagens ilustrativas.', c.empresa + ' - CRECI ' + c.creci + '.'].filter(Boolean).join('\n');

// deno-lint-ignore no-explicit-any
function anuncioOlx(i: any, c: any) {
  const fotos = i.fotos.map((f: string, n: number) => `<Item medium="image"${n ? '' : ' primary="true"'}>${x(foto(f))}</Item>`).join('');
  return `<Listing><ListingID>${x(i.id)}</ListingID><Title>${x(i.titulo)}</Title><TransactionType>For Sale</TransactionType><PublicationType>STANDARD</PublicationType>${c.site ? `<DetailViewUrl>${x(c.site + '/imovel.html?id=' + i.imovel)}</DetailViewUrl>` : ''}<Media>${fotos}</Media><Details><UsageType>Residential</UsageType><PropertyType>Residential / ${tipo(i.tipo)[1]}</PropertyType><Description>${x(texto(i, c))}</Description><ListPrice currency="BRL">${Math.floor(i.preco)}</ListPrice><LivingArea unit="square metres">${i.area}</LivingArea><Bedrooms>${i.quartos}</Bedrooms><Bathrooms>${i.banheiros}</Bathrooms>${i.vagas == null ? '' : `<Garage type="Parking Space">${i.vagas}</Garage>`}</Details><Location displayAddress="Neighborhood"><Country abbreviation="BR">Brasil</Country><State abbreviation="${x(i.uf)}">${x(UF[i.uf] || i.uf)}</State><City>${x(i.cidade)}</City><Neighborhood>${x(i.bairro)}</Neighborhood><PostalCode>${x(i.cep)}</PostalCode></Location><ContactInfo><Name>${x(c.nome)}</Name><Email>${x(c.email)}</Email>${c.site ? `<Website>${x(c.site)}</Website>` : ''}<OfficeName>${x(c.empresa)}</OfficeName><Telephone>${x(c.telefone)}</Telephone></ContactInfo></Listing>`;
}

// Chaves na Mao exige todas as tags, mesmo vazias, em UTF-8. Sem rua: o portal mostra so o bairro.
// deno-lint-ignore no-explicit-any
function anuncioCnm(i: any, c: any) {
  const v: Record<string, unknown> = { referencia: i.id, codigo_cliente: i.id, link_cliente: c.site ? c.site + '/imovel.html?id=' + i.imovel : '', titulo: i.titulo, transacao: 'V', finalidade: 'RE', destaque: 0, tipo: tipo(i.tipo)[2], valor: Math.floor(i.preco), area_util: i.area, quartos: i.quartos, garagem: i.vagas ?? '', banheiro: i.banheiros, estado: i.uf, cidade: i.cidade, bairro: i.bairro, cep: String(i.cep).replace(/\D/g, ''), esconder_endereco_imovel: 1, data_atualizacao: i.atualizado };
  const t = (n: string) => `<${n}>${u8(v[n] ?? '')}</${n}>`;
  return '<imovel>' + ['referencia', 'codigo_cliente', 'link_cliente', 'titulo', 'transacao', 'transacao2', 'finalidade', 'finalidade2', 'destaque', 'tipo', 'tipo2', 'valor', 'valor_locacao', 'valor_iptu', 'valor_condominio', 'area_total', 'area_util', 'conservacao', 'quartos', 'suites', 'garagem', 'banheiro', 'closet', 'salas', 'despensa', 'bar', 'cozinha', 'quarto_empregada', 'escritorio', 'area_servico', 'lareira', 'varanda', 'lavanderia', 'aceita_pet', 'estado', 'cidade', 'bairro', 'cep', 'endereco', 'numero', 'complemento', 'esconder_endereco_imovel'].map(t).join('')
    + `<descritivo>${cdata(texto(i, c))}</descritivo><fotos_imovel>` + i.fotos.map((f: string) => `<foto><url>${u8(foto(f))}</url><data_atualizacao>${u8(i.atualizado)}</data_atualizacao></foto>`).join('') + '</fotos_imovel>'
    + ['data_atualizacao', 'latitude', 'longitude', 'video', 'tour_360', 'area_comum', 'area_privativa', 'aceita_troca', 'periodo_locacao'].map(t).join('') + '</imovel>';
}

const rpc = (nome: string, corpo: unknown) => fetch(BASE + '/rest/v1/rpc/' + nome, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
const json = (http: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status: http, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function contato(req: Request, portal: string, chave: string) {
  const bruto = await req.text();
  if (bruto.length > 65536) return json(413, { ok: false });
  let p: unknown;
  try { p = JSON.parse(bruto); } catch { return json(400, { ok: false, erro: 'JSON invalido' }); }
  const r = await rpc('ci360_portais_contato', { p_chave: chave, p_portal: portal, p });
  if (!r.ok) { console.error('contato', portal, r.status); return json(503, { ok: false }); } // o portal tenta de novo
  const d = await r.json();
  return json(d.http, { ok: d.http === 200, ...(d.erro ? { erro: d.erro } : {}) });
}

Deno.serve(async (req: Request) => {
  const rota = new URL(req.url).pathname;
  if (req.method === 'POST') {
    const m = rota.match(new RegExp('/contatos/(olx|chavesnamao)/' + U + '/?$'));
    return m ? await contato(req, m[1], m[2]) : new Response('Nao encontrado', { status: 404 });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Metodo nao permitido', { status: 405 });
  const m = rota.match(new RegExp('/' + U + '(/chavesnamao)?\\.xml$'));
  if (!m) return new Response('Nao encontrado', { status: 404 });
  const portal = m[2] ? 'chavesnamao' : 'olx';
  const r = await rpc('ci360_portais_feed', { p_chave: m[1], p_portal: portal, p_contar: req.method === 'GET' });
  if (!r.ok) return new Response('Indisponivel, tente mais tarde', { status: 503 });
  const c = await r.json();
  if (!c) return new Response('Nao encontrado', { status: 404 });
  const xml = portal === 'chavesnamao'
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<Document><imoveis>${c.itens.map((i: unknown) => anuncioCnm(i, c)).join('')}</imoveis></Document>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd"><Header><Provider>CedroIpe 360</Provider><Email>${x(c.email)}</Email><ContactName>${x(c.nome)}</ContactName><PublishDate>${new Date().toISOString().slice(0, 19)}</PublishDate><Telephone>${x(c.telefone)}</Telephone></Header><Listings>${c.itens.map((i: unknown) => anuncioOlx(i, c)).join('')}</Listings></ListingDataFeed>`;
  return new Response(req.method === 'HEAD' ? null : xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
});
