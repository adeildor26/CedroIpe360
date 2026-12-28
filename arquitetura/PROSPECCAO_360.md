# Prospecção Inteligente 360 (V252, 28/12/2026)

Procura empresas com telefone público em São Paulo e Grande São Paulo para oferecer os sistemas. Só pesquisa e organiza. Não envia mensagens.

## Peças
- Banco: tabelas `ci360_radar_*` (já existiam, vazias), mais `ci360_prospeccao_config` e `ci360_prospeccao_relatorios`.
- Regras: `private.ci360_prosp_pegar`, `ci360_prosp_gravar`, `ci360_prosp_relatorio`. Telas usam `public.ci360_prosp_painel`, `ci360_prosp_mover`, `ci360_prosp_configurar`.
- n8n: `CI360 - Prospeccao Inteligente 360`. A cada 10 min pergunta ao banco se há pesquisa. Rotina às 6h; até 3 tentativas por dia.
- Tela: `prospeccao360.js`, aberta por `central-v48.js` só para a administração da CedroIpê. O arquivo é carregado ao abrir a tela, então os sites dos clientes não dependem dele.

## Regras
- Até 25 por dia. Não repete telefone, domínio, CNPJ, item da fonte nem contato que já está em `leads`.
- Só DDD 11. Sem telefone válido, não entra. Meta incompleta fica incompleta.
- Nota de 0 a 100 por regras fixas, com justificativa. Sem IA paga.
- "Não contatar" é definitivo pela tela.
- Fonte: OpenStreetMap (ODbL). Manter o crédito na tela.

## Desligar
Botão Pausar, ou desativar o fluxo no n8n. Para tirar a tela, reverter o commit.

## Ainda falta
- Corretores: a fonte quase não tem. Ampliar com dados abertos de CNPJ (arquivos grandes, processados fora do n8n).
- FreeLLMAPI: não acessível pelo n8n em 28/12/2026.
