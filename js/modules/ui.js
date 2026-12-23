import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import {
  formatCurrency,
  valorPrivado,
  getMesAnoChave,
  parseDateString,
  calcularTotalAjustes,
  isOrcamentoFechado,
  arredondarCentavos,
} from "./utils.js";
import {
  obterDadosFinanceirosAgrupados,
  efeitoDoTransporteNoSaldo,
} from "./reports.js";

/**
 * Linha condicional do Transporte de saldo no Resumo Financeiro da sidebar.
 * Rótulo curto (o mês é o exibido) e azul acinzentado claro (#a9bccf), legível no fundo escuro da sidebar.
 */
function atualizarLinhaTransporteSidebar(idLinha, rotulo, efeito, ancora) {
  let linha = document.getElementById(idLinha);
  if (!rotulo) {
    if (linha) linha.style.display = "none";
    return;
  }
  if (!linha) {
    linha = document.createElement("div");
    linha.id = idLinha;
    linha.className = "summary-item";
    linha.style.color = "#a9bccf";
    linha.innerHTML = "<span></span> <span></span>";
    ancora.insertAdjacentElement("beforebegin", linha);
  }
  linha.style.display = "flex";
  linha.children[0].textContent = rotulo;
  linha.children[1].textContent = `${efeito >= 0 ? "+ " : "- "}${formatCurrency(Math.abs(efeito))}`;
}

/**
 * Linha condicional do Ajuste de saldo no Resumo Financeiro da sidebar, entre as receitas (e os resgates)
 * e as despesas, com o valor com sinal, em mostarda claro (#e5c76b), legível no fundo escuro da sidebar.
 */
function atualizarLinhaAjusteSaldoSidebar(temAjuste, valor) {
  let linha = document.getElementById("linhaResumoAjusteSaldo");
  if (!temAjuste) {
    if (linha) linha.style.display = "none";
    return;
  }
  if (!linha) {
    linha = document.createElement("div");
    linha.id = "linhaResumoAjusteSaldo";
    linha.className = "summary-item";
    linha.style.color = "#e5c76b";
    linha.innerHTML = "<span>Ajuste de saldo:</span> <span></span>";
    elements.totalDespesasDisplay.parentElement.insertAdjacentElement(
      "beforebegin",
      linha,
    );
  }
  linha.style.display = "flex";
  linha.children[1].textContent = `${valor >= 0 ? "+ " : "- "}${formatCurrency(Math.abs(valor))}`;
}

export function updateMonthDisplay(callbackRender) {
  if (!elements.monthPicker) return;

  const ano = state.currentDate.getFullYear();
  const mes = String(state.currentDate.getMonth() + 1).padStart(2, "0");
  elements.monthPicker.value = `${ano}-${mes}`;

  const limitDate = new Date();
  limitDate.setMonth(limitDate.getMonth() + 24);
  elements.nextMonthBtn.disabled =
    getMesAnoChave(state.currentDate) >= getMesAnoChave(limitDate);

  // Cabeçalho do Resumo Financeiro (sidebar): nome do mês e seta "›" no mesmo estado da seta do topo
  if (elements.resumoMesAtual) {
    elements.resumoMesAtual.textContent = state.currentDate.toLocaleString(
      "pt-BR",
      { month: "long", year: "numeric" },
    );
  }
  if (elements.btnResumoMesSeguinte) {
    elements.btnResumoMesSeguinte.disabled = elements.nextMonthBtn.disabled;
  }

  if (elements.searchInput.value.trim() === "") {
    callbackRender();
  }
}

export function atualizarResumoFinanceiro() {
  if (
    !elements.totalReceitasDisplay ||
    !elements.totalDespesasDisplay ||
    !elements.saldoMesDisplay
  )
    return;

  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const orcamentosDoMes = state.orcamentos.filter(
    (o) => o.mesAnoReferencia === mesAnoAtual,
  );

  // CONSUMO DO MOTOR CENTRALIZADO
  const dados = obterDadosFinanceirosAgrupados(state.currentDate);

  // --- ATUALIZAÇÃO VISUAL ---
  elements.totalReceitasDisplay.textContent = formatCurrency(
    dados.totalReceitas,
  );

  // Linha condicional de Resgates na Sidebar
  let containerResgate = document.getElementById("linhaResumoResgates");
  if (dados.totalResgates > 0) {
    if (!containerResgate) {
      containerResgate = document.createElement("div");
      containerResgate.id = "linhaResumoResgates";
      containerResgate.className = "summary-item";
      containerResgate.style.color = "#9b59b6";
      containerResgate.innerHTML = `<span>Resgates do mês:</span> <span id="totalResgates">${formatCurrency(dados.totalResgates)}</span>`;
      elements.totalReceitasDisplay.parentElement.insertAdjacentElement(
        "afterend",
        containerResgate,
      );
    } else {
      containerResgate.style.display = "flex";
      const elTotal = document.getElementById("totalResgates");
      if (elTotal) elTotal.textContent = formatCurrency(dados.totalResgates);
    }
  } else if (containerResgate) {
    containerResgate.style.display = "none";
  }

  elements.totalDespesasDisplay.textContent = formatCurrency(
    dados.despesasTotaisLiquidas,
  );

  // Linha condicional de Aportes na Sidebar
  let containerAporte = document.getElementById("linhaResumoAportes");
  if (dados.totalAportesGeral > 0) {
    if (!containerAporte) {
      containerAporte = document.createElement("div");
      containerAporte.id = "linhaResumoAportes";
      containerAporte.className = "summary-item";
      containerAporte.style.color = "#3498db";
      containerAporte.innerHTML = `<span>Aportes do mês:</span> <span id="totalAportes">${formatCurrency(dados.totalAportesGeral)}</span>`;
      elements.totalDespesasDisplay.parentElement.insertAdjacentElement(
        "afterend",
        containerAporte,
      );
    } else {
      containerAporte.style.display = "flex";
      const elTotal = document.getElementById("totalAportes");
      if (elTotal)
        elTotal.textContent = formatCurrency(dados.totalAportesGeral);
    }
  } else if (containerAporte) {
    containerAporte.style.display = "none";
  }

  // Linhas condicionais do Transporte de saldo: o recebido abre o resumo; o enviado vem logo antes do Saldo do mês
  const transportesDoMes = state.transacoes.filter(
    (t) =>
      t.mesAnoReferencia === mesAnoAtual &&
      t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE,
  );
  const transporteRecebidoDoMes = transportesDoMes.find(
    (t) => t.papel === "recebimento",
  );
  const transporteEnviadoDoMes = transportesDoMes.find(
    (t) => t.papel === "envio",
  );
  atualizarLinhaTransporteSidebar(
    "linhaResumoTransporteRecebido",
    transporteRecebidoDoMes
      ? transporteRecebidoDoMes.sentido === "deficit"
        ? "Déficit herdado:"
        : "Saldo recebido:"
      : null,
    dados.transporteRecebido,
    elements.totalReceitasDisplay.parentElement,
  );
  atualizarLinhaTransporteSidebar(
    "linhaResumoTransporteEnviado",
    transporteEnviadoDoMes
      ? transporteEnviadoDoMes.sentido === "deficit"
        ? "Déficit coberto:"
        : "Saldo transportado:"
      : null,
    -dados.transporteEnviado,
    elements.saldoMesDisplay.parentElement,
  );

  // Linha condicional do Ajuste de saldo (só quando o mês tiver ajuste)
  atualizarLinhaAjusteSaldoSidebar(
    state.transacoes.some(
      (t) =>
        t.mesAnoReferencia === mesAnoAtual &&
        t.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO,
    ),
    dados.ajusteSaldo,
  );

  elements.saldoMesDisplay.textContent = formatCurrency(dados.saldoFinal);

  if (!state.areValuesHidden) {
    elements.saldoMesDisplay.style.color =
      dados.saldoFinal > 0
        ? "#27ae60"
        : dados.saldoFinal < 0
          ? "#e74c3c"
          : "#3498db";
  } else {
    elements.saldoMesDisplay.style.color = "";
  }

  if (elements.btnFecharTodosOrcamentos) {
    const algumAberto = orcamentosDoMes.some(
      (orc) => !isOrcamentoFechado(orc.id, mesAnoAtual),
    );
    elements.btnFecharTodosOrcamentos.innerHTML = algumAberto
      ? "🔓 Fechar todos os orçamentos"
      : "🔒 Abrir todos os orçamentos";
  }
}

export function abrirModalEspecifico(
  modalElement,
  idParaEditar = null,
  tipoModal = "transacao",
  callbacks = {},
) {
  if (!modalElement) return;

  // 1. Controle de Pilha (Z-Index)
  modalElement.style.zIndex = 1000 + state.openModals.length * 10;
  if (!state.openModals.includes(modalElement)) {
    state.openModals.push(modalElement);
  }

  // 2. Execução da Lógica por Tipo
  try {
    if (tipoModal === "transacao") {
      state.isEditMode = !!idParaEditar;
      state.editingTransactionId = idParaEditar;
      if (callbacks.resetModalNovaTransacao)
        callbacks.resetModalNovaTransacao();
      if (state.isEditMode && callbacks.preencherModalParaEdicao) {
        callbacks.preencherModalParaEdicao(state.editingTransactionId);
      }
    } else if (tipoModal === "patrimonio") {
      if (callbacks.renderizarLista) callbacks.renderizarLista();
    } else if (tipoModal === "patrimonioForm") {
      if (idParaEditar) {
        if (callbacks.preencherModal) callbacks.preencherModal(idParaEditar);
      } else {
        if (callbacks.resetForm) callbacks.resetForm();
      }
    } else if (tipoModal === "patrimonioHistorico") {
      if (callbacks.popularHistorico) callbacks.popularHistorico(idParaEditar);
    } else if (tipoModal === "cartaoCadastroEdicao") {
      state.isCartaoEditMode = !!idParaEditar;
      if (callbacks.resetModalCartao) callbacks.resetModalCartao();
      if (state.isCartaoEditMode && callbacks.preencherModalEdicaoCartao) {
        elements.cartaoEditIdInput.value = idParaEditar;
        callbacks.preencherModalEdicaoCartao(idParaEditar);
      }
    } else if (tipoModal === "orcamentoCadastroEdicao") {
      state.isOrcamentoEditMode = !!idParaEditar;
      if (callbacks.resetFormOrcamento) callbacks.resetFormOrcamento();
      if (
        state.isOrcamentoEditMode &&
        callbacks.preencherModalEdicaoOrcamento
      ) {
        elements.orcamentoEditIdInput.value = idParaEditar;
        callbacks.preencherModalEdicaoOrcamento(idParaEditar);
      }
    } else if (tipoModal === "gerenciarPessoas") {
      if (callbacks.renderizarListaPessoas) callbacks.renderizarListaPessoas();
    }
  } catch (error) {
    console.error(`Erro ao processar modal ${tipoModal}:`, error);
  }

  // 3. Exibição Visual ( display: flex ) com trava de rolagem e preservação de posição
  modalElement.style.display = "flex";
  if (state.openModals.length === 1) {
    // Memoriza a altura exata onde o usuário estava na página
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    elements.bodyEl.dataset.scrollY = scrollY;
    elements.bodyEl.style.top = `-${scrollY}px`;
    // Informa à sidebar fixa (computador) quanto a página estava rolada, para ela não pular atrás do modal
    elements.bodyEl.style.setProperty("--deslocamento-modal", `${scrollY}px`);
    elements.bodyEl.classList.add("modal-aberto");
  }
}

export function fecharModalEspecifico(modalElement) {
  if (!modalElement) return;
  modalElement.style.display = "none";
  state.openModals = state.openModals.filter((m) => m !== modalElement);
  if (state.openModals.length === 0) {
    // Restaura a página exatamente para a posição original onde o usuário estava
    const scrollY = parseInt(elements.bodyEl.dataset.scrollY || "0", 10);
    elements.bodyEl.classList.remove("modal-aberto");
    elements.bodyEl.style.top = "";
    elements.bodyEl.style.removeProperty("--deslocamento-modal");
    delete elements.bodyEl.dataset.scrollY;
    window.scrollTo(0, scrollY);
  }

  switch (modalElement.id) {
    case "modalNovaTransacao":
      state.isQuickAddMode = false;
      state.isModoTerceiros = false;
      state.isEditMode = false;
      state.editingTransactionId = null;
      state.editingSerieId = null;
      if (elements.tipoTransacaoSelect)
        elements.tipoTransacaoSelect.disabled = false;
      break;
    case "modalCadastrarCartao":
      state.isCartaoEditMode = false;
      if (elements.cartaoEditIdInput) elements.cartaoEditIdInput.value = "";
      break;
    case "modalDetalhesFaturaCartao":
      state.currentFaturaDate = null;
      break;
    case "modalCadastrarOrcamento":
      if (elements.orcamentoEditIdInput)
        elements.orcamentoEditIdInput.value = "";
      if (elements.nomeOrcamentoInput) elements.nomeOrcamentoInput.value = "";
      if (elements.valorOrcamentoInput) elements.valorOrcamentoInput.value = "";
      if (elements.diaOrcamentoInput) elements.diaOrcamentoInput.value = "";
      break;
    case "modalDetalhesPatrimonio":
      state.currentPatrimonioExtratoDate = null;
      if (elements.listaHistoricoPatrimonioUl)
        elements.listaHistoricoPatrimonioUl.innerHTML = "";
      break;
  }
}

export function criarElementoReceita(item, actionsDiv) {
  const dataFormatada = item.dataEntrada
    ? new Date(parseDateString(item.dataEntrada)).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "N/D";
  const editButton = document.createElement("button");
  editButton.className = "btn-edit";
  editButton.innerHTML = "✎";
  editButton.title = "Editar";
  editButton.dataset.id = item.id;
  actionsDiv.appendChild(editButton);

  const deleteButton = document.createElement("button");
  deleteButton.className = "btn-delete";
  deleteButton.innerHTML = "✖";
  deleteButton.title = "Excluir";
  deleteButton.dataset.id = item.id;
  actionsDiv.appendChild(deleteButton);

  return `<span class="transaction-name">${item.nome}</span>
                <div class="transaction-value-date-group">
                    <span class="transaction-value">${formatCurrency(
                      item.valor,
                    )}</span>
                    <span class="transaction-date">Entrada: ${dataFormatada}</span>
                </div>`;
}

export function criarElementoPatrimonio(item, actionsDiv) {
  let naturezaFinal = item.natureza;

  if (item.patrimonioId) {
    const subReal = (state.patrimonioSubcategorias || []).find(
      (s) => s.id === item.patrimonioId,
    );
    if (subReal) {
      const catReal = (state.patrimonioCategorias || []).find(
        (c) => c.id === subReal.categoriaId,
      );
      if (catReal) naturezaFinal = catReal.tipo;
    }
  }

  const naturezaLabel =
    naturezaFinal === "ativo"
      ? "Formação de Ativos"
      : "Recursos para Amortização";

  const operacaoMap = {
    aporte: "Aporte",
    resgate: "Resgate",
    amortizacao: "Amortização",
  };
  const tituloOperacao = operacaoMap[item.operacao] || "Operação";

  const dataFormatada = item.dataOperacao
    ? new Date(parseDateString(item.dataOperacao)).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "N/D";

  const editButton = document.createElement("button");
  editButton.className = "btn-edit";
  editButton.innerHTML = "✎";
  editButton.dataset.id = item.id;
  actionsDiv.appendChild(editButton);

  const deleteButton = document.createElement("button");
  deleteButton.className = "btn-delete";
  deleteButton.innerHTML = "✖";
  deleteButton.dataset.id = item.id;
  actionsDiv.appendChild(deleteButton);

  const parcelaInfo =
    item.frequencia === CONSTS.FREQUENCIA.PARCELADA && item.totalParcelas
      ? ` (${item.parcelaAtual}/${item.totalParcelas})`
      : "";

  const subtextoDisplay = `${naturezaLabel} - ${item.nome}${parcelaInfo}`;

  return `<label class="transaction-main-info" for="patrimonio-${item.id}">
            <input type="checkbox" id="patrimonio-${item.id}" data-transaction-id="${item.id}" ${item.paga ? "checked" : ""}>
            <div class="transaction-name-category">
                <span class="transaction-name" style="font-weight: bold; letter-spacing: 0.5px;">${tituloOperacao}</span>
                <span class="transaction-category">${subtextoDisplay}</span>
            </div>
          </label>
          <div class="transaction-value-date">
              <span class="transaction-value" style="color: #34495e;">${formatCurrency(item.valor)}</span>
              <span class="transaction-date">${dataFormatada}</span>
              ${item.paga ? '<span class="status-paga">Concluído</span>' : ""}
          </div>`;
}

export function criarElementoDespesa(item, actionsDiv) {
  let categoriaDisplay = `(Ordinária${
    item.frequencia === CONSTS.FREQUENCIA.PARCELADA && item.totalParcelas
      ? ` - ${item.parcelaAtual || "?"}/${item.totalParcelas}`
      : ""
  })`;
  let nomeDisplay = item.nome;
  if (item.frequencia === CONSTS.FREQUENCIA.PARCELADA) {
    nomeDisplay = item.nome.replace(/\s\(\d+\/\d+\)$/, "");
  }
  const dataFormatada = item.dataVencimento
    ? new Date(parseDateString(item.dataVencimento)).toLocaleDateString(
        "pt-BR",
        { day: "2-digit", month: "2-digit", year: "numeric" },
      )
    : "N/D";

  const seloPaga = item.paga ? '<span class="status-paga">Paga</span>' : "";

  // No celular, a tag "Paga" aparece na linha dos botões ✎ ✖ (o CSS mostra só uma das duas cópias)
  if (seloPaga) {
    const selosAcoes = document.createElement("span");
    selosAcoes.className = "selos-acoes";
    selosAcoes.innerHTML = seloPaga;
    actionsDiv.appendChild(selosAcoes);
  }

  const editButton = document.createElement("button");
  editButton.className = "btn-edit";
  editButton.innerHTML = "✎";
  editButton.title = "Editar";
  editButton.dataset.id = item.id;
  actionsDiv.appendChild(editButton);

  const deleteButton = document.createElement("button");
  deleteButton.className = "btn-delete";
  deleteButton.innerHTML = "✖";
  deleteButton.title = "Excluir";
  deleteButton.dataset.id = item.id;
  actionsDiv.appendChild(deleteButton);

  return `<label class="transaction-main-info" for="despesa-${item.id}">
                    <input type="checkbox" id="despesa-${
                      item.id
                    }" data-transaction-id="${item.id}" ${
                      item.paga ? "checked" : ""
                    }>
                    <div class="transaction-name-category">
                        <span class="transaction-name">${nomeDisplay}<span class="selos-nome">${seloPaga}</span></span>
                        <span class="transaction-category">${categoriaDisplay}</span>
                    </div>
                </label>
                <div class="transaction-value-date">
                    <span class="transaction-value">- ${formatCurrency(
                      item.valor,
                    )}</span>
                    <span class="transaction-date">${dataFormatada}</span>
                </div>`;
}

export function criarElementoFatura(item, actionsDiv) {
  const dataFormatada = item.dataVencimentoDisplay
    ? new Date(parseDateString(item.dataVencimentoDisplay)).toLocaleDateString(
        "pt-BR",
        {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        },
      )
    : "N/D";

  const seloExcluido = item.isDeletado
    ? '<span class="status-excluido" style="background: #95a5a6; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.75em; margin-left: 5px;">Excluído</span>'
    : "";

  const seloConferida = item.isConferida
    ? '<span class="status-conferida" style="background: #3498db; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.75em; margin-left: 5px;">Conferida</span>'
    : "";

  // Ícone de cartão no lugar das palavras "Fatura" e "(Fatura do Cartão)"
  const iconeCartao =
    '<span class="icone-cartao-fatura" title="Fatura do cartão"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"></rect><line x1="2.5" y1="10" x2="21.5" y2="10"></line><line x1="6" y1="15" x2="10" y2="15"></line></svg></span>';

  const seloPaga = item.paga ? '<span class="status-paga">Paga</span>' : "";

  // No celular, as tags "Excluído", "Conferida" e "Paga" aparecem na linha da lupa (o CSS mostra só uma das duas cópias)
  if (seloExcluido || seloConferida || seloPaga) {
    const selosAcoes = document.createElement("span");
    selosAcoes.className = "selos-acoes";
    selosAcoes.innerHTML = `${seloExcluido}${seloConferida}${seloPaga}`;
    actionsDiv.appendChild(selosAcoes);
  }

  const viewButton = document.createElement("button");
  viewButton.className = "btn-view-fatura";
  viewButton.innerHTML = "🔍";
  viewButton.title = "Ver Detalhes da Fatura";
  viewButton.dataset.cartaoId = item.cartaoId;
  viewButton.dataset.mesAnoFatura = item.mesAnoReferencia;
  actionsDiv.appendChild(viewButton);

  return `<label class="transaction-main-info" for="fatura-check-${item.cartaoId}">
                    <input type="checkbox" id="fatura-check-${item.cartaoId}" class="fatura-checkbox" data-cartao-id="${item.cartaoId}" data-mes-ano-fatura="${item.mesAnoReferencia}" ${item.paga ? "checked" : ""}>
                    <div class="transaction-name-category">
                        <span class="transaction-name">${iconeCartao}${item.nome}<span class="selos-nome">${seloExcluido}${seloConferida}${seloPaga}</span></span>
                    </div>
                </label>
                <div class="transaction-value-date">
                    <span class="transaction-value">- ${formatCurrency(item.valor)}</span>
                    <div class="fatura-date-container">
                        <span class="transaction-date">${dataFormatada}</span>
                    </div>
                </div>`;
}

/**
 * Linha do Ajuste de saldo na Home: nome, valor com sinal (efeito no Saldo do mês) e data da última atualização.
 * Os botões têm classes próprias, para nunca abrirem o formulário comum de transação nem a pergunta de série.
 */
export function criarElementoAjusteSaldo(item, actionsDiv) {
  const dataFormatada = item.dataAtualizacao
    ? new Date(parseDateString(item.dataAtualizacao)).toLocaleDateString(
        "pt-BR",
        { day: "2-digit", month: "2-digit", year: "numeric" },
      )
    : "N/D";
  const valor = Number(item.valor) || 0;

  const editButton = document.createElement("button");
  editButton.className = "btn-edit-ajuste-saldo";
  editButton.innerHTML = "✎";
  editButton.title = "Atualizar ajuste de saldo";
  editButton.dataset.mesAno = item.mesAnoReferencia;
  actionsDiv.appendChild(editButton);

  const deleteButton = document.createElement("button");
  deleteButton.className = "btn-delete-ajuste-saldo";
  deleteButton.innerHTML = "✖";
  deleteButton.title = "Excluir ajuste de saldo";
  deleteButton.dataset.ajusteId = item.id;
  actionsDiv.appendChild(deleteButton);

  return `<div class="transaction-main-info">
                    <div class="transaction-name-category">
                        <span class="transaction-name">${item.nome}</span>
                    </div>
                </div>
                <div class="transaction-value-date">
                    <span class="transaction-value">${valor >= 0 ? "+ " : "- "}${formatCurrency(Math.abs(valor))}</span>
                    <span class="transaction-date">${dataFormatada}</span>
                </div>`;
}

/**
 * Linha do Transporte de saldo na Home: nome, etiqueta, valor com sinal (efeito no Saldo do mês) e data.
 * Os botões têm classes próprias, para nunca abrirem o formulário comum de transação nem a pergunta de série.
 */
export function criarElementoTransporte(item, actionsDiv) {
  const dataFormatada = item.dataTransporte
    ? new Date(parseDateString(item.dataTransporte)).toLocaleDateString(
        "pt-BR",
        { day: "2-digit", month: "2-digit", year: "numeric" },
      )
    : "N/D";

  const editButton = document.createElement("button");
  editButton.className = "btn-edit-transporte";
  editButton.innerHTML = "✎";
  editButton.title = "Editar transporte de saldo";
  editButton.dataset.transporteId = item.transporteId;
  actionsDiv.appendChild(editButton);

  const deleteButton = document.createElement("button");
  deleteButton.className = "btn-delete-transporte";
  deleteButton.innerHTML = "✖";
  deleteButton.title = "Excluir transporte de saldo";
  deleteButton.dataset.transporteId = item.transporteId;
  actionsDiv.appendChild(deleteButton);

  return `<div class="transaction-main-info">
                    <div class="transaction-name-category">
                        <span class="transaction-name">${item.nome}</span>
                        <span class="transaction-category">(Transporte de saldo)</span>
                    </div>
                </div>
                <div class="transaction-value-date">
                    <span class="transaction-value">${item.efeitoNoSaldo >= 0 ? "+ " : "- "}${formatCurrency(Math.abs(item.efeitoNoSaldo))}</span>
                    <span class="transaction-date">${dataFormatada}</span>
                </div>`;
}

export function criarElementoOrcamento(item, actionsDiv) {
  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const fechado = isOrcamentoFechado(item.orcamentoId, mesAnoAtual);

  const actionButton = document.createElement("button");
  if (fechado) {
    actionButton.className = "btn-abrir-orcamento";
    actionButton.innerHTML = "🔒";
    actionButton.title = "Reabrir orçamento do mês";
  } else {
    actionButton.className = "btn-fechar-orcamento";
    actionButton.innerHTML = "🔓";
    actionButton.title = "Fechar orçamento do mês";
  }
  actionButton.dataset.orcamentoId = item.orcamentoId;
  actionButton.dataset.mesAno = mesAnoAtual;
  actionsDiv.appendChild(actionButton);

  // NOVO: Botão Alvo 🎯 para ajuste rápido de saldo restante
  const btnAjustarSaldo = document.createElement("button");
  btnAjustarSaldo.className = "btn-ajustar-saldo-orcamento";
  btnAjustarSaldo.innerHTML = "🎯";
  btnAjustarSaldo.title = "Ajustar saldo livre do orçamento";
  btnAjustarSaldo.dataset.orcamentoId = item.orcamentoId;
  btnAjustarSaldo.dataset.mesAno = mesAnoAtual;
  actionsDiv.appendChild(btnAjustarSaldo);

  return `<div class="transaction-main-info">
                    <div class="transaction-name-category">
                        <span class="transaction-name">${item.nome}</span>
                        <span class="transaction-category">(Orçamento)</span>
                    </div>
                </div>
                <div class="transaction-value-date">
                    <span class="transaction-value">- ${formatCurrency(
                      item.valorTotalOrcamento,
                    )}</span>
                    <span class="orcamento-restante ${item.valor < 0 ? "negativo" : item.valor === 0 ? "zerado" : ""}">Restante: ${formatCurrency(
                      item.valor,
                    )}</span>
                </div>`;
}

export function renderizarTransacoesDoMes() {
  if (!elements.listaTransacoesUl || !elements.containerPatrimonioHome) return;

  const abaAtivaAtual = state.homeActiveTab || "gerais";
  const mesAnoReferenciaAtual = getMesAnoChave(state.currentDate);
  const isGestaoContexto = state.modoVisualizacao === "gestao-patrimonio";
  const isRelatoriosContexto = state.modoVisualizacao === "relatorios";
  const isTrackerContexto = state.modoVisualizacao === "weekly-tracker";
  const isTerceirosContexto = state.modoVisualizacao === "terceiros";
  const isOrcamentosContexto = state.modoVisualizacao === "orcamentos";
  const isCartoesContexto = state.modoVisualizacao === "cartoes";

  // --- 1. CONTROLE DE VISIBILIDADE POR CONTEXTO ---
  if (isGestaoContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "block";
    elements.containerPatrimonioHome.style.display = "block";

    import("./patrimony.js").then((m) => {
      m.renderizarListaPatrimonioHierarquica(
        elements.listaPatrimonioHierarquicaHome,
        true,
      );
    });
    atualizarResumoFinanceiro();
    return;
  } else if (isRelatoriosContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerPatrimonioHome)
      elements.containerPatrimonioHome.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "block";

    import("./reports.js").then((m) => {
      m.popularModalRelatorio(state.currentDate);
    });
    atualizarResumoFinanceiro();
    return;
  } else if (isTrackerContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerPatrimonioHome)
      elements.containerPatrimonioHome.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "block";

    import("./weekly-tracker.js").then((m) => {
      m.renderizarTracker();
    });
    atualizarResumoFinanceiro();
    return;
  } else if (isTerceirosContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerPatrimonioHome)
      elements.containerPatrimonioHome.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "block";

    import("./third-party.js").then((m) => {
      state.dividasTerceirosDate = new Date(state.currentDate);
      m.renderizarDividasDoMes();
    });
    atualizarResumoFinanceiro();
    return;
  } else if (isOrcamentosContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerPatrimonioHome)
      elements.containerPatrimonioHome.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "block";

    import("./budgets.js").then((m) => {
      m.renderizarListaOrcamentos();
    });
    atualizarResumoFinanceiro();
    return;
  } else if (isCartoesContexto) {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "none";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "none";
    if (elements.containerPatrimonioHome)
      elements.containerPatrimonioHome.style.display = "none";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "block";

    import("./cards.js").then((m) => {
      m.renderizarListaCartoesCadastrados();
    });
    atualizarResumoFinanceiro();
    return;
  } else {
    if (elements.headerContextTransacoes)
      elements.headerContextTransacoes.style.display = "block";
    if (elements.containerBuscaTransacoes)
      elements.containerBuscaTransacoes.style.display = "block";
    if (elements.containerRelatorioHome)
      elements.containerRelatorioHome.style.display = "none";
    if (elements.containerWeeklyTrackerHome)
      elements.containerWeeklyTrackerHome.style.display = "none";
    if (elements.containerTerceirosHome)
      elements.containerTerceirosHome.style.display = "none";
    if (elements.containerOrcamentosHome)
      elements.containerOrcamentosHome.style.display = "none";
    if (elements.containerCartoesHome)
      elements.containerCartoesHome.style.display = "none";
    elements.listaTransacoesUl.style.display = "block";
    if (elements.headerContextPatrimonio)
      elements.headerContextPatrimonio.style.display = "none";
    elements.containerPatrimonioHome.style.display = "none";
    elements.listaTransacoesUl.innerHTML = "";
  }

  // --- 2. PREPARAÇÃO DA LISTA DE FLUXO ---
  const transacoesDoMesVisivel = state.transacoes.filter(
    (t) => t.mesAnoReferencia === mesAnoReferenciaAtual,
  );
  let itensParaRenderizar = [];

  if (abaAtivaAtual === "gerais") {
    // Transporte de saldo: o lado recebido abre o mês (primeira linha) e o lado enviado o fecha (última linha)
    transacoesDoMesVisivel
      .filter((t) => t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE)
      .forEach((t) =>
        itensParaRenderizar.push({
          ...t,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.TRANSPORTE,
          ordemMaster: t.papel === "recebimento" ? 0 : 4,
          dataOrdenacao: parseDateString(t.dataTransporte),
          efeitoNoSaldo: efeitoDoTransporteNoSaldo(t),
        }),
      );

    // Ajuste de saldo: logo depois das receitas e antes dos orçamentos
    transacoesDoMesVisivel
      .filter((t) => t.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO)
      .forEach((t) =>
        itensParaRenderizar.push({
          ...t,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.AJUSTE_SALDO,
          ordemMaster: 1.5,
          dataOrdenacao: parseDateString(t.dataAtualizacao),
        }),
      );

    transacoesDoMesVisivel
      .filter((t) => t.tipo === CONSTS.TIPO_TRANSACAO.RECEITA)
      .forEach((r) =>
        itensParaRenderizar.push({
          ...r,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.RECEITA,
          ordemMaster: 1,
          dataOrdenacao: parseDateString(r.dataEntrada),
        }),
      );

    transacoesDoMesVisivel
      .filter(
        (t) =>
          t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA &&
          t.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA,
      )
      .forEach((d) =>
        itensParaRenderizar.push({
          ...d,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.DESPESA,
          ordemMaster: 3,
          dataOrdenacao: parseDateString(d.dataVencimento),
        }),
      );

    const faturasAgrupadas = {};
    transacoesDoMesVisivel
      .filter(
        (t) =>
          t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA &&
          t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO,
      )
      .forEach((dc) => {
        const cInfo = state.cartoes.find((c) => c.id === dc.cartaoId) || {};
        if (
          cInfo.deletado &&
          cInfo.dataExclusao &&
          mesAnoReferenciaAtual >= cInfo.dataExclusao
        )
          return;
        if (!faturasAgrupadas[dc.cartaoId]) {
          faturasAgrupadas[dc.cartaoId] = {
            cartaoId: dc.cartaoId,
            cartaoNome: cInfo.nome || "Cartão Desconhecido",
            diaVencimentoFatura: cInfo.diaVencimentoFatura || 1,
            vencimentoNoMesSeguinte: cInfo.vencimentoNoMesSeguinte || false,
            totalValor: 0,
            todasPagas: true,
            isDeletado: cInfo.deletado === true,
          };
        }
        faturasAgrupadas[dc.cartaoId].totalValor += dc.valor;
        if (!dc.paga) faturasAgrupadas[dc.cartaoId].todasPagas = false;
      });

    // NOVO: Inclui faturas de cartões que possuem apenas despesas de terceiros no mês
    const dividasCartaoMes = (state.dividasTerceiros || []).filter(
      (d) =>
        d.mesAnoReferencia === mesAnoReferenciaAtual &&
        d.cartaoId &&
        d.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO,
    );

    dividasCartaoMes.forEach((dt) => {
      const cInfo = state.cartoes.find((c) => c.id === dt.cartaoId) || {};
      // Sem corte pela data de exclusão: um cartão excluído com compras de terceiros no mês
      // continua aparecendo (inclusive a partir do mês de corte), para a fatura não ser esquecida

      if (!faturasAgrupadas[dt.cartaoId]) {
        faturasAgrupadas[dt.cartaoId] = {
          cartaoId: dt.cartaoId,
          cartaoNome: cInfo.nome || "Cartão Desconhecido",
          diaVencimentoFatura: cInfo.diaVencimentoFatura || 1,
          vencimentoNoMesSeguinte: cInfo.vencimentoNoMesSeguinte || false,
          totalValor: 0, // Exibe R$ 0,00 na Home (sem impacto nas contas pessoais)
          todasPagas: dt.faturaPaga === true,
          isDeletado: cInfo.deletado === true,
          temApenasTerceiros: true,
        };
      }
      if (!dt.faturaPaga && faturasAgrupadas[dt.cartaoId].temApenasTerceiros) {
        faturasAgrupadas[dt.cartaoId].todasPagas = false;
      }
    });

    Object.values(faturasAgrupadas).forEach((fatura) => {
      const [ano, mes] = mesAnoReferenciaAtual.split("-").map(Number);
      const ajusteMes = fatura.vencimentoNoMesSeguinte ? 1 : 0;
      const dataVenc = new Date(
        ano,
        mes - 1 + ajusteMes,
        fatura.diaVencimentoFatura,
      );

      const isConferida = state.faturasConferidas.some(
        (f) =>
          f.cartaoId === fatura.cartaoId && f.mesAno === mesAnoReferenciaAtual,
      );

      itensParaRenderizar.push({
        id: fatura.cartaoId,
        tipoDisplay: CONSTS.TIPO_RENDERIZACAO.FATURA,
        ordemMaster: 3,
        cartaoId: fatura.cartaoId,
        nome: fatura.cartaoNome,
        valor:
          fatura.totalValor -
          calcularTotalAjustes(fatura.cartaoId, mesAnoReferenciaAtual),
        dataOrdenacao: dataVenc,
        dataVencimentoDisplay: dataVenc.toISOString().split("T")[0],
        paga: fatura.todasPagas,
        mesAnoReferencia: mesAnoReferenciaAtual,
        isDeletado: fatura.isDeletado,
        isConferida: isConferida,
      });
    });

    // Gasto de cada orçamento lido do motor oficial (obterDadosFinanceirosAgrupados)
    const { gastoPorOrcamento } = obterDadosFinanceirosAgrupados(
      state.currentDate,
    );

    state.orcamentos
      .filter((o) => o.mesAnoReferencia === mesAnoReferenciaAtual)
      .forEach((orc) => {
        const gasto = gastoPorOrcamento[orc.id] || 0;

        const [ano, mes] = mesAnoReferenciaAtual.split("-").map(Number);
        itensParaRenderizar.push({
          id: `orcamento-${orc.id}`,
          orcamentoId: orc.id,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.ORCAMENTO,
          ordemMaster: 2,
          nome: orc.nome,
          valor: arredondarCentavos(orc.valor - gasto),
          valorTotalOrcamento: orc.valor,
          isFixedOrdinary: orc.isFixedOrdinary || false,
          isFixed: orc.isFixed || false,
          dataOrdenacao: new Date(ano, mes - 1, orc.dia),
        });
      });
  } else {
    transacoesDoMesVisivel
      .filter(
        (t) =>
          t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
          t.operacao !== "ajuste",
      )
      .forEach((p) =>
        itensParaRenderizar.push({
          ...p,
          tipoDisplay: CONSTS.TIPO_RENDERIZACAO.PATRIMONIO,
          ordemMaster: 1,
          dataOrdenacao: parseDateString(p.dataOperacao),
        }),
      );
  }

  itensParaRenderizar.sort((a, b) => {
    if (a.ordemMaster !== b.ordemMaster) return a.ordemMaster - b.ordemMaster;

    // Se ambos forem ORÇAMENTOS, os fixos do sistema têm prioridade absoluta no topo
    if (
      a.tipoDisplay === CONSTS.TIPO_RENDERIZACAO.ORCAMENTO &&
      b.tipoDisplay === CONSTS.TIPO_RENDERIZACAO.ORCAMENTO
    ) {
      if (a.isFixedOrdinary) return -1;
      if (b.isFixedOrdinary) return 1;
      if (a.isFixed) return -1;
      if (b.isFixed) return 1;
      return (b.valorTotalOrcamento || 0) - (a.valorTotalOrcamento || 0);
    }

    const dataA =
      a.dataOrdenacao instanceof Date ? a.dataOrdenacao.getTime() : 0;
    const dataB =
      b.dataOrdenacao instanceof Date ? b.dataOrdenacao.getTime() : 0;
    if (dataA !== dataB) return dataA - dataB;

    return (b.valor || 0) - (a.valor || 0);
  });

  itensParaRenderizar.forEach((item) => {
    const li = document.createElement("li");
    li.classList.add("transaction-item");
    const detailsDiv = document.createElement("div");
    detailsDiv.classList.add("transaction-details");
    const actionsDiv = document.createElement("div");
    actionsDiv.classList.add("transaction-actions");

    switch (item.tipoDisplay) {
      case CONSTS.TIPO_RENDERIZACAO.RECEITA:
        li.classList.add("receita");
        detailsDiv.innerHTML = criarElementoReceita(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.PATRIMONIO:
        if (item.operacao === "resgate") li.classList.add("patrimonio-resgate");
        else if (item.operacao === "amortizacao")
          li.classList.add("patrimonio-amortizacao");
        else li.classList.add("patrimonio");
        if (item.paga) li.classList.add("paga");
        li.dataset.transactionId = item.id;
        detailsDiv.innerHTML = criarElementoPatrimonio(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.DESPESA:
        li.classList.add("despesa");
        if (item.paga) li.classList.add("paga");
        li.dataset.transactionId = item.id;
        detailsDiv.innerHTML = criarElementoDespesa(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.FATURA:
        li.classList.add("despesa", "fatura-cartao");
        if (item.paga) li.classList.add("paga");
        li.dataset.cartaoId = item.cartaoId;
        li.dataset.mesAnoFatura = item.mesAnoReferencia;
        detailsDiv.innerHTML = criarElementoFatura(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.ORCAMENTO:
        li.classList.add("orcamento");
        if (item.isFixedOrdinary) li.classList.add("orcamento-item-ordinario");
        if (item.isFixed) li.classList.add("orcamento-item-outros");
        if (isOrcamentoFechado(item.orcamentoId, mesAnoReferenciaAtual))
          li.classList.add("fechado");
        li.dataset.orcamentoId = item.id;
        detailsDiv.innerHTML = criarElementoOrcamento(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.TRANSPORTE:
        li.classList.add("transporte");
        detailsDiv.innerHTML = criarElementoTransporte(item, actionsDiv);
        break;
      case CONSTS.TIPO_RENDERIZACAO.AJUSTE_SALDO:
        li.classList.add("ajuste-saldo");
        detailsDiv.innerHTML = criarElementoAjusteSaldo(item, actionsDiv);
        break;
    }
    li.appendChild(detailsDiv);
    li.appendChild(actionsDiv);
    elements.listaTransacoesUl.appendChild(li);
  });
  atualizarResumoFinanceiro();
}

export function abrirModalDetalhesSerie(serieId, callbackAbrir) {
  const transacoesDaSerie = state.transacoes
    .filter((t) => t.serieId === serieId)
    .sort((a, b) => a.parcelaAtual - b.parcelaAtual);
  if (transacoesDaSerie.length === 0) return;
  const primeiraTransacao = transacoesDaSerie[0];
  const nomeBase = primeiraTransacao.nome.replace(/\s\(\d+\/\d+\)$/, "");

  if (elements.modalDetalhesSerieTitulo) {
    elements.modalDetalhesSerieTitulo.textContent = `Detalhes: ${nomeBase}`;
  }

  if (elements.listaDetalhesSerieUl) {
    elements.listaDetalhesSerieUl.innerHTML = "";
  }
  transacoesDaSerie.forEach((t) => {
    const li = document.createElement("li");
    const [ano, mes] = t.mesAnoReferencia.split("-");
    const nomeMes = new Date(ano, mes - 1).toLocaleString("pt-BR", {
      month: "long",
    });
    li.innerHTML = `<span class="parcela-nome">${t.nome} <small style="color:#777;">- ${nomeMes}/${ano}</small></span><span class="parcela-valor">${valorPrivado(t.valor)}</span>`;
    elements.listaDetalhesSerieUl.appendChild(li);
  });
  callbackAbrir(elements.modalDetalhesSerie);
}

export function renderizarEstadoVisibilidade() {
  if (state.areValuesHidden) {
    elements.bodyEl.classList.add("values-hidden");
    if (elements.btnToggleVisibility)
      elements.btnToggleVisibility.title = "Mostrar valores";
  } else {
    elements.bodyEl.classList.remove("values-hidden");
    if (elements.btnToggleVisibility)
      elements.btnToggleVisibility.title = "Ocultar valores";
  }
}

export function inicializarVisibilidade() {
  const preferenciaSalva = localStorage.getItem("finanValuesHidden");
  state.areValuesHidden = preferenciaSalva === "true";
  renderizarEstadoVisibilidade();
}

export function abrirModalConfirmarAcaoSerie(
  itemId,
  acao,
  context,
  callbackAbrir,
) {
  let item =
    context === "dividaTerceiro"
      ? state.dividasTerceiros.find((d) => d.id === itemId)
      : state.transacoes.find((t) => t.id === itemId);
  if (!item) return;
  elements.modalConfirmarAcaoSerie.dataset.itemId = itemId;
  elements.modalConfirmarAcaoSerie.dataset.serieId = item.serieId;
  elements.modalConfirmarAcaoSerie.dataset.acao = acao;
  elements.modalConfirmarAcaoSerie.dataset.context = context;
  elements.modalConfirmarAcaoSerieTitulo.textContent =
    acao === CONSTS.ACAO_SERIE.EXCLUIR
      ? `Excluir Item em Série`
      : "Editar em Série";
  elements.modalConfirmarAcaoSerieTexto.textContent = `Deseja aplicar esta ação apenas a este item ou toda a série?`;
  callbackAbrir(elements.modalConfirmarAcaoSerie, null, "confirmarAcao");
}

export async function handleTransactionListClick(event, callbacks = {}) {
  const target = event.target;
  const button = target.closest("button");
  const listItem = target.closest("li.transaction-item");
  if (!listItem) return;

  if (
    button &&
    (button.classList.contains("btn-fechar-orcamento") ||
      button.classList.contains("btn-abrir-orcamento"))
  ) {
    await callbacks.handleFecharAbrirOrcamento(button);
    return;
  }

  if (button && button.classList.contains("btn-ajustar-saldo-orcamento")) {
    const orcId = button.dataset.orcamentoId;
    const mesAno = button.dataset.mesAno;
    if (callbacks.abrirModalAjustarSaldoOrcamento) {
      callbacks.abrirModalAjustarSaldoOrcamento(orcId, mesAno);
    }
    return;
  }

  if (target.type === "checkbox") {
    event.stopPropagation();
    const marcarComoPaga = target.checked;
    const isFaturaCheckbox = target.classList.contains("fatura-checkbox");
    if (isFaturaCheckbox) {
      const cartaoId = target.dataset.cartaoId;
      const mesAnoFatura = target.dataset.mesAnoFatura;
      await callbacks.atualizarStatusPagoFatura(
        cartaoId,
        mesAnoFatura,
        marcarComoPaga,
      );
    } else {
      const transacaoId = target.dataset.transactionId;
      if (transacaoId)
        await callbacks.atualizarStatusPago(transacaoId, marcarComoPaga);
    }
    return;
  }

  if (!button) {
    if (listItem.classList.contains("orcamento")) {
      const orcamentoId = listItem.dataset.orcamentoId.replace(
        "orcamento-",
        "",
      );
      callbacks.abrirModalDetalhesOrcamento(
        orcamentoId,
        getMesAnoChave(state.currentDate),
      );
    }
    return;
  }

  if (button.classList.contains("btn-view-fatura")) {
    event.stopPropagation();
    const cartaoId = button.dataset.cartaoId;
    const mesAno = button.dataset.mesAnoFatura;
    callbacks.abrirModalDetalhesFatura(cartaoId, mesAno);
    return;
  }

  // Transporte de saldo: botões próprios, tratados antes do fluxo comum de transações
  if (button.classList.contains("btn-edit-transporte")) {
    if (callbacks.abrirModalTransporteSaldo)
      await callbacks.abrirModalTransporteSaldo(button.dataset.transporteId);
    return;
  }
  if (button.classList.contains("btn-delete-transporte")) {
    if (callbacks.excluirTransporteSaldo)
      await callbacks.excluirTransporteSaldo(button.dataset.transporteId);
    return;
  }

  // Ajuste de saldo: botões próprios, tratados antes do fluxo comum de transações
  if (button.classList.contains("btn-edit-ajuste-saldo")) {
    if (callbacks.abrirModalAjusteSaldo)
      callbacks.abrirModalAjusteSaldo(button.dataset.mesAno);
    return;
  }
  if (button.classList.contains("btn-delete-ajuste-saldo")) {
    if (callbacks.excluirAjusteSaldo)
      await callbacks.excluirAjusteSaldo(button.dataset.ajusteId);
    return;
  }

  const transacaoId = button.dataset.id;
  if (!transacaoId) return;
  const transacao = state.transacoes.find((t) => t.id === transacaoId);
  if (!transacao) return;

  if (button.classList.contains("btn-delete")) {
    if (transacao.serieId) {
      abrirModalConfirmarAcaoSerie(
        transacaoId,
        CONSTS.ACAO_SERIE.EXCLUIR,
        "transacao",
        callbacks.abrirModal,
      );
    } else if (window.confirm(`Excluir "${transacao.nome}"?`)) {
      await callbacks.excluirTransacaoUnica(transacaoId);
    }
  } else if (button.classList.contains("btn-edit")) {
    if (transacao.serieId) {
      abrirModalConfirmarAcaoSerie(
        transacaoId,
        CONSTS.ACAO_SERIE.EDITAR,
        "transacao",
        callbacks.abrirModal,
      );
    } else {
      callbacks.abrirModal(
        elements.modalNovaTransacao,
        transacaoId,
        "transacao",
        callbacks,
      );
    }
  }
}
