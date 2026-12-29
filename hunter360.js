// V270: Íris Hunter. Lista diária de oportunidades reais e situação das 22 fontes. Não envia mensagens.
const TIPO = { comprador: 'Compradores', recuperado: 'Contatos recuperados', parceria: 'Parcerias' };
const SIT = { ativa: 'Ativa', pendente: 'Pendente', bloqueada: 'Bloqueada por custo ou regra' };
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const fone = t => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length < 10 ? '—' : '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4); };
export async function hunter({ db, T, tab, e, button, open, panel, metric, ativa }) {
  panel('Íris Hunter').append(e('p', 'Carregando...', 'muted'));
  const { data: D, error } = await db.rpc('ci360_hunter_painel', { p_empresa: T });
  if (!ativa()) return;
  document.getElementById('conteudo').replaceChildren(); document.getElementById('indicadores').replaceChildren();
  if (error) { panel('Íris Hunter').append(e('p', 'Não foi possível carregar: ' + error.message, 'notice')); return; }
  function tabela(p, cab, linhas) {
    if (!linhas.length) { p.append(e('p', 'Nada para mostrar.', 'muted')); return; }
    const sc = e('div', '', 'scroll'), t = e('table'), h = e('thead'), hr = e('tr'), b = e('tbody');
    cab.forEach(x => hr.append(e('th', x))); h.append(hr);
    linhas.forEach(l => { const tr = e('tr'); l.forEach(c => { const td = e('td'); td.append(c instanceof Node ? c : String(c ?? '—')); tr.append(td); }); b.append(tr); });
    t.append(h, b); sc.append(t); p.append(sc);
  }
  if (tab === 'Trabalho do agente') {
    const R = await db.rpc('ci360_prosp_painel', { p_empresa: T }); if (!ativa()) return;
    const X = R.data?.execucoes || [], dt = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—', u = X[0];
    metric('Agente', !u ? 'Aguardando a primeira busca' : u.status === 'iniciada' ? 'Buscando agora' : 'Em dia'); metric('Última busca', dt(u?.inicio)); metric('Achados hoje', D.itens.filter(x => x.dia === hojeSP()).length); metric('Custo', 'R$ 0,00');
    const p = panel('Buscas do agente'); if (R.error) p.append(e('p', 'Não foi possível carregar: ' + R.error.message, 'notice'));
    p.append(e('p', 'Procura parceiros no mapa todo dia a partir das 6h e confere clientes parados e comentários de hora em hora, das 7h às 20h.', 'muted'));
    tabela(p, ['Início', 'Situação', 'Empresas analisadas', 'Novas', 'Repetidas', 'Sem telefone válido', 'Erro'], X.map(x => [dt(x.inicio), { iniciada: 'Buscando agora', concluida: 'Concluída', erro: 'Falhou' }[x.status] || x.status, x.encontrados, x.novos, x.duplicados, x.sem_contato, x.erro]));
    p.append(button('Atualizar', () => open('hunter', tab), 'sec'), e('p', 'Dados do mapa: © colaboradores do OpenStreetMap (ODbL).', 'muted')); return;
  }
  if (tab === 'Fontes') {
    Object.entries(SIT).forEach(([k, n]) => metric(n, D.fontes.filter(f => f.situacao === k).length));
    tabela(panel('As 22 fontes'), ['Nº', 'Fonte', 'Situação', 'Recebidos', 'Observação'], D.fontes.map(f => [f.n, f.fonte, SIT[f.situacao], f.recebidos, f.obs])); return;
  }
  const marcar = async (x, a) => { const { error: er } = await db.rpc('ci360_hunter_marcar', { p_empresa: T, p_id: x.id, p_acao: a }); if (er) { alert('Não salvou: ' + er.message); return; } open('hunter', tab); };
  function acoes(x) {
    const d = e('div'); d.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap'; const n = String(x.telefone || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (n.length < 10) { d.append(e('span', 'Responder em Redes Sociais, Interações')); return d; }
    const cel = /^\d{2}9\d{8}$/.test(n), a = e('a', cel ? 'Chamar no WhatsApp' : 'Ligar'); a.className = 'btn-ok'; a.rel = 'noopener'; a.target = '_blank';
    a.href = cel ? 'https://wa.me/55' + n + '?text=' + encodeURIComponent(x.mensagem || '') : 'tel:+55' + n; d.append(a);
    d.append(button('Já chamei', () => marcar(x, 'chamado'), 'sec'), button('Interessado', () => marcar(x, 'interessado'), 'ok'), button('Não chamar', () => { if (confirm('Tirar este contato da lista para sempre?')) marcar(x, 'nao_chamar'); }, 'perigo')); return d;
  }
  const hoje = hojeSP(), I = tab === 'Histórico' ? D.itens : D.itens.filter(x => x.dia === hoje);
  metric('Hoje', D.itens.filter(x => x.dia === hoje).length + ' de ' + D.meta); metric('Total localizado', D.itens.length); metric('Custo', 'R$ 0,00');
  if (tab !== 'Histórico' && I.length < D.meta) panel('Meta do dia').append(e('p', 'A lista só traz contatos reais. Quando as fontes não têm novos, a meta fica incompleta.', 'muted'));
  Object.entries(TIPO).forEach(([k, n]) => { const g = I.filter(x => x.tipo === k); if (g.length || tab !== 'Histórico') tabela(panel(n + ' (' + g.length + ')'), ['Contato', 'Nota', 'Nome', 'Telefone', 'Interesse', 'Origem', 'Motivo', 'Situação', 'Dia'], g.map(x => [acoes(x), x.pontos, x.nome, fone(x.telefone), x.imovel || x.texto, x.fonte, x.motivo, x.situacao, x.dia.split('-').reverse().join('/')])); });
}
