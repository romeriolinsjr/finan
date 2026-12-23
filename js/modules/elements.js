export const elements = {
  loadingSpinnerOverlay: document.getElementById("loading-spinner-overlay"),
  btnToggleSidebar: document.getElementById("btnToggleSidebar"),
  modalOverlay: document.getElementById("modalOverlay"),
  bodyEl: document.body,
  prevMonthBtn: document.getElementById("prevMonthBtn"),
  nextMonthBtn: document.getElementById("nextMonthBtn"),
  monthPicker: document.getElementById("monthPicker"),
  btnQuickAddOrdinary: document.getElementById("btnQuickAddOrdinary"),
  btnGoToToday: document.getElementById("btnGoToToday"),
  btnFecharTodosOrcamentos: document.getElementById("btnFecharTodosOrcamentos"),
  currentMonthDisplay: document.getElementById("currentMonthDisplay"),
  totalReceitasDisplay: document.getElementById("totalReceitas"),
  totalDespesasDisplay: document.getElementById("totalDespesas"),
  saldoMesDisplay: document.getElementById("saldoMes"),
  listaTransacoesUl: document.getElementById("listaTransacoes"),
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  btnDeepSearch: document.getElementById("btnDeepSearch"),
  modalDetalhesSerie: document.getElementById("modalDetalhesSerie"),
  modalDetalhesSerieTitulo: document.getElementById("modalDetalhesSerieTitulo"),
  listaDetalhesSerieUl: document.getElementById("listaDetalhesSerie"),
  btnDespesasTerceiros: document.getElementById("btnDespesasTerceiros"),
  btnAbrirConsultaTerceiros: document.getElementById(
    "btnAbrirConsultaTerceiros",
  ),
  // ADICIONADO:
  modalEditarDivida: document.getElementById("modalEditarDivida"),
  modalEditarDividaTitulo: document.getElementById("modalEditarDividaTitulo"),
  dividaEditIdInput: document.getElementById("dividaEditId"),
  dividaEditSerieIdInput: document.getElementById("dividaEditSerieId"),
  dividaEditContextoInput: document.getElementById("dividaEditContexto"),
  nomeDividaEditInput: document.getElementById("nomeDividaEdit"),
  valorDividaEditInput: document.getElementById("valorDividaEdit"),
  btnCancelarEdicaoDivida: document.getElementById("btnCancelarEdicaoDivida"),
  btnSalvarEdicaoDivida: document.getElementById("btnSalvarEdicaoDivida"),
  modalCadastrarPessoa: document.getElementById("modalCadastrarPessoa"),
  nomePessoaInputModal: document.getElementById("nomePessoaInputModal"),
  btnSalvarPessoaModal: document.getElementById("btnSalvarPessoaModal"),
  modalNovaTransacao: document.getElementById("modalNovaTransacao"),
  btnContextTransacoes: document.getElementById("btnContextTransacoes"),
  btnAbrirModalNovaTransacaoHome: document.getElementById(
    "btnAbrirModalNovaTransacaoHome",
  ),
  headerContextTransacoes: document.getElementById("headerContextTransacoes"),
  headerContextPatrimonio: document.getElementById("headerContextPatrimonio"),
  containerBuscaTransacoes: document.getElementById("containerBuscaTransacoes"),
  tipoTransacaoSelect: document.getElementById("tipoTransacao"),
  nomeTransacaoInput: document.getElementById("nomeTransacao"),
  btnSalvarTransacao: document.getElementById("btnSalvarTransacao"),
  modalHeaderNovaTransacao: document.getElementById("modalNovaTransacaoTitulo"),

  // Containers de Seção (Cascata)
  blocoPessoaTerceiros: document.getElementById("blocoPessoaTerceiros"),
  pessoaSelect: document.getElementById("pessoaSelect"),
  secaoReceita: document.getElementById("secaoReceita"),
  secaoCategoriaDespesa: document.getElementById("secaoCategoriaDespesa"),
  secaoDespesaOrdinaria: document.getElementById("secaoDespesaOrdinaria"),
  secaoDespesaCartao: document.getElementById("secaoDespesaCartao"),
  secaoPatrimonio: document.getElementById("secaoPatrimonio"),

  // Campos de Patrimônio (Sincronizados Fase 2)
  selectTransacaoPatrimonioSub: document.getElementById(
    "selectTransacaoPatrimonioSub",
  ),
  operacaoPatrimonioSelect: document.getElementById("operacaoPatrimonio"),
  naturezaPatrimonioSelect: document.getElementById("naturezaPatrimonioSelect"),
  frequenciaPatrimonio: document.getElementById("frequenciaPatrimonio"),
  containerTipoCadastroPatrimonio: document.getElementById(
    "containerTipoCadastroPatrimonio",
  ),
  tipoCadastroParcelaPatrimonio: document.getElementById(
    "tipoCadastroParcelaPatrimonio",
  ),
  camposParceladoPatrimonio: document.getElementById(
    "camposParceladoPatrimonio",
  ),
  qtdParcelasPatrimonio: document.getElementById("qtdParcelasPatrimonio"),
  parcelaAtualPatrimonio: document.getElementById("parcelaAtualPatrimonio"),
  valorPatrimonio: document.getElementById("valorPatrimonio"),
  dataPatrimonio: document.getElementById("dataPatrimonio"),

  // Campos de Receita
  valorReceita: document.getElementById("valorReceita"),
  dataEntradaReceita: document.getElementById("dataEntradaReceita"),
  frequenciaReceita: document.getElementById("frequenciaReceita"),
  containerTipoCadastroReceita: document.getElementById(
    "containerTipoCadastroReceita",
  ),
  tipoCadastroParcelaReceita: document.getElementById(
    "tipoCadastroParcelaReceita",
  ),
  camposParceladaReceita: document.getElementById("camposParceladaReceita"),
  qtdParcelasReceita: document.getElementById("qtdParcelasReceita"),
  parcelaAtualReceita: document.getElementById("parcelaAtualReceita"),

  // Campos de Despesa Comuns
  categoriaDespesa: document.getElementById("categoriaDespesa"),

  // Campos de Despesa Ordinária
  frequenciaDespesaOrd: document.getElementById("frequenciaDespesaOrd"),
  valorDespesaOrd: document.getElementById("valorDespesaOrd"),
  dataVencimentoDespesaOrd: document.getElementById("dataVencimentoDespesaOrd"),
  camposParceladaOrd: document.getElementById("camposParceladaOrd"),
  containerTipoCadastroOrd: document.getElementById("containerTipoCadastroOrd"),
  tipoCadastroParcelaOrd: document.getElementById("tipoCadastroParcelaOrd"),
  qtdParcelasOrd: document.getElementById("qtdParcelasOrd"),
  parcelaAtualOrd: document.getElementById("parcelaAtualOrd"),

  // Campos de Despesa Cartão
  cartaoDespesa: document.getElementById("cartaoDespesa"),
  orcamentoVinculado: document.getElementById("orcamentoVinculado"),
  containerOrcamentoVinculado: document.getElementById(
    "containerOrcamentoVinculado",
  ),
  frequenciaDespesaCartao: document.getElementById("frequenciaDespesaCartao"),
  containerTipoCadastroCartao: document.getElementById(
    "containerTipoCadastroCartao",
  ),
  valorDespesaCartao: document.getElementById("valorDespesaCartao"),
  camposParcelamentoCartao: document.getElementById("camposParcelamentoCartao"),
  tipoCadastroParcelaCartao: document.getElementById(
    "tipoCadastroParcelaCartao",
  ),
  qtdParcelasCartao: document.getElementById("qtdParcelasCartao"),
  parcelaAtualCartao: document.getElementById("parcelaAtualCartao"),
  btnGerenciarCartoes: document.getElementById("btnGerenciarCartoes"),
  btnMenuOrcamentos: document.getElementById("btnMenuOrcamentos"),
  modalCadastrarCartao: document.getElementById("modalCadastrarCartao"),
  modalCartaoTitulo: document.getElementById("modalCartaoTitulo"),
  nomeCartaoInputModal: document.getElementById("nomeCartao"),
  diaVencimentoFaturaInputModal: document.getElementById("diaVencimentoFatura"),
  btnSalvarCartaoModalBtn: document.getElementById("btnSalvarCartaoModal"),
  cartaoEditIdInput: document.getElementById("cartaoEditId"),
  modalDetalhesFaturaCartao: document.getElementById(
    "modalDetalhesFaturaCartao",
  ),
  faturaCartaoNomeTitulo: document.getElementById("faturaCartaoNomeTitulo"),
  faturaMesTitulo: document.getElementById("faturaMesTitulo"),
  faturaCartaoDataVencimento: document.getElementById(
    "faturaCartaoDataVencimento",
  ),
  listaComprasFaturaCartaoUl: document.getElementById(
    "listaComprasFaturaCartao",
  ),
  btnAddDespesaFromFatura: document.getElementById("btnAddDespesaFromFatura"),
  btnAjustesFatura: document.getElementById("btnAjustesFatura"),
  btnFaturaAnterior: document.getElementById("btnFaturaAnterior"),
  btnFaturaProxima: document.getElementById("btnFaturaProxima"),
  modalCadastrarOrcamento: document.getElementById("modalCadastrarOrcamento"),
  modalFormOrcamentoTitulo: document.getElementById("modalFormOrcamentoTitulo"),
  orcamentoEditIdInput: document.getElementById("orcamentoEditId"),
  nomeOrcamentoInput: document.getElementById("nomeOrcamento"),
  valorOrcamentoInput: document.getElementById("valorOrcamento"),
  diaOrcamentoInput: document.getElementById("diaOrcamento"),
  btnSalvarOrcamento: document.getElementById("btnSalvarOrcamento"),
  modalDetalhesOrcamento: document.getElementById("modalDetalhesOrcamento"),
  orcamentoDetalhesTitulo: document.getElementById("orcamentoDetalhesTitulo"),
  orcamentoDetalhesTotal: document.getElementById("orcamentoDetalhesTotal"),
  orcamentoDetalhesGasto: document.getElementById("orcamentoDetalhesGasto"),
  orcamentoDetalhesRestante: document.getElementById(
    "orcamentoDetalhesRestante",
  ),
  listaGastosOrcamento: document.getElementById("listaGastosOrcamento"),
  // NOVO: Elementos do Ajuste Rápido de Saldo do Orçamento (Alvo 🎯)
  modalAjustarSaldoOrcamento: document.getElementById(
    "modalAjustarSaldoOrcamento",
  ),
  tituloModalAjustarSaldo: document.getElementById("tituloModalAjustarSaldo"),
  ajusteSaldoOrcamentoId: document.getElementById("ajusteSaldoOrcamentoId"),
  ajusteSaldoMesAno: document.getElementById("ajusteSaldoMesAno"),
  gastoAtualOrcamentoAjuste: document.getElementById(
    "gastoAtualOrcamentoAjuste",
  ),
  previstoAtualOrcamentoAjuste: document.getElementById(
    "previstoAtualOrcamentoAjuste",
  ),
  inputNovoSaldoDesejado: document.getElementById("inputNovoSaldoDesejado"),
  btnAjustarSaldoApenasEste: document.getElementById(
    "btnAjustarSaldoApenasEste",
  ),
  btnAjustarSaldoEsteEFuturos: document.getElementById(
    "btnAjustarSaldoEsteEFuturos",
  ),
  modalAjustesFatura: document.getElementById("modalAjustesFatura"),
  modalAjustesFaturaTitulo: document.getElementById("modalAjustesFaturaTitulo"),
  descricaoAjusteInput: document.getElementById("descricaoAjuste"),
  valorAjusteInput: document.getElementById("valorAjuste"),
  btnSalvarAjuste: document.getElementById("btnSalvarAjuste"),
  listaAjustesFaturaUl: document.getElementById("listaAjustesFatura"),
  totalAjustesValorSpan: document.getElementById("totalAjustesValor"),
  modalConfirmarAcaoSerie: document.getElementById("modalConfirmarAcaoSerie"),
  modalConfirmarAcaoSerieTitulo: document.getElementById(
    "modalConfirmarAcaoSerieTitulo",
  ),
  modalConfirmarAcaoSerieTexto: document.getElementById(
    "modalConfirmarAcaoSerieTexto",
  ),
  btnAcaoSerieApenasEsta: document.getElementById("btnAcaoSerieApenasEsta"),
  btnAcaoSerieToda: document.getElementById("btnAcaoSerieToda"),
  btnRelatorios: document.getElementById("btnRelatorios"),
  // CONTEXTO RELATÓRIOS HOME
  containerRelatorioHome: document.getElementById("containerRelatorioHome"),
  relatorioCorpoHome: document.getElementById("relatorioCorpoHome"),
  btnDownloadPDFHome: document.getElementById("btnDownloadPDFHome"),
  // CONTEXTO TRACKER HOME
  containerWeeklyTrackerHome: document.getElementById(
    "containerWeeklyTrackerHome",
  ),
  trackerTabsContainerHome: document.getElementById("trackerTabsContainerHome"),
  trackerCorpoHome: document.getElementById("trackerCorpoHome"),
  // CONTEXTO TERCEIROS HOME
  containerTerceirosHome: document.getElementById("containerTerceirosHome"),
  resumoDividasTerceirosHome: document.getElementById(
    "resumoDividasTerceirosHome",
  ),
  listaDividasTerceirosHomeUl: document.getElementById(
    "listaDividasTerceirosHome",
  ),
  btnAbrirConsultaPessoasHome: document.getElementById(
    "btnAbrirConsultaPessoasHome",
  ),
  btnAbrirCadastroTerceirosHome: document.getElementById(
    "btnAbrirCadastroTerceirosHome",
  ),
  // CONTEXTO ORÇAMENTOS HOME
  containerOrcamentosHome: document.getElementById("containerOrcamentosHome"),
  listaOrcamentosHomeUl: document.getElementById("listaOrcamentosHome"),
  btnAbrirModalCadastroOrcamentoHome: document.getElementById(
    "btnAbrirModalCadastroOrcamentoHome",
  ),
  // CONTEXTO CARTÕES HOME
  containerCartoesHome: document.getElementById("containerCartoesHome"),
  listaCartoesHomeUl: document.getElementById("listaCartoesHome"),
  cartoesTabBtns: document.querySelectorAll(".cartoes-tab-btn"),
  btnAbrirModalCadastroCartaoHome: document.getElementById(
    "btnAbrirModalCadastroCartaoHome",
  ),
  modalDetalhesFiltroRelatorio: document.getElementById(
    "modalDetalhesFiltroRelatorio",
  ),
  detalhesFiltroRelatorioTitulo: document.getElementById(
    "detalhesFiltroRelatorioTitulo",
  ),
  listaDetalhesFiltroRelatorioUl: document.getElementById(
    "listaDetalhesFiltroRelatorio",
  ),
  modalAuth: document.getElementById("modalAuth"),
  modalAuthTitulo: document.getElementById("modalAuthTitulo"),
  authFeedback: document.getElementById("authFeedback"),
  emailInput: document.getElementById("emailInput"),
  passwordInput: document.getElementById("passwordInput"),
  btnAuthAction: document.getElementById("btnAuthAction"),
  btnToggleAuthMode: document.getElementById("btnToggleAuthMode"),
  btnLogout: document.getElementById("btnLogout"),
  sidebarFooter: document.querySelector(".sidebar-footer"),
  lastUpdatedDisplay: document.getElementById("lastUpdatedDisplay"),
  btnBaixarBackup: document.getElementById("btnBaixarBackup"),
  lembreteBackupDisplay: document.getElementById("lembreteBackupDisplay"),
  btnToggleVisibility: document.getElementById("btnToggleVisibility"),
  btnResendVerification: document.getElementById("btnResendVerification"),
  btnSairAuth: document.getElementById("btnSairAuth"),
  // ... (mantenha os outros)
  modalGerenciarPessoas: document.getElementById("modalGerenciarPessoas"),
  listaPessoasCadastradasUl: document.getElementById("listaPessoasCadastradas"),
  btnAbrirModalCadastroPessoaDirect: document.getElementById(
    "btnAbrirModalCadastroPessoaDirect",
  ),
  modalConfirmarExclusaoCartao: document.getElementById(
    "modalConfirmarExclusaoCartao",
  ),
  infoUltimaCompraCartao: document.getElementById("infoUltimaCompraCartao"),
  dataCorteExclusaoCartao: document.getElementById("dataCorteExclusaoCartao"),
  btnConfirmarSoftDeleteCartao: document.getElementById(
    "btnConfirmarSoftDeleteCartao",
  ),

  // NOVO: Elementos do Soft Delete Temporal de Patrimônio
  modalConfirmarExclusaoPatrimonio: document.getElementById(
    "modalConfirmarExclusaoPatrimonio",
  ),
  infoUltimaMovimentacaoPatrimonio: document.getElementById(
    "infoUltimaMovimentacaoPatrimonio",
  ),
  dataCorteExclusaoPatrimonio: document.getElementById(
    "dataCorteExclusaoPatrimonio",
  ),
  btnConfirmarSoftDeletePatrimonio: document.getElementById(
    "btnConfirmarSoftDeletePatrimonio",
  ),
  auditMinhasCompras: document.getElementById("auditMinhasCompras"),
  auditTerceiros: document.getElementById("auditTerceiros"),
  auditTotalEsperado: document.getElementById("auditTotalEsperado"),
  inputValorBanco: document.getElementById("inputValorBanco"),
  resultadoDiferenca: document.getElementById("resultadoDiferenca"),
  checkFaturaConferida: document.getElementById("checkFaturaConferida"),
  modalConfirmarEscopoOrcamento: document.getElementById(
    "modalConfirmarEscopoOrcamento",
  ),
  btnOrcamentoApenasEste: document.getElementById("btnOrcamentoApenasEste"),
  btnOrcamentoEsteEFuturos: document.getElementById("btnOrcamentoEsteEFuturos"),
  btnOrcamentoCancelar: document.getElementById("btnOrcamentoCancelar"),
  modalConfirmarExclusaoEscopoOrcamento: document.getElementById(
    "modalConfirmarExclusaoEscopoOrcamento",
  ),
  btnExcluirOrcamentoApenasEste: document.getElementById(
    "btnExcluirOrcamentoApenasEste",
  ),
  btnExcluirOrcamentoEsteEFuturos: document.getElementById(
    "btnExcluirOrcamentoEsteEFuturos",
  ),
  btnExcluirOrcamentoCancelar: document.getElementById(
    "btnExcluirOrcamentoCancelar",
  ),
  userEmailDisplay: document.getElementById("userEmailDisplay"),
  homeTabBtns: document.querySelectorAll(".home-tab-btn"),
  // =========================================
  //        ELEMENTOS DO WEEKLY TRACKER
  // =========================================
  btnWeeklyTracker: document.getElementById("btnWeeklyTracker"),

  // Modal de Configuração de Ciclo
  modalConfigCiclo: document.getElementById("modalConfigCiclo"),
  modalConfigCicloTitulo: document.getElementById("modalConfigCicloTitulo"),
  cicloEditIdInput: document.getElementById("cicloEditId"),
  dataInicioCicloInput: document.getElementById("dataInicioCiclo"),
  dataFimCicloInput: document.getElementById("dataFimCiclo"),
  btnSalvarConfigCiclo: document.getElementById("btnSalvarConfigCiclo"),
  // PATRIMÔNIO
  btnMenuPatrimonio: document.getElementById("btnMenuPatrimonio"),

  // Modal Categoria (Pai)
  modalCadastrarPatrimonioCategoria: document.getElementById(
    "modalCadastrarPatrimonioCategoria",
  ),
  tituloModalPatCategoria: document.getElementById("tituloModalPatCategoria"),
  patCategoriaEditIdInput: document.getElementById("patCategoriaEditId"),
  nomePatCategoriaInput: document.getElementById("nomePatCategoria"),
  tipoPatCategoriaSelect: document.getElementById("tipoPatCategoria"),
  btnSalvarPatrimonioCategoria: document.getElementById(
    "btnSalvarPatrimonioCategoria",
  ),

  // Modal Sub-categoria (Filho)
  modalCadastrarPatrimonioSubcategoria: document.getElementById(
    "modalCadastrarPatrimonioSubcategoria",
  ),
  tituloModalPatSubcategoria: document.getElementById(
    "tituloModalPatSubcategoria",
  ),
  patSubcategoriaEditIdInput: document.getElementById("patSubcategoriaEditId"),
  selectCategoriaPai: document.getElementById("selectCategoriaPai"),
  nomePatSubcategoriaInput: document.getElementById("nomePatSubcategoria"),
  saldoInicialPatrimonioInput: document.getElementById(
    "saldoInicialPatrimonio",
  ),
  mesAnoCriacaoPatrimonioInput: document.getElementById(
    "mesAnoCriacaoPatrimonio",
  ),
  btnSalvarPatrimonioSubcategoria: document.getElementById(
    "btnSalvarPatrimonioSubcategoria",
  ),
  // DETALHES DO PATRIMÔNIO (HISTÓRICO)
  modalDetalhesPatrimonio: document.getElementById("modalDetalhesPatrimonio"),
  tituloDetalhesPatrimonio: document.getElementById("tituloDetalhesPatrimonio"),
  btnPatrimonioExtratoAnterior: document.getElementById(
    "btnPatrimonioExtratoAnterior",
  ),
  btnPatrimonioExtratoProximo: document.getElementById(
    "btnPatrimonioExtratoProximo",
  ),
  subtituloMesExtratoPatrimonio: document.getElementById(
    "subtituloMesExtratoPatrimonio",
  ),
  listaHistoricoPatrimonioUl: document.getElementById(
    "listaHistoricoPatrimonio",
  ),
  containerNomeAmortizacao: document.getElementById("containerNomeAmortizacao"),
  nomeAmortizacaoInput: document.getElementById("nomeAmortizacao"),
  // ELEMENTOS PATRIMÔNIO NA HOME
  containerPatrimonioHome: document.getElementById("containerPatrimonioHome"),
  listaPatrimonioHierarquicaHome: document.getElementById(
    "listaPatrimonioHierarquicaHome",
  ),
  valorPatrimonioLiquidoHome: document.getElementById(
    "valorPatrimonioLiquidoHome",
  ),
  btnToggleVisaoPatrimonio: document.getElementById("btnToggleVisaoPatrimonio"),
  btnHomeNovaCategoriaPat: document.getElementById("btnHomeNovaCategoriaPat"),
  btnHomeNovoItemPat: document.getElementById("btnHomeNovoItemPat"),
  // TRANSPORTE DE SALDO (botão no Resumo Financeiro e formulário próprio)
  btnTransporteSaldo: document.getElementById("btnTransporteSaldo"),
  modalTransporteSaldo: document.getElementById("modalTransporteSaldo"),
  tituloModalTransporteSaldo: document.getElementById(
    "tituloModalTransporteSaldo",
  ),
  textoMesesTransporte: document.getElementById("textoMesesTransporte"),
  rotuloSaldoMesOrigemTransporte: document.getElementById(
    "rotuloSaldoMesOrigemTransporte",
  ),
  saldoMesOrigemTransporte: document.getElementById("saldoMesOrigemTransporte"),
  linhaTransporteAtual: document.getElementById("linhaTransporteAtual"),
  valorTransporteAtual: document.getElementById("valorTransporteAtual"),
  radioTransporteSobra: document.getElementById("radioTransporteSobra"),
  radioTransporteDeficit: document.getElementById("radioTransporteDeficit"),
  valorTransporteSaldo: document.getElementById("valorTransporteSaldo"),
  dataTransporteSaldo: document.getElementById("dataTransporteSaldo"),
  btnSalvarTransporteSaldo: document.getElementById("btnSalvarTransporteSaldo"),
  // AJUSTE DE SALDO (botão no Resumo Financeiro e formulário próprio)
  btnAjusteSaldo: document.getElementById("btnAjusteSaldo"),
  modalAjusteSaldo: document.getElementById("modalAjusteSaldo"),
  textoMesAjusteSaldo: document.getElementById("textoMesAjusteSaldo"),
  saldoMesAjusteSaldo: document.getElementById("saldoMesAjusteSaldo"),
  valorAtualAjusteSaldo: document.getElementById("valorAtualAjusteSaldo"),
  radioAjusteAcrescimo: document.getElementById("radioAjusteAcrescimo"),
  radioAjusteReducao: document.getElementById("radioAjusteReducao"),
  valorAjusteSaldo: document.getElementById("valorAjusteSaldo"),
  novoAjusteSaldo: document.getElementById("novoAjusteSaldo"),
  btnCalcularAjusteSaldo: document.getElementById("btnCalcularAjusteSaldo"),
  blocoSaldoContaAjusteSaldo: document.getElementById(
    "blocoSaldoContaAjusteSaldo",
  ),
  saldoContaAjusteSaldo: document.getElementById("saldoContaAjusteSaldo"),
  btnSalvarAjusteSaldo: document.getElementById("btnSalvarAjusteSaldo"),
  // SETAS DE MÊS DO RESUMO FINANCEIRO (sidebar)
  btnResumoMesAnterior: document.getElementById("btnResumoMesAnterior"),
  btnResumoMesSeguinte: document.getElementById("btnResumoMesSeguinte"),
  resumoMesAtual: document.getElementById("resumoMesAtual"),
};
