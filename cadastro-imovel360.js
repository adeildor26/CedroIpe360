// V312: cadastrar imóvel à mão, com fotos. Salva como rascunho ou já publica no site.
const AMB = [['01', 'Fachada'], ['03', 'Sala'], ['04', 'Cozinha'], ['05', 'Quartos'], ['06', 'Banheiros'], ['07', 'Área de serviço'], ['08', 'Varanda'], ['02', 'Área de lazer'], ['09', 'Vista'], ['10', 'Planta'], ['11', 'Localização'], ['12', 'Outra']];
async function leve(f) {
  const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('foto inválida')), 'image/jpeg', .8)); } finally { URL.revokeObjectURL(u); }
}
export function cadastroImovel({ db, T, e, button, panel, open }) {
  const p = panel('Cadastrar imóvel'), css = e('style'), form = e('form'), C = {}, fotos = []; let maxF = 20;
  css.textContent = '.cim-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:14px;margin:10px 0 18px}.cim-g label{display:grid;gap:5px;font-weight:600}.cim-g .todo{grid-column:1/-1}.cim-f{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:12px 0}.cim-f div{border:1px solid #dbe3ea;border-radius:10px;padding:8px;display:grid;gap:6px}.cim-f img{width:100%;height:105px;object-fit:cover;border-radius:7px}.cim-f button{margin:0}';
  p.append(css, e('p', 'Preencha os dados e coloque as fotos. Os campos com * são obrigatórios. Para lançamento de construtora, use Importar da construtora: ele traz dados e fotos sozinho.', 'muted'), button('Importar da construtora', () => open('imoveis', 'Importar'), 'sec'));
  const g = () => { const d = e('div', '', 'cim-g'); form.append(d); return d; };
  const campo = (h, k, rot, el, extra = {}) => { const l = e('label', rot); Object.assign(el, extra); l.append(el); if (el.tagName === 'TEXTAREA') l.className = 'todo'; h.append(l); C[k] = el; return el; };
  const inp = tipo => { const i = e('input'); i.type = tipo || 'text'; return i; }, num = (min, max, step = 1) => { const i = inp('number'); i.min = min; i.max = max; i.step = step; i.inputMode = 'decimal'; return i; };
  form.append(e('h3', '1. Dados do imóvel')); let h = g();
  campo(h, 'titulo', 'Nome do imóvel *', inp(), { required: true, minLength: 3, maxLength: 140, placeholder: 'Ex.: Apartamento 2 quartos perto do metrô' });
  const tipo = e('select'); for (const t of ['Apartamento', 'Apartamento na planta', 'Casa', 'Sobrado', 'Terreno', 'Comercial']) tipo.add(new Option(t, t)); campo(h, 'tipo', 'Tipo *', tipo);
  campo(h, 'preco', 'Preço de venda (R$)', num(1000, 999999999, .01), { placeholder: 'Ex.: 250000' });
  campo(h, 'area', 'Área (m²)', num(5, 1000000, .01)); campo(h, 'quartos', 'Quartos', num(0, 30)); campo(h, 'banheiros', 'Banheiros', num(0, 30)); campo(h, 'vagas', 'Vagas', num(0, 50));
  campo(h, 'construtora', 'Construtora, se for novo', inp(), { maxLength: 100 });
  form.append(e('h3', '2. Onde fica')); h = g();
  campo(h, 'bairro', 'Bairro *', inp(), { required: true, maxLength: 100 }); campo(h, 'cidade', 'Cidade *', inp(), { required: true, maxLength: 100, value: 'São Paulo' }); campo(h, 'uf', 'Estado *', inp(), { required: true, maxLength: 2, pattern: '[A-Za-z]{2}', value: 'SP' }); campo(h, 'cep', 'CEP', inp(), { maxLength: 9, inputMode: 'numeric' }); campo(h, 'endereco', 'Endereço', inp(), { maxLength: 200 });
  form.append(e('h3', '3. Descrição')); h = g(); campo(h, 'descricao', 'O que o imóvel tem de bom', e('textarea'), { rows: 4, maxLength: 2000, placeholder: 'Este texto aparece no site. Não coloque nome nem telefone do proprietário.' });
  const dicaF = e('p', 'A primeira foto é a capa. Use só fotos deste imóvel.', 'muted'), plano = e('p', '', 'notice'); plano.hidden = true; p.append(plano);
  db.rpc('ci360_minha_licenca', { p_empresa: T }).then(({ data: L }) => { if (!L) return; maxF = L.fotos; dicaF.textContent = 'Até ' + maxF + ' fotos. A primeira é a capa. Use só fotos deste imóvel.'; if (L.imoveis_limite == null) return; const cheio = L.imoveis >= L.imoveis_limite; plano.textContent = cheio ? 'Sua empresa chegou ao limite de ' + L.imoveis_limite + ' imóveis do pacote. Exclua um imóvel antigo ou peça um tamanho maior.' : 'Sua empresa usa ' + L.imoveis + ' de ' + L.imoveis_limite + ' imóveis do pacote.'; plano.hidden = false; if (cheio && !id) b1.disabled = b2.disabled = true; }, () => {});
  form.append(e('h3', '4. Fotos'), dicaF);
  const arq = inp('file'), grade = e('div', '', 'cim-f'); arq.accept = 'image/jpeg,image/png,image/webp'; arq.multiple = true; arq.setAttribute('aria-label', 'Escolher fotos'); form.append(arq, grade);
  const desenha = () => { grade.replaceChildren(...fotos.map((f, n) => { const d = e('div'), i = e('img'), s = e('select'); i.src = f.url; i.alt = 'Foto ' + (n + 1); for (const [v, t] of AMB) s.add(new Option(t, v)); s.value = f.amb; s.setAttribute('aria-label', 'Ambiente da foto ' + (n + 1)); s.onchange = () => { f.amb = s.value; }; d.append(i, s); if (n) d.append(button('Usar como capa', () => { fotos.splice(n, 1); fotos.unshift(f); desenha(); }, 'sec')); else d.append(e('b', 'Capa')); if (!f.caminho) d.append(button('Tirar', () => { URL.revokeObjectURL(f.url); fotos.splice(fotos.indexOf(f), 1); desenha(); }, 'sec')); return d; })); };
  arq.onchange = () => { for (const f of arq.files) if (fotos.length < maxF && /^image\/(jpeg|png|webp)$/.test(f.type)) fotos.push({ f, url: URL.createObjectURL(f), amb: fotos.length ? '12' : '01' }); arq.value = ''; desenha(); };
  const est = e('p'), ac = e('div', '', 'actions'), b1 = button('Salvar e publicar no site', () => enviar(true), 'ok'), b2 = button('Salvar como rascunho', () => enviar(false), 'sec'); est.setAttribute('role', 'status'); ac.append(b1, b2); form.append(ac, est); p.append(form); form.onsubmit = ev => ev.preventDefault();
  let id = null;
  async function enviar(pub) {
    if (!form.reportValidity()) return; if (pub && !fotos.length) { est.textContent = 'Coloque pelo menos uma foto para publicar, ou salve como rascunho.'; return; }
    b1.disabled = b2.disabled = true;
    try {
      if (!id) { est.textContent = 'Salvando os dados...'; const r = await db.rpc('ci360_imovel_cadastrar', { p_empresa: T, p_dados: Object.fromEntries(Object.entries(C).map(([k, el]) => [k, el.value.trim()])) }); if (r.error) throw r.error; id = r.data; for (const k in C) C[k].disabled = true; }
      for (const [n, f] of fotos.entries()) if (!f.caminho) { est.textContent = 'Enviando foto ' + (n + 1) + ' de ' + fotos.length + '...'; const k = 'wa/' + T + '/' + id + '/' + f.amb + '-' + crypto.randomUUID() + '.jpg', r = await db.storage.from('imoveis').upload(k, await leve(f.f), { contentType: 'image/jpeg', cacheControl: '31536000' }); if (r.error) throw r.error; f.caminho = k; }
      est.textContent = 'Finalizando...'; const r = await db.rpc('ci360_imovel_fotos', { p_empresa: T, p_imovel: id, p_caminhos: fotos.map(f => f.caminho), p_publicar: pub }); if (r.error) throw r.error;
      const ok = e('div', '', 'notice'), a = e('div', '', 'actions'); ok.setAttribute('role', 'status'); ok.append(e('b', r.data.publicado ? 'Imóvel publicado no site!' : 'Imóvel salvo como rascunho.'), e('p', C.titulo.value + ' · ' + r.data.fotos + (r.data.fotos === 1 ? ' foto' : ' fotos')));
      a.append(button('Cadastrar outro', () => open('imoveis', 'Cadastrar imóvel'), 'ok'), button('Ver meus imóveis', () => open('imoveis', 'Catálogo'), 'sec')); ok.append(a); form.replaceWith(ok); ok.scrollIntoView({ block: 'center' });
    } catch (er) { est.textContent = 'Não foi possível concluir: ' + (er.message || er) + (id ? ' Os dados já foram salvos: clique de novo para continuar.' : ''); b1.disabled = b2.disabled = false; }
  }
}
