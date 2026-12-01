# 📋 Finan — Alterações planejadas

*Registro iniciado em 01/12/2026.*

Lista de alterações que o usuário pretende fazer no Finan. **Nada aqui está implementado.** Cada item será discutido e alinhado antes de qualquer alteração de código (acordo operacional do `CLAUDE.md`), e implementado numa tarefa própria, num branch separado. Quando um item for implementado, testado e aprovado, ele sai desta lista e passa a constar de `docs/CONTEXTUALIZACAO.md`.

As "Notas técnicas" registram apenas o que já foi conferido no código e as dúvidas a resolver; não são decisões.

---

## 1. Botão "x" da busca deslocado

**Pedido:** ao usar a barra de busca ("Buscar em todas as transações..."), o "x" que fecha a busca fica deslocado, ocupando metade da barra e metade da área logo abaixo. Acontece no computador e no celular.

**Notas técnicas:**
- O botão é o `#clearSearchBtn` (`index.html`, logo depois do campo de busca), mapeado em `elements.js`. Ele aparece pela classe `.visible`, ligada e desligada por `search.js` e `main.js`.
- O diagnóstico exige ler o CSS do campo e do botão em `style.css` antes de propor a correção.

## 2. Total de gastos na lista de cartões de crédito

**Pedido:** no contexto "Cartões de crédito" da sidebar, abaixo da lista de cartões, informar discretamente o total de gastos — a soma dos valores que já aparecem em cada cartão.

**Notas técnicas:**
- A lista é desenhada por `renderizarListaCartoesCadastrados` (`cards.js`), no container `#listaCartoesHome`.
- A conferir na implementação: de onde vem o valor exibido em cada cartão, para que o total seja exatamente a soma do que está na tela (sem recalcular por outro critério).

## 3. Taxa de crescimento patrimonial em Relatórios

**Pedido:** no contexto "Relatórios", seção "Análise de Patrimônio", mostrar a "Taxa de crescimento patrimonial no ciclo" (TCP), que hoje só existe no PDF. O nome pode ser encurtado para ocupar menos espaço na tela.

**Notas técnicas:**
- A TCP é calculada hoje dentro do `export.js` (ver "TCP — metodologia vigente" na contextualização). Para a tela e o PDF mostrarem sempre o mesmo número, o cálculo deverá ficar numa função única usada pelos dois, em vez de ser copiado para `reports.js` (mesmo princípio da Regra de Ouro 8).
- A seção "Análise de Patrimônio" fica em `popularModalRelatorio` (`reports.js`).
- A definir: o nome curto (sugestões a discutir: "Crescimento patrimonial", "Cresc. patrimonial no ciclo", "TCP").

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
