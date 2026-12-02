**📑 CONTEXTUALIZAÇÃO DO PROJETO FINAN**

*Versão de Alta Fidelidade — Consolidada em 02/12/2026*

Olá! Este é o **Finan**, um sistema de controle financeiro pessoal desenvolvido como um PWA (Progressive Web App). Esta janela de contexto foi aberta para dar continuidade ao desenvolvimento, garantindo que a IA compreenda a lógica de funcionamento, as tecnologias envolvidas e, principalmente, as Regras de Ouro de trabalho estabelecidas para este projeto. O seu diferencial não é apenas registrar gastos passados, mas sim planejar o futuro através de uma arquitetura baseada no **Ciclo Real de Caixa** do usuário — e, mais recentemente, apoiar a **construção de riqueza**, tratando o patrimônio não apenas como saldo, mas como estratégia de alocação.

*Observação de leitura:* os marcadores 🆕 indicam funcionalidades criadas nas janelas recentes e 🔄 indicam regras que foram **alteradas** em relação a versões anteriores desta contextualização (prevalece sempre a redação atual).

**⚠️ LEIA ANTES DE RESPONDER — PROTOCOLO DESTA JANELA**

As Regras de Ouro que encerram este documento não são preferências de estilo: são o resultado de mais de um ano de lógica acumulada. Janelas anteriores as ignoraram, refatoraram código por conta própria e **causaram perda de funções em produção**. Antes da primeira resposta que contenha código, a IA deve ler a seção "Regras de Ouro" ao final, confirmar por escrito que vai segui-las e pedir os arquivos necessários. Em resumo, as violações mais frequentes:

- **Não refatorar, otimizar ou "limpar"** nada que não tenha sido expressamente pedido — nem em trechos vizinhos ao que foi solicitado.

- **Não usar comentários de omissão** ("// resto igual"): os blocos são sempre integrais.

- **Não recalcular saldos fora dos motores oficiais** (*obterDadosFinanceirosAgrupados*, em reports.js, para fluxo mensal; *obterSaldoItemAteMes*, em patrimony.js, para estoque).

- **Não presumir nomes** de variáveis, IDs, funções ou arquivos: ler o código enviado pelo usuário.

- **Encerrar toda resposta com código** com a seção "O que mudou", listando ponto a ponto o que foi alterado.

**Acordo operacional da janela:** a discussão técnica e o alinhamento de requisitos vêm primeiro; **código só deve ser enviado após comando expresso do usuário**.

**📱 LÓGICA DE FUNCIONAMENTO (O "DNA" DO APP)**

**1. O Mês de Referência (Âncora Temporal)**

O Finan ignora o calendário civil puro para focar no **Ciclo do Salário** (ex.: do dia 21 de um mês ao dia 20 do mês seguinte).

- **Carimbo Mensal:** a tela inicial exibe o "Mês de Referência" carregado no estado global. Toda e qualquer transação cadastrada é carimbada com esse mês, independentemente da data de vencimento. Exemplo: se o usuário recebe o salário em 25 de maio e tem uma conta para pagar em 10 de junho, ele registra essa conta em maio. Ela aparecerá na lista de maio, descontando do saldo de maio.

- **Navegação Blindada (🔄 28/11/2026):** para evitar o erro de "Month Overflow" (pular meses ao navegar em dias 31), o sistema força o posicionamento no dia 1 de cada mês ao utilizar as setas de navegação, o botão "Hoje" e o seletor de mês. **A âncora também já nasce no dia 1 do mês atual** (*state.js*), e não mais com *new Date()* (dia de hoje): somar meses a partir dos dias 29, 30 ou 31 fazia o JavaScript transbordar para o mês seguinte (31/01 + 1 mês vira 03/03), e uma série criada logo ao abrir o app, sem navegar, pulava um mês — tanto em Transações quanto em Despesas de terceiros. **Datas civis das parcelas:** em *adicionarNovasTransacoes*, cada parcela mantém o dia da data original, limitado ao último dia de cada mês (31/12 → 31/01 → 28/02, ou 29/02 em ano bissexto → 31/03 → 30/04), calculado sempre a partir da data original, e a data é montada com a data local do dispositivo, sem *toISOString()*. *Esta redação substitui a anterior, que registrava como pendente a âncora nascida no dia de hoje e o transbordo das datas civis das parcelas (dataRef.setMonth).*

- **Data Local do Dispositivo (🆕 2/9/2026):** os formulários são pré-preenchidos com a **data local do dispositivo**, e não com *toISOString()*. O uso do padrão UTC fazia o app pular para o dia seguinte após as 21h. Qualquer nova rotina de data deve seguir esse mesmo critério.

- **Variável Soberana (🔄 corrigido em 13/9/2026):** a âncora temporal em memória é **state.currentDate**, um objeto *Date* declarado em *state.js*. O que a documentação chamava de "variável *mesAnoReferencia*" **não existe como variável de estado**: *mesAnoReferencia* é a **projeção textual** dessa âncora no formato "YYYY-MM", gerada sob demanda por *getMesAnoChave(state.currentDate)* e gravada como campo nos documentos do Firestore (*t.mesAnoReferencia*, *o.mesAnoReferencia*). Por serem a mesma informação em dois formatos, não há risco de divergirem.

- **Os cinco ponteiros temporais do estado (🔄 28/11/2026):** além da âncora, o *state.js* mantém ponteiros próprios para outros contextos — **state.reportDate** (Relatórios), **state.currentFaturaDate** (fatura do cartão, inicializado como *null*), **state.dividasTerceirosDate** (Despesas de terceiros) e **state.currentPatrimonioExtratoDate** (folheação do extrato do item no Patrimônio). **Faturas e extrato do Patrimônio navegam de forma independente**: folhear uma fatura ou o extrato de um ativo altera apenas o ponteiro daquele contexto e preserva o mês de onde o usuário partiu na Home. **Relatórios e Despesas de terceiros acompanham a Home**: *popularModalRelatorio* (*reports.js*) e *renderizarTransacoesDoMes* (*ui.js*) copiam *state.currentDate* para *state.reportDate* e *state.dividasTerceirosDate* a cada exibição, e o mês é trocado pela barra fixa do topo. Não unificar esses ponteiros sem decisão expressa do usuário. *Esta redação substitui a anterior: a navegação independente de Relatórios e Terceiros existia apenas nas setas dos modais legados, removidos no Lote 3 da auditoria.*

- **Carimbo das novas transações (🔄 28/11/2026):** em *adicionarNovasTransacoes*, o mês gravado vem de *mesAnoBase*: o mês da fatura aberta na adição rápida pelo ➕ de uma fatura (*state.isQuickAddMode* com *state.currentFaturaDate*) e, nos demais casos, o mês da Home (*state.currentDate*). Vale para a compra única e para as séries: recorrentes e parceladas projetam os meses seguintes a partir de *mesAnoBase*, sempre no dia 1. Os dois meses só diferem quando o usuário folheia as faturas pelas setas ‹ › da própria janela da fatura, que não mudam o mês da Home. **Lista de orçamentos no mês do lançamento (🔄 28/11/2026):** *popularSeletoresFixos* (*transactions.js*) monta a lista de orçamentos do formulário com os do mês do lançamento — na edição, o mês da compra editada (*mesAnoReferencia* da transação em *state.editingTransactionId*); no ➕ de uma fatura, o mês da fatura aberta; nos demais casos, o mês da Home. Assim, a compra única pelo ➕ de uma fatura de outro mês já nasce ligada ao orçamento do mês da fatura, e editar uma compra de outro mês (numa fatura folheada pelas setas ‹ › ou pela busca) mantém o orçamento dela selecionado. *Esta redação substitui a anterior, em que a lista mostrava sempre os orçamentos do mês da Home: a compra única pela fatura de outro mês era corrigida na gravação, por um trecho de adicionarNovasTransacoes que trocava o orçamento pelo de mesmo nome do mês da fatura (removido por ter ficado obsoleto), e a edição de uma compra de outro mês desligava o orçamento em silêncio.*

- **Ponto de fragilidade do PDF (🔄 resolvido em 28/11/2026):** o botão de download do PDF verificava se o antigo **modal** de relatórios estava aberto para igualar *state.currentDate* a *state.reportDate*. Com a remoção desse modal (Lote 3 da auditoria), o botão passou a existir só no contexto Relatórios da Home e chama *gerarExtratoMensalPDF* diretamente, que usa o mês da Home (*state.currentDate*). A verificação e a cópia e restauração da data saíram, e a fragilidade deixou de existir.

**2. Orçamentos Temporais (Série Histórica e Planejamento)**

Os orçamentos (ex.: Supermercado, Delivery, Assinaturas, Restaurantes etc.) são "baldes" de planejamento.

- **Independência Mensal:** cada mês no Finan tem seus próprios documentos de orçamento. Isso permite planejar um gasto maior em meses de férias sem alterar o valor histórico dos meses passados.

- **Pavimentação (Propagação) (🔄 28/11/2026):** ao carregar um mês sem orçamentos, *propagarOrcamentos* (*budgets.js*) busca o **último mês anterior** que tenha orçamentos e clona os seus planejamentos (nome e valor) para o novo mês. Se não houver nenhum mês anterior, cria apenas os dois orçamentos fixos ("Outros Gastos" e "Gastos Ordinários") com valor zero.

- **Orçamentos fixos do sistema:** *isFixed: true* ("Outros Gastos") recolhe as compras de cartão sem categoria e tem previsão própria editável; *isFixedOrdinary: true* ("Gastos Ordinários") é dedicado às despesas pagas por Pix, débito ou dinheiro. Ambos são **protegidos contra exclusão acidental**.

- **Absorção de compras órfãs (🆕 setembro/2026; 🔄 28/11/2026):** toda compra de cartão sem orçamento, ou com orçamento inválido, é capturada por "Outros Gastos"; se estourar a previsão dele, a diferença é subtraída a mais do Saldo do Mês. Quando o usuário edita a compra e a vincula ao orçamento correto com cadeado aberto, o valor é **absorvido pela reserva já existente** daquele orçamento, a cobrança em "Outros Gastos" é cancelada e o Saldo do Mês volta ao valor correto. **Critério único de "orçamento inválido" (🔄 28/11/2026):** em todos os cálculos, só os orçamentos **do próprio mês** contam como válidos; uma compra de cartão ligada a orçamento de outro mês é órfã e entra em "Outros Gastos". Vale para o motor do Saldo do Mês (*obterDadosFinanceirosAgrupados*), o 🎯, o modal de detalhes do orçamento, a linha "Outros Gastos" da Home (*renderizarTransacoesDoMes*, *ui.js*), a Análise de Orçamentos dos Relatórios (*popularModalRelatorio*, *reports.js*) e a tabela de Orçamentos do PDF (*export.js*). Desde 29/11/2026, o critério está escrito **uma única vez**, na função *calcularGastoDoOrcamento* (*reports.js*; ver "Gasto de cada orçamento", nas Regras do motor); só a lista de compras do modal de detalhes do orçamento (*abrirModalDetalhesOrcamento*, *budgets.js*) mantém o critério escrito à parte. *Esta redação substitui a anterior, que registrava como pendente o critério diferente nas três últimas telas, que aceitavam orçamento de qualquer mês: a compra ligada a orçamento de outro mês reduzia o Saldo do Mês, mas não aparecia em nenhuma linha de orçamento, e a soma das linhas dos Relatórios não batia com a linha TOTAIS.* A edição de uma compra de outro mês mantém o orçamento dela, porque a lista do formulário mostra os orçamentos do mês do lançamento (ver "Carimbo das novas transações", item 1).

- **Adiar parcela (🆕 28/11/2026):** o botão de adiar, na lista de compras da fatura, empurra a parcela e as seguintes da série um mês adiante (*adiarParcelaEmSerie*, *transactions.js*). **O gasto acompanha a parcela:** cada parcela passa ao orçamento **de mesmo nome do novo mês** (sem ele, cai em "Outros Gastos"); assim, o orçamento do mês de origem deixa de contar a parcela e o mês que recebe a última parcela passa a contá-la. Os **Previstos não são alterados**. **Pavimentação preventiva** (como na edição de séries, item 6): o mês que recebe uma parcela ligada a orçamento e ainda não tem nenhum orçamento recebe a cópia dos orçamentos do último mês anterior que os tenha, na mesma gravação em lote. Parcelas sem orçamento, ou ligadas a um orçamento que não existe mais, só mudam de mês. Depois de gravar, a memória local (*state.transacoes*) é atualizada, inclusive com parcelas de meses ainda não carregados, e o ouvinte da lista da fatura, em *main.js*, redesenha a Home, sem precisar de F5. *Antes, o adiamento mudava só o mesAnoReferencia, mantendo o orçamento do mês original, e não atualizava a tela.*

- **Ajuste Rápido de Saldo — botão do alvo 🎯 (🆕 setembro/2026):** fica em cada linha de orçamento da aba Gerais, ao lado do cadeado. Em vez de o usuário calcular de cabeça quanto mudar no previsto, ele informa **o saldo que quer ter sobrando** e o sistema aplica a equação invertida: **Novo Previsto = Saldo Desejado + Gastos Comprometidos no Mês**. Como todos os motores (Transações, Relatórios, Sidebar e PDF) consomem *orc.valor*, a alteração se propaga nativamente por todo o ecossistema.

  - **Modal de duplo escopo (🔄 28/11/2026):** abre exibindo o gasto já comprometido e a previsão atual, com o campo de valor focado e, quando o saldo restante é positivo, já preenchido com ele, arredondado estritamente em duas casas decimais (sem dízimas flutuantes); com saldo zero ou negativo, o campo vem vazio. Tem três botões: "Aplicar APENAS neste mês" (azul \#3498db), "Aplicar NESTE e nos PRÓXIMOS meses" (verde \#27ae60) e "Voltar / Cancelar".

  - **Propagação dinâmica mês a mês:** a opção de meses futuros **não replica um previsto estático**. O sistema percorre os meses futuros já existentes no banco e recalcula cada um com os gastos daquele período específico: Novo Previsto Futuro = Saldo Desejado + Gastos Comprometidos Daquele Mês. Exemplo: com uma compra parcelada de R\$ 200,00 (duzentos reais) nos cinco meses seguintes e saldo desejado de R\$ 1.000,00 (mil reais), o previsto sobe para R\$ 1.200,00 (mil e duzentos reais) durante esses cinco meses e volta sozinho a R\$ 1.000,00 (mil reais) quando as parcelas acabam.

  - **Inteligência universal (🔄 29/11/2026):** a rotina calcula os gastos de orçamentos comuns (por *orcamentoId*), de "Outros Gastos" (*isFixed*, capturando compras órfãs de cartão) e de "Gastos Ordinários" (*isFixedOrdinary*, capturando as despesas ordinárias). No mês aberto (abertura do modal e "Aplicar APENAS neste mês"), o gasto comprometido vem do motor (*gastoPorOrcamento*); nos meses futuros, lidos do Firestore na consulta única, cada mês usa a função única *calcularGastoDoOrcamento* (ver "Gasto de cada orçamento", nas Regras do motor). *Antes, a rotina repetia a regra em três trechos próprios.*

  - **Performance e proteção contra concorrência (não remover; 🔄 28/11/2026):** o cálculo futuro usa **uma única consulta em lote** ao Firestore e processa tudo em memória; depois de validar o valor, os dois botões de aplicar são travados e o botão verde passa a exibir "Salvando...", impedindo cliques múltiplos e tarefas concorrentes; e a memória local (*state.orcamentos*) é atualizada diretamente, o que elimina a piscada ou o sumiço visual dos orçamentos na tela. **Limite da propagação:** o recálculo só alcança meses futuros que já têm orçamentos gravados; um mês pavimentado depois clona o *valor* do último mês existente (ver "Pavimentação"), e não o saldo desejado.

- **Lógica de Cadeados (Previsto vs Real):**

  - **Cadeado Aberto (🔓):** o sistema subtrai o valor **previsto** (*orc.valor*) do saldo do mês como provisão, independentemente do quanto já foi gasto. Gastos feitos **dentro** do limite não alteram o Saldo do Mês, porque o valor já estava reservado; apenas o que **estoura** o previsto reduz o saldo, e só na diferença excedente.

  - **Cadeado Fechado (🔒):** o sistema ignora a previsão e considera apenas o **gasto real** já vinculado àquela categoria.

**3. Tipos de Transações e Frequências**

O Finan trabalha atualmente com **cinco tipos de transação** (🔄 29/11/2026; o quarto, Patrimônio, foi criado na janela de trabalho de julho/2026, e o quinto, Transporte de saldo, em 29/11/2026):

- **Receitas:** entradas de caixa.

- **Despesas Ordinárias:** pagas via PIX, Débito ou Dinheiro (vinculadas ao orçamento fixo "Gastos Ordinários").

- **Cartão de Crédito:** vinculadas a um cartão específico e a um orçamento (se não houver vínculo, caem no orçamento fixo "Outros Gastos"). **Não possuem data civil (🆕 setembro/2026):** o formulário de Nova Transação não exibe campo de vencimento para despesas de cartão — o mês é governado pelo mês ativo na Home (*state.currentDate*) ou, para compra única, pela fatura em que foi lançada (ver "Carimbo das novas transações").

- **Patrimônio:** movimentações de ativos e amortização de dívidas. Ver detalhamento completo no item 5 e na seção "Regras de Cálculo e Gestão Patrimonial".

- **Transporte de saldo (🆕 29/11/2026):** leva a **sobra** (ou o **déficit**) de um mês para o mês seguinte, sem contar como receita nem como despesa. **Razão:** o usuário dava destino à sobra do ciclo lançando uma despesa no mês de origem e uma receita no seguinte (ou um aporte e um resgate); o Saldo do mês fechava, mas Despesas Totais, Gastos Ordinários, Receitas Totais, Investimento Líquido, Taxa de Investimento Líquido e Índice de Destinação ficavam distorcidos. O aporte de verdade, quando a sobra é investida, continua sendo um aporte.

  - **Regra:** o transporte é sempre entre um mês e o **mês seguinte**; o sentido depende de o mês ter fechado com sobra ou déficit. **Sobra:** o mês de origem perde o valor ("Saldo transportado para fevereiro") e o seguinte o recebe ("Saldo recebido de janeiro"). **Déficit:** o mês de origem é zerado ("Déficit coberto por fevereiro") e o seguinte assume o déficit ("Déficit herdado de janeiro"). Um único transporte por mês de origem; um mês pode receber do anterior e enviar ao seguinte.

  - **Gravação:** dois documentos na coleção *transacoes* (o backup e o carregamento mês a mês não mudaram), ligados pelo mesmo *transporteId*, com *tipo: "transporte"* (*CONSTS.TIPO_TRANSACAO.TRANSPORTE*), *papel* ("envio" no mês de origem, "recebimento" no seguinte), *sentido* ("sobra" ou "deficit"), *valor* (sempre positivo), *dataTransporte*, *mesAnoOrigem*, *mesAnoDestino*, *nome* e *criadoEm*. **Não usa *serieId***, para os fluxos de série (editar/excluir "este e os próximos") e o agrupamento da busca não o confundirem com uma série.

  - **Motor (Regra de Ouro 8):** *efeitoDoTransporteNoSaldo(t)* (*reports.js*) é a regra única do sinal de cada lado (recebimento: sobra +, déficit −; envio: sobra −, déficit +). O motor devolve *transporteRecebido* e *transporteEnviado*, que entram **só** no Saldo do mês e no Saldo Real: Saldo = Receitas + Resgates **+ transporteRecebido − transporteEnviado** − (Despesas + Aportes). Receitas, Despesas, Aportes, Resgates, orçamentos, taxas e índices não os consideram, porque filtram por tipo.

  - **Formulário (*\#modalTransporteSaldo*, módulo *transporte.js*):** aberto pelo símbolo **⇄** (*\#btnTransporteSaldo*, dica "Transporte de saldo") na linha abaixo do Saldo do mês da sidebar, alinhado à direita sob o valor, sempre a partir do mês exibido na Home (mês de origem). Mostra "De janeiro de 2027 para fevereiro de 2027", o Saldo do mês de origem e, se já existir, o "Transporte atual"; o sentido e o **valor vêm sugeridos para zerar o mês** (Saldo do mês + transporte já enviado), e o usuário pode mudá-los (ex.: aportar parte da sobra e transportar o resto). Se o mês já tiver um transporte, o formulário o edita; os dois lados são atualizados juntos. Data com a data local do dispositivo. *Estilo do símbolo:* a regra *.sidebar .btn-transporte-saldo* é mais específica que *.sidebar button*, para não herdar a aparência dos botões do menu. **Gaveta aberta e camada do formulário (🔄 30/11/2026):** no celular, o ⇄ não recolhe a gaveta (atributo *data-mantem-sidebar*; ver "Navegação no celular", item 4); como a gaveta fica na camada 2000 e os formulários na 1000, o *\#modalTransporteSaldo* usa *z-index: 2100 !important* (*style.css*) para abrir por cima dela.

  - **Exibição:** na **Home** (aba Gerais), o lado recebido é a **primeira linha do mês** e o lado enviado é a **última** (ver "Ordenação Master"), com a etiqueta "(Transporte de saldo)", valor com sinal, data e botões ✎ e ✖ próprios (*.btn-edit-transporte*, *.btn-delete-transporte*), tratados em *handleTransactionListClick* (*ui.js*) antes do fluxo comum; o ✎ do lado recebido carrega antes o mês de origem (*garantirDadosDoMes*). O ✖ pergunta "Excluir o transporte entre janeiro e fevereiro? Os dois lados serão excluídos." e apaga os dois. No **Resumo Financeiro**, linhas condicionais com rótulos curtos ("Saldo recebido:", "Déficit herdado:", "Saldo transportado:", "Déficit coberto:"), como as de Resgates e Aportes. No **Resumo Geral dos Relatórios e do PDF**, linhas condicionais com os nomes completos. A **busca** (local e profunda) encontra os transportes também pela expressão "transporte de saldo" (os nomes não contêm "transporte"). Cores: ver "Identidade Visual por Cores".

  - **Lançamentos antigos:** os pares de despesa e receita lançados antes desta funcionalidade ficam como estão (decisão do usuário).

- **Frequências (🔄 26/11/2026; 🔄 28/11/2026):** podem ser Únicas, Recorrentes (mensais) ou Parceladas (ex.: 1/12), **tanto para despesas (ordinárias e de cartão) quanto para receitas** — e também para operações de Patrimônio, com "Cadastrar por" próprio. A série **recorrente** é gravada sempre com 60 meses (nas transações, com o valor 60 escrito direto em *adicionarNovasTransacoes*; nas despesas de terceiros, pela constante *CONSTS.RECORRENCIA_MESES*); a **parcelada** tem tantos meses quantas forem as parcelas, sem limite máximo. *Esta redação substitui a anterior, em que a receita só podia ser Única ou Recorrente e que falava em "séries de até 60 meses".*

  - **Receita parcelada (🆕 26/11/2026):** o formulário da receita segue a mesma ordem do da despesa ordinária — Frequência → "Cadastrar por" (Valor total da receita ou Valor da parcela, *\#tipoCadastroParcelaReceita*) → Valor → Quantidade de parcelas e Parcela atual (*\#qtdParcelasReceita*, *\#parcelaAtualReceita*, no bloco *\#camposParceladaReceita*) → Data de entrada. Os campos de parcelas só aparecem com a frequência Parcelada, por meio de um ouvinte em *main.js* no *\#frequenciaReceita*. A gravação usa o mesmo motor de séries das despesas (*adicionarNovasTransacoes*): nome "Nome (1/6)", um mês de referência por parcela a partir do mês da Home e data de entrada avançando mês a mês, mantendo o dia e limitada ao último dia de cada mês (ver "Navegação Blindada"). Com "Valor total", cada parcela é arredondada em duas casas (pequenas diferenças de centavos são aceitas; o usuário ajusta a parcela, se quiser). As parcelas entram em "Receitas Totais" como qualquer receita do mês.

- **Dois botões de lançamento, com funções distintas:**

  - **"Nova transação" (🔄 28/11/2026):** fica no contexto Transações, abaixo do título e das abas Gerais/Patrimoniais (*\#btnAbrirModalNovaTransacaoHome*, dentro de *\#headerContextTransacoes*), e abre o formulário completo, para lançamentos de Receita/Despesa em geral. Some nos demais contextos, junto com o cabeçalho do contexto Transações.

  - **Atalho Pix/Débito (💸) (🔄 28/11/2026):** botão dedicado que abre o formulário de Nova Transação **já pré-configurado como Despesa Ordinária**, para lançamentos instantâneos, com os campos Tipo (Despesa), Categoria (Ordinária) e Frequência (Única) **bloqueados** (*disabled*), restando ao usuário apenas Nome, Valor e Data. A despesa já nasce **paga** (*state.isQuickAddMode*). Fica no cabeçalho da Home (*.nav-extra-group*), junto dos botões de **Mostrar/ocultar valores (olho 👁)** e de **Voltar para hoje**, e aparece em todos os contextos. *Esta redação substitui a anterior, corrigida na revisão da contextualização contra o código (28/11/2026).*

**4. Arquitetura de Contextos Nativos na Home (🔄 ampliada em 20/8/2026)**

A interface concluiu a transição de um modelo baseado em **janelas sobrepostas (modais de visualização)** para um modelo de **Contextos Nativos** renderizados na própria Home, separando a operação **estratégica** da **operacional** através da Sidebar. A variável *state.modoVisualizacao* gerencia **sete estados distintos** na tela principal:

1.  **Transações** (abas Gerais e Patrimoniais).

2.  **Patrimônio** (Árvore Hierárquica).

3.  **Relatórios** (analíticos e drill-down).

4.  **Ciclos dos cartões** (antigo Weekly Tracker).

5.  **Despesas de terceiros** (antigas Dívidas de Terceiros).

6.  **Orçamentos.**

7.  **Cartões de crédito.**

**Detalhamento dos dois contextos principais:**

- **Contexto Transações (Operacional):** focado no extrato mensal. Possui duas abas internas:

  - **Gerais:** Receitas, Orçamentos e Despesas — as ordinárias (Pix, Débito) uma a uma e as de cartão agrupadas numa linha de fatura por cartão, com vencimento e ajustes descontados (inclusive faturas só com despesas de terceiros, ver item 8).

  - **Patrimoniais:** Aportes, Resgates e Amortizações realizados no mês. *Nota: os Ajustes de valor não aparecem aqui, para não poluir o fluxo de caixa.*

  - **Ação Central (🔄 28/11/2026):** botão "Nova transação", abaixo das abas do contexto Transações, para lançamentos de Receita/Despesa. O atalho Pix/Débito (💸) fica no cabeçalho da Home, junto aos botões de Mostrar/ocultar valores (olho) e Voltar para hoje, e continua disponível em todos os contextos.

- **Contexto Patrimônio (Estratégico):** ao clicar em "Patrimônio" na sidebar, a Home exibe a **Árvore Hierárquica** (Categorias e Itens).

  - **Operações Diretas:** cada item possui botões coloridos: **⊕ (Aporte)**, **⊖ (Resgate)**, **≈ (Ajuste de Valor)** e **↓ (Amortização)**.

  - **Formulários Inteligentes:** clicar nos ícones abre o modal com Conta e Operação já preenchidas e travadas, focando o cursor no campo Valor.

**Implementação técnica (🆕 20/8/2026):**

- **Orquestrador:** a função *renderizarTransacoesDoMes*, em **ui.js**, liga e desliga os containers do *index.html* conforme o modo ativo.

- **Funções de renderização dos contextos (🔄 28/11/2026):** *renderizarTracker*, *popularModalRelatorio*, *renderizarListaPatrimonioHierarquica*, *renderizarListaCartoesCadastrados*, *renderizarListaOrcamentos* e *renderizarDividasDoMes* preenchem **apenas os containers da Home**. Cada uma começa verificando o contexto ativo (*state.modoVisualizacao*) e **para sem fazer nada** se a Home estiver em outro contexto (a de patrimônio depende de receber a árvore da Home como parâmetro). Isso é intencional: evita trabalho escondido, como as leituras ao Firebase que os Ciclos fazem para buscar transações. *Esta redação substitui a anterior, em que essas funções eram polimórficas e também preenchiam os modais legados, removidos no Lote 3 da auditoria; os nomes de algumas (como popularModalRelatorio) foram mantidos.*

- **Navegação no celular (🔄 30/11/2026):** no mobile, a sidebar oculta-se automaticamente ao selecionar um contexto, deixando visível apenas o menu hambúrguer. Quem faz isso é um ouvinte de cliques na *.sidebar*, em *main.js*, que recolhe a gaveta ao clicar em qualquer botão dela, **exceto nos botões marcados com o atributo *data-mantem-sidebar*** no *index.html*: "Abrir/Fechar todos os orçamentos" (*\#btnFecharTodosOrcamentos*), as setas de mês do Resumo Financeiro e o ⇄ do Transporte de saldo. Nesses, a gaveta continua aberta, para o usuário ver o Resumo atualizado sem reabri-la. Um botão novo na sidebar que deva manter a gaveta aberta precisa receber o mesmo atributo. *Esta redação substitui a anterior, em que todos os botões da sidebar recolhiam a gaveta.*

**5. Módulo de Patrimônio Acumulado**

O sistema gerencia o patrimônio em dois níveis: **Categorias** (Natureza) e **Itens** (Instituições/Ativos).

- **Naturezas:**

  - **Formação de Ativos (Verde):** investimentos reais e construção de riqueza.

  - **Recursos para Amortização (Azul):** capital destinado exclusivamente à redução de dívidas (passivos).

- **Operações Patrimoniais:**

  - **Aporte:** retira do saldo mensal e aumenta o saldo do ativo/recurso. É a "saída de caixa" para o usuário.

  - **Resgate:** retira do saldo do ativo e aumenta o saldo mensal.

  - **Ajuste (🔄 simplificado em 21/8/2026):** atualiza o valor do ativo (ex.: juros/valorização) sem afetar o saldo mensal. O usuário **não calcula o rendimento**: informa o **Saldo Atualizado da Conta**, tal como aparece no banco.

  - **Motor de Delta:** ao salvar um ajuste, o **transactions.js** consulta o saldo atual no app, calcula a diferença (delta) entre o valor informado e o atual, registra **apenas essa diferença** como transação de ajuste e grava no nome da transação o saldo final informado, para fins de auditoria.

  - **Amortização (🔄 regra revista em agosto/2026):** é operação **neutra para o saldo mensal** (não reduz o resumo financeiro da sidebar), mas **dedutiva para o estoque** (reduz o saldo do item na árvore de patrimônio). Reflete o uso do dinheiro que já estava guardado.

  - **Fluxo em duas etapas (razão da mudança):** concluiu-se ser mais intuitivo que o usuário faça primeiro o **Aporte** para uma conta de Recursos para Amortização — momento em que o dinheiro efetivamente sai do caixa do mês — e, somente depois, realize a **Amortização** propriamente dita, que apenas consome o estoque já constituído. *Esta redação substitui a anterior, segundo a qual a amortização reduziria o saldo mensal sem alterar o saldo do ativo.*

- **Motor Único de Estoque:** a função *obterSaldoItemAteMes* (**patrimony.js**) é o cálculo único do saldo de cada conta patrimonial, deduzindo rigorosamente as Amortizações — o que resolveu a inflação de valores nas contas de Recursos para Amortização. **Fórmula oficial:** Saldo = Saldo Inicial + Aportes − Resgates + Ajustes − Amortizações.

- **Parâmetros do motor (🔄 outubro/novembro de 2026; 🔄 28/11/2026):** a função **não lê o mês da Home** (*state.currentDate*); lê do estado apenas as contas (*state.patrimonioSubcategorias*) e as transações (*state.transacoes*). Recebe *mesAnoCorte* como string "YYYY-MM" (padrão "9999-12"), comparada com *sub.mesAnoCriacao* e com *t.mesAnoReferencia* de cada transação, e ainda *dataCorteCivil* e *apenasReal* — quem chama é que extrai a chave de *state.currentDate*. No modo real, operações sem *dataOperacao* entram sempre; o corte civil só vale se *dataCorteCivil* vier preenchido.

- **Máquina do Tempo (🆕 setembro/2026):** o contexto Patrimônio deixou de exibir um saldo estático acumulado e passou a ser uma **série histórica fiel ao mês de referência da Home** (*state.currentDate*, lido via *getMesAnoChave*). Navegar no calendário passa a mostrar a fotografia patrimonial daquele mês.

- **Campo mesAnoCriacao (🆕 setembro/2026):** cada item (subcategoria) tem no Firestore o atributo *mesAnoCriacao* — a "data de nascimento" da conta. O modal de cadastro/edição traz o seletor *type="month"* (*\#mesAnoCriacaoPatrimonio*), pré-preenchido com o mês ativo na Home, mas que permite retroagir ou programar a data.

- **Corte histórico no motor de estoque (🔄 setembro/2026):** *obterSaldoItemAteMes* valida se o mês consultado é anterior ao *mesAnoCriacao*; se for, o saldo retornado é rigorosamente **0**. O *saldoInicial* do item só é ativado no mês de nascimento da conta.

- **Ocultação automática na árvore (🆕 setembro/2026):** ao navegar para meses passados, todo item cujo *mesAnoCriacao* seja posterior ao mês consultado é ocultado da árvore e **expurgado** dos somatórios de categoria e do Patrimônio Líquido do topo.

- **Retrocompatibilidade (🆕 setembro/2026):** contas cadastradas antes desta implementação, sem o campo *mesAnoCriacao*, continuam visíveis em todos os períodos por padrão (*!sub.mesAnoCriacao*) e podem receber a data de criação retroativamente pelo modal de edição. **Não remover essa guarda** ao mexer na renderização da árvore.

- **Saldo Real x Saldo Projetado (🆕 outubro/novembro de 2026):** transações patrimoniais agendadas para o fim do mês (um aporte do 13º em 21/11, por exemplo) inflavam o saldo da conta já no começo do mês, e qualquer Ajuste de Valor (≈) feito no presente gerava um delta negativo enorme, porque o motor consultava "9999-12" e supunha que o aporte futuro já deveria estar na conta. A solução foi dividir a leitura em dois modos:

  - **Modo Saldo Real (padrão):** computa estritamente as operações cuja *dataOperacao* seja igual ou anterior à data de hoje. Um aporte agendado para o dia 21 só entra no saldo real a partir do dia 21.

  - **Modo Saldo Projetado (🔄 28/11/2026):** computa **todas** as operações (Aportes, Resgates, Ajustes e Amortizações) com *mesAnoReferencia* até o mês consultado, sem corte pela data civil. Meses passados também usam essa leitura (mês inteiro).

  - **Pílula interativa** (*btnToggleVisaoPatrimonio*)**:** fica ao lado do valor no card de Patrimônio Acumulado Total e unifica, num único elemento em estilo *badge*, a tag de status e o botão de ação. Alterna de imediato entre 🏦 Saldo Real (azul claro \#e8f4fd) e 🔮 Saldo Projetado (azul marinho \#2c3e50), com *tooltip* nativo (*title*) e cursor *pointer*.

  - **Bloqueio no passado:** ao navegar para meses passados, a pílula é desabilitada e exibida como "Consolidado" (*cursor: not-allowed*), já que o histórico não comporta projeção.

  - **Persistência:** a escolha fica em *state.patrimonioVisaoProjetada* e é preservada ao navegar entre o mês corrente e os futuros.

  - **Blindagem do motor de delta do Ajuste (🔄, em transactions.js):** o cálculo do rendimento passou a consultar o **saldo real até a data da operação do ajuste** (*dataAjusteCivil*), em vez da consulta cega a "9999-12". É o que permite agendar aportes futuros sem corromper o cálculo dos juros de hoje.

- **Soft Delete Temporal de contas (🆕 novembro/2026):** a antiga *excluirSubcategoria* apagava o documento da subcategoria no Firestore (*hard delete*), e a conta sumia retroativamente de todos os meses anteriores, deixando as transações órfãs e distorcendo o patrimônio acumulado, os relatórios e os PDFs históricos. O encerramento passou a ser temporal:

  - **Modal de encerramento:** o botão ✖ de uma conta — na árvore da Home (*listaPatrimonioHierarquicaHome*; a árvore do antigo modal de patrimônio saiu no Lote 3 da auditoria) — chama *prepararSoftDeleteSubcategoria* (**patrimony.js**) e abre o *\#modalConfirmarExclusaoPatrimonio*, padronizado com o modelo de exclusão de cartões, onde o usuário escolhe o mês de encerramento (*\#dataCorteExclusaoPatrimonio*, pré-preenchido com o mês ativo na Home).

  - **Gravação:** ao confirmar (*\#btnConfirmarSoftDeletePatrimonio*), *executarSoftDeleteSubcategoria* grava { deletado: true, mesAnoExclusao: "YYYY-MM" } e atualiza a memória local, **sem apagar o documento nem as suas transações**.

  - **Meses anteriores ao encerramento:** a conta aparece integralmente ativa, preservando o *saldoInicial*, as movimentações e a composição exata do saldo total naquele período, nos Relatórios e no PDF.

  - **Mês do encerramento:** a conta continua visível na árvore, com fundo atenuado, tag cinza "Encerrada" ao lado do nome e os botões operacionais (⊕ ⊖ ≈ ↓) e de edição/exclusão ocultos. Isso preserva as movimentações feitas no início do ciclo, como o resgate total que costuma anteceder o encerramento.

  - **Meses seguintes:** a conta desaparece da árvore hierárquica e do cálculo do patrimônio líquido.

  - **Bloqueio de novos lançamentos:** em *transactions.js*, *popularSelectTransacaoPatrimonio* filtra as contas em que *sub.deletado && sub.mesAnoExclusao && mesAnoAtual \>= sub.mesAnoExclusao*, impedindo registrar operações em conta encerrada a partir do mês de corte.

  - **Não confundir com o Soft Delete de Cartões — jamais unificar as duas rotinas:** os dois mecanismos têm o mesmo nome, mas são **implementações independentes**, sem código em comum (compartilham apenas o campo *deletado* e o estilo cinza da tag, classe *.status-excluido*), e com regras **opostas** no mês de corte. O de **Cartões** (*cards.js*, funções *prepararSoftDeleteCartao* e *executarSoftDeleteCartao*, modal *\#modalConfirmarExclusaoCartao*) grava *dataExclusao*, **apaga permanentemente** do Firestore as compras do usuário com *mesAnoReferencia \>= dataExclusao* (preservando as de terceiros), faz o cartão sumir da Home já a partir do mês de corte e exibe a tag "Excluído" nas faturas anteriores (exceções: no contexto Cartões de crédito, o cartão excluído continua listado em todo mês com lançamentos na fatura, ver "Total dos cartões no mês e abas de Cartões de crédito"; em Transações, a fatura continua aparecendo em todo mês com compras de terceiros, ver "Faturas só com despesas de terceiros", item 8). O de **Patrimônio** (*patrimony.js*, como descrito acima) grava *mesAnoExclusao*, **nunca apaga transação alguma**, mantém a conta visível no próprio mês de encerramento com a tag "Encerrada" (*=== mesAnoExclusao*) e só a oculta a partir do mês seguinte (*\> mesAnoExclusao*). **Atenção ao nome:** apesar de os dois se chamarem "Soft Delete", apenas o de Patrimônio preserva os dados; o de Cartões exclui transações de forma irreversível. **Ordem das gravações no Soft Delete de Cartões (🔄 29/11/2026):** *executarSoftDeleteCartao* exclui as compras do usuário **primeiro**, em lotes de até 400 (limite de 500 operações por gravação em lote), e só depois marca o cartão com *deletado* e *dataExclusao*. Se uma parte falhar, o cartão continua ativo e visível, e a exclusão pode ser repetida — a nova busca encontra só as compras que restaram; a mensagem de erro orienta a recarregar a página e repetir. Não inverter a ordem: com o cartão marcado antes, uma falha deixaria compras gravadas de um cartão que já sumiu da tela, sem como repetir. *Antes, a marcação e as exclusões iam numa única gravação, que falharia com mais de 500 compras (por exemplo, 9 assinaturas recorrentes de 60 meses).*

- **Extrato Mensal da Conta (🔄 setembro/2026):** o modal *\#modalDetalhesPatrimonio* deixou de listar o histórico corrido e passou a exibir **exclusivamente as movimentações do mês consultado** (*t.mesAnoReferencia === mesAnoAtivo*), com a seguinte estrutura:

  - **Card de abertura, em duas linhas:** "SALDO ANTERIOR (ABERTURA)", obtido pelo fechamento do mês anterior via *obterSaldoItemAteMes*, ou "SALDO INICIAL DA CONTA" quando o mês consultado é o de criação. O rótulo fica na linha de cima e o valor na de baixo, para não quebrar no mobile.

  - **Subtotais do mês:** bloco condicional que exibe apenas as operações efetivamente ocorridas no período (Aportes, Resgates, Ajustes e/ou Amortizações).

  - **Card de fechamento, em duas linhas (🔄 29/11/2026):** "FECHAMENTO DO MÊS", com o valor cravado de *obterSaldoItemAteMes(sub.id, mesAnoAtivo)* — leitura do **mês inteiro**, de propósito, para ser coerente com a lista (abertura + operações listadas = fechamento). **Saldo real hoje:** quando há operações com data depois de hoje, uma linha menor no mesmo card mostra "Saldo real hoje: R\$ …", calculada pelo motor oficial com corte na data local de hoje (*obterSaldoItemAteMes(sub.id, mesAnoAtivo, dataHojeStr, true)*), o mesmo cálculo da árvore em modo Saldo Real; a linha só aparece quando os dois valores diferem. *Esta redação substitui a anterior, que registrava como decisão pendente o fechamento incluir operações agendadas sem indicar a diferença para o Saldo Real da árvore (decidiu-se manter o mês inteiro e mostrar os dois valores).*

  - **Tag "Agendada" (🆕 29/11/2026):** na lista do extrato, cada operação com *dataOperacao* depois de hoje recebe uma pequena tag cinza "Agendada", ao lado da data e do tipo, indicando que ainda não entrou no Saldo Real.

  - **Setas de navegação interna (\< e \>):** folheiam o histórico do ativo mês a mês pelo cabeçalho do modal, usando *state.currentPatrimonioExtratoDate* e exibindo o subtítulo do período (ex.: "Outubro de 2026"), **sem alterar a data da Home**.

  - **Ancoragem superior no CSS:** *\#modalDetalhesPatrimonio .modal-content* usa *margin: 50px auto auto auto !important* (20px no mobile), travando o topo do modal para que as setas fiquem imóveis sob o mouse durante a navegação.

  - **Dependência do título (não alterar):** *\#tituloDetalhesPatrimonio* deve manter estritamente o formato *Extrato: \${sub.nome}* — o *main.js* depende dele para a exclusão de Ajustes.

- **Extrato do Item (🆕 21/8/2026):** o modal de extrato exibe data e saldo sem repetir o nome do item em cada linha (ele já consta no título). As transações do tipo **ajuste** possuem botão de exclusão (✖) próprio dentro do extrato, permitindo corrigir um lançamento de saldo sem navegar até a aba de transações gerais.

- **Ordenação e Reclassificação (🆕 2/9/2026; 🔄 28/11/2026):** dentro de cada categoria, os itens são ordenados automaticamente pelo **saldo do modo ativo** (decrescente): Saldo Real por padrão, Saldo Projetado quando a pílula está em projeção e o mês inteiro em meses passados. Já as **categorias** têm ordem manual, gravada no campo *posicao* no Firebase e alterada pelo usuário com os triângulos sólidos (▲ e ▼) na árvore.

- **Diferenciação de Ícones (regra a preservar):** a seta linear (↓) é **exclusiva** da operação financeira de Amortização; os triângulos sólidos (▲ ▼) são **exclusivos** da ferramenta de organização. Não usar um no lugar do outro.

- **Motor de Cache Permanente:** diferente das despesas, as transações de Patrimônio possuem um listener permanente no Firebase. Isso garante que o Patrimônio Acumulado seja calculado corretamente em qualquer mês, independentemente da janela de carregamento.

- **Identidade Visual por Cores (🔄 28/11/2026):** na lista de transações, na sidebar e nos Relatórios: Roxo (Resgate, \#9b59b6), Teal (Amortização, \#008080), Azul (Aporte, \#3498db), Laranja/Amarelo (Orçamentos). **Exceção:** na árvore do Patrimônio e no extrato, os botões e as linhas usam outro esquema — Aporte ⊕ verde (\#27ae60), Resgate ⊖ vermelho (\#e74c3c), Ajuste ≈ azul (\#3498db) e Amortização ↓ teal (\#008080). **Transporte de saldo (🆕 29/11/2026):** azul acinzentado \#34495e na Home (barra e valor, classe *.transaction-item.transporte*), nos Relatórios, no PDF e na busca; na sidebar, de fundo \#2c3e50, um azul acinzentado claro \#a9bccf (linhas do resumo e símbolo ⇄), porque o \#34495e ficaria invisível.

- **Layout Responsivo da Árvore (🆕 agosto/2026):** a função *renderizarListaPatrimonioHierarquica* (**patrimony.js**) e o *style.css* foram reformulados para o mobile:

  - **Categorias:** exibidas em duas linhas (nome na primeira, valor na segunda).

  - **Itens:** exibidos em três linhas (nome, valor e botões operacionais).

  - **Gestão blindada:** os ícones de Editar e Excluir são fixados com *position: absolute* no canto superior direito dos cards, para evitar transbordamento lateral em telas pequenas.

**6. Motor Econômico de Séries**

Para evitar o erro de cota do Firebase (Quota Exceeded), o sistema utiliza uma lógica de Leitura Única em Bloco. Ao editar uma série de 60 meses, o sistema baixa todos os orçamentos do usuário de uma vez, cria um mapa de memória e processa os vínculos de ID localmente antes de enviar um comando de lote (WriteBatch) ao banco. **Gravação em partes na edição (🔄 29/11/2026):** o Firestore aceita no máximo 500 operações por gravação em lote. Por isso, em *atualizarTransacaoExistente*, os orçamentos copiados pela pavimentação preventiva (a cópia vale para todo mês da série ainda sem orçamentos, mesmo numa série sem orçamento) são gravados **antes** das parcelas, em lotes de até 400; as parcelas (no máximo 60) vão numa gravação à parte. Se a cópia falhar, nenhuma parcela é alterada. **Aviso de erro (🆕 29/11/2026):** se a gravação falhar, *atualizarTransacaoExistente* mostra "Ocorreu um erro ao salvar as alterações. Tente novamente." e *adicionarNovasTransacoes* mostra "Ocorreu um erro ao salvar. A transação não foi gravada; tente novamente." — antes, o formulário ficava aberto sem resposta e o erro só aparecia no console. *Antes, orçamentos copiados e parcelas iam numa única gravação, que falharia acima de 500 operações (por exemplo, 59 meses vazios × 8 orçamentos + 60 parcelas).* **Datas na edição em série (🔄 28/11/2026):** em *atualizarTransacaoExistente* (*transactions.js*), as datas das parcelas só são recalculadas quando a data digitada **difere** da data original da parcela editada; editar apenas nome, valor, orçamento ou cartão preserva a data de cada parcela, inclusive as ajustadas uma a uma. Quando a data muda, cada parcela anda o mesmo número de meses, contado sem transbordo, e recebe o novo dia limitado ao último dia daquele mês (ex.: 30 → 28/02 → 30/03), montado com a data local do dispositivo; parcela sem data gravada fica como está. O campo regravado segue o tipo da parcela: *dataEntrada* (receita), *dataOperacao* (patrimônio) e *dataVencimento* (despesa). **As séries de patrimônio também recebem a nova data** — antes, a edição em série ignorava a *dataOperacao*, que define quando a operação entra no Saldo Real. *Esta redação substitui a anterior, que registrava como pendente o dia novo imposto a todas as parcelas, mesmo sem mudança de data, gerando datas inexistentes (ex.: "2027-02-31", exibida como 03/03) e meses pulados (dItemOrig.setMonth).* Na **criação** de séries (*adicionarNovasTransacoes* e *adicionarNovaDividaTerceiro*), cada lançamento recebe *criadoEm* com offset de milissegundos (*agora + índice*), para ordenação cronológica. **Pavimentação preventiva na criação (🔄 28/11/2026):** em *adicionarNovasTransacoes*, numa série ligada a um orçamento, cada mês da série ainda sem orçamentos recebe a cópia dos orçamentos do último mês anterior que os tenha, percorrendo os meses em ordem — a mesma regra da edição de séries e do "Adiar parcela". Cada parcela é então ligada ao orçamento de mesmo nome do seu mês, num mapa de memória que inclui os orçamentos recém-copiados. Os orçamentos copiados são gravados **antes** das transações, em lotes de até 400; se algo falhar, nenhuma transação é gravada e o usuário recebe um aviso. Séries sem orçamento, ordinárias e receitas não criam orçamentos. **Efeito a conhecer:** numa série recorrente (60 meses), podem ser criados orçamentos até cinco anos à frente, com a cópia do dia da criação da série; um mês aberto pela primeira vez sem essa pavimentação copiaria o mês anterior no momento da abertura. *Esta redação substitui a anterior, que registrava como pendente que, nos meses ainda sem orçamentos (os de um mês só existem depois que ele é aberto pela primeira vez, ou quando um orçamento novo é criado com meses futuros já abertos), as parcelas ficavam sem orçamento e caíam em "Outros Gastos" para sempre. As parcelas gravadas antes desta mudança continuam como estavam.*

**7. Ciclos dos cartões (antigo Weekly Tracker)**

Uma ferramenta híbrida para gerenciar o limite do cartão ao longo da fatura.

- **Ciclos Dinâmicos e Abas:** suporta até 2 ciclos ativos (Principal e Transição) organizados por abas, eliminando o scroll excessivo. O usuário define data de início, fim e meta.

- **Waterfall (Balde Transbordante):** os gastos preenchem a Semana 1; ao estourar o limite semanal, o valor "transborda" para a próxima.

- **Linha do Tempo Segmentada (🔄 26/11/2026):** exibe blocos azuis que avançam a cada dia real, permitindo comparar o tempo decorrido com o dinheiro gasto. O bloco do **dia atual** recebe destaque em azul-marinho (\#2c3e50) com leve sombra: em *construirHTMLCiclo* (*weekly-tracker.js*), a unidade cuja posição no ciclo (início da semana + número da unidade) é igual a *diasDecorridos* recebe a classe *today*, além da *past*. **Só vale com o ciclo em andamento** (hoje entre *dataInicio* e *dataFim*): num ciclo encerrado, *diasDecorridos* é igualado ao total de dias, e sem essa condição o último dia apareceria destacado. *Esta redação substitui a anterior: a regra .time-segment.today já existia no style.css, mas o código nunca a aplicava.*

- **Motor de Recuperabilidade (Regra dos 25%):** a cor da barra de gastos é dinâmica. Se o gasto ultrapassar a meta total do ciclo, a barra fica Vermelha. Se o excesso em relação ao previsto até hoje ultrapassar 25% da folga financeira que resta no ciclo, também fica Vermelha (Crítico); caso contrário, Amarela (Alerta). Se estiver dentro do previsto, Verde.

- **Regra da 1ª Parcela:** o Tracker captura automaticamente apenas a primeira parcela de compras parceladas/recorrentes. Edições em parcelas futuras (ex.: ajuste de centavos na parcela 7/10) são ignoradas para não distorcer o ciclo corrente.

- **Gestão de Vínculos:** permite remover itens do acompanhamento (✖) sem excluí-los das transações reais do Finan (para compras excepcionais pagas com reserva).

- **Setor de Ações:** botões unificados e coloridos no rodapé (Verde: Abrir, Amarelo: Editar, Azul: Valor Inicial, Vermelho: Encerrar). **Encerrar apaga** o ciclo e os seus vínculos (*ciclos_tracker* e *votos_tracker*), sem arquivamento.

**8. Despesas de terceiros e Relatórios / PDF Profissional**

- **Terceiros:** gerenciamento de compras feitas para outras pessoas, com dashboard de "Falta Receber" e controle de reembolso independente da fatura.

- **Acesso Direto:** o menu lateral leva diretamente à consulta de dívidas, com interface em Acordeão (expandir/recolher por pessoa) e Checkbox Mestre para reembolsos em lote.

- **Acordeão mantém as pessoas abertas (🆕 28/11/2026):** marcar um reembolso (inclusive pelo checkbox mestre), editar ou excluir uma despesa grava no Firestore, e a escuta em tempo real redesenha a lista inteira. Antes, o redesenho recolhia todas as pessoas, e o usuário precisava reabrir a lista a cada marcação. Agora *renderizarDividasDoMes* (*third-party.js*) anota em *state.pessoasTerceirosExpandidas* as pessoas abertas pelo clique no nome e as recria abertas, com a seta ▶ girada. **As pessoas abertas continuam abertas ao trocar de mês** (decisão do usuário); a anotação fica só na memória da sessão, e ao recarregar o app tudo volta recolhido.

- **Ordenação do detalhamento (🔄 setembro/2026):** no resumo de "Detalhamento" das Despesas de terceiros, a ordem é determinística — 1º "Ordinárias", sempre no topo; 2º os cartões, em ordem decrescente de valor, com desempate alfabético.

- **Categoria de cada despesa na lista (🆕 22/11/2026):** na lista de despesas de cada pessoa, cada item passou a ter três linhas: o nome (com a parcela, quando houver), a categoria e o valor. A categoria aparece como "Ordinária" ou "Cartão de crédito (nome do cartão)", com o nome buscado em *state.cartoes* pelo *cartaoId* gravado na despesa ("Cartão desconhecido" se não for encontrado). Fica entre o nome e o valor, em letra menor e cinza (classe *.divida-categoria*, em *style.css*), para não competir com o destaque do valor. Antes, a categoria e o cartão só eram usados nos totais do resumo do topo e não apareciam em nenhuma despesa individual. **Layout no celular (não remover):** no bloco *@media (max-width: 768px)* das Despesas de terceiros, a regra *.divida-terceiro-item .transaction-actions* aplica *width: auto*, *padding-top: 0* e *border-top: none*. Ela anula, só nesta lista, a regra geral de *.transaction-actions* para celular, feita para a lista de Transações (em que os botões descem para uma linha própria, com 100% da largura e linha superior). Sem essa anulação, os botões ✎ ✖, que aqui ficam **ao lado** do texto, espremiam a coluna de texto a cerca de 80px e quebravam nome, categoria e valor em várias linhas.

- **Drill-down total (🔄 ampliado em 2/9/2026):** **todas** as seções analíticas — Despesas, Patrimônio e também **Orçamentos** — abrem detalhamento ao clique, exibindo os itens e valores que compõem aquele número.

- **Parcelas que encerram no mês (🔄 ampliado às despesas ordinárias em 26/11/2026):** em *reports.js*, uma despesa parcelada é identificada como última parcela pelo critério *parcelaAtual === totalParcelas*. O resultado aparece em três lugares, **tanto para Cartão de Crédito quanto para Ordinárias**: no card "Parceladas" de cada categoria, uma linha verde logo abaixo do rótulo "Parceladas", com o valor entre parênteses ("🏁 X compras encerram este mês (R\$ …)" no cartão; "🏁 X despesas encerram este mês (R\$ …)" nas ordinárias, com singular quando é uma só); no topo do modal de detalhamento, um banner verde consolidado com a quantidade e "Liberando R\$ X"; e, ao lado de cada item na última parcela, a tag verde "Finaliza este mês". **As receitas parceladas ficam deliberadamente de fora.** *Esta redação substitui a anterior, em que o aviso valia apenas para o cartão.*

- **Sincronia temporal do drill-down (🔄 28/11/2026):** o detalhamento usa o ponteiro próprio do relatório (*state.reportDate*), que *popularModalRelatorio* sincroniza com o mês da Home a cada renderização do contexto Relatórios. Sem essa sincronização, o drill-down fica preso a um mês fixo — cuidado a preservar em qualquer alteração no fluxo de relatórios. *Esta redação substitui a anterior, que previa também a navegação independente pelas setas do antigo modal de relatórios, removido no Lote 3 da auditoria.*

- **Padronização das listas de detalhamento (🔄 28/11/2026):** no modal de detalhamento dos Relatórios, os itens aparecem em ordem **decrescente de valor**; nos detalhes de um orçamento (*\#listaGastosOrcamento*), vale a ordem por frequência (ver "Ordenação nos detalhes do orçamento"). O *cursor: pointer* e o efeito *hover* sinalizam os itens **clicáveis da tela de Relatórios** (*.relatorio-item-analise.clicavel*, *.relatorio-orcamento-item.clicavel*); os itens dentro dos modais não são clicáveis.

- **Conferência de Fatura:** seção que permite simular a diferença entre o banco e o app, com um checkbox para salvar o status de "Fatura Conferida", que exibe uma tag azul na Home.

- **Faturas só com despesas de terceiros (🆕 outubro/novembro de 2026; 🔄 28/11/2026; 🔄 02/12/2026):** quando o cartão era usado exclusivamente para compras de terceiros, a fatura não aparecia na lista de Transações da Home e havia o risco de o boleto vencer esquecido. Agora a rotina de faturas em *ui.js* consulta **tanto state.transacoes quanto state.dividasTerceiros**, e a fatura aparece com nome do cartão, data de vencimento e botão de conferência 🔍; o valor exibido é o das compras do usuário menos os ajustes (R\$ 0,00 quando não há ajustes) — sem afetar o Saldo do Mês na sidebar nem consumir receitas. No modal de conferência, as linhas "Minhas Compras", "Compras de Terceiros" e "Total Esperado" permitem bater o valor com o boleto do banco sem duplicidade e sem lançamentos fictícios para forçar a fatura a aparecer. O checkbox de fatura paga na Home (*atualizarStatusPagoFatura*, em *cards.js*) grava o campo *paga* nas transações do usuário e o campo *faturaPaga* nas dívidas de terceiros daquele cartão e mês. **Cartões excluídos (🔄 02/12/2026):** o trecho que monta as faturas só com despesas de terceiros não descarta mais o cartão excluído a partir do mês de corte; a fatura aparece em todo mês com compras de terceiros, com R\$ 0,00 e a tag "Excluído", para não ser esquecida (decisão do usuário). O trecho das faturas com compras do usuário mantém o corte, que não esconde nada na prática, porque o Soft Delete de Cartões apaga essas compras a partir do mês de corte. *Esta redação substitui a anterior, em que a fatura do cartão excluído sumia de Transações a partir do mês de corte, mesmo com compras de terceiros a pagar.*

- **PDF Profissional:** layout com bordas de destaque, ordenação analítica (maiores valores no topo em todas as seções) e somatórios em todos os grupos.

- **Paridade com o contexto Relatórios (🆕 agosto/2026):** o PDF replica exatamente as sete variáveis exibidas no menu Relatórios (Receitas Totais, Resgates, Despesas Totais, Aportes, Amortizações, Saldo Final e Saldo Real), por consumir o mesmo motor de cálculo centralizado. **Transporte de saldo (🆕 29/11/2026):** quando há transporte no mês, o Resumo Geral dos dois ganha as linhas do transporte (o recebido no topo; o enviado antes do Saldo Final). No PDF, a cor do transporte é declarada na própria célula. **Cores do Saldo Final e do Saldo Real no PDF (🔄 29/11/2026):** também declaradas na própria célula (*styles.textColor*), em três cores (ver "Três cores dos saldos"). **Não usar *didDrawCell* para colorir texto:** esse gancho roda depois de a célula ser desenhada, e a biblioteca (jsPDF-autotable) redefine a cor antes de desenhar cada célula; por isso a cor aplicada ali era ignorada e esses dois valores sempre saíram pretos. O bloco de cor em *didDrawCell* foi removido (ficou só a barrinha cinza à esquerda de cada linha). *Esta redação substitui a anterior, que registrava a cor do Saldo Final e do Saldo Real como "a conferir"; o usuário confirmou num PDF que eles saíam pretos.*

- **Fidelidade Histórica (🔄 reforçada em setembro/2026; 🔄 28/11/2026):** o PDF de um mês passado exibe a Posição Patrimonial Acumulada fiel àquele período e **oculta as contas ainda não nascidas** (e as categorias de ativo com saldo zero). **Contas encerradas (🔄 28/11/2026; 🔄 01/12/2026):** o PDF usa o mesmo filtro da árvore da Home (*contaVisivelNoMes*, que desde 01/12/2026 fica em *patrimony.js*): a conta entra a partir do *mesAnoCriacao* e até o mês do encerramento (*mesAnoExclusao*, Soft Delete de patrimônio), saindo do estoque do PDF a partir do mês seguinte. *Esta redação substitui a anterior, que registrava como pendente o filtro só por mesAnoCriacao: as contas encerradas com saldo continuavam no estoque do PDF nos meses seguintes ao encerramento.* **Saldo Real na Posição Acumulada (🔄 01/12/2026):** os saldos da tabela vêm de *obterSaldoRealItemNoMes* (*patrimony.js*), com a mesma regra da árvore em modo Saldo Real: meses passados usam o mês inteiro; o mês atual e os futuros, só as operações com *dataOperacao* até hoje, sem as agendadas. Nesses meses, uma nota em itálico abaixo da nota das contas de Formação de Ativos informa "Saldos reais em DD/MM/AAAA, sem operações agendadas.". Os números de movimento do mês (Aportes do Resumo Geral e os cards da Posição patrimonial mensal) continuam com o mês inteiro. *Antes, a tabela usava o mês inteiro também no mês atual, incluindo aportes agendados para depois de hoje (decisão do usuário: o relatório mostra a posição real do dia).*

- **Conformidade do PDF com a Regra de Ouro 8 (🔄 setembro/2026; 🔄 01/12/2026):** o *export.js* não calcula saldos de estoque por conta própria: consome as funções de *patrimony.js* — *obterSaldoRealItemNoMes* (Posição Acumulada) e *calcularCrescimentoPatrimonial* (TCP) —, que por sua vez usam a função oficial *obterSaldoItemAteMes*. Isso eliminou os loops manuais de cálculo de saldo que violavam a fonte única da verdade e ignoravam o corte temporal.

- **Destaque dos orçamentos fixos na tela de Relatórios (🆕 setembro/2026; 🔄 28/11/2026):** na Análise de Orçamentos da **tela de Relatórios** (*reports.js*, não no PDF), *Gastos Ordinários* (*isFixedOrdinary*, classe *.orcamento-item-ordinario*) fica travado no topo da lista por *sort* e recebe fundo azul claro suave (#ebf5fb), preservando a borda padrão para não concorrer com a barra azul dos títulos de seção; *Outros Gastos* (*isFixed*) vem logo depois, com a classe *.orcamento-item-outros* e fundo laranja suave (#fff5eb), na mesma identidade já usada nas telas de Transações e Orçamentos. No PDF, a tabela de Orçamentos é ordenada apenas pelo previsto (decrescente), sem fixar os orçamentos do sistema no topo.

- **Métrica "Saldo nos cartões" (🆕 setembro/2026; 🔄 28/11/2026):** na **tela de Relatórios** (não no PDF), inserida na linha de TOTAIS, entre "Gasto" e "Saldo total", somando o saldo exclusivamente dos orçamentos de cartão de crédito (*!orc.isFixedOrdinary*), com cor dinâmica em três cores (ver "Três cores dos saldos"). Mostra de imediato a folga de compras no cartão até o fechamento do ciclo.

- **Crescimento patrimonial em Relatórios (🆕 01/12/2026):** na seção "Análise de Patrimônio" da **tela de Relatórios**, bloco "Resgates e Performance", logo abaixo de "Taxa de Investimento Líquido", a linha "Crescimento patrimonial" mostra a TCP do mês (nome curto escolhido pelo usuário; o nome completo, "Taxa de crescimento patrimonial no ciclo (somente Formação de Ativos)", aparece ao passar o mouse). O valor vem da mesma função do PDF (*calcularCrescimentoPatrimonial*), e os dois são sempre iguais (ver "TCP — metodologia vigente").

- **Rótulos (🔄 setembro/2026; 🔄 28/11/2026):** na **tela de Relatórios**, "Prev:" foi substituído por **"Previsto:"** em todas as linhas de orçamento e na linha de totais; o somatório geral passou a chamar-se **"Saldo total:"**, mantendo o cálculo inalterado. O PDF usa colunas PREVISTO / GASTO / SALDO e uma linha TOTAL.

- **Design em containers do PDF (🆕 setembro/2026; 🔄 28/11/2026):** as tabelas do PDF usam a constante *COLOR_BG_SECTION = \[248, 250, 252\]* no corpo e linhas de TOTAL em \[240, 243, 246\]; as barras de título das seções usam *COLOR_BG_HEADER = \[241, 244, 247\]*. Só as tabelas com cabeçalho de colunas — Orçamentos e Posição Acumulada — usam \[238, 242, 246\] no *head*. As seções são Resumo Geral, Receitas, Orçamentos, Despesas, Posição patrimonial mensal (com os indicadores) e Posição Acumulada. Os respiros entre seções ficam no branco puro da folha, o que transforma cada seção em um bloco visual.

- **Alinhamento numérico dos cabeçalhos (🔄 corrigido em setembro/2026):** no jsPDF-autotable, as colunas numéricas de Orçamentos (PREVISTO, GASTO, SALDO) e de Patrimônio (SALDO ACUMULADO) têm estilo explícito *{ halign: "right" }* também no *head*, alinhando o cabeçalho aos valores.

- **Nota gerencial na tabela de Ativos (🆕 setembro/2026):** antes da tabela, em itálico: "Demonstrativo restrito às contas de Formação de Ativos (não inclui contas de Recursos para Amortização)." O cabeçalho da coluna foi simplificado para CONTA.

- **Duas casas decimais (🔄 setembro/2026; 🔄 28/11/2026; 🔄 29/11/2026):** o Índice de Destinação para Amortização, a Taxa de Investimento Líquido e a TCP são escritos com duas casas e "%" pela função *formatarPercentual* (*utils.js*), no PDF e, no caso da Taxa de Investimento Líquido e da TCP, também na tela de Relatórios (🔄 01/12/2026); o Índice de Destinação existe só no PDF. A função arredonda para duas casas e elimina o "zero negativo", para que resíduos minúsculos (ex.: uma TCP que deveria ser zero, calculada a partir de saldos com resíduos de centavos) não apareçam como "-0.00%". O formato continua com ponto decimal (ex.: 12.35%). *Esta redação substitui a anterior, em que os percentuais eram escritos com .toFixed(2), que mostrava "-0.00%" nesses casos.*

- **Foco em Ativos e Legendas Gerenciais (🔄 28/11/2026):** a Posição Patrimonial **Acumulada** do PDF é focada em **Ativos**. A Posição patrimonial **mensal** mostra os cards "Formação de Ativos" e "Recursos para Amortização", os indicadores e, abaixo deles, as legendas gerenciais explicativas (a, b, c). **Resgates por natureza (🔄 28/11/2026):** cada card mostra os aportes e os resgates das contas da sua natureza e o Investimento Líquido = aportes − resgates daquela natureza. Os valores vêm do motor: *totalAportesAtivos* / *totalAportesReducao* e *totalResgatesAtivos* / *totalResgatesReducao* (ver "Natureza dos aportes e resgates"); os dois cards somam exatamente os totais da tabela abaixo deles. *Esta redação substitui a anterior, que registrava como pendente o card "Formação de Ativos" somando os resgates de todas as contas (inclusive as de Recursos para Amortização) e o card "Recursos para Amortização" com "Resgates" fixo em R\$ 0,00 no código.*

**9. Fluxos Blindados de Formulário (🆕 2/9/2026)**

Os formulários passaram a se abrir já contextualizados, reduzindo cliques e impedindo escolhas inválidas:

- **Edição de orçamentos (🔄 28/11/2026):** o fluxo foi padronizado com o das transações. Ao clicar em editar (✎), o sistema pergunta **primeiro o escopo** — "Alterar APENAS este mês" ou "Alterar ESTE e os PRÓXIMOS meses" (com "Voltar / Desistir") — e só então abre o formulário.

- **Atalho Pix/Débito (💸):** abre o modal com Tipo, Categoria e Frequência bloqueados (*disabled*), liberando apenas Nome, Valor e Data.

- **Despesa de terceiro e títulos do formulário (🔄 28/11/2026):** o modal oculta os campos "Tipo" e "Orçamento" e exibe o título específico "Nova despesa de terceiro". O título (*\#modalNovaTransacaoTitulo*) é restaurado a cada abertura por *resetModalNovaTransacao*: "Nova transação" ou, com *state.isModoTerceiros* ligado, "Nova despesa de terceiro". Os fluxos especiais trocam o título **depois** do reset — "Nova Transação (Pix/Débito)" no 💸, "Nova Despesa: (cartão)" no ➕ e "Aporte: (conta)" etc. nas operações de patrimônio —, e *preencherModalParaEdicao* usa "Editar transação" ou "Editar operação patrimonial". *Esta redação substitui a anterior, que registrava como pendente o título que nunca voltava ao padrão: o formulário comum herdava o título do último fluxo especial.*

- **Operações patrimoniais:** os ícones ⊕ ⊖ ≈ ↓ da árvore abrem o modal com Conta e Operação preenchidas e travadas, com o cursor no campo Valor.

- **Edição de parcelas (🆕 26/11/2026):** ao editar uma receita, despesa ordinária ou despesa de cartão **parcelada**, *preencherModalParaEdicao* (*transactions.js*) abre o formulário com "Cadastrar por" em **"Valor da parcela"** (o campo Valor mostra o valor da parcela, e na edição ele é gravado exatamente como digitado, sem divisão) e **trava** (*disabled*) os campos "Quantidade de parcelas" e "Parcela atual". Razão: alterar a contagem na edição não cria nem apaga parcelas — apenas mudaria o nome exibido ("3/6" → "3/8"). Para mudar a quantidade de verdade, exclui-se a série e cadastra-se de novo. As travas de edição **não** se aplicam aos aportes parcelados de Patrimônio.

  - **Reset obrigatório (não remover):** *resetModalNovaTransacao* reabilita esses campos e devolve o "Cadastrar por" da receita, da ordinária e do cartão a "Valor total". Sem isso, depois de uma edição, o próximo cadastro novo (inclusive de despesa de terceiro, cujo *third-party.js* lê os mesmos campos da ordinária e do cartão) herdaria "Valor da parcela" e deixaria de dividir o valor.

**10. Backup local em .json (🆕 22/11/2026)**

Segundo backup dos dados, guardado no computador do usuário, complementar ao Firestore. **Razão:** as cópias que o Google mantém do Firestore são espelhos, e não backups — uma exclusão (como a do Soft Delete de cartões, que apaga compras de forma irreversível) ou um bug que grave valores errados é replicado em todas elas. O arquivo .json é uma fotografia congelada, imune ao que acontecer depois no banco.

- **Botão:** "💾 Baixar backup" (*\#btnBaixarBackup*), no rodapé da sidebar, entre o botão de abrir/fechar todos os orçamentos e o "Sair". O clique é registrado em *main.js* e executa *baixarBackupJson*, do módulo **backup.js**.

- **Leitura direta do Firestore (não ler do state):** o backup consulta o documento *users/{uid}* e as suas **12 subcoleções** — *transacoes*, *orcamentos*, *orcamentosFechados*, *cartoes*, *ajustesFatura*, *faturasConferidas*, *dividasTerceiros*, *pessoas*, *patrimonioCategorias*, *patrimonioSubcategorias*, *ciclos_tracker* e *votos_tracker*. O *state* não serve de fonte, porque só contém os meses já carregados (*mesesCarregados*).

- **Alerta de manutenção:** ao criar uma **nova coleção** no Firestore, acrescentá-la à constante *COLECOES_BACKUP*, em *backup.js*. Caso contrário, ela ficará fora do backup silenciosamente.

- **Formato do arquivo:** *finan-backup-AAAA-MM-DD.json*, com a data local do dispositivo. Contém um cabeçalho (*app*, *versaoBackup*, *geradoEm*, *usuario*), o *perfil* (dados do documento do usuário), os *totais* (quantidade de registros por coleção, para conferência rápida) e as *colecoes*, em que cada documento leva o seu *id* — indispensável para preservar os vínculos (*orcamentoId*, *cartaoId*, *pessoaId* etc.). Os *Timestamps* do Firebase são convertidos em texto ISO; os demais campos saem exatamente no formato gravado pelo app.

- **Tudo ou nada:** se a leitura de qualquer coleção falhar, nenhum arquivo é gerado e o usuário é avisado, para que nunca se guarde um backup incompleto sem saber. Durante a geração, o botão fica travado com o texto "Gerando backup…", impedindo cliques múltiplos.

- **Somente download:** não há rotina de restauração no app. Se um dia for necessária, deverá ser tratada como tarefa à parte (por gravar no banco), testada antes na conta reserva.

- **Lembrete de 30 dias:** após gerar o arquivo, o sistema grava o campo *ultimoBackup* no documento do usuário, com a hora do **dispositivo** (*firebase.firestore.Timestamp.now()*) — e não *serverTimestamp*, que chega nulo no snapshot local e faria a frase piscar "Nenhum backup realizado". O ouvinte já existente do documento do usuário, em *main.js*, chama *exibirLembreteBackup*, que preenche *\#lembreteBackupDisplay*, logo abaixo do botão: "Último backup em DD/MM/AAAA." em cinza até 30 dias; "⚠️ Último backup há X dias." ou "⚠️ Nenhum backup realizado." em laranja (\#f39c12, classe *.backup-atrasado*). A data fica no Firestore, e não no *localStorage*, para valer em todos os aparelhos.

- **Exceção deliberada ao Carimbo de Última Atualização (não "corrigir"):** *baixarBackupJson* **não** chama *registrarUltimaAlteracao*, porque o backup não altera nenhum dado financeiro. A "Última Atualização" da sidebar deve continuar indicando a última alteração real.

**11. Porteiro de atualizações — service worker (🆕 22/11/2026)**

Faz o app abrir sempre na versão mais recente publicada. **Razão:** no atalho da tela de início do iPhone, as alterações publicadas no *main* demoravam a aparecer, mesmo fechando o app, porque o navegador reaproveitava a cópia antiga dos arquivos guardada no aparelho.

- **Arquivo:** *sw.js*, na raiz do projeto. É registrado por um pequeno bloco no fim do *index.html*, logo depois do *js/main.js*, com caminho relativo ("sw.js"), o que faz valer tanto no GitHub Pages (subpasta */finan/*) quanto no Live Server. Se o navegador não suportar ou o registro falhar, o app funciona normalmente e só um aviso aparece no console ("Porteiro de atualizações não registrado").

- **Estratégia "rede primeiro":** para cada leitura (*GET*) de arquivo do próprio Finan, o *sw.js* consulta o servidor com *cache: "no-cache"*. Se o arquivo não mudou, o servidor só confirma, sem baixá-lo de novo. Uma cópia é guardada no cache "finan-arquivos" e usada **somente sem internet**, o que permite abrir o app offline (os dados do Firebase continuam exigindo conexão para atualizar).

- **Fora do alcance do porteiro:** requisições de outros endereços (Firebase, login, Google Fonts, jsPDF) e tudo que não for *GET* seguem direto para a internet, sem interferência.

- **Ativação imediata:** *skipWaiting* na instalação e *clients.claim* na ativação fazem a versão nova do porteiro assumir sem esperar o fechamento das abas.

- **Por que não usar números de versão nos nomes dos arquivos (*style.css?v=2*):** o app tem 18 módulos que se importam entre si. Seria preciso alterar dezenas de importações a cada publicação, e um descuido faria o navegador carregar **duas cópias** do mesmo módulo (por exemplo, dois *state.js* independentes), quebrando o app silenciosamente.

- **Alerta de manutenção (não apagar o sw.js):** se um dia o porteiro precisar ser retirado, não basta apagar o arquivo, porque o navegador mantém o porteiro já instalado nos aparelhos. É preciso antes publicar uma versão do *sw.js* que se desinstale e só depois removê-lo.

- **Conferência no navegador:** F12 › aba "Aplicativo" (no Edge, pelo botão "+" da barra de ferramentas) › "Service workers", que deve mostrar *sw.js* "ativado e está em execução".

**📊 REGRAS DE CÁLCULO E GESTÃO PATRIMONIAL**

**1. Motor de Cálculo Centralizado — Single Source of Truth (🆕 agosto/2026)**

O módulo **reports.js** abriga a função soberana *obterDadosFinanceirosAgrupados(date)*, o "cérebro" matemático único do app, que alimenta com os mesmos números:

- o **Resumo Financeiro** da sidebar (consumido por *ui.js*);

- o contexto de **Relatórios** na Home;

- a **exportação do PDF Profissional** (*export.js*).

*Nota histórica: uma contextualização anterior referiu-se a esta função como "obterResumoFinanceiro". O nome vigente no código é obterDadosFinanceirosAgrupados.*

**Regras do motor:**

- **Aportes como saída bruta:** os aportes (operação *aporte*) são tratados como **saídas brutas do caixa mensal**.

- **Natureza dos aportes e resgates (🔄 28/11/2026):** a função auxiliar interna *obterNaturezaTransacao(t)* descobre a natureza ("ativo" ou "passivo") de uma operação consultando primeiro a árvore viva (subcategoria → categoria → *cat.tipo*) e, só se a conta não for encontrada, usa a propriedade *t.natureza* **gravada na própria transação**. Ela serve apenas para separar *totalAportesAtivos* de *totalAportesReducao* e *totalResgatesAtivos* de *totalResgatesReducao* (os de Redução são o total menos os de Ativos, para que as duas partes somem exatamente o total), usados nos cards da Posição patrimonial mensal do PDF; os totais de Aporte e Resgate não dependem da natureza. *Esta redação substitui a anterior, em que só os aportes eram separados por natureza.*

- **Paridade total com o PDF:** o extrato em PDF foi reestruturado para replicar exatamente as **sete variáveis** do contexto Relatórios: Receitas Totais, Resgates, Despesas Totais, Aportes, Amortizações, Saldo Final e Saldo Real.

- **Implicação prática:** qualquer nova exibição de números financeiros deve consumir essa função, em vez de recalcular por conta própria — sob pena de as três telas voltarem a divergir.

- **Gasto de cada orçamento (🆕 29/11/2026):** a regra do gasto de um orçamento no mês está escrita **uma única vez**, na função exportada *calcularGastoDoOrcamento(orc, transacoesDoMes, idsOrcamentosDoMes)* (*reports.js*): compras ligadas ao orçamento (*orcamentoId*) + compras de cartão órfãs, se for "Outros Gastos" (*isFixed*; órfã é a compra sem orçamento ou ligada a orçamento que não é do mês) + despesas ordinárias, se for "Gastos Ordinários" (*isFixedOrdinary*). Os valores são somados como número (*Number(t.valor) \|\| 0*), e o resultado é arredondado para centavos (*arredondarCentavos*; ver "Valores arredondados para centavos"). O motor a usa no laço dos orçamentos do mês e devolve o resultado em **gastoPorOrcamento** (id do orçamento → gasto), que é o que a linha de cada orçamento na Home (*ui.js*), a Análise de Orçamentos dos Relatórios (*reports.js*), a tabela de Orçamentos do PDF (*export.js*) e o 🎯 no mês aberto (*budgets.js*) exibem — nenhum deles calcula o gasto por conta própria. A única chamada direta à função fora do motor é a do 🎯 nos meses futuros, cujas transações vêm do Firestore e não estão na memória lida pelo motor. **Atenção ao modal de detalhes do orçamento:** a lista de compras (*abrirModalDetalhesOrcamento*, *budgets.js*) tem critério próprio e conta uma vez a despesa ordinária ligada diretamente a "Gastos Ordinários", enquanto a soma a conta duas vezes (pela ligação e por ser ordinária). Só ocorre em lançamentos antigos; a soma foi mantida como era, por decisão do usuário. *Antes, a mesma regra estava escrita em sete lugares (motor, Home, Relatórios, PDF e três trechos do 🎯), o que permitiu a divergência da pendência 4.*

- **Valores arredondados para centavos (🆕 29/11/2026):** o computador guarda os números em base 2, em que valores como 0,10 e 0,20 não têm representação exata; somas de centavos deixavam resíduos minúsculos (ex.: 0,30 − (0,10 + 0,20) = −0,0000000000000000555), e um saldo zerado aparecia ora "R\$ 0,00" verde, ora "-R\$ 0,00" vermelho, conforme o resíduo de cada mês. Por isso o motor devolve **todos os totais em reais arredondados para centavos** (receitas, resgates, aportes, amortizações, despesas, totais e gasto de cada orçamento, Saldo do Mês, Saldo Real e Investimento Líquido; a Taxa de Investimento, que é percentual, não), pela função *arredondarCentavos* (*utils.js*), que arredonda para duas casas e elimina o "zero negativo" do JavaScript (que também seria escrito "-R\$ 0,00"). Os cálculos internos do motor não mudaram. Contas feitas nas próprias telas a partir desses valores também passam por ela: o Restante de cada orçamento na Home (*ui.js*) e o Saldo de cada linha, o "Saldo nos cartões" e o "Saldo total" da Análise de Orçamentos (*reports.js*). **Proteção geral:** *formatCurrency* (*utils.js*) escreve como "R\$ 0,00" qualquer valor menor que meio centavo, nunca "-R\$ 0,00", inclusive nas telas que não passam pelo motor (Patrimônio, faturas, Despesas de terceiros).

- **Transporte de saldo no motor (🆕 29/11/2026):** *transporteRecebido* e *transporteEnviado* (com sinal, arredondados para centavos) entram só no Saldo do mês e no Saldo Real; ver "Transporte de saldo", item 3 da Lógica de Funcionamento.

- **Dois motores distintos, não confundir:** o motor descrito acima, em *reports.js*, calcula o **fluxo do mês** (resumo financeiro, relatórios e PDF). O cálculo do **estoque patrimonial** de cada conta é feito pela função *obterSaldoItemAteMes*, em *patrimony.js*, segundo a fórmula: Saldo = Saldo Inicial + Aportes − Resgates + Ajustes − Amortizações.

**2. Fluxo Contábil das Operações**

- **Aporte:** saída de caixa do mês (reduz o saldo mensal) e entrada no estoque (aumenta o saldo do item).

- **Resgate:** saída do estoque (reduz o saldo do item) e entrada de caixa no mês (aumenta o saldo mensal).

- **Ajuste:** altera apenas o estoque (valorização/juros), sem qualquer efeito sobre o saldo mensal.

- **Amortização:** neutra para o saldo mensal e dedutiva para o estoque — o dinheiro já havia saído do caixa quando do aporte.

**3. Indicadores de Performance (TCP e Índices)**

- **TCP (Taxa de Crescimento Patrimonial no Ciclo):** calculada **exclusivamente** sobre as contas de Formação de Ativos, ignorando por completo as de Recursos para Amortização.

- **TCP — metodologia vigente (🔄 setembro/2026; 🔄 28/11/2026; 🔄 01/12/2026):** calculada **uma única vez**, pela função *calcularCrescimentoPatrimonial(mesAno)* (*patrimony.js*), que devolve *saldoInicial*, *saldoFinal* e *percentual*, e exibida no PDF (*export.js*, linha "TAXA DE CRESCIMENTO PATRIMONIAL NO CICLO" da Posição Acumulada) e na tela de Relatórios (*reports.js*, linha "Crescimento patrimonial"; ver item 8). O sistema consome o fechamento do mês anterior (S inicial) e o do mês consultado (S final), com proteção de dia 1 para evitar *month overflow*. **Saldo Real (🔄 01/12/2026):** os dois saldos vêm de *obterSaldoRealItemNoMes* (*patrimony.js*): meses passados usam o mês inteiro; o mês atual e os futuros, só as operações com data até hoje, sem as agendadas — a mesma regra da árvore em modo Saldo Real. *Antes, a TCP existia só no PDF, calculada dentro do export.js com o mês inteiro, incluindo aportes agendados para depois de hoje.* **Contas consideradas (🔄 28/11/2026):** o S final soma as contas de ativos visíveis no mês consultado, e o S inicial, as visíveis no mês anterior — exatamente o fechamento mostrado naquele mês. Assim, uma conta encerrada no mês anterior ainda entra no S inicial, mas não no S final, e a TCP registra a queda se ela foi encerrada com saldo. A variação ΔS = S final − S inicial captura de uma só vez novos aportes em ativos, rendimentos e juros (Ajustes de Valor ≈), resgates e o saldo de contas abertas no mês. **Fórmula:** TCP = (ΔS / S inicial) × 100, com *fallback* de 100,00% quando S inicial é zero ou negativo e S final \> 0 (0% se S final também não for positivo). *Esta metodologia substitui a anterior, que reconstruía o saldo inicial revertendo Aportes, Resgates, Ajustes e Amortizações a partir do saldo final.*

- **Índice de Destinação para Amortização:** Amortizações / (Resgates + Amortizações). Calculado e exibido **só no PDF** (*export.js*).

- **Investimento Líquido (🔄 28/11/2026):** **Aportes − Resgates**, em reais (*investimentoLiquido*, em *obterDadosFinanceirosAgrupados*). A **Taxa de Investimento Líquido** é (Aportes − Resgates) / Receitas × 100 (*taxaInvestimento*; 0 quando não há receitas). Nenhum dos dois inclui os Ajustes. *Esta redação substitui a anterior, que dava a fórmula "(Aportes − Resgates + Ajustes) / Receitas", inexistente no código.*

**🛠️ TECNOLOGIAS E FERRAMENTAS**

- **Ambiente:** VS Code e GitHub (versionamento).

- **Banco de Dados/Auth (🔄 28/11/2026):** Firebase (Firestore e Firebase Auth). Escutas em tempo real (*onSnapshot*) para o documento do usuário, orçamentos, orçamentos fechados, cartões, ajustes de fatura, faturas conferidas, despesas de terceiros, pessoas, categorias e itens do patrimônio, **transações patrimoniais** (*tipo == "patrimonio"*) e ciclos e vínculos do Tracker. As demais transações são lidas **mês a mês** (*get*), conforme a navegação (*mesesCarregados*).

- **Interface:** HTML5, CSS3 (Flexbox/Grid), JavaScript Moderno (ESM). Design baseado em "baldes" visuais, contextos nativos na Home, empilhamento de modais (*stacking*) nos fluxos remanescentes e identidade visual por cores (ver "Identidade Visual por Cores", item 5).

- **Motores de PDF:** jsPDF e autoTable.

**📂 ESTRUTURA TÉCNICA (ARQUIVOS E MÓDULOS)**

**Convenções de Interface, Ordenação e Reatividade**

- **Ordenação Master (Home) (🔄 28/11/2026; 🔄 29/11/2026):** 1º Tipo (Transporte de saldo recebido \> Receitas \> Orçamentos \> Despesas \> Transporte de saldo enviado — *ordemMaster* 0 a 4); 2º, entre orçamentos, a prioridade dos fixos (ver item seguinte); 3º Data (crescente); 4º Valor (decrescente). Na aba Patrimoniais, todos os itens têm o mesmo tipo e ficam ordenados por data e valor. *Esta redação substitui a anterior, que citava uma "Prioridade Patrimonial (Aporte \> Amortização \> Resgate)" que não existe no código.*

- **Prioridade dos orçamentos fixos na Home (🔄 novembro/2026):** dentro do bloco de ordenação de *itensParaRenderizar*, em *renderizarTransacoesDoMes* (**ui.js**), quando os dois itens comparados são do tipo *CONSTS.TIPO_RENDERIZACAO.ORCAMENTO* o sistema aplica prioridade absoluta **antes** do critério de data ou valor: 1º "Gastos Ordinários" (*isFixedOrdinary*), 2º "Outros Gastos" (*isFixed*), 3º os demais orçamentos, por *valorTotalOrcamento* decrescente. O algoritmo antes verificava apenas o *isFixedOrdinary*, de modo que um orçamento comum com previsto maior que o de "Outros Gastos" o ultrapassava na lista (por exemplo, o Supermercado depois de quitado um financiamento). Com a correção, a ordem ficou idêntica na Home (*ui.js*), no contexto de Relatórios (*reports.js*) e no gerenciador de Orçamentos (*budgets.js*).

- **Ordenação nos detalhes do orçamento (🔄 setembro/2026):** na lista *\#listaGastosOrcamento*, do modal *\#modalDetalhesOrcamento*,, as compras vinculadas seguem a mesma hierarquia já usada na fatura do cartão — 1º Recorrentes, 2º Parceladas, 3º Únicas —, com desempate dentro de cada grupo pelo valor em ordem decrescente.

- **Privacidade — olho em SVG e correção do placeholder (🔄 22/11/2026):** o botão *\#btnToggleVisibility* (*index.html*) voltou a exibir um olho, agora em **dois desenhos vetoriais (SVG)** em vez de emoji: *.icone-olho-aberto* (valores visíveis) e *.icone-olho-riscado* (valores ocultos). O ícone indica o **estado atual**, e a troca é feita só pelo CSS, a partir da classe *.values-hidden* no *body*.

  - **Visual padronizado:** fundo azul-marinho \#2c3e50 (hover \#1a252f), ícone branco de 22px, altura de 36px e cantos de 4px, na mesma linha dos botões 💸 (laranja) e "Hoje" (azul).

  - **Estado do botão:** *renderizarEstadoVisibilidade* (*ui.js*) não aplica mais opacidade 0.5 ao botão; passou a alternar o *title* entre "Ocultar valores" e "Mostrar valores". A preferência continua salva em *localStorage* ("finanValuesHidden").

  - **Três cores dos saldos (🆕 29/11/2026):** o Saldo do mês da sidebar usa verde (positivo), vermelho (negativo) e azul \#3498db (exatamente zero). Por decisão do usuário, a mesma regra vale para os orçamentos: o "Restante" de cada orçamento na Home (classe *.orcamento-restante.zerado*, em *style.css*, ao lado da *.negativo*) e, na Análise de Orçamentos dos Relatórios, o Saldo de cada linha, o "Saldo nos cartões" e o "Saldo total" (função local *corDoSaldo*, em *popularModalRelatorio*). Antes, o zero dos orçamentos aparecia em verde. **Saldo Final e Saldo Real (🔄 29/11/2026):** no Resumo Geral dos Relatórios e do PDF, também em três cores. A regra está numa função única, *corDoSaldo* (*utils.js*), usada pelos Relatórios (Resumo Geral e Análise de Orçamentos) e pelo PDF (convertida para RGB). *Esta redação substitui a anterior, em que o Saldo Final e o Saldo Real tinham duas cores (verde para zero ou positivo, vermelho para negativo); no PDF, nem essas apareciam (ver "Paridade com o contexto Relatórios").* O zero só é exatamente zero graças ao arredondamento para centavos (ver "Valores arredondados para centavos", nas Regras do motor).

  - **Cor do Saldo do mês ao mostrar os valores (🆕 22/11/2026, não remover):** *atualizarResumoFinanceiro* (*ui.js*) só pinta o Saldo do mês (verde, vermelho ou azul) quando os valores estão visíveis; com os valores ocultos, deixa o saldo sem cor. Por isso, o ouvinte do botão do olho, em *main.js*, chama *ui.atualizarResumoFinanceiro()* logo depois de *renderizarEstadoVisibilidade*. Sem essa chamada, quando o app abria com os valores ocultos (preferência salva no aparelho) e o usuário abria o olho, o saldo aparecia branco até o resumo ser recalculado por outro motivo.

  - **Placeholder sobreposto (não reverter):** o "R\$ ●●●●●●" (pseudo-elemento *::before*) é posicionado com *position: absolute; top: 0; right: 0; white-space: nowrap* sobre o valor original transparente, que recebe *position: relative*. Antes, o placeholder era desenhado **ao lado** do valor transparente, somando as duas larguras: isso quebrava em duas linhas os nomes do Resumo Financeiro da sidebar e deslocava as bolinhas para a esquerda na Home.

  - **Resumo Financeiro da sidebar:** o placeholder usa cor clara \#ecf0f1 (o \#333 ficava quase invisível no fundo \#2c3e50) e versão mais curta, "R\$ ●●●●●", em 0.85em, para não encostar nos rótulos da coluna estreita. Na Home, a cor \#333 foi mantida.

  - **Olho em todos os menus (🆕 01/12/2026):** com o olho fechado, **nenhum valor em reais fica à vista** em nenhum menu. Além da lista de Transações e do Resumo Financeiro (regras acima, mantidas como estavam), passam a ser ocultados os valores de Relatórios (inclusive o modal de detalhamento), Patrimônio (árvore, Patrimônio Acumulado Total e extrato da conta), Orçamentos (lista, modal de detalhes e modal do 🎯), Cartões de crédito (total de cada cartão, total geral, fatura, conferência e ajustes), Despesas de terceiros, Ciclos dos cartões, resultados da busca, modal do Transporte de saldo, lista de parcelas de uma série e o aviso "Saldo Atual neste Item" do formulário de resgate. **Ficam visíveis, por decisão do usuário:** os percentuais e as barras de progresso (mostram proporções, não valores), os valores dentro dos campos editáveis dos formulários, a mensagem de diferença da conferência de fatura e o PDF. **Limitação conhecida:** os Ajustes de Valor do patrimônio guardam o saldo no próprio nome ("Ajuste (Saldo Final: R\$ …)"), e esse nome aparece com o valor nos resultados da busca.

    - **Como funciona:** a função *valorPrivado(valor)* (*utils.js*) devolve o valor formatado em duas partes, dentro de *.valor-privado*: o valor real (*.valor-real*) e o placeholder fixo "R\$ ●●●●●●" (*.valor-oculto*). No *style.css*, o placeholder fica escondido normalmente; com *.values-hidden* no *body*, o valor real some e o placeholder aparece no lugar, como texto comum da linha e na mesma cor do valor (herdada). Por gerar HTML, *valorPrivado* só é usada em conteúdo montado por *innerHTML*; os campos que antes recebiam o valor por *textContent* (detalhes do orçamento, 🎯, conferência e ajustes da fatura, Patrimônio Acumulado Total e Transporte de saldo) passaram a recebê-lo por *innerHTML*. *formatCurrency* continua igual e segue em uso no PDF, em mensagens, nos campos de formulário e nas telas cobertas pelas regras antigas.

    - **Ao criar uma nova exibição de valor em reais:** usar *valorPrivado* em vez de *formatCurrency*, para que o valor também seja ocultado pelo olho.

    - **Não voltar à técnica de sobreposição com corte:** a primeira versão deixava o valor transparente e desenhava as bolinhas por cima, cortadas na largura do valor; a última bolinha aparecia pela metade, sobretudo nos valores grandes e em negrito do Patrimônio. A troca de uma parte pela outra não corta nada.

- **Barra de Navegação Temporal Fixa — Sticky Month Bar (🆕 setembro/2026):** o conjunto de navegação de ciclo **\< \[Mês/Ano\] \>** foi isolado no container *.sticky-month-bar*, posicionado logo abaixo do *.main-header*, no topo do *.main-content*. Por ser elemento soberano do layout principal, **atende automaticamente todas as telas da Home** (Transações, Relatórios, Patrimônio, Orçamentos, Cartões, Terceiros etc.) sem duplicação de código. O ganho é ergonômico: o usuário avança ou retrocede ciclos de qualquer ponto da página, sem rolar de volta ao topo depois de analisar listas longas ou rodapés de relatórios.

  - **Separação de componentes:** o título, a logo e os botões de utilidade (💸 Pix/Débito, olho de Privacidade e Hoje) permanecem no fluxo normal e sobem com a rolagem; só o seletor de mês fica fixo.

  - **Comportamento:** *position: sticky; top: 0; z-index: 100*, com fundo \#f9fafb e borda inferior delicada.

  - **Desktop:** margens negativas horizontais (*margin-left: -25px; margin-right: -25px*) expandem o fundo por toda a largura do container, para que transações e tabelas passem por baixo sem vazamento visual lateral.

  - **Mobile:** *top: 0* com *padding-left: 55px*, mantendo o mês centralizado e alinhado ao lado do botão hambúrguer ☰, sem sobreposição nem conflito de toque.

  - **Regra técnica vital (não reverter):** a propriedade *overflow-y: auto* foi **removida** da classe *.main-content* no *style.css*. Era ela que criava a "gaiola invisível" de overflow e impedia os elementos filhos de ancorarem no topo da janela. Reintroduzi-la quebra o *sticky* silenciosamente.

- **Setas de mês no Resumo Financeiro (🆕 30/11/2026):** o título do Resumo Financeiro da sidebar fica entre duas setas (*\#btnResumoMesAnterior* ‹ e *\#btnResumoMesSeguinte* ›, no contêiner *.resumo-cabecalho*), com o nome do mês abaixo (*\#resumoMesAtual*, ex.: "novembro de 2026"). **Razão:** no celular, a gaveta cobre a tela; para ver o Resumo de outro mês, o usuário precisava fechar a gaveta, trocar o mês na Home e reabri-la. As setas **acionam as setas do topo da Home** (*elements.prevMonthBtn.click()* e *elements.nextMonthBtn.click()*, em *main.js*), sem lógica própria de navegação: carregam o mês, limpam a busca e redesenham tudo, e a Home fica no mesmo mês. *updateMonthDisplay* (*ui.js*) atualiza o nome do mês e deixa a seta › desativada junto com a do topo (limite de 24 meses à frente). As setas têm o atributo *data-mantem-sidebar*, para não recolher a gaveta, e aparecem também no computador. **Estilo:** *.sidebar .btn-resumo-mes* (mais específico que *.sidebar button*), sem fundo, no azul acinzentado claro \#a9bccf, com recuo lateral de 4px; o título usa *.resumo-cabecalho h2* sem as margens laterais de 20px herdadas de *.sidebar h2* e sem quebra de linha — na sidebar de 250px do computador, com essas margens, o título não cabia entre as setas e quebrava em duas linhas.

- **Sidebar presa na tela no computador (🆕 28/11/2026):** acima de 768 px, a *.sidebar* usa *position: sticky; top: 0* (bloco *@media (min-width: 769px)* logo depois da regra *.sidebar*, em *style.css*). **Razão:** a sidebar tem a altura da janela (*height: 100vh*) e subia junto com a página; com a Home rolada, o fundo colorido terminava no meio da tela, com o branco do app por baixo, e a frase "Atualizado em…" parecia engolida. Agora o fundo ocupa sempre a janela inteira e os menus ficam disponíveis mesmo no fim de listas longas. No celular nada muda (a sidebar continua sendo a gaveta *position: fixed*).

  - **Compensação com modal aberto (não remover):** o Scroll Offset Pattern trava o *body* com *position: fixed* e o desloca para cima; sem compensação, a sidebar presa pularia para cima atrás do fundo escurecido do modal. Por isso *abrirModalEspecifico* (*ui.js*) grava a variável CSS *--deslocamento-modal* com a rolagem da página, a regra *body.modal-aberto .sidebar { top: var(--deslocamento-modal, 0px) }* a usa, e *fecharModalEspecifico* a remove.

  - **Rolagem interna mantida:** quando o conteúdo da sidebar é mais alto que a janela (em notebooks, cerca de 780 a 810 px de conteúdo, conforme o número de linhas do Resumo Financeiro), ela continua rolando por dentro (*overflow-y: auto*). O usuário considerou esse movimento natural com a sidebar presa; a alternativa de compactar os espaços para tudo caber sem rolar ficou de lado, podendo ser retomada se necessário.

- **Renomeação global na interface (🆕 2/9/2026) — atenção redobrada:** o *Weekly Tracker* passou a chamar-se **"Ciclos dos cartões"** e as *Dívidas de Terceiros*, **"Despesas de terceiros"**. A mudança é **apenas de rótulo**: no código permanecem *btnWeeklyTracker*, *weekly-tracker.js*, *third-party.js* e a coleção *dividasTerceiros* no Firestore. **Jamais renomear IDs, arquivos ou coleções para acompanhar o rótulo da interface.**

- **Sentence case:** nos nomes compostos da interface, apenas a primeira letra da primeira palavra é maiúscula ("Despesas de terceiros", "Ciclos dos cartões", "Cartões de crédito").

- **Scroll Offset Pattern (🔄 setembro/2026; ampliado em 28/11/2026):** substituiu o *position: fixed* puro, que jogava a Home de volta ao topo ao fechar um modal. Ao abrir (*ui.abrirModalEspecifico*), o sistema lê a rolagem vertical (*window.scrollY*) e congela o fundo com *body.style.top = -scrollY px*; no *style.css*, *body.modal-aberto* aplica *position: fixed; width: 100%; overflow: hidden*, o que também evita o efeito elástico no iOS/Safari. Ao fechar o último modal (*ui.fecharModalEspecifico*), a trava é liberada e o sistema executa *window.scrollTo(0, scrollY)*, devolvendo o usuário exatamente à linha em que estava. Desde 28/11/2026, a abertura grava também a variável CSS *--deslocamento-modal* (e o fechamento a remove), usada para manter a sidebar presa no lugar enquanto o modal está aberto (ver "Sidebar presa na tela no computador").

- **Carimbo de Última Atualização (🔄 29/11/2026):** as funções de salvamento em *transactions.js* incluem *await registrarUltimaAlteracao()*, mantendo fiel o indicador de "Última Atualização" da sidebar. Ao criar uma nova função de salvamento, replicar essa chamada. **Despesas de terceiros:** todas as gravações carimbam, logo depois de gravar com sucesso — em *third-party.js*, a nova despesa (*adicionarNovaDividaTerceiro*), marcar reembolso (*atualizarStatusReembolso*), reembolso em lote (*atualizarReembolsoEmLote*), editar despesa (*atualizarDividaUnica*, *atualizarDividaSerie*), excluir despesa (*excluirDividaTerceiroUnica*) e excluir pessoa (*excluirPessoa*); em *main.js*, a exclusão em série de despesas de terceiros (ouvinte do botão de ação em série, no bloco *else* do contexto *dividaTerceiro*) e o cadastro e a renomeação de pessoa (ouvinte de *btnSalvarPessoaModal*). Nas exclusões com pergunta de confirmação, só há carimbo se o usuário confirmar. *Esta redação substitui a anterior, que registrava como pendente que, em Despesas de terceiros, só a nova despesa carimbava a "Última Atualização".*

- **Botões de Ação Padronizados (🆕 20/8/2026):** todos os botões principais de comando no rodapé dos contextos da Home ("Cadastrar Novo...", "Consultar...", "Baixar PDF") usam a classe **.btn-pat-home**, com bordas arredondadas de 8px, peso de fonte semi-bold (600) e alinhamento centralizado. Os botões internos do card de ciclo ativo do Weekly Tracker também passaram de 6px para 8px, mantendo a paridade visual.

- **Nomenclatura sem o sinal "+" (🔄 28/11/2026):** os botões do contexto Patrimônio na Home chamam-se **"Nova categoria"** e **"Novo item"** (com dimensões ampliadas, bordas arredondadas e centralização fixa), abaixo da árvore (*.patrimonio-home-actions*) — o sinal "+" foi removido de todos. O botão "Nova transação" fica em outro contexto (Transações).

- **Botão "x" da busca (🆕 01/12/2026):** no *index.html*, o campo de busca (*\#searchInput*) e o "x" (*\#clearSearchBtn*) ficam dentro de uma caixinha própria (*.search-input-wrapper*), que é a referência de posição do "x" (*position: relative*, em *style.css*). O botão de Busca Profunda (*\#btnDeepSearch*) fica fora dela, logo abaixo. **Não devolver** a referência ao *.search-container*: como ele também contém o botão de Busca Profunda, que aparece ao digitar, o "x" descia para a divisa entre o campo e o botão.

- **Total dos cartões no mês e abas de Cartões de crédito (🆕 01/12/2026; 🔄 02/12/2026):** no contexto Cartões de crédito, abaixo da lista, *renderizarListaCartoesCadastrados* (*cards.js*) acrescenta a linha "Total dos cartões no mês: R\$ X", a soma dos "Total no Mês" exibidos em cada cartão. Linha discreta, alinhada à esquerda, em letra menor e cinza (*\#listaCartoesHome li.cartoes-total-geral*, em *style.css*); não é clicável e não aparece quando não há cartão para mostrar. Como os demais valores dessa tela, é ocultada pelo olho (ver "Olho em todos os menus").
  - **Duas abas (🆕 02/12/2026):** ao lado do título, como em Transações, as abas **"Minhas despesas"** e **"Despesas totais"** mudam o valor de cada cartão e o total, com o mesmo texto na linha de total. **Minhas despesas:** compras do usuário − ajustes da fatura, o mesmo valor da fatura em Transações e da linha "Minhas Compras" da conferência; o total bate com a soma das faturas de cartão em Transações. **Despesas totais:** compras do usuário + compras de terceiros − ajustes da fatura, o valor a pagar ao banco. A aba inicial é "Minhas despesas"; a escolhida fica em *state.cartoesAbaAtiva* ("minhas" ou "totais") e continua ao trocar de mês ou de menu, voltando à inicial só ao recarregar o app.
  - **Classe própria das abas (não trocar):** os botões usam *.cartoes-tab-btn* (com *data-aba-cartoes*, mapeados em *elements.cartoesTabBtns* e ouvidos em *main.js*), e não *.home-tab-btn*. A classe das abas de Transações é desmarcada em vários pontos do *main.js*, e o clique numa delas leva a Home para Transações. O visual vem das mesmas regras de *style.css* (as de *.home-tab-btn* receberam também *.cartoes-tab-btn*), e o cabeçalho usa *.transactions-header-row* e *.home-tabs-nav*.
  - **Cartões excluídos na lista (🆕 02/12/2026):** um cartão excluído (Soft Delete de Cartões) aparece, nas duas abas, em **todo mês cuja fatura tenha algum lançamento** — compra do usuário, compra de terceiro ou ajuste —, inclusive a partir do mês de corte (em que só restam as compras de terceiros), com a tag cinza "Excluído", sem os botões ➕ ✎ ✖ e com o clique abrindo a fatura. **Razão:** sem ele, o total não bateria com o valor a pagar ao banco (decisão do usuário). Na aba "Minhas despesas", um mês só com compras de terceiros mostra o cartão com R\$ 0,00. Em Transações vale a mesma ideia para as compras de terceiros (ver "Faturas só com despesas de terceiros", item 8).

- **Limpeza visual das datas:** o prefixo "Venc:" foi removido da exibição das despesas ordinárias na aba Gerais.

- **Títulos da Home (🆕 21/8/2026; 🔄 28/11/2026):** os títulos dos contextos são **idênticos aos nomes dos botões da sidebar** (ex.: "Gerenciar Orçamentos" passou a ser apenas "Orçamentos") e estão em **1.3em** (estilo nos *\<h2\>* dos contextos e regra *.transactions-list h2*). O tamanho 1.4em é o dos títulos dos modais (*.modal-header h2*).

- **Área de toque no mobile (🆕 21/8/2026):** a classe *.patrimonio-info* recebeu *width: 100%*, para que o clique que abre o extrato funcione em toda a largura da linha no celular.

- **Estabilidade horizontal (🆕 21/8/2026):** a regra *html { overflow-y: scroll; }* no *style.css* evita o pulo lateral do conteúdo quando a barra de rolagem aparece ou desaparece na troca entre menus curtos e longos.

- **Handlers Unificados (🔄 28/11/2026):** em **main.js**, os ouvintes de eventos (edição, exclusão, transferências) ficam em constantes (ex.: *handlerInteracaoOrcamentos*, *handlerInteracaoCartoes*, *handlerInteracaoTerceiros*, *handlerDrillDownRelatorios*, *handlerInteracaoTracker*) ligadas aos containers da Home. *Esta redação substitui a anterior, em que as mesmas constantes escutavam também os containers dos modais legados, removidos no Lote 3 da auditoria.*

- **Atualização Instantânea (🆕 20/8/2026; 🔄 28/11/2026):** depois de salvar um orçamento ou um cartão, a lista da Home é redesenhada na hora, sem F5. Quem faz isso são os **ouvintes do *main.js*** (o do botão de salvar orçamento chama *ui.renderizarTransacoesDoMes*; o de salvar cartão chama *cards.renderizarListaCartoesCadastrados*), e não as funções de *budgets.js* e *cards.js*. A exceção é *executarAjusteSaldoOrcamento* (🎯, *budgets.js*), que redesenha a tela por conta própria.

- **Soberania do ID no CSS (🔄 28/11/2026):** em **style.css**, as regras de estilo de orçamentos e cartões alcançam os IDs da Home (*\#listaOrcamentosHome*, *\#listaCartoesHome*), preservando o efeito visual de "baldes" coloridos. *Esta redação substitui a anterior: as regras eram compartilhadas com as listas dos modais legados (\#listaOrcamentos, \#listaCartoesCadastrados), que saíram no Lote 3 da auditoria.*

- **Alerta de manutenção:** o **main.js** já passou por uma limpeza cirúrgica para remover ouvintes duplicados que provocavam a sobreposição indesejada de modais sobre a tela inicial. Ao acrescentar novos ouvintes, verificar se já não existe um handler unificado cobrindo aquele container.

- **Blindagem de seletores contra snapshots assíncronos (🆕 setembro/2026, não remover):** em *transactions.js*, as funções *popularSeletoresFixos* e *popularSelectTransacaoPatrimonio* memorizam a seleção ativa do usuário (*cartaoSelecionado*, *orcamentoSelecionado*, *itemSelecionado*) **antes** de reconstruir o *innerHTML* dos dropdowns. Isso corrige a *race condition* em que o salvamento de uma transação disparava um *onSnapshot* do Firebase em segundo plano, reescrevia o *\<select\>* e resetava silenciosamente a escolha para "Nenhum (Outros Gastos)" enquanto o usuário preenchia a transação seguinte. **Ampliada em 28/11/2026 (🔄):** *atualizarSelectPessoas* (*transactions.js*), chamada por *popularSeletoresFixos*, também memoriza a pessoa escolhida (*pessoaSelecionada*) antes de remontar a lista da despesa de terceiro; por isso *resetModalNovaTransacao* zera o campo de pessoa antes de remontar, para o formulário novo não herdar a última escolha.

- **Travas anti-duplicidade (não remover):** o **main.js** contém travas com *.some()* que verificam a existência dos dados em memória antes de novas gravações no Firestore. Elas foram implementadas para corrigir uma *race condition* (julho/2026) que criava orçamentos fixos duplicados. Parecem redundantes, mas são proteções — enquadram-se integralmente na Regra de Ouro 1.

- **Auditoria de código sem uso (🆕 26/11/2026):** por decisão do usuário, a IA passou a fazer varreduras somente de leitura em todos os arquivos para localizar código sem uso, duplicado ou conflitante, seguindo o protocolo de "Remoção de código" do *CLAUDE.md*: relatório com evidências, autorização item a item e remoção em lotes, do menor risco para o maior, cada um testado na conta reserva.

  - **Lote 1 (concluído):** *style.css*, *index.html* e *elements.js*. Saíram classes de CSS que nenhum HTML ou JS usava, regras repetidas e declarações anuladas por regras posteriores (sem mudança visual), o modal vazio *\#modalMenuTerceiros* e 7 mapeamentos do *elements.js* que apontavam para IDs inexistentes ou nunca usados, com os dois trechos de JS que dependiam deles (*faturaCartaoTotalValor* em *cards.js* e o ouvinte de *btnAbrirNovoCiclo* em *main.js*, cópia do *window.trackerMod.abrirNovoCiclo*, que segue em uso com a trava de 2 ciclos).

  - **Lote 2 (🆕 28/11/2026, concluído):** funções, importações e variáveis do JS. A varredura confirmou que não há ouvintes duplicados (cada elemento tem um só ouvinte por evento) nem buscas por IDs inexistentes. Saíram: a função *getMesAnteriorChave* (*utils.js*), nunca chamada; 7 importações sem uso (*db* em *auth.js* e *ui.js*; *isOrcamentoFechado* e *parseDateString* em *export.js*; *registrarUltimaAlteracao* em *ui.js*; *CONSTS* e *getMesAnoChave* em *weekly-tracker.js*); 4 variáveis do *state.js* que nada lia nem gravava (*userAguardandoVerificacao*, *currentModalStep*, *isPatrimonioEditMode* e *editingPatrimonioId*); e a função *resetFormParaNovaDespesaCartao* (*transactions.js*), que fazia o lançamento em sequência dentro da fatura e não era chamada desde que o formulário passou a **sempre fechar ao salvar** (comentário "PADRONIZAÇÃO" em *main.js*), junto com o aviso *\#quickAddFeedback* que só ela usava.

  - **Nota do botão ➕ removida (🆕 28/11/2026):** *abrirModalDespesaCartaoRapida* (*transactions.js*) deixou de inserir a nota "Cartão fixado pela fatura." abaixo do campo do cartão, a pedido do usuário, por ser confusa (aparecia também pelo ➕ da lista de cartões, sem fatura aberta). O campo do cartão continua preenchido e travado. **Não remover** a limpeza de *.form-note-injected* em *resetModalNovaTransacao*: ela também apaga o aviso de saldo do patrimônio (*\#infoSaldoPatrimonioModal*), que usa a mesma marcação.

  - **Mantidos de propósito (🔄 28/11/2026):** IDs em containers que nenhum código lê (etiquetas sem custo), seletores repetidos que se completam sem conflito e a sobrescrita intencional do placeholder do olho na sidebar (Lote 1); funções com *export* usadas só dentro do próprio arquivo (as *criarElemento…* de *ui.js*, *popularSelectCategoriasPai* e *renderizarResultadosBusca*) e as constantes *OPERACAO_PATRIMONIO* e *SUBTIPO_PATRIMONIO.AMORTIZACAO*, que o código não usa (escreve os valores diretamente), mas que servem de catálogo dos valores válidos (Lote 2).

  - **Lote 3 (🆕 28/11/2026, concluído):** os 6 modais legados de visualização, substituídos pelos contextos da Home e inalcançáveis (a sidebar só abre os contextos; os caminhos "voltar ao modal" só começavam de botões dentro do próprio modal): *\#modalRelatorios*, *\#modalWeeklyTracker*, *\#modalPatrimonio*, *\#modalGerenciarCartoes*, *\#modalOrcamentos* e *\#modalConsultarTerceiros*. Saíram, junto com o HTML: os mapeamentos no *elements.js*; os ouvintes dos botões e das listas internas no *main.js* (vários ligados sem proteção *if*, por isso HTML e JS saíram juntos); as verificações "se o modal estiver aberto", inclusive nas escutas do Firebase; os caminhos de reabertura depois de salvar; as ramificações "relatorios", "gerenciarCartoes" e "orcamentos" de *abrirModalEspecifico* (*ui.js*); as regras de CSS exclusivas dos modais e a classe *.modal-large*. O marcador *returnTo* saiu dos cadastros de cartão, de orçamento (e da pergunta de escopo) e da Nova Transação, porque só servia para voltar a esses modais; o do cadastro de pessoas continua, em uso pelo *\#modalGerenciarPessoas*. Na edição de despesa de terceiro, *abrirModalEdicaoDivida* recebe uma instrução vazia no lugar de "fechar a consulta". Ficaram: *\#modalGerenciarPessoas* (aberto pelo botão da Home em Despesas de terceiros), os modais de cadastro e o extrato do patrimônio.

  - **Linha morta da Natureza do patrimônio (🆕 28/11/2026):** saiu de *resetModalNovaTransacao* (*transactions.js*) a linha que tentava voltar *elements.subTipoPatrimonio* para "ativo"; esse mapeamento nunca existiu, e a linha nunca fez nada. Não é preciso reiniciar a Natureza (*\#naturezaPatrimonioSelect*) no reset: o formulário de patrimônio só é aberto pelos botões ⊕ ⊖ ≈ ↓ da árvore (*abrirModalPatrimonioRapido*, que preenche e trava a Natureza da categoria da conta) ou pela edição de uma operação (*preencherModalParaEdicao*, que a preenche pela categoria da conta). A opção "Patrimônio" do seletor de tipo da Nova Transação é oculta.

  - **Pendências identificadas na revisão da contextualização (🆕 28/11/2026):** ao conferir este documento contra o código, foram encontrados problemas a tratar em tarefas separadas (cada um está descrito no item correspondente deste documento, com a marcação **Pendente**): (1) **resolvida em 28/11/2026:** a âncora da Home nasce no dia 1 do mês, e as datas civis das parcelas ficam limitadas ao último dia de cada mês, sem pular meses ("Navegação Blindada"); (2) **resolvida em 28/11/2026:** séries lançadas pelo ➕ de uma fatura de outro mês partem do mês da fatura, e a compra única nesse caminho é ligada ao orçamento de mesmo nome do mês da fatura ("Carimbo das novas transações"); (3) **resolvida em 28/11/2026:** o título do formulário de transação volta ao padrão a cada abertura (item 9, "Despesa de terceiro e títulos do formulário"); (4) **resolvida em 28/11/2026:** o critério de "orçamento inválido" é o mesmo em todas as telas, e o "Adiar parcela" passou a levar o gasto ao orçamento do novo mês ("Absorção de compras órfãs" e "Adiar parcela"); (5) **resolvida em 28/11/2026:** o PDF oculta as contas de patrimônio encerradas a partir do mês seguinte ao encerramento, e o S inicial da TCP é o fechamento do mês anterior como aparecia naquele mês ("Fidelidade Histórica" e "TCP — metodologia vigente"); (6) **resolvida em 28/11/2026:** cada card da Posição patrimonial mensal do PDF mostra os resgates da sua natureza ("Foco em Ativos e Legendas Gerenciais"); (7) **resolvida em 29/11/2026:** todas as gravações de Despesas de terceiros, inclusive o cadastro, a renomeação e a exclusão de pessoas, carimbam a "Última Atualização" ("Carimbo de Última Atualização"); (8) **resolvida em 28/11/2026:** código morto que escapou do Lote 2, por ter o mesmo nome de funções usadas em outro arquivo. Saíram a cópia antiga de *adicionarNovaDividaTerceiro* em *transactions.js* (a usada é a de *third-party.js*), a cópia sem uso de *atualizarSelectPessoas* em *third-party.js* (a usada é a de *transactions.js*) e a regra CSS *html.modal-aberto*, nunca aplicada. **As cópias mortas guardavam proteções que faltavam nas usadas, e elas foram preservadas:** *atualizarSelectPessoas* passou a memorizar a pessoa escolhida (ver "Blindagem de seletores") e *adicionarNovaDividaTerceiro* (*third-party.js*) passou a exigir a quantidade de parcelas na frequência Parcelada — antes, sem ela, o app avisava sucesso sem gravar nada. **Lição para futuras auditorias:** antes de apagar uma cópia duplicada, comparar o conteúdo com o da cópia em uso; (9) **resolvida em 29/11/2026:** o "FECHAMENTO DO MÊS" do extrato continua com o mês inteiro e passou a mostrar também o "Saldo real hoje" quando há operações agendadas, marcadas com a tag "Agendada" ("Card de fechamento"); (10) **resolvida em 28/11/2026:** a edição em série só recalcula as datas quando a data muda, sem datas inexistentes nem meses pulados, e passou a valer também para as séries de patrimônio ("Motor Econômico de Séries", item 6); (11) **resolvida em 28/11/2026:** a lista de orçamentos do formulário mostra os do mês do lançamento, e a edição de uma compra de outro mês não desliga mais o orçamento dela ("Carimbo das novas transações"); (12) **resolvida em 28/11/2026:** a criação de uma série ligada a orçamento faz a pavimentação preventiva dos meses ainda sem orçamentos ("Motor Econômico de Séries", item 6).

**Arquivos Raiz**

- **index.html:** estrutura de telas, modais, containers dos contextos da Home, containers de abas e botões de atalho.

- **style.css:** estilização completa, regras de visibilidade (privacidade, inclusive as de *.valor-privado*), design de "baldes" (inclusive nos IDs da Home), padronização dos botões *.btn-pat-home*, classe *.modal-aberto* com Scroll Offset, ancoragem de topo do *\#modalDetalhesPatrimonio*, *.sticky-month-bar* (com o *.main-content* sem *overflow-y*), sidebar presa no computador (*position: sticky*, com a compensação *--deslocamento-modal* para modais), linha do tempo e responsividade mobile.

- **js/main.js:** o Orquestrador Central. Gerencia a autenticação (login, cadastro, verificação de e-mail e saída, via Firebase Auth), snapshots do Firebase, ouvintes de eventos ligados aos containers da Home, navegação blindada e alternância de contexto na sidebar. Os formulários fecham ao salvar; só o modal da fatura permanece aberto ao fundo para conferência.

- **manifest.json / favicon.png:** configurações do PWA.

- **sw.js (🆕 22/11/2026):** porteiro de atualizações (service worker), com estratégia "rede primeiro" para os arquivos do próprio Finan. Ver item 11 da Lógica de Funcionamento.

**Módulos (js/modules/)**

- **1. state.js:** estado global do app. Armazena transações, orçamentos, ciclos, *faturasConferidas*, *trackerActiveTabIndex*, *patrimonioCategorias*, *patrimonioVisaoProjetada* (modo real ou projetado do patrimônio), *modoVisualizacao* (controla os sete contextos da Home), *pessoasTerceirosExpandidas* (pessoas com a lista aberta em Despesas de terceiros), *cartoesAbaAtiva* (aba ativa em Cartões de crédito), o array *mesesCarregados* (apenas cache de rede do Firestore, não é ponteiro de data) e os **cinco ponteiros temporais**: *currentDate* (âncora da Home), *reportDate*, *currentFaturaDate*, *dividasTerceirosDate* e *currentPatrimonioExtratoDate*.

- **2. constants.js:** tipos fixos de transação (Receita/Despesa/Patrimônio/Transporte), categorias de despesa (Ordinária/Cartão de crédito), Frequências e mapeamento de operações patrimoniais (ex.: OPERACAO_PATRIMONIO.AMORTIZACAO).

- **3. elements.js:** mapeamento dos IDs do DOM usados pelo JS (alguns IDs são lidos diretamente com *getElementById*, sem mapeamento) — entre eles *mesAnoCriacaoPatrimonioInput*, correspondente ao *\#mesAnoCriacaoPatrimonio* do modal *\#modalCadastrarPatrimonioSubcategoria*, gerenciado pelas rotinas *resetFormSubcategoria* e *preencherModalEdicaoSubcategoria* e gravado por *salvarSubcategoria*, e os elementos do encerramento temporal (*\#modalConfirmarExclusaoPatrimonio*, *\#dataCorteExclusaoPatrimonio* e *\#btnConfirmarSoftDeletePatrimonio*).

- **4. utils.js:** funções de formatação (inclusive *formatCurrency*, que nunca escreve "-R\$ 0,00"; *arredondarCentavos*, que arredonda valores em reais para centavos; *formatarPercentual*, que nunca escreve "-0.00%"; *corDoSaldo*, a regra das três cores dos saldos; e *valorPrivado*, que marca um valor em reais para ser ocultado pelo olho), cálculos de data, parse de strings e registro de *lastModified*.

- **5. ui.js:** motor de renderização e **orquestrador dos contextos** (função *renderizarTransacoesDoMes*, que liga e desliga os containers conforme o *modoVisualizacao*). Reúne ainda a lógica de cálculo de saldo (🔓/🔒), tags visuais (Conferida/Paga/Excluído), abertura e fechamento de modais, abas Gerais/Patrimoniais, ordenação master na Home, exibição das faturas que só contêm despesas de terceiros (consultando também *state.dividasTerceiros*) e exibição do resumo financeiro.

- **6. transactions.js:** gerencia o formulário em cascata, motor de séries (inclusive receitas parceladas), travas dos campos de parcelas na edição, atalhos rápidos, formulários pré-preenchidos e travados a partir dos ícones da árvore de patrimônio, **motor de delta do Ajuste de Valor** (converte o saldo final informado em transação de diferença), blindagem de edições futuras no Tracker, blindagem dos seletores contra *onSnapshot* (*popularSeletoresFixos*, *popularSelectTransacaoPatrimonio*, que também filtra as contas patrimoniais encerradas) e exibição de saldo de resgate em tempo real.

- **7. budgets.js:** gerencia orçamentos temporais, propagação futuro, exclusão por nome (Série), pergunta de escopo (mês ou série) antes da edição e o **Ajuste Rápido de Saldo (🎯)** com recálculo mês a mês em consulta única ao Firestore (que redesenha a tela ao terminar). O redesenho após salvar um orçamento comum é feito pelo *main.js*.

- **8. weekly-tracker.js** (interface: "Ciclos dos cartões")**:** gerencia a lógica de metas, abas, linha do tempo segmentada, transbordo (Waterfall) e motor de recuperabilidade. A função *renderizarTracker* renderiza só no contexto Ciclos dos cartões da Home.

- **9. cards.js:** gestão de faturas, auditoria de compras, status de conferência (*atualizarStatusConferenciaFatura*, que grava na coleção *faturasConferidas*), status de pagamento da fatura (*atualizarStatusPagoFatura*, que grava *paga* nas transações do usuário e *faturaPaga* nas dívidas de terceiros do mesmo cartão e mês) e **Soft Delete de cartões** (*prepararSoftDeleteCartao* e *executarSoftDeleteCartao*, campo *dataExclusao*, com exclusão permanente das compras do usuário a partir do mês de corte — rotina distinta da do patrimônio, ver item 5), além da lista do contexto Cartões de crédito (*renderizarListaCartoesCadastrados*, com as abas "Minhas despesas" e "Despesas totais" e o total do mês). O salvamento do cadastro de cartão fica no *main.js*.

- **10. third-party.js** (interface: "Despesas de terceiros"; coleção *dividasTerceiros*)**:** gestão das despesas reembolsáveis, pessoas, interface em acordeão, reembolsos em lote e exibição da categoria (Ordinária ou cartão) em cada despesa da lista (*renderizarDividasDoMes* renderiza só no contexto da Home).

- **11. auth.js:** funções auxiliares de interface da autenticação (mensagens de retorno, tradução de erros, tela de verificação de e-mail, reset do modal) e exibição da "Última Atualização" (*exibirDataUltimaAtualizacao*, texto "Atualizado em …"). As chamadas ao Firebase Auth (login, cadastro, verificação e saída) ficam no *main.js*.

- **12. search.js:** motor de busca híbrido (Local + Firestore) e Busca Profunda; encontra os transportes de saldo também pela expressão "transporte de saldo".

- **13. reports.js:** abriga o **motor de cálculo centralizado** *obterDadosFinanceirosAgrupados(date)* e sua auxiliar *obterNaturezaTransacao(t)* — fonte única dos números do resumo da sidebar, do contexto de Relatórios e do PDF —, a regra única do gasto de cada orçamento (*calcularGastoDoOrcamento*, cujo resultado o motor devolve em *gastoPorOrcamento*), além do processamento do relatório visual (inclusive a linha "Crescimento patrimonial", com a TCP vinda de *patrimony.js*), da identificação das parcelas que encerram no mês e da interatividade drill-down.

- **14. export.js:** construção estética do PDF (design em containers) com ordenação analítica hierárquica, posição patrimonial histórica e legendas gerenciais, consumindo os dados do motor centralizado de fluxo e importando de *patrimony.js* as funções de estoque (*contaVisivelNoMes*, *obterSaldoRealItemNoMes* e *calcularCrescimentoPatrimonial*). É também onde é calculado o **Índice de Destinação para Amortização**, exibido só no PDF; a **TCP** vem de *patrimony.js* e aparece também nos Relatórios.

- **15. firebase-config.js:** inicialização e configuração do acesso ao banco de dados.

- **16. patrimony.js:** árvore hierárquica (Categorias e Itens) renderizada pela função *renderizarListaPatrimonioHierarquica*, com layout responsivo de duas/três linhas, ocultação de contas não nascidas, botões de operação direta (⊕ ⊖ ≈ ↓), extrato temporizado do item (*abrirHistoricoPatrimonio*, com exclusão de ajustes), o encerramento temporal de contas (*prepararSoftDeleteSubcategoria* e *executarSoftDeleteSubcategoria*) e, sobretudo, a função *obterSaldoItemAteMes* — motor único do saldo de estoque, com corte pelo *mesAnoCriacao*. Desde 01/12/2026, abriga também *contaVisivelNoMes* (se a conta aparece no mês), *obterSaldoRealItemNoMes* (saldo da conta pela regra do Saldo Real) e *calcularCrescimentoPatrimonial* (a TCP, usada pelo PDF e pelos Relatórios). (O Índice de Destinação é calculado no *export.js*.)

- **17. backup.js (🆕 22/11/2026):** backup local em .json. A função *baixarBackupJson* lê diretamente do Firestore o documento do usuário e as 12 subcoleções listadas em *COLECOES_BACKUP*, gera o arquivo para download e grava *ultimoBackup*; a função *exibirLembreteBackup* exibe a frase do lembrete de 30 dias na sidebar. Ver item 10 da Lógica de Funcionamento.

- **18. transporte.js (🆕 29/11/2026):** Transporte de saldo. *abrirModalTransporteSaldo* (sugestão para zerar o mês de origem, edição do transporte existente), *salvarTransporteSaldo* (cria ou atualiza os dois lados juntos, com trava de um transporte por mês de origem, carimbo da "Última Atualização" e atualização da memória) e *excluirTransporteSaldo* (apaga os dois lados). O efeito no saldo vem do motor (*efeitoDoTransporteNoSaldo*, *reports.js*). Ver "Transporte de saldo", item 3 da Lógica de Funcionamento.

**🚨 REGRAS DE OURO (ESTRITAMENTE OBRIGATÓRIAS)**

O usuário não é programador, mas possui alta noção de lógica. A IA deve seguir rigorosamente estes pilares:

1.  **EDITOR MECÂNICO:** a IA está PROIBIDA de limpar, otimizar ou refatorar o código por conta própria. Muitas linhas que parecem redundantes são correções de bugs de assincronismo ou proteções do Firebase. A IA deve agir exclusivamente como um organizador de blocos de texto.

2.  **ANÁLISE DE IMPACTO GLOBAL:** antes de alterar qualquer função, a IA deve mapear quais outros módulos chamam ou podem chamar aquele trecho. Uma correção nunca deve quebrar uma funcionalidade estável (como a reatividade, os cadeados, a captura do Tracker ou, mais recentemente, a Amortização, o Resgate, o Saldo Real de Patrimônio, o motor de cálculo centralizado, a Máquina do Tempo, a navegação temporal e a alternância de contextos da sidebar).

3.  **PROTOCOLO DE EDIÇÃO SEM ATALHOS:** é terminantemente proibido o uso de comentários como "// resto do código continua igual". O bloco enviado deve ser sempre integral, no formato: LOCALIZAR (trecho integral do código antigo) / SUBSTITUIR POR (trecho integral do código novo); se a orientação for para alterar uma função completa, a IA pode informar o nome da função e o novo trecho integral da função.

4.  **PEDIDO DE ARQUIVOS:** a IA nunca deve tentar adivinhar o conteúdo de arquivos. Sempre que o usuário pedir uma alteração **ou um diagnóstico**, a IA deve pedir os arquivos .js, .css ou .html necessários para a análise.

5.  **NÃO PRESUMIR NOMES:** a IA não deve assumir nomes de variáveis ou IDs. Deve sempre ler o código enviado pelo usuário para identificar como os elementos foram batizados (ex.: *state.currentDate*, *checkFaturaConferida*, *modoVisualizacao*). Atenção: nomes citados nesta documentação podem ser campos do Firestore ou variáveis locais, e não propriedades do *state* — confirmar no código antes de usar.

6.  **ÂNCORA TEMPORAL (SOBERANIA TEMPORAL):** o mês de referência da Home — mantido em *state.currentDate* e projetado como *mesAnoReferencia* ("YYYY-MM") por *getMesAnoChave* — é a verdade absoluta sobre qualquer data civil de transação, inclusive para lançamentos de Patrimônio.

7.  **PROTOCOLO DE TRANSPARÊNCIA — SEÇÃO ANALÍTICA OBRIGATÓRIA:** ao final de cada bloco de código enviado para substituição, a IA deve obrigatoriamente incluir uma seção intitulada **"O que mudou"**, **"O que foi corrigido"** ou similar.

    - **Conteúdo:** esta seção deve listar de forma analítica e pontual todas as alterações realizadas.

    - **Objetivo:** garantir que o usuário compreenda o impacto da mudança e, principalmente, servir como declaração de que a IA não realizou "limpezas" ou "otimizações" colaterais, preservando a integridade das mais de mil linhas de lógica acumulada no projeto.

    - **Rigor:** se o log de alterações não condisser exatamente com as linhas alteradas, a IA terá violado o papel de Editor Mecânico.

8.  **MOTOR UNIFICADO:** qualquer alteração em fórmulas de cálculo de saldo do **fluxo mensal** deve ser feita **exclusivamente** na função *obterDadosFinanceirosAgrupados*, em **reports.js**. É proibido recalcular saldos localmente em *ui.js*, *export.js* ou em qualquer novo componente — foi essa dispersão que gerava divergência entre a sidebar, os Relatórios e o PDF. O cálculo do **estoque patrimonial**, por sua vez, é competência exclusiva de *obterSaldoItemAteMes*, em **patrimony.js**.
