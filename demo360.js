// V319: contas de demonstração. Lado da matriz (liberar, prazo, compra) e lado do interessado (5 imóveis e Quero comprar).
const moeda = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const dt = v => v ? new Date(v).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
const faltam = v => Math.max(0, Math.ceil((new Date(v) - Date.now()) / 864e5));
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const AJUDA = 'Quero ajuda para escolher';
function estilo(e) {
  if (document.getElementById('dm-css')) return; const s = e('style'); s.id = 'dm-css';
  s.textContent = '.dm-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:14px;margin:12px 0}.dm-f label{display:grid;gap:6px;font-weight:600;min-width:0}.dm-f input,.dm-f select,.dm-f textarea{width:100%;box-sizing:border-box}.dm-l{display:grid;gap:12px;margin:14px 0}.dm-c{border:1px solid #dbe3ea;border-radius:12px;padding:14px 16px;background:#fff;display:grid;gap:8px;min-width:0}.dm-c[data-q="1"]{border-color:#0f766e;box-shadow:0 0 0 1px #0f766e;background:#f0fdfa}.dm-t{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}.dm-t b{overflow-wrap:anywhere}.dm-s{border-radius:99px;padding:3px 11px;font-size:.82rem;background:#e2e8f0;color:#334155}.dm-s[data-s=Ativa]{background:#dcfce7;color:#166534}.dm-s[data-s=Vencida],.dm-s[data-s=Bloqueada]{background:#fee2e2;color:#991b1b}.dm-c .actions{margin:0}.dm-m{white-space:pre-wrap;background:#f8fafc;border:1px solid #dbe3ea;border-radius:10px;padding:12px;margin:10px 0;overflow-wrap:anywhere}.dm-b{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#ecfdf5;border:1px solid #0f766e;border-radius:12px;padding:12px 16px;margin:0 0 14px;color:#134e4a}.dm-b[data-u="1"]{background:#fffbeb;border-color:#d97706;color:#78350f}.dm-d{width:min(560px,calc(100% - 28px));box-sizing:border-box;border:1px solid #ced9e2;border-radius:14px;padding:22px;color:#182b3e}.dm-p{display:grid;gap:10px;margin:14px 0}.dm-p label{display:flex;gap:10px;border:1px solid #cbd5e1;border-radius:10px;padding:12px;cursor:pointer}.dm-p label:has(input:checked){border-color:#0f766e;box-shadow:0 0 0 2px #0f766e}.dm-p input{width:auto;flex:none}.dm-p span{display:grid;gap:3px}';
  document.head.append(s);
}
const campo = (e, g, rot, el) => { const l = e('label', rot); l.append(el); g.append(l); return el; };
const opcoes = (e, L) => { const s = e('select'); for (const [v, t] of L) s.add(new Option(t, v)); return s; };

// ---------- matriz ----------
export async function contasDemo({ db, e, button, host, aviso }) {
  estilo(e); const novo = e('section', '', 'panel'), res = e('div'), lista = e('section', '', 'panel'); host.append(novo, lista);
  let D = { contas: [] };
  const rpc = async (f, p) => { const { data, error } = await db.rpc(f, p); if (error) throw error; return data; };
  const recado = r => 'Olá, ' + r.nome.split(' ')[0] + '! Seu teste grátis do sistema CedroIpe360 foi liberado por ' + r.dias + ' dias.\n\n1. Abra este link: https://cedroipeimoveis.pages.dev/central-v48#convite=' + r.token + '\n2. Confirme o seu WhatsApp e crie a sua senha\n\nVocê pode ver todas as áreas com dados de exemplo e cadastrar até 5 imóveis. Se gostar, clique em Quero comprar.\n\nO link é só seu e vale 48 horas.';
  function mostraLink(r) {
    const t = recado(r), fone = String(r.whatsapp).replace(/\D/g, ''), a = e('a', 'Abrir no WhatsApp'), ac = e('div', '', 'actions'); a.href = 'https://wa.me/' + (fone.length <= 11 ? '55' : '') + fone + '?text=' + encodeURIComponent(t); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'btn-ok'; a.style.cssText = 'display:inline-flex;align-items:center;padding:9px 14px;border-radius:7px;background:#157f4f;color:#fff;text-decoration:none;font-weight:600';
    ac.append(a, button('Copiar mensagem', async () => { try { await navigator.clipboard.writeText(t); aviso('Mensagem copiada.'); } catch { prompt('Copie a mensagem:', t); } }, 'sec'));
    res.replaceChildren(e('b', 'Conta demo de ' + r.nome + ' pronta. Envie esta mensagem:'), e('div', t, 'dm-m'), ac); res.scrollIntoView({ block: 'nearest' });
  }
  const acao = async (b, p, ok) => { b.disabled = true; try { const r = await rpc('ci360_demo_acao', p); D = r.painel; desenha(); if (r.token) mostraLink(r); else aviso(ok); } catch (x) { b.disabled = false; aviso(x.message); } };
  const f = e('form'), g = e('div', '', 'dm-f'), nome = campo(e, g, 'Nome do interessado', e('input')), mail = campo(e, g, 'E-mail', e('input')), fone = campo(e, g, 'WhatsApp com DDD', e('input')), dias = campo(e, g, 'Prazo do teste', opcoes(e, [['15', '15 dias'], ['30', '30 dias']])), ok = e('button', 'Criar conta demo');
  nome.required = mail.required = fone.required = true; nome.maxLength = 100; mail.type = 'email'; fone.type = 'tel'; ok.type = 'submit'; f.append(g, ok);
  f.onsubmit = async ev => { ev.preventDefault(); ok.disabled = true; try { const r = await rpc('ci360_demo_liberar', { p_nome: nome.value, p_email: mail.value, p_whatsapp: fone.value, p_dias: +dias.value }); D = r.painel; f.reset(); desenha(); mostraLink(r); } catch (x) { aviso(x.message); } ok.disabled = false; };
  novo.append(e('h2', 'Liberar conta demo'), e('p', 'Não precisa de cadastro antes. A pessoa recebe um link, cria a própria senha e o prazo começa ali.', 'muted'), f, res);
  function desenha() {
    const L = D.contas, q = L.filter(x => x.compra).length; lista.replaceChildren(e('h2', 'Contas demo'), e('p', L.length ? plural(L.filter(x => x.status === 'Ativa').length, 'ativa', 'ativas') + ' · ' + plural(L.filter(x => x.status === 'Aguardando').length, 'aguardando acesso', 'aguardando acesso') + ' · ' + plural(q, 'quer comprar', 'querem comprar') : 'Nenhuma conta demo ainda.', 'muted'));
    const box = e('div', '', 'dm-l'); for (const x of L) {
      const c = e('article', '', 'dm-c'), t = e('div', '', 'dm-t'), s = e('span', x.status === 'Aguardando' ? 'Aguardando acesso' : x.status, 'dm-s'), ac = e('div', '', 'actions'); s.dataset.s = x.status; if (x.compra) c.dataset.q = 1;
      t.append(e('b', x.nome || x.email), s); c.append(t, e('span', [x.email, x.whatsapp].filter(Boolean).join(' · '), 'muted'), e('span', x.status === 'Aguardando' ? 'Teste de ' + x.dias + ' dias, começa quando a pessoa criar a senha.' : 'De ' + dt(x.inicio) + ' até ' + dt(x.fim) + (x.status === 'Ativa' ? ' (' + (faltam(x.fim) === 1 ? 'falta 1 dia' : 'faltam ' + faltam(x.fim) + ' dias') + ')' : '') + ' · ' + x.imoveis + ' de 5 imóveis'));
      if (x.compra) c.append(e('b', '💰 Quer comprar: ' + x.compra.pacote + ' · pedido em ' + dt(x.compra.em)), ...(x.compra.recado ? [e('span', '“' + x.compra.recado + '”')] : []));
      const p = (a, d) => ({ p_email: x.email, p_acao: a, p_dias: d ?? null });
      if (x.compra) { const w = String(x.whatsapp || '').replace(/\D/g, ''); if (w) { const a = e('a', 'Chamar no WhatsApp'); a.href = 'https://wa.me/' + (w.length <= 11 ? '55' : '') + w; a.target = '_blank'; a.rel = 'noopener noreferrer'; ac.append(a); } const b = button('Já atendi', () => acao(b, p('atendida'), 'Pedido marcado como atendido.'), 'sec'); ac.append(b); }
      if (x.convite) { const b = button('Gerar link de novo', () => acao(b, p('link')), 'sec'), z = button('Cancelar', () => { if (confirm('Cancelar a conta demo de ' + x.nome + '?')) acao(z, p('cancelar'), 'Conta demo cancelada.'); }, 'sec'); ac.append(b, z); }
      else { for (const d of [15, 30]) { const b = button('Renovar ' + d + ' dias', () => acao(b, p('renovar', d), 'Teste renovado por ' + d + ' dias a partir de hoje.'), 'sec'); ac.append(b); } if (x.status !== 'Bloqueada') { const z = button('Bloquear', () => { if (confirm('Bloquear ' + (x.nome || x.email) + '? A pessoa perde o acesso agora.')) acao(z, p('bloquear'), 'Conta bloqueada.'); }, 'perigo'); ac.append(z); } }
      c.append(ac); box.append(c);
    } lista.append(box);
  }
  try { D = await rpc('ci360_demo_painel'); desenha(); } catch (x) { lista.append(e('p', x.message, 'notice')); }
}
export async function avisoCompra({ db, e, button, host, abrir }) {
  const { data } = await db.rpc('ci360_demo_painel'); const q = (data?.contas || []).filter(x => x.compra); if (!q.length || !host.isConnected) return; estilo(e);
  const d = e('div', '', 'dm-b'); d.append(e('b', '💰 ' + (q.length === 1 ? q[0].nome + ' quer comprar o sistema' : q.length + ' pessoas querem comprar o sistema')), button('Ver pedido', abrir)); host.append(d);
}

// ---------- interessado ----------
export function comprar({ db, e, button, dados, aoSalvar, fim }) {
  estilo(e); const d = e('dialog', '', 'dm-d'), f = e('form'), box = e('div', '', 'dm-p'), rec = e('textarea'), ok = e('button', 'Enviar pedido'), est = e('p'), ac = e('div', '', 'actions'), l = e('label', 'Recado (opcional)'); est.setAttribute('role', 'status');
  const P = [...(dados.planos || []).map(p => [p.nome, 'Pacote ' + p.nome, (p.descricao || '') + ' ' + (p.preco == null ? 'Valor a combinar.' : moeda(p.preco) + ' por mês.')]), [AJUDA, AJUDA, 'A gente conversa e indica o melhor para você.']];
  P.forEach(([v, n, t], i) => { const x = e('label'), r = e('input'), s = e('span'); r.type = 'radio'; r.name = 'dmp'; r.value = v; r.checked = dados.compra ? dados.compra.pacote === v : i === P.length - 1; s.append(e('b', n), e('small', t.trim())); x.append(r, s); box.append(x); });
  rec.maxLength = 400; rec.rows = 3; rec.style.cssText = 'width:100%;box-sizing:border-box'; l.style.cssText = 'display:grid;gap:6px;font-weight:600'; l.append(rec); ok.type = 'submit'; ac.append(ok, button('Fechar', () => d.close(), 'sec'));
  f.append(box, l, ac, est); d.append(e('h2', fim ? 'Seu teste terminou' : 'Quero comprar'), e('p', dados.compra ? 'Já recebemos o seu pedido em ' + dt(dados.compra.em) + '. Você pode mudar o pacote se quiser.' : 'Escolha um pacote. Entramos em contato no WhatsApp que você cadastrou. Nada é cobrado aqui.'), f);
  f.onsubmit = async ev => { ev.preventDefault(); ok.disabled = true; est.textContent = 'Enviando...'; const { data, error } = await db.rpc('ci360_demo_comprar', { p_pacote: f.querySelector('input[name=dmp]:checked')?.value, p_recado: rec.value }); if (error) { ok.disabled = false; est.textContent = error.message; return; } aoSalvar?.(data); f.replaceChildren(e('p', 'Pedido recebido! Vamos falar com você pelo WhatsApp cadastrado.'), button('Fechar', () => d.close())); };
  d.addEventListener('close', () => d.remove(), { once: true }); document.body.append(d); d.showModal();
}
export function faixa({ e, button, host, dados, abrir }) {
  estilo(e); const n = faltam(dados.vencimento_em), d = e('div', '', 'dm-b'); if (n <= 3) d.dataset.u = 1;
  d.append(e('span', (n <= 1 ? 'Último dia de teste' : 'Faltam ' + n + ' dias de teste') + ' · ' + dados.meus_imoveis.length + ' de ' + dados.limite_imoveis + ' imóveis cadastrados' + (dados.compra ? ' · pedido de compra enviado' : '')), button(dados.compra ? 'Meu pedido' : 'Quero comprar', abrir, 'ok')); host.prepend(d);
}
export function meusImoveis({ db, e, button, host, dados, form, aoSalvar, abrirCompra, aviso }) {
  estilo(e); const L = dados.meus_imoveis, max = dados.limite_imoveis, p = e('section', '', 'panel'); host.append(p);
  if (form) {
    let edita = null; const f = e('form'), g = e('div', '', 'dm-f'), h = e('h2', 'Cadastrar imóvel'), I = { titulo: campo(e, g, 'Nome do imóvel', e('input')), tipo: campo(e, g, 'Tipo', opcoes(e, [['Novo', 'Novo'], ['Usado', 'Usado'], ['Aluguel', 'Aluguel']])), bairro: campo(e, g, 'Bairro', e('input')), preco: campo(e, g, 'Preço (R$)', e('input')), area: campo(e, g, 'Área em m² (opcional)', e('input')), quartos: campo(e, g, 'Quartos (opcional)', e('input')) }, ok = e('button', 'Salvar imóvel'), ac = e('div', '', 'actions');
    I.titulo.required = I.bairro.required = I.preco.required = true; I.titulo.maxLength = 80; I.bairro.maxLength = 60; for (const k of ['preco', 'area', 'quartos']) I[k].inputMode = 'decimal'; ok.type = 'submit'; ac.append(ok); f.append(g, ac);
    const num = v => { let s = String(v).replace(/[^\d.,]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return s; };
    f.onsubmit = async ev => { ev.preventDefault(); ok.disabled = true; const { data, error } = await db.rpc('ci360_demo_imovel_salvar', { p_id: edita, p_dados: { titulo: I.titulo.value, tipo: I.tipo.value, bairro: I.bairro.value, preco: num(I.preco.value), area: num(I.area.value), quartos: num(I.quartos.value) } }); ok.disabled = false; if (error) return aviso(error.message); aoSalvar(data); };
    p.append(h, e('p', 'Teste de verdade: fica salvo na sua conta, só você vê e nada é publicado. Você usou ' + L.length + ' de ' + max + ' cadastros.', 'muted'), f);
    const cheio = () => { f.hidden = L.length >= max && !edita; }; cheio();
    if (L.length >= max) { const b = e('div', '', 'dm-b'); b.append(e('span', 'Você já usou os ' + max + ' cadastros do teste. Ainda dá para editar os seus imóveis.'), button('Quero comprar', abrirCompra, 'ok')); p.append(b); }
    p.editar = x => { edita = x.id; h.textContent = 'Editar ' + x.titulo; for (const k in I) I[k].value = x[k] ?? ''; cheio(); f.hidden = false; h.scrollIntoView({ block: 'center' }); };
  }
  const s = e('section', '', 'panel'); s.append(e('h2', 'Meus imóveis de teste')); if (!L.length) s.append(e('p', 'Você ainda não cadastrou nenhum.', 'muted'));
  const box = e('div', '', 'dm-l'); for (const x of L) { const c = e('article', '', 'dm-c'), t = e('div', '', 'dm-t'); t.append(e('b', x.titulo), e('span', x.tipo, 'dm-s')); c.append(t, e('span', [x.bairro, moeda(x.preco), x.area && x.area + ' m²', x.quartos && plural(x.quartos, 'quarto', 'quartos')].filter(Boolean).join(' · '))); if (p.editar) { const a = e('div', '', 'actions'); a.append(button('Editar', () => p.editar(x), 'sec')); c.append(a); } box.append(c); } s.append(box); host.append(s);
}
