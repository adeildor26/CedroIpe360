// CI360 contexto isolado do cliente (gerado a partir da MATRIZ_OFICIAL)
(() => {
  if (!window.CONFIG) throw Error('config.js ausente');
  Object.assign(window.CONFIG, {"ci360TenantId": "c085dca5-f697-48bc-bcee-6207e58a8e02", "marca": "Plano&GO", "responsavel": "Amanda", "whatsapp": "5511988795037", "whatsappAdeildo": "5511988795037", "whatsappTecnico": "5511931445919", "telefoneComercial": "5511988795037", "creci": "CRECI-SP TESTE-000000 (atualizar no cadastro)", "creciResponsavel": ""});
  try { sessionStorage.removeItem('ci360_empresa'); } catch (e) {}
  const emp = Object.freeze({"slug": "plano-plano", "nome": "Plano&GO", "tipo": "imobiliaria", "logo_url": null, "cor_primaria": "#0047FF", "cor_escura": "#003BE6", "cor_destaque": "#3B82FF", "whatsapp": "5511988795037", "creci": "CRECI-SP TESTE-000000 (atualizar no cadastro)", "slogan": "Empreendimentos Plano&Plano", "site_modo": "proprio", "site_filtro": {"construtoras": ["Plano&Plano"]}, "vitrine": false});
  window.ci360Empresa = Promise.resolve(emp);
  document.documentElement.dataset.empresa = emp.slug;
})();
