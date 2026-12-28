// V254: arquivo de imoveis (VRSync) lido pelos portais. Publico por natureza; a chave no link identifica a empresa.
const BASE = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const x = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[^\x00-\x7F]/gu, (c) => '&#' + c.codePointAt(0) + ';');
const UF: Record<string, string> = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };

// deno-lint-ignore no-explicit-any
function anuncio(i: any, c: any) {
  const extra = [i.enquadramento && i.enquadramento !== 'Livre' ? 'Unidade enquadrada como ' + i.enquadramento + ', sujeita às regras do programa.' : '', i.registro ? 'Registro de incorporação: ' + i.registro + '.' : '', 'Preço e disponibilidade sujeitos a confirmação. Imagens ilustrativas.', c.empresa + ' - CRECI ' + c.creci + '.'].filter(Boolean).join('\n');
  const fotos = i.fotos.map((f: string, n: number) => `<Item medium="image"${n ? '' : ' primary="true"'}>${x(BASE + '/storage/v1/object/public/ci360-portais/' + f)}</Item>`).join('');
  const casa = /casa|sobrado/i.test(i.tipo || '');
  return `<Listing><ListingID>${x(i.id)}</ListingID><Title>${x(i.titulo)}</Title><TransactionType>For Sale</TransactionType><PublicationType>STANDARD</PublicationType>${c.site ? `<DetailViewUrl>${x(c.site + '/imovel.html?id=' + i.imovel)}</DetailViewUrl>` : ''}<Media>${fotos}</Media><Details><UsageType>Residential</UsageType><PropertyType>Residential / ${casa ? 'Home' : 'Apartment'}</PropertyType><Description>${x(i.descricao + '\n\n' + extra)}</Description><ListPrice currency="BRL">${Math.floor(i.preco)}</ListPrice><LivingArea unit="square metres">${i.area}</LivingArea><Bedrooms>${i.quartos}</Bedrooms><Bathrooms>${i.banheiros}</Bathrooms>${i.vagas == null ? '' : `<Garage type="Parking Space">${i.vagas}</Garage>`}</Details><Location displayAddress="Neighborhood"><Country abbreviation="BR">Brasil</Country><State abbreviation="${x(i.uf)}">${x(UF[i.uf] || i.uf)}</State><City>${x(i.cidade)}</City><Neighborhood>${x(i.bairro)}</Neighborhood><PostalCode>${x(i.cep)}</PostalCode></Location><ContactInfo><Name>${x(c.nome)}</Name><Email>${x(c.email)}</Email>${c.site ? `<Website>${x(c.site)}</Website>` : ''}<OfficeName>${x(c.empresa)}</OfficeName><Telephone>${x(c.telefone)}</Telephone></ContactInfo></Listing>`;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Metodo nao permitido', { status: 405 });
  const chave = new URL(req.url).pathname.match(/\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.xml$/)?.[1];
  if (!chave) return new Response('Nao encontrado', { status: 404 });
  const r = await fetch(BASE + '/rest/v1/rpc/ci360_portais_feed', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_chave: chave }) });
  if (!r.ok) return new Response('Indisponivel, tente mais tarde', { status: 503 });
  const c = await r.json();
  if (!c) return new Response('Nao encontrado', { status: 404 });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd"><Header><Provider>CedroIpe 360</Provider><Email>${x(c.email)}</Email><ContactName>${x(c.nome)}</ContactName><PublishDate>${new Date().toISOString().slice(0, 19)}</PublishDate><Telephone>${x(c.telefone)}</Telephone></Header><Listings>${c.itens.map((i: unknown) => anuncio(i, c)).join('')}</Listings></ListingDataFeed>`;
  return new Response(req.method === 'HEAD' ? null : xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
});

