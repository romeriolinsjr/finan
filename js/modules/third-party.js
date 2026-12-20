import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  valorPrivado,
  getMesAnoChave,
  registrarUltimaAlteracao,
  arredondarCentavos,
  rotuloGrupoFrequencia,
  criarTituloGrupoFatura,
} from "./utils.js";

export function renderizarDividasDoMes() {
  // Só renderiza no contexto Despesas de terceiros da Home (o antigo modal de consulta foi removido)
  if (state.modoVisualizacao !== "terceiros") return;

  const listaUl = elements.listaDividasTerceirosHomeUl;
  const tituloEl = document.querySelector("#headerContextTerceiros h2");
  const resumoEl = elements.resumoDividasTerceirosHome;

  if (!listaUl || !tituloEl || !resumoEl) return;

  const mesAno = getMesAnoChave(state.dividasTerceirosDate);

  // Na Home o título é sempre "Despesas de terceiros"
  tituloEl.textContent = "Despesas de terceiros";

  const dividasDoMes = state.dividasTerceiros.filter(
    (d) => d.mesAnoReferencia === mesAno,
  );

  // --- CÁLCULOS DO RESUMO ---
  let totalGeral = 0;
  let totalFaltaReceber = 0;
  let totalOrdinarias = 0;
  let totaisPorCartao = {};

  dividasDoMes.forEach((divida) => {
    totalGeral += divida.valor;
    if (!divida.reembolsado) totalFaltaReceber += divida.valor;
    if (divida.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA)
      totalOrdinarias += divida.valor;
    else if (divida.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO) {
      if (!totaisPorCartao[divida.cartaoId]) {
        const cartaoInfo = state.cartoes.find((c) => c.id === divida.cartaoId);
        totaisPorCartao[divida.cartaoId] = {
          nome: cartaoInfo ? cartaoInfo.nome : "Cartão Desconhecido",
          valor: 0,
        };
      }
      totaisPorCartao[divida.cartaoId].valor += divida.valor;
    }
  });

  // --- CONSTRUÇÃO DO HTML DO RESUMO ---
  resumoEl.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; background: #f8f9fa; padding: 15px; border-radius: 8px; border: 1px solid #dee2e6;">
            <div>
                <p style="margin: 0; color: #7f8c8d; font-size: 0.85em;">Total no Mês:</p>
                <strong style="font-size: 1.2em; color: #2c3e50;">${valorPrivado(totalGeral)}</strong>
            </div>
            <div>
                <p style="margin: 0; color: #e74c3c; font-size: 0.85em;">Falta Receber:</p>
                <strong style="font-size: 1.2em; color: #e74c3c;">${valorPrivado(totalFaltaReceber)}</strong>
            </div>
            <div style="grid-column: span 2; margin-top: 10px; border-top: 1px solid #eee; padding-top: 10px;">
                <p style="margin-bottom: 5px; font-weight: bold; font-size: 0.9em;">Detalhamento:</p>
                <ul style="list-style: none; padding: 0; margin: 0; font-size: 0.9em; color: #34495e;">
                    ${totalOrdinarias > 0 ? `<li>• Ordinárias (PIX/Dinheiro): ${valorPrivado(totalOrdinarias)}</li>` : ""}
                    ${Object.values(totaisPorCartao)
                      .sort(
                        (a, b) =>
                          b.valor - a.valor || a.nome.localeCompare(b.nome),
                      )
                      .map(
                        (c) =>
                          `<li>• ${c.nome}: ${valorPrivado(c.valor)}</li>`,
                      )
                      .join("")}
                </ul>
            </div>
        </div>
    `;

  // --- RENDERIZAÇÃO DA LISTA ---
  listaUl.innerHTML = "";
  if (dividasDoMes.length === 0) {
    listaUl.innerHTML =
      '<li style="text-align: center; padding: 20px; color: #777;">Nenhuma despesa para este mês.</li>';
    return;
  }

  const dividasAgrupadas = dividasDoMes.reduce((acc, divida) => {
    if (!acc[divida.pessoaId]) {
      const pessoaInfo = state.pessoas.find((p) => p.id === divida.pessoaId);
      acc[divida.pessoaId] = {
        nomePessoa: pessoaInfo ? pessoaInfo.nome : "Pessoa Desconhecida",
        dividas: [],
      };
    }
    acc[divida.pessoaId].dividas.push(divida);
    return acc;
  }, {});

  Object.values(dividasAgrupadas)
    .sort((a, b) => a.nomePessoa.localeCompare(b.nomePessoa))
    .forEach((grupo) => {
      const totalPessoa = grupo.dividas.reduce((soma, d) => soma + d.valor, 0);
      const todasReembolsadas = grupo.dividas.every((d) => d.reembolsado);
      const pessoaId = grupo.dividas[0].pessoaId;
      const estaExpandida = state.pessoasTerceirosExpandidas.includes(pessoaId);

      const headerPessoa = document.createElement("div");
      headerPessoa.className = "divida-grupo-header";
      headerPessoa.style.cssText =
        "padding: 10px 15px; margin: 15px 0 5px; background-color: #e9ecef; border-radius: 4px; display: flex; justify-content: space-between; align-items: center; cursor: pointer;";
      headerPessoa.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
            <input type="checkbox" class="master-checkbox-pessoa" data-pessoa-id="${pessoaId}" ${todasReembolsadas ? "checked" : ""} style="transform: scale(1.2); cursor: pointer;">
            <h4 style="margin: 0; font-size: 1em; color: #2c3e50;">${grupo.nomePessoa}</h4>
            <span class="seta-toggle" style="font-size: 0.8em; transition: transform 0.2s;${estaExpandida ? " transform: rotate(90deg);" : ""}">▶</span>
        </div>
        <span style="font-weight: bold; color: #2c3e50; font-size: 0.95em;">Total: ${valorPrivado(totalPessoa)}</span>
    `;

      const containerItens = document.createElement("div");
      // Pessoas que o usuário deixou abertas continuam abertas ao redesenhar a lista (ex.: após marcar um reembolso)
      containerItens.className = estaExpandida
        ? "divida-grupo-conteudo"
        : "divida-grupo-conteudo recolhido";
      containerItens.style.display = estaExpandida ? "block" : "none";
      containerItens.id = `grupo-itens-${pessoaId}`;

      headerPessoa.addEventListener("click", (e) => {
        if (e.target.classList.contains("master-checkbox-pessoa")) return;
        const estaRecolhido = containerItens.classList.contains("recolhido");
        const seta = headerPessoa.querySelector(".seta-toggle");
        containerItens.classList.toggle("recolhido", !estaRecolhido);
        containerItens.style.display = estaRecolhido ? "block" : "none";
        seta.style.transform = estaRecolhido ? "rotate(90deg)" : "rotate(0deg)";

        // Anota (ou desanota) a pessoa aberta, para manter o estado nos próximos redesenhos
        if (estaRecolhido) {
          if (!state.pessoasTerceirosExpandidas.includes(pessoaId))
            state.pessoasTerceirosExpandidas.push(pessoaId);
        } else {
          state.pessoasTerceirosExpandidas =
            state.pessoasTerceirosExpandidas.filter((id) => id !== pessoaId);
        }
      });

      listaUl.appendChild(headerPessoa);
      // Mesma ordem da lista de compras da fatura (cards.js): recorrentes > parceladas > únicas,
      // e valor decrescente dentro de cada grupo; despesa sem frequência gravada vai para o fim
      const prioridadeFrequencia = {
        [CONSTS.FREQUENCIA.RECORRENTE]: 1,
        [CONSTS.FREQUENCIA.PARCELADA]: 2,
        [CONSTS.FREQUENCIA.UNICA]: 3,
      };
      // Subtítulos dos grupos de frequência, com quantidade e subtotal, como na fatura
      const resumoGrupos = {};
      grupo.dividas.forEach((divida) => {
        const rotulo = rotuloGrupoFrequencia(divida.frequencia);
        if (!resumoGrupos[rotulo])
          resumoGrupos[rotulo] = { quantidade: 0, total: 0 };
        resumoGrupos[rotulo].quantidade += 1;
        resumoGrupos[rotulo].total += Number(divida.valor) || 0;
      });
      let grupoAtual = null;

      [...grupo.dividas]
        .sort((a, b) => {
          const prioridadeA = prioridadeFrequencia[a.frequencia] || 4;
          const prioridadeB = prioridadeFrequencia[b.frequencia] || 4;
          if (prioridadeA !== prioridadeB) return prioridadeA - prioridadeB;
          return b.valor - a.valor;
        })
        .forEach((divida) => {
          const rotulo = rotuloGrupoFrequencia(divida.frequencia);
          if (rotulo !== grupoAtual) {
            grupoAtual = rotulo;
            const resumo = resumoGrupos[rotulo];
            containerItens.appendChild(
              criarTituloGrupoFatura(
                rotulo,
                resumo.quantidade,
                valorPrivado(arredondarCentavos(resumo.total)),
              ),
            );
          }
          const li = document.createElement("li");
          li.className = "divida-terceiro-item";
          if (divida.reembolsado) li.classList.add("reembolsado");
          let detalhes = divida.nomeTransacao;
          if (divida.frequencia === "parcelada")
            detalhes += ` (${divida.parcelaAtual}/${divida.totalParcelas})`;
          let categoriaTexto = "";
          if (divida.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA)
            categoriaTexto = "Ordinária";
          else if (divida.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO) {
            const cartaoInfo = state.cartoes.find(
              (c) => c.id === divida.cartaoId,
            );
            categoriaTexto = `Cartão de crédito (${cartaoInfo ? cartaoInfo.nome : "Cartão desconhecido"})`;
          }
          li.innerHTML = `
                <input type="checkbox" data-divida-id="${divida.id}" ${divida.reembolsado ? "checked" : ""}>
                <div class="divida-info">
                    <span class="transacao-detalhes">${detalhes}</span>
                    ${categoriaTexto ? `<span class="divida-categoria">${categoriaTexto}</span>` : ""}
                    <span class="divida-valor">${valorPrivado(divida.valor)}</span>
                </div>
                <div class="transaction-actions">
                    <button class="btn-edit btn-edit-divida" data-divida-id="${divida.id}" title="Editar">✎</button>
                    <button class="btn-delete btn-delete-divida" data-divida-id="${divida.id}" title="Excluir">✖</button>
                </div>
            `;
          containerItens.appendChild(li);
        });
      listaUl.appendChild(containerItens);
    });
}

export async function atualizarStatusReembolso(dividaId, novoStatus) {
  if (!state.currentUser) return;
  try {
    const docRef = db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("dividasTerceiros")
      .doc(dividaId);
    await docRef.update({ reembolsado: novoStatus });
    await registrarUltimaAlteracao();
    console.log(
      `Status de reembolso da dívida ${dividaId} atualizado para ${novoStatus}.`,
    );
  } catch (error) {
    console.error("Erro ao atualizar status de reembolso:", error);
  }
}

export async function excluirDividaTerceiroUnica(dividaId) {
  if (!state.currentUser) {
    alert("Erro: Você precisa estar logado para excluir uma dívida.");
    return;
  }

  const dividaParaExcluir = state.dividasTerceiros.find(
    (d) => d.id === dividaId,
  );
  if (!dividaParaExcluir) {
    console.error("Dívida não encontrada para exclusão:", dividaId);
    return;
  }

  if (
    window.confirm(
      `Tem certeza que deseja excluir a dívida "${dividaParaExcluir.nomeTransacao}"? Esta ação não pode ser desfeita.`,
    )
  ) {
    try {
      const dividaRef = db
        .collection("users")
        .doc(state.currentUser.uid)
        .collection("dividasTerceiros")
        .doc(dividaId);
      await dividaRef.delete();
      await registrarUltimaAlteracao();
      console.log(`Dívida ${dividaId} excluída com sucesso do Firestore.`);
    } catch (error) {
      console.error("Erro ao excluir dívida do Firestore:", error);
      alert("Ocorreu um erro ao tentar excluir a dívida.");
    }
  }
}

export function obterDadosFormularioTerceiros() {
  const pessoaId = elements.pessoaSelect ? elements.pessoaSelect.value : null;
  const descricaoDivida = elements.nomeTransacaoInput.value.trim();
  const categoria = elements.categoriaDespesa.value;

  const frequencia =
    categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA
      ? elements.frequenciaDespesaOrd.value
      : elements.frequenciaDespesaCartao.value;

  let dados = {
    pessoaId: pessoaId,
    nomeTransacao: descricaoDivida,
    categoria: categoria,
    frequencia: frequencia,
    cartaoId: null,
    valor: 0,
    totalParcelas: 1,
    parcelaAtual: 1,
    tipoCadastroParcela: null,
  };

  if (frequencia === CONSTS.FREQUENCIA.PARCELADA) {
    if (categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA) {
      dados.valor = parseFloat(elements.valorDespesaOrd.value) || 0;
      dados.tipoCadastroParcela = elements.tipoCadastroParcelaOrd.value;
      dados.totalParcelas = parseInt(elements.qtdParcelasOrd.value);
      dados.parcelaAtual = parseInt(elements.parcelaAtualOrd.value) || 1;
    } else {
      dados.valor = parseFloat(elements.valorDespesaCartao.value) || 0;
      dados.tipoCadastroParcela = elements.tipoCadastroParcelaCartao.value;
      dados.totalParcelas = parseInt(elements.qtdParcelasCartao.value);
      dados.parcelaAtual = parseInt(elements.parcelaAtualCartao.value) || 1;
    }
  } else {
    dados.valor =
      categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA
        ? parseFloat(elements.valorDespesaOrd.value) || 0
        : parseFloat(elements.valorDespesaCartao.value) || 0;
  }

  if (categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO) {
    dados.cartaoId = elements.cartaoDespesa
      ? elements.cartaoDespesa.value
      : null;
  }

  return dados;
}

export async function adicionarNovaDividaTerceiro(dados) {
  if (!state.currentUser) {
    alert("Erro: Nenhum usuário logado para salvar a despesa.");
    return false;
  }
  if (!dados.pessoaId) {
    alert("Por favor, selecione uma pessoa.");
    return false;
  }
  if (!dados.nomeTransacao) {
    alert("Por favor, informe a descrição da despesa.");
    return false;
  }
  if (dados.valor <= 0) {
    alert("O valor da despesa deve ser maior que zero.");
    return false;
  }
  // Sem a quantidade de parcelas, nenhuma parcela seria gerada e o app avisaria sucesso sem gravar nada
  if (
    dados.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
    (!dados.totalParcelas || dados.totalParcelas < 1)
  ) {
    alert("Por favor, informe o número de parcelas.");
    return false;
  }

  let dividasParaAdicionar = [];
  const mesAnoReferenciaBase = getMesAnoChave(state.currentDate);
  const serieId = db.collection("users").doc().id;

  const baseObject = {
    userId: state.currentUser.uid,
    pessoaId: dados.pessoaId,
    nomeTransacao: dados.nomeTransacao,
    categoria: dados.categoria,
    frequencia: dados.frequencia,
    cartaoId: dados.cartaoId,
    reembolsado: false,
    serieId: dados.frequencia !== "unica" ? serieId : null,
  };

  if (dados.frequencia === CONSTS.FREQUENCIA.PARCELADA) {
    const totalParcelas = dados.totalParcelas;
    let valorDaParcela =
      dados.tipoCadastroParcela === CONSTS.CADASTRO_PARCELA.VALOR_TOTAL
        ? parseFloat((dados.valor / totalParcelas).toFixed(2))
        : dados.valor;
    let parcelaInicial = dados.parcelaAtual || 1;

    for (let i = 0; i < totalParcelas - parcelaInicial + 1; i++) {
      let mesReferenciaParcela = new Date(state.currentDate);
      mesReferenciaParcela.setMonth(mesReferenciaParcela.getMonth() + i);

      dividasParaAdicionar.push({
        ...baseObject,
        valor: valorDaParcela,
        parcelaAtual: parcelaInicial + i,
        totalParcelas: totalParcelas,
        mesAnoReferencia: getMesAnoChave(mesReferenciaParcela),
      });
    }
  } else if (dados.frequencia === CONSTS.FREQUENCIA.RECORRENTE) {
    for (let i = 0; i < CONSTS.RECORRENCIA_MESES; i++) {
      let mesReferenciaRecorrente = new Date(state.currentDate);
      mesReferenciaRecorrente.setMonth(mesReferenciaRecorrente.getMonth() + i);

      dividasParaAdicionar.push({
        ...baseObject,
        valor: dados.valor,
        mesAnoReferencia: getMesAnoChave(mesReferenciaRecorrente),
      });
    }
  } else {
    // Dívida Única
    dividasParaAdicionar.push({
      ...baseObject,
      valor: dados.valor,
      parcelaAtual: 1,
      totalParcelas: 1,
      mesAnoReferencia: mesAnoReferenciaBase,
    });
  }

  const batch = db.batch();
  const dividasCollectionRef = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("dividasTerceiros");

  dividasParaAdicionar.forEach((divida) => {
    const newDocRef = dividasCollectionRef.doc();
    batch.set(newDocRef, divida);
  });

  try {
    await batch.commit();
    await registrarUltimaAlteracao();
    console.log(
      `${dividasParaAdicionar.length} despesa(s) de terceiro salvas no Firestore.`,
    );
    return true;
  } catch (error) {
    console.error("Erro ao salvar despesas de terceiro no Firestore:", error);
    alert("Ocorreu um erro ao salvar a despesa. Tente novamente.");
    return false;
  }
}

export function abrirModalEdicaoDivida(
  dividaId,
  contexto,
  callbackFecharConsulta,
  callbackAbrirModal,
) {
  const divida = state.dividasTerceiros.find((d) => d.id === dividaId);
  if (!divida) return;

  callbackFecharConsulta();

  elements.dividaEditIdInput.value = divida.id;
  elements.dividaEditSerieIdInput.value = divida.serieId || "";
  elements.dividaEditContextoInput.value = contexto;

  const nomeBase =
    divida.frequencia === "parcelada"
      ? divida.nomeTransacao.replace(/\s\(\d+\/\d+\)$/, "")
      : divida.nomeTransacao;

  elements.nomeDividaEditInput.value = nomeBase;
  elements.valorDividaEditInput.value = divida.valor;

  elements.modalEditarDividaTitulo.textContent = `Editar Dívida: ${nomeBase.substring(
    0,
    20,
  )}...`;

  // Adicionado "null" e "generic" para evitar o erro de reset
  callbackAbrirModal(elements.modalEditarDivida, null, "generic");
}

export async function atualizarDividaUnica(id, novoNome, novoValor) {
  if (!state.currentUser) return;
  try {
    const docRef = db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("dividasTerceiros")
      .doc(id);
    await docRef.update({ nomeTransacao: novoNome, valor: novoValor });
    await registrarUltimaAlteracao();
    console.log("Dívida única atualizada com sucesso.");
  } catch (error) {
    console.error("Erro ao atualizar dívida única:", error);
    alert("Ocorreu um erro ao salvar as alterações.");
  }
}

export async function atualizarDividaSerie(id, serieId, novoNome, novoValor) {
  if (!state.currentUser) return;

  const dividaInicial = state.dividasTerceiros.find((d) => d.id === id);
  if (!dividaInicial) return;
  const mesAnoInicio = dividaInicial.mesAnoReferencia;

  try {
    const querySnapshot = await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("dividasTerceiros")
      .where("serieId", "==", serieId)
      .where("mesAnoReferencia", ">=", mesAnoInicio)
      .get();

    const batch = db.batch();
    querySnapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { nomeTransacao: novoNome, valor: novoValor });
    });
    await batch.commit();
    await registrarUltimaAlteracao();
    console.log(
      `${querySnapshot.docs.length} dívidas da série foram atualizadas.`,
    );
  } catch (error) {
    console.error("Erro ao atualizar série de dívidas:", error);
    alert("Ocorreu um erro ao salvar as alterações na série.");
  }
}

export function renderizarListaPessoas() {
  // Busca o elemento diretamente caso o mapa falhe por algum motivo
  const listaUl =
    elements.listaPessoasCadastradasUl ||
    document.getElementById("listaPessoasCadastradas");
  if (!listaUl) return;

  listaUl.innerHTML = "";

  if (state.pessoas.length === 0) {
    listaUl.innerHTML =
      '<li style="text-align: center; padding: 15px; color: #777;">Nenhuma pessoa cadastrada.</li>';
    return;
  }

  state.pessoas.forEach((pessoa) => {
    const li = document.createElement("li");
    li.className = "cartao-item"; // Usando classe existente para manter o estilo
    li.style.display = "flex";
    li.style.justifyContent = "space-between";
    li.style.alignItems = "center";
    li.style.padding = "10px";
    li.style.borderBottom = "1px solid #eee";

    li.innerHTML = `
            <span style="font-weight: 500;">${pessoa.nome}</span>
            <div class="transaction-actions">
                <button class="btn-edit btn-edit-pessoa" data-id="${pessoa.id}" title="Editar Nome">✎</button>
                <button class="btn-delete btn-delete-pessoa" data-id="${pessoa.id}" title="Excluir Pessoa">✖</button>
            </div>`;
    listaUl.appendChild(li);
  });
}

export function preencherModalEdicaoPessoa(pessoaId) {
  const pessoa = state.pessoas.find((p) => p.id === pessoaId);
  if (pessoa) {
    elements.nomePessoaInputModal.value = pessoa.nome;
    document.querySelector("#modalCadastrarPessoa h2").textContent =
      "Editar Pessoa";
    elements.btnSalvarPessoaModal.textContent = "Salvar Alterações";
  }
}

export async function excluirPessoa(pessoaId) {
  if (!state.currentUser) return;

  // Verifica se a pessoa tem dívidas vinculadas antes de excluir
  const temDividas = state.dividasTerceiros.some(
    (d) => d.pessoaId === pessoaId,
  );
  if (temDividas) {
    alert(
      "Não é possível excluir esta pessoa pois ela possui dívidas vinculadas.",
    );
    return;
  }

  if (confirm("Tem certeza que deseja excluir este cadastro?")) {
    try {
      await db
        .collection("users")
        .doc(state.currentUser.uid)
        .collection("pessoas")
        .doc(pessoaId)
        .delete();
      await registrarUltimaAlteracao();
      // O onSnapshot no main.js cuidará de atualizar a lista local state.pessoas
      alert("Pessoa removida com sucesso.");
    } catch (error) {
      console.error("Erro ao excluir pessoa:", error);
    }
  }
}

/**
 * Atualiza o status de reembolso de TODAS as dívidas de uma pessoa no mês visualizado.
 */
export async function atualizarReembolsoEmLote(pessoaId, novoStatus) {
  if (!state.currentUser) return;
  const mesAno = getMesAnoChave(state.dividasTerceirosDate);

  try {
    // Filtra as dívidas no banco que pertencem à pessoa no mês específico
    const querySnapshot = await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("dividasTerceiros")
      .where("pessoaId", "==", pessoaId)
      .where("mesAnoReferencia", "==", mesAno)
      .get();

    if (querySnapshot.empty) return;

    const batch = db.batch();
    querySnapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { reembolsado: novoStatus });
    });

    await batch.commit();
    await registrarUltimaAlteracao();
    // A reatividade (onSnapshot) no main.js cuidará de redesenhar a tela
    console.log(
      `Reembolso em lote para ${pessoaId} (Status: ${novoStatus}) concluído.`,
    );
  } catch (error) {
    console.error("Erro ao atualizar reembolso em lote:", error);
    alert("Erro ao atualizar as dívidas em lote.");
  }
}
