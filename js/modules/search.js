import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { parseDateString, valorPrivado } from "./utils.js";
import { efeitoDoTransporteNoSaldo } from "./reports.js";

// Transporte de saldo: também é encontrado pela expressão "transporte de saldo" (os nomes não contêm "transporte")
function correspondeABusca(t, termoBusca) {
  return (
    t.nome.toLowerCase().includes(termoBusca) ||
    (t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE &&
      "transporte de saldo".includes(termoBusca))
  );
}

export function executarBuscaGlobal(termo, callbackRenderPadrao) {
  const termoBusca = termo.trim().toLowerCase();

  // Mantido exatamente como no original
  elements.clearSearchBtn.classList.toggle("visible", termoBusca.length > 0);

  if (termoBusca === "") {
    callbackRenderPadrao();
    return;
  }

  const resultadosFiltrados = state.transacoes.filter((t) =>
    correspondeABusca(t, termoBusca),
  );

  const resultadosAgrupados = [];
  const seriesProcessadas = new Set();

  resultadosFiltrados.forEach((t) => {
    if (t.serieId) {
      if (seriesProcessadas.has(t.serieId)) {
        return;
      }
      const todasDaSerie = state.transacoes.filter(
        (item) => item.serieId === t.serieId,
      );
      const nomeBase = t.nome
        .replace(/\s\(\d+\/\d+\)$/, "")
        .replace(/\s\(Recorrente\)$/, "");

      resultadosAgrupados.push({
        isGroup: true,
        serieId: t.serieId,
        nome: nomeBase,
        frequencia: t.frequencia,
        tipo: t.tipo,
        ocorrencias: todasDaSerie.length,
        valor: t.valor,
        primeiraOcorrencia: todasDaSerie.sort((a, b) =>
          a.mesAnoReferencia.localeCompare(b.mesAnoReferencia),
        )[0],
      });
      seriesProcessadas.add(t.serieId);
    } else {
      resultadosAgrupados.push({ ...t, isGroup: false });
    }
  });

  renderizarResultadosBusca(resultadosAgrupados, termoBusca);
}

export function renderizarResultadosBusca(resultados, termoBusca) {
  elements.listaTransacoesUl.innerHTML = "";

  if (resultados.length === 0) {
    const liEmpty = document.createElement("li");
    liEmpty.textContent = `Nenhum resultado encontrado para "${termoBusca}".`;
    liEmpty.style.textAlign = "center";
    liEmpty.style.padding = "20px";
    liEmpty.style.color = "#777";
    elements.listaTransacoesUl.appendChild(liEmpty);
    return;
  }

  resultados.sort((a, b) => {
    const dataA = parseDateString(
      a.isGroup
        ? a.primeiraOcorrencia.mesAnoReferencia
        : a.dataEntrada || a.dataVencimento || a.mesAnoReferencia,
    );
    const dataB = parseDateString(
      b.isGroup
        ? b.primeiraOcorrencia.mesAnoReferencia
        : b.dataEntrada || b.dataVencimento || b.mesAnoReferencia,
    );
    return dataB - dataA;
  });

  resultados.forEach((item) => {
    const li = document.createElement("li");
    li.className = "search-result-item";
    // Transporte de saldo: o sinal segue o efeito no Saldo do mês (sobra ou déficit, recebido ou enviado)
    const efeitoTransporte =
      item.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE
        ? efeitoDoTransporteNoSaldo(item)
        : null;
    // Ajuste de saldo: o valor já é gravado com sinal (+ acréscimo, − redução)
    const valorAjusteSaldo =
      item.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO
        ? Number(item.valor) || 0
        : null;
    const valorFormatado =
      efeitoTransporte !== null
        ? `${efeitoTransporte >= 0 ? "+" : "-"} ${valorPrivado(Math.abs(efeitoTransporte))}`
        : valorAjusteSaldo !== null
          ? `${valorAjusteSaldo >= 0 ? "+" : "-"} ${valorPrivado(Math.abs(valorAjusteSaldo))}`
          : item.tipo === "receita"
          ? `+ ${valorPrivado(item.valor)}`
          : `- ${valorPrivado(item.valor)}`;
    const classeValor = item.tipo;
    let nomeExibicao = item.nome;
    let contexto = "";
    let transacaoRepresentativa = item.isGroup ? item.primeiraOcorrencia : item;

    if (item.isGroup) {
      if (item.frequencia === CONSTS.FREQUENCIA.PARCELADA) {
        li.classList.add("search-result-group", "parcelada");
        li.dataset.serieId = item.serieId;
        li.style.cursor = "pointer";
        contexto = `${item.ocorrencias} parcelas encontradas. (Clique para ver)`;
      } else if (item.frequencia === CONSTS.FREQUENCIA.RECORRENTE) {
        contexto = `Transação recorrente`;
      }
    } else {
      const [ano, mes] = item.mesAnoReferencia.split("-");
      const nomeMes = new Date(ano, mes - 1).toLocaleString("pt-BR", {
        month: "short",
      });
      contexto = `${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}/${ano}`;
    }

    if (
      transacaoRepresentativa.categoria ===
      CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO
    ) {
      const cartao = state.cartoes.find(
        (c) => c.id === transacaoRepresentativa.cartaoId,
      );
      if (cartao) {
        contexto += ` (Cartão: ${cartao.nome})`;
      }
    }

    li.innerHTML = `
                <div class="search-result-info">
                    <span class="result-name">${nomeExibicao}</span>
                    <span class="result-context">${contexto}</span>
                </div>
                <span class="result-value ${classeValor}">${valorFormatado}</span>
            `;
    elements.listaTransacoesUl.appendChild(li);
  });
}
export async function executarBuscaProfunda(termo, db, currentUser) {
  const termoBusca = termo.trim().toLowerCase();
  if (!termoBusca || !currentUser) return;

  // Exibe o spinner de carregamento
  if (elements.loadingSpinnerOverlay)
    elements.loadingSpinnerOverlay.style.display = "flex";

  try {
    // Busca TODAS as transações no banco para este usuário (Carga profunda)
    const snapshot = await db
      .collection("users")
      .doc(currentUser.uid)
      .collection("transacoes")
      .get();

    const todasAsTransacoes = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    // Filtra localmente os resultados do banco pelo termo buscado
    const resultadosFiltrados = todasAsTransacoes.filter((t) =>
      correspondeABusca(t, termoBusca),
    );

    const resultadosAgrupados = [];
    const seriesProcessadas = new Set();

    resultadosFiltrados.forEach((t) => {
      if (t.serieId) {
        if (seriesProcessadas.has(t.serieId)) return;
        const todasDaSerie = todasAsTransacoes.filter(
          (item) => item.serieId === t.serieId,
        );
        const nomeBase = t.nome
          .replace(/\s\(\d+\/\d+\)$/, "")
          .replace(/\s\(Recorrente\)$/, "");

        resultadosAgrupados.push({
          isGroup: true,
          serieId: t.serieId,
          nome: nomeBase,
          frequencia: t.frequencia,
          tipo: t.tipo,
          ocorrencias: todasDaSerie.length,
          valor: t.valor,
          primeiraOcorrencia: todasDaSerie.sort((a, b) =>
            a.mesAnoReferencia.localeCompare(b.mesAnoReferencia),
          )[0],
        });
        seriesProcessadas.add(t.serieId);
      } else {
        resultadosAgrupados.push({ ...t, isGroup: false });
      }
    });

    renderizarResultadosBusca(resultadosAgrupados, termoBusca);

    // Oculta o botão de busca profunda após o uso bem-sucedido
    if (elements.btnDeepSearch) elements.btnDeepSearch.style.display = "none";
  } catch (error) {
    console.error("Erro na busca profunda:", error);
    alert("Erro ao pesquisar em todo o histórico.");
  } finally {
    // Oculta o spinner
    if (elements.loadingSpinnerOverlay)
      elements.loadingSpinnerOverlay.style.display = "none";
  }
}
