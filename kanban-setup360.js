// V304: Setup do Kanban. Cada empresa escolhe o que fazer com cliente parado. Nenhuma regra envia mensagem.
import { secao } from './setup-ui360.js?v=1';
export const MOTIVOS = { campanha: 'Não respondeu à campanha', novo: 'Novo sem atendimento', atendimento: 'Atendimento parado', visita: 'Visita sem retorno', proposta: 'Proposta parada' };
const LINHAS = [
  ['campanha', 'Recebeu campanha e não respondeu', 1], ['novo', 'Cliente novo sem atendimento', 1], ['atendimento', 'Em atendimento, sem conversa', 1],
  ['visita', 'Visita agendada, sem retorno', 0], ['proposta', 'Proposta enviada, sem retorno', 0]
];
const ACOES = [['destacar', 'Destacar o cartão'], ['retorno', 'Destacar e marcar retorno'], ['perdido', 'Mover para Perdido'], ['nada', 'Não fazer nada']];
const monta = (c, n, a, v, p) => ({ campanha: c, novo: n, atendimento: a, visita: v, proposta: p });
const x = (dias, acao) => ({ dias, acao });
const MODELOS = {
  basico: ['Básico', 'Só destaca quem precisa de atenção. A equipe decide.', monta(x(4, 'destacar'), x(1, 'destacar'), x(3, 'destacar'), x(2, 'destacar'), x(5, 'destacar'))],
  retorno: ['Com retorno', 'Destaca e marca o retorno no cartão do cliente.', monta(x(4, 'retorno'), x(1, 'retorno'), x(3, 'retorno'), x(2, 'retorno'), x(5, 'retorno'))],
  limpeza: ['Funil limpo', 'Marca retorno e tira do funil quem sumiu há muito tempo.', monta(x(15, 'perdido'), x(30, 'perdido'), x(7, 'retorno'), x(2, 'retorno'), x(5, 'retorno'))]
};

export function kanbanSetup({ db, T, D, e, button, host, fechar }) {
  let vez = 0;
  const caixa = e('div'), css = e('style'), form = e('form'), mods = e('div', '', 'kbs-m'), lista = e('div'), radios = {}, linhas = {};
  css.textContent = '.kbs-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px;margin:14px 0}.kbs-m label{display:grid;gap:6px;border:1px solid #cbd5e1;border-radius:12px;padding:14px;cursor:pointer;align-content:start}.kbs-m label:has(input:checked){border-color:#0f766e;box-shadow:0 0 0 2px #0f766e}.kbs-m input{width:auto;margin:0 8px 0 0}.kbs-l{display:grid;grid-template-columns:minmax(0,1.5fr) 130px minmax(0,1.3fr) 90px;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #e2e8f0}.kbs-l input,.kbs-l select{width:100%;box-sizing:border-box}.kbs-l label{display:flex;gap:8px;align-items:center}.kbs-l label input{width:70px}@media(max-width:640px){.kbs-l{grid-template-columns:1fr 1fr}.kbs-l>b{grid-column:1/-1}}';
  caixa.append(css, e('p', 'Escolha o que fazer com cliente parado. Nenhuma regra envia mensagem ao cliente: para falar com ele, use Nova campanha, que pede a sua aprovação.', 'muted'));
  mods.setAttribute('role', 'radiogroup'); mods.setAttribute('aria-label', 'Modelo do Kanban');
  for (const [k, [n, t]] of [...Object.entries(MODELOS), ['personalizado', ['Personalizado', 'Você escolhe os dias e a ação.']]]) {
    const l = e('label'), b = e('b'), r = e('input'); r.type = 'radio'; r.name = 'kbs'; radios[k] = r; b.append(r, document.createTextNode(n)); l.append(b, e('span', t)); mods.append(l);
    r.onchange = () => { if (MODELOS[k]) preenche(MODELOS[k][2]); contar(); };
  }
  for (const [k, rot, sai] of LINHAS) {
    const d = e('div', '', 'kbs-l'), l = e('label', 'dias'), n = e('input'), s = e('select'), q = e('span', '', 'tag');
    n.type = 'number'; n.min = 1; n.max = 90; n.required = true; n.setAttribute('aria-label', rot + ': depois de quantos dias'); l.prepend(n); s.setAttribute('aria-label', rot + ': o que fazer');
    for (const [v, t] of ACOES) if (v !== 'perdido' || sai) s.add(new Option(t, v));
    n.oninput = s.onchange = () => { marca(); contar(); }; d.append(e('b', rot), l, s, q); lista.append(d); linhas[k] = { n, s, q };
  }
  const and = e('select'); and.add(new Option('Sim, o cartão anda sozinho', 'sim')); and.add(new Option('Não, só a equipe move', 'nao')); and.style.maxWidth = '320px';
  const ld = e('label', 'Mudar a etapa sozinho'); ld.style.cssText = 'display:grid;gap:6px;margin:16px 0'; ld.append(and, e('small', 'Novo vai para Em atendimento quando a Íris responde o cliente ou um corretor assume. Se alguém devolver o cartão para Novo, ele só anda de novo com mensagem nova. Visita e proposta registradas na ficha sempre mudam a etapa.'));
  const aut = e('select'); aut.add(new Option('Mostrar no Kanban', 'mostrar')); aut.add(new Option('Esconder do Kanban', 'ocultar')); aut.style.maxWidth = '320px';
  const la = e('label', 'Clientes sem autorização de contato'); la.style.cssText = 'display:grid;gap:6px;margin:16px 0'; la.append(aut, e('small', 'Eles continuam salvos. Só fale se o cliente procurar a empresa.'));
  const est = e('p'), ok = e('button', 'Salvar e usar'), ac = e('div', '', 'actions'); est.setAttribute('role', 'status'); ok.type = 'submit'; ac.append(ok, button('Fechar', fechar, 'sec'));
  form.append(secao(e, 'kb-modelo', 'Modelo', true, mods), secao(e, 'kb-regras', 'Regras de cliente parado', true, lista), secao(e, 'kb-andar', 'Cartão que anda sozinho', false, ld), secao(e, 'kb-aut', 'Clientes sem autorização', false, la), e('p', 'O número ao lado mostra quantos clientes entram na regra hoje. Quem tem retorno marcado para o futuro não entra. Retorno e mudança de etapa acontecem uma vez por dia, às 9h15.', 'muted'), ac, est); caixa.append(form); host.replaceChildren(caixa);
  const ler = () => ({ andar: and.value, semaut: aut.value, regras: Object.fromEntries(LINHAS.map(([k]) => [k, { dias: +linhas[k].n.value, acao: linhas[k].s.value }])) });
  const preenche = R => { for (const [k] of LINHAS) { linhas[k].n.value = R[k].dias; linhas[k].s.value = R[k].acao; } };
  const marca = () => { const a = ler().regras; const m = Object.keys(MODELOS).find(m => LINHAS.every(([k]) => a[k].dias === MODELOS[m][2][k].dias && a[k].acao === MODELOS[m][2][k].acao)); radios[m || 'personalizado'].checked = true; };
  const mostra = c => { for (const [k] of LINHAS) linhas[k].q.textContent = linhas[k].s.value === 'nada' ? '—' : Object.values(c).filter(v => v.r === k).length + ' hoje'; };
  let espera; function contar() { clearTimeout(espera); espera = setTimeout(async () => { if (!form.checkValidity()) return; const v = ++vez, { data } = await db.rpc('ci360_kanban_config_ver', { p_empresa: T, p_teste: ler() }); if (data && v === vez) mostra(data.clientes); }, 350); }
  preenche(D.config.regras); aut.value = D.config.semaut; and.value = D.config.andar || 'sim'; marca(); mostra(D.clientes);
  if (!D.pode) { for (const c of form.querySelectorAll('input,select')) c.disabled = true; ok.hidden = true; est.textContent = 'Só o administrador da empresa pode mudar o Kanban.'; }
  form.onsubmit = async ev => {
    ev.preventDefault(); if (ok.disabled) return; ok.disabled = true; est.textContent = 'Conferindo...';
    const dados = ler(), t = await db.rpc('ci360_kanban_config_ver', { p_empresa: T, p_teste: dados });
    if (t.error) { ok.disabled = false; est.textContent = 'Não salvou: ' + t.error.message; return; }
    mostra(t.data.clientes); const vao = Object.values(t.data.clientes).filter(v => dados.regras[v.r].acao === 'perdido').length;
    if (LINHAS.some(([k]) => dados.regras[k].acao === 'perdido') && !confirm(vao + (vao === 1 ? ' cliente vai' : ' clientes vão') + ' para Perdido na próxima rodada, e outros quando completarem o prazo. Confirmar?')) { ok.disabled = false; est.textContent = 'Nada foi mudado.'; return; }
    const { data, error } = await db.rpc('ci360_kanban_config_salvar', { p_empresa: T, p_dados: dados });
    ok.disabled = false; if (error) { est.textContent = 'Não salvou: ' + error.message; return; }
    fechar(data);
  };
}
