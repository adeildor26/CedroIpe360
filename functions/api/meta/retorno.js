// CI360_V113: retorno do "Conectar Facebook e Instagram".
// Troca o código do login da Meta pela chave da Página e guarda no Vault do Supabase.
// V119: a troca acontece na função meta-conectar do Supabase (chave secreta no Vault). Aqui não há segredo.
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

const erro = msg => pagina('Não foi possível conectar', `<p>${esc(msg)}</p><p><small>Se você recebeu um link da equipe CedroIpê, abra o link de novo e tente outra vez.</small></p>`, 400);

const FUNC = BASE + '/functions/v1/meta-conectar';
async function servidor(corpo) {
  const r = await fetch(FUNC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (d.erro) throw new Error(d.erro);
  return d;
}
// V127: quem veio pelo link do cliente (conectar.html) vê a tela de "Pronto"; a equipe volta para a Central
const doCliente = req => /(?:^|;\s*)ci360_convite=1/.test(req.headers.get('Cookie') || '');
const volta = (req, pag) => {
  const origem = new URL(req.url).origin;
  if (doCliente(req)) {
    const r = pagina('Pronto! Redes conectadas ✅', `<p>A Página <b>${esc(pag || '')}</b> foi conectada com sucesso.</p><p>A partir de agora a equipe prepara os vídeos e eles só são postados depois de aprovados. Pode fechar esta tela.</p>`);
    r.headers.append('Set-Cookie', 'ci360_convite=; path=/api/meta; max-age=0; secure; samesite=lax');
    return r;
  }
  // MK360: quem conectou pelo Marketplace 360 volta para la
  if (/(?:^|;\s*)mk360=1/.test(req.headers.get('Cookie') || '')) return new Response(null, { status: 303, headers: { Location: '/marketplace360', 'Set-Cookie': 'mk360=; path=/api/meta; max-age=0; secure; samesite=lax', 'Cache-Control': 'no-store' } });
  return Response.redirect(origem + '/central-v48.html#meta=ok&pagina=' + encodeURIComponent(pag || ''), 302);
};

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const q = url.searchParams;
  // V149c: retorno da autorização de CONTAS DE ANÚNCIOS (state = UUID) usa este mesmo endereço já liberado no app
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q.get('state') || '')) {
    const p = new URLSearchParams({ ads_state: q.get('state'), ads_code: q.get('code') || '' });
    const er = q.get('error_description') || q.get('error_message') || q.get('error_reason') || q.get('error'); if (er) p.set('ads_erro', er.slice(0, 300));
    return new Response(null, { status: 303, headers: { Location: '/central-v48#' + p, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  }
  if (q.get('error')) return erro('O login no Facebook foi cancelado ou não autorizado. Tente de novo e marque a Página e o Instagram da empresa.');
  const code = q.get('code'), estado = q.get('state');
  if (!code || !estado || !/^[0-9a-f]{48}$/.test(estado)) return erro('Link de retorno inválido. Clique de novo em "Conectar" na Central.');
  try {
    const d = await servidor({ code, state: estado, redirect_uri: url.origin + '/api/meta/retorno' });
    if (d.acao === 'salvo') return volta(request, d.pagina);
    const lista = (d.paginas || []).map((p, i) => `<label><input type="radio" name="pagina" value="${esc(p.id)}" ${i === 0 ? 'checked' : ''}>
      <span><b>${esc(p.nome)}</b><br><small>${p.instagram_usuario ? 'Instagram @' + esc(p.instagram_usuario) : 'Sem Instagram ligado (só Facebook)'}</small></span></label>`).join('');
    return pagina('Escolha a Página de ' + (d.empresa || 'sua empresa'), `<p>Sua conta administra mais de uma Página. Qual delas é da <b>${esc(d.empresa || 'empresa')}</b>?</p>
      <form method="post" action="/api/meta/retorno"><input type="hidden" name="state" value="${esc(estado)}">${lista}<button>Conectar esta Página</button></form>`);
  } catch (e) {
    return erro(e.message || 'Erro inesperado.');
  }
}

export async function onRequestPost({ request }) {
  const f = await request.formData();
  const estado = String(f.get('state') || ''), pag = String(f.get('pagina') || '');
  if (!/^[0-9a-f]{48}$/.test(estado) || !/^\d{5,25}$/.test(pag)) return erro('Escolha inválida. Clique de novo em "Conectar" na Central.');
  try { const d = await servidor({ state: estado, pagina: pag }); return volta(request, d.pagina); }
  catch (e) { return erro(e.message || 'Erro inesperado.'); }
}
