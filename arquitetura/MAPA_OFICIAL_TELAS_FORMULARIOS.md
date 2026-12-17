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
