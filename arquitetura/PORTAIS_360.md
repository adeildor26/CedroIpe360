# V255 - Portais de Imóveis
- Tela: Central > Operações Imobiliárias > Portais de Imóveis (portais360.js). Aberta para administração e diretoria de toda empresa com o módulo real_estate_operations.
- O cliente contrata cada portal; o sistema entrega dois links por portal: anúncios e contatos.
- Banco: ci360_portais_config, ci360_portais_anuncios, private.ci360_portais_contatos; regras em private.ci360_portal_pendencias.
- Função ci360-portais: GET /<chave>.xml (VRSync: ZAP, VivaReal, OLX), GET /<chave>/chavesnamao.xml, POST /contatos/<olx|chavesnamao>/<leads_chave>.
- Portal desligado ou módulo vencido = lista vazia. Contato repetido (mesmo código do portal) é ignorado; mesmo telefone atualiza o cliente que já existe.
- Quem só viu o telefone ou fez simulação entra sem autorização de contato e sem corretor.
- Falta: homologação com o Grupo OLX e com o Chaves na Mão, aluguel, terreno e comercial.
- V257: o portal é escolhido por imóvel (coluna portais, função ci360_portais_escolher). A lista tem Anunciar, Parar, filtros e situação.
