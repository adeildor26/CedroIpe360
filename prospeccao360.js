// V252: Prospecção Inteligente. Tela da Central; usa só dados reais do banco (ci360_prosp_*). Não envia mensagens.
const ETAPAS = [['localizado', 'Localizado'], ['validado', 'Validado'], ['qualificado', 'Qualificado'], ['aguardando_abordagem', 'Aguardando abordagem'], ['contatado', 'Contatado'], ['respondeu', 'Respondeu'], ['interessado', 'Interessado'], ['demonstracao', 'Demonstração agendada'], ['proposta', 'Proposta enviada'], ['venda', 'Venda realizada'], ['sem_interesse', 'Sem interesse'], ['nao_contatar', 'Não contatar']];
const SEG = [['imobiliaria', 'Imobiliárias'], ['corretor', 'Corretores'], ['restaurante', 'Restaurantes e delivery'], ['adega', 'Adegas e distribuidoras']];
const nomeDe = (l, v) => (l.find(x => x[0] === v) || [])[1] || v || '—';
const TZ = 'America/Sao_Paulo';
const dia = d => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
const dt = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const temp = p => p >= 80 ? 'Quente' : p >= 50 ? 'Morna' : 'Fria';
const fone = t => { const d = String(t || '').replace(/^55/, ''); return d.length < 10 ? '—' : '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4); };
const celular = t => /^55\d{2}9\d{8}$/.test(t || '');
const seguro = u => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

export async function prospeccao({ db, T, tab, e, button, panel, metric, open, ativa }) {
  const espera = panel('Prospecção Inteligente'); espera.append(e('p', 'Carregando...', 'muted'));
  const { data: D, error } = await db.rpc('ci360_prosp_painel', { p_empresa: T });
  if (!ativa()) return;
  document.getElementById('conteudo').replaceChildren(); document.getElementById('indicadores').replaceChildren();
  if (error) { panel('Prospecção Inteligente').append(e('p', 'Não foi possível carregar: ' + error.message, 'notice')); return; }
  const I = D.itens, C = D.config, hoje = dia(new Date()), deHoje = I.filter(x => dia(x.criado_em) === hoje), vivos = I.filter(x => !x.nao_contatar);
  const recarregar = () => open('prospeccao', tab);
  const link = (t, u) => { const a = e('a', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const rodando = D.execucoes.some(x => x.status === 'iniciada') || !!C?.pedido_em;

  function tabela(p, cab, linhas) {
    if (!linhas.length) { p.append(e('p', 'Nada para mostrar ainda.', 'muted')); return; }
    const sc = e('div', '', 'scroll'), t = e('table'), h = e('thead'), hr = e('tr'), b = e('tbody');
    cab.forEach(x => hr.append(e('th', x))); h.append(hr);
    linhas.forEach(l => { const tr = e('tr'); l.forEach(c => { const td = e('td'); td.append(c instanceof Node ? c : String(c ?? '—')); tr.append(td); }); b.append(tr); });
    t.append(h, b); sc.append(t); p.append(sc);
  }
  async function mover(x, st, obs, prox) {
    const { error: er } = await db.rpc('ci360_prosp_mover', { p_empresa: T, p_id: x.id, p_status: st, p_obs: obs || null, p_proximo: prox || null });
    if (er) { alert('Não salvou: ' + er.message); return; } recarregar();
  }
  function ficha(x) {
    const d = e('details', '', 'panel'); d.append(e('summary', x.pontuacao + ' · ' + x.nome + ' · ' + nomeDe(SEG, x.segmento) + ' · ' + nomeDe(ETAPAS, x.status)));
    d.append(e('p', [fone(x.telefone_publico), x.email, x.endereco, x.bairro, x.cidade].filter(Boolean).join(' · ')));
    d.append(e('p', 'Nota ' + x.pontuacao + ' (' + temp(x.pontuacao).toLowerCase() + '): ' + x.justificativa));
    d.append(e('p', 'Produto sugerido: ' + x.produto_recomendado));
    const m = e('textarea'); m.value = x.abordagem || ''; m.rows = 5; m.setAttribute('aria-label', 'Mensagem sugerida para ' + x.nome); m.style.width = '100%'; d.append(e('h3', 'Mensagem sugerida (revise antes de enviar)'), m);
    const ac = e('div', '', 'actions'), site = x.website && seguro(x.website);
    if (!x.nao_contatar) {
      if (x.whatsapp_publico || celular(x.telefone_publico)) ac.append(button(x.whatsapp_publico ? 'Abrir WhatsApp' : 'Tentar WhatsApp', () => { window.open('https://wa.me/' + (x.whatsapp_publico || x.telefone_publico) + '?text=' + encodeURIComponent(m.value), '_blank', 'noopener'); }, 'ok'));
      const lig = e('a', 'Ligar'); lig.href = 'tel:+' + x.telefone_publico; ac.append(lig, button('Copiar mensagem', () => navigator.clipboard.writeText(m.value), 'sec'));
    }
    if (site) ac.append(link('Ver site', site)); ac.append(link('Ver fonte', x.url_fonte)); d.append(ac);
    if (x.nao_contatar) { d.append(e('p', 'Esta empresa pediu para não ser contatada.', 'notice')); return d; }
    const et = e('select'); ETAPAS.forEach(([v, n]) => { const o = e('option', n); o.value = v; o.selected = v === x.status; et.append(o); }); et.setAttribute('aria-label', 'Etapa');
    const ob = e('input'); ob.placeholder = 'Anotação da conversa'; ob.setAttribute('aria-label', 'Anotação');
    const pr = e('input'); pr.type = 'datetime-local'; pr.setAttribute('aria-label', 'Próximo contato');
    const sv = e('div', '', 'actions'); sv.append(et, ob, pr, button('Salvar', () => mover(x, et.value, ob.value, pr.value ? new Date(pr.value).toISOString() : null)), button('Não contatar', () => { if (confirm('Marcar ' + x.nome + ' para nunca mais ser contatada?')) mover(x, 'nao_contatar', 'Pediu para não ser contatada'); }, 'perigo'));
    d.append(sv); return d;
  }
  function lista(titulo, itens, vazio) {
    const p = panel(titulo + ' (' + itens.length + ')'), bar = e('div', '', 'actions'), bu = e('input'), fs = e('select'), host = e('div');
    bu.placeholder = 'Buscar nome, cidade ou telefone'; bu.setAttribute('aria-label', 'Buscar'); fs.setAttribute('aria-label', 'Segmento');
    [['', 'Todos os segmentos'], ...SEG].forEach(([v, n]) => { const o = e('option', n); o.value = v; fs.append(o); }); bar.append(bu, fs); p.append(bar, host);
    let max = 50; const des = () => { const q = bu.value.toLowerCase().trim(), v = itens.filter(x => (!fs.value || x.segmento === fs.value) && (!q || [x.nome, x.cidade, x.bairro, x.telefone_publico].join(' ').toLowerCase().includes(q))); host.replaceChildren(...v.slice(0, max).map(ficha)); if (!v.length) host.append(e('p', itens.length ? 'Nenhuma empresa com esse filtro.' : vazio, 'muted')); if (v.length > max) host.append(button('Mostrar mais', () => { max += 50; des(); }, 'sec')); };
    bu.oninput = fs.onchange = des; des();
  }
  function comandos(p) {
    if (!C) { p.append(e('p', 'A prospecção ainda não foi liberada para esta empresa.', 'notice')); return; }
    p.append(e('p', rodando ? 'Pesquisa pedida. Ela começa em até 10 minutos.' : C.ativo ? 'Automação ligada: pesquisa todo dia às 6h.' : 'Automação pausada.', 'notice'));
    if (rodando) { const g = e('progress'); g.setAttribute('aria-label', 'Pesquisa em andamento'); g.style.width = '100%'; p.append(g); }
    if (!D.pode) return;
    const acao = async a => { const { error: er } = await db.rpc('ci360_prosp_configurar', { p_empresa: T, p_acao: a }); if (er) alert(er.message); else recarregar(); };
    const b = e('div', '', 'actions'), ini = button('Iniciar pesquisa', () => acao('pesquisar'), 'ok'); ini.disabled = rodando;
    b.append(ini, C.ativo ? button('Pausar automação', () => acao('pausar'), 'perigo') : button('Ligar automação diária', () => acao('ligar')), button('Atualizar', recarregar, 'sec')); p.append(b);
  }
  const telas = {
    'Painel geral'() {
      metric('Novos hoje', deHoje.length + ' de ' + (C?.limite_diario ?? 25)); metric('Base completa', I.length); metric('Quentes', vivos.filter(x => x.pontuacao >= 80).length);
      metric('Contatados', I.filter(x => !['localizado', 'validado', 'qualificado', 'aguardando_abordagem'].includes(x.status)).length); metric('Vendas', I.filter(x => x.status === 'venda').length); metric('Custo do mês', 'R$ 0,00');
      const p = panel('Prospecção Inteligente'); p.append(e('p', 'Empresas com telefone público em ' + (C?.regiao || 'São Paulo') + '. O sistema pesquisa e organiza; quem envia a mensagem é você.')); comandos(p);
      const q = panel('Hoje por segmento'); tabela(q, ['Segmento', 'Encontrados hoje', 'Meta', 'Total na base'], SEG.map(([v, n]) => [n, deHoje.filter(x => x.segmento === v).length, C?.metas?.[v] ?? 0, I.filter(x => x.segmento === v).length]));
      q.append(e('p', 'Quando a fonte gratuita não tem empresas novas, a meta fica incompleta. Nada é inventado para completar.', 'muted'));
    },
    'Prospectos do dia'() { lista('Prospectos do dia', deHoje, 'Ainda não houve pesquisa hoje.'); },
    'Oportunidades quentes'() { lista('Oportunidades quentes, nota 80 ou mais', vivos.filter(x => x.pontuacao >= 80), 'Nenhuma empresa com nota 80 ou mais.'); },
    'Base completa'() { lista('Base completa', I, 'A base está vazia. Inicie uma pesquisa.'); },
    Funil() { ETAPAS.forEach(([v, n]) => { const g = I.filter(x => x.status === v); metric(n, g.length); if (g.length) { const p = panel(n + ' (' + g.length + ')'); g.slice(0, 30).forEach(x => p.append(ficha(x))); } }); },
    Agenda() { const a = vivos.filter(x => x.proximo_contato_em).sort((x, y) => x.proximo_contato_em < y.proximo_contato_em ? -1 : 1), v = a.filter(x => new Date(x.proximo_contato_em) < new Date()); metric('Atrasados', v.length); metric('Agendados', a.length); const p = panel('Agenda de acompanhamento'); if (!a.length) p.append(e('p', 'Nenhum retorno marcado. Abra uma empresa e escolha a data do próximo contato.', 'muted')); a.forEach(x => { p.append(e('h3', dt(x.proximo_contato_em)), ficha(x)); }); },
    Mapa() {
      const p = panel('Mapa de oportunidades'), h = e('div'); h.style.cssText = 'height:min(70vh,560px);border-radius:12px;overflow:hidden;z-index:0;position:relative'; p.append(h, e('p', 'Mapa e dados: © colaboradores do OpenStreetMap (ODbL).', 'muted'));
      const css = document.getElementById('lfcss') || Object.assign(document.createElement('link'), { id: 'lfcss', rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css' }); document.head.append(css);
      import('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet-src.esm.js').then(L => { if (!h.isConnected) return; const m = L.map(h).setView([-23.56, -46.64], 10); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m); vivos.filter(x => x.latitude).forEach(x => L.circleMarker([x.latitude, x.longitude], { radius: 8, color: x.pontuacao >= 80 ? '#b3261e' : x.pontuacao >= 50 ? '#b27a24' : '#176b56', fillOpacity: .75 }).addTo(m).bindPopup(e('div', x.nome + ' · nota ' + x.pontuacao + ' · ' + fone(x.telefone_publico)))); }).catch(() => h.replaceChildren(e('p', 'O mapa não carregou. Tente de novo.', 'notice')));
    },
    'Histórico'() { tabela(panel('Histórico de contatos'), ['Quando', 'Empresa', 'O que houve', 'Anotação'], D.eventos.map(v => [dt(v.em), v.nome, nomeDe(ETAPAS, v.acao), v.obs || '—'])); tabela(panel('Histórico de execução'), ['Início', 'Situação', 'Analisadas', 'Novas', 'Repetidas', 'Sem telefone válido', 'Erro'], D.execucoes.map(x => [dt(x.inicio), { iniciada: 'Em andamento', concluida: 'Concluída', erro: 'Falhou' }[x.status] || x.status, x.encontrados, x.novos, x.duplicados, x.sem_contato, x.erro || '—'])); },
    'Relatórios'() { const p = panel('Relatório diário (18h)'); p.append(e('p', 'O relatório é gravado às 18h nos dias em que a automação está ligada.', 'muted')); tabela(p, ['Dia', 'Novos', 'Contatados', 'Retornos atrasados', 'Falhas', 'Custo'], D.relatorios.map(r => [r.dia.split('-').reverse().join('/'), r.dados.novos, r.dados.contatados, r.dados.pendentes, r.dados.falhas, 'R$ 0,00'])); const q = panel('Resultado por segmento'); tabela(q, ['Segmento', 'Base', 'Contatados', 'Interessados', 'Vendas', 'Nota média'], SEG.map(([v, n]) => { const g = I.filter(x => x.segmento === v), k = s => g.filter(x => s.includes(x.status)).length; return [n, g.length, k(['contatado', 'respondeu', 'interessado', 'demonstracao', 'proposta', 'venda', 'sem_interesse']), k(['interessado', 'demonstracao', 'proposta', 'venda']), k(['venda']), g.length ? Math.round(g.reduce((s, x) => s + x.pontuacao, 0) / g.length) : '—']; })); },
    'Configurações'() {
      comandos(panel('Automação')); if (!C) return;
      const p = panel('Metas por dia'); p.append(e('p', 'A soma pode ir até 25. Região: ' + C.regiao + '.')); const c = {}; SEG.forEach(([v, n]) => { const l = e('label', n + ' '), i = e('input'); i.type = 'number'; i.min = 0; i.max = 25; i.value = C.metas[v] ?? 0; i.disabled = !D.pode; c[v] = i; l.append(i); p.append(l); });
      if (D.pode) p.append(button('Salvar metas', async () => { const { error: er } = await db.rpc('ci360_prosp_configurar', { p_empresa: T, p_acao: 'metas', p_metas: Object.fromEntries(Object.entries(c).map(([k, i]) => [k, Number(i.value) || 0])) }); if (er) alert(er.message); else recarregar(); }));
      const q = panel('Custos'); tabela(q, ['Serviço', 'Uso', 'Custo'], [['OpenStreetMap', D.execucoes.length + ' pesquisas registradas', 'R$ 0,00'], ['Qualificação por regras do sistema', I.length + ' empresas', 'R$ 0,00']]); q.append(e('p', 'Nenhum serviço pago está ligado a este módulo.', 'muted'));
      const g = panel('Privacidade (LGPD)'); g.append(e('p', 'Finalidade: oferta comercial de sistemas para empresas. Base legal registrada: legítimo interesse, com direito de oposição. Quem pede para sair fica em Não contatar e não volta. Confirme a base legal com seu advogado.'));
    }
  };
  (telas[tab] || telas['Painel geral'])();
}
