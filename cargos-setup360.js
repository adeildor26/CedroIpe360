// V319: padrão de acesso por cargo. Começa no básico; o ADM da empresa libera mais ou menos. Vale para todos do cargo.
import { secao } from './setup-ui360.js?v=1';
export function cargosSetup({ db, e, button, host, aviso, empresa, nomeEmpresa, cargos, clientes, centrais, nomeArea, basico, atual, mods, pode, aoSalvar }) {
  const css = e('style'); css.textContent = '.cg-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr));gap:14px;margin:12px 0}.cg-g fieldset{border:1px solid #dbe3ea;border-radius:10px;padding:10px 14px;margin:0;min-width:0}.cg-g legend{font-weight:700;padding:0 6px}.cg-g label{display:flex;gap:9px;align-items:center;padding:6px 0;min-height:32px}.cg-g input{width:auto;flex:none}';
  host.append(css, e('p', pode ? 'Cada cargo começa no básico. Marque para liberar mais ou desmarque para tirar. Vale para todas as pessoas do cargo em ' + nomeEmpresa + '.' : 'Somente o ADM da empresa muda o padrão dos cargos.', 'muted'));
  host.append(e('p', 'Administração vê tudo e não pode ser limitada. Os clientes que cada cargo enxerga não mudam aqui: ' + clientes.corretor.toLowerCase() + ' para corretor, os da equipe para gerência.', 'muted'));
  for (const [c, nome] of cargos) {
    const corpo = e('div'), g = e('div', '', 'cg-g'), cx = [], tem = new Set(atual[c] || basico(c)); let n = 0;
    for (const [t, ids] of centrais) { const L = ids.filter(id => mods(id)); if (!L.length) continue; const f = e('fieldset'); f.append(e('legend', t)); for (const id of L) { const l = e('label'), i = e('input'); i.type = 'checkbox'; i.checked = tem.has(id); i.disabled = !pode; if (i.checked) n++; l.append(i, e('span', nomeArea(id))); f.append(l); cx.push([id, i]); } g.append(f); }
    corpo.append(e('p', 'Clientes que vê: ' + clientes[c] + '.', 'muted'), g);
    if (pode) {
      const salvar = async (b, areas, ok) => { b.disabled = true; const { data, error } = await db.rpc('ci360_cargo_areas_definir', { p_empresa: empresa, p_cargo: c, p_areas: areas }); b.disabled = false; if (error) return aviso('Não foi salvo: ' + error.message); aoSalvar(data, ok); };
      const ok = button('Salvar ' + nome, () => { const L = cx.filter(x => x[1].checked).map(x => x[0]); if (!L.length) return aviso('Marque pelo menos um acesso.'); salvar(ok, L, 'Padrão de ' + nome + ' salvo. Vale quando a pessoa abrir o sistema de novo.'); }, 'ok'), ac = e('div', '', 'actions'); ac.append(ok);
      if (atual[c]) { const v = button('Voltar ao básico', () => { if (confirm('Voltar ' + nome + ' ao básico?')) salvar(v, null, nome + ' voltou ao básico.'); }, 'sec'); ac.append(v); }
      corpo.append(ac);
    }
    host.append(secao(e, 'cargo-' + c, nome + ' · ' + n + (n === 1 ? ' tela' : ' telas') + (atual[c] ? ' · alterado pelo ADM' : ' · básico'), false, corpo));
  }
}
