import { state } from "./state.js";
import { CONSTS } from "./constants.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  valorPrivado,
  registrarUltimaAlteracao,
  getMesAnoChave,
  arredondarCentavos,
} from "./utils.js";

/**
 * Calcula o saldo real de um item considerando o histórico até um determinado mês.
 * Suporta corte por data civil (Saldo Real até hoje vs. Saldo Projetado).
 */
export function obterSaldoItemAteMes(
  subId,
  mesAnoCorte = "9999-12",
  dataCorteCivil = null,
  apenasReal = false,
) {
  const sub = state.patrimonioSubcategorias.find((s) => s.id === subId);
  if (!sub) return 0;

  // LÓGICA DE MÁQUINA DO TEMPO:
  // Se o mês visualizado for anterior ao mês de criação, o saldo é ZERO.
  if (sub.mesAnoCriacao && mesAnoCorte < sub.mesAnoCriacao) {
    return 0;
  }

  let saldo = Number(sub.saldoInicial) || 0;

  // Filtra transações vinculadas a este item até o mês de corte
  const historico = (state.transacoes || []).filter((t) => {
    if (t.patrimonioId !== subId || t.tipo !== "patrimonio") return false;
    if (t.mesAnoReferencia > mesAnoCorte) return false;

    // Se solicitado estritamente o Saldo Real, ignora operações posteriores à data civil informada
    if (apenasReal && dataCorteCivil) {
      const dataOp = t.dataOperacao || "";
      if (dataOp && dataOp > dataCorteCivil) return false;
    }
    return true;
  });

  historico.forEach((t) => {
    const v = Number(t.valor) || 0;
    if (t.operacao === "aporte") saldo += v;
    else if (t.operacao === "resgate") saldo -= v;
    else if (t.operacao === "ajuste") saldo += v;
    else if (t.operacao === "amortizacao") saldo -= v;
  });
  return saldo;
}

/**
 * Indica se a conta aparece no mês (formato "YYYY-MM"): a partir do mês de criação e até o mês do encerramento (Soft Delete de patrimônio).
 * Mesmo filtro da árvore da Home. Usado pelo PDF (Posição Acumulada) e pela TCP.
 */
export function contaVisivelNoMes(s, mes) {
  return (
    (!s.mesAnoCriacao || s.mesAnoCriacao <= mes) &&
    (!s.deletado || !s.mesAnoExclusao || mes <= s.mesAnoExclusao)
  );
}

/**
 * Saldo Real da conta no mês, com a mesma regra da árvore em modo Saldo Real:
 * meses passados usam o mês inteiro; o mês atual e os futuros, só as operações com data até hoje (sem as agendadas).
 */
export function obterSaldoRealItemNoMes(subId, mesAno) {
  const hoje = new Date();
  const mesAnoHoje = getMesAnoChave(hoje);
  if (mesAno < mesAnoHoje) {
    return obterSaldoItemAteMes(subId, mesAno, null, false);
  }
  const dataHojeStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  return obterSaldoItemAteMes(subId, mesAno, dataHojeStr, true);
}

/**
 * TCP (Taxa de crescimento patrimonial no ciclo), restrita às contas de Formação de Ativos, em Saldo Real.
 * S final: contas de ativos visíveis no mês consultado; S inicial: as visíveis no mês anterior, com o fechamento daquele mês.
 * Fonte única da TCP do PDF (export.js) e da tela de Relatórios (reports.js).
 */
export function calcularCrescimentoPatrimonial(mesAno) {
  const [ano, mes] = mesAno.split("-").map(Number);
  // Proteção de dia 1 contra o month overflow
  const mesAnoAnterior = getMesAnoChave(new Date(ano, mes - 2, 1));

  const idsCategoriasAtivos = (state.patrimonioCategorias || [])
    .filter(
      (cat) =>
        cat.tipo === CONSTS.SUBTIPO_PATRIMONIO.ATIVO || cat.tipo === "ativo",
    )
    .map((cat) => cat.id);

  let saldoInicial = 0;
  let saldoFinal = 0;
  (state.patrimonioSubcategorias || [])
    .filter((sub) => idsCategoriasAtivos.includes(sub.categoriaId))
    .forEach((sub) => {
      if (contaVisivelNoMes(sub, mesAno)) {
        saldoFinal += obterSaldoRealItemNoMes(sub.id, mesAno);
      }
      if (contaVisivelNoMes(sub, mesAnoAnterior)) {
        saldoInicial += obterSaldoRealItemNoMes(sub.id, mesAnoAnterior);
      }
    });

  const delta = saldoFinal - saldoInicial;
  const percentual =
    saldoInicial > 0
      ? (delta / saldoInicial) * 100
      : saldoFinal > 0
        ? 100
        : 0;

  return { saldoInicial, saldoFinal, percentual };
}

/**
 * Detalhamento do crescimento patrimonial do mês por conta (somente Formação de Ativos, em Saldo Real),
 * para o modal aberto pela linha "Crescimento patrimonial" dos Relatórios.
 * Usa os mesmos critérios de calcularCrescimentoPatrimonial (contaVisivelNoMes e obterSaldoRealItemNoMes),
 * por isso a soma das contas é igual ao S inicial e ao S final da TCP.
 * Acréscimo de cada conta = fechamento do mês − fechamento do mês anterior; a composição separa
 * aportes, resgates, ajustes e amortizações do mês, o saldo inicial de conta aberta no mês, o saldo
 * de conta encerrada no mês anterior e, se sobrar diferença, "outros efeitos" (operações agendadas).
 */
export function detalharCrescimentoPatrimonial(mesAno) {
  const [ano, mes] = mesAno.split("-").map(Number);
  // Proteção de dia 1 contra o month overflow
  const mesAnoAnterior = getMesAnoChave(new Date(ano, mes - 2, 1));

  // Mesma regra de obterSaldoRealItemNoMes: no mês atual e nos futuros, só operações com data até hoje
  const hoje = new Date();
  const usaCorteReal = mesAno >= getMesAnoChave(hoje);
  const dataHojeStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;

  const idsCategoriasAtivos = (state.patrimonioCategorias || [])
    .filter(
      (cat) =>
        cat.tipo === CONSTS.SUBTIPO_PATRIMONIO.ATIVO || cat.tipo === "ativo",
    )
    .map((cat) => cat.id);

  let saldoInicial = 0;
  let saldoFinal = 0;
  let contasSemMovimento = 0;
  const contas = [];

  (state.patrimonioSubcategorias || [])
    .filter((sub) => idsCategoriasAtivos.includes(sub.categoriaId))
    .forEach((sub) => {
      const visivelFim = contaVisivelNoMes(sub, mesAno);
      const visivelInicio = contaVisivelNoMes(sub, mesAnoAnterior);
      if (!visivelFim && !visivelInicio) return;

      const abertura = visivelInicio
        ? obterSaldoRealItemNoMes(sub.id, mesAnoAnterior)
        : 0;
      const fechamento = visivelFim
        ? obterSaldoRealItemNoMes(sub.id, mesAno)
        : 0;
      saldoInicial += abertura;
      saldoFinal += fechamento;
      const acrescimo = arredondarCentavos(fechamento - abertura);

      let aportes = 0;
      let resgates = 0;
      let ajustes = 0;
      let amortizacoes = 0;
      let qtdOperacoes = 0;
      let saldoInicialConta = 0;
      let saidaEncerramento = 0;

      if (visivelFim) {
        (state.transacoes || [])
          .filter((t) => {
            if (t.patrimonioId !== sub.id || t.tipo !== "patrimonio")
              return false;
            if (t.mesAnoReferencia !== mesAno) return false;
            const dataOp = t.dataOperacao || "";
            if (usaCorteReal && dataOp && dataOp > dataHojeStr) return false;
            return true;
          })
          .forEach((t) => {
            const v = Number(t.valor) || 0;
            qtdOperacoes++;
            if (t.operacao === "aporte") aportes += v;
            else if (t.operacao === "resgate") resgates += v;
            else if (t.operacao === "ajuste") ajustes += v;
            else if (t.operacao === "amortizacao") amortizacoes += v;
          });
        // Conta aberta no mês: o saldo inicial entra no fechamento sem ter estado na abertura
        if (!visivelInicio) saldoInicialConta = Number(sub.saldoInicial) || 0;
      } else {
        // Conta encerrada no mês anterior: o saldo que tinha sai do patrimônio
        saidaEncerramento = abertura;
      }

      const explicado =
        aportes -
        resgates +
        ajustes -
        amortizacoes +
        saldoInicialConta -
        saidaEncerramento;
      const outrosEfeitos = arredondarCentavos(acrescimo - explicado);

      // Contas sem nenhuma movimentação ficam fora da lista (só contadas)
      if (
        qtdOperacoes === 0 &&
        acrescimo === 0 &&
        arredondarCentavos(saldoInicialConta) === 0
      ) {
        if (visivelFim) contasSemMovimento++;
        return;
      }

      contas.push({
        id: sub.id,
        nome: sub.nome,
        encerrada: !visivelFim,
        acrescimo,
        aportes: arredondarCentavos(aportes),
        resgates: arredondarCentavos(resgates),
        ajustes: arredondarCentavos(ajustes),
        amortizacoes: arredondarCentavos(amortizacoes),
        saldoInicialConta: arredondarCentavos(saldoInicialConta),
        saidaEncerramento: arredondarCentavos(saidaEncerramento),
        outrosEfeitos,
      });
    });

  contas.sort((a, b) => b.acrescimo - a.acrescimo);

  return {
    saldoInicial: arredondarCentavos(saldoInicial),
    saldoFinal: arredondarCentavos(saldoFinal),
    acrescimoTotal: arredondarCentavos(saldoFinal - saldoInicial),
    usaCorteReal,
    contas,
    contasSemMovimento,
  };
}

/**
 * Renderiza a árvore hierárquica do Patrimônio.
 * Gerencia a alternância entre Saldo Real (Hoje) e Saldo Projetado.
 */
export function renderizarListaPatrimonioHierarquica(
  targetUl, // Árvore da Home (o antigo modal de patrimônio foi removido)
  isHome = false,
) {
  if (!targetUl) return;
  targetUl.innerHTML = "";

  const categorias = state.patrimonioCategorias || [];
  const subcategorias = state.patrimonioSubcategorias || [];

  const mesAnoReferencia = getMesAnoChave(state.currentDate);
  const mesAnoHoje = getMesAnoChave(new Date());

  // Data civil de hoje no formato YYYY-MM-DD
  const hoje = new Date();
  const dataHojeStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;

  const ehMesPassado = mesAnoReferencia < mesAnoHoje;
  const ehProjetado = !ehMesPassado && state.patrimonioVisaoProjetada === true;

  // Atualiza o visual, tooltip e comportamento da pílula interativa na Home
  if (elements.btnToggleVisaoPatrimonio) {
    if (ehMesPassado) {
      elements.btnToggleVisaoPatrimonio.disabled = true;
      elements.btnToggleVisaoPatrimonio.style.opacity = "0.7";
      elements.btnToggleVisaoPatrimonio.style.cursor = "not-allowed";
      elements.btnToggleVisaoPatrimonio.style.backgroundColor = "#e2e8f0";
      elements.btnToggleVisaoPatrimonio.style.color = "#718096";
      elements.btnToggleVisaoPatrimonio.style.borderColor = "#cbd5e0";
      elements.btnToggleVisaoPatrimonio.textContent = "Consolidado";
      elements.btnToggleVisaoPatrimonio.title =
        "Histórico fechado e consolidado (indisponível para alternância em meses passados).";
    } else {
      elements.btnToggleVisaoPatrimonio.disabled = false;
      elements.btnToggleVisaoPatrimonio.style.opacity = "1";
      elements.btnToggleVisaoPatrimonio.style.cursor = "pointer";

      if (ehProjetado) {
        elements.btnToggleVisaoPatrimonio.style.backgroundColor = "#2c3e50";
        elements.btnToggleVisaoPatrimonio.style.color = "#ffffff";
        elements.btnToggleVisaoPatrimonio.style.borderColor = "#2c3e50";
        elements.btnToggleVisaoPatrimonio.textContent = "🔮 Saldo Projetado";
        elements.btnToggleVisaoPatrimonio.title =
          "Modo Saldo Projetado ativo (inclui operações futuras). Clique para alternar para o Saldo Real de hoje.";
      } else {
        elements.btnToggleVisaoPatrimonio.style.backgroundColor = "#e8f4fd";
        elements.btnToggleVisaoPatrimonio.style.color = "#2980b9";
        elements.btnToggleVisaoPatrimonio.style.borderColor = "#bce0fd";
        elements.btnToggleVisaoPatrimonio.textContent = "🏦 Saldo Real";
        elements.btnToggleVisaoPatrimonio.title =
          "Modo Saldo Real ativo (apenas o que está no banco hoje). Clique para alternar para o Saldo Projetado.";
      }
    }
  }

  // Função auxiliar de saldo da árvore respeitando o modo ativo
  const calcularSaldoItemArvore = (subId) => {
    if (ehMesPassado) {
      return obterSaldoItemAteMes(subId, mesAnoReferencia, null, false);
    }
    if (ehProjetado) {
      // Projeção: soma operações planejadas até o mês consultado
      return obterSaldoItemAteMes(subId, mesAnoReferencia, null, false);
    }
    // Saldo Real (Padrão): apenas o que já ocorreu até hoje
    return obterSaldoItemAteMes(subId, mesAnoReferencia, dataHojeStr, true);
  };

  if (categorias.length === 0) {
    targetUl.innerHTML =
      '<li style="padding: 20px; text-align: center; color: #7f8c8d;">Nenhuma categoria cadastrada.</li>';
  } else {
    const listaAtivos = categorias
      .filter((c) => c.tipo === "ativo")
      .sort(
        (a, b) =>
          (a.posicao || 0) - (b.posicao || 0) || a.nome.localeCompare(b.nome),
      );

    const listaAmortizacao = categorias
      .filter((c) => c.tipo === "passivo")
      .sort(
        (a, b) =>
          (a.posicao || 0) - (b.posicao || 0) || a.nome.localeCompare(b.nome),
      );

    const renderizarSecao = (listaDeCategorias, tituloSecao, corDestaque) => {
      if (listaDeCategorias.length === 0) return;
      let totalSecao = 0;
      const secaoFragmento = document.createDocumentFragment();

      listaDeCategorias.forEach((cat) => {
        // FILTRAGEM: Mostra se criado no mês ou antes E não excluído em meses anteriores
        const filhos = subcategorias.filter(
          (sub) =>
            sub.categoriaId === cat.id &&
            (!sub.mesAnoCriacao || sub.mesAnoCriacao <= mesAnoReferencia) &&
            (!sub.deletado ||
              !sub.mesAnoExclusao ||
              mesAnoReferencia <= sub.mesAnoExclusao),
        );

        let totalCategoria = 0;
        const containerItens = [];

        filhos
          .sort(
            (a, b) =>
              calcularSaldoItemArvore(b.id) - calcularSaldoItemArvore(a.id),
          )
          .forEach((sub) => {
            const saldoReal = calcularSaldoItemArvore(sub.id);
            totalCategoria += saldoReal;
            totalSecao += saldoReal;

            // Se a conta foi encerrada exatamente neste mês de referência
            const ehEncerradaNesteMes =
              sub.deletado && sub.mesAnoExclusao === mesAnoReferencia;

            const tagEncerrada = ehEncerradaNesteMes
              ? '<span class="status-excluido" style="background: #95a5a6; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.75em; margin-left: 6px; font-weight: normal; vertical-align: middle;">Encerrada</span>'
              : "";

            // Se estiver encerrada neste mês, não exibe botões operacionais nem botões de edição/exclusão
            const botoesOperacionais =
              isHome && !ehEncerradaNesteMes
                ? `
            <div class="patrimonio-op-group">
              <button class="btn-pat-op" data-id="${sub.id}" data-op="aporte" title="Aporte (+)" style="color:#27ae60;">⊕</button>
              <button class="btn-pat-op" data-id="${sub.id}" data-op="resgate" title="Resgate (-)" style="color:#e74c3c;">⊖</button>
              <button class="btn-pat-op" data-id="${sub.id}" data-op="ajuste" title="Ajuste de Valor (≈)" style="color:#3498db;">≈</button>
              <button class="btn-pat-op" data-id="${sub.id}" data-op="amortizacao" title="Amortização (↓)" style="color:#008080;">↓</button>
            </div>`
                : "";

            const botoesAcaoItem = !ehEncerradaNesteMes
              ? `
              <div class="transaction-actions">
                <button class="btn-edit-pat-sub" data-id="${sub.id}" title="Editar Item">✎</button>
                <button class="btn-delete-pat-sub" data-id="${sub.id}" title="Encerrar Item">✖</button>
              </div>`
              : "";

            containerItens.push(`
            <li class="patrimonio-item-row" style="${ehEncerradaNesteMes ? "background-color: #f8f9fa; opacity: 0.8;" : ""}">
              <div class="patrimonio-info" data-id="${sub.id}">
                <span class="patrimonio-item-nome">${sub.nome}${tagEncerrada}</span>
                <span class="patrimonio-item-valor">${valorPrivado(saldoReal)}</span>
              </div>
              <div class="patrimonio-item-actions-wrapper">
                ${botoesOperacionais}
                ${botoesAcaoItem}
              </div>
            </li>`);
          });

        const liCat = document.createElement("li");
        liCat.className = "patrimonio-category-row";

        liCat.innerHTML = `
          <div class="patrimonio-category-info">
            <span class="patrimonio-category-nome">📂 ${cat.nome}</span> 
            <span class="patrimonio-category-valor">${valorPrivado(totalCategoria)}</span>
          </div>
          <div class="transaction-actions">
            <button class="btn-move-pat-cat" data-id="${cat.id}" data-dir="up" title="Mover para cima">▲</button>
            <button class="btn-move-pat-cat" data-id="${cat.id}" data-dir="down" title="Mover para baixo">▼</button>
            <button class="btn-edit-pat-cat" data-id="${cat.id}" title="Editar Categoria">✎</button>
            <button class="btn-delete-pat-cat" data-id="${cat.id}" title="Excluir Categoria">✖</button>
          </div>`;

        secaoFragmento.appendChild(liCat);
        const divFilhos = document.createElement("div");
        divFilhos.innerHTML =
          containerItens.length > 0
            ? containerItens.join("")
            : '<li style="padding: 8px 15px 8px 40px; font-size: 0.85em; color: #999; font-style: italic; background: #fff; border-bottom: 1px solid #eee;">Nenhum item vinculado</li>';
        secaoFragmento.appendChild(divFilhos);
      });

      const headerSecao = document.createElement("li");
      headerSecao.className = "patrimonio-section-header";
      headerSecao.style.backgroundColor = corDestaque;
      headerSecao.innerHTML = `<span>${tituloSecao}</span> <span>${valorPrivado(totalSecao)}</span>`;

      targetUl.appendChild(headerSecao);
      targetUl.appendChild(secaoFragmento);
    };

    renderizarSecao(listaAtivos, "Formação de Ativos", "#27ae60");
    renderizarSecao(listaAmortizacao, "Recursos para Amortização", "#3498db");
  }

  // Atualiza o resumo financeiro considerando apenas itens visíveis no período
  const totalGeralCalculo = subcategorias
    .filter(
      (sub) =>
        (!sub.mesAnoCriacao || sub.mesAnoCriacao <= mesAnoReferencia) &&
        (!sub.deletado ||
          !sub.mesAnoExclusao ||
          mesAnoReferencia <= sub.mesAnoExclusao),
    )
    .reduce((acc, sub) => acc + calcularSaldoItemArvore(sub.id), 0);

  const elementoExibicao = isHome ? elements.valorPatrimonioLiquidoHome : null;
  if (elementoExibicao)
    elementoExibicao.innerHTML = valorPrivado(totalGeralCalculo);
}

// --- CATEGORIAS ---
export function resetFormCategoria() {
  elements.patCategoriaEditIdInput.value = "";
  elements.nomePatCategoriaInput.value = "";
  elements.tipoPatCategoriaSelect.value = "ativo";
  elements.tituloModalPatCategoria.textContent = "Nova Categoria de Patrimônio";
}

export function preencherModalEdicaoCategoria(id) {
  const cat = state.patrimonioCategorias.find((c) => c.id === id);
  if (cat) {
    elements.patCategoriaEditIdInput.value = cat.id;
    elements.nomePatCategoriaInput.value = cat.nome;
    elements.tipoPatCategoriaSelect.value = cat.tipo;
    elements.tituloModalPatCategoria.textContent = "Editar Categoria";
  }
}

export async function salvarCategoria() {
  if (!state.currentUser) return;
  const nome = elements.nomePatCategoriaInput.value.trim();
  const tipo = elements.tipoPatCategoriaSelect.value;
  const id = elements.patCategoriaEditIdInput.value;
  if (!nome) return alert("Informe o nome.");

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("patrimonioCategorias");
  try {
    if (id) await ref.doc(id).update({ nome, tipo });
    else await ref.add({ nome, tipo });
    await registrarUltimaAlteracao();
  } catch (e) {
    console.error(e);
  }
}

export async function excluirCategoria(id) {
  const possuiFilhos = state.patrimonioSubcategorias.some(
    (s) => s.categoriaId === id,
  );
  if (possuiFilhos) return alert("Exclua os itens vinculados primeiro.");
  if (!confirm("Excluir categoria?")) return;
  try {
    await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("patrimonioCategorias")
      .doc(id)
      .delete();
    await registrarUltimaAlteracao();
  } catch (e) {
    console.error(e);
  }
}

// --- SUB-CATEGORIAS ---
export function popularSelectCategoriasPai() {
  if (!elements.selectCategoriaPai) return;
  const categorias = state.patrimonioCategorias || [];
  let h = '<option value="">-- Selecione a Categoria Pai --</option>';
  categorias
    .sort((a, b) => a.nome.localeCompare(b.nome))
    .forEach((cat) => {
      h += `<option value="${cat.id}">${cat.nome} (${cat.tipo === "ativo" ? "Ativo" : "Amortização"})</option>`;
    });
  elements.selectCategoriaPai.innerHTML = h;
}

export function resetFormSubcategoria() {
  elements.patSubcategoriaEditIdInput.value = "";
  elements.nomePatSubcategoriaInput.value = "";
  elements.saldoInicialPatrimonioInput.value = "";
  // Define o mês de criação como o mês atual da Home por padrão
  if (elements.mesAnoCriacaoPatrimonioInput) {
    elements.mesAnoCriacaoPatrimonioInput.value = getMesAnoChave(
      state.currentDate,
    );
  }
  elements.tituloModalPatSubcategoria.textContent = "Novo Item de Patrimônio";
  popularSelectCategoriasPai();
}

export function preencherModalEdicaoSubcategoria(id) {
  const sub = state.patrimonioSubcategorias.find((s) => s.id === id);
  if (sub) {
    popularSelectCategoriasPai();
    elements.patSubcategoriaEditIdInput.value = sub.id;
    elements.selectCategoriaPai.value = sub.categoriaId;
    elements.nomePatSubcategoriaInput.value = sub.nome || "";
    elements.saldoInicialPatrimonioInput.value = sub.saldoInicial || 0;
    // Carrega o mês de criação existente no banco
    if (elements.mesAnoCriacaoPatrimonioInput) {
      elements.mesAnoCriacaoPatrimonioInput.value = sub.mesAnoCriacao || "";
    }
    elements.tituloModalPatSubcategoria.textContent = "Editar Item";
  }
}

export async function salvarSubcategoria() {
  if (!state.currentUser) return;
  const catId = elements.selectCategoriaPai.value;
  const nome = elements.nomePatSubcategoriaInput.value.trim();
  const saldo = parseFloat(elements.saldoInicialPatrimonioInput.value) || 0;
  // Captura o valor do novo campo Mês de Criação
  const mesCriacao = elements.mesAnoCriacaoPatrimonioInput
    ? elements.mesAnoCriacaoPatrimonioInput.value
    : getMesAnoChave(state.currentDate);
  const id = elements.patSubcategoriaEditIdInput.value;

  if (!catId || !nome || !mesCriacao) return alert("Preencha todos os campos.");

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("patrimonioSubcategorias");
  try {
    const dados = {
      categoriaId: catId,
      nome,
      saldoInicial: saldo,
      mesAnoCriacao: mesCriacao, // Grava no banco
    };

    if (id) await ref.doc(id).update(dados);
    else await ref.add(dados);

    await registrarUltimaAlteracao();
  } catch (e) {
    console.error(e);
  }
}

/**
 * Prepara o modal para encerramento de conta patrimonial (Soft Delete Temporal)
 */
export function prepararSoftDeleteSubcategoria(subId, callbackAbrirModal) {
  const sub = state.patrimonioSubcategorias.find((s) => s.id === subId);
  if (!sub || !elements.modalConfirmarExclusaoPatrimonio) return;

  const mesAnoAtual = getMesAnoChave(state.currentDate);
  const [ano, mes] = mesAnoAtual.split("-");
  const nomeMes = new Date(ano, mes - 1).toLocaleString("pt-BR", {
    month: "long",
  });

  if (elements.infoUltimaMovimentacaoPatrimonio) {
    elements.infoUltimaMovimentacaoPatrimonio.textContent = `A conta "${sub.nome}" será encerrada no ciclo de ${nomeMes} de ${ano}.`;
  }
  if (elements.dataCorteExclusaoPatrimonio) {
    elements.dataCorteExclusaoPatrimonio.value = mesAnoAtual;
  }

  elements.modalConfirmarExclusaoPatrimonio.dataset.subId = subId;
  callbackAbrirModal(
    elements.modalConfirmarExclusaoPatrimonio,
    null,
    "generic",
  );
}

/**
 * Executa o encerramento da conta patrimonial gravando deletado e mesAnoExclusao
 */
export async function executarSoftDeleteSubcategoria(
  subId,
  dataCorte,
  callbackFechar,
) {
  if (!state.currentUser) return;

  try {
    const ref = db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("patrimonioSubcategorias")
      .doc(subId);

    await ref.update({
      deletado: true,
      mesAnoExclusao: dataCorte,
    });

    await registrarUltimaAlteracao();

    // Atualiza a memória local imediatamente
    const idx = state.patrimonioSubcategorias.findIndex((s) => s.id === subId);
    if (idx !== -1) {
      state.patrimonioSubcategorias[idx].deletado = true;
      state.patrimonioSubcategorias[idx].mesAnoExclusao = dataCorte;
    }

    callbackFechar(elements.modalConfirmarExclusaoPatrimonio);

    import("./ui.js").then((ui) => {
      ui.renderizarTransacoesDoMes();
    });
  } catch (error) {
    console.error("Erro ao encerrar conta patrimonial:", error);
    alert("Ocorreu um erro ao encerrar a conta.");
  }
}

/**
 * HISTÓRICO (EXTRATO) DO ITEM
 */
export function abrirHistoricoPatrimonio(id, callbackAbrir) {
  // Inicializa a data do extrato sincronizada com a Home caso ainda não exista
  if (!state.currentPatrimonioExtratoDate) {
    state.currentPatrimonioExtratoDate = new Date(state.currentDate);
  }

  // Armazena o ID do item no dataset do modal para navegação direta pelas setas
  if (elements.modalDetalhesPatrimonio) {
    elements.modalDetalhesPatrimonio.dataset.itemId = id;
  }

  const callbacksExtrato = {
    popularHistorico: (idItem) => {
      const sub = (state.patrimonioSubcategorias || []).find(
        (s) => s.id === idItem,
      );
      if (!sub) return;

      // Preserva o padrão exato de título para não quebrar a exclusão de ajustes em main.js
      if (elements.tituloDetalhesPatrimonio) {
        elements.tituloDetalhesPatrimonio.textContent = `Extrato: ${sub.nome}`;
      }

      // Data Soberana do Extrato (Permite folhear os meses no modal sem alterar a Home)
      const dataAtiva = state.currentPatrimonioExtratoDate || state.currentDate;
      const mesAnoAtivo = getMesAnoChave(dataAtiva);

      // Atualiza o subtítulo com o mês e ano visualizados
      if (elements.subtituloMesExtratoPatrimonio) {
        const nomeMes = dataAtiva.toLocaleString("pt-BR", { month: "long" });
        elements.subtituloMesExtratoPatrimonio.textContent = `${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)} de ${dataAtiva.getFullYear()}`;
      }

      if (!elements.listaHistoricoPatrimonioUl) return;
      elements.listaHistoricoPatrimonioUl.innerHTML = "";

      // 1. Verificação da Máquina do Tempo (se a conta ainda não existia no período)
      if (sub.mesAnoCriacao && mesAnoAtivo < sub.mesAnoCriacao) {
        elements.listaHistoricoPatrimonioUl.innerHTML =
          '<li style="padding: 20px; text-align: center; color: #7f8c8d;">Este item ainda não havia sido criado neste período.</li>';
        return;
      }

      // 2. Saldo de Abertura (Mês Anterior ou Saldo Inicial se for o mês de nascimento)
      const dataMesAnterior = new Date(
        dataAtiva.getFullYear(),
        dataAtiva.getMonth() - 1,
        1,
      );
      const mesAnoAnterior = getMesAnoChave(dataMesAnterior);

      const ehMesCriacao = sub.mesAnoCriacao === mesAnoAtivo;
      const saldoAbertura = ehMesCriacao
        ? Number(sub.saldoInicial) || 0
        : obterSaldoItemAteMes(sub.id, mesAnoAnterior);

      const labelAbertura = ehMesCriacao
        ? "SALDO INICIAL DA CONTA"
        : "SALDO ANTERIOR (ABERTURA)";

      // Card de Abertura padronizado em 2 linhas
      const liInicial = document.createElement("li");
      liInicial.style.cssText =
        "display:flex; flex-direction:column; gap:3px; padding:12px 14px; border-bottom: 2px solid #eee; background:#f8f9fa; border-left: 5px solid #bdc3c7; border-radius: 4px; margin-bottom: 8px;";
      liInicial.innerHTML = `
        <span style="font-size:0.75em; color:#7f8c8d; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">${labelAbertura}</span>
        <strong style="font-size:1.25em; color:#2c3e50;">${valorPrivado(saldoAbertura)}</strong>`;
      elements.listaHistoricoPatrimonioUl.appendChild(liInicial);

      // Data civil de hoje (local), para identificar operações agendadas e o Saldo Real
      const hoje = new Date();
      const dataHojeStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;

      let saldoCorrente = saldoAbertura;
      let totalAportesMes = 0;
      let totalResgatesMes = 0;
      let totalAjustesMes = 0;
      let totalAmortizacoesMes = 0;

      // 3. Movimentações EXCLUSIVAS deste mês de referência
      const historico = (state.transacoes || [])
        .filter(
          (t) =>
            t.patrimonioId === idItem &&
            t.mesAnoReferencia === mesAnoAtivo &&
            t.tipo === "patrimonio",
        )
        .sort((a, b) => new Date(a.dataOperacao) - new Date(b.dataOperacao));

      if (historico.length === 0) {
        const liVazio = document.createElement("li");
        liVazio.style.cssText =
          "padding: 20px; text-align: center; color: #7f8c8d;";
        liVazio.textContent = "Nenhuma movimentação registrada neste mês.";
        elements.listaHistoricoPatrimonioUl.appendChild(liVazio);
      } else {
        historico.forEach((t) => {
          const v = Number(t.valor) || 0;
          let sinal = "";
          let cor = "#333";
          const op = t.operacao || "";

          if (op === "aporte") {
            sinal = "+";
            cor = "#27ae60";
            saldoCorrente += v;
            totalAportesMes += v;
          } else if (op === "resgate") {
            sinal = "-";
            cor = "#e74c3c";
            saldoCorrente -= v;
            totalResgatesMes += v;
          } else if (op === "ajuste") {
            sinal = v >= 0 ? "+" : "";
            cor = "#3498db";
            saldoCorrente += v;
            totalAjustesMes += v;
          } else if (op === "amortizacao") {
            sinal = "-";
            cor = "#008080";
            saldoCorrente -= v;
            totalAmortizacoesMes += v;
          }

          const dataFmt = t.dataOperacao
            ? t.dataOperacao.split("-").reverse().join("/")
            : "N/D";
          const li = document.createElement("li");
          li.style.cssText =
            "display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid #f1f1f1;";

          const btnExcluirAjuste =
            op === "ajuste"
              ? `<button class="btn-delete-ajuste-pat" data-id="${t.id}" title="Excluir este ajuste" style="background:none; border:none; color:#e74c3c; cursor:pointer; font-size:1.1em; padding:5px; margin-left:10px;">✖</button>`
              : "";

          // Operação com data depois de hoje: ainda não entrou no Saldo Real
          // (em linha própria, abaixo do saldo; align-self evita que a tag se estique na largura toda)
          const tagAgendada =
            t.dataOperacao && t.dataOperacao > dataHojeStr
              ? `<span style="font-size:0.7em; background:#ecf0f1; color:#7f8c8d; padding:1px 6px; border-radius:8px; margin-top:3px; align-self:flex-start;">Agendada</span>`
              : "";

          // Nome da operação em sentence case e com acento
          const nomesOperacao = {
            aporte: "Aporte",
            resgate: "Resgate",
            ajuste: "Ajuste",
            amortizacao: "Amortização",
          };
          const nomeOperacao = nomesOperacao[op] || op;

          // Lado esquerdo: uma informação por linha (data, operação, saldo e a tag "Agendada");
          // o saldo, se precisar, quebra só entre "Saldo:" e o valor; lado direito: o valor nunca
          // quebra entre o sinal e o número
          li.innerHTML = `
            <div style="display:flex; flex-direction:column; flex-grow: 1;">
              <span style="font-size:0.8em; color:#7f8c8d;">${dataFmt}</span>
              <span style="font-size:0.8em; color:#7f8c8d;">${nomeOperacao}</span>
              <small style="color:#95a5a6;">Saldo: <span style="white-space:nowrap;">${valorPrivado(saldoCorrente)}</span></small>
              ${tagAgendada}
            </div>
            <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
              <span style="color:${cor}; font-weight:bold; display:block; text-align:right; white-space:nowrap;">${sinal} ${valorPrivado(v)}</span>
              ${btnExcluirAjuste}
            </div>`;
          elements.listaHistoricoPatrimonioUl.appendChild(li);
        });

        // 4. Subtotais do Mês (Apenas operações que efetivamente ocorreram)
        const temSubtotais =
          totalAportesMes > 0 ||
          totalResgatesMes > 0 ||
          totalAjustesMes !== 0 ||
          totalAmortizacoesMes > 0;

        if (temSubtotais) {
          const liTotais = document.createElement("li");
          liTotais.style.cssText =
            "display:flex; flex-direction:column; gap:6px; padding:10px 14px; margin-top:12px; background:#f1f4f7; border-radius:6px; border:1px solid #e2e8f0;";

          let htmlTotais = `<span style="font-size:0.75em; color:#7f8c8d; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; padding-bottom:4px; margin-bottom:2px;">Resumo das Movimentações do Mês</span>`;

          if (totalAportesMes > 0) {
            htmlTotais += `
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.9em;">
                <span style="color:#27ae60; font-weight:500;">⊕ Total Aportado:</span>
                <strong style="color:#27ae60;">+ ${valorPrivado(totalAportesMes)}</strong>
              </div>`;
          }
          if (totalResgatesMes > 0) {
            htmlTotais += `
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.9em;">
                <span style="color:#e74c3c; font-weight:500;">⊖ Total Resgatado:</span>
                <strong style="color:#e74c3c;">- ${valorPrivado(totalResgatesMes)}</strong>
              </div>`;
          }
          if (totalAjustesMes !== 0) {
            const sinalAj = totalAjustesMes > 0 ? "+" : "";
            htmlTotais += `
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.9em;">
                <span style="color:#3498db; font-weight:500;">≈ Total de Ajustes:</span>
                <strong style="color:#3498db;">${sinalAj} ${valorPrivado(totalAjustesMes)}</strong>
              </div>`;
          }
          if (totalAmortizacoesMes > 0) {
            htmlTotais += `
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.9em;">
                <span style="color:#008080; font-weight:500;">↓ Total Amortizado:</span>
                <strong style="color:#008080;">- ${valorPrivado(totalAmortizacoesMes)}</strong>
              </div>`;
          }

          liTotais.innerHTML = htmlTotais;
          elements.listaHistoricoPatrimonioUl.appendChild(liTotais);
        }
      }

      // 5. Saldo Final do Período (Card padronizado em 2 linhas, imune a quebras)
      const saldoFinalMes = obterSaldoItemAteMes(sub.id, mesAnoAtivo);

      // Saldo Real (mesmo cálculo da árvore): só é exibido quando difere do fechamento, por haver operações agendadas
      const saldoRealHoje = obterSaldoItemAteMes(
        sub.id,
        mesAnoAtivo,
        dataHojeStr,
        true,
      );
      const linhaSaldoReal =
        Math.abs(saldoRealHoje - saldoFinalMes) >= 0.005
          ? `<span style="font-size:0.8em; color:#bdc3c7; margin-top:2px;">Saldo real hoje: <strong style="color:#ffffff;">${valorPrivado(saldoRealHoje)}</strong></span>`
          : "";

      const liFinal = document.createElement("li");
      liFinal.style.cssText =
        "display:flex; flex-direction:column; gap:3px; padding:12px 14px; margin-top:10px; background:#2c3e50; color:white; border-radius:6px; box-shadow: 0 2px 6px rgba(0,0,0,0.1);";
      liFinal.innerHTML = `
        <span style="font-size:0.75em; color:#bdc3c7; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">FECHAMENTO DO MÊS</span>
        <strong style="font-size:1.35em; color:#ffffff; font-weight:bold;">${valorPrivado(saldoFinalMes)}</strong>
        ${linhaSaldoReal}`;
      elements.listaHistoricoPatrimonioUl.appendChild(liFinal);
    },
  };

  callbackAbrir(
    elements.modalDetalhesPatrimonio,
    id,
    "patrimonioHistorico",
    callbacksExtrato,
  );
}

/**
 * Altera a posição de uma categoria na árvore (Reclassificação Manual).
 */
export async function moverCategoriaPatrimonio(id, direcao) {
  if (!state.currentUser) return;
  const categoriaAlvo = state.patrimonioCategorias.find((c) => c.id === id);
  if (!categoriaAlvo) return;

  // 1. Filtra categorias da mesma natureza e as ordena pela posição atual
  const irmas = state.patrimonioCategorias
    .filter((c) => c.tipo === categoriaAlvo.tipo)
    .sort(
      (a, b) =>
        (a.posicao || 0) - (b.posicao || 0) || a.nome.localeCompare(b.nome),
    );

  const index = irmas.findIndex((c) => c.id === id);
  if (direcao === "up" && index === 0) return;
  if (direcao === "down" && index === irmas.length - 1) return;

  const vizinhoIndex = direcao === "up" ? index - 1 : index + 1;
  const categoriaVizinha = irmas[vizinhoIndex];

  const batch = db.batch();
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("patrimonioCategorias");

  // Troca as posições. Se não existirem (posicao 0), inicializa baseado no index.
  const novaPosicaoAlvo = categoriaVizinha.posicao || vizinhoIndex;
  const novaPosicaoVizinho = categoriaAlvo.posicao || index;

  // Se as posições forem idênticas (ex: ambas 0), forçamos uma diferenciação
  if (novaPosicaoAlvo === novaPosicaoVizinho) {
    batch.update(ref.doc(categoriaAlvo.id), {
      posicao: direcao === "up" ? vizinhoIndex : vizinhoIndex,
    });
    batch.update(ref.doc(categoriaVizinha.id), {
      posicao: direcao === "up" ? index : index,
    });
  } else {
    batch.update(ref.doc(categoriaAlvo.id), { posicao: novaPosicaoAlvo });
    batch.update(ref.doc(categoriaVizinha.id), { posicao: novaPosicaoVizinho });
  }

  try {
    await batch.commit();
    await registrarUltimaAlteracao();
  } catch (error) {
    console.error("Erro ao mover categoria:", error);
  }
}
