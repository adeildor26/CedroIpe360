// V254: Portais de Imóveis (ZAP, VivaReal, OLX e outros). Prepara o arquivo VRSync; nada sai enquanto a ligação estiver desligada.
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
  metric('Imóveis', I.length); metric('Completos', prontos.length); metric('No arquivo', C.ativo ? noAr.length : 0); metric('Ligação', C.ativo ? 'Ligada' : 'Desligada');

  if (tab === 'Ligação') {
    const p = panel('Ligação com os portais');
    p.append(e('p', C.ativo ? 'Ligada: o link abaixo entrega ' + noAr.length + ' anúncio(s).' : 'Desligada: o link existe, mas entrega uma lista vazia.', 'notice'));
    const n = entrada(C.contato_nome), m = entrada(C.contato_email, 'email'), f = entrada(C.contato_telefone, 'tel'), cr = entrada(C.creci), s = entrada(C.site, 'url');
    p.append(campo('Nome para contato', n), campo('E-mail que recebe os interessados', m), campo('Telefone', f), campo('CRECI', cr), campo('Site', s));
    const salvar = async extra => { const { error: er } = await db.rpc('ci360_portais_config_salvar', { p_empresa: T, p_dados: { contato_nome: n.value, contato_email: m.value, contato_telefone: f.value, creci: cr.value, site: s.value, ...extra } }); if (er) alert('Não salvou: ' + er.message); else recarregar(); };
    const b = e('div', '', 'actions'); b.append(button('Salvar', () => salvar({})), C.ativo ? button('Desligar', () => { if (confirm('Desligar? Os portais vão retirar os anúncios na próxima leitura.')) salvar({ ativo: false }); }, 'perigo') : button('Ligar', () => { if (confirm('Ligar? Quem tiver o link passa a receber os anúncios marcados.')) salvar({ ativo: true }); }, 'ok')); p.append(b);
    if (C.chave) {
      const u = BASE + '/functions/v1/ci360-portais/' + C.chave + '.xml', q = panel('Link para informar no portal'), i = entrada(u); i.readOnly = true;
      q.append(campo('Copie e cole no portal contratado', i)); const a = e('div', '', 'actions'); a.append(button('Copiar link', () => navigator.clipboard.writeText(u))); q.append(a);
      q.append(e('p', C.ultima_leitura ? 'Última leitura: ' + new Date(C.ultima_leitura).toLocaleString('pt-BR') + ' (' + C.leituras + ' no total).' : 'Nenhum portal leu este link ainda.', 'muted'));
    }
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
      const li = e('input'); li.type = 'checkbox'; li.checked = !!a.ligado; const ll = e('label'); ll.append(li, ' Anunciar quando a ligação estiver ligada');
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
