// CI360_V58 calculadora de financiamento (SAC e Price) dentro do simulador "Simular parcelas".
// Estimativa ilustrativa: taxa e condições reais dependem do banco e da análise de crédito.
(() => {
  'use strict';
  const brl = v => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
  const n0 = v => Math.round(v || 0).toLocaleString('pt-BR');
  const num = v => { const n = Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

  function calcular({ valor, entrada, fgts, subsidio, anos, taxaAno, sistema }) {
    const pv = Math.max(0, valor - entrada - fgts - subsidio);
    const n = Math.max(1, Math.round(anos * 12));
    const i = Math.pow(1 + taxaAno / 100, 1 / 12) - 1;
    const linhas = []; let saldo = pv, juros = 0;
    const price = i > 0 ? pv * i / (1 - Math.pow(1 + i, -n)) : pv / n;
    for (let k = 1; k <= n; k++) {
      const j = saldo * i;
      const amort = sistema === 'SAC' ? pv / n : price - j;
      const parcela = sistema === 'SAC' ? amort + j : price;
      saldo = Math.max(0, saldo - amort); juros += j;
      linhas.push({ k, parcela, j, amort, saldo });
    }
    return { pv, n, i, linhas, juros, primeira: linhas[0]?.parcela || 0, ultima: linhas[n - 1]?.parcela || 0 };
  }

  const css = `
  .ci-calc{box-sizing:border-box;max-width:100%;overflow:hidden;border:1px solid rgba(0,0,0,.08);border-radius:16px;padding:14px 16px;margin:6px 0 16px;background:rgba(255,255,255,.7)}
  .ci-calc summary{font-weight:700;cursor:pointer;color:var(--ci-escura,#12372b);font-size:1.02rem}
  .ci-calc .ci-calc-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
  .ci-calc label{display:flex;flex-direction:column;font-size:.82rem;gap:4px}
  .ci-calc input{padding:9px 10px;border:1px solid #cfd8d3;border-radius:10px;font:inherit}
  .ci-calc .ci-calc-sis{display:flex;gap:8px;grid-column:1/-1}
  .ci-calc .ci-calc-sis button{flex:1;padding:9px;border-radius:10px;border:1px solid var(--ci-primaria,#176b56);background:#fff;color:var(--ci-primaria,#176b56);font-weight:700;cursor:pointer}
  .ci-calc .ci-calc-sis button[aria-pressed=true]{background:var(--ci-primaria,#176b56);color:#fff}
  .ci-calc .ci-calc-res{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
  .ci-calc .ci-calc-res div{min-width:0;background:#f3f7f5;border-radius:12px;padding:10px}.ci-calc *{box-sizing:border-box}.ci-calc input{width:100%;min-width:0}
  .ci-calc .ci-calc-res small{display:block;color:#5d6a64;font-size:.74rem}
  .ci-calc .ci-calc-res strong{font-size:1.05rem;color:var(--ci-escura,#12372b)}
  .ci-calc table{width:100%;border-collapse:collapse;margin-top:12px;font-size:.74rem;}
  @media (max-width:520px){.ci-calc th:nth-child(4),.ci-calc td:nth-child(4){display:none}.ci-calc .ci-calc-res strong{font-size:.95rem}}
  .ci-calc th{font-size:.68rem;color:#5d6a64}.ci-calc th,.ci-calc td{padding:6px 3px;white-space:nowrap;border-bottom:1px solid #e6ece9;text-align:right}
  .ci-calc th:first-child,.ci-calc td:first-child{text-align:left}
  .ci-calc .ci-calc-tab{max-height:240px;overflow:auto}
  .ci-calc .ci-calc-aviso{display:block;margin-top:10px;color:#6b7570;font-size:.72rem}`;

  function montar(dialog) {
    if (dialog.querySelector('.ci-calc')) return dialog.querySelector('.ci-calc');
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const box = document.createElement('details'); box.className = 'ci-calc'; box.open = true;
    box.innerHTML = `<summary>Calcule uma estimativa de parcela</summary>
      <div class="ci-calc-grid">
        <label>Valor do imóvel<input name="valor" inputmode="decimal" placeholder="R$ 250.000"></label>
        <label>Entrada<input name="entrada" inputmode="decimal" placeholder="R$ 20.000"></label>
        <label>FGTS<input name="fgts" inputmode="decimal" placeholder="R$ 0"></label>
        <label>Subsídio (se houver)<input name="subsidio" inputmode="decimal" placeholder="R$ 0"></label>
        <label>Prazo (anos)<input name="anos" inputmode="numeric" value="30"></label>
        <label>Juros ao ano (%)<input name="taxa" inputmode="decimal" value="8,5"></label>
        <div class="ci-calc-sis"><button type="button" data-sis="SAC" aria-pressed="true">Tabela SAC</button><button type="button" data-sis="PRICE" aria-pressed="false">Tabela Price</button></div>
      </div>
      <div class="ci-calc-res"></div>
      <div class="ci-calc-tab"></div>
      <small class="ci-calc-aviso">Estimativa ilustrativa. A taxa de juros, o subsídio e o valor aprovado dependem do banco, do programa habitacional e da análise de crédito. A proposta oficial é feita no atendimento.</small>`;
    const intro = dialog.querySelector('.ci-intro');
    (intro || dialog.querySelector('form')).before(box);
    let sistema = 'SAC';
    const v = n => box.querySelector(`[name=${n}]`).value;
    function atualizar() {
      const res = box.querySelector('.ci-calc-res'), tab = box.querySelector('.ci-calc-tab');
      const { irisAutorizaParcelas, irisParcelas } = document.documentElement.dataset;
      if (irisAutorizaParcelas && irisParcelas !== 'liberadas') {
        res.replaceChildren(); tab.replaceChildren(); return;
      }
      const p = { valor: num(v('valor')), entrada: num(v('entrada')), fgts: num(v('fgts')), subsidio: num(v('subsidio')), anos: Math.min(35, Math.max(1, num(v('anos')) || 30)), taxaAno: num(v('taxa')) || 0, sistema };
      if (!p.valor) { res.innerHTML = '<div style="grid-column:1/-1"><small>Informe o valor do imóvel para ver a simulação.</small></div>'; tab.innerHTML = ''; return; }
      const r = calcular(p);
      res.innerHTML = `<div><small>Valor financiado</small><strong>${brl(r.pv)}</strong></div>
        <div><small>${sistema === 'SAC' ? '1ª parcela (maior)' : 'Parcela fixa'}</small><strong>${brl(r.primeira)}</strong></div>
        <div><small>${sistema === 'SAC' ? 'Última parcela' : 'Prazo'}</small><strong>${sistema === 'SAC' ? brl(r.ultima) : r.n + ' meses'}</strong></div>
        <div><small>Renda estimada (parcela até 30%)</small><strong>${brl(r.primeira / 0.3)}</strong></div>
        <div style="grid-column:1/-1"><small>Total de juros no período</small><strong>${brl(r.juros)}</strong></div>`;
      const anosLinhas = [];
      for (let a = 0; a < r.n / 12; a++) { const l = r.linhas[a * 12]; if (l) anosLinhas.push({ a: a + 1, ...l }); }
      tab.innerHTML = `<table><thead><tr><th>Ano</th><th>Parcela (R$)</th><th>Juros (R$)</th><th>Amortização (R$)</th><th>Saldo (R$)</th></tr></thead><tbody>${anosLinhas.map(l => `<tr><td>${l.a}º</td><td>${n0(l.parcela)}</td><td>${n0(l.j)}</td><td>${n0(l.amort)}</td><td>${n0(l.saldo)}</td></tr>`).join('')}</tbody></table>`;
    }
    box.addEventListener('input', atualizar);
    window.addEventListener('cedro:iris-autorizada', atualizar);
    box.querySelectorAll('[data-sis]').forEach(b => b.addEventListener('click', () => {
      sistema = b.dataset.sis; box.querySelectorAll('[data-sis]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); atualizar();
    }));
    box.preencher = item => {
      const preco = Number(item && item.preco) > 0 ? Number(item.preco) : 0;
      box.querySelector('[name=valor]').value = preco ? preco.toLocaleString('pt-BR') : '';
      box.querySelector('[name=entrada]').value = preco ? Math.round(preco * 0.1).toLocaleString('pt-BR') : '';
      atualizar();
    };
    atualizar();
    return box;
  }

  // Liga a calculadora ao diálogo do simulador quando ele abre
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sim]'); if (!b) return;
    setTimeout(() => {
      const d = document.querySelector('dialog.ci-simulator'); if (!d) return;
      const item = (window.cedroImoveis || []).find(x => String(x.id) === b.dataset.sim);
      montar(d).preencher(item);
    }, 0);
  });
  window.ci360Calculadora = { calcular };
})();
