# 📋 Finan — Alterações planejadas

*Registro iniciado em 01/12/2026.*

Lista de alterações que o usuário pretende fazer no Finan. **Nada aqui está implementado.** Cada item será discutido e alinhado antes de qualquer alteração de código (acordo operacional do `CLAUDE.md`), e implementado numa tarefa própria, num branch separado. Quando um item for implementado, testado e aprovado, ele sai desta lista e passa a constar de `docs/CONTEXTUALIZACAO.md`.

As "Notas técnicas" registram apenas o que já foi conferido no código e as dúvidas a resolver; não são decisões.

---

*Os itens 1 (botão "x" da busca), 2 (total dos cartões), 3 (crescimento patrimonial em Relatórios) e 6 (olho de ocultar valores em todos os menus) foram concluídos em 01/12/2026, e o item 4 (meta dos Ciclos dos cartões vinculada aos orçamentos de cartão) em 06/12/2026; todos constam de `docs/CONTEXTUALIZACAO.md`. O item 5 (reformulação da "Posição patrimonial mensal" do PDF) foi cancelado em 08/12/2026, por decisão do usuário: os dados que a seção já mostra o satisfazem.*

## 7. Registro automático de compras a partir das notificações dos bancos

*Registrado em 31/12/2026. Ideia em estudo: a solução ainda não foi decidida.*

**Pedido:** que as notificações recebidas no celular dos apps financeiros (Banco do Brasil, Banco Inter, Mercado Pago) gerem automaticamente as compras no local correto do Finan, conforme sejam débito em conta ou cartão de crédito. A funcionalidade deve identificar o ciclo do cartão, para saber se a compra entra no mês atual ou no seguinte, e separar as mensagens de compra das apenas informativas. Pode ser do próprio Finan, um app ou um widget.

**Proposta apresentada (a alinhar):**

- **Mensageiro no celular:** o Finan, por ser um PWA, não consegue ler notificações de outros apps. No iPhone, o iOS 27 ganhou no app Atalhos um gatilho de notificações, que recebe o título, o texto e a data do aviso; no Android, um app de automação (como o MacroDroid) faz o mesmo. O mensageiro só envia o texto; a interpretação fica no Finan.
- **Caixa de entrada no Firestore:** uma coleção nova, gravada pelo mensageiro com um acesso restrito a ela.
- **Interpretação por regras de cada banco:** compra ou informação; débito (despesa ordinária) ou crédito (cartão correspondente); o que não for reconhecido fica para o usuário decidir.
- **"Compras a confirmar":** a compra aparece preenchida, e o usuário confirma antes da gravação. Razões: o aviso não informa o orçamento, pode não trazer o número de parcelas e não indica se a compra é de terceiros nem se um Pix é transferência entre contas próprias; estornos, avisos repetidos e compras já lançadas à mão distorceriam o saldo.

**Notas técnicas:**

- O cadastro do cartão guarda só o dia de **vencimento** (*diaVencimentoFatura*); seria preciso acrescentar o dia de **fechamento**.
- *adicionarNovasTransacoes* (*transactions.js*) carimba o mês da Home ou o da fatura aberta; a compra vinda de notificação precisaria informar o próprio mês.
- Os Ciclos dos cartões identificam as compras novas pelo momento do lançamento (*criadoEm*); decidir se, numa compra confirmada dias depois, vale a data da notificação ou a da confirmação.
- A coleção nova deve entrar em *COLECOES_BACKUP* (*backup.js*), salvo decisão em contrário. As regras de segurança do Firestore não estão no repositório e precisariam ser ajustadas.
- As informações sobre o gatilho do iOS 27 vêm de blogs, e não da Apple; não está confirmado se funciona bem com o iPhone bloqueado.

**A resolver antes de implementar:**

1. Qual é o celular do usuário e a versão do sistema.
2. Exemplos reais de avisos de cada banco, de compras e informativos, sem dados pessoais.
3. Em que mês entra uma compra no débito feita depois do salário (ex.: dia 25, com salário no dia 21).
4. Teste prévio, sem mexer no Finan: um atalho que salve os avisos de um banco no app Notas por alguns dias, para verificar se o gatilho é confiável e o que cada banco escreve.

---

Novos pedidos entram aqui, numerados a partir do 8.
