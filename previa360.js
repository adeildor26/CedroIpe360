// V324: melhorias para avaliar. Só a matriz vê. Lê os dados reais e nunca grava nada.
const CSS = `.pv{display:grid;gap:12px}.pv-n{border-left:5px solid #d97706;background:#fffbeb;padding:12px 16px;margin:0}.pv-a{display:flex;gap:8px;flex-wrap:wrap}.pv-a button{margin:0}.pv h3{margin:12px 0 0}
.pv-k{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #d5dee6;border-radius:12px;padding:12px 16px;flex-wrap:wrap}.pv-k>span{font-size:1.5rem;flex:none}.pv-k>div{flex:1 1 180px;min-width:0;display:grid;gap:2px}.pv-k b{overflow-wrap:anywhere}.pv-k small{color:#526273;font-size:.9rem}.pv-k button{margin:0}.pv-k input{width:22px;height:22px;flex:none;margin:0}.pv-k[data-c=r]{border-color:#dc2626}.pv-k[data-c=a]{border-color:#d97706}`;
const tempo = d => d < 1 ? 'hoje' : d === 1 ? 'há 1 dia' : 'há ' + d + ' dias';
const EX = { cartoes: [['Marina Souza', 'Apto 2 dorm. em Itaquera', 'atender', 0], ['Paulo Reis', 'Studio no Tatuapé', 'atender', 0], ['Rita Alves', 'Apto na Penha', 'atender', 1], ['Caio Lopes', 'Casa em Itaquera', 'atender', 1], ['Nina Prado', 'Apto 3 dorm. no Belém', 'atender', 2], ['Otávio Luz', 'Apto na Vila Matilde', 'atender', 2], ['João Lima', 'Apto 2 dorm. na Mooca', 'risco', 5], ['Ana Prado', 'Proposta enviada', 'risco', 6]].map(([nome, emp, col, parado]) => ({ nome, emp, col, parado })).concat([{ nome: 'Carla Dias', emp: 'Residencial Exemplo', col: 'andando', visita: new Date(new Date().setHours(23, 0, 0, 0)).toISOString() }]), pessoas: [['Diego Rocha', 20], ['Gabi Torres', 14], ['Hugo Leal', 11]].map(([nome, n], i) => ({ chave: 'x' + i, nome, n, entrou: true })) };
export async function previa({ db, T, e, button, host, aviso, ficha, abrir, pode }) {
  if (!document.getElementById('pv-css')) { const s = e('style', CSS); s.id = 'pv-css'; document.head.append(s); }
  const raiz = e('div', '', 'pv'); host.append(raiz); let vista = 'dia', ex = false, real = null;
  const ler = async (f, d) => { const { data, error } = await db.rpc(f, { p_empresa: T, p_dias: d }); if (error) throw error; return data; };
  const linha = (ic, t, s, b, fn, cor, tipo) => { const k = e('div', '', 'pv-k'), i = e('span', ic), d = e('div'); i.setAttribute('aria-hidden', 'true'); if (cor) k.dataset.c = cor; d.append(e('b', t), e('small', s)); k.append(i, d); if (b) { const x = button(b, fn, tipo || 'sec'); x.setAttribute('aria-label', b + ': ' + t); k.append(x); } return k; };
  const grupo = (tit, L, f, vazio, max = 6) => { raiz.append(e('h3', tit + ' (' + L.length + ')')); if (!L.length) return raiz.append(e('p', vazio, 'muted')); for (const x of L.slice(0, max)) raiz.append(f(x)); if (L.length > max) { const m = button('Ver mais ' + (L.length - max), () => { m.replaceWith(...L.slice(max).map(f)); }, 'sec'); const a = e('div', '', 'pv-a'); a.append(m); raiz.append(a); } };
  const abre = c => ex ? aviso('No exemplo não há ficha. Volte para os dados reais.') : ficha(c.id);
  function dia(D) {
    const hoje = new Date().toDateString(), V = D.cartoes.filter(c => c.visita && new Date(c.visita).toDateString() === hoje).sort((a, z) => a.visita < z.visita ? -1 : 1);
    grupo('🔴 Chamar agora', D.cartoes.filter(c => c.col === 'atender'), c => linha('👤', c.nome || 'Sem nome', (c.emp || 'Sem imóvel definido') + ' · esperando ' + (c.parado < 1 ? 'desde hoje' : tempo(c.parado)), 'Abrir ficha', () => abre(c), 'r', 'ok'), 'Ninguém esperando. Tudo em dia.');
    grupo('📅 Visitas de hoje', V, c => linha('🏠', new Date(c.visita).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + c.nome, c.emp || '', 'Abrir ficha', () => abre(c)), 'Nenhuma visita marcada para hoje.');
    grupo('🟠 Está atrasado', D.cartoes.filter(c => c.col === 'risco'), c => linha('⏰', c.nome || 'Sem nome', (c.emp || 'Cliente') + ' · sem contato ' + tempo(c.parado), 'Abrir ficha', () => abre(c), 'a'), 'Nenhum retorno atrasado.');
  }
  function distribuir(D) {
    const C = D.cartoes.filter(c => c.col === 'atender' && !c.chave && !c.dono), on = new Set(D.pessoas.map(p => p.chave)), q = e('div', '', 'pv'), sai = e('div', '', 'pv');
    raiz.append(e('h3', C.length + (C.length === 1 ? ' cliente sem corretor' : ' clientes sem corretor')), e('p', 'Marque quem vai receber. Quem recebeu menos no mês recebe mais agora.', 'muted'), q, sai);
    const faz = () => {
      const P = D.pessoas.filter(p => on.has(p.chave)).map(p => ({ ...p, t: p.n, r: 0 })), para = new Map(); if (P.length) for (const c of C) { const p = P.reduce((a, z) => z.t < a.t ? z : a); p.t++; p.r++; para.set(c, p.nome); }
      q.replaceChildren(...D.pessoas.map(p => { const r = P.find(x => x.chave === p.chave), k = linha('👤', p.nome, 'Recebeu ' + p.n + (p.n === 1 ? ' cliente' : ' clientes') + ' em 30 dias' + (p.entrou ? '' : ' · ainda não entrou no sistema') + (r ? ' · receberia ' + r.r : ' · não recebe')), i = e('input'); i.type = 'checkbox'; i.checked = !!r; i.setAttribute('aria-label', p.nome + ' recebe clientes'); i.onchange = () => { i.checked ? on.add(p.chave) : on.delete(p.chave); faz(); }; k.prepend(i); return k; }));
      sai.replaceChildren(); if (!C.length) return; const a = e('div', '', 'pv-a'); a.append(button('Distribuir agora', () => aviso('É só uma prévia: nenhum cliente foi passado para ninguém.'), 'ok')); sai.append(a, e('h3', 'Como ficaria')); for (const c of C.slice(0, 10)) sai.append(linha('👤', c.nome || 'Sem nome', (c.emp || 'Sem imóvel definido') + ' · iria para ' + (para.get(c) || 'ninguém'))); if (C.length > 10) sai.append(e('p', 'E mais ' + (C.length - 10) + ' clientes.', 'muted'));
    }; faz();
  }
  function marketing() {
    raiz.append(e('p', 'Os botões abrem as telas que já existem hoje.', 'muted'));
    const L = [['🎬', 'Criar vídeo de um imóvel', 'Ex.: vídeo de 30 segundos com as fotos', 'Criar vídeo', 'studio', 'Criar vídeos', 1], ['📱', 'Publicar nas redes sociais', 'Ex.: Instagram, Facebook e TikTok', 'Abrir publicações', 'redes', 'Publicações', 1], ['📢', 'Fazer um anúncio', 'Ex.: apartamentos em Itaquera', 'Criar anúncio', 'marketing', 'Criar campanha', 1], 0, ['✅', 'Aprovar campanhas', 'O que está esperando o seu sim', 'Ver e aprovar', 'marketing', 'Aprovações'], ['✅', 'Aprovar vídeos', 'Vídeos prontos para conferir', 'Ver e aprovar', 'studio', 'Aprovações'], ['📅', 'Calendário de publicações', 'O que sai hoje e na semana', 'Abrir', 'redes', 'Agenda'], ['📈', 'O que deu resultado', 'Quais conteúdos funcionaram melhor', 'Abrir', 'conteudo', 'Resumo']];
    for (const x of L) if (!x) raiz.append(e('h3', 'Acompanhar')); else if (pode(x[4], x[5])) raiz.append(linha(x[0], x[1], x[2], x[3], () => abrir(x[4], x[5]), '', x[6] ? 'ok' : 'sec'));
  }
  async function desenha() {
    raiz.replaceChildren(); const n = e('p', '', 'pv-n'), a = e('div', '', 'pv-a'); n.append(e('b', 'Prévia. '), 'Só você vê esta tela e ela não altera nenhum cliente.' + (ex ? ' Nomes e números inventados.' : ''));
    for (const [k, t] of [['dia', '☀️ Meu dia'], ['dist', '👥 Distribuir clientes'], ['mkt', '📣 Marketing por tarefa']]) { const b = button(t, () => { vista = k; desenha(); }, vista === k ? 'ok' : 'sec'); b.setAttribute('aria-pressed', vista === k); a.append(b); }
    if (vista !== 'mkt') a.append(button(ex ? 'Voltar para os meus dados' : 'Ver com exemplo', () => { ex = !ex; desenha(); }, 'sec')); raiz.append(n, a);
    if (vista === 'mkt') return marketing(); const v = vista, x = ex;
    if (!ex && !real) { const w = e('p', 'Carregando…', 'muted'); raiz.append(w); try { const [k, r] = await Promise.all([ler('ci360_negocios_kanban', 30), ler('ci360_equipe_resultados', 30)]), P = r.pessoas || [], E = P.filter(p => p.cargo !== 'administrador'); real = { cartoes: k.cartoes || [], pessoas: (E.length ? E : P).map(p => ({ ...p, n: p.recebidos || 0 })) }; } catch { w.textContent = 'Não foi possível carregar agora. Tente de novo.'; return; } if (v !== vista || x !== ex) return; w.remove(); }
    (vista === 'dia' ? dia : distribuir)(ex ? EX : real);
  }
  await desenha();
}
