// AJUSTE DE SALDO
// Um único ajuste por mês, sempre chamado "Ajuste de saldo", que não conta como receita nem como despesa:
// entra só no Saldo do mês e no Saldo Real (motor: obterDadosFinanceirosAgrupados, em reports.js).
// Fica na coleção "transacoes" (tipo "ajuste_saldo"), com o valor total com sinal (+ acréscimo, − redução).
// O formulário não pede o total: o usuário informa o valor a somar (acréscimo ou redução) ao ajuste atual.
import { CONSTS } from "./constants.js";
import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import {
  valorPrivado,
  parseDateString,
  registrarUltimaAlteracao,
  arredondarCentavos,
} from "./utils.js";
import { obterDadosFinanceirosAgrupados } from "./reports.js";

const NOME_AJUSTE = "Ajuste de saldo";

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

// Valor com sinal, em reais ("+ R$ 10,00" ou "- R$ 10,00"), ocultado pelo olho
function valorComSinal(valor) {
  return `${valor >= 0 ? "+ " : "- "}${valorPrivado(Math.abs(valor))}`;
}

// Ajuste de saldo do mês (no máximo um por mês)
export function obterAjusteSaldoDoMes(mesAno) {
  return state.transacoes.find(
    (t) =>
      t.tipo === CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO &&
      t.mesAnoReferencia === mesAno,
  );
}

// Valor a somar com sinal, lido do formulário (+ acréscimo, − redução); 0 se vazio ou inválido
function lerValorASomar() {
  const valor = arredondarCentavos(
    parseFloat(elements.valorAjusteSaldo.value) || 0,
  );
  return elements.radioAjusteReducao.checked ? -valor : valor;
}

// Atualiza a linha "Novo ajuste" do formulário (ajuste atual + valor a somar)
export function atualizarPreviaAjusteSaldo() {
  if (!elements.modalAjusteSaldo) return;
  const atual = Number(elements.modalAjusteSaldo.dataset.valorAtual) || 0;
  const novo = arredondarCentavos(atual + lerValorASomar());
  elements.novoAjusteSaldo.innerHTML = valorComSinal(novo);
}

/**
 * "Calcular pelo saldo da conta": a diferença entre o saldo informado e o Saldo do mês
 * preenche o sentido (Acréscimo ou Redução) e o valor a somar.
 */
export function calcularAjustePeloSaldoDaConta() {
  if (!elements.modalAjusteSaldo) return;
  const texto = elements.saldoContaAjusteSaldo.value;
  if (texto === "") return;
  const saldoConta = parseFloat(texto);
  if (isNaN(saldoConta)) return;
  const saldoMes = Number(elements.modalAjusteSaldo.dataset.saldoMes) || 0;
  const diferenca = arredondarCentavos(saldoConta - saldoMes);
  elements.radioAjusteAcrescimo.checked = diferenca >= 0;
  elements.radioAjusteReducao.checked = diferenca < 0;
  elements.valorAjusteSaldo.value =
    diferenca !== 0 ? Math.abs(diferenca).toFixed(2) : "";
  atualizarPreviaAjusteSaldo();
}

/**
 * Abre o formulário do ajuste de saldo do mês (que precisa estar carregado na memória).
 * Mostra o Saldo do mês e o ajuste atual; o usuário informa só o valor a somar.
 */
export function abrirModalAjusteSaldo(mesAno, callbackAbrir) {
  if (!elements.modalAjusteSaldo) return;

  const ajusteAtual = obterAjusteSaldoDoMes(mesAno);
  const valorAtual = ajusteAtual
    ? arredondarCentavos(Number(ajusteAtual.valor) || 0)
    : 0;
  const dados = obterDadosFinanceirosAgrupados(parseDateString(mesAno));

  elements.modalAjusteSaldo.dataset.mesAno = mesAno;
  elements.modalAjusteSaldo.dataset.valorAtual = String(valorAtual);
  elements.modalAjusteSaldo.dataset.saldoMes = String(dados.saldoFinal);

  elements.textoMesAjusteSaldo.textContent = parseDateString(
    mesAno,
  ).toLocaleString("pt-BR", { month: "long", year: "numeric" });
  elements.saldoMesAjusteSaldo.innerHTML = valorPrivado(dados.saldoFinal);
  elements.valorAtualAjusteSaldo.innerHTML = valorComSinal(valorAtual);

  elements.radioAjusteAcrescimo.checked = true;
  elements.radioAjusteReducao.checked = false;
  elements.valorAjusteSaldo.value = "";
  elements.saldoContaAjusteSaldo.value = "";
  elements.blocoSaldoContaAjusteSaldo.style.display = "none";
  atualizarPreviaAjusteSaldo();

  callbackAbrir(elements.modalAjusteSaldo, null, "ajusteSaldo");
  setTimeout(() => elements.valorAjusteSaldo.focus(), 100);
}

/**
 * Soma o valor informado ao ajuste do mês (cria o ajuste no primeiro lançamento do mês)
 * e atualiza a memória local. Retorna true em caso de sucesso.
 */
export async function salvarAjusteSaldo() {
  if (!state.currentUser || !elements.modalAjusteSaldo) return false;

  const mesAno = elements.modalAjusteSaldo.dataset.mesAno;
  if (!mesAno) return false;

  const valorASomar = lerValorASomar();
  if (valorASomar === 0) {
    alert("Informe um valor maior que zero.");
    return false;
  }

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("transacoes");
  const dataAtualizacao = dataLocalHoje();

  try {
    const ajusteAtual = obterAjusteSaldoDoMes(mesAno);
    if (ajusteAtual) {
      // Soma ao ajuste existente (valor lido da memória, a mesma mostrada no formulário)
      const novoValor = arredondarCentavos(
        (Number(ajusteAtual.valor) || 0) + valorASomar,
      );
      const updates = { valor: novoValor, dataAtualizacao };
      await ref.doc(ajusteAtual.id).update(updates);
      Object.assign(ajusteAtual, updates);
    } else {
      // Primeiro lançamento do mês: cria o ajuste
      const novo = {
        tipo: CONSTS.TIPO_TRANSACAO.AJUSTE_SALDO,
        nome: NOME_AJUSTE,
        valor: valorASomar,
        mesAnoReferencia: mesAno,
        dataAtualizacao,
        criadoEm: Date.now(),
      };
      const docRef = await ref.add(novo);
      state.transacoes.push({ ...novo, id: docRef.id });
    }

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao salvar o ajuste de saldo:", error);
    alert("Ocorreu um erro ao salvar o ajuste de saldo. Tente novamente.");
    return false;
  }
}

/**
 * Exclui o ajuste de saldo do mês, depois de confirmar com o usuário.
 * Retorna true em caso de exclusão.
 */
export async function excluirAjusteSaldo(ajusteId) {
  if (!state.currentUser || !ajusteId) return false;

  const ajuste = state.transacoes.find((t) => t.id === ajusteId);
  const textoMes = ajuste
    ? ` de ${parseDateString(ajuste.mesAnoReferencia).toLocaleString("pt-BR", { month: "long" })}`
    : "";
  if (!window.confirm(`Excluir o ajuste de saldo${textoMes}?`)) return false;

  try {
    await db
      .collection("users")
      .doc(state.currentUser.uid)
      .collection("transacoes")
      .doc(ajusteId)
      .delete();

    state.transacoes = state.transacoes.filter((t) => t.id !== ajusteId);

    await registrarUltimaAlteracao();
    return true;
  } catch (error) {
    console.error("Erro ao excluir o ajuste de saldo:", error);
    alert("Ocorreu um erro ao excluir o ajuste de saldo. Tente novamente.");
    return false;
  }
}
