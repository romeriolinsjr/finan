export const CONSTS = {
  TIPO_TRANSACAO: {
    RECEITA: "receita",
    DESPESA: "despesa",
    PATRIMONIO: "patrimonio",
    TRANSPORTE: "transporte", // Transporte de saldo entre um mês e o seguinte (não é receita nem despesa)
    AJUSTE_SALDO: "ajuste_saldo", // Ajuste de saldo do mês (um por mês; não é receita nem despesa)
  },
  SUBTIPO_PATRIMONIO: {
    ATIVO: "ativo",
    AMORTIZACAO: "passivo", // Mantido 'passivo' para compatibilidade com Firebase
  },
  OPERACAO_PATRIMONIO: {
    APORTE: "aporte",
    RESGATE: "resgate",
    AJUSTE: "ajuste",
    AMORTIZACAO: "amortizacao",
  },
  CATEGORIA_DESPESA: {
    ORDINARIA: "ordinaria",
    CARTAO_CREDITO: "cartao_credito",
  },
  FREQUENCIA: {
    UNICA: "unica",
    RECORRENTE: "recorrente",
    PARCELADA: "parcelada",
  },
  CADASTRO_PARCELA: {
    VALOR_TOTAL: "valor_total",
    VALOR_PARCELA: "valor_parcela",
  },
  ACAO_SERIE: { EXCLUIR: "excluir", EDITAR: "editar" },
  TIPO_RENDERIZACAO: {
    RECEITA: "receita_individual",
    DESPESA: "despesa_ordinaria",
    FATURA: "fatura_cartao",
    ORCAMENTO: "orcamento",
    PATRIMONIO: "patrimonio",
    TRANSPORTE: "transporte_saldo",
    AJUSTE_SALDO: "ajuste_saldo",
  },
  RECORRENCIA_MESES: 60,
};
