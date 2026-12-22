export const state = {
  // Nasce no dia 1 do mês atual: somar meses a partir dos dias 29, 30 ou 31 pularia meses (ex.: 31/01 + 1 mês = 03/03)
  currentDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  reportDate: new Date(),
  isDuringRegistration: false,
  carregamentoInicialConcluido: false, // Enquanto false, as escutas do Firebase só guardam os dados, sem redesenhar a tela (abertura do app)
  transacoes: [],
  cartoes: [],
  ajustesFatura: [],
  orcamentos: [],
  orcamentosFechados: [],
  dividasTerceiros: [],
  pessoas: [],
  currentFaturaDate: null,
  dividasTerceirosDate: new Date(),
  currentPatrimonioExtratoDate: null, // Âncora temporal exclusiva do extrato de patrimônio
  isEditMode: false,
  editingTransactionId: null,
  editingSerieId: null,
  isCartaoEditMode: false,
  isQuickAddMode: false,
  isModoTerceiros: false,
  isRegisterMode: false,
  currentUser: null,
  openModals: [],
  areValuesHidden: false,
  // NOVAS VARIÁVEIS:
  isPessoaEditMode: false,
  editingPessoaId: null,
  mesesCarregados: [], // Armazena chaves como "2024-05" para controle de cache
  activeUnsubscribers: [], // Armazena as funções de limpeza das escutas do Firebase
  // WEEKLY TRACKER:
  ciclosTracker: [], // Armazena os ciclos ativos (Ciclo 1 e Ciclo 2)
  trackerActiveTabIndex: null, // Controla qual aba de ciclo está visível (0 ou 1)
  homeActiveTab: "gerais", // Define a aba ativa na tela inicial (gerais ou patrimoniais)
  cartoesAbaAtiva: "minhas", // Aba ativa em Cartões de crédito ("minhas" ou "totais"); mantida ao trocar de mês ou de menu
  faturaComTerceiros: false, // A janela da fatura lista também as compras de terceiros (aberta pela aba "Despesas totais" de Cartões de crédito)
  pessoasTerceirosExpandidas: [], // IDs das pessoas com a lista aberta em Despesas de terceiros (mantidas ao redesenhar e ao trocar de mês)
  modoVisualizacao: "lista", // Define se a Home mostra "lista" de transações ou "gestao-patrimonio"
  faturasConferidas: [], // Armazena registros de faturas que foram conferidas pelo usuário
  // PATRIMÔNIO:
  patrimonioCategorias: [], // Categorias Pai (ex: Reserva, Renda Fixa)
  patrimonioSubcategorias: [], // Sub-categorias (ex: Nubank, CDB Inter) vinculadas aos Pais
  patrimonioVisaoProjetada: false, // NOVO: false = Saldo Real (padrão), true = Saldo Projetado
};
