# V255 - Portais de Imóveis
- Tela: Central > Operações Imobiliárias > Portais de Imóveis (portais360.js). Aberta para administração e diretoria de toda empresa com o módulo real_estate_operations.
- O cliente contrata cada portal; o sistema entrega dois links por portal: anúncios e contatos.
- Banco: ci360_portais_config, ci360_portais_anuncios, private.ci360_portais_contatos; regras em private.ci360_portal_pendencias.
- Função ci360-portais: GET /<chave>.xml (VRSync: ZAP, VivaReal, OLX), GET /<chave>/chavesnamao.xml, POST /contatos/<olx|chavesnamao>/<leads_chave>.
- Portal desligado ou módulo vencido = lista vazia. Contato repetido (mesmo código do portal) é ignorado; mesmo telefone atualiza o cliente que já existe.
- Quem só viu o telefone ou fez simulação entra sem autorização de contato e sem corretor.
- Falta: homologação com o Grupo OLX e com o Chaves na Mão, aluguel, terreno e comercial.
- V257: o portal é escolhido por imóvel (coluna portais, função ci360_portais_escolher). A lista tem Anunciar, Parar, filtros e situação.
- V259: contratados (a empresa confirma o contrato; antes disso a tela nunca diz que o anúncio foi enviado) e anúncio grátis na OLX (olx_gratis_link, ci360_portais_olx_gratis): a Central entrega fotos e textos, a pessoa publica na conta dela e guarda o link.

## Íris responde os portais (V260)
- Contato de formulário (ZAP, VivaReal, OLX, Chaves na Mão) entra no CRM e a Íris manda a primeira mensagem no WhatsApp da própria empresa, das 8h às 21h, uma vez por telefone a cada 24 h. Quem só viu o telefone não recebe.
- Vale para imobiliária e construtora. Só funciona com o número da empresa conectado (`private.ci360_wa_canais`: `ativo`, `instancia`). Para desligar: `ci360_portais_config.iris_ativa=false`.
- Respostas: CedroIpê no fluxo `CI360-001`; demais empresas em `CI360 - WhatsApp das empresas (Iris)`, webhook `ci360-whatsapp-empresas`, cabeçalho `x-ci360-canal` com a `chave` do canal.
- A Íris para por 24 h quando uma pessoa da empresa responde, e para de vez quando o cliente escreve SAIR.
- O chat dentro do aplicativo da OLX não tem ligação com o sistema.
