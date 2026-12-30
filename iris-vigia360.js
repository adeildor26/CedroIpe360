// V315: status do sistema em todas as telas. O vigia do servidor confere tudo a cada 15 min e testa a Íris todo dia às 8h.
const S = {
  no_ar: ['ok', 'Íris no ar', 'O WhatsApp está conectado e o robô está respondendo.'],
  desconectada: ['ruim', 'Íris parada', 'O WhatsApp da empresa está desconectado. Nenhum cliente está sendo respondido.', 'Para voltar, abra o WhatsApp no celular da empresa, em Aparelhos conectados, e conecte de novo com o código que o suporte gerar.'],
  robo_parado: ['ruim', 'Íris parada', 'O WhatsApp está conectado, mas o robô parou. Responda os clientes pelo celular e chame o suporte.'],
  sem_sinal: ['ruim', 'Íris sem sinal', 'O servidor não manda notícias há mais de 30 minutos. A Íris pode estar parada. Responda os clientes pelo celular e chame o suporte.'],
  teste_falhou: ['alerta', 'Íris falhou no teste', 'O WhatsApp está conectado, mas a Íris não respondeu certo no último teste. Confira as conversas e chame o suporte.'],
  desligada: ['neutro', 'Íris desligada', 'O atendimento no WhatsApp foi desligado na Central de Setup.'],
  nao_ligada: ['neutro', 'Íris: WhatsApp não ligado', 'Esta empresa ainda não tem um número de WhatsApp conectado. A Íris atende no chat do site.']
};
const PESO = { ruim: 3, alerta: 2, ok: 1, neutro: 0 }, SINAL = { ok: 'Funcionando', ruim: 'Parado', alerta: 'Atenção', neutro: 'Desligado' };
const dt = v => v ? new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'ainda não';
let D = null; const quem = new Set();
const lista = () => { if (!D) return []; const [c, , txt] = S[D.iris.situacao] || S.sem_sinal; return [{ k: 'whatsapp', nome: 'Íris no WhatsApp', estado: c, texto: txt, em: D.iris.visto_em }, ...D.itens]; };
function estilo(e) {
  if (document.getElementById('iv-css')) return; const c = e('style'); c.id = 'iv-css';
  c.textContent = '.iv-p{width:10px;height:10px;border-radius:50%;background:#94a3b8;flex:none;display:inline-block}.iv-p[data-s=ok]{background:#16a34a}.iv-p[data-s=ruim]{background:#dc2626}.iv-p[data-s=alerta]{background:#d97706}#irisVigia{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#16334e;border:1px solid #c9d5e0}#irisVigia[data-s=ruim]{background:#b42318;color:#fff;border-color:#b42318}#irisVigia[data-s=ruim] .iv-p{background:#fff}#irisVigia[data-s=alerta]{background:#fef3c7;border-color:#d97706}#irisVigia[hidden],.iv-faixa[hidden]{display:none}.iv-faixa{background:#b42318;color:#fff;padding:12px 20px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap}.iv-faixa button{margin:0;background:#fff;color:#16334e}.iv-q{background:#fff;border:1px solid #dbe3ea;border-radius:14px;padding:16px 18px;margin:0 0 20px}.iv-q header{all:unset;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.iv-q h3{margin:0;font-size:1.05rem}.iv-q header button{margin:0}.iv-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,46%),1fr));gap:12px 18px;margin-top:12px}.iv-g div{display:grid;grid-template-columns:auto 1fr;gap:2px 9px;align-items:center}.iv-g b{font-size:.93rem}.iv-g small{grid-column:2;color:#526779}.iv-g div[data-s=ruim] small{color:#b42318;font-weight:700}.iv-g div[data-s=alerta] small{color:#92500a;font-weight:700}.iv-i{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;align-items:center;padding:11px 0;border-bottom:1px solid #e2e8f0}.iv-i p{grid-column:2;margin:0;color:#526779}.iv-t{background:#eef2f1;border-radius:10px;padding:12px;margin:12px 0}.iv-t p{margin:0 0 6px}';
  document.head.append(c);
}
const ponto = (e, s) => { const i = e('i', '', 'iv-p'); i.dataset.s = s; i.setAttribute('aria-hidden', 'true'); return i; };
export function vigiaIris({ db, T, e, button, antes, topo }) {
  if (document.getElementById('irisVigia')) return; estilo(e);
  const b = button('', () => abrirStatus({ e, button })), t = e('span', 'Status'), faixa = e('div', '', 'iv-faixa'), ft = e('span'); let p = ponto(e, 'neutro'); b.id = 'irisVigia'; b.hidden = true; b.append(p, t); faixa.hidden = true; faixa.setAttribute('role', 'alert'); faixa.append(ft, button('Ver detalhes', () => abrirStatus({ e, button }))); antes.before(b); topo.after(faixa);
  async function ver() {
    const { data, error } = await db.rpc('ci360_sistema_situacao', { p_empresa: T }); if (error || !data) return; D = data; b.hidden = false;
    const L = lista(), pior = L.reduce((a, x) => PESO[x.estado] > PESO[a] ? x.estado : a, 'neutro'), ruins = L.filter(x => x.estado === 'ruim'), at = L.filter(x => x.estado === 'alerta');
    b.dataset.s = p.dataset.s = pior; t.textContent = ruins.length ? (ruins.length === 1 ? ruins[0].nome + ' parou' : ruins.length + ' itens parados') : at.length ? (at.length === 1 ? 'Atenção: ' + at[0].nome : at.length + ' avisos') : 'Sistema no ar'; b.setAttribute('aria-label', t.textContent + '. Ver status do sistema');
    const msg = ruins.map(x => x.nome + ': ' + x.texto).join(' '); if (ft.textContent !== msg) ft.textContent = msg; faixa.hidden = !ruins.length; for (const f of [...quem]) if (f() === false) quem.delete(f);
  }
  ver(); setInterval(() => { if (!document.hidden) ver(); }, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ver(); });
}
// Quadro na primeira tela
export function quadroStatus({ e, button, host }) {
  estilo(e); const s = e('section', '', 'iv-q'), h = e('header'), n = e('div'), g = e('div', '', 'iv-g'), quando = e('small', '', 'muted'); n.append(e('h3', 'Como está o sistema agora'), quando); h.append(n, button('Ver detalhes', () => abrirStatus({ e, button }), 'sec')); s.append(h, g); s.hidden = true; host.append(s); let nasceu = false;
  const f = () => { if (nasceu && !s.isConnected) return false; if (!D) return true; nasceu = true; s.hidden = false; quando.textContent = D.iris.visto_em ? 'Conferido em ' + dt(D.iris.visto_em) + ' · a cada 15 minutos' : 'Conferido a cada 15 minutos'; g.replaceChildren(...lista().map(x => { const d = e('div'); d.dataset.s = x.estado; d.append(ponto(e, x.estado), e('b', x.nome), e('small', SINAL[x.estado])); return d; })); return true; };
  quem.add(f); f();
}
export function abrirStatus({ e, button }) {
  if (!D) return; const I = D.iris, d = e('dialog', '', 'kdlg'); d.style.width = 'min(640px,94vw)'; d.append(e('h3', 'Status do sistema'));
  for (const x of lista()) { const r = e('div', '', 'iv-i'); r.append(ponto(e, x.estado), e('b', x.nome + ': ' + SINAL[x.estado].toLowerCase()), e('p', x.texto)); d.append(r); }
  const como = S[I.situacao]?.[3]; if (como) d.append(e('p', como, 'notice'));
  if (I.teste) { const c = e('div', '', 'iv-t'); c.append(e('p', 'Teste diário da Íris · ' + dt(I.teste.em) + ' · ' + (I.teste.ok ? 'passou em ' + String(I.teste.seg).replace('.', ',') + ' segundos' : 'falhou')), e('p', 'Pergunta: ' + I.teste.pergunta), e('p', 'Íris: ' + I.teste.resposta)); d.append(c); }
  if (I.situacao !== 'nao_ligada') {
    d.append(e('p', 'Última mensagem de cliente: ' + dt(I.ultima_cliente) + ' · Última resposta: ' + dt(I.ultima_iris) + ' · Esperando agora: ' + (I.esperando ?? 0)));
    d.append(e('h4', 'Paradas recentes do WhatsApp')); if (!I.quedas?.length) d.append(e('p', 'Nenhuma parada desde que o vigia foi ligado.', 'muted')); for (const q of I.quedas || []) d.append(e('p', q.motivo + ': ' + dt(q.inicio) + ' até ' + (q.fim ? dt(q.fim) : 'agora')));
  }
  d.append(e('p', 'Tudo é conferido a cada 15 minutos. O teste com pergunta é todo dia às 8h e não manda mensagem para cliente.', 'muted'));
  const a = e('div', '', 'actions'); a.append(button('Fechar', () => d.close(), 'sec')); d.append(a); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
