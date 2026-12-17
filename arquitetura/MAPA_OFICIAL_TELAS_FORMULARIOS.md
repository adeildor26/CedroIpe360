# MAPA OFICIAL DE TELAS E FORMULÁRIOS — CEDROIPE 360

Inventário inicial: 17/12/2026. Fonte: branch main, Central V48 / revisão V150m (commit a4e1503). Este mapa complementa o mapa de sistema do Supervisor (FAB038/FAB039) e não substitui o código ou o cadastro de processos existentes.

**Regra:** nenhuma tela, formulário, aba ou processo deve ser criado, alterado ou publicado sem registro neste catálogo. Não mover arquivos ativos nem renomear rotas sem testar dependências. Não registrar credenciais, dados de clientes ou valores secretos.

## 1. Páginas HTML identificadas na raiz do repositório

| ID | Página | Arquivo / rota | Situação verificada |
|---|---|---|---|
| PAG-001 | Vitrine pública | [index.html](../index.html) | Presente no GitHub |
| PAG-002 | Ficha de imóvel | [imovel.html](../imovel.html) | Presente no GitHub |
| PAG-003 | Acesso | [acesso.html](../acesso.html) | Presente no GitHub |
| PAG-004 | Central Inteligente | [central-v48.html](../central-v48.html) | Presente no GitHub; JS V150m |
| PAG-005 | Monitor CRM | [monitor-crm.html](../monitor-crm.html) | Presente no GitHub |
| PAG-006 | Monitor CRM anterior | [monitor-crm-anterior.html](../monitor-crm-anterior.html) | Presente, legado; não excluir |
| PAG-007 | Conexão | [conectar.html](../conectar.html) | Presente no GitHub |
| PAG-008 | Privacidade | [privacidade.html](../privacidade.html) | Presente no GitHub |
| PAG-009 | Termos | [termos.html](../termos.html) | Presente no GitHub |
| PAG-010 | Exclusão de dados | [exclusao-dados.html](../exclusao-dados.html) | Presente no GitHub |

Presença de arquivo não comprova funcionamento ou publicação em produção. Validar cada rota com seu perfil autorizado e empresa antes de marcar como homologada.

## 2. Áreas e abas da Central Inteligente

Localização comum: [central-v48.html](../central-v48.html) e [central-v48.js](../central-v48.js), estrutura groups/areas. Os IDs abaixo correspondem às chaves existentes no código. As abas estão declaradas no código; não foram testadas individualmente. Preservar o controle de cargo, módulos contratados e isolamento por tenant.

| Departamento | ID | Tela | Abas declaradas |
|---|---|---|---|
| Executivo | executivo | Painel Executivo | Resumo; Pendências; Aprovações; Agenda; Resultados |
| Gestão e Administração | administracao | Administração Geral | Resumo; Usuários; Permissões; Auditoria |
| Gestão e Administração | equipes | Gestão de Equipes | Corretores; Resumo; Metas; Desempenho |
| Gestão e Administração | juridico | Jurídico e Compliance | Resumo; LGPD; Garantias; Pendências |
| Gestão e Administração | saas | Planos e Licenças | Licenças; Pacotes; Módulos |
| Comercial e Atendimento | leads | Captação de Leads | Funil; Resumo; Temperatura; Qualificação; Recuperação |
| Comercial e Atendimento | ia | Atendimento com IA | Resumo; WhatsApp; Íris e Ravi; Conversas; SLA |
| Comercial e Atendimento | comercial | Gestão Comercial e Funil | Funil; Resumo; Oportunidades; Conversões |
| Comercial e Atendimento | agenda | Agenda e Visitas | Resumo; Visitas; Compromissos; Publicações |
| Comercial e Atendimento | negociacoes | Propostas e Negociações | Resumo; Propostas; Negociações; Fechamentos |
| Marketing e Divulgação | marketing | Marketing e Campanhas | Resumo; Criar campanha; Campanhas; Aprovações; Agenda; Tráfego pago |
| Marketing e Divulgação | studio | Studio de Vídeos | Criar vídeos; Resumo; Criar roteiro; Biblioteca; Produção; Aprovações; Agenda |
| Marketing e Divulgação | redes | Redes Sociais | Publicações; Conexões; Interações; Resumo; Facebook; Instagram; WhatsApp; YouTube; TikTok; Pinterest; Agenda |
| Marketing e Divulgação | conteudo | Inteligência de Conteúdo | Resumo; Orgânico; Cliques; Retenção; Interações; Conversões |
| Operações Imobiliárias | imoveis | Imóveis e Empreendimentos | Resumo; Catálogo; Importar; Fotos; Plantas; Vídeos |
| Operações Imobiliárias | parceiros | Construtoras e Parceiros | Construtoras; Importações |
| Operações Imobiliárias | mercado | Inteligência de Mercado e Regiões | Resumo; Bairros; Regiões; Mobilidade; Preços |
| Operações Imobiliárias | posvenda | Pós-venda | Resumo; Clientes; Pendências; Relacionamento |
| Operações Imobiliárias | documentos | Documentos e Contratos | Resumo; Documentos; Contratos; Assinaturas |
| Operações Imobiliárias | financeiro | Financeiro e Comissões | Resumo; Receitas; Despesas; Comissões; Faturamento |
| Tecnologia | integracoes | Central de Integrações | Resumo; Supabase; n8n; WhatsApp; Studio; Redes sociais; Cloudflare |
| Tecnologia | tecnologia | Tecnologia e Manutenção | Mapa de telas e formulários; Manutenção; Revisão integral |

## 3. Cadastro de formulários e telas que precisam de recuperação ou inventário detalhado

| ID | Tela / formulário | Onde procurar | Estado |
|---|---|---|---|
| TEC-MAN-001 | Tecnologia e Manutenção — processo/formulário | Matriz oficial, central-v48.js/html; FAB037–FAB043; backups FAB037–FAB043 | Não localizado no main V150m; recuperar original e integrar sem sobrescrever demais módulos |
| TEC-MAP-001 | Mapa do sistema / páginas e arquivos | Supervisor: MAPA_SITES, MAPA_SISTEMA; FAB038/FAB039; páginas.csv/arquivos.csv conforme instalação | Localização histórica; reconciliar com este catálogo |
| IMO-CAD-001 | Cadastro de imóveis | cadastro-imoveis.html (homologação histórica) | Não consta na raiz main examinada; localizar versão oficial |
| MKT-CAD-001 | Criar campanha | Central > Marketing e Campanhas > Criar campanha | Aba encontrada; inventariar campos, persistência e permissões |
| FAB-CAD-001 | Criar vídeos / roteiro | Central > Studio de Vídeos | Abas encontradas; inventariar campos, persistência e permissões |
| ADM-LOGIN-001 | Login da Central | central-v48.html, loginForm | Formulário encontrado; e-mail e senha; nunca armazenar credenciais neste mapa |

Não declarar ausente do sistema inteiro apenas porque não aparece na raiz ou no main. Investigar matriz, versões anteriores e dependências com busca limitada, sem copiar backups completos sobre versões novas.

## 4. Registro obrigatório por tela, aba ou formulário

- ID único e permanente; categoria/departamento; nome e objetivo.
- Caminho no menu e rota real, inclusive parâmetros, se existirem; arquivo(s), função/componente responsável, versão, commit e data.
- Perfil/cargo autorizado, módulo contratado, escopo de empresa/tenant.
- Para formulários: campos obrigatórios e opcionais, validações, ações, destino de dados (tabela/RPC/API/workflow), retorno de sucesso/erro, dependências e critério de aceite.
- Estado: localizado, em desenvolvimento, homologação, aprovado, publicado, indisponível, legado ou desativado. Separar presença no código, acesso no menu e teste funcional.
- Link de homologação/produção verificado, evidência do teste, responsável, última revisão, backup e recuperação.

## 5. Processo permanente de controle

1. Localizar antes de criar; consultar mapa, matriz oficial e histórico Git.
2. Fazer backup versionado antes de alterar; manter arquivos existentes e RLS.
3. Atualizar o registro com ID, localização e dependências; vincular ao menu adequado.
4. Testar o acesso, abertura, validações, gravação e permissões por empresa/cargo. Usar dados de teste autorizados; nunca registrar dados pessoais reais.
5. Publicar somente após validação; registrar commit, versão e link funcional.
6. Se a tela desaparecer, marcar indisponível e recuperar o trecho original por comparação, não por sobrescrita de toda a Central.
7. Reconciliar periodicamente com o mapa do Supervisor, eliminando duplicidades por ID lógico e mantendo o histórico.

## 6. Integração operacional TEC001

Na Central Inteligente: Tecnologia > Tecnologia e Manutenção > Mapa de telas e formulários. Implementado na main pelo commit 0b327f5 e referência de cache 614a06e. Inventário dinâmico das abas registradas, busca por nome/ID/arquivo, filtro por departamento/estado e acesso pelas permissões existentes. A aba Manutenção consulta o estado disponível da sessão/catálogo/fila e oferece uma ficha de triagem JSON em rascunho, sem gravação no banco. Revisão integral reutiliza revMapa. Acesso exclusivo do administrador da matriz. Testado por análise de sintaxe e simulações de autorização, busca e navegação; homologação autenticada em produção pendente. O formulário original FAB037–FAB043 permanece pendente de recuperação.
## 7. Hotfix de navegação — 17/12/2026

TEC001 revertido por relato de regressão na abertura dos menus (Gestão e Administração e grupos inferiores). O commit 6cd672c restaura integralmente o JavaScript V150m anterior e 94879b6 renova o cache do site. Não houve alteração de RLS ou banco. A homologação autenticada está pendente; não afirmar menus corrigidos antes desse teste. O módulo Tecnologia e Manutenção TEC001 permanece temporariamente retirado da produção; o mapa oficial continua disponível neste documento. Recuperar o formulário original FAB037–FAB043 e testar em homologação antes de republicar.
## 8. Organização total do sistema para manutenção — plano mestre operacional

Este é o índice central de todo o CedroIpê 360. As 10 páginas e 21 áreas originais documentadas acima são a base do catálogo; cada tela, aba, formulário e serviço deve estar relacionado aos demais objetos que utiliza. Estes novos códigos TEC-OPS são identificadores de organização, não novas versões de instaladores; não conflitam com os FAB/TEC históricos. A implementação visual está pendente de homologação, após o incidente registrado na seção 7.

### 8.1 Departamentos tecnológicos e ficha de cada controle

| Código | Tela / controle | Campos específicos obrigatórios além da ficha comum | Fonte oficial a consultar |
|---|---|---|---|
| TEC-OPS-001 | Painel de Tecnologia | Total por estado, última verificação, alertas, serviço afetado, pendências | Resultado das consultas de todos os controles |
| TEC-OPS-002 | Sites e empresas | Empresa, domínio, rota, matriz/clone, versão, publicado, teste HTTP, teste funcional | tenant_configuracoes, imobiliarias, Cloudflare |
| TEC-OPS-003 | Supabase | Projeto, região, estado, tabela/RPC/função, RLS, bucket, migração, última execução | Supabase Management API e catálogo PostgreSQL |
| TEC-OPS-004 | n8n | ID e nome do workflow, ambiente, ativo/inativo, gatilho, dependências, último sucesso/erro, execuções do dia, versão exportada | API autorizada do n8n e histórico de execuções |
| TEC-OPS-005 | GitHub | Repositório, branch, commit, arquivo, alteração, autor, revisão, teste e reversão | GitHub, histórico Git |
| TEC-OPS-006 | Cloudflare | Projeto Pages, domínio, branch, deployment, ambiente, estado, data, versão publicada e anterior | Cloudflare Pages |
| TEC-OPS-007 | WhatsApp / Evolution | Empresa, instância, estado da conexão, webhook, último evento, fila, SLA, erro | Evolution API, n8n e CRM; sem conteúdo de conversa no catálogo |
| TEC-OPS-008 | IA / automações | Assistente, modelo, provedor, fallback, versão do prompt, fonte de dados, último teste, falha | Configurações e workflows autorizados de Íris/Ravi/OpenAI/Ollama |
| TEC-OPS-009 | Manutenção | Chamado, objeto afetado, impacto, prioridade, causa, solução, backup, teste, rollback, responsável, histórico | Recuperar formulário original FAB037–FAB043; não duplicar fluxo |
| TEC-OPS-010 | Mapa de telas e formulários | ID, departamento, rota/menu, arquivos, funções, campos, RPC/tabela, permissões, versão, situação | Este mapa, matriz oficial e Supervisor |
| TEC-OPS-011 | Backups e recuperação | Objeto, tipo, versão, data, localização, integridade, retenção, teste de restauração | 08_BACKUPS, Git, backups autorizados do Supabase e n8n |
| TEC-OPS-012 | Segurança e auditoria | Escopo, cargo, tenant, módulo, política RLS, log, incidente, revisão | Políticas do Supabase e permissões administrativas; somente referência segura às credenciais |
| TEC-OPS-013 | Redes, campanhas e mídia | Empresa, provedor, conta vinculada, estado OAuth, formato, versão, fila, último sucesso/falha, responsável | Meta/Google, tenant_integracoes, Studio, fábrica e relatórios |
| TEC-OPS-014 | Biblioteca e fábrica de vídeos | Categoria, ativo, origem, SHA256, caminho, vinculação, versão do motor, lote, validação e status da postagem | Storage Supabase, catálogo, fila e padrão mestre aprovado |

### 8.2 Ficha comum de manutenção para todos os objetos

Campos: ID técnico permanente; nome; classe (tela/formulário/site/tabela/RPC/API/workflow/arquivo/serviço); empresa ou escopo matriz; ambiente (local/homologação/produção); repositório e caminho; versão/commit; enlace ou identificador; módulo dependente; responsável; estado cadastral; estado de execução; evidência e horário da última verificação; dependências; impacto em outras telas; backup/reversão; próximo passo. Não incluir tokens, senhas, dados pessoais ou payloads de clientes. Distinguir status cadastral, implantação e disponibilidade real, sem inferir um a partir do outro.

### 8.3 Relação entre objetos — localização de falhas

Empresa → site/domínio → página → tela/aba → formulário → função/frontend → API/RPC/workflow → tabela/bucket/serviço externo → registro de execução → backup/versão → chamado. Cada objeto usa o ID do catálogo para apontar dependências, dependentes e chamados. Assim uma alteração não é feita só pelo nome da tela, e o impacto sobre os demais departamentos pode ser identificado antes de publicar.

Fluxos que devem receber mapeamento detalhado prioritário: captura de leads (site e WhatsApp), distribuição e CRM, atendimento IA/humano, catálogo/cadastro de imóveis, fábrica de vídeos, campanhas/publicações, relatórios, cadastro de empresas, usuários/permissões e clonagem de clientes. Preservar segregação multiempresa e as funções já implantadas.

### 8.4 Fotografia operacional verificada em 17/12/2026 (não é monitoramento contínuo)

| Recurso | Estado registrado | Evidência / limite |
|---|---|---|
| Supabase | 1 projeto ACTIVE_HEALTHY; 17 Edge Functions ACTIVE | Consultado via conector; ACTIVE não comprova sucesso das últimas invocações |
| Empresas com site habilitado | 7 registros de empresa ativa e site_ativo=true | Consulta a imobiliarias e tenant_configuracoes; não comprova que todos os sites respondem |
| Integrações Meta | 2 registros ativos: CedroIpê e Madami | tenant_integracoes; não comprova validade atual do token ou publicação |
| GitHub | Repositório CedroIpe360, branch main acessível | Histórico e código examinados |
| Cloudflare - Central CedroIpê | HTML servido com referência 150m-HFTEC-R1 | Confirmado no site; teste autenticado dos menus pendente |
| n8n | Quantidade de workflows ativos e execuções do dia não verificada | Ambiente local; consultar API ou painel autorizado, sem estimar |
| Evolution / WhatsApp, Ollama, fábrica | Saúde em tempo real ainda não verificada | Exigir evidência específica do serviço antes de declarar ativo |

| Empresa com site habilitado no cadastro | Domínio conhecido | Tipo / situação |
|---|---|---|
| CedroIpê Imóveis | cedroipeimoveis.pages.dev | Próprio; Central abriu a página de login |
| Eduardo Miguel | eduardo-miguel.pages.dev | Próprio; domínio cadastrado, disponibilidade não testada |
| Madami Corretora de Imóveis | madami-kazzas.pages.dev | Próprio; domínio cadastrado, disponibilidade não testada |
| Plano&GO | planoego.pages.dev | Próprio; domínio cadastrado, disponibilidade não testada |
| Imobiliária Modelo Demo | Sem domínio personalizado | Próprio; rota a localizar |
| Kallas | Sem domínio personalizado | Vitrine; rota a localizar |
| MRV | Sem domínio personalizado | Vitrine; rota a localizar |

### 8.5 Processo de manutenção obrigatório

1. Localizar o objeto no mapa e consultar o último commit/backup; pesquisar apenas a matriz e caminhos relevantes.
2. Abrir incidente com impacto, empresa, tela, comportamento esperado, erro observado e critério de aceite. Não registrar segredos.
3. Identificar causa raiz, dependências e objetos afetados; confirmar escopo e preservar as funcionalidades existentes.
4. Fazer backup e preparar rollback identificado; mudanças isoladas em branch/ambiente de homologação.
5. Corrigir somente o componente necessário e executar teste funcional autenticado, permissões positivas/negativas e regressão de todos os menus da Central: Gestão/Administração, Comercial, Marketing, Operações e Tecnologia; verificar seleção da empresa e navegação.
6. Validar também gravação/leitura do formulário, integrações/RPC, logs e efeitos no banco com dados de homologação autorizados. Testes simulados não substituem homologação funcional.
7. Publicar a versão validada, conferir a versão realmente servida, retestar em produção, atualizar o mapa e registrar evidência. Se ocorrer regressão, reverter apenas a alteração responsável, registrar o motivo e manter o chamado aberto.

### 8.6 Estados e critérios de monitoramento

- Verde: verificado com evidência atual; distinguir configuração ativa de serviço respondendo.
- Amarelo: pendência, degradado, teste incompleto ou telemetria desatualizada.
- Vermelho: falha constatada; registrar erro real e abrir incidente.
- Cinza: sem acesso, não verificado, não aplicável ou desativado; não confundir com indisponível.
- Frequência de consulta configurável por serviço e limite de tempo em cada execução. Falhas devem aparecer sem loops infinitos ou estimativas falsas. Manter histórico e data da última coleta.

### 8.7 Regras de implementação

O menu Tecnologia e Manutenção deve apresentar estes registros por departamento, com busca, filtros e botões para abrir o controle autorizado. Preferir inventário dinâmico das fontes oficiais a duplicação manual; reconciliar com Supervisor e MATRIZ_OFICIAL. Nenhuma alteração de menu de produção enquanto não houver regressão autenticada da versão de recuperação e homologação da nova tela em ambiente separado. Este documento organiza o sistema; não representa uma implantação das quatorze telas nem recuperação do formulário original.
