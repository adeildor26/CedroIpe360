// CI360_V113: retorno do "Conectar Facebook e Instagram".
// Troca o código do login da Meta pela chave da Página e guarda no Vault do Supabase.
// A chave nunca vai para o navegador. Precisa das variáveis META_APP_SECRET e SUPABASE_SERVICE_ROLE_KEY no Cloudflare.
const BASE = 'https://wrumtnnumqnchbrjagil.supabase.co';
const GRAPH = 'https://graph.facebook.com/v27.0';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pagina = (titulo, corpo, status = 200) => new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title>
<style>body{margin:0;background:#f3f5f8;font:15px "Segoe UI",Arial,sans-serif;color:#16283e}
main{max-width:560px;margin:8vh auto;background:#fff;border:1px solid #dce4eb;border-radius:12px;padding:28px}
h1{font-size:21px;margin:0 0 10px}p{color:#4d5f73}label{display:flex;gap:10px;align-items:center;border:1px solid #dce4eb;border-radius:8px;padding:12px;margin:8px 0;cursor:pointer}
small{color:#67788b}button,a.b{display:inline-block;border:0;border-radius:7px;padding:11px 16px;background:#16845b;color:#fff;font-weight:600;cursor:pointer;text-decoration:none;margin-top:12px}</style></head>
<body><main><h1>${esc(titulo)}</h1>${corpo}</main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' } });

const erro = msg => pagina('Não foi possível conectar', `<p>${esc(msg)}</p><a class="b" href="/central-v48.html">Voltar para a Central</a>`, 400);

async function rpc(env, nome, corpo) {
  const r = await fetch(`${BASE}/rest/v1/rpc/${nome}`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo)
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.message || 'Falha ao gravar a conexão.');
  return dados;
}

async function salvarEVoltar(env, estado, paginaId, origem) {
  const r = await rpc(env, 'ci360_meta_salvar', { p_estado: estado, p_pagina: paginaId });
  return Response.redirect(origem + '/central-v48.html#meta=ok&pagina=' + encodeURIComponent(r.pagina || ''), 302);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const q = url.searchParams;
  if (q.get('error')) return erro('O login no Facebook foi cancelado ou não autorizado. Tente de novo e marque a Página e o Instagram da empresa.');
  const code = q.get('code'), estado = q.get('state');
  if (!code || !estado || !/^[0-9a-f]{48}$/.test(estado)) return erro('Link de retorno inválido. Clique de novo em "Conectar" na Central.');
  if (!env.META_APP_SECRET || !env.SUPABASE_SERVICE_ROLE_KEY) return erro('A conexão ainda não foi configurada no servidor (falta a chave secreta do app da Meta).');
  const appId = env.META_APP_ID || '2248470059062674';
  const redirect = url.origin + '/api/meta/retorno';
  try {
    // código -> chave do usuário -> chave de longa duração
    let r = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({ client_id: appId, client_secret: env.META_APP_SECRET, redirect_uri: redirect, code }));
    let d = await r.json();
    if (!d.access_token) return erro('O Facebook não liberou o acesso: ' + (d.error?.message || 'resposta inesperada') + '.');
    r = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: appId, client_secret: env.META_APP_SECRET, fb_exchange_token: d.access_token }));
    const longa = (await r.json()).access_token || d.access_token;
    // Páginas (com a chave de cada uma, que não expira) e o Instagram ligado
    r = await fetch(`${GRAPH}/me/accounts?` + new URLSearchParams({ fields: 'id,name,access_token,instagram_business_account{id,username}', limit: '100', access_token: longa }));
    d = await r.json();
    const paginas = (d.data || []).filter(p => p.access_token);
    if (!paginas.length) return erro('Nenhuma Página foi liberada. Clique em Conectar de novo e, na janela do Facebook, marque a Página e o Instagram da empresa.');
    const cand = await rpc(env, 'ci360_meta_candidatos', { p_estado: estado, p_paginas: paginas });
    if (paginas.length === 1) return await salvarEVoltar(env, estado, paginas[0].id, url.origin);
    const lista = (cand.paginas || []).map((p, i) => `<label><input type="radio" name="pagina" value="${esc(p.id)}" ${i === 0 ? 'checked' : ''}>
      <span><b>${esc(p.nome)}</b><br><small>${p.instagram_usuario ? 'Instagram @' + esc(p.instagram_usuario) : 'Sem Instagram ligado (só Facebook)'}</small></span></label>`).join('');
    return pagina('Escolha a Página de ' + (cand.empresa || 'sua empresa'), `<p>Sua conta administra mais de uma Página. Qual delas é da <b>${esc(cand.empresa || 'empresa')}</b>?</p>
      <form method="post" action="/api/meta/retorno"><input type="hidden" name="state" value="${esc(estado)}">${lista}<button>Conectar esta Página</button></form>`);
  } catch (e) {
    return erro(e.message || 'Erro inesperado.');
  }
}

export async function onRequestPost({ request, env }) {
  const f = await request.formData();
  const estado = String(f.get('state') || ''), pag = String(f.get('pagina') || '');
  if (!/^[0-9a-f]{48}$/.test(estado) || !/^\d{5,25}$/.test(pag)) return erro('Escolha inválida. Clique de novo em "Conectar" na Central.');
  try { return await salvarEVoltar(env, estado, pag, new URL(request.url).origin); } catch (e) { return erro(e.message || 'Erro inesperado.'); }
}
