// CI360_V119: troca o código do login da Meta pela chave da Página, no servidor do Supabase.
// A chave secreta do app fica no Vault (colada na Central). Nada de segredo no Cloudflare nem no navegador.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const GRAPH = "https://graph.facebook.com/v27.0";
const APP_ID = Deno.env.get("META_APP_ID") || "2248470059062674";
const BASE = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGENS = /^https:\/\/([a-z0-9-]+\.)?cedroipeimoveis\.pages\.dev$|^https:\/\/(www\.)?cedroipeimoveis\.com\.br$/;

const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function rpc(nome: string, corpo: unknown) {
  const r = await fetch(`${BASE}/rest/v1/rpc/${nome}`, {
    method: "POST",
    headers: { apikey: SR, Authorization: "Bearer " + SR, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "Falha ao gravar a conexão.");
  return d;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não aceito." }, 405);
  let b: Record<string, string>;
  try { b = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const estado = String(b.state || "");
  if (!/^[0-9a-f]{48}$/.test(estado)) return json({ erro: "Link de retorno inválido. Clique de novo em \"Conectar\" na Central." }, 400);
  try {
    // 2º passo: a pessoa escolheu a Página
    if (b.pagina) {
      if (!/^\d{5,25}$/.test(String(b.pagina))) return json({ erro: "Escolha inválida." }, 400);
      const r = await rpc("ci360_meta_salvar", { p_estado: estado, p_pagina: String(b.pagina) });
      return json({ acao: "salvo", pagina: r.pagina || "" });
    }
    const code = String(b.code || ""), redirect = String(b.redirect_uri || "");
    const origem = redirect.replace(/\/api\/meta\/retorno$/, "");
    if (!code || !ORIGENS.test(origem)) return json({ erro: "Retorno inválido." }, 400);
    const segredo = await rpc("ci360_meta_app_segredo", {});
    if (!segredo) return json({ erro: "Falta colar a chave secreta do app da Meta na Central (Redes Sociais > Publicações)." }, 400);
    let r = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({ client_id: APP_ID, client_secret: segredo, redirect_uri: redirect, code }));
    let d = await r.json();
    if (!d.access_token) return json({ erro: "O Facebook não liberou o acesso: " + (d.error?.message || "resposta inesperada") + "." }, 400);
    r = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({ grant_type: "fb_exchange_token", client_id: APP_ID, client_secret: segredo, fb_exchange_token: d.access_token }));
    const longa = (await r.json()).access_token || d.access_token;
    r = await fetch(`${GRAPH}/me/accounts?` + new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: longa }));
    d = await r.json();
    const paginas = (d.data || []).filter((p: { access_token?: string }) => p.access_token);
    if (!paginas.length) return json({ erro: "Nenhuma Página foi liberada. Clique em Conectar de novo e, na janela do Facebook, clique em Editar configurações e marque a Página e o Instagram da empresa." }, 400);
    const cand = await rpc("ci360_meta_candidatos", { p_estado: estado, p_paginas: paginas });
    if (paginas.length === 1) {
      const s = await rpc("ci360_meta_salvar", { p_estado: estado, p_pagina: paginas[0].id });
      return json({ acao: "salvo", pagina: s.pagina || "" });
    }
    return json({ acao: "escolher", empresa: cand.empresa || "", paginas: cand.paginas || [] });
  } catch (e) {
    return json({ erro: (e as Error).message || "Erro inesperado." }, 400);
  }
});
