// V326: sistema como aplicativo no celular. Instalação sem loja e botões embaixo da tela.
const CSS = `.ap-b,.ap-i{display:none}
@media(max-width:780px){#app.ap{grid-template-columns:minmax(0,1fr)}#app.ap>main{min-width:0}#app.ap{padding-bottom:calc(66px + env(safe-area-inset-bottom))}#app.ap #sidebar{display:none}#app.ap.ap-aberto #sidebar{display:block;position:fixed;inset:0 0 calc(62px + env(safe-area-inset-bottom)) 0;z-index:900;max-height:none;height:auto;overflow:auto}
#app.ap #toggleMenu,#app.ap .homolog{display:none}#app.ap>main>header{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}#app.ap>main>header>*{flex:none}
#app.ap .ap-b{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;position:fixed;left:0;right:0;bottom:0;z-index:901;background:#fff;border-top:1px solid #d5dee6;padding:5px 4px calc(6px + env(safe-area-inset-bottom))}
#app.ap .ap-b button{background:none;border:0;color:#526273;font-size:12px;font-weight:600;margin:0;padding:5px 2px;min-height:50px;display:grid;gap:2px;justify-items:center;border-radius:10px}.ap-b span{font-size:21px;line-height:1.1}#app.ap .ap-b button[aria-current=true]{color:#0f766e;background:#f0fdfa}#app.ap .ap-b button:focus-visible{outline:3px solid #0f766e;outline-offset:-3px}
.ap-i[data-on]{display:block;position:fixed;left:0;right:0;bottom:0;z-index:1000;background:#fff;border-top:1px solid #cbd6df;border-radius:22px 22px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px #0f172a33}.ap-t{display:flex;gap:14px;align-items:center}.ap-t img{width:104px;height:auto;flex:none}.ap-t b{font-size:1.15rem;display:block}.ap-i p{margin:3px 0 0;color:#526273;font-size:.95rem}.ap-i button{width:100%;margin:14px 0 0;min-height:48px;font-size:1.05rem}.ap-i button+button{margin-top:6px;background:none;color:#526273;border:0}.ap-i ol{margin:12px 0 0;padding-left:20px;line-height:1.7}}`;
const guarda = { ler: () => { try { return +localStorage.getItem('ci360:app:depois') || 0; } catch { return 0; } }, por: () => { try { localStorage.setItem('ci360:app:depois', Date.now()); } catch {} } };
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, celular = () => matchMedia('(max-width:780px)').matches, iphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
let barra, painel, pedido = window.__instalar || null;
const css = () => { if (document.getElementById('ap-css')) return; const s = document.createElement('style'); s.id = 'ap-css'; s.textContent = CSS; document.head.append(s); };
const el = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; };

export function botoes({ app, itens, atual, ir, menuAberto }) {
  css(); if (!itens.length) { app.classList.remove('ap', 'ap-aberto'); barra?.remove(); barra = null; return; }
  app.classList.add('ap'); if (!barra) { barra = el('nav', '', 'ap-b'); barra.setAttribute('aria-label', 'Principais'); app.append(barra); }
  const abre = v => { app.classList.toggle('ap-aberto', v); pinta(); if (v) document.getElementById('sidebar').scrollTop = 0; };
  const pinta = () => { const m = app.classList.contains('ap-aberto'); for (const b of barra.children) { const on = b.dataset.k === 'menu' ? m : !m && b.dataset.k === atual; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); if (b.dataset.k === 'menu') b.setAttribute('aria-expanded', m); } };
  barra.replaceChildren(...[...itens, ['menu', '☰', 'Menu']].map(([k, ic, t]) => { const b = el('button'); b.type = 'button'; b.dataset.k = k; const i = el('span', ic); i.setAttribute('aria-hidden', 'true'); b.append(i, t); b.onclick = () => k === 'menu' ? abre(!app.classList.contains('ap-aberto')) : (abre(false), ir(k)); return b; }));
  if (!menuAberto) app.classList.remove('ap-aberto'); pinta();
}

function mostra() {
  if (painel || instalado() || !celular()) return; if (!pedido && !iphone()) return;
  css(); painel = el('section', '', 'ap-i'); painel.dataset.on = 1; painel.setAttribute('aria-label', 'Instalar aplicativo'); const t = el('div', '', 'ap-t'), d = el('div'), img = el('img'); img.src = '/assets/cedroipe-logo.png'; img.alt = 'CedroIpê Imóveis'; img.width = 104; d.append(el('b', 'Instale no seu celular'), el('p', 'Abra o sistema com um toque, sem procurar o link.')); t.append(img, d); painel.append(t);
  const fecha = () => { painel?.remove(); painel = null; };
  if (pedido) { const b = el('button', 'Instalar aplicativo', 'btn-ok'); b.type = 'button'; b.onclick = async () => { const p = pedido; pedido = window.__instalar = null; fecha(); p.prompt(); try { const r = await p.userChoice; if (r.outcome !== 'accepted') guarda.por(); } catch {} }; painel.append(b); }
  else { const o = el('ol'); for (const x of ['Toque em Compartilhar, no Safari.', 'Escolha Adicionar à Tela de Início.', 'Toque em Adicionar.']) o.append(el('li', x)); painel.append(o); }
  const n = el('button', 'Agora não'); n.type = 'button'; n.onclick = () => { guarda.por(); fecha(); }; painel.append(n); document.body.append(painel);
}
export const podeInstalar = () => !instalado() && celular() && (!!pedido || iphone());
export const instalar = () => { painel?.remove(); painel = null; mostra(); };
export function iniciar() {
  if (navigator.serviceWorker) navigator.serviceWorker.register('/app-sw.js', { scope: '/central-v48' }).catch(() => {});
  const talvez = () => { if (Date.now() - guarda.ler() > 7 * 864e5) mostra(); }; addEventListener('ci360-instalar', () => { pedido = window.__instalar; talvez(); }); addEventListener('appinstalled', () => { painel?.remove(); painel = null; }); talvez();
}
