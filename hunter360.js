// V270: Íris Hunter. Lista diária de oportunidades reais e situação das 22 fontes. Não envia mensagens.
const TIPO = { comprador: 'Compradores', recuperado: 'Contatos recuperados', parceria: 'Parcerias' };
const SIT = { ativa: 'Ativa', pendente: 'Pendente', bloqueada: 'Bloqueada por custo ou regra' };
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const fone = t => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length < 10 ? '—' : '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4); };
export async function hunter({ db, T, tab, e, panel, metric, ativa }) {
  panel('Íris Hunter').append(e('p', 'Carregando...', 'muted'));
  const { data: D, error } = await db.rpc('ci360_hunter_painel', { p_empresa: T });
  if (!ativa()) return;
  document.getElementById('conteudo').replaceChildren(); document.getElementById('indicadores').replaceChildren();
  if (error) { panel('Íris Hunter').append(e('p', 'Não foi possível carregar: ' + error.message, 'notice')); return; }
  function tabela(p, cab, linhas) {
    if (!linhas.length) { p.append(e('p', 'Nada para mostrar.', 'muted')); return; }
    const sc = e('div', '', 'scroll'), t = e('table'), h = e('thead'), hr = e('tr'), b = e('tbody');
    cab.forEach(x => hr.append(e('th', x))); h.append(hr);
    linhas.forEach(l => { const tr = e('tr'); l.forEach(c => tr.append(e('td', String(c ?? '—')))); b.append(tr); });
    t.append(h, b); sc.append(t); p.append(sc);
  }
  if (tab === 'Fontes') {
    Object.entries(SIT).forEach(([k, n]) => metric(n, D.fontes.filter(f => f.situacao === k).length));
    tabela(panel('As 22 fontes'), ['Nº', 'Fonte', 'Situação', 'Recebidos', 'Observação'], D.fontes.map(f => [f.n, f.fonte, SIT[f.situacao], f.recebidos, f.obs])); return;
  }
  const hoje = hojeSP(), I = tab === 'Histórico' ? D.itens : D.itens.filter(x => x.dia === hoje);
  metric('Hoje', D.itens.filter(x => x.dia === hoje).length + ' de ' + D.meta); metric('Total localizado', D.itens.length); metric('Custo', 'R$ 0,00');
  if (tab !== 'Histórico' && I.length < D.meta) panel('Meta do dia').append(e('p', 'A lista só traz contatos reais. Quando as fontes não têm novos, a meta fica incompleta.', 'muted'));
  Object.entries(TIPO).forEach(([k, n]) => { const g = I.filter(x => x.tipo === k); if (g.length || tab !== 'Histórico') tabela(panel(n + ' (' + g.length + ')'), ['Nota', 'Nome', 'Telefone', 'Interesse', 'Origem', 'Motivo', 'Situação', 'Dia'], g.map(x => [x.pontos, x.nome, fone(x.telefone), x.imovel || x.texto, x.fonte, x.motivo, x.situacao, x.dia.split('-').reverse().join('/')])); });
}
