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
  if (tab === 'Google Maps') {
    metric('Custo', 'R$ 0,00');
    const p = panel('Buscar parceiros no Google Maps'), sel = e('select'), inp = e('select'), msg = e('p', '', 'muted'), res = e('div');
    [['imobiliaria', 'Imobiliárias'], ['corretor', 'Corretores'], ['contabilidade', 'Escritórios de contabilidade'], ['condominio', 'Administradoras de condomínio']].forEach(([v, n]) => { const o = e('option', n); o.value = v; sel.append(o); });
    sel.setAttribute('aria-label', 'Tipo de parceiro'); inp.setAttribute('aria-label', 'Empreendimento');
    const fo = await db.rpc('ci360_hunter_foco', { p_empresa: T }); if (!ativa()) return;
    const F = fo.data || []; F.forEach(i => { const o = e('option', i.zona + ' · ' + i.titulo); o.value = i.id; inp.append(o); });
    if (F.length) inp.selectedIndex = Math.floor(Date.now() / 864e5) % F.length; else msg.textContent = 'Nenhum empreendimento em foco nesta empresa.';
    const buscar = button('Buscar agora', async () => {
      buscar.disabled = true; msg.textContent = 'Buscando no Google Maps...'; res.replaceChildren();
      try {
        const { data, error: er } = await db.functions.invoke('ci360-hunter-google', { body: { empresa: T, tipo: sel.value, imovel: inp.value } });
        if (!ativa()) return;
        let t = data?.erro, falta = data?.sem_chave; if (er) { t = 'Não foi possível buscar.'; try { const j = await er.context.json(); t = j.erro || t; falta = j.sem_chave; } catch {} }
        if (falta) pedirChave();
        if (t) { msg.textContent = t; return; }
        msg.textContent = data.itens.length + ' encontrados até ' + data.raio + ' km do ' + data.imovel + ', do mais perto para o mais longe' + (data.precisao === 'bairro' ? ' (distância aproximada pelo bairro)' : '') + '. É 1 busca grátis por dia. A lista não fica salva: chame antes de sair desta tela.';
        const texto = 'Oi, tudo bem? Trabalhamos com apartamentos novos em São Paulo. Vocês fazem parceria de venda? Se tiverem cliente procurando, posso passar as opções e combinamos a comissão. Se não tiver interesse, é só me avisar.';
        tabela(res, ['Contato', 'Distância', 'Nome', 'Telefone', 'Endereço', 'Mapa'], data.itens.map(x => {
          const d = e('div'), n = String(x.telefone || '').replace(/\D/g, ''), cel = /^\d{2}9\d{8}$/.test(n); d.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
          if (n.length >= 10) { const l = e('a', cel ? 'Chamar no WhatsApp' : 'Ligar'); l.target = '_blank'; l.rel = 'noopener'; l.href = cel ? 'https://wa.me/55' + n + '?text=' + encodeURIComponent(texto) : 'tel:+55' + n; d.append(l); }
          [['Já chamei', 'chamado', 'sec'], ['Interessado', 'interessado', 'ok'], ['Não chamar', 'nao_chamar', 'perigo']].forEach(([nome, ac, k]) => d.append(button(nome, async () => { const { error: e2 } = await db.rpc('ci360_hunter_google_marcar', { p_empresa: T, p_place: x.id, p_acao: ac }); if (e2) { alert('Não salvou: ' + e2.message); return; } d.replaceChildren(e('b', nome)); }, k)));
          const m = e('a', 'Ver'); m.target = '_blank'; m.rel = 'noopener'; m.href = /^https:\/\/(maps\.|www\.)?google\./.test(x.mapa || '') ? x.mapa : 'https://www.google.com/maps';
          return [d, String(x.km).replace('.', ',') + ' km', x.nome, x.telefone || '—', x.endereco, m];
        }));
        res.append(e('p', 'Resultados: Google Maps', 'muted'));
      } catch { msg.textContent = 'A busca falhou. Tente de novo.'; } finally { buscar.disabled = false; }
    });
    function pedirChave() {
      const f = e('form'), k = e('input'), st = e('p', '', 'muted'); k.type = 'password'; k.autocomplete = 'off'; k.required = true; k.placeholder = 'Cole aqui a chave do Google'; k.setAttribute('aria-label', 'Chave do Google');
      const g = e('button', 'Guardar no cofre', 'btn-ok'); g.type = 'submit';
      f.onsubmit = async ev => { ev.preventDefault(); g.disabled = true; const { error: e3 } = await db.rpc('ci360_hunter_google_guardar', { p_chave: k.value }); k.value = ''; g.disabled = false; if (e3) st.textContent = 'Não guardou: ' + e3.message; else { f.remove(); msg.textContent = 'Chave guardada no cofre. Clique em Buscar agora.'; } };
      f.append(k, g, st); res.replaceChildren(f);
    }
    p.append(e('p', 'Foco: até 8 empreendimentos, 2 por zona. O agente procura parceiros num raio de 5 km do escolhido.', 'muted'), inp, sel, buscar, msg, res); return;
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
