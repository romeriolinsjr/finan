import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  valorPrivado,
  getMesAnoChave,
  parseDateString,
  calcularTotalAjustes,
  registrarUltimaAlteracao,
  arredondarCentavos,
  rotuloGrupoFrequencia,
  criarTituloGrupoFatura,
} from "./utils.js";

export function abrirModalDetalhesFatura(
  cartaoId,
  mesAnoFatura,
  callbackAbrirModal,
  callbackPopular,
  incluirTerceiros = false,
) {
  state.currentFaturaDate = parseDateString(mesAnoFatura);
  // Só a aba "Despesas totais" de Cartões de crédito abre a fatura com as compras de terceiros;
  // as setas ‹ › e os redesenhos mantêm o modo em que a janela foi aberta
  state.faturaComTerceiros = incluirTerceiros;
  callbackPopular(cartaoId, mesAnoFatura);
  callbackAbrirModal(
    elements.modalDetalhesFaturaCartao,
    null,
    "detalhesFatura",
  );
}

export function popularModalDetalhesFatura(cartaoId, mesAnoFatura) {
  if (
    !elements.faturaCartaoNomeTitulo ||
    !elements.faturaCartaoDataVencimento ||
    !elements.listaComprasFaturaCartaoUl ||
    !elements.btnAddDespesaFromFatura ||
    !elements.btnAjustesFatura ||
    !elements.auditMinhasCompras ||
    !elements.auditTerceiros ||
    !elements.auditTotalEsperado
  )
    return;

  const cartao = state.cartoes.find((c) => c.id === cartaoId);
  if (!cartao) {
    elements.faturaCartaoNomeTitulo.textContent = "Cartão não encontrado";
    if (elements.faturaMesTitulo) elements.faturaMesTitulo.textContent = "";
    elements.listaComprasFaturaCartaoUl.innerHTML =
      "<li>Ocorreu um erro ao carregar os detalhes.</li>";
    return;
  }

  // Limpa o simulador ao abrir uma nova fatura
  if (elements.inputValorBanco) elements.inputValorBanco.value = "";
  if (elements.resultadoDiferenca) {
    elements.resultadoDiferenca.style.display = "none";
    elements.resultadoDiferenca.textContent = "";
  }

  if (cartao.deletado) {
    elements.btnAddDespesaFromFatura.style.display = "none";
  } else {
    elements.btnAddDespesaFromFatura.style.display = "inline-block";
    elements.btnAjustesFatura.style.display = "inline-block";
  }

  elements.btnAddDespesaFromFatura.dataset.cartaoId = cartao.id;
  elements.btnAddDespesaFromFatura.dataset.cartaoNome = cartao.nome;
  elements.btnAjustesFatura.dataset.cartaoId = cartao.id;
  elements.btnAjustesFatura.dataset.mesAnoReferencia = mesAnoFatura;
  elements.faturaCartaoNomeTitulo.dataset.cartaoId = cartaoId;
  elements.faturaCartaoNomeTitulo.dataset.mesAno = mesAnoFatura;
  // Título em duas linhas: o nome do cartão e, abaixo, o mês por extenso entre as setas
  elements.faturaCartaoNomeTitulo.textContent = cartao.nome;

  const [ano, mes] = mesAnoFatura.split("-").map(Number);
  if (elements.faturaMesTitulo) {
    elements.faturaMesTitulo.textContent = new Date(
      ano,
      mes - 1,
      1,
    ).toLocaleString("pt-BR", { month: "long", year: "numeric" });
  }
  const dataVenc = new Date(ano, mes - 1, cartao.diaVencimentoFatura);
  elements.faturaCartaoDataVencimento.textContent = dataVenc.toLocaleDateString(
    "pt-BR",
    { day: "2-digit", month: "2-digit", year: "numeric" },
  );

  // 1. Minhas Compras e Ajustes
  const minhasCompras = state.transacoes.filter(
    (t) =>
      t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
      t.cartaoId === cartaoId &&
      t.mesAnoReferencia === mesAnoFatura,
  );
  const ajustes = state.ajustesFatura.filter(
    (a) => a.cartaoId === cartaoId && a.mesAnoReferencia === mesAnoFatura,
  );
  const totalMinhasBruto = minhasCompras.reduce(
    (total, compra) => total + compra.valor,
    0,
  );
  const totalAjustes = ajustes.reduce(
    (total, ajuste) => total + ajuste.valor,
    0,
  );
  const minhaParteLiquida = totalMinhasBruto - totalAjustes;

  // 2. Compras de Terceiros
  const comprasTerceiros = state.dividasTerceiros.filter(
    (d) =>
      d.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
      d.cartaoId === cartaoId &&
      d.mesAnoReferencia === mesAnoFatura,
  );
  const totalTerceiros = comprasTerceiros.reduce(
    (total, d) => total + d.valor,
    0,
  );

  // 3. Atualizar Bloco de Conferência
  const totalEsperado = minhaParteLiquida + totalTerceiros;
  elements.auditMinhasCompras.innerHTML = valorPrivado(minhaParteLiquida);
  elements.auditTerceiros.innerHTML = valorPrivado(totalTerceiros);
  elements.auditTotalEsperado.innerHTML = valorPrivado(totalEsperado);

  // ESTA LINHA É A CHAVE DO PROBLEMA: Ela "injeta" o valor para o simulador ler
  elements.auditTotalEsperado.setAttribute(
    "data-valor-calculado",
    totalEsperado.toString(),
  );

  // NOVO: Verifica se esta fatura específica está marcada como conferida no estado global
  if (elements.checkFaturaConferida) {
    const isConferida = state.faturasConferidas.some(
      (f) => f.cartaoId === cartaoId && f.mesAno === mesAnoFatura,
    );
    elements.checkFaturaConferida.checked = isConferida;
  }

  let itensParaRenderizar = [
    ...minhasCompras.map((c) => ({ ...c, renderType: "compra" })),
    // Aberta pela aba "Despesas totais": as compras de terceiros entram num grupo próprio
    ...(state.faturaComTerceiros
      ? comprasTerceiros.map((d) => ({ ...d, renderType: "terceiro" }))
      : []),
    ...ajustes.map((a) => ({ ...a, renderType: "ajuste" })),
  ];

  // Ordem dos blocos: minhas compras, compras de terceiros e ajustes
  const ordemBloco = { compra: 1, terceiro: 2, ajuste: 3 };

  itensParaRenderizar.sort((a, b) => {
    if (a.renderType !== b.renderType)
      return ordemBloco[a.renderType] - ordemBloco[b.renderType];
    const prioridade = {
      [CONSTS.FREQUENCIA.RECORRENTE]: 1,
      [CONSTS.FREQUENCIA.PARCELADA]: 2,
      [CONSTS.FREQUENCIA.UNICA]: 3,
    };
    const prioridadeA = prioridade[a.frequencia] || 4;
    const prioridadeB = prioridade[b.frequencia] || 4;
    if (prioridadeA !== prioridadeB) return prioridadeA - prioridadeB;
    return b.valor - a.valor;
  });

  elements.listaComprasFaturaCartaoUl.innerHTML = "";
  if (itensParaRenderizar.length === 0) {
    elements.listaComprasFaturaCartaoUl.innerHTML =
      "<li>Nenhuma compra ou ajuste nesta fatura.</li>";
    return;
  }

  // Subtítulos dos grupos (Recorrentes, Parceladas, Únicas, Outras, Terceiros e Ajustes), com quantidade e subtotal
  const grupoDoItem = (item) =>
    item.renderType === "ajuste"
      ? "Ajustes"
      : item.renderType === "terceiro"
        ? "Terceiros"
        : rotuloGrupoFrequencia(item.frequencia);
  const resumoGrupos = {};
  itensParaRenderizar.forEach((item) => {
    const grupo = grupoDoItem(item);
    if (!resumoGrupos[grupo]) resumoGrupos[grupo] = { quantidade: 0, total: 0 };
    resumoGrupos[grupo].quantidade += 1;
    resumoGrupos[grupo].total += Number(item.valor) || 0;
  });
  let grupoAtual = null;

  itensParaRenderizar.forEach((item) => {
    const grupo = grupoDoItem(item);
    if (grupo !== grupoAtual) {
      grupoAtual = grupo;
      const resumo = resumoGrupos[grupo];
      const subtotal = valorPrivado(arredondarCentavos(resumo.total));
      elements.listaComprasFaturaCartaoUl.appendChild(
        criarTituloGrupoFatura(
          grupo,
          resumo.quantidade,
          grupo === "Ajustes" ? `- ${subtotal}` : subtotal,
        ),
      );
    }

    const li = document.createElement("li");
    li.classList.add("transaction-item");
    if (item.renderType === "compra") {
      li.dataset.transactionId = item.id;
      li.dataset.id = item.id;
      const detailsDiv = document.createElement("div");
      detailsDiv.classList.add("transaction-details");
      detailsDiv.innerHTML = `<span class="compra-nome">${item.nome}</span><span class="compra-valor">${valorPrivado(item.valor)}</span>`;
      const actionsDiv = document.createElement("div");
      actionsDiv.classList.add("transaction-actions");
      if (item.frequencia === CONSTS.FREQUENCIA.PARCELADA) {
        const skipButton = document.createElement("button");
        skipButton.className = "btn-skip-parcela";
        skipButton.innerHTML = "⏩";
        skipButton.title = "Adiar esta parcela e as seguintes em um mês";
        skipButton.dataset.id = item.id;
        skipButton.dataset.serieId = item.serieId;
        skipButton.dataset.mesAnoReferencia = item.mesAnoReferencia;
        actionsDiv.appendChild(skipButton);
      }
      const editButton = document.createElement("button");
      editButton.className = "btn-edit";
      editButton.innerHTML = "✎";
      editButton.title = "Editar Compra";
      editButton.dataset.id = item.id;
      actionsDiv.appendChild(editButton);
      const deleteButton = document.createElement("button");
      deleteButton.className = "btn-delete";
      deleteButton.innerHTML = "✖";
      deleteButton.title = "Excluir Compra";
      deleteButton.dataset.id = item.id;
      actionsDiv.appendChild(deleteButton);
      li.appendChild(detailsDiv);
      li.appendChild(actionsDiv);
    } else if (item.renderType === "terceiro") {
      // Compra de terceiro: nome (com a parcela), a pessoa abaixo e o valor, sem botões
      // (é editada, excluída e reembolsada em Despesas de terceiros)
      let nomeCompra = item.nomeTransacao;
      if (item.frequencia === CONSTS.FREQUENCIA.PARCELADA)
        nomeCompra += ` (${item.parcelaAtual}/${item.totalParcelas})`;
      const pessoa = state.pessoas.find((p) => p.id === item.pessoaId);
      const nomePessoa = pessoa ? pessoa.nome : "Pessoa desconhecida";
      li.innerHTML = `<div class="transaction-details"><span class="compra-nome">${nomeCompra}<small style="display: block; color: #7f8c8d; font-size: 0.8em; margin-top: 2px;">${nomePessoa}</small></span><span class="compra-valor">${valorPrivado(item.valor)}</span></div>`;
    } else if (item.renderType === "ajuste") {
      li.classList.add("ajuste-fatura-item");
      li.innerHTML = `<div class="transaction-details"><span class="compra-nome">${item.descricao}</span><span class="compra-valor">- ${valorPrivado(item.valor)}</span></div>`;
    }
    elements.listaComprasFaturaCartaoUl.appendChild(li);
  });
}

export function renderizarListaCartoesCadastrados() {
  // Só renderiza no contexto Cartões de crédito da Home (o antigo modal de cartões foi removido)
  if (state.modoVisualizacao !== "cartoes") return;
  const listaUl = elements.listaCartoesHomeUl;

  if (!listaUl) return;
  listaUl.innerHTML = "";

  const mesAnoAtual = getMesAnoChave(state.currentDate);
  // Aba "minhas": só as minhas compras menos os ajustes (igual à fatura em Transações);
  // aba "totais": também as compras de terceiros
  const incluirTerceiros = state.cartoesAbaAtiva === "totais";

  // Lançamentos de cada cartão no mês, conforme a aba ativa
  const lancamentosDoCartao = (cartao) => {
    const minhas = state.transacoes.filter(
      (t) => t.cartaoId === cartao.id && t.mesAnoReferencia === mesAnoAtual,
    );
    const terceiros = incluirTerceiros
      ? state.dividasTerceiros.filter(
          (d) => d.cartaoId === cartao.id && d.mesAnoReferencia === mesAnoAtual,
        )
      : [];
    const ajustes = state.ajustesFatura.filter(
      (a) => a.cartaoId === cartao.id && a.mesAnoReferencia === mesAnoAtual,
    );
    return { minhas, terceiros, ajustes };
  };

  // Cartões ativos sempre aparecem; um cartão excluído aparece, nas duas abas, em todo mês
  // em que a fatura tiver lançamentos (meus, de terceiros ou ajustes), inclusive a partir do
  // mês de corte (dataExclusao), para a soma refletir o que há a pagar
  const cartoesVisiveis = state.cartoes.filter((c) => {
    if (!c.deletado) return true;
    const temLancamento = (lista) =>
      lista.some((x) => x.cartaoId === c.id && x.mesAnoReferencia === mesAnoAtual);
    return (
      temLancamento(state.transacoes) ||
      temLancamento(state.dividasTerceiros) ||
      temLancamento(state.ajustesFatura)
    );
  });

  if (cartoesVisiveis.length === 0) {
    listaUl.innerHTML =
      '<li style="text-align: center; padding: 20px; color: #777;">Nenhum cartão ativo.</li>';
    return;
  }

  const cartoesOrdenados = [...cartoesVisiveis].sort(
    (a, b) => a.diaVencimentoFatura - b.diaVencimentoFatura,
  );

  // Soma dos "Total no Mês" exibidos em cada cartão, para a linha de total abaixo da lista
  let totalTodosCartoes = 0;

  cartoesOrdenados.forEach((cartao) => {
    const { minhas, terceiros, ajustes } = lancamentosDoCartao(cartao);

    const totalMes =
      minhas.reduce((s, t) => s + t.valor, 0) +
      terceiros.reduce((s, t) => s + t.valor, 0) -
      ajustes.reduce((s, t) => s + t.valor, 0);
    totalTodosCartoes += totalMes;

    // Cartão excluído: tag "Excluído" (como na fatura em Transações) e sem os botões ➕ ✎ ✖
    const seloExcluido = cartao.deletado
      ? '<span class="status-excluido" style="background: #95a5a6; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.75em; margin-left: 5px; font-weight: normal;">Excluído</span>'
      : "";
    const botoesAcao = cartao.deletado
      ? ""
      : `
                <div class="transaction-actions">
                    <button class="btn-add-despesa-cartao" data-id="${cartao.id}" data-nome="${cartao.nome}" title="Adicionar Despesa">➕</button>
                    <button class="btn-edit-cartao" data-id="${cartao.id}" title="Editar">✎</button>
                    <button class="btn-delete-cartao" data-id="${cartao.id}" title="Excluir">✖</button>
                </div>`;

    const li = document.createElement("li");
    li.innerHTML = `
                <div class="cartao-info" data-id="${cartao.id}" style="cursor:pointer; flex-grow: 1;">
                    <span class="cartao-nome" style="font-weight:bold;">${cartao.nome}${seloExcluido}</span>
                    <span class="cartao-vencimento" style="font-size:0.85em; color:#666;">Vencimento: ${cartao.diaVencimentoFatura}</span>
                    <span class="cartao-valor" style="font-size:0.85em; color:#666;">Valor: <strong>${valorPrivado(totalMes)}</strong></span>
                </div>${botoesAcao}`;
    listaUl.appendChild(li);
  });

  // Linha discreta com o total de todos os cartões no mês (soma dos valores exibidos acima)
  const liTotal = document.createElement("li");
  liTotal.className = "cartoes-total-geral";
  liTotal.innerHTML = `<span>Total dos cartões no mês: <strong>${valorPrivado(totalTodosCartoes)}</strong></span>`;
  listaUl.appendChild(liTotal);
}

export function preencherModalEdicaoCartao(cartaoId) {
  const cartao = state.cartoes.find((c) => c.id === cartaoId);
  if (cartao && elements.modalCadastrarCartao) {
    if (elements.modalCartaoTitulo)
      elements.modalCartaoTitulo.textContent = "Editar Cartão";
    if (elements.nomeCartaoInputModal)
      elements.nomeCartaoInputModal.value = cartao.nome;
    if (elements.diaVencimentoFaturaInputModal)
      elements.diaVencimentoFaturaInputModal.value = cartao.diaVencimentoFatura;
    if (elements.btnSalvarCartaoModalBtn)
      elements.btnSalvarCartaoModalBtn.textContent = "Salvar Alterações";
  }
}

export function abrirModalAjustesFatura(
  cartaoId,
  mesAno,
  callbackFecharFatura,
  callbackAbrirModal,
) {
  if (!elements.modalAjustesFatura) return;
  const cartao = state.cartoes.find((c) => c.id === cartaoId);
  if (!cartao) return;

  elements.modalAjustesFatura.dataset.cartaoId = cartaoId;
  elements.modalAjustesFatura.dataset.mesAno = mesAno;
  elements.modalAjustesFaturaTitulo.textContent = `Ajustes na Fatura ${cartao.nome}`;

  popularModalAjustes(cartaoId, mesAno);

  callbackFecharFatura(elements.modalDetalhesFaturaCartao);
  // Adicionado "null" e "generic" para evitar o erro de reset
  callbackAbrirModal(elements.modalAjustesFatura, null, "generic");
}

export function popularModalAjustes(cartaoId, mesAno) {
  elements.listaAjustesFaturaUl.innerHTML = "";
  const ajustesDoPeriodo = state.ajustesFatura.filter(
    (a) => a.cartaoId === cartaoId && a.mesAnoReferencia === mesAno,
  );
  if (ajustesDoPeriodo.length === 0) {
    elements.listaAjustesFaturaUl.innerHTML =
      "<li>Nenhum ajuste para esta fatura.</li>";
  } else {
    ajustesDoPeriodo.forEach((ajuste) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="ajuste-descricao">${ajuste.descricao}</span><span class="ajuste-valor">- ${valorPrivado(ajuste.valor)}</span><button class="btn-delete-ajuste" data-id="${ajuste.id}" title="Excluir Ajuste">✖</button>`;
      elements.listaAjustesFaturaUl.appendChild(li);
    });
  }
  const totalAjustes = calcularTotalAjustes(cartaoId, mesAno);
  elements.totalAjustesValorSpan.innerHTML = valorPrivado(totalAjustes);
}

export async function atualizarStatusPagoFatura(
  cartaoId,
  mesAno,
  novoStatus,
  callbackResumo,
) {
  if (!state.currentUser) return;
  try {
    const userRef = db.collection("users").doc(state.currentUser.uid);
    const batch = db.batch();

    // 1. Atualiza compras pessoais vinculadas a esta fatura
    const qTrans = userRef
      .collection("transacoes")
      .where("cartaoId", "==", cartaoId)
      .where("mesAnoReferencia", "==", mesAno);
    const snapTrans = await qTrans.get();
    snapTrans.docs.forEach((doc) => {
      batch.update(doc.ref, { paga: novoStatus });
    });

    // 2. Atualiza despesas de terceiros vinculadas a este cartão e mês
    const qTerceiros = userRef
      .collection("dividasTerceiros")
      .where("cartaoId", "==", cartaoId)
      .where("mesAnoReferencia", "==", mesAno);
    const snapTerceiros = await qTerceiros.get();
    snapTerceiros.docs.forEach((doc) => {
      batch.update(doc.ref, { faturaPaga: novoStatus });
    });

    await batch.commit();
    await registrarUltimaAlteracao();

    // Atualiza a memória local
    state.transacoes.forEach((t) => {
      if (t.cartaoId === cartaoId && t.mesAnoReferencia === mesAno) {
        t.paga = novoStatus;
      }
    });
    state.dividasTerceiros.forEach((d) => {
      if (d.cartaoId === cartaoId && d.mesAnoReferencia === mesAno) {
        d.faturaPaga = novoStatus;
      }
    });

    callbackResumo();
  } catch (error) {
    console.error("Erro ao atualizar status da fatura:", error);
  }
}

export async function prepararSoftDeleteCartao(cartaoId, callbackAbrirModal) {
  const cartao = state.cartoes.find((c) => c.id === cartaoId);
  if (!cartao) return;

  if (elements.loadingSpinnerOverlay)
    elements.loadingSpinnerOverlay.style.display = "flex";

  try {
    // ESTA CONSULTA EXIGE UM ÍNDICE COMPOSTO NO FIREBASE
    const querySnapshot = await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .where("cartaoId", "==", cartaoId)
      .orderBy("mesAnoReferencia", "desc")
      .limit(1)
      .get();

    let textoInformativo = "";
    let dataSugerida = "";

    if (!querySnapshot.empty) {
      const ultimaTransacao = querySnapshot.docs[0].data();
      const [ano, mes] = ultimaTransacao.mesAnoReferencia.split("-");
      const nomeMes = new Date(ano, mes - 1).toLocaleString("pt-BR", {
        month: "long",
      });

      textoInformativo = `A última fatura com compras para o cartão "${cartao.nome}" é ${nomeMes} de ${ano}.`;

      // Sugere o mês seguinte à última compra como data de corte padrão
      let dataCorte = new Date(ano, mes, 1);
      dataSugerida = `${dataCorte.getFullYear()}-${(dataCorte.getMonth() + 1)
        .toString()
        .padStart(2, "0")}`;
    } else {
      textoInformativo = `O cartão "${cartao.nome}" não possui compras cadastradas no histórico.`;
      const hoje = new Date();
      dataSugerida = `${hoje.getFullYear()}-${(hoje.getMonth() + 1)
        .toString()
        .padStart(2, "0")}`;
    }

    elements.infoUltimaCompraCartao.textContent = textoInformativo;
    elements.dataCorteExclusaoCartao.value = dataSugerida;
    elements.modalConfirmarExclusaoCartao.dataset.cartaoId = cartaoId;

    callbackAbrirModal(elements.modalConfirmarExclusaoCartao, null, "generic");
  } catch (error) {
    console.error("Erro ao buscar última parcela:", error);
    alert(
      "Não foi possível buscar o histórico do cartão. Verifique se o índice do Firebase foi criado.",
    );
  } finally {
    if (elements.loadingSpinnerOverlay)
      elements.loadingSpinnerOverlay.style.display = "none";
  }
}

export async function executarSoftDeleteCartao(
  cartaoId,
  dataCorte,
  callbackFechar,
  callbackResumo,
) {
  if (!state.currentUser) return;

  try {
    const userRef = db.collection("users").doc(state.currentUser.uid);

    // 1. Busca no FIREBASE apenas as compras do usuário (transacoes) deste cartão do mês de corte em diante
    const snapshot = await userRef
      .collection("transacoes")
      .where("cartaoId", "==", cartaoId)
      .where("mesAnoReferencia", ">=", dataCorte)
      .get();

    // 2. Exclui as compras do usuário em partes de até 400 (limite de uma gravação em lote),
    // ANTES de marcar o cartão: se uma parte falhar, o cartão continua ativo e a exclusão pode ser repetida
    // (a nova busca encontra apenas as compras que restaram)
    const docsParaExcluir = snapshot.docs;
    for (let i = 0; i < docsParaExcluir.length; i += 400) {
      const batchExclusao = db.batch();
      docsParaExcluir
        .slice(i, i + 400)
        .forEach((doc) => batchExclusao.delete(doc.ref));
      await batchExclusao.commit();
    }

    // 3. Só depois de excluídas todas as compras, marca o cartão como deletado
    const cartaoRef = userRef.collection("cartoes").doc(cartaoId);
    await cartaoRef.update({
      deletado: true,
      dataExclusao: dataCorte,
    });

    await registrarUltimaAlteracao();

    // 4. ATUALIZAÇÃO DA MEMÓRIA LOCAL
    // A. Atualiza o status do cartão no estado para sumir do gerenciador e ganhar a tag na home
    const cartaoIndex = state.cartoes.findIndex((c) => c.id === cartaoId);
    if (cartaoIndex > -1) {
      state.cartoes[cartaoIndex].deletado = true;
      state.cartoes[cartaoIndex].dataExclusao = dataCorte;
    }

    // B. Remove do state.transacoes local as compras que foram excluídas do banco
    state.transacoes = state.transacoes.filter(
      (t) => !(t.cartaoId === cartaoId && t.mesAnoReferencia >= dataCorte),
    );

    alert(
      "Cartão e compras do usuário excluídos. As dívidas de terceiros foram preservadas.",
    );

    callbackFechar(elements.modalConfirmarExclusaoCartao);

    // 5. Atualiza o Resumo Financeiro e a Lista da tela inicial com os dados limpos da memória
    callbackResumo();
  } catch (error) {
    console.error("Erro ao executar soft delete:", error);
    alert(
      "Ocorreu um erro ao excluir o cartão. Parte das compras pode já ter sido excluída, mas o cartão continua ativo. Recarregue a página e repita a exclusão.",
    );
  }
}

/**
 * Salva ou remove o status de conferência de uma fatura no Firebase.
 */
export async function atualizarStatusConferenciaFatura(
  cartaoId,
  mesAno,
  status,
) {
  if (!state.currentUser) return;

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("faturasConferidas");

  const docId = `${cartaoId}_${mesAno}`;

  try {
    if (status) {
      await ref.doc(docId).set({ cartaoId, mesAno, conferidoEm: new Date() });
    } else {
      await ref.doc(docId).delete();
    }
    await registrarUltimaAlteracao();
  } catch (error) {
    console.error("Erro ao atualizar status de conferência:", error);
  }
}
