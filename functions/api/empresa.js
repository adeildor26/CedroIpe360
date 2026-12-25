// CI360_V54: configuração pública do site de cada empresa (cores, nome, contato, filtro do catálogo).
const BASE = 'https://wrumtnnumqnchbrjagil.supabase.co';
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' } });

export async function onRequestGet({ request, env }) {
  const key = (env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY);
  if (!key) return json({"slug": "plano-plano", "nome": "Plano&GO", "tipo": "imobiliaria", "logo_url": null, "cor_primaria": "#0047FF", "cor_escura": "#003BE6", "cor_destaque": "#3B82FF", "whatsapp": "5511988795037", "creci": "CRECI-SP TESTE-000000 (atualizar no cadastro)", "slogan": "Empreendimentos Plano&Plano", "site_modo": "proprio", "site_filtro": {"construtoras": ["Plano&Plano"]}});
  const p = new URL(request.url).searchParams;
  const slug = norm(p.get('slug')), host = String(p.get('host') || '').toLowerCase().replace(/^www\./, '');
  if (!slug && !host) return json(null);
  const q = new URLSearchParams({
    select: 'imobiliaria_id,nome_exibicao,logo_url,cor_primaria,cor_escura,cor_destaque,whatsapp,creci,slogan,site_modo,site_filtro,dominio_personalizado,cor_laterais:regras_negocio->>cor_laterais,dominios:regras_negocio->dominios,imobiliarias(slug,nome,tipo,status)',
    site_ativo: 'eq.true'
  });
  const r = await fetch(BASE + '/rest/v1/tenant_configuracoes?' + q, { headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer ' + key }) } });
  if (!r.ok) return json({ erro: 'Consulta indisponivel' }, 502);
  const rows = (await r.json()).filter(x => x.imobiliarias && x.imobiliarias.status === 'ativa');
  const e = rows.find(x => slug && (norm(x.imobiliarias.slug) === slug || norm(x.nome_exibicao) === slug || norm(x.imobiliarias.nome) === slug))
         || rows.find(x => host && String(x.dominio_personalizado || '').toLowerCase().replace(/^www\./, '') === host)
         || rows.find(x => host && Array.isArray(x.dominios) && x.dominios.map(d => String(d).toLowerCase().replace(/^www\./, '')).includes(host)); // V159: domínio próprio
  if (!e) return json(null);
  return json({
    slug: e.imobiliarias.slug, nome: e.nome_exibicao || e.imobiliarias.nome, tipo: e.imobiliarias.tipo,
    cor_laterais: e.cor_laterais, logo_url: e.logo_url, cor_primaria: e.cor_primaria, cor_escura: e.cor_escura, cor_destaque: e.cor_destaque,
    whatsapp: e.whatsapp, creci: e.creci, slogan: e.slogan, site_modo: e.site_modo, site_filtro: e.site_filtro || {}
  });
}
