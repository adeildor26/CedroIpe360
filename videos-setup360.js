// V317: Setup dos Vídeos. Cada empresa escolhe o jeito dos vídeos da fábrica. Só opções sem custo.
import { secao } from './setup-ui360.js?v=1';
const ESTILOS = [['profissional', 'Profissional', 'Direto e elegante. Mostra local, lazer e condições.'], ['humor', 'Humor leve', 'Brinca com o aluguel, nunca com o cliente.']];
const CAMPOS = [
  ['voz', 'Voz', [['francisca', 'Francisca (feminina)'], ['antonio', 'Antônio (masculina)']]],
  ['ritmo', 'Ritmo das fotos', [['calmo', 'Calmo: menos fotos, mais tempo'], ['normal', 'Normal'], ['dinamico', 'Dinâmico: mais fotos, mais rápido']]],
  ['duracao', 'Duração dos vídeos automáticos', [['auto', 'Alternar 20, 30 e 45 segundos'], ['20', '20 segundos'], ['30', '30 segundos'], ['45', '45 segundos']]],
  ['chamada', 'Frase final', [['alternar', 'Alternar'], ['quero', 'Comente QUERO ou chame no WhatsApp'], ['mandar', 'Mande para quem paga aluguel'], ['whatsapp', 'Só chamar no WhatsApp']]]
];
const ASSUNTOS = [['local', 'Localização', 'metrô, shopping e parque perto'], ['lazer', 'Área de lazer', ''], ['casa', 'Apartamento', 'decorado e planta'], ['fgts', 'FGTS e subsídio', '']];
const FALA = {
  abre: { profissional: 'Quer sair do aluguel?', humor: 'Quer furar a parede sem pedir licença?' },
  lazer: { profissional: 'O condomínio tem área de lazer para a família aproveitar e descansar.', humor: 'Chegou o fim de semana e você já está no passeio, de chinelo e sem pegar trânsito.' },
  casa: { profissional: 'Ambientes bem aproveitados, conforto no dia a dia e tudo do seu jeito.', humor: 'Escolha a cor da parede, o lugar do sofá e até quem lava a louça.' },
  fgts: { profissional: 'Use seu FGTS e consulte o subsídio e as condições de entrada.', humor: 'Sabe aquele FGTS quietinho? Ele pode ajudar. Consulte também o subsídio.' },
  sonho: { profissional: 'Saia do aluguel e realize o sonho da casa própria.', humor: 'O aluguel vai sentir saudade. Você, não.' }
};
const FIM = { alternar: 'Comente QUERO ou chame no WhatsApp e agende sua visita!', quero: 'Comente QUERO ou chame no WhatsApp e agende sua visita!', mandar: 'Conhece alguém que paga aluguel? Mande este vídeo e chame a gente no WhatsApp!', whatsapp: 'Chame a gente no WhatsApp e agende sua visita!' };

export function videosSetup({ db, T, D, e, button, host, fechar }) {
  const caixa = e('div'), css = e('style'), form = e('form'), S = {}, radios = {}, falar = {};
  css.textContent = '.vds-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px;margin:10px 0}.vds-m>label,.vds-m>div{display:grid;gap:6px;border:1px solid #cbd5e1;border-radius:12px;padding:14px;align-content:start}.vds-m>label{cursor:pointer}.vds-m>label:has(input:checked){border-color:#0f766e;box-shadow:0 0 0 2px #0f766e}.vds-m>div{background:#f1f5f9;color:#475569}.vds-m input{width:auto;margin:0 8px 0 0}.vds-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:14px;margin:10px 0}.vds-g label{display:grid;gap:6px;font-weight:600}.vds-g select{width:100%;box-sizing:border-box}.vds-a{display:grid;gap:8px;margin:10px 0}.vds-a label{display:flex;gap:10px;align-items:center}.vds-a input{width:auto}.vds textarea{width:100%;box-sizing:border-box;min-height:104px}.vds-r{border-left:4px solid #0f766e;background:#f0fdfa;padding:12px 16px;border-radius:0 10px 10px 0;margin:10px 0;line-height:1.55}';
  caixa.className = 'vds'; caixa.append(css, e('p', 'Vale para os próximos vídeos da fábrica. Nenhuma opção daqui gasta crédito, e só entram fotos oficiais do próprio empreendimento, sem foto de obra.', 'muted'));
  if (D.pausada) caixa.append(e('p', 'A fábrica está pausada. O que você salvar vale quando ela voltar.', 'notice'));
  const mods = e('div', '', 'vds-m'); mods.setAttribute('role', 'radiogroup'); mods.setAttribute('aria-label', 'Estilo dos vídeos');
  for (const [k, n, t] of ESTILOS) { const l = e('label'), b = e('b'), r = e('input'); r.type = 'radio'; r.name = 'vds'; r.value = k; radios[k] = r; b.append(r, document.createTextNode(n)); l.append(b, e('span', t)); mods.append(l); }
  const tri = e('div'); tri.append(e('b', '3D · ainda não disponível'), e('span', 'Precisa de uma ferramenta que pode gastar crédito. Só entra com a sua autorização.')); mods.append(tri);
  const g = e('div', '', 'vds-g');
  for (const [k, r, ops] of CAMPOS) { const l = e('label', r), s = e('select'); for (const [v, t] of ops) s.add(new Option(t, v)); l.append(s); g.append(l); S[k] = s; }
  const as = e('div', '', 'vds-a'); for (const [k, n, t] of ASSUNTOS) { const l = e('label'), c = e('input'); c.type = 'checkbox'; falar[k] = c; l.append(c, e('span', n + (t ? ': ' + t : ''))); as.append(l); }
  const fr = e('textarea'), lf = e('label', 'Suas frases de abertura (opcional)'); fr.maxLength = 380; fr.placeholder = 'Uma por linha, até 5. Exemplo: Cansou de mudar de casa?'; lf.style.cssText = 'display:grid;gap:6px;margin:10px 0'; lf.append(fr, e('small', 'A fábrica escolhe uma por vídeo. Sem frase sua, ela usa as do estilo. Não use preço nem promessa de aprovação.'));
  const rot = e('div', '', 'vds-r'); rot.setAttribute('aria-live', 'polite');
  const est = e('p'), ok = e('button', 'Salvar e usar'), ac = e('div', '', 'actions'); est.setAttribute('role', 'status'); ok.type = 'submit'; ac.append(ok, button('Fechar', () => fechar(), 'sec'));
  form.append(secao(e, 'vd-estilo', 'Estilo', true, mods), secao(e, 'vd-roteiro', 'Exemplo do que a narração vai falar', true, rot), secao(e, 'vd-voz', 'Voz, ritmo e frase final', true, g), secao(e, 'vd-assuntos', 'Assuntos do vídeo', false, as), secao(e, 'vd-frases', 'Frases de abertura', false, lf), ac, est);
  caixa.append(form); host.replaceChildren(caixa);
  const linhas = () => fr.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 5);
  const ler = () => ({ estilo: radios.humor.checked ? 'humor' : 'profissional', ...Object.fromEntries(CAMPOS.map(([k]) => [k, S[k].value])), falar: Object.fromEntries(ASSUNTOS.map(([k]) => [k, falar[k].checked])), frases: linhas() });
  const exemplo = () => { const c = ler(), t = c.estilo, f = c.falar; rot.textContent = [(c.frases[0] || FALA.abre[t]).replace(/([^.!?])$/, '$1!'), 'Conheça o (nome do empreendimento), em (bairro).', f.local && '(Metrô e shopping mais perto.)', f.lazer && FALA.lazer[t], f.casa && FALA.casa[t], f.fgts && FALA.fgts[t], FALA.sonho[t], FIM[c.chamada]].filter(Boolean).join(' '); };
  const C = D.config; radios[C.estilo].checked = true; for (const [k] of CAMPOS) S[k].value = C[k]; for (const [k] of ASSUNTOS) falar[k].checked = C.falar[k]; fr.value = C.frases.join('\n'); exemplo();
  form.addEventListener('input', exemplo); form.addEventListener('change', exemplo);
  if (!D.pode) { for (const c of form.querySelectorAll('input,select,textarea')) c.disabled = true; ok.hidden = true; est.textContent = 'Só o administrador da empresa pode mudar os vídeos.'; }
  form.onsubmit = async ev => {
    ev.preventDefault(); if (ok.disabled) return; ok.disabled = true; est.textContent = 'Salvando...';
    const { data, error } = await db.rpc('ci360_video_config_salvar', { p_empresa: T, p_dados: ler() });
    ok.disabled = false; if (error) { est.textContent = 'Não salvou: ' + error.message; return; } fechar(data);
  };
}
