// TRANSPORTE DE SALDO
// Leva a sobra (ou o déficit) de um mês para o mês seguinte, sem contar como receita nem despesa.
// Cada transporte são dois documentos na coleção "transacoes", ligados pelo mesmo transporteId:
// o lado de ENVIO, no mês de origem, e o lado de RECEBIMENTO, no mês seguinte.
// O efeito de cada lado no Saldo do mês é calculado pelo motor (efeitoDoTransporteNoSaldo, em reports.js).
import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  formatCurrency,
  getMesAnoChave,
  parseDateString,
  registrarUltimaAlteracao,
  arredondarCentavos,
} from "./utils.js";
import { obterDadosFinanceirosAgrupados } from "./reports.js";

function nomeDoMes(mesAno) {
  return parseDateString(mesAno).toLocaleString("pt-BR", { month: "long" });
}

function nomeDoMesComAno(mesAno) {
  return `${nomeDoMes(mesAno)} de ${mesAno.substring(0, 4)}`;
}

// Mês seguinte, sempre a partir do dia 1 (sem transbordo de mês)
export function obterMesSeguinte(mesAno) {
  const data = parseDateString(mesAno);
  data.setMonth(data.getMonth() + 1);
  return getMesAnoChave(data);
}

function nomesDoTransporte(sentido, mesAnoOrigem, mesAnoDestino) {
  const origem = nomeDoMes(mesAnoOrigem);
  const destino = nomeDoMes(mesAnoDestino);
  return sentido === "deficit"
    ? {
        envio: `Déficit coberto por ${destino}`,
        recebimento: `Déficit herdado de ${origem}`,
      }
    : {
        envio: `Saldo transportado para ${destino}`,
        recebimento: `Saldo recebido de ${origem}`,
      };
}

// Data local do dispositivo (e não toISOString, que usa o fuso UTC)
function dataLocalHoje() {
  const hoje = new Date();
  return (
    hoje.getFullYear() +
    "-" +
    String(hoje.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(hoje.getDate()).padStart(2, "0")
  );
}

// Lado de envio do mês de origem (no máximo um por mês)
function obterEnvioDoMes(mesAnoOrigem) {
  return state.transacoes.find(
    (t) =>
      t.tipo === CONSTS.TIPO_TRANSACAO.TRANSPORTE &&
      t.papel === "envio" &&
      t.mesAnoReferencia === mesAnoOrigem,
  );
}

/**
 * Abre o formulário do transporte a partir do mês de origem (que precisa estar carregado na memória).
 * Se o mês já tiver um transporte, o formulário passa a editá-lo.
 * O valor sugerido é sempre o necessário para zerar o Saldo do mês de origem.
 */
export function abrirModalTransporteSaldo(mesAnoOrigem, callbackAbrir) {
  if (!elements.modalTransporteSaldo) return;

  const mesAnoDestino = obterMesSeguinte(mesAnoOrigem);
  const envioAtual = obterEnvioDoMes(mesAnoOrigem);
  const dados = obterDadosFinanceirosAgrupados(parseDateString(mesAnoOrigem));

  // Sugestão com sinal: positiva = sobra a transportar; negativa = déficit a cobrir
  const sugestao = arredondarCentavos(
    dados.saldoFinal + dados.transporteEnviado,
  );

  elements.modalTransporteSaldo.dataset.mesAnoOrigem = mesAnoOrigem;
  elements.modalTransporteSaldo.dataset.transporteId = envioAtual
    ? envioAtual.transporteId
    : "";

  elements.tituloModalTransporteSaldo.textContent = envioAtual
    ? "Editar transporte de saldo"
    : "Transporte de saldo";
  elements.textoMesesTransporte.textContent = `De ${nomeDoMesComAno(mesAnoOrigem)} para ${nomeDoMesComAno(mesAnoDestino)}`;
  elements.rotuloSaldoMesOrigemTransporte.textContent = `Saldo do mês de ${nomeDoMes(mesAnoOrigem)}:`;
  elements.saldoMesOrigemTransporte.textContent = formatCurrency(
    dados.saldoFinal,
  );

  if (envioAtual) {
    elements.linhaTransporteAtual.style.display = "flex";
    elements.valorTransporteAtual.textContent = `${formatCurrency(envioAtual.valor)} (${envioAtual.sentido === "deficit" ? "déficit" : "sobra"})`;
  } else {
    elements.linhaTransporteAtual.style.display = "none";
    elements.valorTransporteAtual.textContent = "";
  }

  elements.radioTransporteSobra.checked = sugestao >= 0;
  elements.radioTransporteDeficit.checked = sugestao < 0;
  elements.valorTransporteSaldo.value =
    sugestao !== 0 ? Math.abs(sugestao).toFixed(2) : "";
  elements.dataTransporteSaldo.value =
    (envioAtual && envioAtual.dataTransporte) || dataLocalHoje();

  callbackAbrir(elements.modalTransporteSaldo, null, "transporteSaldo");
  setTimeout(() => elements.valorTransporteSaldo.focus(), 100);
}

/**
 * Grava o transporte (criação ou edição dos dois lados) e atualiza a memória local.
 * Retorna true em caso de sucesso.
 */
export async function salvarTransporteSaldo() {
  if (!state.currentUser || !elements.modalTransporteSaldo) return false;

  const mesAnoOrigem = elements.modalTransporteSaldo.dataset.mesAnoOrigem;
  const transporteIdExistente =
    elements.modalTransporteSaldo.dataset.transporteId || "";
  const valor = arredondarCentavos(
    parseFloat(elements.valorTransporteSaldo.value),
  );

  if (!mesAnoOrigem) return false;
  if (!(valor > 0)) {
    alert("Informe um valor maior que zero.");
    return false;
  }

  const sentido = elements.radioTransporteDeficit.checked ? "deficit" : "sobra";
  const dataTransporte = elements.dataTransporteSaldo.value || dataLocalHoje();
  const mesAnoDestino = obterMesSeguinte(mesAnoOrigem);
  const nomes = nomesDoTransporte(sentido, mesAnoOrigem, mesAnoDestino);

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("transacoes");

  try {
    if (transporteIdExistente) {
      // EDIÇÃO: atualiza os dois lados juntos (o de destino pode não estar na memória)
      const snap = await ref
        .where("transporteId", "==", transporteIdExistente)
        .get();
      const batch = db.batch();
      const atualizados = [];
      snap.docs.forEach((doc) => {
        const dadosDoc = doc.data();
        const updates = {
          sentido,
          valor,
          dataTransporte,
          nome: dadosDoc.papel === "envio" ? nomes.envio : nomes.recebimento,
        };
        batch.update(doc.ref, updates);
        atualizados.push({ id: doc.id, dadosDoc, updates });
      });
      await batch.commit();

      atualizados.forEach(({ id, dadosDoc, updates }) => {
        const indice = state.transacoes.findIndex((t) => t.id === id);
        if (indice !== -1) {
          state.transacoes[indice] = { ...state.transacoes[indice], ...updates };
        } else {
          state.transacoes.push({ ...dadosDoc, ...updates, id });
        }
      });
    } else {
      // CRIAÇÃO: trava contra duplicidade (um transporte por mês de origem)
      if (obterEnvioDoMes(mesAnoOrigem)) {
        alert("Este mês já tem um transporte de saldo.");
        return false;
      }

      const transporteId = ref.doc().id;
      const agora = Date.now();
      const comum = {
        tipo: CONSTS.TIPO_TRANSACAO.TRANSPORTE,
        transporteId,
        sentido,
        valor,
        dataTransporte,
        mesAnoOrigem,
        mesAnoDestino,
      };
      const envio = {
        ...comum,
        papel: "envio",
        mesAnoReferencia: mesAnoOrigem,
        nome: nomes.envio,
        criadoEm: agora,
      };
      const recebimento = {
        ...comum,
        papel: "recebimento",
        mesAnoReferencia: mesAnoDestino,
        nome: nomes.recebimento,
        criadoEm: agora + 1,
      };

      const refEnvio = ref.doc();
      const refRecebimento = ref.doc();
      const batch = db.batch();
      batch.set(refEnvio, envio);
      batch.set(refRecebimento, recebimento);
      await batch.commit();

      state.transacoes.push(
        { ...envio, id: refEnvio.id },
        { ...recebimento, id: refRecebimento.id },
      );
    }

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao salvar o transporte de saldo:", error);
    alert("Ocorreu um erro ao salvar o transporte de saldo. Tente novamente.");
    return false;
  }
}

/**
 * Exclui os dois lados do transporte, depois de confirmar com o usuário.
 * Retorna true em caso de exclusão.
 */
export async function excluirTransporteSaldo(transporteId) {
  if (!state.currentUser || !transporteId) return false;

  const lado = state.transacoes.find((t) => t.transporteId === transporteId);
  const textoMeses = lado
    ? `entre ${nomeDoMes(lado.mesAnoOrigem)} e ${nomeDoMes(lado.mesAnoDestino)}`
    : "";
  if (
    !window.confirm(
      `Excluir o transporte ${textoMeses}? Os dois lados serão excluídos.`,
    )
  )
    return false;

  try {
    const snap = await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .where("transporteId", "==", transporteId)
      .get();
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    state.transacoes = state.transacoes.filter(
      (t) => t.transporteId !== transporteId,
    );

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao excluir o transporte de saldo:", error);
    alert("Ocorreu um erro ao excluir o transporte de saldo. Tente novamente.");
    return false;
  }
}
