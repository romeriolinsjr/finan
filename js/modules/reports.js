import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import {
  valorPrivado,
  getMesAnoChave,
  isOrcamentoFechado,
  arredondarCentavos,
  corDoSaldo,
  formatarPercentual,
  parseDateString,
  rotuloGrupoFrequencia,
  criarTituloGrupoFatura,
} from "./utils.js";
import {
  calcularCrescimentoPatrimonial,
  detalharCrescimentoPatrimonial,
} from "./patrimony.js";

// --- MOTOR DE CÁLCULO CENTRALIZADO (O "CÉREBRO" DO FINAN) ---
/**
 * REGRA ÚNICA do gasto de um orçamento no mês (usada pelo motor e pelo 🎯 nos meses futuros):
 * compras ligadas ao orçamento + compras de cartão órfãs (em "Outros Gastos") + despesas ordinárias (em "Gastos Ordinários").
 * idsOrcamentosDoMes: ids dos orçamentos do próprio mês (os únicos válidos; os demais vínculos são órfãos).
 */
export function calcularGastoDoOrcamento(
  orc,
  transacoesDoMes,
  idsOrcamentosDoMes,
) {
  const somar = (lista) =>
    lista.reduce((s, t) => s + (Number(t.valor) || 0), 0);

  let gasto = somar(transacoesDoMes.filter((t) => t.orcamentoId === orc.id));

  if (orc.isFixed) {
    gasto += somar(
      transacoesDoMes.filter(
        (t) =>
          t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
          (!t.orcamentoId || !idsOrcamentosDoMes.includes(t.orcamentoId)),
      ),
    );
  }
  if (orc.isFixedOrdinary) {
    gasto += somar(
      transacoesDoMes.filter(
        (t) => t.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA,
      ),
    );
  }
  return arredondarCentavos(gasto);
}

/**
 * TRANSPORTE DE SALDO — efeito de um lado do transporte no Saldo do mês a que ele pertence (regra única).
 * Recebimento (mês de destino): sobra soma o valor; déficit subtrai.
 * Envio (mês de origem): sobra subtrai o valor; déficit soma.
 */
export function efeitoDoTransporteNoSaldo(t) {
  const valor = Number(t.valor) || 0;
  const sinalDoSentido = t.sentido === "deficit" ? -1 : 1;
  return t.papel === "envio" ? -sinalDoSentido * valor : sinalDoSentido * valor;
}

export function obterDadosFinanceirosAgrupados(date) {
  const mesAno = getMesAnoChave(date);
  const transacoesDoMes = state.transacoes.filter(
    (t) => t.mesAnoReferencia === mesAno,
  );
  const orcamentosDoMes = state.orcamentos.filter(
    (o) => o.mesAnoReferencia === mesAno,
  );
  const activeBudgetIds = orcamentosDoMes.map((o) => o.id);

  // 1. Receitas
  const totalReceitas = transacoesDoMes
    .filter((t) => t.tipo === CONSTS.TIPO_TRANSACAO.RECEITA)
    .reduce((total, t) => total + t.valor, 0);

  // 2. Patrimônio - Função de apoio para Natureza (Segura contra itens excluídos)
  const obterNaturezaTransacao = (t) => {
    const sub = (state.patrimonioSubcategorias || []).find(
      (s) => s.id === t.patrimonioId,
    );
    if (sub) {
      const cat = (state.patrimonioCategorias || []).find(
        (c) => c.id === sub.categoriaId,
      );
      if (cat) return cat.tipo;
    }
    return t.natureza || null;
  };

  // CÁLCULO SOBERANO DE APORTES E RESGATES (Sem filtros de natureza para não quebrar o saldo)
  const totalAportesGeral = transacoesDoMes
    .filter(
      (t) =>
        t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO && t.operacao === "aporte",
    )
    .reduce((s, t) => s + t.valor, 0);

  const totalResgates = transacoesDoMes
    .filter(
      (t) =>
        t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO && t.operacao === "resgate",
    )
    .reduce((s, t) => s + t.valor, 0);

  const totalAmortizacoes = transacoesDoMes
    .filter(
      (t) =>
        t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
        t.operacao === "amortizacao",
    )
    .reduce((s, t) => s + t.valor, 0);

  // Separação apenas para fins de exibição no relatório
  const totalAportesAtivos = transacoesDoMes
    .filter(
      (t) =>
        t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
        t.operacao === "aporte" &&
        obterNaturezaTransacao(t) === "ativo",
    )
    .reduce((s, t) => s + t.valor, 0);

  const totalAportesReducao = totalAportesGeral - totalAportesAtivos;

  // Mesma separação para os resgates (exibição nos cards do PDF; o total de resgates não muda)
  const totalResgatesAtivos = transacoesDoMes
    .filter(
      (t) =>
        t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
        t.operacao === "resgate" &&
        obterNaturezaTransacao(t) === "ativo",
    )
    .reduce((s, t) => s + t.valor, 0);

  const totalResgatesReducao = totalResgates - totalResgatesAtivos;

  // 3. Despesas e Orçamentos
  let totalGastoRealCartao = 0;
  let totalGastoRealOrdinario = 0;
  let totalPrevistoOrcamentos = 0;
  let totalGastoRealOrcamentos = 0; // Para o rodapé do relatório
  // Orçamentos de cartão (todos menos "Gastos Ordinários"): base do "Saldo nos cartões" dos Relatórios
  // e da meta e do gasto do Ciclo dos cartões (fonte única, para os dois serem sempre iguais)
  let totalPrevistoCartoes = 0;
  let totalGastoCartoes = 0;
  let somaDespesasProjetadas = 0;
  const gastoPorOrcamento = {}; // Gasto de cada orçamento do mês (id → valor), consumido pela Home, Relatórios, PDF e 🎯

  transacoesDoMes.forEach((t) => {
    if (t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA) {
      if (t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO)
        totalGastoRealCartao += t.valor;
      if (t.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA)
        totalGastoRealOrdinario += t.valor;
    }
  });

  orcamentosDoMes.forEach((orc) => {
    totalPrevistoOrcamentos += orc.valor;
    const gastoDesteOrc = calcularGastoDoOrcamento(
      orc,
      transacoesDoMes,
      activeBudgetIds,
    );
    gastoPorOrcamento[orc.id] = gastoDesteOrc;

    totalGastoRealOrcamentos += gastoDesteOrc;
    if (!orc.isFixedOrdinary) {
      totalPrevistoCartoes += orc.valor;
      totalGastoCartoes += gastoDesteOrc;
    }
    somaDespesasProjetadas += isOrcamentoFechado(orc.id, mesAno)
      ? gastoDesteOrc
      : Math.max(orc.valor, gastoDesteOrc);
  });

  const totalAjustesDoMes = state.ajustesFatura
    .filter((a) => a.mesAnoReferencia === mesAno)
    .reduce((s, a) => s + a.valor, 0);

  // 4. Saldos Finais (Fórmulas idênticas à UI.JS)
  const despesasTotaisLiquidas = somaDespesasProjetadas - totalAjustesDoMes;
  // 5. Transporte de saldo (não é receita nem despesa): entra só no Saldo do mês e no Saldo Real
  // transporteRecebido: + sobra recebida do mês anterior, − déficit herdado dele
  // transporteEnviado: + sobra enviada ao mês seguinte, − déficit coberto por ele
  const transportesDoMes = transacoesDoMes.filter(
    (t) => t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE,
  );
  const transporteRecebido = transportesDoMes
    .filter((t) => t.papel === "recebimento")
    .reduce((s, t) => s + efeitoDoTransporteNoSaldo(t), 0);
  const transporteEnviado = transportesDoMes
    .filter((t) => t.papel === "envio")
    .reduce((s, t) => s - efeitoDoTransporteNoSaldo(t), 0);

  // 6. Ajuste de saldo (não é receita nem despesa): entra só no Saldo do mês e no Saldo Real.
  // Valor com sinal (+ acréscimo, − redução); um por mês, mas a soma protege contra duplicidade
  const ajusteSaldo = transacoesDoMes
    .filter((t) => t.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO)
    .reduce((s, t) => s + (Number(t.valor) || 0), 0);

  const saldoFinal =
    totalReceitas +
    totalResgates +
    transporteRecebido -
    transporteEnviado +
    ajusteSaldo -
    (despesasTotaisLiquidas + totalAportesGeral);
  const saldoReal =
    totalReceitas +
    totalResgates +
    transporteRecebido -
    transporteEnviado +
    ajusteSaldo -
    (totalGastoRealCartao +
      totalGastoRealOrdinario -
      totalAjustesDoMes +
      totalAportesGeral);

  // Valores em reais arredondados para centavos (sem resíduos das contas com casas decimais),
  // para que um saldo zerado seja exatamente zero em todas as telas
  return {
    totalReceitas: arredondarCentavos(totalReceitas),
    totalResgates: arredondarCentavos(totalResgates),
    totalResgatesAtivos: arredondarCentavos(totalResgatesAtivos),
    totalResgatesReducao: arredondarCentavos(totalResgatesReducao),
    totalAportesAtivos: arredondarCentavos(totalAportesAtivos),
    totalAportesReducao: arredondarCentavos(totalAportesReducao),
    totalAportesGeral: arredondarCentavos(totalAportesGeral),
    totalAmortizacoes: arredondarCentavos(totalAmortizacoes),
    totalGastoRealCartao: arredondarCentavos(totalGastoRealCartao),
    totalGastoRealOrdinario: arredondarCentavos(totalGastoRealOrdinario),
    totalPrevistoOrcamentos: arredondarCentavos(totalPrevistoOrcamentos),
    totalGastoRealOrcamentos: arredondarCentavos(totalGastoRealOrcamentos),
    totalPrevistoCartoes: arredondarCentavos(totalPrevistoCartoes),
    totalGastoCartoes: arredondarCentavos(totalGastoCartoes),
    saldoNosCartoes: arredondarCentavos(
      totalPrevistoCartoes - totalGastoCartoes,
    ),
    somaDespesasProjetadas: arredondarCentavos(somaDespesasProjetadas),
    totalAjustesDoMes: arredondarCentavos(totalAjustesDoMes),
    despesasTotaisLiquidas: arredondarCentavos(despesasTotaisLiquidas),
    saldoFinal: arredondarCentavos(saldoFinal),
    saldoReal: arredondarCentavos(saldoReal),
    transporteRecebido: arredondarCentavos(transporteRecebido),
    transporteEnviado: arredondarCentavos(transporteEnviado),
    ajusteSaldo: arredondarCentavos(ajusteSaldo),
    gastoPorOrcamento,
    investimentoLiquido: arredondarCentavos(totalAportesGeral - totalResgates),
    taxaInvestimento:
      totalReceitas > 0
        ? ((totalAportesGeral - totalResgates) / totalReceitas) * 100
        : 0,
  };
}

export function popularModalRelatorio(date) {
  // Só renderiza no contexto Relatórios da Home (o antigo modal de relatórios foi removido)
  if (state.modoVisualizacao !== "relatorios") return;
  const targetCorpo = elements.relatorioCorpoHome;
  const targetTitulo = document.querySelector("#headerContextRelatorio h2");

  if (!targetCorpo || !targetTitulo) return;

  // SINCRONIZAÇÃO CRÍTICA: Garante que o estado do relatório acompanhe a data fornecida
  // Isso resolve o erro de drill-down mostrando meses errados na Home.
  state.reportDate = new Date(date);

  const mesAno = getMesAnoChave(date);

  // Na Home o título é sempre "Relatórios"; a navegação de data é feita pelos botões globais do header.
  targetTitulo.textContent = "Relatórios";

  let primeiroMesAno =
    state.transacoes.length > 0
      ? state.transacoes.reduce(
          (min, t) => (t.mesAnoReferencia < min ? t.mesAnoReferencia : min),
          state.transacoes[0].mesAnoReferencia,
        )
      : null;

  if (primeiroMesAno && mesAno < primeiroMesAno) {
    targetCorpo.innerHTML =
      '<p style="text-align:center;padding:20px;color:#777;">Sem dados.</p>';
    return;
  }

  const dados = obterDadosFinanceirosAgrupados(date);

  targetCorpo.innerHTML =
    '<div id="relatorio-secao-resumo"></div>' +
    '<div id="relatorio-secao-analise-patrimonio"></div>' +
    '<div id="relatorio-secao-analise-despesas"></div>' +
    '<div id="relatorio-secao-analise-orcamentos"></div>';

  const transacoesDoMes = state.transacoes.filter(
    (t) => t.mesAnoReferencia === mesAno,
  );
  const despesasDoMes = transacoesDoMes.filter(
    (t) => t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA,
  );

  // Transporte de saldo: linhas exibidas só quando existirem (o lado recebido abre o resumo; o enviado vem antes do Saldo Final)
  const transporteRecebidoDoMes = transacoesDoMes.find(
    (t) =>
      t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE && t.papel === "recebimento",
  );
  const transporteEnviadoDoMes = transacoesDoMes.find(
    (t) => t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE && t.papel === "envio",
  );
  // Rótulo curto do card (ex.: "Recebido (nov)", "Transportado (jan)"); o nome completo fica na dica (title).
  // O mês é o do outro lado: a origem, no recebimento; o destino, no envio. Sem esses campos, usa o nome gravado.
  const rotuloCurtoTransporte = (doc) => {
    const mesAnoOutroLado =
      doc.papel === "recebimento" ? doc.mesAnoOrigem : doc.mesAnoDestino;
    if (!mesAnoOutroLado) return doc.nome;
    const mesCurto = parseDateString(mesAnoOutroLado)
      .toLocaleString("pt-BR", { month: "short" })
      .replace(".", "");
    const prefixo =
      doc.sentido === "deficit"
        ? doc.papel === "recebimento"
          ? "Déficit herdado"
          : "Déficit coberto"
        : doc.papel === "recebimento"
          ? "Recebido"
          : "Transportado";
    return `${prefixo} (${mesCurto})`;
  };
  const linhaTransporteRelatorio = (doc, efeito) =>
    doc
      ? `<div class="relatorio-item" title="${doc.nome}"><span>${rotuloCurtoTransporte(doc)}</span><strong style="color: #34495e;">${efeito >= 0 ? "+ " : "- "}${valorPrivado(Math.abs(efeito))}</strong></div>`
      : "";

  // Ajuste de saldo: card exibido só quando o mês tiver ajuste, logo depois das receitas, com o valor com sinal
  const temAjusteSaldo = transacoesDoMes.some(
    (t) => t.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO,
  );
  const cardAjusteSaldo = temAjusteSaldo
    ? `<div class="relatorio-item"><span>Ajuste de saldo</span><strong style="color: #b7950b;">${dados.ajusteSaldo >= 0 ? "+ " : "- "}${valorPrivado(Math.abs(dados.ajusteSaldo))}</strong></div>`
    : "";

  // --- RENDERIZAÇÃO: RESUMO GERAL ---
  document.getElementById("relatorio-secao-resumo").innerHTML =
    `<section class="relatorio-secao"><h3>Resumo Geral</h3><div class="relatorio-grid">
    ${linhaTransporteRelatorio(transporteRecebidoDoMes, dados.transporteRecebido)}
    <div class="relatorio-item"><span>Receitas Totais</span><strong class="valor-receita">${valorPrivado(dados.totalReceitas)}</strong></div>
    ${cardAjusteSaldo}
    <div class="relatorio-item"><span>Resgates</span><strong style="color: #9b59b6;">${valorPrivado(dados.totalResgates)}</strong></div>
    <div class="relatorio-item"><span>Despesas Totais</span><strong class="valor-despesa">${valorPrivado(dados.despesasTotaisLiquidas)}</strong></div>
    <div class="relatorio-item"><span>Aportes</span><strong style="color: #3498db;">${valorPrivado(dados.totalAportesGeral)}</strong></div>
    <div class="relatorio-item"><span>Amortizações</span><strong style="color: #008080;">${valorPrivado(dados.totalAmortizacoes)}</strong></div>
    ${linhaTransporteRelatorio(transporteEnviadoDoMes, -dados.transporteEnviado)}
    <div class="relatorio-item"><span>Saldo Final</span><strong style="color:${corDoSaldo(dados.saldoFinal)}">${valorPrivado(dados.saldoFinal)}</strong></div>
    <div class="relatorio-item"><span>Saldo Real</span><strong style="color:${corDoSaldo(dados.saldoReal)}">${valorPrivado(dados.saldoReal)}</strong></div>
  </div></section>`;

  // --- RENDERIZAÇÃO: ANÁLISE DE PATRIMÔNIO ---
  const analisePatrimonioHTML = `
    <section class="relatorio-secao">
      <h3>Análise de Patrimônio</h3>
      <div class="relatorio-grid-analise">
        <div class="relatorio-sub-secao">
          <h4>Aportes</h4>
          <div class="relatorio-item-analise clicavel" data-tipo-patrimonio="aporte-ativo">
            <span>Formação de Ativos</span> <strong>${valorPrivado(dados.totalAportesAtivos)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-tipo-patrimonio="aporte-passivo">
            <span>Recursos para Amortização</span> <strong>${valorPrivado(dados.totalAportesReducao)}</strong>
          </div>
          <div class="relatorio-item-analise" style="font-weight: bold; margin-top: 15px; border-left-color: #3498db;">
            <span>Total Aportado</span> <strong>${valorPrivado(dados.totalAportesGeral)}</strong>
          </div>
        </div>
        <div class="relatorio-sub-secao">
          <h4>Resgates e Performance</h4>
          <div class="relatorio-item-analise clicavel" data-tipo-patrimonio="resgate">
            <span>Total Resgatado</span> <strong>${valorPrivado(dados.totalResgates)}</strong>
          </div>
          <div class="relatorio-item-analise" style="font-weight: bold; margin-top: 15px; border-left-color: #27ae60;">
            <span>Investimento Líquido</span> <strong>${valorPrivado(dados.investimentoLiquido)}</strong>
          </div>
          <div class="relatorio-item-analise" style="font-weight: bold; border-left-color: #f1c40f;">
            <span>Taxa de Investimento Líquido</span> <strong>${formatarPercentual(dados.taxaInvestimento)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-crescimento-patrimonial="true" style="font-weight: bold; border-left-color: #2c3e50;" title="Taxa de crescimento patrimonial no ciclo (somente Formação de Ativos)">
            <span>Crescimento patrimonial</span> <strong>${formatarPercentual(calcularCrescimentoPatrimonial(mesAno).percentual)}</strong>
          </div>
        </div>
      </div>
    </section>`;
  document.getElementById("relatorio-secao-analise-patrimonio").innerHTML =
    analisePatrimonioHTML;

  const calcularSubtotais = (categoria) => {
    const despesasFiltradas = despesasDoMes.filter(
      (d) => d.categoria === categoria,
    );
    return {
      unica: despesasFiltradas
        .filter((d) => d.frequencia === CONSTS.FREQUENCIA.UNICA)
        .reduce((sum, d) => sum + d.valor, 0),
      recorrente: despesasFiltradas
        .filter((d) => d.frequencia === CONSTS.FREQUENCIA.RECORRENTE)
        .reduce((sum, d) => sum + d.valor, 0),
      parcelada: despesasFiltradas
        .filter((d) => d.frequencia === CONSTS.FREQUENCIA.PARCELADA)
        .reduce((sum, d) => sum + d.valor, 0),
    };
  };

  const subtotaisOrd = calcularSubtotais(CONSTS.CATEGORIA_DESPESA.ORDINARIA);
  const subtotaisCartao = calcularSubtotais(
    CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO,
  );

  // NOVO: Identifica compras parceladas de cartão que encerram neste mês (última parcela)
  const parceladasTerminando = despesasDoMes.filter(
    (d) =>
      d.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
      d.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
      d.totalParcelas &&
      d.parcelaAtual === d.totalParcelas,
  );
  const qtdTerminando = parceladasTerminando.length;
  const valorTerminando = parceladasTerminando.reduce((s, d) => s + d.valor, 0);

  const avisoParcelasCard =
    qtdTerminando > 0
      ? `<small style="color: #27ae60; font-size: 0.75em; font-weight: 600; margin-top: 3px; display: block;">🏁 ${qtdTerminando} ${qtdTerminando === 1 ? "compra encerra" : "compras encerram"} este mês (${valorPrivado(valorTerminando)})</small>`
      : "";

  // NOVO: Identifica despesas ordinárias parceladas que encerram neste mês (última parcela)
  const parceladasTerminandoOrd = despesasDoMes.filter(
    (d) =>
      d.categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA &&
      d.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
      d.totalParcelas &&
      d.parcelaAtual === d.totalParcelas,
  );
  const qtdTerminandoOrd = parceladasTerminandoOrd.length;
  const valorTerminandoOrd = parceladasTerminandoOrd.reduce(
    (s, d) => s + d.valor,
    0,
  );

  const avisoParcelasOrd =
    qtdTerminandoOrd > 0
      ? `<small style="color: #27ae60; font-size: 0.75em; font-weight: 600; margin-top: 3px; display: block;">🏁 ${qtdTerminandoOrd} ${qtdTerminandoOrd === 1 ? "despesa encerra" : "despesas encerram"} este mês (${valorPrivado(valorTerminandoOrd)})</small>`
      : "";

  // Card "Total" do Cartão de Crédito: o Total soma as compras sem os ajustes de fatura;
  // nos meses com ajuste, mostra o ajuste e o valor a pagar (igual a Cartões de crédito e ao PDF)
  const avisoAjustesCartao =
    dados.totalAjustesDoMes !== 0
      ? `<small style="color: #7f8c8d; font-size: 0.75em; font-weight: normal; margin-top: 3px; display: block;">Ajustes de fatura: - ${valorPrivado(dados.totalAjustesDoMes)}</small>
         <small style="color: #7f8c8d; font-size: 0.75em; font-weight: normal; display: block;">A pagar: ${valorPrivado(arredondarCentavos(dados.totalGastoRealCartao - dados.totalAjustesDoMes))}</small>`
      : "";

  const analiseDespesasHTML = `
    <section class="relatorio-secao">
      <h3>Análise de Despesas</h3>
      <div class="relatorio-grid-analise">
        <div class="relatorio-sub-secao">
          <h4>Ordinárias</h4>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.ORDINARIA}" data-freq="${CONSTS.FREQUENCIA.UNICA}">
            <span>Únicas</span> <strong>${valorPrivado(subtotaisOrd.unica)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.ORDINARIA}" data-freq="${CONSTS.FREQUENCIA.RECORRENTE}">
            <span>Recorrentes</span> <strong>${valorPrivado(subtotaisOrd.recorrente)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.ORDINARIA}" data-freq="${CONSTS.FREQUENCIA.PARCELADA}">
            <div style="display: flex; flex-direction: column;">
              <span>Parceladas</span>
              ${avisoParcelasOrd}
            </div>
            <strong>${valorPrivado(subtotaisOrd.parcelada)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.ORDINARIA}" data-freq="total" style="font-weight: bold; margin-top: 15px; border-left-color: #3498db;">
            <span>Total</span> <strong>${valorPrivado(dados.totalGastoRealOrdinario)}</strong>
          </div>
        </div>
        <div class="relatorio-sub-secao">
          <h4>Cartão de Crédito</h4>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO}" data-freq="${CONSTS.FREQUENCIA.UNICA}">
            <span>Únicas</span> <strong>${valorPrivado(subtotaisCartao.unica)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO}" data-freq="${CONSTS.FREQUENCIA.RECORRENTE}">
            <span>Recorrentes</span> <strong>${valorPrivado(subtotaisCartao.recorrente)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO}" data-freq="${CONSTS.FREQUENCIA.PARCELADA}">
            <div style="display: flex; flex-direction: column;">
              <span>Parceladas</span>
              ${avisoParcelasCard}
            </div>
            <strong>${valorPrivado(subtotaisCartao.parcelada)}</strong>
          </div>
          <div class="relatorio-item-analise clicavel" data-cat="${CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO}" data-freq="total" style="font-weight: bold; margin-top: 15px; border-left-color: #3498db;">
            <div style="display: flex; flex-direction: column;">
              <span>Total</span>
              ${avisoAjustesCartao}
            </div>
            <strong>${valorPrivado(dados.totalGastoRealCartao)}</strong>
          </div>
        </div>
      </div>
    </section>`;
  document.getElementById("relatorio-secao-analise-despesas").innerHTML =
    analiseDespesasHTML;

  let orcamentosHTML = "";
  const orcamentosRelatorio = state.orcamentos.filter(
    (o) => o.mesAnoReferencia === mesAno,
  );
  const orcamentosOrdenadosRelatorio = [...orcamentosRelatorio].sort((a, b) => {
    if (a.isFixedOrdinary) return -1;
    if (b.isFixedOrdinary) return 1;
    if (a.isFixed) return -1;
    if (b.isFixed) return 1;
    return b.valor - a.valor;
  });

  // Três cores nos saldos dos orçamentos: corDoSaldo (utils.js), a mesma regra do Saldo do mês
  orcamentosOrdenadosRelatorio.forEach((orc) => {
    // Gasto lido do motor oficial (obterDadosFinanceirosAgrupados)
    const gastoNoOrc = dados.gastoPorOrcamento[orc.id] || 0;

    // Destaque visual dos orçamentos fixos (fundo e barra lateral): classes estilizadas no style.css,
    // as mesmas cores de Orçamentos e Transações
    let classeExtra = "";

    if (orc.isFixedOrdinary) {
      classeExtra = "orcamento-item-ordinario";
    } else if (orc.isFixed) {
      classeExtra = "orcamento-item-outros";
    }

    const saldoLinha = arredondarCentavos(orc.valor - gastoNoOrc);
    orcamentosHTML += `<div class="relatorio-orcamento-item clicavel ${classeExtra}" data-orcamento-id="${orc.id}"><span>${orc.nome}</span><div class="orcamento-valores"><small>Previsto: ${valorPrivado(orc.valor)}</small><small>Gasto: ${valorPrivado(gastoNoOrc)}</small><strong style="color:${corDoSaldo(saldoLinha)}">Saldo: ${valorPrivado(saldoLinha)}</strong></div></div>`;
  });

  // "Saldo nos cartões" vem do motor: o mesmo valor do "Saldo do ciclo" nos Ciclos dos cartões
  const saldoNosCartoes = dados.saldoNosCartoes;
  const saldoTotalOrcamentos = arredondarCentavos(
    dados.totalPrevistoOrcamentos - dados.totalGastoRealOrcamentos,
  );

  document.getElementById("relatorio-secao-analise-orcamentos").innerHTML =
    `<section class="relatorio-secao"><h3>Análise de Orçamentos</h3><div class="relatorio-orcamento-lista">${orcamentosHTML}</div><div class="relatorio-orcamento-total"><span>TOTAIS</span><div class="orcamento-valores"><small>Previsto: ${valorPrivado(dados.totalPrevistoOrcamentos)}</small><small>Gasto: ${valorPrivado(dados.totalGastoRealOrcamentos)}</small><strong style="color:${corDoSaldo(saldoNosCartoes)}">Saldo nos cartões: ${valorPrivado(saldoNosCartoes)}</strong><strong style="color:${corDoSaldo(saldoTotalOrcamentos)}">Saldo total: ${valorPrivado(saldoTotalOrcamentos)}</strong></div></div></section>`;
}

/**
 * Drill-down do "Crescimento patrimonial": de onde veio o crescimento do mês, conta a conta
 * (somente Formação de Ativos, em Saldo Real). Os números vêm de patrimony.js; o percentual é o da TCP.
 */
export function abrirDetalhesCrescimentoPatrimonial(date, callbackAbrir) {
  const mesAno = getMesAnoChave(date);
  const detalhe = detalharCrescimentoPatrimonial(mesAno);
  const percentual = calcularCrescimentoPatrimonial(mesAno).percentual;

  elements.detalhesFiltroRelatorioTitulo.textContent = "Crescimento patrimonial";
  const listaUl = elements.listaDetalhesFiltroRelatorioUl;
  listaUl.innerHTML = "";

  // Resumo do topo: saldos de início e fim do mês e o crescimento em reais e em percentual
  const notaSaldoReal = detalhe.usaCorteReal
    ? `<div style="font-size:0.8em; color:#7f8c8d; font-style:italic; margin-top:6px;">Saldos reais em ${new Date().toLocaleDateString("pt-BR")}, sem operações agendadas.</div>`
    : "";
  const liResumo = document.createElement("li");
  liResumo.style.cssText =
    "background:#f4f6f8; border-left:4px solid #2c3e50; padding:10px 12px; margin-bottom:12px; border-radius:4px; list-style:none;";
  liResumo.innerHTML = `
    <div style="display:flex; justify-content:space-between; gap:10px; font-size:0.9em; margin-bottom:4px;"><span>Saldo no início do mês</span><span>${valorPrivado(detalhe.saldoInicial)}</span></div>
    <div style="display:flex; justify-content:space-between; gap:10px; font-size:0.9em; margin-bottom:6px;"><span>Saldo no fim do mês</span><span>${valorPrivado(detalhe.saldoFinal)}</span></div>
    <div style="display:flex; justify-content:space-between; gap:10px; font-weight:600;"><span>Crescimento no mês</span><span style="color:${corDoSaldo(detalhe.acrescimoTotal)}">${valorPrivado(detalhe.acrescimoTotal)} (${formatarPercentual(percentual)})</span></div>
    <div style="font-size:0.8em; color:#7f8c8d; margin-top:6px;">Somente contas de Formação de Ativos.</div>
    ${notaSaldoReal}`;
  listaUl.appendChild(liResumo);

  if (detalhe.contas.length === 0) {
    const liVazio = document.createElement("li");
    liVazio.textContent = "Nenhuma movimentação nas contas de Formação de Ativos neste mês.";
    listaUl.appendChild(liVazio);
  }

  // Uma linha por conta: nome e acréscimo do mês; abaixo, a composição (só o que houve no mês)
  detalhe.contas.forEach((conta) => {
    const partes = [];
    if (conta.aportes !== 0) partes.push(`Aportes ${valorPrivado(conta.aportes)}`);
    if (conta.resgates !== 0)
      partes.push(`Resgates ${valorPrivado(-conta.resgates)}`);
    if (conta.ajustes !== 0) partes.push(`Ajustes ${valorPrivado(conta.ajustes)}`);
    if (conta.amortizacoes !== 0)
      partes.push(`Amortizações ${valorPrivado(-conta.amortizacoes)}`);
    if (conta.saldoInicialConta !== 0)
      partes.push(`Saldo inicial da conta ${valorPrivado(conta.saldoInicialConta)}`);
    if (conta.saidaEncerramento !== 0)
      partes.push(`Saldo da conta encerrada ${valorPrivado(-conta.saidaEncerramento)}`);
    if (conta.outrosEfeitos !== 0)
      partes.push(
        `Outros efeitos (operações agendadas) ${valorPrivado(conta.outrosEfeitos)}`,
      );

    const tagEncerrada = conta.encerrada
      ? '<span class="status-excluido" style="background: #95a5a6; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.75em; margin-left: 6px; font-weight: normal; vertical-align: middle;">Encerrada</span>'
      : "";

    const li = document.createElement("li");
    li.style.cssText = "padding:10px 5px; border-bottom:1px solid #eee;";
    li.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <span>${conta.nome}${tagEncerrada}</span>
        <strong style="color:${corDoSaldo(conta.acrescimo)}">${valorPrivado(conta.acrescimo)}</strong>
      </div>
      <div style="font-size:0.8em; color:#7f8c8d; margin-top:4px;">${partes.join(" · ")}</div>`;
    listaUl.appendChild(li);
  });

  if (detalhe.contasSemMovimento > 0) {
    const liSemMov = document.createElement("li");
    liSemMov.style.cssText =
      "font-size:0.8em; color:#7f8c8d; padding:10px 5px; list-style:none;";
    liSemMov.textContent =
      detalhe.contasSemMovimento === 1
        ? "1 conta sem movimentação no mês."
        : `${detalhe.contasSemMovimento} contas sem movimentação no mês.`;
    listaUl.appendChild(liSemMov);
  }

  callbackAbrir(elements.modalDetalhesFiltroRelatorio);
}

export function abrirDetalhesFiltroRelatorio(
  categoria,
  frequencia,
  date,
  callbackAbrir,
  tipoPatrimonio = null,
) {
  const mesAno = getMesAnoChave(date);
  let labelTitulo = "";

  // Card "Total" da Análise de Despesas: todas as despesas da categoria no mês,
  // com o mesmo critério do motor (totalGastoRealOrdinario / totalGastoRealCartao)
  const ehTotal = !tipoPatrimonio && frequencia === "total";
  // Janelas de despesas do cartão (Únicas, Recorrentes, Parceladas e Total): misturam todos os cartões
  const ehDespesaCartao =
    !tipoPatrimonio && categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO;

  if (tipoPatrimonio) {
    if (tipoPatrimonio === "resgate") labelTitulo = "Patrimônio: Resgates";
    else if (tipoPatrimonio === "amortizacao")
      labelTitulo = "Patrimônio: Amortização de Passivos";
    else if (tipoPatrimonio === "aporte-ativo")
      labelTitulo = "Patrimônio: Formação de Ativos";
    else labelTitulo = "Patrimônio: Recursos para Amortização";
  } else {
    const labelCat =
      categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA
        ? "Ordinárias"
        : "Cartão";

    // CORREÇÃO: Mapeamento manual para garantir o acento em Únicas
    const labelFreq =
      frequencia === "unica"
        ? "Única"
        : frequencia.charAt(0).toUpperCase() + frequencia.slice(1);

    labelTitulo = ehTotal ? `${labelCat}: Total` : `${labelCat}: ${labelFreq}s`;
  }

  elements.detalhesFiltroRelatorioTitulo.textContent = labelTitulo;
  elements.listaDetalhesFiltroRelatorioUl.innerHTML = "";

  const itens = state.transacoes
    .filter((t) => {
      if (tipoPatrimonio) {
        if (tipoPatrimonio === "resgate" || tipoPatrimonio === "amortizacao") {
          return (
            t.mesAnoReferencia === mesAno &&
            t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
            t.operacao === tipoPatrimonio
          );
        }
        const sub = state.patrimonioSubcategorias.find(
          (s) => s.id === t.patrimonioId,
        );
        const cat = sub
          ? state.patrimonioCategorias.find((c) => c.id === sub.categoriaId)
          : null;
        const naturezaEfetiva = cat ? cat.tipo : t.natureza;
        const tipoAlvo =
          tipoPatrimonio === "aporte-ativo" ? "ativo" : "passivo";
        return (
          t.mesAnoReferencia === mesAno &&
          t.tipo === CONSTS.TIPO_TRANSACAO.PATRIMONIO &&
          t.operacao === "aporte" &&
          naturezaEfetiva === tipoAlvo
        );
      }
      if (ehTotal) {
        return (
          t.mesAnoReferencia === mesAno &&
          t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA &&
          t.categoria === categoria
        );
      }
      return (
        t.mesAnoReferencia === mesAno &&
        t.categoria === categoria &&
        t.frequencia === frequencia
      );
    })
    .sort((a, b) => {
      // Totais (cartão e ordinárias): mesma ordem da lista de compras da fatura (cards.js)
      if (ehTotal) {
        const prioridade = {
          [CONSTS.FREQUENCIA.RECORRENTE]: 1,
          [CONSTS.FREQUENCIA.PARCELADA]: 2,
          [CONSTS.FREQUENCIA.UNICA]: 3,
        };
        const prioridadeA = prioridade[a.frequencia] || 4;
        const prioridadeB = prioridade[b.frequencia] || 4;
        if (prioridadeA !== prioridadeB) return prioridadeA - prioridadeB;
      }
      return b.valor - a.valor;
    });

  if (itens.length === 0) {
    elements.listaDetalhesFiltroRelatorioUl.innerHTML =
      "<li>Nenhum item encontrado.</li>";
  } else {
    // NOVO: Banner informativo no topo do modal se for o filtro de compras parceladas de cartão
    const ehParceladasCartao =
      categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
      (frequencia === CONSTS.FREQUENCIA.PARCELADA || ehTotal);

    // NOVO: O mesmo aviso vale para as despesas ordinárias parceladas (receitas ficam de fora)
    const ehParceladasOrd =
      categoria === CONSTS.CATEGORIA_DESPESA.ORDINARIA &&
      (frequencia === CONSTS.FREQUENCIA.PARCELADA || ehTotal);
    const ehParceladasComAviso = ehParceladasCartao || ehParceladasOrd;
    const rotuloUma = ehParceladasCartao ? "compra encerra" : "despesa encerra";
    const rotuloVarias = ehParceladasCartao
      ? "compras encerram"
      : "despesas encerram";

    if (ehParceladasComAviso) {
      const finalizando = itens.filter(
        (t) =>
          t.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
          t.totalParcelas &&
          t.parcelaAtual === t.totalParcelas,
      );
      if (finalizando.length > 0) {
        const totalLiberado = finalizando.reduce((s, t) => s + t.valor, 0);
        const liBanner = document.createElement("li");
        liBanner.style.cssText =
          "background:#e8f8f0; border-left:4px solid #27ae60; padding:10px 12px; margin-bottom:12px; border-radius:4px; list-style:none; display:flex; justify-content:space-between; align-items:center;";
        liBanner.innerHTML = `
          <span style="color:#27ae60; font-weight:600; font-size:0.85em;">
            🏁 ${finalizando.length} ${finalizando.length === 1 ? rotuloUma : rotuloVarias} este mês
          </span>
          <strong style="color:#27ae60; font-size:0.9em;">Liberando ${valorPrivado(totalLiberado)}</strong>
        `;
        elements.listaDetalhesFiltroRelatorioUl.appendChild(liBanner);
      }
    }

    // Janelas de despesas (Únicas, Recorrentes, Parceladas e Total, de cartão e ordinárias):
    // subtítulos dos grupos de frequência, como na janela da fatura
    const resumoGrupos = {};
    if (!tipoPatrimonio) {
      itens.forEach((item) => {
        const grupo = rotuloGrupoFrequencia(item.frequencia);
        if (!resumoGrupos[grupo])
          resumoGrupos[grupo] = { quantidade: 0, total: 0 };
        resumoGrupos[grupo].quantidade += 1;
        resumoGrupos[grupo].total += Number(item.valor) || 0;
      });
    }
    let grupoAtual = null;

    itens.forEach((item) => {
      if (!tipoPatrimonio) {
        const grupo = rotuloGrupoFrequencia(item.frequencia);
        if (grupo !== grupoAtual) {
          grupoAtual = grupo;
          const resumo = resumoGrupos[grupo];
          elements.listaDetalhesFiltroRelatorioUl.appendChild(
            criarTituloGrupoFatura(
              grupo,
              resumo.quantidade,
              valorPrivado(arredondarCentavos(resumo.total)),
            ),
          );
        }
      }

      // Identifica se este item específico está na última parcela
      const isUltimaParcela =
        ehParceladasComAviso &&
        item.frequencia === CONSTS.FREQUENCIA.PARCELADA &&
        item.totalParcelas &&
        item.parcelaAtual === item.totalParcelas;

      const tagFinaliza = isUltimaParcela
        ? '<span style="background:#e8f8f0; color:#27ae60; font-size:0.7em; font-weight:600; padding:2px 6px; border-radius:3px; margin-left:6px; vertical-align:middle;">Finaliza este mês</span>'
        : "";

      const li = document.createElement("li");
      li.style.cssText =
        "display:flex; justify-content:space-between; align-items:center; padding:10px 5px; border-bottom:1px solid #eee;";
      // Despesas do cartão: a lista mistura todos os cartões, então cada compra mostra o seu
      let linhaCartao = "";
      if (ehDespesaCartao) {
        const cartao = state.cartoes.find((c) => c.id === item.cartaoId);
        const nomeCartao = cartao ? cartao.nome : "Cartão desconhecido";
        linhaCartao = `<small style="flex-basis:100%; color:#7f8c8d; font-size:0.8em; margin-top:2px;">${nomeCartao}</small>`;
      }

      li.innerHTML = `
        <div style="display:flex; align-items:center; flex-wrap:wrap;">
          <span>${item.nome}</span>
          ${tagFinaliza}
          ${linhaCartao}
        </div>
        <strong>${valorPrivado(item.valor)}</strong>`;
      elements.listaDetalhesFiltroRelatorioUl.appendChild(li);
    });
  }
  callbackAbrir(elements.modalDetalhesFiltroRelatorio);
}
