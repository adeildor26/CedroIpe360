// V305: visual das centrais. Cartões e seções que minimizam e maximizam, com a escolha lembrada no navegador.
const ler = k => { try { return JSON.parse(localStorage.getItem('ci360:abertos:' + k)); } catch { return null; } };
const gravar = (k, v) => { try { localStorage.setItem('ci360:abertos:' + k, JSON.stringify(v)); } catch {} };
export const lembrar = { ler, gravar };
export function estilo() {
  if (document.getElementById('su-css')) return; const s = document.createElement('style'); s.id = 'su-css';
  s.textContent = `.su-card{background:#fff;border:1px solid #dbe3ea;border-radius:14px;margin:0 0 14px;overflow:hidden}
.su-topo{display:flex;align-items:center;gap:14px;justify-content:space-between;padding:16px 18px}.su-topo h3{margin:0 0 3px;font-size:1.08rem}.su-topo p{margin:0;color:#526779;font-size:.9rem}.su-topo button{flex:none;min-width:112px;margin:0}
.su-card.aberto .su-topo{border-bottom:1px solid #dbe3ea;background:#f7f9fb}.su-corpo{padding:16px 18px}.su-corpo[hidden]{display:none}
.su-sec{border:1px solid #e2e8f0;border-radius:10px;margin:12px 0;background:#fff}.su-sec[hidden]{display:none}.su-sec>summary{cursor:pointer;font-weight:700;padding:13px 16px;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:10px}.su-sec>summary::-webkit-details-marker{display:none}.su-sec>summary::after{content:'+';font-size:1.3rem;line-height:1;color:#0f766e}.su-sec[open]>summary::after{content:'–'}.su-sec[open]>summary{border-bottom:1px solid #e2e8f0}.su-sec>summary:focus-visible{outline:3px solid #0f766e;outline-offset:2px;border-radius:10px}.su-dentro{padding:6px 16px 14px}
@media(max-width:560px){.su-topo{align-items:flex-start;padding:14px}.su-topo button{min-width:0}.su-corpo{padding:12px}}`;
  document.head.append(s);
}
export function secao(e, chave, titulo, aberta, ...itens) {
  estilo(); const d = e('details', '', 'su-sec'), c = e('div', '', 'su-dentro'), g = ler(chave); d.open = g ?? aberta; d.append(e('summary', titulo), c); c.append(...itens);
  d.addEventListener('toggle', () => gravar(chave, d.open)); d.addEventListener('invalid', () => { d.open = true; }, true); return d;
}
// Cartão que só carrega o conteúdo quando é maximizado
export function cartao({ e, button, id, titulo, texto, aberto, carregar }) {
  estilo(); const s = e('section', '', 'su-card'), t = e('div', '', 'su-topo'), n = e('div'), c = e('div', '', 'su-corpo'); let feito = false;
  c.id = 'su-' + id; n.append(e('h3', titulo), e('p', texto)); const b = button('', () => mudar(c.hidden), 'sec'); b.setAttribute('aria-controls', c.id); t.append(n, b); s.append(t, c);
  function mudar(v, guarda = true) { c.hidden = !v; s.classList.toggle('aberto', v); b.textContent = v ? 'Minimizar' : 'Maximizar'; b.setAttribute('aria-expanded', String(v)); b.setAttribute('aria-label', b.textContent + ' ' + titulo); if (guarda) gravar('central-' + id, v); if (v && !feito) { feito = true; recarregar(); } }
  async function recarregar() { const h = e('div'), m = e('p', 'Carregando...', 'muted'); c.replaceChildren(m, h); try { await carregar(h, recarregar); m.remove(); } catch { feito = false; c.replaceChildren(e('p', 'Não foi possível abrir. Minimize e maximize para tentar de novo.', 'notice')); } }
  s.mudar = mudar; queueMicrotask(() => mudar(aberto ?? ler('central-' + id) ?? false, false)); return s;
}
