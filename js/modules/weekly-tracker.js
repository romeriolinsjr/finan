import { state } from "./state.js";
import { elements } from "./elements.js";
import { db } from "./firebase-config.js";
import { CONSTS } from "./constants.js";
import {
  valorPrivado,
  registrarUltimaAlteracao,
  getMesAnoChave,
  corDoSaldo,
  arredondarCentavos,
} from "./utils.js";
import { obterDadosFinanceirosAgrupados } from "./reports.js";

// --- REGRAS DOS CICLOS AUTOMÁTICOS ---
// Cada ciclo corresponde ao mês de referência SEGUINTE ao da data de início
// (ex.: o ciclo de 15/11 a 14/12 corresponde a dezembro). A meta e o gasto do ciclo
// vêm dos orçamentos de cartão desse mês, pelo motor (obterDadosFinanceirosAgrupados):
// a meta é a soma dos saldos desses orçamentos na abertura do ciclo (o que sobra para compras novas),
// o gasto real são só as compras lançadas a partir do início do ciclo, e o "Saldo do ciclo"
// é sempre igual ao "Saldo nos cartões" dos Relatórios do mesmo mês.

// Carregador dos meses ainda não lidos do Firestore (garantirDadosDoMes, do main.js)
let carregarMes = null;
export function definirCarregadorDeMes(fn) {
  carregarMes = fn;
}

// Trava contra aberturas duplicadas: a gravação dos ciclos dispara a escuta, que redesenha a tela
let sincronizandoCiclos = false;

// "YYYY-MM-DD" com a data local do dispositivo
function dataLocalStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseDataLocal(str) {
  const [a, m, d] = str.split("-").map(Number);
  return new Date(a, m - 1, d);
}

// Mês de referência do ciclo: o mês seguinte ao da data de início ("YYYY-MM")
export function mesAnoDoCiclo(ciclo) {
  const inicio = parseDataLocal(ciclo.dataInicio);
  return getMesAnoChave(new Date(inicio.getFullYear(), inicio.getMonth() + 1, 1));
}

// Próximo ciclo: começa no dia seguinte ao fim do anterior e dura tantos dias quanto o mês em que começa
// (ex.: 15/11 → 14/12; 15/12 → 14/01; 15/02 → 14/03)
function proximoCiclo(dataFimAnterior) {
  const fimAnt = parseDataLocal(dataFimAnterior);
  const inicio = new Date(fimAnt.getFullYear(), fimAnt.getMonth(), fimAnt.getDate() + 1);
  const diasDoMes = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0).getDate();
  const fim = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + diasDoMes - 1);
  return { dataInicio: dataLocalStr(inicio), dataFim: dataLocalStr(fim) };
}

/**
 * Abre os ciclos automaticamente: se hoje já passou do fim do ciclo corrente, cria os ciclos seguintes
 * até o que contém o dia de hoje. Ficam só dois: o corrente e o de transição (o anterior a ele);
 * os demais são apagados. Devolve true se gravou algo (a escuta dos ciclos redesenha a tela).
 */
async function sincronizarCiclosAutomaticos(ciclosOrdenados) {
  if (!state.currentUser || ciclosOrdenados.length === 0) return false;
  const hojeStr = dataLocalStr(new Date());
  const corrente = ciclosOrdenados[ciclosOrdenados.length - 1];

  const novos = [];
  let fimAtual = corrente.dataFim;
  while (fimAtual < hojeStr) {
    const prox = proximoCiclo(fimAtual);
    novos.push(prox);
    fimAtual = prox.dataFim;
  }

  // Nada a abrir e no máximo dois ciclos: não grava nada
  if (novos.length === 0 && ciclosOrdenados.length <= 2) return false;

  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("ciclos_tracker");
  const batch = db.batch();

  // Ciclos que ficam: os dois últimos da sequência (existentes + novos)
  const sequencia = [...ciclosOrdenados, ...novos];
  const ficam = sequencia.slice(-2);
  const idsApagados = [];
  const criados = [];
  ciclosOrdenados.forEach((c) => {
    if (!ficam.includes(c)) {
      batch.delete(ref.doc(c.id));
      idsApagados.push(c.id);
    }
  });
  novos.forEach((c) => {
    if (ficam.includes(c)) {
      const novoRef = ref.doc();
      batch.set(novoRef, {
        dataInicio: c.dataInicio,
        dataFim: c.dataFim,
        status: "ativo",
        criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      });
      criados.push({ id: novoRef.id, ...c, status: "ativo" });
    }
  });
  await batch.commit();

  // Atualiza a memória na hora, sem depender da escuta: evita abrir o mesmo ciclo duas vezes
  state.ciclosTracker = [
    ...state.ciclosTracker.filter((c) => !idsApagados.includes(c.id)),
    ...criados.filter((n) => !state.ciclosTracker.some((c) => c.id === n.id)),
  ];
  await registrarUltimaAlteracao();
  return true;
}

/**
 * Renderiza o painel dos Ciclos dos cartões no contexto da Home.
 */
export async function renderizarTracker() {
  // Só renderiza no contexto Ciclos dos cartões da Home (o antigo modal foi removido)
  if (state.modoVisualizacao !== "weekly-tracker") return;

  // Alvos de injeção na Home
  const targetCiclos = elements.trackerCorpoHome;
  const targetTabs = elements.trackerTabsContainerHome;

  if (!targetCiclos) return;

  // 1. Abertura automática dos ciclos (se gravar, a escuta dos ciclos redesenha a tela)
  const ciclosOrdenadosSync = state.ciclosTracker
    .filter((c) => c.status === "ativo")
    .sort((a, b) => (a.dataInicio < b.dataInicio ? -1 : a.dataInicio > b.dataInicio ? 1 : 0));
  if (sincronizandoCiclos) return;
  sincronizandoCiclos = true;
  let gravouCiclos = false;
  try {
    gravouCiclos = await sincronizarCiclosAutomaticos(ciclosOrdenadosSync);
  } catch (e) {
    console.error("Erro ao abrir o ciclo automaticamente:", e);
  } finally {
    sincronizandoCiclos = false;
  }
  // Ciclos abertos agora: desenha de novo, já com a memória atualizada
  if (gravouCiclos) return renderizarTracker();

  // 2. Garante na memória as transações e os orçamentos dos meses dos ciclos e do mês anterior
  // a cada um (usado para saber se uma parcela ou recorrência é o primeiro lançamento da série)
  if (carregarMes) {
    for (const ciclo of ciclosOrdenadosSync) {
      const mesCiclo = mesAnoDoCiclo(ciclo);
      const [a, m] = mesCiclo.split("-").map(Number);
      await carregarMes(getMesAnoChave(new Date(a, m - 2, 1)));
      await carregarMes(mesCiclo);
    }
    if (state.modoVisualizacao !== "weekly-tracker") return;
  }

  // 3. Limpeza Total dos Containers
  targetCiclos.innerHTML = "";
  if (targetTabs) {
    targetTabs.innerHTML = "";
    targetTabs.style.display = "none";
  }

  const ciclosAtivos = state.ciclosTracker
    .filter((c) => c.status === "ativo")
    .sort((a, b) => new Date(a.dataInicio) - new Date(b.dataInicio));

  if (ciclosAtivos.length === 0) {
    state.trackerActiveTabIndex = null;
    targetCiclos.innerHTML = `
      <div style="text-align:center; padding:40px; color:#7f8c8d;">
        <p>Nenhum ciclo cadastrado. Informe as datas do ciclo do seu cartão principal; os próximos serão abertos automaticamente.</p>
        <button class="btn-tracker-main" onclick="window.trackerMod.abrirNovoCiclo()" style="margin-top:15px; border:none;">Definir datas do ciclo</button>
      </div>`;
    return;
  }

  if (ciclosAtivos.length > 1) {
    if (
      state.trackerActiveTabIndex === null ||
      state.trackerActiveTabIndex >= ciclosAtivos.length
    ) {
      state.trackerActiveTabIndex = 1;
    }
    const nav = document.createElement("div");
    nav.className = "tracker-tabs-nav";
    ciclosAtivos.forEach((ciclo, idx) => {
      const btn = document.createElement("button");
      btn.className = `tracker-tab-btn ${state.trackerActiveTabIndex === idx ? "active" : ""}`;
      btn.textContent = idx === 0 ? "Ciclo de Transição" : "Ciclo Corrente";
      btn.onclick = () => {
        state.trackerActiveTabIndex = idx;
        renderizarTracker();
      };
      nav.appendChild(btn);
    });
    if (targetTabs) {
      targetTabs.style.display = "flex";
      targetTabs.appendChild(nav);
    }
    const cicloParaMostrar = ciclosAtivos[state.trackerActiveTabIndex];
    targetCiclos.appendChild(
      construirHTMLCiclo(
        cicloParaMostrar,
        state.trackerActiveTabIndex,
        ciclosAtivos.length,
      ),
    );
  } else {
    state.trackerActiveTabIndex = 0;
    targetCiclos.appendChild(construirHTMLCiclo(ciclosAtivos[0], 0, 1));
  }
}

/**
 * Constrói o HTML e aplica lógica de tempo e cores inteligentes baseadas em RECUPERABILIDADE.
 */
function construirHTMLCiclo(ciclo, index, totalCiclos) {
  const container = document.createElement("div");
  container.className = "tracker-cycle-card";
  container.style.marginBottom = "25px";

  // --- 1. CONSTANTES E CRONOLOGIA (Topo) ---
  const dataInic = new Date(ciclo.dataInicio + "T00:00:00");
  const dataFim = new Date(ciclo.dataFim + "T00:00:00");
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const diffTime = Math.abs(dataFim - dataInic);
  const totalDias = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

  // Saldo dos orçamentos de cartão do mês do ciclo, pelo motor (o mesmo do "Saldo nos cartões")
  const mesAnoCiclo = mesAnoDoCiclo(ciclo);
  const [anoCiclo, mesCiclo] = mesAnoCiclo.split("-").map(Number);
  const dataMesCiclo = new Date(anoCiclo, mesCiclo - 1, 1);
  const dadosMes = obterDadosFinanceirosAgrupados(dataMesCiclo);
  const saldoDoCiclo = dadosMes.saldoNosCartoes;
  const nomeMesCiclo = dataMesCiclo.toLocaleString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  let diasDecorridos = 0;
  let statusDiaTexto = "";

  if (hoje > dataFim) {
    statusDiaTexto = "<strong>Este ciclo está encerrado.</strong>";
    diasDecorridos = totalDias;
  } else if (hoje < dataInic) {
    const diffFutura = dataInic - hoje;
    const diasParaComecar = Math.round(diffFutura / (1000 * 60 * 60 * 24));
    statusDiaTexto = `O ciclo começa em <strong>${diasParaComecar} dia(s)</strong>.`;
    diasDecorridos = 0;
  } else {
    const diffHoje = hoje - dataInic;
    diasDecorridos = Math.floor(diffHoje / (1000 * 60 * 60 * 24)) + 1;
    statusDiaTexto = `Você está no <strong>${diasDecorridos}º dia</strong> do ciclo.`;
  }

  // --- 2. PROCESSAMENTO DE TRANSAÇÕES ---
  // Momento do lançamento (compra de cartão não tem data civil): número em milissegundos ou Timestamp do Firebase
  const getVal = (item) => {
    if (!item.criadoEm) return 0;
    if (item.criadoEm.seconds) return item.criadoEm.seconds * 1000;
    return Number(item.criadoEm) || 0;
  };
  // Compras novas do ciclo: as de cartão do mês do ciclo lançadas a partir das 0h do dia de início.
  // As lançadas antes (parcelas de compras antigas, recorrentes etc., e as sem registro do lançamento)
  // já estão descontadas do saldo dos orçamentos na abertura, que é a meta.
  // Numa série (parcelada ou recorrente), só o primeiro lançamento é compra nova: se a mesma série
  // tem parcela ou ocorrência num mês anterior, a do ciclo é compromisso (ex.: a 2/4 de uma compra
  // lançada durante o ciclo no mês anterior, num cartão cuja fatura ainda não tinha fechado).
  const inicioDoCicloMs = dataInic.getTime();
  const ehPrimeiroDaSerie = (t) =>
    !t.serieId ||
    !state.transacoes.some(
      (o) => o.serieId === t.serieId && o.mesAnoReferencia < t.mesAnoReferencia,
    );
  const transacoesDoCiclo = state.transacoes
    .filter(
      (t) =>
        t.mesAnoReferencia === mesAnoCiclo &&
        t.tipo === CONSTS.TIPO_TRANSACAO.DESPESA &&
        t.categoria === CONSTS.CATEGORIA_DESPESA.CARTAO_CREDITO &&
        getVal(t) >= inicioDoCicloMs &&
        ehPrimeiroDaSerie(t),
    )
    .sort((a, b) => {
      const valA = getVal(a),
        valB = getVal(b);
      if (valA === 0 && valB > 0) return 1;
      if (valB === 0 && valA > 0) return -1;
      return valB !== valA
        ? valB - valA
        : (a.nome || "").localeCompare(b.nome || "");
    });

  // Gasto real: só as compras novas do ciclo
  const totalCicloAteAgora = arredondarCentavos(
    transacoesDoCiclo.reduce((s, t) => s + (Number(t.valor) || 0), 0),
  );
  // Meta: saldo dos orçamentos de cartão na abertura do ciclo = saldo atual + compras novas.
  // Recalculada a cada exibição, acompanha as mudanças nos orçamentos; e Meta − Gasto real = Saldo nos cartões
  const metaTotal = arredondarCentavos(saldoDoCiclo + totalCicloAteAgora);
  const metaDiaria = metaTotal / totalDias;
  const pctMensal = (
    (totalCicloAteAgora / (metaTotal || 1)) *
    100
  ).toFixed(1);

  // --- 3. MOTOR DE RECUPERABILIDADE (Lógica solicitada pelo usuário) ---
  const previstoAteHoje = metaDiaria * diasDecorridos;
  const excessoTotal = totalCicloAteAgora - previstoAteHoje;
  const faltaParaMeta = Math.max(0, metaTotal - totalCicloAteAgora);

  let corSaudeCiclo = "status-normal"; // Verde

  if (totalCicloAteAgora > metaTotal) {
    corSaudeCiclo = "status-danger"; // Estouro absoluto do mês
  } else if (excessoTotal > 0) {
    // Regra: Se o excesso for maior que 25% do que ainda falta gastar, fica Vermelho.
    // Caso contrário, Amarelo.
    const limiteManobra = faltaParaMeta * 0.25;
    corSaudeCiclo =
      excessoTotal > limiteManobra ? "status-danger" : "status-warning";
  }

  // --- 4. GERAÇÃO DE SEMANAS E DISTRIBUIÇÃO ---
  const semanas = [];
  let dRestantesProc = totalDias;
  while (dRestantesProc > 0) {
    const dSemana = Math.min(7, dRestantesProc);
    semanas.push({
      nome: `Semana ${semanas.length + 1}`,
      limite: dSemana * metaDiaria,
      valor: 0,
      dias: dSemana,
    });
    dRestantesProc -= dSemana;
  }

  let acumuladoGasto = totalCicloAteAgora;
  semanas.forEach((s, idx) => {
    if (acumuladoGasto > 0) {
      const vSemana = Math.min(acumuladoGasto, s.limite);
      s.valor = vSemana;
      acumuladoGasto -= vSemana;
    }
    // Estouro aloca no último balde
    if (idx === semanas.length - 1 && acumuladoGasto > 0)
      s.valor += acumuladoGasto;

    // A cor da barra segue a saúde global do ciclo se houver gasto na semana
    s.statusClass = s.valor > 0 ? corSaudeCiclo : "status-normal";
  });

  // --- 5. QUADRO DE IMPACTO ---
  const difP = totalCicloAteAgora - previstoAteHoje;
  const statusM =
    totalCicloAteAgora > previstoAteHoje
      ? `<span style="color:#e74c3c">acima do previsto (${valorPrivado(Math.abs(difP))})</span>`
      : `<span style="color:#27ae60">dentro do limite (${valorPrivado(Math.abs(difP))} de folga)</span>`;

  const infoImpactoHTML = `
    <div class="tracker-impact-box" style="background: #fdfefe; border: 1px solid #e0e0e0; border-left: 5px solid #3498db; padding: 12px; margin-bottom: 20px; border-radius: 6px; font-size: 0.95em; line-height: 1.5;">
      • ${statusDiaTexto}<br>
      • A previsão de gastos até hoje é de <strong>${valorPrivado(previstoAteHoje)}</strong> (${((previstoAteHoje / (metaTotal || 1)) * 100).toFixed(1)}%).<br>
      • Seu gasto real até hoje é de <strong>${valorPrivado(totalCicloAteAgora)}</strong> (${pctMensal}%).<br>
      • Você está ${statusM}.<br>
      • Saldo do ciclo: <strong style="color:${corDoSaldo(saldoDoCiclo)}">${valorPrivado(saldoDoCiclo)}</strong>.
    </div>
  `;

  // --- 6. RENDERIZAÇÃO DO CARD ---
  container.innerHTML = `
    <div class="tracker-cycle-header">
      <div>
        <h3 style="color: ${index === 0 && totalCiclos > 1 ? "#7f8c8d" : "#2c3e50"}">
          ${index === 0 && totalCiclos > 1 ? "Ciclo de Transição (Anterior)" : "Ciclo Corrente (Principal)"}
        </h3>
        <small>${dataInic.toLocaleDateString("pt-BR")} até ${dataFim.toLocaleDateString("pt-BR")} (${totalDias} dias)</small><br>
        <small>Orçamentos de ${nomeMesCiclo}</small>
      </div>
      <div class="tracker-header-meta">
        <span class="meta-label">Meta: ${valorPrivado(metaTotal)}</span><br>
        <small>${valorPrivado(metaDiaria)}/dia | ${valorPrivado(metaDiaria * 7)}/sem</small>
      </div>
    </div>
    ${infoImpactoHTML}
    <div class="weeks-grid">
      ${semanas
        .map((s, i) => {
          const pS = s.limite > 0 ? ((s.valor / s.limite) * 100).toFixed(0) : 0;
          const iniS = i * 7;
          const dPassS =
            diasDecorridos > iniS ? Math.min(diasDecorridos - iniS, s.dias) : 0;

          let hT =
            '<div class="time-bar-container" title="Progresso do tempo na semana">';
          for (let d = 1; d <= s.dias; d++) {
            // Destaque do dia atual: só com o ciclo em andamento (entre o início e o fim)
            const eHoje =
              hoje >= dataInic && hoje <= dataFim && iniS + d === diasDecorridos;
            hT += `<div class="time-segment ${d <= dPassS ? "past" : ""}${eHoje ? " today" : ""}"></div>`;
          }
          hT += "</div>";

          const idxSAtual = Math.min(
            Math.floor((diasDecorridos - 1) / 7),
            semanas.length - 1,
          );
          const eAS = i === idxSAtual && diasDecorridos > 0;
          const eD = eAS
            ? "border-left: 5px solid #3498db; background-color: #f0f7ff;"
            : "border-left: 5px solid #bdc3c7;";

          return `
          <div class="week-bucket" style="${eD} padding: 12px; border-radius: 6px; margin-bottom: 5px;">
            <div class="week-title" style="display: flex; justify-content: space-between; font-size: 0.85em; color: #7f8c8d; margin-bottom: 5px;">
              <span style="font-weight: bold; ${eAS ? "color: #3498db;" : ""}">${s.nome}${eAS ? " (ATUAL)" : ""}</span>
              <span style="font-weight: bold;">${pS}%</span>
            </div>
            <div class="week-value" style="font-size: 1.1em; font-weight: 600; margin-bottom: 8px;">${valorPrivado(s.valor)}</div>
            ${hT}
            <div class="progress-bar-container" style="height: 8px; background: #e9ecef; border-radius: 4px; overflow: hidden; margin-bottom: 5px;">
              <div class="progress-bar-fill ${s.statusClass}" style="width: ${Math.min(pS, 100)}%; height: 100%;"></div>
            </div>
            <div class="week-footer" style="font-size: 0.75em; color: #95a5a6; text-align: right;">Meta: ${valorPrivado(s.limite)}</div>
          </div>`;
        })
        .join("")}
    </div>
    <div class="tracker-items-summary">
      <div style="margin-bottom: 15px; border-bottom: 1px solid #f1f2f6; padding-bottom: 8px;">
        <strong style="color: #2c3e50; font-size: 1.1em;">Resumo do Ciclo</strong>
      </div>
      <div id="lista-itens-ciclo-${ciclo.id}">
        ${transacoesDoCiclo
          .map(
            (t) => `
          <div class="tracker-item-row">
            <span>${t.nome}</span>
            <div class="tracker-item-actions">
              <strong>${valorPrivado(t.valor)}</strong>
            </div>
          </div>`,
          )
          .join("")}
      </div>
    </div>
    <div class="tracker-card-footer">
       <button class="btn-warning btn-tracker-alt" onclick="window.trackerMod.abrirConfig('${ciclo.id}')">Editar datas</button>
    </div>
  `;
  return container;
}

// Dia anterior e dia seguinte a uma data "YYYY-MM-DD"
function deslocarDias(str, dias) {
  const d = parseDataLocal(str);
  return dataLocalStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias));
}

export async function salvarConfigCiclo(dados) {
  if (!state.currentUser) return;
  const ref = db
    .collection("users")
    .doc(state.currentUser.uid)
    .collection("ciclos_tracker");
  const hojeStr = dataLocalStr(new Date());
  const ativos = state.ciclosTracker
    .filter((c) => c.status === "ativo")
    .sort((a, b) => (a.dataInicio < b.dataInicio ? -1 : a.dataInicio > b.dataInicio ? 1 : 0));
  try {
    if (dados.id) {
      // Os ciclos são encadeados (um começa no dia seguinte ao fim do outro):
      // mudar a divisa entre o de transição e o corrente ajusta os dois juntos
      const corrente = ativos[ativos.length - 1];
      const transicao = ativos.length > 1 ? ativos[ativos.length - 2] : null;
      const ehCorrente = corrente && corrente.id === dados.id;
      const ehTransicao = transicao && transicao.id === dados.id;
      const batch = db.batch();
      batch.update(ref.doc(dados.id), {
        dataInicio: dados.dataInicio,
        dataFim: dados.dataFim,
        status: "ativo",
      });

      if (ehCorrente && transicao && dados.dataInicio !== corrente.dataInicio) {
        // Início do corrente mudou: o transição passa a terminar na véspera
        const novoFimTransicao = deslocarDias(dados.dataInicio, -1);
        if (novoFimTransicao < transicao.dataInicio) {
          alert(
            "O início do ciclo corrente precisa ser depois do início do ciclo de transição.",
          );
          return false;
        }
        batch.update(ref.doc(transicao.id), { dataFim: novoFimTransicao });
      }
      if (ehTransicao && corrente && dados.dataFim !== transicao.dataFim) {
        // Fim do transição mudou: o corrente passa a começar no dia seguinte
        const novoInicioCorrente = deslocarDias(dados.dataFim, 1);
        if (novoInicioCorrente > corrente.dataFim) {
          alert(
            "O fim do ciclo de transição precisa ser antes do fim do ciclo corrente.",
          );
          return false;
        }
        batch.update(ref.doc(corrente.id), { dataInicio: novoInicioCorrente });
      }

      // Fim do corrente já passado: a abertura automática roda ao salvar e não é fácil de desfazer
      if (
        ehCorrente &&
        dados.dataFim < hojeStr &&
        !confirm(
          "A data de fim já passou. O próximo ciclo será aberto automaticamente e o ciclo de transição atual será apagado. Continuar?",
        )
      ) {
        return false;
      }
      await batch.commit();
    } else {
      // Primeiro ciclo (quando não há nenhum); os seguintes são abertos automaticamente
      if (ativos.length > 0) {
        alert("Já existe um ciclo. Os próximos são abertos automaticamente.");
        return false;
      }
      if (
        dados.dataFim < hojeStr &&
        !confirm(
          "A data de fim já passou. Os ciclos seguintes, até o de hoje, serão abertos automaticamente. Continuar?",
        )
      ) {
        return false;
      }
      await ref.add({
        dataInicio: dados.dataInicio,
        dataFim: dados.dataFim,
        status: "ativo",
        criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      });
    }
    await registrarUltimaAlteracao();
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}
