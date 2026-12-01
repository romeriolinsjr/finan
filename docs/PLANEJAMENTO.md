# 📋 Finan — Alterações planejadas

*Registro iniciado em 01/12/2026.*

Lista de alterações que o usuário pretende fazer no Finan. **Nada aqui está implementado.** Cada item será discutido e alinhado antes de qualquer alteração de código (acordo operacional do `CLAUDE.md`), e implementado numa tarefa própria, num branch separado. Quando um item for implementado, testado e aprovado, ele sai desta lista e passa a constar de `docs/CONTEXTUALIZACAO.md`.

As "Notas técnicas" registram apenas o que já foi conferido no código e as dúvidas a resolver; não são decisões.

---

*Os itens 1 (botão "x" da busca), 2 (total dos cartões) e 3 (crescimento patrimonial em Relatórios) foram concluídos em 01/12/2026 e constam de `docs/CONTEXTUALIZACAO.md`. A numeração dos demais foi mantida.*

## 4. Meta dos Ciclos dos cartões vinculada aos orçamentos de cartão

**Pedido:** hoje, ao prever um gasto maior num mês, o usuário precisa alterar a meta do ciclo em "Ciclos dos cartões" **e** os orçamentos, à mão. A ideia é que a meta do ciclo seja sempre igual à soma dos orçamentos de cartão ("Outros Gastos" + orçamentos criados pelo usuário, ou seja, todos menos "Gastos Ordinários"). Ao alterar um orçamento, a meta seria atualizada sozinha, e com ela a meta diária e semanal, a previsão de gastos, o total gasto etc. **Será detalhado com o usuário antes da implementação.**

**Notas técnicas e dúvidas a discutir:**
- **Previsto ou saldo?** O pedido fala em "copiar os saldos de cada orçamento"; provavelmente o valor desejado é o **previsto** (`orc.valor`), já que o saldo diminui a cada compra. Confirmar.
- **Qual mês?** Um ciclo tem datas de início e fim próprias (ex.: 21/11 a 20/12) e pode haver até 2 ciclos ativos (Principal e Transição). É preciso definir de qual mês de referência vêm os orçamentos de cada ciclo.
- **Meta manual:** decidir se a meta passa a ser só calculada (sem campo manual) ou se o usuário pode escolher entre meta manual e meta vinculada.
- **Gravação ou cálculo na hora:** hoje a meta fica gravada no ciclo (`metaTotal`, coleção `ciclos_tracker`) e é usada em `weekly-tracker.js` para a meta diária, semanal, previsão e cores da barra. Avaliar se a meta vinculada deve ser calculada na exibição (sempre atual, sem gravação) ou gravada a cada mudança de orçamento.
- Os orçamentos de cartão já são identificados pelo critério `!orc.isFixedOrdinary`, o mesmo do "Saldo nos cartões" dos Relatórios.

## 5. Reformulação da "Posição patrimonial mensal" do PDF

**Pedido:** reformular a seção "Posição patrimonial mensal" do PDF para mostrar outras informações (percentuais, dados) úteis ao acompanhamento das finanças. **Será discutido oportunamente.**

**Notas técnicas:**
- A seção fica em `export.js` e hoje mostra os cards "Formação de Ativos" e "Recursos para Amortização", os indicadores (TCP, Índice de Destinação para Amortização) e as legendas gerenciais (ver "Foco em Ativos e Legendas Gerenciais" na contextualização).
- Qualquer número novo de fluxo mensal deve vir do motor (`obterDadosFinanceirosAgrupados`) e qualquer saldo de conta, de `obterSaldoItemAteMes` (Regra de Ouro 8).

## 6. Olho de ocultar valores em todos os menus

**Pedido:** hoje o botão do olho (*Mostrar/ocultar valores*) esconde apenas os valores do contexto Transações e do Resumo Financeiro da sidebar. Os demais menus (Relatórios, Patrimônio, Orçamentos, Cartões de crédito, Despesas de terceiros, Ciclos dos cartões), as faturas e os extratos continuam mostrando os valores. Decisão: com o olho fechado, nenhum valor fica à vista em nenhum menu. O PDF não é afetado.

**Notas técnicas:**
- A ocultação é feita só pelo CSS, a partir da classe `.values-hidden` no `body` (regras no início do `style.css`, com o placeholder "R$ ●●●●●●" sobreposto ao valor transparente). Cada tela monta os valores com marcação própria, então será preciso mapear tela a tela os elementos que exibem valores.
- Fazer como tarefa separada, com teste em cada tela, no computador e no celular.
