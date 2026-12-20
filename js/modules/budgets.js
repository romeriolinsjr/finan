import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  valorPrivado,
  getMesAnoChave,
  isOrcamentoFechado,
  registrarUltimaAlteracao,
  parseDateString,
  arredondarCentavos,
  rotuloGrupoFrequencia,
  criarTituloGrupoFatura,
} from "./utils.js";
import {
  obterDadosFinanceirosAgrupados,
  calcularGastoDoOrcamento,
} from "./reports.js";

export function renderizarListaOrcamentos() {
  // Só renderiza no contexto Orçamentos da Home (o antigo modal de orçamentos foi removido)
  if (state.modoVisualizacao !== "orcamentos") return;
  const listaUl = elements.listaOrcamentosHomeUl;

  if (!listaUl) return;
  listaUl.innerHTML = "";

  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const orcamentosDoMes = state.orcamentos.filter(
    (o) => o.mesAnoReferencia === mesAnoAtual,
  );

  if (orcamentosDoMes.length === 0) {
    listaUl.innerHTML =
      '<li style="text-align: center; padding: 20px; color: #777;">Nenhum orçamento para este mês.</li>';
    return;
  }

  const orcamentosOrdenados = [...orcamentosDoMes].sort((a, b) => {
    if (a.isFixedOrdinary) return -1;
    if (b.isFixedOrdinary) return 1;
    if (a.isFixed) return -1;
    if (b.isFixed) return 1;
    return b.valor - a.valor;
  });

  orcamentosOrdenados.forEach((orcamento) => {
    const li = document.createElement("li");
    if (orcamento.isFixedOrdinary) li.classList.add("orcamento-item-ordinario");
    else if (orcamento.isFixed) li.classList.add("orcamento-item-outros");

    const btnDeleteHTML =
      orcamento.isFixed || orcamento.isFixedOrdinary
        ? ""
        : `<button class="btn-delete-orcamento" data-id="${orcamento.id}" title="Excluir Orçamento">✖</button>`;

    li.innerHTML = `
                <div class="orcamento-info">
                    <span class="orcamento-nome">${orcamento.nome}</span>
                    <span class="orcamento-detalhes">${valorPrivado(orcamento.valor)} - Dia ${orcamento.dia}</span>
                </div>
                <div class="transaction-actions">
                    <button class="btn-edit-orcamento" data-id="${orcamento.id}" title="Editar Orçamento">✎</button>
                    ${btnDeleteHTML}
                </div>`;
    listaUl.appendChild(li);
  });
}

export function abrirModalDetalhesOrcamento(
  orcamentoId,
  mesAno,
  callbackAbrirModal,
) {
  const orcamento = state.orcamentos.find(
    (o) => o.id === orcamentoId && o.mesAnoReferencia === mesAno,
  );
  if (!orcamento) return;
  const activeBudgetIds = state.orcamentos
    .filter((o) => o.mesAnoReferencia === mesAno)
    .map((o) => o.id);
  const gastosVinculados = state.transacoes.filter((t) => {
    const mesBate = t.mesAnoReferencia === mesAno;
    const vinculadoDiretamente = t.orcamentoId === orcamentoId;
    const ehOrfaoCartao =
      orcamento.isFixed &&
      t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
      (!t.orcamentoId || !activeBudgetIds.includes(t.orcamentoId));
    const ehGastoOrdinario =
      orcamento.isFixedOrdinary &&
      t.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA;
    return (
      mesBate && (vinculadoDiretamente || ehOrfaoCartao || ehGastoOrdinario)
    );
  });

  // ORDENAÇÃO PADRONIZADA: 1º Recorrentes, 2º Parceladas, 3º Únicas, 4º sem frequência gravada
  // (grupo "Outras", como na fatura); desempate por Valor Decrescente
  const getPesoFrequencia = (freq) => {
    if (freq === CONSTS.FREQUENCIA.RECORRENTE || freq === "recorrente")
      return 1;
    if (freq === CONSTS.FREQUENCIA.PARCELADA || freq === "parcelada") return 2;
    if (freq === CONSTS.FREQUENCIA.UNICA) return 3;
    return 4; // Não definidas
  };

  gastosVinculados.sort((a, b) => {
    const pesoA = getPesoFrequencia(a.frequencia);
    const pesoB = getPesoFrequencia(b.frequencia);
    if (pesoA !== pesoB) return pesoA - pesoB;
    return (b.valor || 0) - (a.valor || 0);
  });

  const totalGasto = gastosVinculados.reduce(
    (total, gasto) => total + gasto.valor,
    0,
  );
  elements.orcamentoDetalhesTitulo.textContent = `Detalhes: ${orcamento.nome}`;
  elements.orcamentoDetalhesTotal.innerHTML = valorPrivado(orcamento.valor);
  elements.orcamentoDetalhesGasto.innerHTML = valorPrivado(totalGasto);
  elements.orcamentoDetalhesRestante.innerHTML = valorPrivado(
    orcamento.valor - totalGasto,
  );
  elements.orcamentoDetalhesRestante.style.color =
    orcamento.valor - totalGasto >= 0 ? "#27ae60" : "#c0392b";
  elements.listaGastosOrcamento.innerHTML = "";
  if (gastosVinculados.length === 0)
    elements.listaGastosOrcamento.innerHTML =
      "<li>Nenhum gasto vinculado.</li>";
  else {
    // Subtítulos dos grupos de frequência, com quantidade e subtotal, como na fatura
    const resumoGrupos = {};
    gastosVinculados.forEach((gasto) => {
      const grupo = rotuloGrupoFrequencia(gasto.frequencia);
      if (!resumoGrupos[grupo]) resumoGrupos[grupo] = { quantidade: 0, total: 0 };
      resumoGrupos[grupo].quantidade += 1;
      resumoGrupos[grupo].total += Number(gasto.valor) || 0;
    });
    let grupoAtual = null;

    gastosVinculados.forEach((gasto) => {
      const grupo = rotuloGrupoFrequencia(gasto.frequencia);
      if (grupo !== grupoAtual) {
        grupoAtual = grupo;
        const resumo = resumoGrupos[grupo];
        elements.listaGastosOrcamento.appendChild(
          criarTituloGrupoFatura(
            grupo,
            resumo.quantidade,
            valorPrivado(arredondarCentavos(resumo.total)),
          ),
        );
      }
      const li = document.createElement("li");
      li.innerHTML = `<span>${gasto.nome}</span><span>${valorPrivado(gasto.valor)}</span>`;
      elements.listaGastosOrcamento.appendChild(li);
    });
  }
  callbackAbrirModal(
    elements.modalDetalhesOrcamento,
    null,
    "detalhesOrcamento",
  );
}

export function preencherModalEdicaoOrcamento(orcamentoId) {
  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const orcamento = state.orcamentos.find(
    (o) => o.id === orcamentoId && o.mesAnoReferencia === mesAnoAtual,
  );
  if (!orcamento) return;
  elements.orcamentoEditIdInput.value = orcamento.id;
  elements.nomeOrcamentoInput.value = orcamento.nome;
  elements.valorOrcamentoInput.value = orcamento.valor;
  elements.diaOrcamentoInput.value = orcamento.dia;

  if (elements.modalFormOrcamentoTitulo) {
    elements.modalFormOrcamentoTitulo.textContent = "Editar Orçamento";
  }
  if (elements.btnSalvarOrcamento) {
    elements.btnSalvarOrcamento.textContent = "Salvar Alterações";
  }
}

export async function handleFecharAbrirOrcamento(button) {
  if (!state.currentUser) return;
  const orcamentoId = button.dataset.orcamentoId;
  const mesAno = button.dataset.mesAno;
  const deveFechar = button.classList.contains("btn-fechar-orcamento");
  const orcamentosFechadosRef = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentosFechados");
  try {
    const docId = `${orcamentoId}_${mesAno}`;
    if (deveFechar)
      await orcamentosFechadosRef.doc(docId).set({ orcamentoId, mesAno });
    else await orcamentosFechadosRef.doc(docId).delete();
    await registrarUltimaAlteracao();
  } catch (error) {
    console.error("Erro cadeado:", error);
  }
}

export function resetFormOrcamento() {
  if (!elements.orcamentoEditIdInput) return;
  elements.orcamentoEditIdInput.value = "";
  elements.nomeOrcamentoInput.value = "";
  elements.valorOrcamentoInput.value = "";
  elements.diaOrcamentoInput.value = "";

  if (elements.modalFormOrcamentoTitulo) {
    elements.modalFormOrcamentoTitulo.textContent = "Cadastrar Novo Orçamento";
  }
  if (elements.btnSalvarOrcamento) {
    elements.btnSalvarOrcamento.textContent = "Salvar Orçamento";
  }
}

export async function alternarTodosOrcamentosDoMes() {
  if (!state.currentUser || state.orcamentos.length === 0) return;
  const mesAno = getMesAnoChave(state.currentDate);
  const orcamentosAbertos = state.orcamentos.filter(
    (orc) =>
      orc.mesAnoReferencia === mesAno && !isOrcamentoFechado(orc.id, mesAno),
  );
  const batch = db.batch();
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentosFechados");
  if (orcamentosAbertos.length > 0) {
    orcamentosAbertos.forEach((orc) => {
      const docId = `${orc.id}_${mesAno}`;
      batch.set(ref.doc(docId), { orcamentoId: orc.id, mesAno: mesAno });
    });
  } else {
    state.orcamentos
      .filter((o) => o.mesAnoReferencia === mesAno)
      .forEach((orc) => {
        const docId = `${orc.id}_${mesAno}`;
        batch.delete(ref.doc(docId));
      });
  }
  try {
    await batch.commit();
    await registrarUltimaAlteracao();
  } catch (error) {
    console.error(error);
  }
}

export async function migrarOrcamentosLegados(legacyBudgets, mesAnoDestino) {
  if (!state.currentUser) return;
  const batch = db.batch();
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentos");
  legacyBudgets.forEach((old) => {
    const newDoc = ref.doc();
    batch.set(newDoc, { ...old, mesAnoReferencia: mesAnoDestino });
    batch.delete(ref.doc(old.id));
  });
  await batch.commit();
}

/**
 * Motor de Propagação Robusto
 */
export async function propagarOrcamentos(ignorado, mesDestino) {
  if (!state.currentUser) return [];
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentos");

  try {
    const snapUltimo = await ref
      .where("mesAnoReferencia", "<", mesDestino)
      .orderBy("mesAnoReferencia", "desc")
      .limit(1)
      .get();

    if (snapUltimo.empty) {
      const fixos = [
        {
          nome: "Outros Gastos",
          valor: 0,
          dia: 1,
          isFixed: true,
          mesAnoReferencia: mesDestino,
        },
        {
          nome: "Gastos Ordinários",
          valor: 0,
          dia: 1,
          isFixedOrdinary: true,
          mesAnoReferencia: mesDestino,
        },
      ];
      const batch = db.batch();
      const novos = [];
      fixos.forEach((f) => {
        const newDoc = ref.doc();
        batch.set(newDoc, f);
        novos.push({ ...f, id: newDoc.id });
      });
      await batch.commit();
      return novos;
    }

    const mesBase = snapUltimo.docs[0].data().mesAnoReferencia;
    const snapBase = await ref.where("mesAnoReferencia", "==", mesBase).get();

    // Filtramos apenas documentos válidos e limpamos nomes para comparação
    const orcamentosBase = snapBase.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }))
      .filter((d) => d.nome);

    const snapDestino = await ref
      .where("mesAnoReferencia", "==", mesDestino)
      .get();
    const nomesNoDestino = snapDestino.docs.map((doc) =>
      (doc.data().nome || "").toString().trim(),
    );

    const batch = db.batch();
    const novosAdicionados = [];

    orcamentosBase.forEach((base) => {
      const nomeBaseLimpo = base.nome.toString().trim();
      if (!nomesNoDestino.includes(nomeBaseLimpo)) {
        const newDocRef = ref.doc();
        const { id, ...dataToClone } = base; // Removemos o ID antigo
        const newData = { ...dataToClone, mesAnoReferencia: mesDestino };
        batch.set(newDocRef, newData);
        novosAdicionados.push({ ...newData, id: newDocRef.id });
      }
    });

    if (novosAdicionados.length > 0) {
      await batch.commit();
    }

    const snapFinal = await ref
      .where("mesAnoReferencia", "==", mesDestino)
      .get();
    return snapFinal.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
  } catch (error) {
    console.error("ERRO NA PROPAGAÇÃO:", error);
    return [];
  }
}

export async function salvarOrcamentoTemporal(dados) {
  if (!state.currentUser) return;
  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentos");
  const { id, nome, valor, dia, tipoEdicao } = dados;

  // Busca o nome original no estado local antes da atualização para rastreio futuro
  const orcamentoNoEstado = state.orcamentos.find((o) => o.id === id);
  const nomeAntigoParaBusca = orcamentoNoEstado ? orcamentoNoEstado.nome : nome;

  try {
    if (id && tipoEdicao === "futuros") {
      // 1. Atualiza o documento do mês atual (pode mudar nome, valor e dia)
      await ref.doc(id).update({ nome, valor, dia });

      // 2. Atualiza os clones futuros baseando-se no NOME ANTIGO
      try {
        const snap = await ref
          .where("nome", "==", nomeAntigoParaBusca)
          .where("mesAnoReferencia", ">", mesAnoAtual)
          .get();

        if (!snap.empty) {
          const batch = db.batch();
          snap.docs.forEach((doc) => {
            batch.update(doc.ref, { nome, valor, dia });
          });
          await batch.commit();
        }
      } catch (indexError) {
        console.error("Erro de índice:", indexError);
        alert(
          "O mês atual foi salvo, mas a atualização futura falhou por falta de índice. Veja o console (F12).",
        );
      }
    } else if (id) {
      // Atualização de apenas um mês (permite renomear apenas este mês)
      await ref.doc(id).update({ nome, valor, dia });
    } else {
      // NOVO ORÇAMENTO: Propaga para o futuro evitando duplicatas por nome
      const batch = db.batch();

      // 1. Busca meses futuros já inicializados para saber onde pavimentar
      const snapshotMesesFuturos = await ref
        .where("mesAnoReferencia", ">", mesAnoAtual)
        .get();

      // 2. Busca especificamente onde JÁ EXISTE este nome para não duplicar
      const snapshotNomesExistentes = await ref
        .where("nome", "==", nome)
        .where("mesAnoReferencia", ">=", mesAnoAtual)
        .get();

      const mesesQueJaTemEsseNome = new Set(
        snapshotNomesExistentes.docs.map((doc) => doc.data().mesAnoReferencia),
      );

      const mesesParaProcessar = new Set();
      mesesParaProcessar.add(mesAnoAtual);
      snapshotMesesFuturos.docs.forEach((doc) =>
        mesesParaProcessar.add(doc.data().mesAnoReferencia),
      );

      let criadosCount = 0;
      mesesParaProcessar.forEach((mes) => {
        // SÓ cria o documento se o nome não existir naquele mês
        if (!mesesQueJaTemEsseNome.has(mes)) {
          const newDocRef = ref.doc();
          batch.set(newDocRef, {
            nome: nome,
            valor: valor,
            dia: dia,
            mesAnoReferencia: mes,
            isFixed: false,
            isFixedOrdinary: false,
          });
          criadosCount++;
        }
      });

      await batch.commit();
      console.log(
        `Criação concluída: ${criadosCount} meses preenchidos para o orçamento "${nome}".`,
      );
    }

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao salvar orçamento temporal:", error);
    return false;
  }
}

/**
 * Exclui um orçamento com lógica de escopo (único ou futuro).
 */
export async function excluirOrcamentoTemporal(orcamentoId, tipoExclusao) {
  if (!state.currentUser) return false;
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentos");

  const orcamento = state.orcamentos.find((o) => o.id === orcamentoId);
  if (!orcamento) return false;

  try {
    if (tipoExclusao === "futuros") {
      const mesAnoAtual = orcamento.mesAnoReferencia;
      const nomeParaExcluir = orcamento.nome;

      // Busca todos os clones futuros com o mesmo nome
      const snap = await ref
        .where("nome", "==", nomeParaExcluir)
        .where("mesAnoReferencia", ">=", mesAnoAtual)
        .get();

      const batch = db.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      console.log(
        `${snap.size} orçamentos da série "${nomeParaExcluir}" excluídos.`,
      );
    } else {
      // Exclusão apenas do documento atual
      await ref.doc(orcamentoId).delete();
    }

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao excluir orçamento:", error);
    return false;
  }
}

/**
 * Abre o modal para ajuste rápido do saldo restante do orçamento (🎯)
 */
export function abrirModalAjustarSaldoOrcamento(orcamentoId, mesAno) {
  const orcamento = state.orcamentos.find(
    (o) => o.id === orcamentoId && o.mesAnoReferencia === mesAno,
  );
  if (!orcamento || !elements.modalAjustarSaldoOrcamento) return;

  // Gasto do orçamento no mês, lido do motor oficial (obterDadosFinanceirosAgrupados)
  const gastoAtual =
    obterDadosFinanceirosAgrupados(parseDateString(mesAno)).gastoPorOrcamento[
      orcamentoId
    ] || 0;

  const saldoRestanteAtual = orcamento.valor - gastoAtual;

  elements.ajusteSaldoOrcamentoId.value = orcamentoId;
  elements.ajusteSaldoMesAno.value = mesAno;
  elements.tituloModalAjustarSaldo.textContent = `Ajustar Saldo: ${orcamento.nome}`;
  elements.gastoAtualOrcamentoAjuste.innerHTML = valorPrivado(gastoAtual);
  elements.previstoAtualOrcamentoAjuste.innerHTML = valorPrivado(
    orcamento.valor,
  );

  // BLINDAGEM CONTRA CASAS DECIMAIS INFINITAS (Arredondamento estrito em 2 casas)
  if (saldoRestanteAtual > 0) {
    elements.inputNovoSaldoDesejado.value = parseFloat(
      saldoRestanteAtual.toFixed(2),
    );
  } else {
    elements.inputNovoSaldoDesejado.value = "";
  }

  // Abre o modal pelo fluxo oficial
  import("./ui.js").then((ui) => {
    ui.abrirModalEspecifico(elements.modalAjustarSaldoOrcamento);
    setTimeout(() => {
      if (elements.inputNovoSaldoDesejado) {
        elements.inputNovoSaldoDesejado.focus();
        elements.inputNovoSaldoDesejado.select();
      }
    }, 150);
  });
}

/**
 * Executa o recálculo do orçamento com base no saldo livre desejado (Inversão de Equação)
 */
export async function executarAjusteSaldoOrcamento(tipoEscopo) {
  if (!state.currentUser) return;
  const orcamentoId = elements.ajusteSaldoOrcamentoId.value;
  const mesAno = elements.ajusteSaldoMesAno.value;
  const saldoDesejado = parseFloat(elements.inputNovoSaldoDesejado.value);

  if (isNaN(saldoDesejado) || saldoDesejado < 0) {
    alert("Por favor, informe um valor de saldo válido.");
    return;
  }

  const orcamento = state.orcamentos.find(
    (o) => o.id === orcamentoId && o.mesAnoReferencia === mesAno,
  );
  if (!orcamento) return;

  // 1. TRAVA IMEDIATA DE CLIQUES: Desabilita os botões para evitar execuções paralelas concorrentes
  const btnApenasEste = elements.btnAjustarSaldoApenasEste;
  const btnEsteEFuturos = elements.btnAjustarSaldoEsteEFuturos;
  if (btnApenasEste) btnApenasEste.disabled = true;
  if (btnEsteEFuturos) {
    btnEsteEFuturos.disabled = true;
    btnEsteEFuturos.textContent = "Salvando...";
  }

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("orcamentos");

  // Gasto do orçamento no mês, lido do motor oficial (obterDadosFinanceirosAgrupados)
  const gastoAtual =
    obterDadosFinanceirosAgrupados(parseDateString(mesAno)).gastoPorOrcamento[
      orcamentoId
    ] || 0;

  const novoPrevistoMesAtual = parseFloat(
    (saldoDesejado + gastoAtual).toFixed(2),
  );

  try {
    if (tipoEscopo === "futuros") {
      const batch = db.batch();

      // 1. Atualiza o mês corrente no batch e na memória
      batch.update(ref.doc(orcamentoId), { valor: novoPrevistoMesAtual });
      const idxAtual = state.orcamentos.findIndex((o) => o.id === orcamentoId);
      if (idxAtual !== -1) {
        state.orcamentos[idxAtual].valor = novoPrevistoMesAtual;
      }

      // 2. Filtra orçamentos futuros da mesma série em memória
      const orcsFuturos = state.orcamentos.filter(
        (o) => o.nome === orcamento.nome && o.mesAnoReferencia > mesAno,
      );

      if (orcsFuturos.length > 0) {
        // 3. UMA ÚNICA BUSCA EM LOTE DE TODAS AS TRANSAÇÕES FUTURAS (Super Performance: ~0.2s)
        const snapTransFuturas = await db
          .collection("users")
          .doc(state.currentUser.uid)
          .collection("transacoes")
          .where("mesAnoReferencia", ">", mesAno)
          .get();

        const todasTransFuturas = snapTransFuturas.docs.map((d) => d.data());

        // 4. Recalcula cada mês futuro com inteligência para Comum, Outros Gastos e Gastos Ordinários
        for (const ofuture of orcsFuturos) {
          const mesF = ofuture.mesAnoReferencia;
          const transDesteMes = todasTransFuturas.filter(
            (t) => t.mesAnoReferencia === mesF,
          );

          const activeIdsMesF = state.orcamentos
            .filter((o) => o.mesAnoReferencia === mesF)
            .map((o) => o.id);

          // Mesma regra do motor (função única), aplicada às transações do mês futuro lidas do Firestore
          const gastoFuturo = calcularGastoDoOrcamento(
            ofuture,
            transDesteMes,
            activeIdsMesF,
          );

          const novoPrevistoFuturo = parseFloat(
            (saldoDesejado + gastoFuturo).toFixed(2),
          );

          batch.update(ref.doc(ofuture.id), { valor: novoPrevistoFuturo });

          // Atualização local imediata na memória
          const idxF = state.orcamentos.findIndex((o) => o.id === ofuture.id);
          if (idxF !== -1) {
            state.orcamentos[idxF].valor = novoPrevistoFuturo;
          }
        }
      }

      await batch.commit();
    } else {
      // Atualização apenas deste mês
      await ref.doc(orcamentoId).update({ valor: novoPrevistoMesAtual });

      const idx = state.orcamentos.findIndex((o) => o.id === orcamentoId);
      if (idx !== -1) {
        state.orcamentos[idx].valor = novoPrevistoMesAtual;
      }
    }

    await registrarUltimaAlteracao();

    import("./ui.js").then((ui) => {
      ui.fecharModalEspecifico(elements.modalAjustarSaldoOrcamento);
      ui.renderizarTransacoesDoMes();
    });
  } catch (error) {
    console.error("Erro ao ajustar saldo do orçamento:", error);
    alert("Ocorreu um erro ao ajustar o saldo do orçamento.");
  } finally {
    // Restaura o estado dos botões caso o modal venha a ser reaberto
    if (btnApenasEste) btnApenasEste.disabled = false;
    if (btnEsteEFuturos) {
      btnEsteEFuturos.disabled = false;
      btnEsteEFuturos.textContent = "Aplicar NESTE e nos PRÓXIMOS meses";
    }
  }
}
