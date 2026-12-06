# 📋 Finan — Alterações planejadas

*Registro iniciado em 01/12/2026.*

Lista de alterações que o usuário pretende fazer no Finan. **Nada aqui está implementado.** Cada item será discutido e alinhado antes de qualquer alteração de código (acordo operacional do `CLAUDE.md`), e implementado numa tarefa própria, num branch separado. Quando um item for implementado, testado e aprovado, ele sai desta lista e passa a constar de `docs/CONTEXTUALIZACAO.md`.

As "Notas técnicas" registram apenas o que já foi conferido no código e as dúvidas a resolver; não são decisões.

---

*Os itens 1 (botão "x" da busca), 2 (total dos cartões), 3 (crescimento patrimonial em Relatórios) e 6 (olho de ocultar valores em todos os menus) foram concluídos em 01/12/2026, e o item 4 (meta dos Ciclos dos cartões vinculada aos orçamentos de cartão) em 06/12/2026; todos constam de `docs/CONTEXTUALIZACAO.md`. A numeração dos demais foi mantida.*

## 5. Reformulação da "Posição patrimonial mensal" do PDF

**Pedido:** reformular a seção "Posição patrimonial mensal" do PDF para mostrar outras informações (percentuais, dados) úteis ao acompanhamento das finanças. **Será discutido oportunamente.**

**Notas técnicas:**
- A seção fica em `export.js` e hoje mostra os cards "Formação de Ativos" e "Recursos para Amortização", os indicadores (TCP, Índice de Destinação para Amortização) e as legendas gerenciais (ver "Foco em Ativos e Legendas Gerenciais" na contextualização).
- Qualquer número novo de fluxo mensal deve vir do motor (`obterDadosFinanceirosAgrupados`) e qualquer saldo de conta, de `obterSaldoItemAteMes` (Regra de Ouro 8).
