// V305: Setup da Íris Hunter. Cada empresa escolhe quem procurar. Não envia mensagens.
import { secao } from './setup-ui360.js?v=1';
const TODOS = ['comprador', 'recuperado', 'parceria'], FUNC = ['supermercado', 'hospital', 'escola', 'sindicato'];
const MODELOS = {
  compradores: ['Achar compradores', 'Clientes parados, comentários e empresas com muitos funcionários.', TODOS, FUNC],
  imoveis: ['Captar imóveis', 'Administradoras, imobiliárias e corretores que conhecem quem quer vender.', ['parceria'], ['condominio', 'imobiliaria', 'corretor']],
  parcerias: ['Fazer parcerias', 'Imobiliárias, corretores e escritórios para vender junto.', ['parceria'], ['imobiliaria', 'corretor', 'contabilidade']]
};
const FONTES = [['comprador', 'Quem comentou com interesse'], ['recuperado', 'Clientes parados do CRM'], ['parceria', 'Imobiliárias e corretores da região']];
const PUBLICOS = [['supermercado', 'Supermercado'], ['hospital', 'Hospital'], ['escola', 'Escola'], ['sindicato', 'Sindicato'], ['contabilidade', 'Contabilidade'], ['condominio', 'Adm. de condomínio'], ['imobiliaria', 'Imobiliária'], ['corretor', 'Corretor']];
const TEXTOS = [['msg_cliente', 'Mensagem para cliente parado'], ['msg_parceria', 'Mensagem para parceria'], ['msg_mapa', 'Mensagem para contato do Google Maps']];

export function hunterSetup({ db, T, D, e, button, host, aviso }) {
  const caixa = e('div'), css = e('style'), form = e('form'), mods = e('div', '', 'hts-m'), radios = {};
  css.textContent = '.hts-m,.hts-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px;margin:14px 0}.hts-m label{display:grid;gap:6px;border:1px solid #cbd5e1;border-radius:12px;padding:14px;cursor:pointer;align-content:start}.hts-m label:has(input:checked){border-color:#0f766e;box-shadow:0 0 0 2px #0f766e}.hts-m input{width:auto;margin:0 8px 0 0}.hts-g label{display:grid;gap:4px}.hts-g select,.hts-g textarea{width:100%;box-sizing:border-box}';
  caixa.append(css, e('p', 'Escolha quem a Hunter procura todo dia. Ela só monta a lista: quem chama é você ou o corretor.', 'muted'));
  mods.setAttribute('role', 'radiogroup'); mods.setAttribute('aria-label', 'O que a Hunter procura');
  for (const [k, [n, t]] of Object.entries(MODELOS)) {
    const l = e('label'), b = e('b'), r = e('input'); r.type = 'radio'; r.name = 'hts'; radios[k] = r; b.append(r, document.createTextNode(n)); l.append(b, e('span', t)); mods.append(l);
    r.onchange = () => { for (const c in fo) fo[c].checked = MODELOS[k][2].includes(c); for (const c in pu) pu[c].checked = MODELOS[k][3].includes(c); };
  }
  const marcas = (tit, L) => { const f = e('fieldset'), m = {}; f.style.cssText = 'border:0;padding:0;margin:14px 0'; f.append(e('legend', tit)); for (const [k, r] of L) { const l = e('label', ' ' + r), c = e('input'); c.type = 'checkbox'; c.style.width = 'auto'; l.style.cssText = 'display:inline-flex;gap:8px;align-items:center;margin:8px 18px 0 0'; l.prepend(c); m[k] = c; f.append(l); } return [f, m]; };
  const [ff, fo] = marcas('Contatos da lista do dia', FONTES), [fp, pu] = marcas('Onde procurar no Google Maps', PUBLICOS);
  const g = e('div', '', 'hts-g'), g2 = e('div', '', 'hts-g'), sel = (r, L) => { const l = e('label', r), s = e('select'); for (const [v, t] of L) s.add(new Option(t, v)); l.append(s); g.append(l); return s; };
  const meta = sel('Contatos por dia', [[5, 'Até 5'], [10, 'Até 10'], [20, 'Até 20']]), parado = sel('Cliente parado há mais de', [[7, '7 dias'], [15, '15 dias'], [30, '30 dias'], [60, '60 dias']]);
  const tx = {}; for (const [k, r] of TEXTOS) { const l = e('label', r), t = e('textarea'); t.rows = 3; t.maxLength = 400; t.placeholder = 'Vazio usa o texto pronto'; l.append(t); g2.append(l); tx[k] = t; }
  const est = e('p'), ok = e('button', 'Salvar e usar'), ac = e('div', '', 'actions'); est.setAttribute('role', 'status'); ok.type = 'submit'; ac.append(ok, button('Desfazer', () => { preenche(); est.textContent = ''; }, 'sec'));
  form.append(secao(e, 'ht-modelo', 'O que a Hunter procura', true, mods), secao(e, 'ht-onde', 'Quem e onde procurar', false, ff, fp), secao(e, 'ht-ritmo', 'Quantidade por dia', false, g), secao(e, 'ht-textos', 'Mensagens prontas', false, g2), e('p', 'Vale a partir da próxima lista. O texto sempre leva uma forma de a pessoa recusar o contato. Até 3 buscas por dia no Google Maps, para não ter custo.', 'muted'), ac, est); caixa.append(form); host.replaceChildren(caixa);
  const preenche = () => { const C = D.config; radios[C.objetivo].checked = true; for (const k in fo) fo[k].checked = C.fontes.includes(k); for (const k in pu) pu[k].checked = C.publicos.includes(k); meta.value = C.meta; parado.value = C.parado; for (const k in tx) tx[k].value = C[k] || ''; };
  preenche(); if (!D.pode) { for (const c of form.querySelectorAll('input,select,textarea')) c.disabled = true; ac.hidden = true; est.textContent = 'Só o administrador da empresa pode mudar a Íris Hunter.'; }
  form.onsubmit = async ev => {
    ev.preventDefault(); if (ok.disabled) return; const m = o => Object.keys(o).filter(k => o[k].checked), d = { objetivo: Object.keys(radios).find(k => radios[k].checked), fontes: m(fo), publicos: m(pu), meta: +meta.value, parado: +parado.value };
    for (const k in tx) d[k] = tx[k].value; if (!d.fontes.length || !d.publicos.length) { est.textContent = 'Marque pelo menos um contato e um lugar para procurar.'; return; }
    ok.disabled = true; est.textContent = 'Salvando...'; const { data, error } = await db.rpc('ci360_hunter_config_salvar', { p_empresa: T, p_dados: d }); ok.disabled = false;
    if (error) { est.textContent = 'Não salvou: ' + error.message; return; } D = data; preenche(); est.textContent = 'Salvo! Vale a partir da próxima lista.';
  };
}
