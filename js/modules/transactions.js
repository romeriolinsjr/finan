import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  getMesAnoChave,
  parseDateString,
  registrarUltimaAlteracao,
} from "./utils.js";
import { obterSaldoItemAteMes } from "./patrimony.js";

// Função para gerenciar o que aparece ou some no formulário (VERSÃO INTEGRAL FASE 2)
export function atualizarVisibilidadeFormulario() {
  try {
    const tipo = elements.tipoTransacaoSelect?.value || "";
    const categoria = elements.categoriaDespesa?.value || "";

    // 1. Reset inicial (Esconde todas as seções)
    const secoes = [
      elements.secaoReceita,
      elements.secaoCategoriaDespesa,
      elements.secaoDespesaOrdinaria,
      elements.secaoDespesaCartao,
      elements.secaoPatrimonio,
      elements.btnSalvarTransacao,
    ];

    secoes.forEach((s) => {
      if (s) s.style.display = "none";
    });

    if (elements.blocoPessoaTerceiros) {
      elements.blocoPessoaTerceiros.style.display = state.isModoTerceiros
        ? "block"
        : "none";
    }

    // --- LÓGICA DE TERCEIROS: Oculta o campo "Tipo" e força "Despesa" ---
    if (state.isModoTerceiros) {
      if (elements.tipoTransacaoSelect) {
        elements.tipoTransacaoSelect.value = "despesa";
        elements.tipoTransacaoSelect.parentElement.style.display = "none";
      }
    } else {
      if (elements.tipoTransacaoSelect) {
        // No modo normal, oculta o campo apenas se for patrimônio
        elements.tipoTransacaoSelect.parentElement.style.display =
          tipo === "patrimonio" ? "none" : "block";
      }
    }

    // Controle do Campo Nome (Bloco Inicial)
    if (elements.nomeTransacaoInput) {
      elements.nomeTransacaoInput.parentElement.style.display =
        tipo === "patrimonio" ? "none" : "block";
    }

    // 2. Lógica de Cascata por Tipo (Considera o modo terceiros para decidir o que mostrar)
    const tipoEfetivo = state.isModoTerceiros ? "despesa" : tipo;

    if (tipoEfetivo === "receita") {
      if (elements.secaoReceita) elements.secaoReceita.style.display = "block";
      const freqReceita = elements.frequenciaReceita?.value || "unica";
      const isParceladaReceita = freqReceita === "parcelada";
      if (elements.containerTipoCadastroReceita)
        elements.containerTipoCadastroReceita.style.display =
          isParceladaReceita ? "block" : "none";
      if (elements.camposParceladaReceita)
        elements.camposParceladaReceita.style.display = isParceladaReceita
          ? "block"
          : "none";
      if (elements.btnSalvarTransacao)
        elements.btnSalvarTransacao.style.display = "inline-block";
    } else if (tipoEfetivo === "despesa") {
      if (elements.secaoCategoriaDespesa)
        elements.secaoCategoriaDespesa.style.display = "block";

      if (categoria === "ordinaria") {
        if (elements.secaoDespesaOrdinaria)
          elements.secaoDespesaOrdinaria.style.display = "block";
        const freqOrd = elements.frequenciaDespesaOrd?.value || "unica";
        const isParceladaOrd = freqOrd === "parcelada";
        if (elements.containerTipoCadastroOrd)
          elements.containerTipoCadastroOrd.style.display = isParceladaOrd
            ? "block"
            : "none";
        if (elements.camposParceladaOrd)
          elements.camposParceladaOrd.style.display = isParceladaOrd
            ? "block"
            : "none";
        if (elements.btnSalvarTransacao)
          elements.btnSalvarTransacao.style.display = "inline-block";
      } else if (categoria === "cartao_credito") {
        if (elements.secaoDespesaCartao)
          elements.secaoDespesaCartao.style.display = "block";

        // Oculta o vínculo com orçamento se for despesa de terceiros
        if (elements.containerOrcamentoVinculado) {
          elements.containerOrcamentoVinculado.style.display =
            state.isModoTerceiros ? "none" : "block";
        }

        const freqCartao = elements.frequenciaDespesaCartao?.value || "unica";
        const isParcelada = freqCartao === "parcelada";
        if (elements.containerTipoCadastroCartao)
          elements.containerTipoCadastroCartao.style.display = isParcelada
            ? "block"
            : "none";
        if (elements.camposParcelamentoCartao)
          elements.camposParcelamentoCartao.style.display = isParcelada
            ? "block"
            : "none";
        if (elements.btnSalvarTransacao)
          elements.btnSalvarTransacao.style.display = "inline-block";
      }
    } else if (tipoEfetivo === "patrimonio") {
      if (elements.secaoPatrimonio)
        elements.secaoPatrimonio.style.display = "block";

      const operacao = elements.operacaoPatrimonioSelect?.value;
      const isAmortizacao = operacao === "amortizacao";
      const isAjuste = operacao === "ajuste";

      // --- MUDANÇA DE RÓTULO PARA AJUSTE ---
      const labelValorPat = elements.valorPatrimonio?.previousElementSibling;
      if (labelValorPat && labelValorPat.tagName === "LABEL") {
        labelValorPat.textContent = isAjuste
          ? "Saldo Atualizado da Conta (R$):"
          : "Valor (R$):";
      }

      if (elements.containerNomeAmortizacao) {
        elements.containerNomeAmortizacao.style.display = isAmortizacao
          ? "block"
          : "none";
      }

      if (elements.naturezaPatrimonioSelect) {
        elements.naturezaPatrimonioSelect.parentElement.style.display = "block";
      }
      if (elements.selectTransacaoPatrimonioSub) {
        elements.selectTransacaoPatrimonioSub.parentElement.style.display =
          "block";
      }

      const freqPat = elements.frequenciaPatrimonio?.value || "unica";
      const isParceladaPat = freqPat === "parcelada";

      if (elements.containerTipoCadastroPatrimonio)
        elements.containerTipoCadastroPatrimonio.style.display = isParceladaPat
          ? "block"
          : "none";
      if (elements.camposParceladoPatrimonio)
        elements.camposParceladoPatrimonio.style.display = isParceladaPat
          ? "block"
          : "none";

      if (elements.btnSalvarTransacao)
        elements.btnSalvarTransacao.style.display = "inline-block";
    }
  } catch (error) {
    console.error("Erro na visibilidade do formulário:", error);
  }
}

export function resetModalNovaTransacao() {
  try {
    state.isQuickAddMode = false;

    // Restaura o título padrão do formulário (os fluxos especiais trocam o título depois deste reset)
    if (elements.modalHeaderNovaTransacao) {
      elements.modalHeaderNovaTransacao.textContent = state.isModoTerceiros
        ? "Nova despesa de terceiro"
        : "Nova transação";
    }

    // Ajuste para pegar a data LOCAL correta (YYYY-MM-DD) sem o erro de fuso horário do toISOString
    const hoje = new Date();
    const dataLocal =
      hoje.getFullYear() +
      "-" +
      String(hoje.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(hoje.getDate()).padStart(2, "0");

    // Campos principais
    if (elements.tipoTransacaoSelect) {
      elements.tipoTransacaoSelect.value = "";
      elements.tipoTransacaoSelect.disabled = false;
    }
    if (elements.nomeTransacaoInput) {
      elements.nomeTransacaoInput.value = "";
      elements.nomeTransacaoInput.placeholder = "Ex: Salário, Aluguel";
    }

    // Reset Receita
    if (elements.valorReceita) elements.valorReceita.value = "";
    if (elements.dataEntradaReceita)
      elements.dataEntradaReceita.value = dataLocal;
    if (elements.frequenciaReceita) {
      elements.frequenciaReceita.value = "unica";
      elements.frequenciaReceita.disabled = false;
    }
    if (elements.tipoCadastroParcelaReceita)
      elements.tipoCadastroParcelaReceita.value = "valor_total";
    if (elements.qtdParcelasReceita) {
      elements.qtdParcelasReceita.value = "";
      elements.qtdParcelasReceita.disabled = false;
    }
    if (elements.parcelaAtualReceita) {
      elements.parcelaAtualReceita.value = "1";
      elements.parcelaAtualReceita.disabled = false;
    }

    // Reset Despesa
    if (elements.categoriaDespesa) {
      elements.categoriaDespesa.value = "";
      elements.categoriaDespesa.disabled = false;
    }

    // Reset Cartão / Orçamentos (Garante que não fiquem travados por adições rápidas anteriores)
    if (elements.cartaoDespesa) {
      elements.cartaoDespesa.value = "";
      elements.cartaoDespesa.disabled = false;
    }
    if (elements.orcamentoVinculado) {
      elements.orcamentoVinculado.value = "";
      elements.orcamentoVinculado.disabled = false;
    }
    // Pessoa (despesa de terceiro): zera antes de repopular, para o formulário novo não herdar a última escolha
    if (elements.pessoaSelect) elements.pessoaSelect.value = "";
    if (elements.valorDespesaCartao) {
      elements.valorDespesaCartao.value = "";
    }
    if (elements.frequenciaDespesaCartao) {
      elements.frequenciaDespesaCartao.value = "unica";
      elements.frequenciaDespesaCartao.disabled = false;
    }
    if (elements.qtdParcelasCartao) {
      elements.qtdParcelasCartao.value = "";
      elements.qtdParcelasCartao.disabled = false;
    }
    if (elements.parcelaAtualCartao) {
      elements.parcelaAtualCartao.value = "1";
      elements.parcelaAtualCartao.disabled = false;
    }
    if (elements.tipoCadastroParcelaCartao) {
      elements.tipoCadastroParcelaCartao.value = "valor_total";
    }

    // Reset Ordinária
    if (elements.frequenciaDespesaOrd) {
      elements.frequenciaDespesaOrd.value = "unica";
      elements.frequenciaDespesaOrd.disabled = false;
    }
    if (elements.tipoCadastroParcelaOrd)
      elements.tipoCadastroParcelaOrd.value = "valor_total";
    if (elements.qtdParcelasOrd) elements.qtdParcelasOrd.disabled = false;
    if (elements.parcelaAtualOrd) elements.parcelaAtualOrd.disabled = false;
    if (elements.valorDespesaOrd) elements.valorDespesaOrd.value = "";
    if (elements.dataVencimentoDespesaOrd)
      elements.dataVencimentoDespesaOrd.value = dataLocal;

    // Reset Patrimônio
    if (elements.operacaoPatrimonioSelect)
      elements.operacaoPatrimonioSelect.value = "";
    if (elements.nomeAmortizacaoInput) elements.nomeAmortizacaoInput.value = "";
    if (elements.frequenciaPatrimonio)
      elements.frequenciaPatrimonio.value = "unica";
    if (elements.tipoCadastroParcelaPatrimonio)
      elements.tipoCadastroParcelaPatrimonio.value = "valor_total";
    if (elements.valorPatrimonio) elements.valorPatrimonio.value = "";
    if (elements.dataPatrimonio) elements.dataPatrimonio.value = dataLocal;

    // Limpa avisos e feedbacks
    const notes = elements.modalNovaTransacao?.querySelectorAll(
      ".form-note-injected",
    );
    notes?.forEach((n) => n.remove());

    // Destrava campos de patrimônio que podem ter sido travados em operações anteriores
    if (elements.operacaoPatrimonioSelect)
      elements.operacaoPatrimonioSelect.disabled = false;
    if (elements.selectTransacaoPatrimonioSub)
      elements.selectTransacaoPatrimonioSub.disabled = false;
    if (elements.naturezaPatrimonioSelect)
      elements.naturezaPatrimonioSelect.disabled = false;

    // Restaura o label padrão
    const labelTipo = document.getElementById("labelTipoTransacao");
    if (labelTipo) labelTipo.textContent = "Tipo de transação:";

    // Garante que os dropdowns estejam carregados com os dados mais recentes do estado
    popularSeletoresFixos();
    atualizarVisibilidadeFormulario();
  } catch (err) {
    console.error("Erro ao resetar modal:", err);
  }
}

export function preencherModalParaEdicao(id) {
  const transacao = state.transacoes.find((t) => t.id === id);
  if (!transacao) return;

  // 1. Limpa o modal e restaura o estado inicial
  resetModalNovaTransacao();

  // Título da edição
  if (elements.modalHeaderNovaTransacao) {
    elements.modalHeaderNovaTransacao.textContent =
      transacao.tipo === "patrimonio"
        ? "Editar operação patrimonial"
        : "Editar transação";
  }

  const nomeOriginal = transacao.serieId
    ? transacao.nome
        .replace(/\s\(\d+\/\d+\)$/, "")
        .replace(/\s\(Recorrente\)$/, "")
    : transacao.nome;

  elements.tipoTransacaoSelect.value = transacao.tipo;
  elements.nomeTransacaoInput.value = nomeOriginal;
  elements.tipoTransacaoSelect.disabled = true;

  if (transacao.tipo === "receita") {
    elements.valorReceita.value = transacao.valor;
    elements.dataEntradaReceita.value = transacao.dataEntrada;
    elements.frequenciaReceita.value = transacao.frequencia;
    elements.frequenciaReceita.disabled = true;
    if (transacao.frequencia === "parcelada") {
      // Na edição, o campo Valor mostra o valor da parcela
      elements.tipoCadastroParcelaReceita.value = "valor_parcela";
      elements.qtdParcelasReceita.value = transacao.totalParcelas;
      elements.parcelaAtualReceita.value = transacao.parcelaAtual;
      // Alterar a contagem na edição não cria nem apaga parcelas: campos travados
      elements.qtdParcelasReceita.disabled = true;
      elements.parcelaAtualReceita.disabled = true;
    }
  } else if (transacao.tipo === "patrimonio") {
    // AJUSTE DE RÓTULO
    const labelTipo = document.getElementById("labelTipoTransacao");
    if (labelTipo) labelTipo.textContent = "Operação Patrimonial:";

    // DETECTA A NATUREZA: Consulta o item real no estado para saber se é ativo ou passivo
    const subReal = state.patrimonioSubcategorias.find(
      (s) => s.id === transacao.patrimonioId,
    );
    if (subReal && elements.naturezaPatrimonioSelect) {
      const catReal = state.patrimonioCategorias.find(
        (c) => c.id === subReal.categoriaId,
      );
      if (catReal) {
        elements.naturezaPatrimonioSelect.value = catReal.tipo;
        // REPOPULA OS ITENS: Agora que a natureza está setada, popula o select de itens
        popularSelectTransacaoPatrimonio();
      }
    }

    if (elements.selectTransacaoPatrimonioSub) {
      elements.selectTransacaoPatrimonioSub.value =
        transacao.patrimonioId || "";
    }
    if (elements.operacaoPatrimonioSelect) {
      elements.operacaoPatrimonioSelect.value = transacao.operacao || "aporte";
    }

    // Se for Amortização, preenche o campo de nome específico
    if (transacao.operacao === "amortizacao" && elements.nomeAmortizacaoInput) {
      elements.nomeAmortizacaoInput.value = nomeOriginal;
    }

    elements.valorPatrimonio.value = transacao.valor;
    elements.dataPatrimonio.value = transacao.dataOperacao;
    elements.frequenciaPatrimonio.value = transacao.frequencia || "unica";

    if (transacao.frequencia === "parcelada") {
      elements.qtdParcelasPatrimonio.value = transacao.totalParcelas;
      elements.parcelaAtualPatrimonio.value = transacao.parcelaAtual;
    }
  } else {
    elements.categoriaDespesa.value = transacao.categoria;
    elements.categoriaDespesa.disabled = true;

    if (transacao.categoria === "ordinaria") {
      elements.frequenciaDespesaOrd.value = transacao.frequencia;
      elements.frequenciaDespesaOrd.disabled = true;
      elements.valorDespesaOrd.value = transacao.valor;
      elements.dataVencimentoDespesaOrd.value = transacao.dataVencimento;
      if (transacao.frequencia === "parcelada") {
        // Na edição, o campo Valor mostra o valor da parcela
        elements.tipoCadastroParcelaOrd.value = "valor_parcela";
        elements.qtdParcelasOrd.value = transacao.totalParcelas;
        elements.parcelaAtualOrd.value = transacao.parcelaAtual;
        // Alterar a contagem na edição não cria nem apaga parcelas: campos travados
        elements.qtdParcelasOrd.disabled = true;
        elements.parcelaAtualOrd.disabled = true;
      }
    } else {
      elements.cartaoDespesa.value = transacao.cartaoId;
      elements.cartaoDespesa.disabled = false;
      elements.orcamentoVinculado.value = transacao.orcamentoId || "";
      elements.orcamentoVinculado.disabled = false;
      elements.frequenciaDespesaCartao.value = transacao.frequencia;
      elements.frequenciaDespesaCartao.disabled = true;
      elements.valorDespesaCartao.value = transacao.valor;

      if (transacao.frequencia === "parcelada") {
        // Na edição, o campo Valor mostra o valor da parcela
        elements.tipoCadastroParcelaCartao.value = "valor_parcela";
        elements.qtdParcelasCartao.value = transacao.totalParcelas;
        elements.parcelaAtualCartao.value = transacao.parcelaAtual;
        // Alterar a contagem na edição não cria nem apaga parcelas: campos travados
        elements.qtdParcelasCartao.disabled = true;
        elements.parcelaAtualCartao.disabled = true;
      }
    }
  }

  atualizarVisibilidadeFormulario();
}

export function obterDadosDoFormulario() {
  const tipo = elements.tipoTransacaoSelect?.value || "";
  const dados = {
    nomeBase: elements.nomeTransacaoInput?.value.trim() || "",
    tipo: tipo,
  };

  if (tipo === "receita") {
    dados.valor = parseFloat(elements.valorReceita.value) || 0;
    dados.dataEntrada = elements.dataEntradaReceita.value;
    dados.frequencia = elements.frequenciaReceita.value;
    if (dados.frequencia === "parcelada") {
      dados.tipoCadastroParcela = elements.tipoCadastroParcelaReceita.value;
      dados.totalParcelas = parseInt(elements.qtdParcelasReceita.value);
      dados.parcelaAtual = parseInt(elements.parcelaAtualReceita.value) || 1;
    }
  } else if (tipo === "patrimonio") {
    dados.operacao = elements.operacaoPatrimonioSelect.value;
    const isAmortizacao = dados.operacao === "amortizacao";

    // CAPTURA DO ITEM (CONTA): Obrigatória para todas as operações
    const subId = elements.selectTransacaoPatrimonioSub.value;
    const itemCadastrado = state.patrimonioSubcategorias.find(
      (s) => s.id === subId,
    );
    dados.patrimonioId = subId;

    // NOVO: Detecta a natureza real da categoria vinculada ao item selecionado
    const categoriaDoc = state.patrimonioCategorias.find(
      (c) => c.id === itemCadastrado?.categoriaId,
    );
    dados.natureza = categoriaDoc?.tipo || "ativo";

    if (isAmortizacao) {
      // Para Amortização, o nome vem do campo específico ou do nome do item
      dados.nomeBase =
        elements.nomeAmortizacaoInput.value.trim() ||
        (itemCadastrado
          ? `Amortização: ${itemCadastrado.nome}`
          : "Amortização");
    } else {
      dados.nomeBase = itemCadastrado ? itemCadastrado.nome : "";
    }

    dados.valor = parseFloat(elements.valorPatrimonio.value) || 0;
    dados.dataOperacao = elements.dataPatrimonio.value;
    dados.frequencia = elements.frequenciaPatrimonio.value;

    if (dados.frequencia === "parcelada") {
      dados.tipoCadastroParcela = elements.tipoCadastroParcelaPatrimonio.value;
      dados.totalParcelas = parseInt(elements.qtdParcelasPatrimonio.value);
      dados.parcelaAtual = parseInt(elements.parcelaAtualPatrimonio.value) || 1;
    }
  } else {
    dados.categoria = elements.categoriaDespesa.value;
    if (dados.categoria === "ordinaria") {
      dados.frequencia = elements.frequenciaDespesaOrd.value;
      dados.valor = parseFloat(elements.valorDespesaOrd.value) || 0;
      dados.dataVencimento = elements.dataVencimentoDespesaOrd.value;
      if (dados.frequencia === "parcelada") {
        dados.tipoCadastroParcela = elements.tipoCadastroParcelaOrd.value;
        dados.totalParcelas = parseInt(elements.qtdParcelasOrd.value);
        dados.parcelaAtual = parseInt(elements.parcelaAtualOrd.value) || 1;
      }
    } else {
      dados.frequencia = elements.frequenciaDespesaCartao.value;
      dados.valor = parseFloat(elements.valorDespesaCartao.value) || 0;
      dados.cartaoId = elements.cartaoDespesa.value;
      dados.cartaoNome =
        elements.cartaoDespesa.options[
          elements.cartaoDespesa.selectedIndex
        ]?.text;
      dados.orcamentoId = elements.orcamentoVinculado.value || null;
      if (dados.frequencia === "parcelada") {
        dados.tipoCadastroParcela = elements.tipoCadastroParcelaCartao.value;
        dados.totalParcelas = parseInt(elements.qtdParcelasCartao.value);
        dados.parcelaAtual = parseInt(elements.parcelaAtualCartao.value) || 1;
      }
    }
  }
  return dados;
}

export function validarDadosDaTransacao(dados) {
  // Validação específica para Patrimônio
  if (dados.tipo === "patrimonio") {
    // Agora exigimos o patrimonioId (conta) para QUALQUER operação patrimonial
    if (!dados.patrimonioId) {
      alert("Selecione o item de referência no Patrimônio.");
      return false;
    }

    if (dados.operacao === "amortizacao" && !dados.nomeBase) {
      alert(
        "Informe um nome para esta amortização (ex: Antecipação de Parcela).",
      );
      return false;
    }
  } else {
    if (!dados.nomeBase) {
      alert("Informe o nome.");
      return false;
    }
  }

  if (!dados.valor || dados.valor <= 0) {
    alert("Informe um valor válido.");
    return false;
  }
  if (dados.tipo === "receita" && !dados.dataEntrada) {
    alert("Informe a data.");
    return false;
  }
  if (dados.categoria === "ordinaria" && !dados.dataVencimento) {
    alert("Informe o vencimento.");
    return false;
  }
  if (dados.categoria === "cartao_credito" && !dados.cartaoId) {
    alert("Selecione um cartão.");
    return false;
  }
  if (
    dados.frequencia === "parcelada" &&
    (isNaN(dados.totalParcelas) || dados.totalParcelas < 1)
  ) {
    alert("Informe uma quantidade de parcelas válida.");
    return false;
  }
  return true;
}

// Lógica de Salvamento e Outros (Permanecem similares, apenas adaptados para os novos campos)
export async function atualizarTransacaoExistente(dados) {
  if (!state.currentUser) return false;

  // 1. Captura o nome do orçamento selecionado para rastreio em outros meses
  const orcamentoOriginal = state.orcamentos.find(
    (o) => o.id === dados.orcamentoId,
  );
  const nomeOrcamentoAlvo = orcamentoOriginal ? orcamentoOriginal.nome : null;

  let nomeFinal = dados.nomeBase;
  if (
    dados.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
    !state.editingSerieId
  ) {
    nomeFinal = `${dados.nomeBase} (${dados.parcelaAtual}/${dados.totalParcelas})`;
  }

  const dadosParaAtualizar = {
    nome: nomeFinal,
    valor: dados.valor,
    dataEntrada: dados.dataEntrada || null,
    dataVencimento: dados.dataVencimento || null,
    dataOperacao: dados.dataOperacao || null,
    patrimonioId: dados.patrimonioId || null, // Vínculo com a subcategoria
    operacao: dados.operacao || null, // Aporte, Resgate ou Ajuste
    categoria: dados.categoria || null,
    cartaoId: dados.cartaoId || null,
    orcamentoId: dados.orcamentoId || null,
  };

  try {
    if (state.editingSerieId) {
      const itemAncora = state.transacoes.find(
        (t) => t.id === state.editingTransactionId,
      );
      if (!itemAncora) return false;

      // --- INÍCIO DO MOTOR ECONÔMICO ---

      // A. Busca TODOS os orçamentos do usuário de uma vez só (Economia de Cota)
      const allOrcsSnap = await db
        .collection("users")
        .doc(state.currentUser.uid)
        .collection("orcamentos")
        .get();

      // Organiza os orçamentos em um mapa de memória: { "2026-05": [orcs], "2026-06": [orcs] }
      let mapaMensalOrcamentos = {};
      allOrcsSnap.docs.forEach((doc) => {
        const d = doc.data();
        const mes = d.mesAnoReferencia;
        if (!mapaMensalOrcamentos[mes]) mapaMensalOrcamentos[mes] = [];
        mapaMensalOrcamentos[mes].push({ ...d, id: doc.id });
      });

      // B. Busca todas as transações da série do ponto atual em diante
      const querySnapshot = await db
        .collection("users")
        .doc(state.currentUser.uid)
        .collection("transacoes")
        .where("serieId", "==", state.editingSerieId)
        .where("mesAnoReferencia", ">=", itemAncora.mesAnoReferencia)
        .get();

      if (querySnapshot.empty) return false;

      const batch = db.batch();
      const mesesNaSerie = [
        ...new Set(
          querySnapshot.docs.map((doc) => doc.data().mesAnoReferencia),
        ),
      ].sort();

      // C. Pavimentação Preventiva: Garante que cada mês da série tenha orçamentos inicializados
      // Os orçamentos copiados são gravados à parte, antes das parcelas, em partes (limite de uma gravação em lote)
      const escritasPavimentacao = [];
      for (const mesReq of mesesNaSerie) {
        if (
          !mapaMensalOrcamentos[mesReq] ||
          mapaMensalOrcamentos[mesReq].length === 0
        ) {
          // Se o mês está vazio, buscamos o mês anterior mais próximo que tenha dados no nosso mapa
          const mesesDisponiveis = Object.keys(mapaMensalOrcamentos)
            .filter((m) => m < mesReq)
            .sort()
            .reverse();
          const mesBase = mesesDisponiveis[0];

          if (mesBase && mapaMensalOrcamentos[mesBase]) {
            console.log(`Pavimentando ${mesReq} usando base de ${mesBase}...`);
            mapaMensalOrcamentos[mesReq] = [];
            mapaMensalOrcamentos[mesBase].forEach((orcBase) => {
              const newRef = db
                .collection("users")
                .doc(state.currentUser.uid)
                .collection("orcamentos")
                .doc();
              const newData = { ...orcBase, mesAnoReferencia: mesReq };
              delete newData.id;
              escritasPavimentacao.push({ ref: newRef, data: newData });
              mapaMensalOrcamentos[mesReq].push({ ...newData, id: newRef.id });
            });
          }
        }
      }

      // Grava os orçamentos copiados em partes de até 400; se falhar, nenhuma parcela é alterada
      for (let i = 0; i < escritasPavimentacao.length; i += 400) {
        const batchPavimentacao = db.batch();
        escritasPavimentacao
          .slice(i, i + 400)
          .forEach(({ ref, data }) => batchPavimentacao.set(ref, data));
        await batchPavimentacao.commit();
      }

      // D. Atualização das Transações
      // Inclui a data da operação, para que as séries de patrimônio também recebam a nova data
      const dataAntigaStr =
        itemAncora.dataEntrada ||
        itemAncora.dataVencimento ||
        itemAncora.dataOperacao;
      const dataNovaStr =
        dados.dataEntrada || dados.dataVencimento || dados.dataOperacao;
      let diffMeses = 0,
        novoDia = null,
        recalcularDatas = false;

      // Só recalcula as datas se a data foi de fato alterada: editar apenas nome, valor ou orçamento preserva a data de cada parcela
      if (dataNovaStr && dataAntigaStr && dataNovaStr !== dataAntigaStr) {
        const dAntiga = new Date(dataAntigaStr + "T12:00:00");
        const dNova = new Date(dataNovaStr + "T12:00:00");
        diffMeses =
          (dNova.getFullYear() - dAntiga.getFullYear()) * 12 +
          (dNova.getMonth() - dAntiga.getMonth());
        novoDia = parseInt(dataNovaStr.split("-")[2], 10);
        recalcularDatas = true;
      }

      querySnapshot.docs.forEach((doc) => {
        const tDoc = doc.data();
        const nomeFinalItem =
          tDoc.frequencia === CONSTS.FREQUENCIA.PARCELADA
            ? `${dados.nomeBase} (${tDoc.parcelaAtual}/${tDoc.totalParcelas})`
            : dados.nomeBase;

        // Procura o orçamento pelo nome no nosso mapa de memória do mês correspondente
        let idOrcamentoAlvo = null;
        if (nomeOrcamentoAlvo && mapaMensalOrcamentos[tDoc.mesAnoReferencia]) {
          const alvo = mapaMensalOrcamentos[tDoc.mesAnoReferencia].find(
            (o) => o.nome === nomeOrcamentoAlvo,
          );
          idOrcamentoAlvo = alvo ? alvo.id : null;
        }

        const updates = {
          valor: dados.valor,
          nome: nomeFinalItem,
          orcamentoId: idOrcamentoAlvo,
          cartaoId: dados.cartaoId || null,
        };

        if (recalcularDatas) {
          const campoData =
            tDoc.tipo === "receita"
              ? "dataEntrada"
              : tDoc.tipo === "patrimonio"
                ? "dataOperacao"
                : "dataVencimento";
          const dItemOrig = parseDateString(tDoc[campoData]);
          // Parcela sem data gravada fica como está
          if (dItemOrig) {
            // Mês de destino contado sem transbordo; o novo dia fica limitado ao último dia daquele mês
            const ano = dItemOrig.getFullYear();
            const mesDestino = dItemOrig.getMonth() + diffMeses;
            const ultimoDiaDoMes = new Date(ano, mesDestino + 1, 0).getDate();
            const dNovaParcela = new Date(
              ano,
              mesDestino,
              Math.min(novoDia, ultimoDiaDoMes),
            );
            updates[campoData] =
              dNovaParcela.getFullYear() +
              "-" +
              String(dNovaParcela.getMonth() + 1).padStart(2, "0") +
              "-" +
              String(dNovaParcela.getDate()).padStart(2, "0");
          }
        }

        batch.update(doc.ref, updates);

        // Atualização reativa imediata da memória local
        const indexLocal = state.transacoes.findIndex((t) => t.id === doc.id);
        if (indexLocal !== -1) {
          state.transacoes[indexLocal] = {
            ...state.transacoes[indexLocal],
            ...updates,
          };
        }
      });

      await batch.commit();
      console.log(`Sucesso: ${querySnapshot.size} meses atualizados.`);

      await registrarUltimaAlteracao();
      return querySnapshot.size; // Retorna o número de meses afetados na série
    } else {
      // Edição única (Reatividade já integrada)
      const transRef = db
        .collection("users")
        .doc(state.currentUser.uid)
        .collection("transacoes")
        .doc(state.editingTransactionId);
      await transRef.update(dadosParaAtualizar);

      // LÓGICA DE CAPTURA NA EDIÇÃO (BLINDADA):
      // Vincula ao Tracker apenas se for compra ÚNICA ou a 1ª PARCELA de uma série.
      const itemOriginal = state.transacoes.find(
        (t) => t.id === state.editingTransactionId,
      );
      const ehUnica =
        !itemOriginal.frequencia ||
        itemOriginal.frequencia === CONSTS.FREQUENCIA.UNICA;
      const ehPrimeiraParcela =
        itemOriginal.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
        itemOriginal.parcelaAtual === 1;

      if (
        dadosParaAtualizar.categoria ===
          CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
        (ehUnica || ehPrimeiraParcela)
      ) {
        const ciclosAtivos = state.ciclosTracker
          .filter((c) => c.status === "ativo")
          .sort((a, b) => new Date(a.dataInicio) - new Date(b.dataInicio));

        const cicloAlvo =
          ciclosAtivos.length > 1 ? ciclosAtivos[1] : ciclosAtivos[0];

        if (cicloAlvo) {
          const trackerRef = db
            .collection("users")
            .doc(state.currentUser.uid)
            .collection("votos_tracker");
          await trackerRef.doc(state.editingTransactionId).set({
            transacaoId: state.editingTransactionId,
            cicloId: cicloAlvo.id,
          });
        }
      }

      const indexLocal = state.transacoes.findIndex(
        (t) => t.id === state.editingTransactionId,
      );
      if (indexLocal !== -1) {
        state.transacoes[indexLocal] = {
          ...state.transacoes[indexLocal],
          ...dadosParaAtualizar,
        };
      }

      await registrarUltimaAlteracao();
      return 1;
    }
  } catch (error) {
    console.error("Erro no motor de atualização:", error);
    // Avisa o usuário, em vez de deixar o formulário aberto sem resposta
    alert("Ocorreu um erro ao salvar as alterações. Tente novamente.");
    return false;
  }
}

export async function adicionarNovasTransacoes(dados) {
  if (!state.currentUser) return false;
  let transacoesParaAdicionar = [];
  const mesAnoBase =
    state.isQuickAddMode && state.currentFaturaDate
      ? getMesAnoChave(state.currentFaturaDate)
      : getMesAnoChave(state.currentDate);

  // --- LÓGICA DE SIMPLIFICAÇÃO: CÁLCULO DO DELTA PARA AJUSTE (BLINDADA CONTRA PROJEÇÕES FUTURAS) ---
  if (dados.tipo === "patrimonio" && dados.operacao === "ajuste") {
    // 1. Obtém o saldo real até a data civil do ajuste (ignora movimentações futuras agendadas)
    const dataAjusteCivil = dados.dataOperacao || "";
    const mesAnoAjuste = dados.mesAnoReferencia || mesAnoBase;
    const saldoNoApp = obterSaldoItemAteMes(
      dados.patrimonioId,
      mesAnoAjuste,
      dataAjusteCivil,
      true,
    );

    // 2. A diferença entre o que o usuário digitou e o saldo real presente na conta é o delta
    const delta = dados.valor - saldoNoApp;

    if (Math.abs(delta) < 0.01) {
      alert("O saldo informado é idêntico ao saldo atual do sistema.");
      return false;
    }

    // 3. Sobrescreve o valor original pelo Delta calculado
    dados.valor = delta;

    // 4. Personaliza o nome para auditoria no extrato
    dados.nomeBase = `Ajuste (Saldo Final: ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(saldoNoApp + delta)})`;
  }

  const orcamentoOriginal = state.orcamentos.find(
    (o) => o.id === dados.orcamentoId,
  );
  const nomeOrcamentoAlvo = orcamentoOriginal ? orcamentoOriginal.nome : null;

  // Orçamentos criados pela pavimentação preventiva das séries (gravados antes das transações)
  const escritasPavimentacao = [];

  if (dados.frequencia === "recorrente" || dados.frequencia === "parcelada") {
    const serieId = db.collection("users").doc().id;
    const totalMeses =
      dados.frequencia === "parcelada"
        ? dados.totalParcelas - dados.parcelaAtual + 1
        : 60;

    // Pavimentação Preventiva (como na edição de séries e no "Adiar parcela"): numa série ligada a orçamento,
    // cada mês da série ainda sem orçamentos recebe a cópia dos orçamentos do último mês anterior que os tenha
    let mapaMensalOrcamentos = {};
    if (nomeOrcamentoAlvo) {
      // state.orcamentos é mantido completo pela escuta do Firebase
      state.orcamentos.forEach((o) => {
        if (!o.mesAnoReferencia) return;
        if (!mapaMensalOrcamentos[o.mesAnoReferencia])
          mapaMensalOrcamentos[o.mesAnoReferencia] = [];
        mapaMensalOrcamentos[o.mesAnoReferencia].push(o);
      });

      for (let i = 0; i < totalMeses; i++) {
        const mesObj = parseDateString(mesAnoBase);
        mesObj.setMonth(mesObj.getMonth() + i);
        const mesReq = getMesAnoChave(mesObj);
        if (
          !mapaMensalOrcamentos[mesReq] ||
          mapaMensalOrcamentos[mesReq].length === 0
        ) {
          const mesBase = Object.keys(mapaMensalOrcamentos)
            .filter(
              (m) => m < mesReq && mapaMensalOrcamentos[m].length > 0,
            )
            .sort()
            .reverse()[0];
          if (mesBase) {
            mapaMensalOrcamentos[mesReq] = [];
            mapaMensalOrcamentos[mesBase].forEach((orcBase) => {
              const newRef = db
                .collection("users")
                .doc(state.currentUser.uid)
                .collection("orcamentos")
                .doc();
              const newData = { ...orcBase, mesAnoReferencia: mesReq };
              delete newData.id;
              escritasPavimentacao.push({ ref: newRef, data: newData });
              mapaMensalOrcamentos[mesReq].push({ ...newData, id: newRef.id });
            });
          }
        }
      }
    }

    for (let i = 0; i < totalMeses; i++) {
      const dataBaseOriginal =
        dados.dataEntrada || dados.dataVencimento || dados.dataOperacao;
      // Data civil da parcela: mantém o dia original, limitado ao último dia de cada mês (31/12 → 31/01 → 28/02 → 31/03)
      const dataBase = parseDateString(dataBaseOriginal);
      let dataParcelaStr = null;
      if (dataBase) {
        const ultimoDiaDoMes = new Date(
          dataBase.getFullYear(),
          dataBase.getMonth() + i + 1,
          0,
        ).getDate();
        const dataRef = new Date(
          dataBase.getFullYear(),
          dataBase.getMonth() + i,
          Math.min(dataBase.getDate(), ultimoDiaDoMes),
        );
        dataParcelaStr =
          dataRef.getFullYear() +
          "-" +
          String(dataRef.getMonth() + 1).padStart(2, "0") +
          "-" +
          String(dataRef.getDate()).padStart(2, "0");
      }
      // Mês de referência: parte de mesAnoBase (mês da fatura aberta no ➕ da fatura, ou mês da Home), sempre no dia 1
      let mesReferenciaObj = parseDateString(mesAnoBase);
      mesReferenciaObj.setMonth(mesReferenciaObj.getMonth() + i);
      const mesReferenciaChave = getMesAnoChave(mesReferenciaObj);

      const valorFinal =
        dados.frequencia === "parcelada" &&
        dados.tipoCadastroParcela === "valor_total"
          ? parseFloat((dados.valor / dados.totalParcelas).toFixed(2))
          : dados.valor;

      let orcamentoIdVinculo = null;
      if (nomeOrcamentoAlvo) {
        // Procura no mapa de memória, que inclui os orçamentos pavimentados acima
        const orcNoMes = (mapaMensalOrcamentos[mesReferenciaChave] || []).find(
          (o) => o.nome === nomeOrcamentoAlvo,
        );
        orcamentoIdVinculo = orcNoMes ? orcNoMes.id : null;
      }

      transacoesParaAdicionar.push({
        ...dados,
        serieId,
        paga: false,
        orcamentoId: orcamentoIdVinculo,
        valor: valorFinal,
        parcelaAtual:
          dados.frequencia === "parcelada" ? dados.parcelaAtual + i : null,
        mesAnoReferencia: mesReferenciaChave,
        dataVencimento: dados.dataVencimento ? dataParcelaStr : null,
        dataEntrada: dados.dataEntrada ? dataParcelaStr : null,
        dataOperacao: dados.dataOperacao ? dataParcelaStr : null,
        nome:
          dados.frequencia === "parcelada"
            ? `${dados.nomeBase} (${dados.parcelaAtual + i}/${dados.totalParcelas})`
            : dados.nomeBase,
      });
    }
  } else {
    const statusInicialPago =
      state.isQuickAddMode && dados.categoria === "ordinaria" ? true : false;
    transacoesParaAdicionar.push({
      ...dados,
      nome: dados.nomeBase,
      paga: statusInicialPago,
      serieId: null,
      mesAnoReferencia: mesAnoBase,
    });
  }

  const batch = db.batch();
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("transacoes");
  const trackerRef = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("votos_tracker");

  const agora = Date.now();
  transacoesParaAdicionar.forEach((t, index) => {
    const d = { ...t };
    delete d.nomeBase;
    d.criadoEm = agora + index;
    const newTransRef = ref.doc();
    batch.set(newTransRef, d);

    if (
      index === 0 &&
      d.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO
    ) {
      const ciclosAtivos = state.ciclosTracker
        .filter((c) => c.status === "ativo")
        .sort((a, b) => new Date(a.dataInicio) - new Date(b.dataInicio));
      const cicloAlvo =
        ciclosAtivos.length > 1 ? ciclosAtivos[1] : ciclosAtivos[0];
      if (cicloAlvo) {
        batch.set(trackerRef.doc(newTransRef.id), {
          transacaoId: newTransRef.id,
          cicloId: cicloAlvo.id,
        });
      }
    }
  });

  try {
    // Grava primeiro os orçamentos pavimentados, em partes, para não ultrapassar o limite de uma gravação em lote
    for (let i = 0; i < escritasPavimentacao.length; i += 400) {
      const batchPavimentacao = db.batch();
      escritasPavimentacao
        .slice(i, i + 400)
        .forEach(({ ref, data }) => batchPavimentacao.set(ref, data));
      await batchPavimentacao.commit();
    }
    await batch.commit();
    await registrarUltimaAlteracao();
    return transacoesParaAdicionar.length;
  } catch (e) {
    console.error("Erro ao salvar:", e);
    // Avisa o usuário, em vez de deixar o formulário aberto sem resposta
    alert("Ocorreu um erro ao salvar. A transação não foi gravada; tente novamente.");
    return false;
  }
}

export function popularSeletoresFixos() {
  if (!elements.cartaoDespesa || !elements.orcamentoVinculado) return;

  // BLINDAGEM CONTRA SNAPSHOTS: Memoriza a escolha atual do usuário antes de repopular o HTML
  const cartaoSelecionado = elements.cartaoDespesa.value || "";
  const orcamentoSelecionado = elements.orcamentoVinculado.value || "";

  // Cartões
  // Se estivermos editando, precisamos incluir o cartão da transação mesmo que ele esteja "deletado" (Soft Delete)
  // para que o nome apareça corretamente no seletor.
  let hCartoes = '<option value="">-- Selecione --</option>';
  state.cartoes
    .filter(
      (c) =>
        !c.deletado ||
        (state.isEditMode &&
          state.editingTransactionId &&
          state.transacoes.find((t) => t.id === state.editingTransactionId)
            ?.cartaoId === c.id),
    )
    .forEach((c) => (hCartoes += `<option value="${c.id}">${c.nome}</option>`));
  hCartoes += '<option value="novo_cartao">Cadastrar novo...</option>';
  elements.cartaoDespesa.innerHTML = hCartoes;

  // Restaura a seleção do cartão caso o usuário já tenha escolhido
  if (cartaoSelecionado) {
    elements.cartaoDespesa.value = cartaoSelecionado;
  }

  // Orçamentos
  // Obtemos o mês do lançamento para filtrar a lista: o da compra em edição, o da fatura aberta (➕ da fatura) ou o da Home
  const transacaoEmEdicao =
    state.isEditMode && state.editingTransactionId
      ? state.transacoes.find((t) => t.id === state.editingTransactionId)
      : null;
  const mesAnoAtualVisivel = transacaoEmEdicao?.mesAnoReferencia
    ? transacaoEmEdicao.mesAnoReferencia
    : state.isQuickAddMode && state.currentFaturaDate
      ? getMesAnoChave(state.currentFaturaDate)
      : getMesAnoChave(state.currentDate);

  // Filtramos apenas os orçamentos que pertencem a este mês e que não são os fixos
  let hOrc = '<option value="">Nenhum (Outros Gastos)</option>';
  state.orcamentos
    .filter(
      (o) =>
        o.mesAnoReferencia === mesAnoAtualVisivel &&
        !o.isFixed &&
        !o.isFixedOrdinary,
    )
    .forEach((o) => (hOrc += `<option value="${o.id}">${o.nome}</option>`));

  elements.orcamentoVinculado.innerHTML = hOrc;

  // Restaura o orçamento selecionado caso o usuário já tenha escolhido (impede o reset fantasma para "Nenhum")
  if (orcamentoSelecionado) {
    elements.orcamentoVinculado.value = orcamentoSelecionado;
  }

  // Pessoas (Para Despesas de Terceiros)
  atualizarSelectPessoas();

  // Patrimônio (Fase 2: Conectar itens à transação)
  popularSelectTransacaoPatrimonio();
}

export function atualizarSelectPessoas(idParaSelecionar = null) {
  // BLINDAGEM CONTRA SNAPSHOTS: memoriza a pessoa escolhida antes de repopular o HTML
  const pessoaSelecionada = elements.pessoaSelect.value || "";

  let h = '<option value="">-- Selecione a Pessoa --</option>';
  state.pessoas.forEach(
    (p) => (h += `<option value="${p.id}">${p.nome}</option>`),
  );
  h += '<option value="cadastrar_nova">Cadastrar nova...</option>';
  elements.pessoaSelect.innerHTML = h;
  if (idParaSelecionar) elements.pessoaSelect.value = idParaSelecionar;
  else if (pessoaSelecionada) elements.pessoaSelect.value = pessoaSelecionada;
}

export function abrirModalDespesaCartaoRapida(
  cartaoId,
  cartaoNome,
  callbackAbrirModal,
) {
  state.isEditMode = false;
  state.editingTransactionId = null;

  // Limpa o modal para o estado inicial
  resetModalNovaTransacao();

  // Ativa o modo rápido após o reset
  state.isQuickAddMode = true;

  // NOVO: Popula as listas de cartões e orçamentos antes de definir os valores
  popularSeletoresFixos();

  elements.modalHeaderNovaTransacao.textContent = `Nova Despesa: ${cartaoNome}`;

  // Define os valores fixos do fluxo rápido
  elements.tipoTransacaoSelect.value = "despesa";
  elements.tipoTransacaoSelect.disabled = true;

  elements.categoriaDespesa.value = "cartao_credito";
  elements.categoriaDespesa.disabled = true;

  elements.cartaoDespesa.value = cartaoId;
  elements.cartaoDespesa.disabled = true;

  // Atualiza quais blocos devem aparecer na cascata
  atualizarVisibilidadeFormulario();

  elements.nomeTransacaoInput.focus();
  callbackAbrirModal(elements.modalNovaTransacao, null, "transacao");
}

export async function adiarParcelaEmSerie(
  id,
  serieId,
  mesAnoInicio,
  callbackFecharModal,
) {
  if (!confirm("Adiar esta parcela e as futuras em um mês?")) return;
  try {
    const snap = await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .where("serieId", "==", serieId)
      .where("mesAnoReferencia", ">=", mesAnoInicio)
      .get();
    const batch = db.batch();

    // O gasto acompanha a parcela: cada uma passa ao orçamento de mesmo nome do novo mês
    // Mapa de memória dos orçamentos por mês (state.orcamentos é mantido completo pela escuta do Firebase)
    let mapaMensalOrcamentos = {};
    state.orcamentos.forEach((o) => {
      if (!o.mesAnoReferencia) return;
      if (!mapaMensalOrcamentos[o.mesAnoReferencia])
        mapaMensalOrcamentos[o.mesAnoReferencia] = [];
      mapaMensalOrcamentos[o.mesAnoReferencia].push(o);
    });

    const parcelasAdiadas = snap.docs.map((doc) => {
      const tDoc = doc.data();
      let d = parseDateString(tDoc.mesAnoReferencia);
      d.setMonth(d.getMonth() + 1);
      const orcamentoAtual = tDoc.orcamentoId
        ? state.orcamentos.find((o) => o.id === tDoc.orcamentoId)
        : null;
      return {
        doc,
        novoMes: getMesAnoChave(d),
        nomeOrcamento: orcamentoAtual ? orcamentoAtual.nome : null,
      };
    });

    // Pavimentação Preventiva (como na edição de séries): o mês que recebe uma parcela ligada a orçamento
    // e ainda não tem orçamentos recebe a cópia dos orçamentos do último mês anterior que os tenha
    const mesesQuePrecisamDeOrcamento = [
      ...new Set(
        parcelasAdiadas.filter((p) => p.nomeOrcamento).map((p) => p.novoMes),
      ),
    ].sort();

    for (const mesReq of mesesQuePrecisamDeOrcamento) {
      if (
        !mapaMensalOrcamentos[mesReq] ||
        mapaMensalOrcamentos[mesReq].length === 0
      ) {
        const mesesDisponiveis = Object.keys(mapaMensalOrcamentos)
          .filter((m) => m < mesReq && mapaMensalOrcamentos[m].length > 0)
          .sort()
          .reverse();
        const mesBase = mesesDisponiveis[0];

        if (mesBase) {
          mapaMensalOrcamentos[mesReq] = [];
          mapaMensalOrcamentos[mesBase].forEach((orcBase) => {
            const newRef = db
              .collection("users")
              .doc(state.currentUser.uid)
              .collection("orcamentos")
              .doc();
            const newData = { ...orcBase, mesAnoReferencia: mesReq };
            delete newData.id;
            batch.set(newRef, newData);
            mapaMensalOrcamentos[mesReq].push({ ...newData, id: newRef.id });
          });
        }
      }
    }

    const atualizacoesLocais = [];
    parcelasAdiadas.forEach(({ doc, novoMes, nomeOrcamento }) => {
      const updates = { mesAnoReferencia: novoMes };
      if (nomeOrcamento) {
        const alvo = (mapaMensalOrcamentos[novoMes] || []).find(
          (o) => o.nome === nomeOrcamento,
        );
        // Sem orçamento de mesmo nome no novo mês, a parcela cai em "Outros Gastos"
        updates.orcamentoId = alvo ? alvo.id : null;
      }
      batch.update(doc.ref, updates);
      atualizacoesLocais.push({ doc, updates });
    });

    await batch.commit();

    // Atualização reativa imediata da memória local (como na edição de séries), para a tela refletir o adiamento sem F5
    atualizacoesLocais.forEach(({ doc, updates }) => {
      const indexLocal = state.transacoes.findIndex((t) => t.id === doc.id);
      if (indexLocal !== -1) {
        state.transacoes[indexLocal] = {
          ...state.transacoes[indexLocal],
          ...updates,
        };
      } else {
        // Parcela de um mês ainda não carregado que pode ter vindo para um mês já carregado
        state.transacoes.push({ ...doc.data(), ...updates, id: doc.id });
      }
    });

    await registrarUltimaAlteracao();
    callbackFecharModal(elements.modalDetalhesFaturaCartao);
    return true;
  } catch (e) {
    console.error(e);
  }
}

export async function excluirTransacaoUnica(
  transacaoId,
  isInModal = false,
  callbackPopularFatura,
) {
  try {
    await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .doc(transacaoId)
      .delete();

    // NOVO: Remove o item da memória local IMEDIATAMENTE
    state.transacoes = state.transacoes.filter((t) => t.id !== transacaoId);

    await registrarUltimaAlteracao();

    // Se estivermos dentro de um modal (como o da fatura), manda atualizar a lista do modal
    if (isInModal) {
      const cId = elements.faturaCartaoNomeTitulo.dataset.cartaoId;
      const mAno = elements.faturaCartaoNomeTitulo.dataset.mesAno;
      if (cId && mAno) {
        callbackPopularFatura(cId, mAno);
      }
    }
  } catch (e) {
    console.error(e);
  }
}

export async function atualizarStatusPago(
  transacaoId,
  novoStatus,
  callbackResumo,
) {
  try {
    await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .doc(transacaoId)
      .update({ paga: novoStatus });
    await registrarUltimaAlteracao();
    const t = state.transacoes.find((x) => x.id === transacaoId);
    if (t) t.paga = novoStatus;
    callbackResumo();
  } catch (e) {
    console.error(e);
  }
}

/**
 * Atalho rápido para abrir o modal padrão de transação já configurado para Despesa Ordinária
 */
export function abrirModalDespesaOrdinariaRapida(callbackAbrirModal) {
  // 1. Garante que estamos no modo de criação e não de terceiros
  state.isEditMode = false;
  state.editingTransactionId = null;
  state.isModoTerceiros = false;

  // 2. Reseta o modal para o estado limpo original
  resetModalNovaTransacao();

  // 3. Ativa o sinalizador de adição rápida (para que a despesa nasça "Paga")
  state.isQuickAddMode = true;

  // 4. Preenche os campos de atalho e bloqueia campos fixos para evitar erros
  elements.tipoTransacaoSelect.value = "despesa";
  elements.tipoTransacaoSelect.disabled = true;

  elements.categoriaDespesa.value = "ordinaria";
  elements.categoriaDespesa.disabled = true;

  if (elements.frequenciaDespesaOrd) {
    elements.frequenciaDespesaOrd.value = "unica";
    elements.frequenciaDespesaOrd.disabled = true;
  }

  // 4. ESSENCIAL: Dispara manualmente a atualização da visibilidade (cascata)
  // Isso garante que os campos de Valor, Data e o botão Salvar apareçam corretamente
  atualizarVisibilidadeFormulario();

  // 5. Mantém o título padrão para confirmar que é o mesmo modal, mas com um sufixo de ajuda
  elements.modalHeaderNovaTransacao.textContent = "Nova Transação (Pix/Débito)";

  // 6. Abre o modal usando o motor oficial do ui.js
  callbackAbrirModal(elements.modalNovaTransacao, null, "transacao");

  // 7. Coloca o foco no nome para agilizar a digitação
  setTimeout(() => elements.nomeTransacaoInput.focus(), 100);
}

/**
 * Popula o seletor de itens de patrimônio filtrado pela Natureza (Ativo/Passivo)
 */
export function popularSelectTransacaoPatrimonio() {
  if (
    !elements.selectTransacaoPatrimonioSub ||
    !elements.naturezaPatrimonioSelect
  )
    return;

  // BLINDAGEM: Memoriza o item que já estava selecionado
  const itemSelecionado = elements.selectTransacaoPatrimonioSub.value || "";

  const naturezaAlvo = elements.naturezaPatrimonioSelect.value; // 'ativo' ou 'passivo'
  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const subcategorias = state.patrimonioSubcategorias || [];
  const categorias = (state.patrimonioCategorias || []).filter(
    (c) => c.tipo === naturezaAlvo,
  );

  let h = '<option value="">-- Selecione o Item --</option>';

  if (categorias.length === 0) {
    h = `<option value="">Cadastre categorias de ${naturezaAlvo === "ativo" ? "Ativos" : "Redução"} primeiro</option>`;
  } else {
    categorias
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .forEach((cat) => {
        // Filtra contas: não exibe contas encerradas para novos lançamentos
        const itensFilhos = subcategorias.filter(
          (s) =>
            s.categoriaId === cat.id &&
            (!s.deletado ||
              !s.mesAnoExclusao ||
              mesAnoAtual < s.mesAnoExclusao),
        );
        if (itensFilhos.length > 0) {
          h += `<optgroup label="${cat.nome.toUpperCase()}">`;
          itensFilhos
            .sort((a, b) => a.nome.localeCompare(b.nome))
            .forEach((sub) => {
              h += `<option value="${sub.id}">${sub.nome}</option>`;
            });
          h += `</optgroup>`;
        }
      });
  }

  elements.selectTransacaoPatrimonioSub.innerHTML = h;

  // Restaura o item selecionado
  if (itemSelecionado) {
    elements.selectTransacaoPatrimonioSub.value = itemSelecionado;
  }
}

/**
 * Exibe o saldo atual do item selecionado no modal de transação para facilitar Resgates.
 */
export function exibirSaldoItemNoModal() {
  const subId = elements.selectTransacaoPatrimonioSub.value;
  const operacao = elements.operacaoPatrimonioSelect.value;

  // Remove aviso anterior se existir
  const avisoAntigo = document.getElementById("infoSaldoPatrimonioModal");
  if (avisoAntigo) avisoAntigo.remove();

  if (
    !subId ||
    (operacao !== "resgate" &&
      operacao !== "ajuste" &&
      operacao !== "amortizacao")
  )
    return;

  const sub = state.patrimonioSubcategorias.find((s) => s.id === subId);
  if (!sub) return;

  // Cálculo de Saldo (Reutilizando a lógica do patrimony.js localmente)
  // CORREÇÃO: Agora inclui a operação de amortização para deduzir do saldo do estoque
  let saldo = Number(sub.saldoInicial) || 0;
  const historico = (state.transacoes || []).filter(
    (t) => t.patrimonioId === subId,
  );
  historico.forEach((t) => {
    const v = Number(t.valor) || 0;
    if (t.operacao === "aporte") saldo += v;
    else if (t.operacao === "resgate") saldo -= v;
    else if (t.operacao === "ajuste") saldo += v;
    else if (t.operacao === "amortizacao") saldo -= v;
  });

  // Injeta o aviso no modal
  const infoHTML = `
    <div id="infoSaldoPatrimonioModal" class="form-note-injected" style="background:#e1f5fe; padding:8px; border-radius:4px; margin-top:5px; border-left:4px solid #3498db; cursor:pointer;" title="Clique para preencher o valor total">
      <small style="color:#2c3e50; font-weight:bold; display:block;">Saldo Atual neste Item: ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(saldo)}</small>
      <small style="color:#2980b9;">(Dica: Clique aqui para preencher o valor total no campo abaixo)</small>
    </div>
  `;

  elements.selectTransacaoPatrimonioSub.insertAdjacentHTML(
    "afterend",
    infoHTML,
  );

  // Atalho para preenchimento automático
  document
    .getElementById("infoSaldoPatrimonioModal")
    .addEventListener("click", () => {
      if (elements.valorPatrimonio) {
        elements.valorPatrimonio.value = saldo.toFixed(2);
      }
    });
}

/**
 * Abre o modal de transação já configurado para uma operação de patrimônio vinda da árvore.
 */
export function abrirModalPatrimonioRapido(
  subId,
  operacao,
  callbackAbrirModal,
) {
  const item = state.patrimonioSubcategorias.find((s) => s.id === subId);
  if (!item) return;

  // 1. Limpa o modal para o estado inicial
  resetModalNovaTransacao();

  // 2. Troca o Label para o contexto de Patrimônio
  const labelTipo = document.getElementById("labelTipoTransacao");
  if (labelTipo) labelTipo.textContent = "Operação Patrimonial:";

  // 3. Configura como Patrimônio e bloqueia alteração do tipo
  elements.tipoTransacaoSelect.value = "patrimonio";
  elements.tipoTransacaoSelect.disabled = true;

  // 4. ESSENCIAL: Identifica a natureza e popula o seletor ANTES de selecionar o item
  const cat = state.patrimonioCategorias.find((c) => c.id === item.categoriaId);
  if (elements.naturezaPatrimonioSelect && cat) {
    elements.naturezaPatrimonioSelect.value = cat.tipo;
    elements.naturezaPatrimonioSelect.disabled = true;

    // Força a repopulação da lista de itens baseada na natureza detectada
    popularSelectTransacaoPatrimonio();
  }

  // 5. Define Operação e Item (Conta) e BLOQUEIA
  elements.operacaoPatrimonioSelect.value = operacao;
  elements.operacaoPatrimonioSelect.disabled = true;

  elements.selectTransacaoPatrimonioSub.value = subId;
  elements.selectTransacaoPatrimonioSub.disabled = true;

  // 6. Se for Amortização, prepara o nome padrão
  if (operacao === "amortizacao") {
    elements.nomeAmortizacaoInput.value = `Amortização: ${item.nome}`;
  }

  // 7. Sincroniza a visibilidade e exibe saldo
  atualizarVisibilidadeFormulario();
  exibirSaldoItemNoModal();

  // 8. Ajusta o título do Modal
  const labelsOp = {
    aporte: "Aporte",
    resgate: "Resgate",
    ajuste: "Ajuste",
    amortizacao: "Amortização",
  };
  elements.modalHeaderNovaTransacao.textContent = `${labelsOp[operacao]}: ${item.nome}`;

  // 9. Abre o modal
  callbackAbrirModal(elements.modalNovaTransacao, null, "transacao");

  // 10. Foco direto no campo de valor para agilizar
  setTimeout(() => {
    if (elements.valorPatrimonio) elements.valorPatrimonio.focus();
  }, 200);
}
