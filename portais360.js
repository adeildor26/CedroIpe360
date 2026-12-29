// V255: Portais de Imóveis para todas as empresas. Grupo OLX (ZAP, VivaReal, OLX) e Chaves na Mão: anúncios saem por link e contatos entram no CRM.
const BASE = 'https://wrumtnnumqnchbrjagil.supabase.co';
const PUB = BASE + '/storage/v1/object/public/ci360-portais/';
const TIPOS = [['', 'Escolha'], ['HIS-1', 'HIS-1'], ['HIS-2', 'HIS-2'], ['HMP', 'HMP'], ['R2V', 'R2V'], ['Livre', 'Livre, sem enquadramento']];
const PORTAIS = [['olx', 'ZAP, VivaReal e OLX'], ['chavesnamao', 'Chaves na Mão'], ['gratis', 'Sites grátis']];
const GRATIS = [['anuncy', 'Anuncy', 'https://anuncy.com', ['Crie a conta grátis no Anuncy com os dados do corretor responsável.', 'Abra Cliente, depois Importação, e cole o link abaixo.', 'O site confere cada anúncio antes de publicar e lê o link de novo sozinho.']], ['buskaza', 'Buskaza', 'https://www.buskaza.com.br/cadastrar/anunciantes', ['Crie a conta grátis de corretor na Buskaza. O CRECI é obrigatório.', 'Abra a integração de anúncios, informe o nome do sistema (CedroIpe 360) e cole o link abaixo.', 'Se o site não aceitar o sistema na lista, peça a liberação ao suporte deles.']]];
const SITES = { anuncy: 'Anuncy', buskaza: 'Buskaza', olx: 'Grupo OLX', chavesnamao: 'Chaves na Mão' };
const VER = { empresa: '', filtro: 'todos', busca: '', aberto: null }; // o que a pessoa estava vendo, para não perder ao salvar
const reais = v => Number(v) > 0 ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'sem preço';

async function paraJpg(url) {
  const r = await fetch(url); if (!r.ok) throw Error('A foto não abriu');
  const bmp = await createImageBitmap(await r.blob()), k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.88)); if (!b) throw Error('A foto não converteu'); return b;
}

export async function portais({ db, T, tab, e, button, panel, metric, open, ativa }) {
  panel('Portais de Imóveis').append(e('p', 'Carregando...', 'muted'));
  const { data: D, error } = await db.rpc('ci360_portais_painel', { p_empresa: T });
  if (!ativa()) return;
  document.getElementById('conteudo').replaceChildren(); document.getElementById('indicadores').replaceChildren();
  if (error) { panel('Portais de Imóveis').append(e('p', 'Não foi possível carregar: ' + error.message, 'notice')); return; }
  if (VER.empresa !== T) Object.assign(VER, { empresa: T, filtro: 'todos', busca: '', aberto: null });
  const C = D.config || {}, I = D.itens, recarregar = () => open('portais', tab);
  const campo = (rot, el) => { const l = e('label', rot); l.style.cssText = 'display:grid;gap:4px;margin:8px 0'; el.style.width = '100%'; l.append(el); return l; };
  const entrada = (v, tipo) => { const x = e('input'); x.type = tipo || 'text'; x.value = v ?? ''; if (tipo === 'number') { x.min = 0; x.step = 1; } return x; };
  const prontos = I.filter(x => !x.faltam.length), noAr = prontos.filter(x => x.anuncio?.ligado);
  const saindo = cod => noAr.filter(x => (x.anuncio.portais || []).includes(cod)).length;
  metric('Imóveis', I.length); metric('Com dados completos', prontos.length); metric('Enviados ao portal', noAr.filter(x => (x.anuncio.portais || []).some(q => q === 'gratis' ? Object.keys(D.gratis || {}).length : (q === 'olx' ? C.ativo : C.cnm_ativo) && (C.contratados || []).includes(q))).length); metric('Grátis na OLX', I.filter(x => x.anuncio?.olx_gratis_link).length); metric('Portais ligados', (C.ativo ? 1 : 0) + (C.cnm_ativo ? 1 : 0) + ' de 2');

  if (tab === 'Resultado') {
    const p = panel('Qual anúncio está trazendo gente'), R = D.resultado || [];
    p.append(e('p', 'Visitas: pessoas que abriram o imóvel no nosso site pelo link do anúncio. Contatos: pessoas que chamaram no WhatsApp ou deixaram os dados, já salvas no CRM.'));
    if (!R.length) p.append(e('p', 'Nenhum anúncio trouxe visita ou contato ainda.', 'notice'));
    else {
      const w = e('div'), t = e('table'), h = e('tr'); w.style.overflowX = 'auto'; t.style.width = '100%';
      ['Imóvel', 'Site', 'Código', 'Visitas', 'Contatos'].forEach(v => h.append(e('th', v))); t.append(h);
      R.forEach(r => { const l = e('tr'), pre = { anuncy: 'AN', buskaza: 'BZ' }[r.site]; [r.titulo, SITES[r.site] || r.site, pre ? pre + r.num : '-', pre ? r.cliques : 'não informado', r.contatos].forEach(v => l.append(e('td', String(v)))); t.append(l); });
      w.append(t); p.append(w);
    }
    p.append(e('p', 'O número de buscas e de vezes que o anúncio apareceu fica no painel de cada site. Ligação por voz e e-mail não entram sozinhos no CRM: cadastre à mão.', 'muted'));
    return;
  }

  if (tab === 'Ligação') {
    const p = panel('Dados da empresa nos anúncios');
    p.append(e('p', 'O contrato é feito pela empresa direto com cada portal. Depois de contratar, preencha aqui, ligue o portal e siga os passos dele.'));
    const S = D.sugestao || {}, n = entrada(C.contato_nome ?? S.contato_nome), m = entrada(C.contato_email, 'email'), f = entrada(C.contato_telefone ?? S.contato_telefone, 'tel'), cr = entrada(C.creci ?? S.creci), s = entrada(C.site ?? S.site, 'url'); s.placeholder = 'https://';
    p.append(campo('Nome para contato', n), campo('E-mail que recebe os interessados', m), campo('Telefone', f), campo('CRECI', cr), campo('Site da empresa feito nesta plataforma (opcional)', s));
    const salvar = async extra => { const { error: er } = await db.rpc('ci360_portais_config_salvar', { p_empresa: T, p_dados: { contato_nome: n.value, contato_email: m.value, contato_telefone: f.value, creci: cr.value, site: s.value, ...extra } }); if (er) alert('Não salvou: ' + er.message); else recarregar(); };
    const b = e('div', '', 'actions'); b.append(button('Salvar dados', () => salvar({}))); p.append(b); if (!C.chave && Object.values(S).some(Boolean)) p.append(e('p', 'Já trouxemos o que está no cadastro da empresa. Confira, complete e salve.', 'muted'));
    const link = (q, rot, u) => { const i = entrada(u); i.readOnly = true; i.onfocus = () => i.select(); const a = e('div', '', 'actions'), bt = button('Copiar', async () => { try { await navigator.clipboard.writeText(u); bt.textContent = 'Copiado'; } catch { i.focus(); } }, 'sec'); a.append(bt); q.append(campo(rot, i), a); };
    const quando = v => new Date(v).toLocaleString('pt-BR');
    const portal = (cod, nome, chaveLiga, ligado, leu, vezes, urlAnuncios, passos) => {
      const q = panel(nome), k = (D.contatos || {})[cod];
      q.append(e('p', ligado ? 'Ligado: o link entrega ' + saindo(cod) + ' anúncio(s).' : 'Desligado: nenhum anúncio sai para este portal.', 'notice'));
      const ac = e('div', '', 'actions'); ac.append(ligado ? button('Desligar', () => { if (confirm('Desligar? O portal vai retirar os anúncios na próxima leitura.')) salvar({ [chaveLiga]: false }); }, 'perigo') : button('Ligar', () => { if (confirm('Ligar? Os anúncios marcados passam a sair no link deste portal.')) salvar({ [chaveLiga]: true }); }, 'ok')); q.append(ac);
      const ct = C.contratados || [], lc = e('label', '', 'chk'), kc = e('input'); kc.type = 'checkbox'; kc.checked = ct.includes(cod); kc.onchange = () => { kc.disabled = true; salvar({ contratados: kc.checked ? [...ct, cod] : ct.filter(v => v !== cod) }); }; lc.append(kc, e('span', 'Já contratei este portal e colei o link dos anúncios nele')); q.append(lc);
      if (!ct.includes(cod)) q.append(e('p', 'Sem contrato, nada aparece neste portal, mesmo com ele ligado.', 'muted'));
      if (!C.chave) { q.append(e('p', 'Salve os dados da empresa para gerar os links.', 'muted')); return; }
      link(q, 'Link dos anúncios', urlAnuncios);
      link(q, 'Link para receber os contatos (não divulgue)', BASE + '/functions/v1/ci360-portais/contatos/' + cod + '/' + C.leads_chave);
      const ol = e('ol'); passos.forEach(t => ol.append(e('li', t))); q.append(e('h3', 'Passo a passo'), ol);
      q.append(e('p', leu ? 'Última abertura do link de anúncios: ' + quando(leu) + ' (' + vezes + ' no total).' : 'O link de anúncios ainda não foi aberto.', 'muted'), e('p', k ? k.total + ' contato(s) recebido(s). Último: ' + quando(k.ultimo) + '.' : 'Nenhum contato recebido ainda.', 'muted'));
    };
    const raiz = BASE + '/functions/v1/ci360-portais/' + C.chave;
    for (const [cod, nome, url, passos] of GRATIS) {
      const q = panel(nome + ' (grátis)'), g = (D.gratis || {})[cod], a = e('a', 'Abrir ' + nome); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.style.fontWeight = '600';
      q.append(e('p', saindo('gratis') + ' anúncio(s) prontos neste link.', 'notice')); if (!C.chave) { q.append(e('p', 'Salve os dados da empresa para gerar o link.', 'muted')); continue; }
      const ol = e('ol'); passos.forEach(t => ol.append(e('li', t))); q.append(a, ol); link(q, 'Link dos anúncios', raiz + '/gratis/' + cod + '.xml');
      q.append(e('p', g ? 'Última leitura do link: ' + quando(g.ultima) + ' (' + g.vezes + ' no total).' : 'O site ainda não leu o link.', 'muted'));
    }
    portal('olx', 'ZAP, VivaReal e OLX (Canal Pro)', 'ativo', C.ativo, C.ultima_leitura, C.leituras, raiz + '.xml', ['Contrate o plano com o Grupo OLX. Os portais em que o anúncio aparece dependem do plano.', 'No Canal Pro, abra a integração de anúncios e cole o link dos anúncios.', 'Na aba de contatos (Leads), escolha receber no CRM e cole o link dos contatos.', 'Confira no Canal Pro o relatório da integração. A primeira leitura pode demorar algumas horas.']);
    portal('chavesnamao', 'Chaves na Mão', 'cnm_ativo', C.cnm_ativo, C.cnm_ultima_leitura, C.cnm_leituras, raiz + '/chavesnamao.xml', ['Contrate o plano com o Chaves na Mão.', 'Envie os dois links para atendimento@chavesnamao.com.br, com o CNPJ, o nome da empresa e o e-mail cadastrado.', 'Peça um contato de teste e confira se ele chegou em Clientes.']);
    return;
  }

  const CONTRATO = [...(C.contratados || [])];
  const LIGADO = { olx: !!C.ativo, chavesnamao: !!C.cnm_ativo, gratis: !!C.chave };
  if (Object.keys(D.gratis || {}).length) CONTRATO.push('gratis');
  // O que se resolve no cadastro do imóvel, e não nesta tela
  const NO_CADASTRO = /^(Imóvel não está publicado|Tipo de imóvel|Preço|CEP|Bairro, cidade)/, BLOQUEIO = /^Breve ou futuro/;
  const escolhidos = x => x.anuncio?.ligado && !x.faltam.length ? x.anuncio.portais || [] : [];
  const situacao = x => {
    if (x.faltam.some(f => BLOQUEIO.test(f))) return ['nao', 'Não pode anunciar: lançamento futuro', '#eef1f4', '#51606f'];
    if (x.faltam.length) return ['falta', 'Faltam ' + x.faltam.length + (x.faltam.length > 1 ? ' dados' : ' dado'), '#fff1cf', '#7a5200'];
    const es = escolhidos(x); if (!es.length) return ['pronto', 'Pronto para anunciar', '#dfeafb', '#174a8b'];
    if (!es.some(p => LIGADO[p])) return ['anunciando', 'Escolhido, mas o portal está desligado', '#fff1cf', '#7a5200'];
    return es.some(p => LIGADO[p] && CONTRATO.includes(p)) ? ['anunciando', 'Enviado ao portal', '#d9f2e3', '#14603a'] : ['anunciando', 'Pronto no link, falta ligar no site', '#fff1cf', '#7a5200'];
  };
  const escolher = async (x, ps) => { const { error: er } = await db.rpc('ci360_portais_escolher', { p_empresa: T, p_imovel: x.id, p_portais: ps }); if (er) alert('Não mudou: ' + er.message); recarregar(); };

  function linha(x) {
    const [cod, txt, fundo, cor] = situacao(x), d = e('div', '', 'panel'), topo = e('div'), nome = e('div'), selo = e('span', txt), ac = e('div', '', 'actions'), es = escolhidos(x);
    topo.style.cssText = 'display:flex;gap:10px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap';
    selo.style.cssText = 'padding:5px 11px;border-radius:99px;font-size:13px;font-weight:600;background:' + fundo + ';color:' + cor;
    ac.style.alignItems = 'center';
    nome.append(e('b', x.titulo), e('div', [reais(x.preco), x.bairro, x.construtora].filter(Boolean).join(' · '), 'muted')); topo.append(nome, selo); d.append(topo, ac);
    const naOlx = x.anuncio?.olx_gratis_link; if (naOlx) { const l = e('a', 'Ver anúncio grátis na OLX'); l.href = naOlx; l.target = '_blank'; l.rel = 'noopener'; l.style.cssText = 'display:inline-block;margin-top:8px;font-weight:600'; topo.after(l); }
    if (cod === 'pronto' || cod === 'anunciando') {
      ac.append(e('span', 'Enviar para:'));
      for (const [p, n] of PORTAIS) { const l = e('label', '', 'chk'), c = e('input'); c.type = 'checkbox'; c.checked = es.includes(p); c.onchange = () => { c.disabled = true; escolher(x, PORTAIS.map(q => q[0]).filter(q => q === p ? c.checked : es.includes(q))); }; l.append(c, e('span', n + (LIGADO[p] ? '' : ' (desligado)'))); ac.append(l); }
      if (es.length) ac.append(button('Parar envio', () => { if (confirm('Parar de enviar ' + x.titulo + '? O portal contratado retira na próxima leitura.')) escolher(x, []); }, 'perigo'));
      else ac.append(button('Enviar aos portais', () => { const on = PORTAIS.map(q => q[0]).filter(q => LIGADO[q]); if (on.length) escolher(x, on); else if (confirm('Nenhum portal está ligado. Abrir a aba Ligação para ligar?')) open('portais', 'Ligação'); }, 'ok'));
    }
    if (cod === 'pronto' || cod === 'anunciando') { const g = e('div'); g.hidden = true; ac.append(button('Anúncio grátis na OLX', () => { if (!g.dataset.ok) { g.dataset.ok = 1; olxGratis(x, g); } g.hidden = !g.hidden; }, 'sec')); d.append(g); }
    if (cod !== 'nao') { const b = button(cod === 'falta' ? 'Completar dados' : 'Editar', () => { if (f.hidden && !f.dataset.ok) { f.dataset.ok = 1; montar(x, f); } f.hidden = !f.hidden; VER.aberto = f.hidden ? null : x.id; }, cod === 'falta' ? '' : 'sec'); ac.append(b); }
    const f = e('div'); f.hidden = true; d.append(f);
    if (VER.aberto === x.id && cod !== 'nao') { f.dataset.ok = 1; f.hidden = false; montar(x, f); }
    return d;
  }

  // Anúncio grátis: a OLX não deixa outro sistema publicar sem plano. A Central entrega tudo pronto e a pessoa publica na conta dela.
  function olxGratis(x, d) {
    const a = x.anuncio, empresa = (D.sugestao || {}).contato_nome || C.contato_nome || '';
    const texto = a.descricao + '\n\n' + [a.enquadramento && a.enquadramento !== 'Livre' ? 'Unidade enquadrada como ' + a.enquadramento + ', sujeita às regras do programa.' : '', a.registro_incorporacao ? 'Registro de incorporação: ' + a.registro_incorporacao + '.' : '', 'Preço e disponibilidade sujeitos a confirmação. Imagens ilustrativas.', empresa + (C.creci ? ' - CRECI ' + C.creci : '') + '.'].filter(Boolean).join('\n');
    d.className = 'notice'; d.style.marginTop = '12px';
    d.append(e('h3', 'Anúncio grátis na OLX'), e('p', 'A OLX permite 1 imóvel grátis a cada 90 dias por conta. Apagar o anúncio não devolve a vaga.'));
    const linhaCopia = (rot, v, alto) => { const el = alto ? e('textarea') : entrada(v); if (alto) { el.value = v; el.rows = 6; } el.readOnly = true; const b = button('Copiar', async () => { try { await navigator.clipboard.writeText(v); b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 1500); } catch { el.focus(); el.select(); } }, 'sec'), c = e('div', '', 'actions'); c.style.marginTop = '0'; c.append(b); d.append(campo(rot, el), c); };
    d.append(e('h3', '1. Baixe as fotos'));
    const bf = button('Baixar ' + a.fotos.length + ' fotos', async () => {
      bf.disabled = true;
      try { for (const [n, f] of a.fotos.entries()) { bf.textContent = 'Baixando ' + (n + 1) + ' de ' + a.fotos.length; const r = await fetch(PUB + f); if (!r.ok) throw Error(); const u = URL.createObjectURL(await r.blob()), l = e('a'); l.href = u; l.download = String(n + 1).padStart(2, '0') + '-' + x.titulo.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() + '.jpg'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); await new Promise(ok => setTimeout(ok, 350)); } bf.textContent = 'Fotos baixadas'; }
      catch { bf.textContent = 'Tentar baixar de novo'; } bf.disabled = false;
    }), af = e('div', '', 'actions'); af.append(bf); d.append(af);
    const ab = e('a', 'Abrir a OLX'); ab.href = 'https://www2.olx.com.br/desapega'; ab.target = '_blank'; ab.rel = 'noopener'; ab.style.fontWeight = '600';
    d.append(e('h3', '2. Abra a OLX e copie os dados'), e('p', 'Entre na sua conta, clique em Começar meu anúncio e escolha Imóveis.'), ab);
    linhaCopia('Título', a.titulo.slice(0, 90)); linhaCopia('Descrição', texto, true); linhaCopia('Preço', String(Math.floor(x.preco)));
    const cep = String(x.cep || ''); linhaCopia('CEP', cep);
    d.append(e('p', [a.area + ' m²', a.quartos + ' quarto(s)', a.banheiros + ' banheiro(s)', a.vagas == null ? 'vagas: não informado' : a.vagas + ' vaga(s)'].join(' · ')));
    d.append(e('h3', '3. Publique e cole aqui o link do anúncio'));
    const li = entrada(a.olx_gratis_link, 'url'); li.placeholder = 'https://sp.olx.com.br/...';
    const gravar = async v => { const { error: er } = await db.rpc('ci360_portais_olx_gratis', { p_empresa: T, p_imovel: x.id, p_link: v }); if (er) alert('Não salvou: ' + er.message); else recarregar(); };
    const al = e('div', '', 'actions'); al.append(button('Salvar link', () => { if (!li.value.trim()) { alert('Cole o link do anúncio na OLX.'); return; } gravar(li.value); }, 'ok')); if (a.olx_gratis_link) al.append(button('O anúncio saiu do ar', () => { if (confirm('Tirar o link da Central?')) gravar(''); }, 'sec'));
    d.append(campo('Link do anúncio na OLX', li), al);
  }

  function montar(x, d) {
    const a = x.anuncio || {}, cad = x.faltam.filter(f => NO_CADASTRO.test(f)), falta = r => x.faltam.some(f => f.startsWith(r));
    if (cad.length) { const n = e('div', '', 'notice'); n.style.marginTop = '12px'; n.append(e('span', 'Corrija no cadastro do imóvel: ' + cad.join('; ') + '. '), button('Abrir cadastro de imóveis', () => open('imoveis', 'Catálogo'), 'sec')); d.append(n); }
    const ti = entrada(a.titulo ?? ('Apartamento em ' + x.bairro + ' - ' + x.titulo).slice(0, 100)), de = e('textarea'); ti.maxLength = 100; de.rows = 5; de.maxLength = 2500; de.value = a.descricao ?? x.descricao ?? '';
    const ar = entrada(a.area ?? (x.area_min ? Math.floor(x.area_min) : ''), 'number'), qu = entrada(a.quartos ?? x.quartos, 'number'), ba = entrada(a.banheiros, 'number'), va = entrada(a.vagas, 'number');
    const en = e('select'); TIPOS.forEach(([v, n]) => { const o = e('option', n); o.value = v; o.selected = v === (a.enquadramento || ''); en.append(o); });
    const ri = entrada(a.registro_incorporacao), au = entrada(a.autorizacao); au.placeholder = 'Ex.: e-mail da construtora de 28/12/2026';
    const c = (rot, el, chave) => { const l = campo(rot + (chave && falta(chave) ? ' (falta)' : ''), el); if (chave && falta(chave)) el.style.cssText += ';border:2px solid #d99000;background:#fffaf0'; return l; };
    const gd = e('div'); gd.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0 14px';
    gd.append(c('Área útil (m²)', ar, 'Área útil'), c('Quartos', qu, 'Quartos'), c('Banheiros', ba, 'Banheiros'), c('Vagas (vazio se não souber)', va), c('Tipo da unidade', en, 'Tipo da unidade'), c('Registro de incorporação', ri, 'Número do registro'));
    d.append(e('h3', '1. Dados da unidade'), e('p', 'Informe os dados da unidade que custa ' + reais(x.preco) + '. O preço vem do cadastro. Os campos em amarelo ainda não foram salvos.', 'muted'), c('Título', ti, 'Título'), c('Descrição', de, 'Descrição'), gd, c('Quem autorizou anunciar e usar as fotos (opcional, guarde o comprovante)', au, 'Autorização'));

    const h = e('h3'), gr = e('div'); gr.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px';
    let sel = (a.fotos || []).map(f => ({ pronta: f, url: PUB + f }));
    const conta = () => { h.textContent = '2. Fotos: ' + sel.length + ' marcada(s)' + (sel.length < 5 ? ', marque pelo menos 5' : ''); };
    const cartao = (it, alt) => { const l = e('label'), k = e('input'), im = e('img'); k.type = 'checkbox'; k.style.width = 'auto'; k.checked = sel.includes(it); im.src = it.url; im.alt = alt; im.loading = 'lazy'; im.style.cssText = 'width:100%;height:95px;object-fit:cover;border-radius:6px;display:block'; k.onchange = () => { if (k.checked) sel.push(it); else sel = sel.filter(z => z !== it); conta(); }; l.append(im, k, ' ' + alt); gr.append(l); };
    sel.slice().forEach((it, n) => cartao(it, 'Foto ' + (n + 1))); conta();
    const mais = button('Trocar ou adicionar fotos', async () => {
      mais.disabled = true; mais.textContent = 'Abrindo fotos...';
      try { const r = await fetch('/api/catalogo?id=' + x.id, { cache: 'no-store' }); if (!r.ok) throw Error(); const j = await r.json(), ms = (j[0]?.midias || []).filter(m => m.tipo === 'imagem'); if (!ms.length) gr.append(e('p', 'Este imóvel não tem fotos no catálogo.', 'notice')); ms.forEach(m => cartao({ url: m.url }, [m.categoria, m.descricao].filter(Boolean).join(': ').slice(0, 60))); mais.remove(); }
      catch { mais.disabled = false; mais.textContent = 'Tentar abrir as fotos de novo'; }
    }, 'sec');
    d.append(h, e('p', 'A primeira marcada vira a capa.', 'muted'), gr, mais); if (!sel.length) mais.click();

    const antes = escolhidos(x), onde = e('div', '', 'actions'), cx = PORTAIS.map(([p, n]) => { const l = e('label', '', 'chk'), k = e('input'); k.type = 'checkbox'; k.checked = antes.length ? antes.includes(p) : LIGADO[p]; l.append(k, e('span', n + (LIGADO[p] ? '' : ' (desligado)'))); onde.append(l); return [p, k]; });
    d.append(e('h3', '3. Para onde enviar'), onde);
    const est = e('p', '', 'muted'); est.setAttribute('role', 'status');
    const salvar = async anunciar => {
      const ps = anunciar ? cx.filter(q => q[1].checked).map(q => q[0]) : antes;
      if (anunciar && !ps.length) { alert('Marque pelo menos um portal em "Para onde enviar".'); return; }
      bs.forEach(b => { b.disabled = true; });
      try {
        const fotos = [];
        for (const [n, it] of sel.entries()) {
          if (!it.pronta) { est.textContent = 'Preparando foto ' + (n + 1) + ' de ' + sel.length + '...'; const k = T + '/' + x.id + '/' + crypto.randomUUID() + '.jpg'; const { error: er } = await db.storage.from('ci360-portais').upload(k, await paraJpg(it.url), { contentType: 'image/jpeg' }); if (er) throw er; it.pronta = k; }
          fotos.push(it.pronta);
        }
        est.textContent = 'Salvando...';
        const r = await db.rpc('ci360_portais_salvar', { p_empresa: T, p_imovel: x.id, p_dados: { titulo: ti.value, descricao: de.value, area: ar.value, quartos: qu.value, banheiros: ba.value, vagas: va.value, enquadramento: en.value, registro_incorporacao: ri.value, autorizacao: au.value, fotos, ligado: false } });
        if (r.error) throw r.error;
        const f = r.data?.faltam || [];
        if (f.length) { if (anunciar || antes.length) alert('Os dados foram salvos, mas o imóvel não foi enviado aos portais. Ainda falta: ' + f.join('; ') + '.'); }
        else { if (ps.length) { const q = await db.rpc('ci360_portais_escolher', { p_empresa: T, p_imovel: x.id, p_portais: ps }); if (q.error) throw q.error; } VER.aberto = null; }
        recarregar();
      } catch (er) { est.textContent = ''; alert('Não salvou: ' + er.message); bs.forEach(b => { b.disabled = false; }); }
    };
    const bs = [button('Salvar e enviar aos portais', () => salvar(true), 'ok'), button('Só salvar', () => salvar(false), 'sec')], b = e('div', '', 'actions'); b.append(...bs); d.append(b, est);
  }

  const p = panel('Escolha os imóveis para anunciar');
  p.append(e('p', 'Com plano no portal: clique em Enviar aos portais e o anúncio vai sozinho. Sem plano: use Anúncio grátis na OLX, com tudo pronto para copiar. Se faltar algum dado, clique em Completar dados.'));
  if (!C.ativo && !C.cnm_ativo) { const n = e('div', '', 'notice'); n.append(e('span', 'Nenhum portal está ligado. '), button('Ligar um portal', () => open('portais', 'Ligação'))); p.append(n); }
  const fi = e('div', '', 'actions'), bu = entrada(VER.busca), host = e('div'); bu.type = 'search'; bu.placeholder = 'Buscar imóvel, bairro ou construtora'; bu.setAttribute('aria-label', 'Buscar'); bu.style.cssText = 'width:100%;margin-top:12px'; p.append(fi, bu, host);
  const des = () => {
    const q = (VER.busca = bu.value).toLowerCase().trim(), da = I.filter(x => !q || [x.titulo, x.bairro, x.construtora].join(' ').toLowerCase().includes(q)), v = da.filter(x => VER.filtro === 'todos' || situacao(x)[0] === VER.filtro);
    fi.replaceChildren(...[['todos', 'Todos'], ['pronto', 'Prontos'], ['anunciando', 'Escolhidos'], ['falta', 'Falta completar'], ['nao', 'Não pode anunciar']].map(([k, n]) => { const b = button(n + ' (' + da.filter(x => k === 'todos' || situacao(x)[0] === k).length + ')', () => { VER.filtro = k; des(); }, VER.filtro === k ? '' : 'sec'); b.setAttribute('aria-pressed', VER.filtro === k); return b; }));
    host.replaceChildren(...v.map(linha)); if (!v.length) host.append(e('p', 'Nenhum imóvel aqui.', 'muted'));
  };
  bu.oninput = des; des();
}
