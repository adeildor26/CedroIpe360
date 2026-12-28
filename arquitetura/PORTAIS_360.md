# V254 - Portais de Imóveis
- Tela: Central > Operações Imobiliárias > Portais de Imóveis (portais360.js, só administração da plataforma).
- Banco: ci360_portais_config, ci360_portais_anuncios; regras em private.ci360_portal_pendencias (tela e arquivo usam a mesma).
- Arquivo VRSync: função ci360-portais/<chave>.xml. Ligação desligada = lista vazia (o portal retira os anúncios).
- Fotos: JPG no bucket público ci360-portais, pasta empresa/imóvel.
- Falta: homologação e recebimento de contatos do Grupo OLX, aluguel, liberar para as empresas clientes.
