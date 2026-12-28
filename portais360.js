// V255: Portais de Imóveis para todas as empresas. Grupo OLX (ZAP, VivaReal, OLX) e Chaves na Mão: anúncios saem por link e contatos entram no CRM.
const BASE = 'https://wrumtnnumqnchbrjagil.supabase.co';
const PUB = BASE + '/storage/v1/object/public/ci360-portais/';
const TIPOS = [['', 'Escolha'], ['HIS-1', 'HIS-1'], ['HIS-2', 'HIS-2'], ['HMP', 'HMP'], ['R2V', 'R2V'], ['Livre', 'Livre, sem enquadramento']];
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
  const C = D.config || {}, I = D.itens, recarregar = () => open('portais', tab);
  const campo = (rot, el) => { const l = e('label', rot); l.style.cssText = 'display:grid;gap:4px;margin:8px 0'; el.style.width = '100%'; l.append(el); return l; };
  const entrada = (v, tipo) => { const x = e('input'); x.type = tipo || 'text'; x.value = v ?? ''; if (tipo === 'number') { x.min = 0; x.step = 1; } return x; };
  const prontos = I.filter(x => !x.faltam.length), noAr = prontos.filter(x => x.anuncio?.ligado);
  metric('Imóveis', I.length); metric('Completos', prontos.length); metric('Saindo nos portais', C.ativo || C.cnm_ativo ? noAr.length : 0); metric('Portais ligados', (C.ativo ? 1 : 0) + (C.cnm_ativo ? 1 : 0) + ' de 2');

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
      q.append(e('p', ligado ? 'Ligado: o link entrega ' + noAr.length + ' anúncio(s).' : 'Desligado: nenhum anúncio sai para este portal.', 'notice'));
      const ac = e('div', '', 'actions'); ac.append(ligado ? button('Desligar', () => { if (confirm('Desligar? O portal vai retirar os anúncios na próxima leitura.')) salvar({ [chaveLiga]: false }); }, 'perigo') : button('Ligar', () => { if (confirm('Ligar? Os anúncios marcados passam a sair no link deste portal.')) salvar({ [chaveLiga]: true }); }, 'ok')); q.append(ac);
      if (!C.chave) { q.append(e('p', 'Salve os dados da empresa para gerar os links.', 'muted')); return; }
      link(q, 'Link dos anúncios', urlAnuncios);
      link(q, 'Link para receber os contatos (não divulgue)', BASE + '/functions/v1/ci360-portais/contatos/' + cod + '/' + C.leads_chave);
      const ol = e('ol'); passos.forEach(t => ol.append(e('li', t))); q.append(e('h3', 'Passo a passo'), ol);
      q.append(e('p', leu ? 'Última abertura do link de anúncios: ' + quando(leu) + ' (' + vezes + ' no total).' : 'O link de anúncios ainda não foi aberto.', 'muted'), e('p', k ? k.total + ' contato(s) recebido(s). Último: ' + quando(k.ultimo) + '.' : 'Nenhum contato recebido ainda.', 'muted'));
    };
    const raiz = BASE + '/functions/v1/ci360-portais/' + C.chave;
    portal('olx', 'ZAP, VivaReal e OLX (Canal Pro)', 'ativo', C.ativo, C.ultima_leitura, C.leituras, raiz + '.xml', ['Contrate o plano com o Grupo OLX. Os portais em que o anúncio aparece dependem do plano.', 'No Canal Pro, abra a integração de anúncios e cole o link dos anúncios.', 'Na aba de contatos (Leads), escolha receber no CRM e cole o link dos contatos.', 'Confira no Canal Pro o relatório da integração. A primeira leitura pode demorar algumas horas.']);
    portal('chavesnamao', 'Chaves na Mão', 'cnm_ativo', C.cnm_ativo, C.cnm_ultima_leitura, C.cnm_leituras, raiz + '/chavesnamao.xml', ['Contrate o plano com o Chaves na Mão.', 'Envie os dois links para atendimento@chavesnamao.com.br, com o CNPJ, o nome da empresa e o e-mail cadastrado.', 'Peça um contato de teste e confira se ele chegou em Clientes.']);
    return;
  }

  function ficha(x) {
    const a = x.anuncio || {}, d = e('details', '', 'panel');
    d.append(e('summary', (a.ligado && !x.faltam.length ? 'Marcado para anunciar' : x.faltam.length ? 'Faltam ' + x.faltam.length : 'Completo') + ' · ' + x.titulo + ' · ' + reais(x.preco)));
    d.addEventListener('toggle', () => { if (d.open && !d.dataset.ok) { d.dataset.ok = 1; montar(); } });
    function montar() {
      d.append(e('p', [x.construtora, x.status, x.bairro, x.cidade, x.cep].filter(Boolean).join(' · ')));
      if (x.faltam.length) d.append(e('p', 'Falta: ' + x.faltam.join('; ') + '.', 'notice'));
      const ti = entrada(a.titulo ?? ('Apartamento em ' + x.bairro + ' - ' + x.titulo).slice(0, 100)), de = e('textarea'); ti.maxLength = 100; de.rows = 5; de.maxLength = 2500; de.value = a.descricao ?? x.descricao ?? '';
      const ar = entrada(a.area ?? (x.area_min ? Math.floor(x.area_min) : ''), 'number'), qu = entrada(a.quartos ?? x.quartos, 'number'), ba = entrada(a.banheiros, 'number'), va = entrada(a.vagas, 'number');
      const en = e('select'); TIPOS.forEach(([v, n]) => { const o = e('option', n); o.value = v; o.selected = v === (a.enquadramento || ''); en.append(o); });
      const ri = entrada(a.registro_incorporacao), au = entrada(a.autorizacao); au.placeholder = 'Ex.: e-mail da construtora de 28/12/2026';
      const li = e('input'); li.type = 'checkbox'; li.checked = !!a.ligado; const ll = e('label'); ll.append(li, ' Anunciar nos portais ligados');
      d.append(e('p', 'Preencha os dados da unidade que custa ' + reais(x.preco) + '. O preço vem do cadastro e atualiza sozinho.', 'muted'));
      d.append(campo('Título', ti), campo('Descrição', de), campo('Área útil dessa unidade (m²)', ar), campo('Quartos', qu), campo('Banheiros', ba), campo('Vagas (deixe vazio se não souber)', va), campo('Tipo da unidade', en), campo('Registro de incorporação', ri), campo('Autorização para anunciar e usar as fotos', au));
      const h = e('h3', 'Fotos'), aj = e('p', 'Marque pelo menos 5. A primeira marcada vira a capa.', 'muted'), gr = e('div'); gr.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px'; d.append(h, aj, gr);
      let sel = (a.fotos || []).map(f => ({ pronta: f, url: PUB + f }));
      const conta = () => { h.textContent = 'Fotos (' + sel.length + ' marcadas)'; };
      const cartao = (it, alt) => { const l = e('label'), c = e('input'), im = e('img'); c.type = 'checkbox'; c.checked = sel.includes(it); im.src = it.url; im.alt = alt; im.loading = 'lazy'; im.style.cssText = 'width:100%;height:95px;object-fit:cover;border-radius:6px;display:block'; c.onchange = () => { if (c.checked) sel.push(it); else sel = sel.filter(z => z !== it); conta(); }; l.append(im, c, ' ' + alt); gr.append(l); };
      sel.slice().forEach((it, n) => cartao(it, 'Já preparada ' + (n + 1))); conta();
      const mais = button(sel.length ? 'Trocar ou adicionar fotos' : 'Ver fotos do imóvel', async () => {
        mais.disabled = true;
        try { const r = await fetch('/api/catalogo?id=' + x.id, { cache: 'no-store' }); if (!r.ok) throw Error(); const j = await r.json(), ms = (j[0]?.midias || []).filter(m => m.tipo === 'imagem'); if (!ms.length) gr.append(e('p', 'Este imóvel não tem fotos no catálogo.', 'notice')); ms.forEach(m => cartao({ url: m.url }, [m.categoria, m.descricao].filter(Boolean).join(': ').slice(0, 60))); mais.remove(); }
        catch { mais.disabled = false; alert('Não foi possível abrir as fotos. Tente de novo.'); }
      }, 'sec');
      const est = e('p', '', 'muted'), sv = button('Salvar anúncio', async () => {
        sv.disabled = true;
        try {
          const fotos = [];
          for (const [n, it] of sel.entries()) {
            if (!it.pronta) { est.textContent = 'Preparando foto ' + (n + 1) + ' de ' + sel.length + '...'; const c = T + '/' + x.id + '/' + crypto.randomUUID() + '.jpg'; const { error: er } = await db.storage.from('ci360-portais').upload(c, await paraJpg(it.url), { contentType: 'image/jpeg' }); if (er) throw er; it.pronta = c; }
            fotos.push(it.pronta);
          }
          est.textContent = 'Salvando...';
          const { error: er } = await db.rpc('ci360_portais_salvar', { p_empresa: T, p_imovel: x.id, p_dados: { titulo: ti.value, descricao: de.value, area: ar.value, quartos: qu.value, banheiros: ba.value, vagas: va.value, enquadramento: en.value, registro_incorporacao: ri.value, autorizacao: au.value, fotos, ligado: li.checked } });
          if (er) throw er; recarregar();
        } catch (er) { est.textContent = ''; alert('Não salvou: ' + er.message); sv.disabled = false; }
      }, 'ok');
      const b = e('div', '', 'actions'); b.append(mais, sv); d.append(ll, b, est);
    }
    return d;
  }
  const p = panel('Anúncios para os portais'); p.append(e('p', 'O sistema só entrega ao portal o imóvel completo e marcado. O portal lê o link sozinho e atualiza preço e retirada.'));
  const bu = entrada(''), host = e('div'); bu.placeholder = 'Buscar imóvel, bairro ou construtora'; bu.setAttribute('aria-label', 'Buscar'); p.append(bu, host);
  const des = () => { const q = bu.value.toLowerCase().trim(), v = I.filter(x => !q || [x.titulo, x.bairro, x.construtora].join(' ').toLowerCase().includes(q)); host.replaceChildren(...v.map(ficha)); if (!v.length) host.append(e('p', 'Nenhum imóvel encontrado.', 'muted')); };
  bu.oninput = des; des();
}
