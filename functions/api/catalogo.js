const TENANT_ID = 'b3e02226-6602-4775-8d7a-6155b2c0f993';
const BUCKET = 'ci360-catalogo-importado';
const RPC = 'ci360_site_catalogo_v36';
const SUPABASE_URL = 'https://wrumtnnumqnchbrjagil.supabase.co';
const SIGNED_URL_TTL_SECONDS = 86400;
const MAX_SIGN_BATCH = 100;

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

function safeError(value) {
  return String(value || 'erro desconhecido').replace(/[\r\n\t]+/g, ' ').slice(0, 350);
}

function isVideo(media) {
  const value = String(media?.storage_path || media?.url || media?.path || '');
  return /\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(value);
}

function normalizeSignedPath(value) {
  let path = String(value || '').replace(/^\/+/, '');
  if (path.startsWith(`${BUCKET}/`)) path = path.slice(BUCKET.length + 1);
  return path;
}

function makeSignedUrl(raw) {
  if (!raw) return null;
  const base = new URL(SUPABASE_URL);
  if (/^https?:\/\//i.test(raw)) {
    const absolute = new URL(raw);
    return absolute.origin === base.origin ? absolute.href : null;
  }

  // Supabase retorna normalmente /object/sign/{bucket}/{path}?token=...
  // O endpoint público do projeto precisa do prefixo /storage/v1.
  const path = String(raw).startsWith('/storage/v1/')
    ? String(raw)
    : `/storage/v1${String(raw).startsWith('/') ? '' : '/'}${raw}`;
  return new URL(path, base).href;
}

export async function onRequestGet({ request, env }) {
  const serviceKey = env?.SUPABASE_SERVICE_ROLE_KEY;
  if (typeof serviceKey !== 'string' || serviceKey.trim().length < 20) {
    console.error('CI360_CONFIG: secret SUPABASE_SERVICE_ROLE_KEY ausente ou invalido');
    return json({
      erro: 'Catalogo indisponivel: falta configurar o secret do servidor.',
      codigo: 'CI360_CONFIG'
    }, 503);
  }

  let requestedId = null;
  try {
    requestedId = new URL(request.url).searchParams.get('id');
  } catch {
    return json({ erro: 'URL de requisicao invalida.', codigo: 'CI360_URL' }, 400);
  }

  if (requestedId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedId)) {
    return json({ erro: 'ID de empreendimento invalido.', codigo: 'CI360_ID' }, 400);
  }

  const headers = {
    apikey: serviceKey.trim(),
    Authorization: `Bearer ${serviceKey.trim()}`,
    'Content-Type': 'application/json'
  };

  try {
    // A URL do projeto e fixa e validada; nunca usar uma chave como SUPABASE_URL.
    const rpcResponse = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${RPC}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_imovel: requestedId || null })
    });

    const rpcText = await rpcResponse.text();
    if (!rpcResponse.ok) {
      console.error('CI360_RPC_HTTP', rpcResponse.status, safeError(rpcText));
      return json({
        erro: 'Falha ao consultar o catalogo no Supabase.',
        codigo: 'CI360_RPC',
        http: rpcResponse.status,
        detalhe: safeError(rpcText)
      }, 502);
    }

    let payload;
    try { payload = JSON.parse(rpcText); }
    catch {
      console.error('CI360_RPC_JSON_INVALIDO', safeError(rpcText));
      return json({ erro: 'Resposta do banco nao e JSON valido.', codigo: 'CI360_RPC_JSON' }, 502);
    }

    let rows = payload;
    if (!Array.isArray(rows) && rows && typeof rows === 'object') {
      if (Array.isArray(rows[RPC])) rows = rows[RPC];
      else if (Array.isArray(rows.data)) rows = rows.data;
    }
    if (!Array.isArray(rows)) {
      console.error('CI360_RPC_FORMATO', safeError(JSON.stringify(payload)));
      return json({ erro: 'A funcao do catalogo nao retornou uma lista.', codigo: 'CI360_RPC_FORMAT' }, 502);
    }

    // O RPC ja aplica as regras de publicacao. Aqui restringimos bucket e tenant
    // para impedir que a API assine arquivos de outro tenant.
    const records = rows.map(row => {
      const source = Array.isArray(row?.midias) ? row.midias : [];
      const media = source.filter(item =>
        item &&
        item.bucket === BUCKET &&
        typeof item.storage_path === 'string' &&
        item.storage_path.startsWith(`${TENANT_ID}/`) &&
        /\.(png|jpe?g|webp|avif|gif|mp4|webm|mov|m4v)$/i.test(item.storage_path)
      );

      // Na listagem publica basta a capa. A ficha ?id= recebe a galeria completa.
      const selected = requestedId ? media : media.filter(item => !isVideo(item)).slice(0, 1);
      return { row, media: selected };
    });

    const paths = [...new Set(records.flatMap(record => record.media.map(item => item.storage_path)))];
    const signedUrls = new Map();

    // Assinatura em lotes reduz chamadas ao Storage. A service-role fica no Worker.
    for (let offset = 0; offset < paths.length; offset += MAX_SIGN_BATCH) {
      const batch = paths.slice(offset, offset + MAX_SIGN_BATCH);
      const signResponse = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${BUCKET}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_SECONDS, paths: batch })
      });

      const signText = await signResponse.text();
      if (!signResponse.ok) {
        console.error('CI360_STORAGE_HTTP', signResponse.status, safeError(signText));
        return json({
          erro: 'Catalogo consultado, mas o Storage nao conseguiu assinar as imagens.',
          codigo: 'CI360_STORAGE',
          http: signResponse.status,
          detalhe: safeError(signText)
        }, 502);
      }

      let signedItems;
      try { signedItems = JSON.parse(signText); }
      catch {
        console.error('CI360_STORAGE_JSON_INVALIDO', safeError(signText));
        return json({ erro: 'Resposta invalida ao assinar as imagens.', codigo: 'CI360_STORAGE_JSON' }, 502);
      }

      if (!Array.isArray(signedItems)) {
        console.error('CI360_STORAGE_FORMATO', safeError(JSON.stringify(signedItems)));
        return json({ erro: 'O Storage nao retornou uma lista de URLs.', codigo: 'CI360_STORAGE_FORMAT' }, 502);
      }

      for (const item of signedItems) {
        const raw = item?.signedURL || item?.signedUrl;
        const path = normalizeSignedPath(item?.path);
        const url = makeSignedUrl(raw);
        if (path && url && !item?.error) signedUrls.set(path, url);
      }
    }

    const result = records.map(({ row, media }) => ({
      ...row,
      midias: media
        .filter(item => signedUrls.has(normalizeSignedPath(item.storage_path)))
        .map(item => ({
          ...item,
          url: signedUrls.get(normalizeSignedPath(item.storage_path))
        }))
    }));

    const totalSigned = result.reduce((sum, row) => sum + (Array.isArray(row.midias) ? row.midias.length : 0), 0);
    return json(result, 200, {
      'X-Catalog-Count': String(result.length),
      'X-Catalog-Signed-Media': String(totalSigned),
      'X-Catalog-Mode': requestedId ? 'detail' : 'list'
    });
  } catch (error) {
    console.error('CI360_CATALOGO_FATAL', safeError(error?.stack || error?.message || error));
    return json({ erro: 'Erro interno ao carregar o catalogo.', codigo: 'CI360_API_ERROR' }, 502);
  }
}
