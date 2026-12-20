import { elements } from "./elements.js";
import { state } from "./state.js";
import { CONSTS } from "./constants.js";
import { db } from "./firebase-config.js"; // Adicionado para a função funcionar

export function formatCurrency(value) {
  // Resíduos de centavos (abaixo de meio centavo) são exibidos como zero, nunca como "-R$ 0,00"
  if (Math.abs(value) < 0.005) value = 0;
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * Valor em reais formatado e marcado como privado, para uso em HTML montado por innerHTML.
 * Leva duas partes: o valor real (.valor-real) e o placeholder fixo (.valor-oculto, "R$ ●●●●●●").
 * Com o olho fechado (.values-hidden no body), o CSS esconde o valor real e mostra o placeholder no lugar, na mesma cor.
 * Não usar em textContent, no PDF, em mensagens nem em campos de formulário: nesses casos, usar formatCurrency.
 */
export function valorPrivado(value) {
  return `<span class="valor-privado"><span class="valor-real">${formatCurrency(value)}</span><span class="valor-oculto">R$ ●●●●●●</span></span>`;
}

/**
 * Grupos de frequência nas listas de compras da fatura (janela da fatura e "Cartão: Total" dos Relatórios):
 * rótulo do grupo de cada compra. A ordem dos grupos vem da ordenação de cada lista
 * (Recorrentes, Parceladas, Únicas e, por último, as compras sem frequência gravada, em "Outras").
 */
export function rotuloGrupoFrequencia(frequencia) {
  if (frequencia === CONSTS.FREQUENCIA.RECORRENTE) return "Recorrentes";
  if (frequencia === CONSTS.FREQUENCIA.PARCELADA) return "Parceladas";
  if (frequencia === CONSTS.FREQUENCIA.UNICA) return "Únicas";
  return "Outras";
}

/**
 * Subtítulo de um grupo nas listas de compras da fatura: rótulo, quantidade e subtotal (já formatado).
 * Não tem a classe "transaction-item", por isso os cliques da lista o ignoram.
 */
export function criarTituloGrupoFatura(rotulo, quantidade, subtotalHtml) {
  const li = document.createElement("li");
  li.className = "grupo-fatura-titulo";
  li.innerHTML = `<span>${rotulo} · ${quantidade}</span><span>${subtotalHtml}</span>`;
  return li;
}

/**
 * Arredonda um valor em reais para centavos, eliminando os resíduos das contas com casas decimais
 * (ex.: 0,30 - (0,10 + 0,20) = -0,0000000000000000555). O "+ 0" elimina o zero negativo (-0).
 */
export function arredondarCentavos(valor) {
  return Math.round((Number(valor) || 0) * 100) / 100 + 0;
}

/**
 * Três cores dos saldos: verde (positivo), vermelho (negativo) e azul (exatamente zero), como no Saldo do mês da sidebar.
 */
export function corDoSaldo(valor) {
  return valor > 0 ? "#27ae60" : valor < 0 ? "#e74c3c" : "#3498db";
}

/**
 * Percentual com duas casas e o símbolo %, sem "-0.00%": resíduos abaixo de meio centésimo são escritos como zero.
 */
export function formatarPercentual(valor) {
  const arredondado = Math.round((Number(valor) || 0) * 100) / 100 + 0;
  return `${arredondado.toFixed(2)}%`;
}

export function getMesAnoChave(date) {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${year}-${month}`;
}

export function parseDateString(dateString) {
  if (!dateString) return null;
  const parts = dateString.split("-");
  if (parts.length === 2)
    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1);
  else if (parts.length === 3)
    return new Date(
      parseInt(parts[0]),
      parseInt(parts[1]) - 1,
      parseInt(parts[2]),
    );
  return null;
}

export function calcularTotalAjustes(cartaoId, mesAno) {
  return state.ajustesFatura
    .filter((a) => a.cartaoId === cartaoId && a.mesAnoReferencia === mesAno)
    .reduce((total, a) => total + a.valor, 0);
}

export function isOrcamentoFechado(orcamentoId, mesAno) {
  return state.orcamentosFechados.some(
    (o) => o.orcamentoId === orcamentoId && o.mesAno === mesAno,
  );
}

export function hideSpinner() {
  if (elements.loadingSpinnerOverlay) {
    elements.loadingSpinnerOverlay.classList.add("hidden");
  }
}

// FUNÇÃO MOVIDA PARA CÁ PARA CORRIGIR O ERRO DE IMPORTAÇÃO
export async function registrarUltimaAlteracao() {
  if (!state.currentUser) return;
  try {
    const userDocRef = db.collection("users").doc(state.currentUser.uid);
    await userDocRef.set(
      {
        lastModified: firebase.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    console.log("Timestamp de última alteração registrado no Firestore.");
  } catch (error) {
    console.error("Erro ao registrar timestamp de última alteração:", error);
  }
}
