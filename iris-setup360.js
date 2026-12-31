// V300: Setup da Íris. Cada empresa escolhe um modelo pronto ou monta o seu.
import { secao } from './setup-ui360.js?v=1';
const MODELOS = [
  ['basico', 'Básico', 'Pronto para usar: envia fotos, mostra preço e faz até 3 simulações.'],
  ['completo', 'Completo', 'Tudo do Básico e mais fotos: até 10 de cada imóvel.'],
  ['discreto', 'Discreto', 'Conversa e chama o corretor. Não envia foto, preço nem simulação.'],
  ['personalizado', 'Personalizado', 'Você escolhe item por item.']
];
const OPCOES = [
  ['fotos', 'Fotos', [['muitas', 'Muitas, até 10 por imóvel'], ['auto', 'Até 6 por imóvel'], ['principais', 'Só as 3 principais'], ['nao', 'Não envia, chama o corretor']]],
  ['preco', 'Preço', [['sim', 'Mostra "a partir de"'], ['nao', 'Não mostra, o corretor informa']]],
  ['simulacao', 'Simulação', [['sim', 'Faz até 3 por dia'], ['nao', 'Não faz, chama o corretor']]],
  ['composicao', 'Composição de renda', [['sim', 'Explica que dá para somar a renda'], ['nao', 'Não comenta']]],
  ['perfil', 'Perguntar quem é a pessoa', [['sim', 'Pergunta se quer comprar, vender ou se é corretor'], ['nao', 'Não pergunta']]],
  ['parceria', 'Parceria com outro corretor', [['50', 'Diz que faz 50/50 nos imóveis usados'], ['combinar', 'Diz que a equipe combina']]],
  ['corretor', 'Chamar o corretor', [['visita', 'Quando o cliente pedir'], ['logo', 'Logo na primeira resposta']]],
  ['tom', 'Jeito de falar', [['amigavel', 'Simpático e próximo'], ['formal', 'Formal e cordial']]]
];

const CANAIS = [['whatsapp', 'WhatsApp'], ['redes', 'Facebook e Instagram'], ['olx', 'OLX, ZAP e VivaReal'], ['chavesnamao', 'Chaves na Mão']];
const CATEGORIAS = [['decorado', 'Decorado'], ['fachada', 'Fachada'], ['lazer', 'Lazer'], ['planta', 'Planta'], ['localizacao', 'Localização'], ['video', 'Vídeo'], ['obra', 'Obra, só quando o cliente pedir']];

// Onde ela responde fora do WhatsApp. O 4º item é o canal que precisa estar ligado.
const RESPOSTAS = [
  ['comentario', 'Comentários no Facebook e Instagram', [['completo', 'Responde no comentário e no privado'], ['privado', 'Só avisa no comentário e responde no privado'], ['nao', 'Não responde, fica com a equipe']], 'redes'],
  ['direct', 'Direct e Messenger', [['sim', 'Responde quem pergunta sobre imóvel'], ['nao', 'Não responde, fica com a equipe']], 'redes'],
  ['campanha', 'Quem responde às campanhas de WhatsApp', [['iris', 'A Íris continua a conversa'], ['corretor', 'O corretor continua, a Íris não fala']], 'whatsapp']
];

export async function irisSetup({ db, T, EMPRESA, e, button, panel, ativa }) {
  const p = panel('Setup da Íris');
  const aviso = e('p', 'Carregando...', 'muted'); aviso.setAttribute('role', 'status'); p.append(aviso);
  const { data: D, error } = await db.rpc('ci360_iris_config_ver', { p_empresa: T });
  if (!ativa() || !p.isConnected) return;
  if (error) { aviso.textContent = error.code === '42501' ? 'Só o administrador da empresa pode configurar a Íris.' : 'Não foi possível carregar: ' + error.message; return; }
  let C = D.config; const M = D.modelos;
  aviso.textContent = 'Escolha como a Íris atende os clientes da ' + EMPRESA + '. Ela sempre responde curto e de forma simpática. As mudanças valem para as próximas mensagens.';
  if (!D.whatsapp_ligado) p.append(e('p', 'O WhatsApp automático desta empresa ainda não está ligado. Por enquanto, estas escolhas valem para o chat do site.', 'notice'));

  const css = e('style'); css.textContent = '.iris-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px;margin:14px 0}.iris-m label{display:grid;gap:6px;border:1px solid #cbd5e1;border-radius:12px;padding:14px;cursor:pointer;align-content:start}.iris-m label:has(input:checked){border-color:#0f766e;box-shadow:0 0 0 2px #0f766e}.iris-m input[type=radio]{width:auto;margin:0 8px 0 0}.iris-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:20px;margin-top:8px}.iris-c[hidden]{display:none!important}.iris-c{display:grid;gap:4px;margin:10px 0}.iris-c select,.iris-c input,.iris-c textarea{width:100%;box-sizing:border-box}.iris-chat{background:#eef2f1;border-radius:12px;padding:14px;color:#14221f}.iris-chat p{margin:0 0 8px;padding:9px 12px;border-radius:12px;max-width:88%;white-space:pre-line;background:#fff;color:#14221f}.iris-chat p.eu{margin-left:auto;background:#d6f5e3}.iris-r{display:grid;grid-template-columns:1fr 1.6fr auto;gap:8px;margin:8px 0;align-items:start}@media(max-width:640px){.iris-r{grid-template-columns:1fr}}';
  const form = e('form'), modelos = e('div', '', 'iris-m'), grade = e('div', '', 'iris-g'), esq = e('div'), chat = e('div', '', 'iris-chat'), sel = {}, radios = {};
  modelos.setAttribute('role', 'radiogroup'); modelos.setAttribute('aria-label', 'Modelo de atendimento');
  for (const [cod, nome, txt] of MODELOS) {
    const l = e('label'), t = e('b'), r = e('input'); r.type = 'radio'; r.name = 'iris-modelo'; r.value = cod; radios[cod] = r;
    t.append(r, document.createTextNode(nome)); l.append(t, e('span', txt)); modelos.append(l);
    r.onchange = () => { if (M[cod]) for (const [k] of OPCOES) if (M[cod][k]) sel[k].value = M[cod][k]; desenha(); };
  }
  const campo = (rot, el, ajuda) => { const l = e('label', rot, 'iris-c'); l.append(el); if (ajuda) l.append(e('small', ajuda)); return l; };
  const nome = e('input'); nome.type = 'text'; nome.maxLength = 20;
  esq.append(campo('Nome da assistente', nome));
  for (const [k, rot, ops] of OPCOES) {
    const s = e('select'); for (const [v, t] of ops) s.add(new Option(t, v)); sel[k] = s;
    s.onchange = () => { if (!['composicao', 'perfil', 'parceria'].includes(k)) radios.personalizado.checked = true; desenha(); };
    esq.append(campo(rot, s));
  }
  const frase = e('textarea'); frase.rows = 2; frase.maxLength = 200; frase.placeholder = 'Ex.: Plantão todos os dias, das 9h às 18h.';
  esq.append(campo('Informação da empresa', frase, 'A Íris usa quando ajudar na conversa.'));

  const marcas = (titulo, lista, nota) => {
    const f = e('fieldset'), m = {}; f.style.cssText = 'border:0;padding:0;margin:14px 0'; f.append(e('legend', titulo));
    for (const [k, rot] of lista) { const l = e('label', ' ' + rot), c = e('input'); c.type = 'checkbox'; c.style.width = 'auto'; l.style.cssText = 'display:inline-flex;gap:8px;align-items:center;margin:8px 18px 0 0'; l.prepend(c); m[k] = c; c.onchange = () => desenha(); f.append(l); }
    if (nota) { const n = e('small', nota); n.style.cssText = 'display:block;margin-top:8px'; f.append(n); }
    return [f, m];
  };
  const temPortal = CANAIS.filter(([k]) => !['olx', 'chavesnamao'].includes(k) || D.portais?.[k]);
  const [canais, liga] = marcas('Onde a Íris atende', temPortal, 'Aparecem só os portais ligados na sua conta. No chat do site ela atende sempre. Canal desmarcado fica só com a sua equipe.');
  const [cats, cat] = marcas('Quais fotos ela pode enviar', CATEGORIAS, 'O que ficar desmarcado, o corretor envia.');

  const extra = e('div', '', 'iris-g'), camposExtra = {};
  for (const [k, rot, ops] of RESPOSTAS) { const s = e('select'); for (const [v, t] of ops) s.add(new Option(t, v)); sel[k] = s; s.onchange = () => desenha(); camposExtra[k] = campo(rot, s); extra.append(camposExtra[k]); }
  const caixa = e('div'), linhas = e('div'), mais = button('+ Nova resposta', () => { linha('', ''); }, 'sec');
  caixa.append(e('p', 'Ensine a Íris a responder do seu jeito. Até 10 respostas.', 'muted'), linhas, mais);
  function linha(q, a) {
    if (linhas.children.length >= 10) { estado.textContent = 'O limite é de 10 respostas.'; return; }
    const d = e('div', '', 'iris-r'), i = e('input'), t = e('textarea'); i.type = 'text'; i.maxLength = 80; i.value = q; i.placeholder = 'Quando perguntar sobre... Ex.: animais'; i.setAttribute('aria-label', 'Quando o cliente perguntar sobre');
    t.rows = 2; t.maxLength = 300; t.value = a; t.placeholder = 'Responder... Ex.: Aceita animais de pequeno porte.'; t.setAttribute('aria-label', 'Resposta da Íris');
    d.append(i, t, button('Tirar', () => { d.remove(); desenha(); }, 'sec')); linhas.append(d); i.oninput = t.oninput = desenha;
  }
  const respostas = () => [...linhas.children].map(d => ({ quando: d.querySelector('input').value.trim(), responda: d.querySelector('textarea').value.trim() }));

  function desenha() {
    const f = sel.tom.value === 'formal', n = nome.value.trim() || 'Íris', preco = sel.preco.value === 'sim', fo = sel.fotos.value, tipos = CATEGORIAS.filter(([k]) => cat[k].checked && k !== 'obra').map(x => x[1].toLowerCase()).slice(0, 3).join(', '), chama = 'Quer que eu peça para um corretor falar com você?';
    const L = [['eu', 'Oi, quero apartamento na região']];
    L.push(['', (f ? 'Olá, sou a ' + n + '. Tenho estas opções:' : 'Oi! Sou a ' + n + ' 😊 Que bom te ver por aqui! Olha só:') + '\n🏢 Residencial Exemplo: 2 quartos' + (preco ? ', a partir de R$ 000.000' : '') + '\n' + (sel.corretor.value === 'logo' ? chama : fo === 'nao' ? 'É para morar ou investir?' : 'Quer que eu te mande as fotos?')]);
    L.push(['eu', 'Manda fotos'], ['', fo === 'nao' ? 'As fotos são enviadas pelo corretor. ' + chama : 'Já te mando!\n[' + ({ muitas: 'até 10', auto: 'até 6', principais: '3' }[fo]) + ' fotos: ' + (tipos || 'nenhuma categoria marcada') + ']']);
    secFotos.hidden = fo === 'nao';
    for (const [k, , , canal] of RESPOSTAS) camposExtra[k].hidden = !liga[canal].checked;
    if (!preco) L.push(['eu', 'Qual o valor?'], ['', 'O corretor passa o valor atualizado. ' + chama]);
    L.push(['eu', 'Quanto fica a parcela?'], ['', sel.simulacao.value === 'sim' ? 'Faço uma estimativa para você! Qual é a renda da família?' : 'Quem faz a simulação é o corretor. ' + chama]);
    if (sel.simulacao.value === 'sim' && sel.composicao.value === 'sim') L.push(['eu', 'Acho que não vou conseguir pagar'], ['', 'Calma, tem jeito! Dá para somar a renda com alguém, como esposo, pais ou irmãos, para ajudar na aprovação. Tem alguém que somaria com você? Quem confirma é o banco.']);
    if (sel.perfil.value === 'sim') L.push(['eu', 'Sou corretor'], ['', (sel.parceria.value === '50' ? 'Que bom! Nos imóveis usados trabalhamos com parceria 50/50. ' : 'Que bom! A parceria a equipe combina com você. ') + 'Seu cliente procura usado ou lançamento?']);
    const r = respostas().find(x => x.quando && x.responda); if (r) L.push(['eu', r.quando + '?'], ['', r.responda]);
    chat.replaceChildren(e('b', 'Exemplo de conversa'), ...L.map(([c, t]) => e('p', t, c))); chat.firstChild.style.cssText = 'display:block;margin-bottom:10px';
  }
  function preenche() {
    (radios[C.modelo] || radios.basico).checked = true; for (const [k] of [...OPCOES, ...RESPOSTAS]) sel[k].value = C[k]; for (const k in liga) liga[k].checked = C.canais?.[k] !== false; for (const k in cat) cat[k].checked = !C.categorias || C.categorias.includes(k);
    nome.value = C.nome === 'Iris' ? 'Íris' : C.nome; frase.value = C.frase || ''; linhas.replaceChildren(); (C.respostas || []).forEach(x => linha(x.quando, x.responda)); desenha();
  }
  const estado = e('p', ''), salvar = button('Salvar e usar', () => form.requestSubmit()), acoes = e('div', '', 'actions');
  estado.setAttribute('role', 'status'); acoes.append(salvar, button('Desfazer', () => { preenche(); estado.textContent = ''; }, 'sec'));
  grade.append(esq, chat); const secFotos = secao(e, 'iris-fotos', 'Fotos que ela pode enviar', false, cats);
  const fixas = e('ul'); fixas.style.cssText = 'margin:6px 0;padding-left:20px;display:grid;gap:8px';
  for (const t of ['Não repete a mesma resposta, a mesma lista nem as mesmas fotos na conversa.', 'No WhatsApp, envia fotos de no máximo 2 imóveis por conversa e convida para visitar.', 'Não envia foto de obra, a menos que você marque em Fotos que ela pode enviar.', 'Com corretor, não pede renda, não passa endereço, contato do proprietário nem material antes do CRECI.', 'Em imóvel usado, não inventa: anota o que o cliente procura e a equipe confere na carteira.', 'Fica calada com a equipe e com contatos pessoais. Para testar, a equipe manda #teste e encerra com #fim.']) fixas.append(e('li', t));
  form.append(secao(e, 'iris-modelo', 'Modelo de atendimento', true, modelos), secao(e, 'iris-regras', 'Regras que ela sempre segue', true, fixas), secao(e, 'iris-canais', 'Canais, redes sociais e campanhas', false, canais, extra), secFotos, secao(e, 'iris-conversa', 'Como ela conversa', false, grade), secao(e, 'iris-respostas', 'Respostas da sua empresa', false, caixa), e('p', 'A empresa é responsável pelas opções e textos que escolher. Cada mudança fica registrada com data e usuário. A Íris nunca inventa preço ou imóvel, não promete crédito e para quando o cliente pede.', 'muted'), acoes, estado);
  p.append(css, form); nome.oninput = frase.oninput = desenha; preenche();
  if (C.atualizado_em) estado.textContent = 'Última mudança: ' + new Date(C.atualizado_em).toLocaleString('pt-BR');

  form.onsubmit = async ev => {
    ev.preventDefault(); if (salvar.disabled) return;
    const R = respostas(), torta = R.some(x => !x.quando !== !x.responda);
    if (torta) { estado.textContent = 'Complete a pergunta e a resposta, ou tire a linha vazia.'; return; }
    salvar.disabled = true; estado.textContent = 'Salvando...';
    const dados = { modelo: Object.keys(radios).find(k => radios[k].checked), nome: nome.value, frase: frase.value, respostas: R.filter(x => x.quando), canais: { ...C.canais, ...Object.fromEntries(Object.keys(liga).map(k => [k, liga[k].checked])) }, categorias: Object.keys(cat).filter(k => cat[k].checked) };
    if (sel.fotos.value !== 'nao' && !dados.categorias.length) { salvar.disabled = false; estado.textContent = 'Marque pelo menos uma categoria de fotos, ou escolha não enviar fotos.'; return; }
    for (const [k] of [...OPCOES, ...RESPOSTAS]) dados[k] = sel[k].value;
    const { data, error: er } = await db.rpc('ci360_iris_config_salvar', { p_empresa: T, p_dados: dados });
    salvar.disabled = false; if (!ativa()) return;
    if (er) { estado.textContent = 'Não salvou: ' + er.message; return; }
    C = data.config; preenche(); estado.textContent = 'Salvo! A Íris já vai atender assim nas próximas mensagens.';
  };
}
