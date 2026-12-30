// V326: só avisa quando está sem internet. Não guarda telas nem dados de clientes no celular.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('fetch', ev => {
  if (ev.request.mode !== 'navigate') return;
  ev.respondWith(fetch(ev.request).catch(() => new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;text-align:center;color:#16293d;padding:20px"><div><h1>Sem internet</h1><p>Confira a conexão e tente de novo.</p><button onclick="location.reload()" style="background:#157f4f;color:#fff;border:0;border-radius:10px;padding:14px 22px;font-size:17px">Tentar de novo</button></div></body></html>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })));
});
