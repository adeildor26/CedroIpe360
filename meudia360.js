// V325: Meu dia (na abertura), distribuir clientes e Marketing por tarefa.
import { estilo as estiloBase } from './setup-ui360.js?v=1';
const CSS = `.md{display:grid;gap:10px}.md h4{margin:10px 0 0;font-size:1rem}.md p{margin:0}.md-a{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.md-a button{margin:0}
.md-k{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #d5dee6;border-radius:12px;padding:10px 14px;flex-wrap:wrap}.md-k>span{font-size:1.4rem;flex:none}.md-k>div{flex:1 1 170px;min-width:0;display:grid;gap:2px}.md-k b{overflow-wrap:anywhere}.md-k>.md-a{display:flex;flex:0 1 auto}.md-k>.md-a[hidden]{display:none}.md-k>.md-r{flex:1 1 100%;border-top:1px solid #e2e8f0;padding-top:10px}.md-k small{color:#526273;font-size:.88rem}.md-k button{margin:0}.md-k input{width:22px;height:22px;flex:none;margin:0}.md-k select{flex:0 1 190px;min-width:0;margin:0}.md-k[data-c=r]{border-color:#dc2626}.md-k[data-c=a]{border-color:#d97706}
.md-n{border:1px solid #d5dee6;border-radius:10px;padding:10px 14px;background:#f8fafc}.md-n[data-c=ok]{border-color:#157f4f;background:#f0fdf4}.md-box{margin:0 0 16px}.md-nova{border-color:#0f766e;background:#f0fdfa}#btnNovidades.md-sino{background:#0f766e;color:#fff;border-color:#0f766e}.md-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:10px}`;
const estilo = e => { estiloBase(); if (!document.getElementById('md-css')) { const s = e('style', CSS); s.id = 'md-css'; document.head.append(s); } };
const ha = d => d < 1 ? 'desde hoje' : d === 1 ? 'há 1 dia' : 'há ' + d + ' dias', dias = t => Math.max(0, Math.floor((Date.now() - new Date(t)) / 864e5)), pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const cartao = ({ e, button }, ic, t, s, b, fn, cor, tipo) => { const k = e('div', '', 'md-k'), i = e('span', ic), d = e('div'); i.setAttribute('aria-hidden', 'true'); if (cor) k.dataset.c = cor; d.append(e('b', t), e('small', s)); k.append(i, d); if (b) { const x = button(b, fn, tipo || 'sec'); x.setAttribute('aria-label', b + ': ' + t); k.append(x); } return k; };
const secao = (e, chave, tit, aberta) => { const d = e('details', '', 'su-sec md-box'), c = e('div', '', 'su-dentro'), s = e('summary', tit); d.append(s, c); let v; try { v = localStorage.getItem('ci360:md:' + chave); } catch {} d.open = v == null ? aberta : v === '1'; d.addEventListener('toggle', () => { try { localStorage.setItem('ci360:md:' + chave, d.open ? '1' : '0'); } catch {} }); return { d, c, s }; };

export async function meuDia(x) {
  const { db, T, e, button, host, ficha, lidera } = x; estilo(e);
  const { data, error } = await db.rpc('ci360_negocios_kanban', { p_empresa: T, p_dias: 30 }); if (error || !host.isConnected) return;
  const C = data?.cartoes || [], hoje = new Date().toDateString(), A = C.filter(c => c.col === 'atender'), V = C.filter(c => c.visita && new Date(c.visita).toDateString() === hoje).sort((a, z) => a.visita < z.visita ? -1 : 1), R = C.filter(c => c.col === 'risco'), nA = data?.resumo?.atender?.n ?? A.length, nR = data?.resumo?.risco?.n ?? R.length;
  const { d, c, s } = secao(e, 'dia', '☀️ Meu dia: ' + (nA + V.length + nR ? [nA && nA + ' para chamar', V.length && pl(V.length, 'visita hoje', 'visitas hoje'), nR && pl(nR, 'atrasado', 'atrasados')].filter(Boolean).join(' · ') : 'tudo em dia'), true), m = e('div', '', 'md'); c.append(m);
  const quem = k => lidera ? ' · ' + (k.dono || 'sem corretor') : '';
  const grupo = (t, n, L, f) => { if (!L.length) return; m.append(e('h4', t + ' (' + n + ')')); const g = e('div', '', 'md'); g.append(...L.slice(0, 3).map(f)); m.append(g); if (L.length > 3) { const a = e('div', '', 'md-a'); let q = 3; const b = button('', () => { const p = L.slice(q, q + 20); q += p.length; g.append(...p.map(f)); rot(); }, 'sec'), rot = () => { if (q >= L.length) a.remove(); else b.textContent = 'Ver mais ' + Math.min(20, L.length - q) + ' de ' + (L.length - q); }; rot(); a.append(b); m.append(a); } };
  const P = p => p.emp || 'Sem imóvel definido';
  grupo('🔴 Chamar agora', nA, A, p => cartao(x, '👤', p.nome || 'Sem nome', P(p) + ' · esperando ' + ha(p.parado) + quem(p), 'Atender', () => ficha(p.id), 'r', 'ok'));
  grupo('📅 Visitas de hoje', V.length, V, p => cartao(x, '🏠', new Date(p.visita).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + (p.nome || 'Sem nome'), P(p) + quem(p), 'Abrir ficha', () => ficha(p.id)));
  grupo('🟠 Está atrasado', nR, R, p => cartao(x, '⏰', p.nome || 'Sem nome', P(p) + ' · sem contato ' + ha(p.parado) + quem(p), 'Retomar', () => ficha(p.id), 'a'));
  if (!m.childElementCount) m.append(e('p', 'Ninguém esperando, nenhuma visita hoje e nenhum retorno atrasado.', 'muted'));
  const sem = A.filter(p => !p.dono && !p.chave).length; if (x.distribuir && sem) { const n = e('div', '', 'md-k'), t = e('div'); t.append(e('b', pl(sem, 'cliente está sem corretor', 'clientes estão sem corretor')), e('small', 'Passe todos para a equipe de uma vez.')); n.append(t, button('Distribuir clientes', x.distribuir, 'ok')); m.prepend(n); }
  host.append(d); void s;
}

export async function distribuir(x) {
  const { db, T, e, button, host, aviso } = x; estilo(e);
  const rpc = async (f, p) => { const { data, error } = await db.rpc(f, { p_empresa: T, ...p }); if (error) throw new Error(error.message); return data; };
  let D; try { D = await rpc('ci360_distribuir_ver'); } catch { return; } if (!host.isConnected) return;
  const { d, c, s } = secao(e, 'dist', '', false); if (x.abrir) d.open = true; host.append(d); let feito = null;
  const desenha = () => {
    const C = D.clientes, on = new Set(D.pessoas.filter(p => p.entrou).map(p => p.codigo)), sai = new Set(C.filter(k => k.autorizou && !/teste|homolog/i.test(k.origem || '')).map(k => k.id)), fixo = new Map(), m = e('div', '', 'md'); c.replaceChildren(m); s.textContent = '👥 Distribuir clientes sem corretor (' + C.length + ')';
    const u = feito || D.ultimo; if (u) { const n = e('div', '', 'md-n md-a'); n.dataset.c = 'ok'; n.append(e('b', pl(u.n, 'cliente distribuído', 'clientes distribuídos') + (feito ? '.' : ' nas últimas 24 horas.')), button('Desfazer', async ev => { const b = ev?.currentTarget || n.querySelector('button'); if (!confirm('Tirar esses clientes dos corretores? Quem já começou a ser atendido fica onde está.')) return; b.disabled = true; try { const r = await rpc('ci360_distribuir_desfazer', { p_lote: u.lote }); feito = null; D = await rpc('ci360_distribuir_ver'); desenha(); aviso(pl(r.voltaram, 'cliente voltou', 'clientes voltaram') + ' para a lista.' + (r.ficaram ? ' ' + pl(r.ficaram, 'já estava em atendimento e ficou', 'já estavam em atendimento e ficaram') + '.' : '')); } catch (y) { b.disabled = false; aviso(y.message); } }, 'sec')); m.append(n); }
    if (!C.length) return m.append(e('p', 'Todos os clientes do mês já têm corretor.', 'muted'));
    if (!D.pessoas.length) return m.append(e('p', 'Nenhum corretor recebe clientes ainda. Cadastre em Equipe e acessos.', 'muted'));
    const q = e('div', '', 'md-g'), l = e('div', '', 'md'), a = e('div', '', 'md-a'), tot = e('p', '', 'muted'); let quantos = 8; tot.setAttribute('aria-live', 'polite');
    m.append(e('h4', '1. Quem vai receber'), q, e('h4', '2. Confira e distribua'), tot, a, l); let plano;
    const conta = () => { const P = D.pessoas.filter(p => on.has(p.codigo)).map(p => ({ ...p, t: +p.n, r: 0 })); plano = new Map(); for (const k of C) if (sai.has(k.id)) { const f = P.find(p => p.codigo === fixo.get(k.id)); if (f) { f.t++; f.r++; plano.set(k.id, f.codigo); } } for (const k of C) if (sai.has(k.id) && !plano.has(k.id) && P.length) { const p = P.reduce((w, z) => z.t < w.t ? z : w); p.t++; p.r++; plano.set(k.id, p.codigo); } return P; };
    const faz = () => {
      const P = conta(); q.replaceChildren(...D.pessoas.map(p => { const r = P.find(z => z.codigo === p.codigo), k = cartao(x, '👤', p.nome, 'Recebeu ' + pl(+p.n, 'cliente', 'clientes') + ' em 30 dias' + (p.entrou ? '' : ' · ainda não entrou no sistema') + (r ? ' · vai receber ' + r.r : '')), i = e('input'); i.type = 'checkbox'; i.checked = !!r; i.setAttribute('aria-label', p.nome + ' recebe clientes'); i.onchange = () => { i.checked ? on.add(p.codigo) : on.delete(p.codigo); faz(); }; k.prepend(i); return k; }));
      tot.textContent = !P.length ? 'Marque pelo menos uma pessoa acima.' : pl(plano.size, 'cliente marcado', 'clientes marcados') + ' de ' + C.length + '. Clientes de teste ou sem autorização de contato começam desmarcados.'; go.hidden = !plano.size; go.textContent = 'Distribuir ' + pl(plano.size, 'cliente', 'clientes');
      l.replaceChildren(...C.slice(0, quantos).map(k => { const y = cartao(x, '👤', k.nome || 'Sem nome', (k.emp || 'Sem imóvel definido') + ' · chegou ' + (dias(k.em) < 1 ? 'hoje' : ha(dias(k.em))) + (k.autorizou ? '' : ' · sem autorização de contato')), i = e('input'), o = e('select'); i.type = 'checkbox'; i.checked = sai.has(k.id); i.setAttribute('aria-label', 'Distribuir ' + (k.nome || 'cliente')); i.onchange = () => { i.checked ? sai.add(k.id) : sai.delete(k.id); faz(); }; y.prepend(i); if (plano.has(k.id)) { o.setAttribute('aria-label', 'Corretor de ' + (k.nome || 'cliente')); for (const p of P) o.append(new Option(p.nome, p.codigo)); o.value = plano.get(k.id); o.onchange = () => { fixo.set(k.id, o.value); faz(); }; y.append(o); } return y; }));
      if (C.length > quantos) { const w = e('div', '', 'md-a'); w.append(button('Ver os outros ' + (C.length - quantos), () => { quantos = 999; faz(); }, 'sec')); l.append(w); }
    };
    const go = button('', async () => { const it = [...plano].map(([id, para]) => ({ id, para })), nomes = conta().filter(p => p.r).map(p => p.nome + ': ' + p.r).join('\n'); if (!confirm('Distribuir ' + pl(it.length, 'cliente', 'clientes') + '?\n\n' + nomes + '\n\nVocê pode desfazer em até 24 horas.')) return; go.disabled = true; try { const r = await rpc('ci360_distribuir', { p_itens: it }); feito = r.feitos ? { lote: r.lote, n: r.feitos } : null; D = await rpc('ci360_distribuir_ver'); desenha(); aviso(pl(r.feitos, 'cliente distribuído', 'clientes distribuídos') + '.' + (r.pulados ? ' ' + pl(r.pulados, 'já tinha corretor', 'já tinham corretor') + '.' : '') + ' Avise a equipe: o sistema não mandou WhatsApp.'); } catch (y) { go.disabled = false; aviso(y.message); } }, 'ok'); a.append(go); faz();
  }; desenha(); if (x.abrir) d.scrollIntoView({ block: 'start' });
}

export function marketing(x) {
  const { e, host, abrir, pode } = x; estilo(e); const m = e('div', '', 'md md-box'), g1 = e('div', '', 'md-g'), g2 = e('div', '', 'md-g');
  const L = [['🎬', 'Criar vídeo de um imóvel', 'Ex.: vídeo de 30 segundos com as fotos', 'Criar vídeo', 'studio', 'Criar vídeos', 1], ['📱', 'Publicar nas redes sociais', 'Ex.: Instagram, Facebook e TikTok', 'Abrir', 'redes', 'Publicações', 1], ['📢', 'Fazer um anúncio', 'Ex.: apartamentos em Itaquera', 'Criar anúncio', 'marketing', 'Criar campanha', 1], ['✅', 'Aprovar campanhas', 'O que está esperando o seu sim', 'Ver', 'marketing', 'Aprovações'], ['🎞️', 'Aprovar vídeos', 'Vídeos prontos para conferir', 'Ver', 'studio', 'Aprovações'], ['📅', 'Calendário de publicações', 'O que sai hoje e na semana', 'Abrir', 'redes', 'Agenda'], ['📈', 'O que deu resultado', 'Quais conteúdos funcionaram melhor', 'Abrir', 'conteudo', 'Resumo']].filter(z => pode(z[4], z[5]));
  for (const z of L) (z[6] ? g1 : g2).append(cartao(x, z[0], z[1], z[2], z[3], () => abrir(z[4], z[5]), '', z[6] ? 'ok' : 'sec'));
  if (g1.childElementCount) m.append(e('h4', 'O que você quer fazer?'), g1); if (g2.childElementCount) m.append(e('h4', 'Acompanhar'), g2); host.append(m);
}

// V327: contatos do WhatsApp que não falaram de imóvel. Só o ADM vê, porque podem ser pessoais.
export async function triagem(x) {
  const { db, T, e, button, host, aviso } = x; estilo(e); const rpc = async (f, p) => { const { data, error } = await db.rpc(f, { p_empresa: T, ...p }); if (error) throw new Error(error.message); return data; };
  let D; try { D = await rpc('ci360_triagem_ver'); } catch { return; } if (!host.isConnected || !D?.length) return;
  const NOME = { conferir: 'A conferir', pessoal: 'Pessoais', corretor: 'Corretores parceiros', teste: 'Testes e equipe' }; let vista = D.some(k => k.tipo === 'conferir') ? 'conferir' : 'pessoal', busca = '', max = 10;
  const { d, c, s } = secao(e, 'triagem', '', false); host.append(d);
  const marca = async (ids, tipo, frase) => { try { await rpc('ci360_triagem_marcar', { p_ids: ids, p_tipo: tipo }); D = await rpc('ci360_triagem_ver') || []; desenha(); aviso(frase); } catch (y) { aviso(y.message); } };
  function desenha() {
    const n = D.filter(k => k.tipo === 'conferir').length; s.textContent = '📥 A conferir (' + n + ')' + (n ? '' : ' · contatos pessoais e testes guardados'); const m = e('div', '', 'md'), a = e('div', '', 'md-a'); c.replaceChildren(m);
    m.append(e('p', 'Quem escreve no WhatsApp sem falar de imóvel fica aqui, fora do Meu dia e da equipe. Só o ADM vê.', 'muted'));
    for (const t in NOME) { const q = D.filter(k => k.tipo === t).length, b = button(NOME[t] + ' (' + q + ')', () => { vista = t; max = 10; desenha(); }, vista === t ? 'ok' : 'sec'); b.setAttribute('aria-pressed', vista === t); a.append(b); } m.append(a);
    const l = e('div', '', 'md'), i = e('input'); i.type = 'search'; i.placeholder = 'Buscar pelo nome'; i.value = busca; i.setAttribute('aria-label', 'Buscar contato pelo nome'); i.style.margin = '0'; i.oninput = () => { busca = i.value; lista(); }; m.append(i, l);
    const lista = () => {
      const L = D.filter(k => k.tipo === vista && (k.nome || '').toLowerCase().includes(busca.trim().toLowerCase())); l.replaceChildren(); if (!L.length) return l.append(e('p', busca ? 'Nenhum contato com esse nome.' : 'Nada aqui.', 'muted'));
      for (const k of L.slice(0, max)) { const y = cartao(x, '👤', k.nome || 'Sem nome', (k.msg ? '“' + k.msg + '” · ' : '') + new Date(k.dia).toLocaleDateString('pt-BR')), g = e('div', '', 'md-a'); g.append(button('É cliente', () => marca([k.id], 'cliente', k.nome + ' voltou para a lista de clientes.'), 'ok')); if (vista === 'conferir') g.append(button('Contato pessoal', () => marca([k.id], 'pessoal', k.nome + ' ficou como contato pessoal.'), 'sec')); if (vista !== 'corretor' && vista !== 'teste') g.append(button('É corretor', () => marca([k.id], 'corretor', k.nome + ' ficou como corretor parceiro.'), 'sec')); y.append(g); l.append(y); }
      if (L.length > max) { const w = e('div', '', 'md-a'); w.append(button('Ver mais ' + (L.length - max), () => { max = 999; lista(); }, 'sec')); l.append(w); }
    }; lista();
  } desenha();
}

// V328: carteira de contatos antigos para trabalhar aos poucos, um a um. Nunca dispara mensagem sozinha.
export async function carteira(x) {
  const { db, T, e, button, host, aviso, empresa, eu } = x; estilo(e); const rpc = async (f, p) => { const { data, error } = await db.rpc(f, { p_empresa: T, ...p }); if (error) throw new Error(error.message); return data; };
  let D; try { D = await rpc('ci360_carteira_ver'); } catch { return; } if (!host.isConnected || !D?.contatos?.length) return;
  const { d, c, s } = secao(e, 'carteira', '', true); host.append(d); let lista = 'todas';
  const livre = n => D.listas.find(l => l.lista === n)?.liberada, primeiro = n => { const p = (String(n || '').trim().split(/\s+/)[0] || '').replace(/[^\p{L}'-]/gu, ''); return p.length > 1 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : ''; };
  const fila = () => { const g = Date.now(), L = D.contatos.filter(k => (lista === 'todas' ? livre(k.lista) : k.lista === lista) && (D.gestor ? !k.dono || k.meu : true)); return [...L.filter(k => k.volta && new Date(k.volta) <= g), ...L.filter(k => !k.resultado)]; };
  const recado = k => 'Oi' + (primeiro(k.nome) ? ', ' + primeiro(k.nome) : '') + '! ' + (eu ? 'Aqui é ' + eu + ', da ' : 'Aqui é da ') + empresa + '. Temos o seu contato como interessado em apartamento. Posso te mandar algumas opções por aqui? Se não quiser, é só me avisar que eu tiro o seu nome da lista.';
  const refaz = async frase => { D = await rpc('ci360_carteira_ver'); desenha(); if (frase) aviso(frase); };
  const marca = async (b, k, r, dias, frase) => { b.disabled = true; try { await rpc('ci360_carteira_marcar', { p_lead: k.id, p_resultado: r, p_dias: dias ?? null }); await refaz(frase); } catch (y) { b.disabled = false; aviso(y.message); } };
  function cartaoC(k) {
    const y = cartao(x, k.volta ? '⏰' : '📇', k.nome || 'Sem nome', k.lista + (k.dono ? ' · com ' + k.dono : '') + (k.tentativas ? ' · chamado ' + pl(k.tentativas, 'vez', 'vezes') + (k.trabalhado ? ', a última em ' + new Date(k.trabalhado).toLocaleDateString('pt-BR') : '') : ' · nunca chamado')), g = e('div', '', 'md-a'); y.append(g);
    if (!k.fone) { g.append(e('small', 'Lista ainda não liberada', 'muted')); return y; }
    const z = e('a', 'Chamar no WhatsApp', 'btn-link'); z.href = 'https://wa.me/' + k.fone.replace(/\D/g, '').replace(/^(?!55)/, '55') + '?text=' + encodeURIComponent(recado(k)); z.target = '_blank'; z.rel = 'noopener noreferrer'; z.style.cssText = 'display:inline-flex;align-items:center;min-height:38px;padding:0 13px;border-radius:7px;background:#157f4f;color:#fff;text-decoration:none;font-weight:600;margin:0';
    const r = e('div', '', 'md-a md-r'); r.hidden = true; z.addEventListener('click', () => { r.hidden = false; });
    const j = button('Já falei', () => { r.hidden = !r.hidden; }, 'sec'); g.append(z, j);
    const bt = (t, res, dias, fr, tipo) => { const b = button(t, () => { if (res === 'nao' && !confirm(k.nome + ' não quer contato? O nome sai da carteira e ninguém chama mais.')) return; marca(b, k, res, dias, fr); }, tipo || 'sec'); return b; };
    r.append(e('b', 'Como foi?'), bt('Tem interesse', 'interessado', null, k.nome + ' foi para Em atendimento.', 'ok'), bt('Falar em 7 dias', 'depois', 7, 'Volta para a lista em 7 dias.'), bt('Não respondeu', 'sem_resposta', null, k.tentativas ? 'Anotado. Não será chamado de novo.' : 'Volta para a lista em 4 dias, uma última vez.'), bt('Não quer', 'nao', null, k.nome + ' saiu da carteira.')); y.append(r); return y;
  }
  function desenha() {
    const m = e('div', '', 'md'), F = fila(), falta = Math.max(0, D.limite - D.feitos_hoje), conta = r => D.contatos.filter(k => r ? k.resultado === r : !k.resultado).length; c.replaceChildren(m); s.textContent = '📇 Carteira para trabalhar (' + (conta('') + D.contatos.filter(k => k.volta).length) + ')';
    m.append(e('p', pl(conta(''), 'contato sem trabalhar', 'contatos sem trabalhar') + ' · ' + pl(conta('interessado'), 'com interesse', 'com interesse') + ' · ' + conta('depois') + ' para falar depois · ' + conta('nao') + ' não querem', 'muted'));
    const a = e('div', '', 'md-a'); for (const [n, t] of [['todas', 'Liberadas'], ...D.listas.map(l => [l.lista, l.lista])]) { const q = D.contatos.filter(k => (!k.resultado || k.volta) && (n === 'todas' ? livre(k.lista) : k.lista === n)).length; if (n !== 'todas' && !q) continue; const b = button((n !== 'todas' && !livre(n) ? '🔒 ' : '') + t + ' (' + q + ')', () => { lista = n; desenha(); }, lista === n ? 'ok' : 'sec'); b.setAttribute('aria-pressed', lista === n); a.append(b); } m.append(a);
    if (lista !== 'todas' && !livre(lista)) {
      const n = e('div', '', 'md-n md'); n.append(e('b', 'Esta lista está fechada'), e('p', 'Essas pessoas estão com autorização de contato pendente. Só chame quem deixou o contato com vocês ou com o parceiro para receber ofertas de imóvel.'));
      if (D.gestor) { const i = e('input'), nome = lista; i.maxLength = 200; i.placeholder = 'Ex.: cadastro no plantão de vendas, em outubro'; i.setAttribute('aria-label', 'De onde veio a lista'); i.style.margin = '0'; const b = button('Confirmo, liberar lista', async () => { if (i.value.trim().length < 5) return aviso('Escreva de onde veio a lista.'); if (!confirm('Você confirma que essas pessoas deixaram o contato para receber ofertas de imóvel? Fica registrado no seu nome.')) return; b.disabled = true; try { await rpc('ci360_carteira_liberar', { p_lista: nome, p_origem: i.value }); await refaz('Lista ' + nome + ' liberada.'); } catch (y) { b.disabled = false; aviso(y.message); } }, 'ok'), g = e('div', '', 'md-a'); g.append(b); n.append(e('label', 'De onde veio esta lista?'), i, g); } else n.append(e('p', 'Peça ao ADM para liberar.', 'muted')); m.append(n); return;
    }
    if (D.gestor && D.pessoas?.length) {
      const L = D.contatos.filter(k => livre(k.lista) && !k.codigo && !k.resultado && (lista === 'todas' || k.lista === lista)); if (L.length) { const g = e('div', '', 'md-n md-a'), p = e('select'), q = e('select'); for (const w of D.pessoas) p.append(new Option(w.nome + (w.entrou ? '' : ' (ainda não entrou)'), w.codigo)); for (const n of [10, 20, 30].filter(n => n < L.length).concat(L.length)) q.append(new Option(n === L.length ? 'todos (' + n + ')' : n, n)); for (const [el, t] of [[p, 'Quem recebe'], [q, 'Quantos contatos']]) { el.setAttribute('aria-label', t); el.style.cssText = 'width:auto;margin:0;max-width:100%'; }
        const b = button('Passar', async () => { const n = +q.value, quem = p.selectedOptions[0].text; if (!confirm('Passar ' + pl(n, 'contato', 'contatos') + ' da carteira para ' + quem + '?')) return; b.disabled = true; try { const r = await rpc('ci360_distribuir', { p_itens: L.slice(0, n).map(k => ({ id: k.id, para: p.value })) }); await refaz(pl(r.feitos, 'contato passou', 'contatos passaram') + ' para ' + quem + '. Avise a pessoa: o sistema não manda WhatsApp.'); } catch (y) { b.disabled = false; aviso(y.message); } }, 'sec'); g.append(e('b', 'Dividir a carteira:'), q, e('span', 'para'), p, b); m.append(g); }
    }
    if (D.inicio) { const n = e('div', '', 'md-n md-a'); n.dataset.c = 'ok'; n.append(e('b', 'A fila abre em ' + D.inicio.split('-').reverse().join('/') + '.'), e('span', 'Até lá, dá para liberar as listas e dividir os contatos.')); if (D.gestor) n.append(button('Começar agora', async () => { if (!confirm('Abrir a fila da carteira hoje?')) return; try { await rpc('ci360_carteira_comecar', {}); await refaz('Fila aberta.'); } catch (y) { aviso(y.message); } }, 'sec')); m.append(n); return; }
    m.append(e('h4', falta ? 'Contatos de hoje (' + Math.min(falta, F.length) + ')' : 'Meta de hoje feita: ' + D.feitos_hoje + ' contatos')); const l = e('div', '', 'md'); m.append(l);
    if (!falta) l.append(e('p', 'Amanhã aparecem mais ' + D.limite + '. Chamar aos poucos protege o seu número no WhatsApp.', 'muted')); else if (!F.length) l.append(e('p', 'Nenhum contato na fila agora.', 'muted')); else { const n = Math.min(falta, F.length); l.append(...F.slice(0, 3).map(cartaoC)); if (n > 3) { const w = e('div', '', 'md-a'); w.append(button('Ver os ' + n + ' de hoje', () => { l.replaceChildren(...F.slice(0, n).map(cartaoC)); }, 'sec')); l.append(w); } }
  } desenha();
}

// V330: Novidades da Íris. Cadastros, acessos, clientes, imóveis e mudanças do sistema, conforme o cargo de cada um.
let sino = null, ultimas = -1;
const quandoN = t => { const m = Math.round((Date.now() - new Date(t)) / 6e4), d = new Date(t); return m < 1 ? 'agora' : m < 60 ? 'há ' + m + ' min' : d.toDateString() === new Date().toDateString() ? 'hoje às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const pintaSino = n => { if (!sino) return; sino.textContent = '🔔 ' + (n ? pl(n, 'novidade', 'novidades') : 'Novidades'); sino.classList.toggle('md-sino', n > 0); };
export async function novidades(x) {
  const { db, T, e, button, host, irPara } = x; estilo(e); const pega = async () => { const { data, error } = await db.rpc('ci360_novidades', { p_empresa: T }); return error ? null : data; };
  let D = await pega(); if (!D || !host.isConnected) return; ultimas = D.novas; pintaSino(D.novas);
  const { d, c, s } = secao(e, 'novas', '', D.novas > 0); d.id = 'mdNovas'; if (x.abrir) d.open = true; host.append(d); let n = 4;
  const desenha = () => {
    s.textContent = '🔔 Novidades da Íris' + (D.novas ? ' (' + pl(D.novas, 'nova', 'novas') + ')' : ''); const m = e('div', '', 'md'), a = e('div', '', 'md-a'); c.replaceChildren(m); if (!D.itens.length) return m.append(e('p', 'Nada novo nos últimos 7 dias.', 'muted'));
    for (const k of D.itens.slice(0, n)) { const y = cartao(x, k.ic, k.tit, k.txt + ' · ' + quandoN(k.em), k.ir && k.ir !== 'inicio' ? 'Ver' : '', () => irPara(k.ir)); if (k.nova) y.classList.add('md-nova'); m.append(y); }
    if (D.itens.length > n) a.append(button('Ver mais ' + (D.itens.length - n), () => { n = 99; desenha(); }, 'sec'));
    if (D.novas) a.append(button('Marcar como lidas', async () => { const r = await db.rpc('ci360_novidades_ler', { p_empresa: T }); if (!r.error) { D = { novas: 0, itens: D.itens.map(k => ({ ...k, nova: false })) }; ultimas = 0; pintaSino(0); desenha(); } }, 'sec')); if (a.childElementCount) m.append(a);
  }; desenha(); if (x.abrir) d.scrollIntoView({ block: 'start' });
}
// Sino no topo: confere de tempos em tempos e avisa quando chega algo novo
export function ligaSino({ db, empresa, e, button, aviso, abrir, antes }) {
  if (sino || !antes) return; estilo(e); sino = button('🔔 Novidades', abrir, 'sec'); sino.id = 'btnNovidades'; antes.before(sino);
  const olha = async () => { if (document.hidden) return; db.rpc('ci360_acesso_registrar', { p_empresa: empresa() }).then(() => {}, () => {}); const { data, error } = await db.rpc('ci360_novidades', { p_empresa: empresa() }); if (error || !data) return; if (ultimas >= 0 && data.novas > ultimas) aviso('🔔 ' + (data.itens.find(k => k.nova)?.tit || 'Chegou uma novidade') + '.'); ultimas = data.novas; pintaSino(data.novas); };
  olha(); setInterval(olha, 120000);
}

// V331: o ADM de cada empresa vê o tamanho do pacote, as vagas e a validade
export async function licenca({ db, T, e, host }) {
  const { data: D, error } = await db.rpc('ci360_minha_licenca', { p_empresa: T }); if (error || !D?.gestor || D.plataforma || !host.isConnected) return; const f = D.fim ? Math.ceil((new Date(D.fim) - Date.now()) / 864e5) : null, cheio = D.usadas >= D.limite || D.imoveis >= D.imoveis_limite || f != null && f <= 30, x = e('section', '', 'ccartao'); x.id = 'mdLicenca'; x.style.cssText = 'border-left:5px solid ' + (cheio ? '#d97706' : '#15855a') + ';margin-bottom:14px';
  x.append(e('h3', 'Seu pacote: ' + D.tamanho), e('p', D.usadas + ' de ' + D.limite + ' pessoas · ' + D.imoveis + ' de ' + D.imoveis_limite + ' imóveis · ' + (D.fim ? (f <= 0 ? 'venceu em ' : 'válido até ') + new Date(D.fim).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'sem data para vencer') + (cheio ? '. Para aumentar ou renovar, fale com a administração do sistema.' : '.'))); host.append(x);
}
