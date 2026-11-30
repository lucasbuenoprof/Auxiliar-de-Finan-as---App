let todosLancamentos = JSON.parse(localStorage.getItem('financas_anual_v4')) || [];
let anoAtual = '2026';
let telaAtiva = 'mensal';
let graficoChartInstance = null;
let modalBs = null;

const mesesNomes = [
  { num: '01', nome: 'Janeiro' },
  { num: '02', nome: 'Fevereiro' },
  { num: '03', nome: 'Março' },
  { num: '04', nome: 'Abril' },
  { num: '05', nome: 'Maio' },
  { num: '06', nome: 'Junho' },
  { num: '07', nome: 'Julho' },
  { num: '08', nome: 'Agosto' },
  { num: '09', nome: 'Setembro' },
  { num: '10', nome: 'Outubro' },
  { num: '11', nome: 'Novembro' },
  { num: '12', nome: 'Dezembro' }
];

const categoriasMap = {
  entrada: ['Salário', 'Renda Extra', 'Renda Passiva / Investimentos', 'Vendas', 'Outras Entradas'],
  saida: ['Moradia', 'Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Cartão / Dívidas', 'Outros Gastos']
};

document.addEventListener('DOMContentLoaded', () => {
  const elAno = document.getElementById('select-ano');
  
  const hoje = new Date();
  anoAtual = hoje.getFullYear().toString();
  const mesAtualStr = (hoje.getMonth() + 1).toString().padStart(2, '0');

  if (elAno) {
    elAno.value = anoAtual;
  }

  const elMesSel = document.getElementById('select-mes-detalhe');
  if (elMesSel) {
    elMesSel.value = mesAtualStr;
  }

  modalBs = new bootstrap.Modal(document.getElementById('modalLancamento'));

  atualizarCategoriasModal();
  alternarTela('mensal');
  configurarGestoSwipe();
});

// NAVEGAÇÃO AUTOMÁTICA DE MESES E ANOS (DEZEMBRO <-> JANEIRO)
function mudarMesRelativo(delta) {
  const elMesSel = document.getElementById('select-mes-detalhe');
  const elAnoSel = document.getElementById('select-ano');
  if (!elMesSel || !elAnoSel) return;

  let meAtual = parseInt(elMesSel.value);
  let anoInt = parseInt(elAnoSel.value);

  meAtual += delta;

  // Se passar de Dezembro (12), vai para Janeiro (01) do ano seguinte
  if (meAtual > 12) {
    meAtual = 1;
    anoInt += 1;
  } 
  // Se voltar de Janeiro (01), vai para Dezembro (12) do ano anterior
  else if (meAtual < 1) {
    meAtual = 12;
    anoInt -= 1;
  }

  anoAtual = anoInt.toString();
  
  // Garantir que a opção do ano exista no select
  if (!Array.from(elAnoSel.options).some(opt => opt.value === anoAtual)) {
    const newOpt = document.createElement('option');
    newOpt.value = anoAtual;
    newOpt.textContent = anoAtual;
    elAnoSel.appendChild(newOpt);
  }

  elAnoSel.value = anoAtual;
  elMesSel.value = meAtual.toString().padStart(2, '0');

  carregarDados();
}

// DETECÇÃO DE SWIPE LATERAL NO CELULAR
function configurarGestoSwipe() {
  const container = document.getElementById('container-tabela-mensal');
  if (!container) return;

  let touchStartX = 0;
  let touchEndX = 0;

  container.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    touchEndX = e.changedTouches[0].screenX;
    const diff = touchEndX - touchStartX;

    if (Math.abs(diff) > 60) {
      if (diff < 0) {
        mudarMesRelativo(1); // Deslizar p/ esquerda -> Próximo mês
      } else {
        mudarMesRelativo(-1); // Deslizar p/ direita -> Mês anterior
      }
    }
  }, { passive: true });
}

// BOTÃO PARA REINICIAR/ZERAR MÊS SELECIONADO
function reiniciarMesAtual() {
  const elMesSel = document.getElementById('select-mes-detalhe');
  if (!elMesSel) return;

  const mesSel = elMesSel.value;
  const nomeMesObj = mesesNomes.find(m => m.num === mesSel);
  const nomeMes = nomeMesObj ? nomeMesObj.nome : mesSel;
  const chaveMesAno = `${anoAtual}-${mesSel}`;

  const confirmacao = confirm(`Tem certeza que deseja apagar TODOS os lançamentos de ${nomeMes}/${anoAtual} ?`);

  if (confirmacao) {
    todosLancamentos = todosLancamentos.filter(l => !l.data.startsWith(chaveMesAno));
    salvarLocalStorage();
    carregarDados();
    exibirAlerta(`Todos os lançamentos de ${nomeMes}/${anoAtual} foram apagados!`, 'danger');
  }
}

function carregarDados() {
  const elAno = document.getElementById('select-ano');
  if (elAno) anoAtual = elAno.value;

  renderizarVisaoAnual();
  renderizarTabelaMensal();
  atualizarDashboardAnual();
}

function carregarDadosComAlerta() {
  carregarDados();
  exibirAlerta('Dados recalculados com sucesso!', 'success');
}

function exibirAlerta(mensagem, tipo = 'success') {
  let containerToast = document.getElementById('toast-container');
  if (!containerToast) {
    containerToast = document.createElement('div');
    containerToast.id = 'toast-container';
    containerToast.className = 'position-fixed bottom-0 end-0 p-3';
    containerToast.style.zIndex = '1100';
    document.body.appendChild(containerToast);
  }

  const toastId = 'toast-' + Date.now();
  const bgClass = tipo === 'success' ? 'bg-success' : (tipo === 'danger' ? 'bg-danger' : 'bg-warning');
  const icone = tipo === 'success' ? 'fa-check-circle' : (tipo === 'danger' ? 'fa-circle-xmark' : 'fa-triangle-exclamation');

  const toastHTML = `
    <div id="${toastId}" class="toast align-items-center text-white ${bgClass} border-0 shadow" role="alert" aria-live="assertive" aria-atomic="true">
      <div class="d-flex">
        <div class="toast-body fw-bold">
          <i class="fa-solid ${icone} me-2"></i>${mensagem}
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    </div>
  `;

  containerToast.insertAdjacentHTML('beforeend', toastHTML);
  const elemToast = document.getElementById(toastId);
  const bsToast = new bootstrap.Toast(elemToast, { delay: 3000 });
  bsToast.show();

  elemToast.addEventListener('hidden.bs.toast', () => {
    elemToast.remove();
  });
}

function atualizarCategoriasModal() {
  const tipo = document.getElementById('modal-tipo').value;
  const selectCat = document.getElementById('modal-categoria');
  selectCat.innerHTML = '';

  categoriasMap[tipo].forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    selectCat.appendChild(opt);
  });
}

function togglePainelReplicar() {
  const chk = document.getElementById('check-replicar').checked;
  const painel = document.getElementById('painel-replicar');
  if (chk) {
    painel.classList.remove('d-none');
    document.getElementById('select-replicar-ano').value = anoAtual;
  } else {
    painel.classList.add('d-none');
  }
}

// ----------------------------------------------------
// 1. VISÃO ANUAL
// ----------------------------------------------------
function renderizarVisaoAnual() {
  const tbody = document.getElementById('tabela-anual-corpo');
  if (!tbody) return;

  tbody.innerHTML = '';

  let entradasAno = 0;
  let saidasAno = 0;
  
  let saldoContinuoAcumulado = todosLancamentos
    .filter(l => l.data < `${anoAtual}-01-01`)
    .reduce((acc, item) => item.tipo === 'entrada' ? acc + item.valor : acc - item.valor, 0);

  mesesNomes.forEach(m => {
    const chaveMesAno = `${anoAtual}-${m.num}`;
    const itensMes = todosLancamentos.filter(l => l.data.substring(0, 7) === chaveMesAno);

    let eMes = 0;
    let sMes = 0;

    itensMes.forEach(item => {
      if (item.tipo === 'entrada') eMes += item.valor;
      else sMes += item.valor;
    });

    const resultadoDoMes = eMes - sMes;
    saldoContinuoAcumulado += resultadoDoMes;

    entradasAno += eMes;
    saidasAno += sMes;

    let statusClass = 'status-verde';
    let statusTexto = 'Verde (Ok)';

    if (saldoContinuoAcumulado < 0) {
      statusClass = 'status-vermelho';
      statusTexto = 'Déficit';
    } else if (sMes > eMes && eMes > 0) {
      statusClass = 'status-amarelo';
      statusTexto = 'Atenção';
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="fw-bold text-dark">${m.nome}</td>
      <td class="text-success fw-bold">${eMes > 0 ? eMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}</td>
      <td class="text-danger fw-bold">${sMes > 0 ? sMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}</td>
      <td class="${saldoContinuoAcumulado >= 0 ? 'text-primary' : 'text-danger'} fw-bold">
        ${saldoContinuoAcumulado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </td>
      <td><span class="status-badge ${statusClass}">${statusTexto}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-primary py-0 px-2 fw-bold" onclick="verDetalheMes('${m.num}')">
          <i class="fa-solid fa-eye me-1"></i> Detalhar
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ----------------------------------------------------
// 2. DETALHAMENTO MENSAL (TETO DIÁRIO RETRÓGRADO = '-')
// ----------------------------------------------------
function renderizarTabelaMensal() {
  const tbody = document.getElementById('tabela-mensal-corpo');
  const hoje = new Date();
  const dataHojeStr = `${hoje.getFullYear()}-${(hoje.getMonth() + 1).toString().padStart(2, '0')}-${hoje.getDate().toString().padStart(2, '0')}`;
  
  const mesAtualPadrao = (hoje.getMonth() + 1).toString().padStart(2, '0');
  const mesSel = document.getElementById('select-mes-detalhe')?.value || mesAtualPadrao;
  
  if (!tbody) return;

  tbody.innerHTML = '';
  const chaveMes = `${anoAtual}-${mesSel}`;

  const [ano, mes] = chaveMes.split('-').map(Number);
  const totalDiasNoMes = new Date(ano, mes, 0).getDate();

  let saldoAcumuladoGeral = todosLancamentos
    .filter(l => l.data < `${chaveMes}-01`)
    .reduce((acc, item) => item.tipo === 'entrada' ? acc + item.valor : acc - item.valor, 0);

  const totalEntradasMes = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'entrada')
    .reduce((acc, item) => acc + item.valor, 0);

  const totalSaidasMes = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'saida')
    .reduce((acc, item) => acc + item.valor, 0);

  const saldoDisponivelTotal = saldoAcumuladoGeral + totalEntradasMes - totalSaidasMes;

  const primeiroDiaComEntrada = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'entrada')
    .map(l => parseInt(l.data.split('-')[2]))
    .sort((a, b) => a - b)[0] || 1;

  const diasParaDividir = totalDiasNoMes - primeiroDiaComEntrada + 1;

  const tetoDiarioFixo = (saldoDisponivelTotal > 0 && diasParaDividir > 0) 
    ? (saldoDisponivelTotal / diasParaDividir) 
    : 0;

  for (let dia = 1; dia <= totalDiasNoMes; dia++) {
    const diaPad = dia.toString().padStart(2, '0');
    const dataStr = `${chaveMes}-${diaPad}`;

    const itensDia = todosLancamentos.filter(l => l.data === dataStr);

    let eDia = 0;
    let sDia = 0;
    let HTMLItens = '';

    if (itensDia.length === 0) {
      HTMLItens = '<span class="text-muted small" style="font-size:0.7rem;">-</span>';
    } else {
      itensDia.forEach(item => {
        const isEntrada = item.tipo === 'entrada';
        if (isEntrada) eDia += item.valor;
        else sDia += item.valor;

        const valFmt = item.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        const badgeClass = isEntrada ? 'bg-success text-white' : 'bg-danger text-white';

        // BADGE APENAS COM VALOR FORMATADO
        HTMLItens += `
          <span class="badge ${badgeClass} item-badge" onclick="editarLancamento(${item.id})" title="${item.descricao}">
            ${valFmt}
          </span>
        `;
      });
    }

    saldoAcumuladoGeral += (eDia - sDia);

    let htmlTetoDiario = '';

    // REGRA DO TETO DIÁRIO:
    // Se o saldo for menor/igual a zero OU se o dia for ANTERIOR à data de hoje, o teto exibe apenas '-'
    if (saldoAcumuladoGeral <= 0 || dataStr < dataHojeStr) {
      htmlTetoDiario = `<span class="text-muted small">-</span>`;
    } else {
      htmlTetoDiario = `<span class="text-success fw-bold">${tetoDiarioFixo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/dia</span>`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="fw-bold text-dark bg-light">${dia}</td>
      <td class="text-start">${HTMLItens}</td>
      <td class="${saldoAcumuladoGeral >= 0 ? 'text-primary' : 'text-danger'} fw-bold">
        ${saldoAcumuladoGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </td>
      <td>${htmlTetoDiario}</td>
    `;
    tbody.appendChild(tr);
  }
}

function verDetalheMes(numMes) {
  document.getElementById('select-mes-detalhe').value = numMes;
  alternarTela('mensal');
}

// ----------------------------------------------------
// 3. MODAL DE CADASTRO, EDIÇÃO E REPLICAÇÃO
// ----------------------------------------------------
function abrirModalForm(dataPadrao = null) {
  document.getElementById('edit-id').value = '';
  document.getElementById('btn-modal-excluir').classList.add('d-none');
  document.getElementById('modalLancamentoTitulo').innerHTML = '<i class="fa-solid fa-plus-circle me-2 text-primary"></i>Novo Lançamento';
  document.getElementById('modal-descricao').value = '';
  document.getElementById('modal-valor').value = '';
  document.getElementById('modal-tipo').value = 'saida';
  atualizarCategoriasModal();
  document.getElementById('modal-recorrente').value = 'nao';

  document.getElementById('check-replicar').checked = false;
  document.getElementById('painel-replicar').classList.add('d-none');
  document.querySelectorAll('.check-mes').forEach(c => c.checked = false);

  if (dataPadrao) {
    document.getElementById('modal-data').value = dataPadrao;
  } else {
    const hoje = new Date();
    const mesAtualPadrao = (hoje.getMonth() + 1).toString().padStart(2, '0');
    const mesSel = document.getElementById('select-mes-detalhe')?.value || mesAtualPadrao;
    document.getElementById('modal-data').value = `${anoAtual}-${mesSel}-01`;
  }

  modalBs.show();
}

function editarLancamento(id) {
  const item = todosLancamentos.find(l => l.id === id);
  if (!item) return;

  document.getElementById('edit-id').value = item.id;
  document.getElementById('btn-modal-excluir').classList.remove('d-none');
  document.getElementById('modalLancamentoTitulo').innerHTML = '<i class="fa-solid fa-pen-to-square me-2 text-primary"></i>Editar / Replicar Lançamento';
  document.getElementById('modal-data').value = item.data;
  document.getElementById('modal-descricao').value = item.descricao;
  document.getElementById('modal-valor').value = item.valor;
  document.getElementById('modal-tipo').value = item.tipo;
  
  atualizarCategoriasModal();
  document.getElementById('modal-categoria').value = item.categoria;
  document.getElementById('modal-recorrente').value = item.recorrente;

  document.getElementById('check-replicar').checked = false;
  document.getElementById('painel-replicar').classList.add('d-none');
  document.querySelectorAll('.check-mes').forEach(c => c.checked = false);

  modalBs.show();
}

function salvarModalLancamento(e) {
  e.preventDefault();

  const editId = document.getElementById('edit-id').value;
  const dataVal = document.getElementById('modal-data').value;
  const descVal = document.getElementById('modal-descricao').value;
  const valorVal = parseFloat(document.getElementById('modal-valor').value);
  const tipoVal = document.getElementById('modal-tipo').value;
  const catVal = document.getElementById('modal-categoria').value;
  const recVal = document.getElementById('modal-recorrente').value;

  if (isNaN(valorVal) || valorVal <= 0) {
    exibirAlerta('Informe um valor válido e maior que zero!', 'warning');
    return;
  }

  if (editId) {
    const idx = todosLancamentos.findIndex(l => l.id == editId);
    if (idx !== -1) {
      todosLancamentos[idx] = {
        id: parseFloat(editId),
        data: dataVal,
        descricao: descVal,
        valor: valorVal,
        tipo: tipoVal,
        categoria: catVal,
        recorrente: recVal
      };
    }
  } else {
    todosLancamentos.push({
      id: Date.now(),
      data: dataVal,
      descricao: descVal,
      valor: valorVal,
      tipo: tipoVal,
      categoria: catVal,
      recorrente: recVal
    });
  }

  const querReplicar = document.getElementById('check-replicar').checked;
  let replicadosContador = 0;

  if (querReplicar) {
    const anoDestino = document.getElementById('select-replicar-ano').value;
    const diaOrigem = dataVal.split('-')[2];

    const mesesSelecionados = Array.from(document.querySelectorAll('.check-mes:checked')).map(cb => cb.value);

    mesesSelecionados.forEach(mesDestino => {
      const maxDiasDestino = new Date(parseInt(anoDestino), parseInt(mesDestino), 0).getDate();
      const diaAjustado = Math.min(parseInt(diaOrigem), maxDiasDestino).toString().padStart(2, '0');
      const dataReplicada = `${anoDestino}-${mesDestino}-${diaAjustado}`;

      const jaExiste = todosLancamentos.some(l => l.data === dataReplicada && l.descricao === descVal && l.valor === valorVal);
      if (!jaExiste) {
        todosLancamentos.push({
          id: Date.now() + Math.random(),
          data: dataReplicada,
          descricao: descVal,
          valor: valorVal,
          tipo: tipoVal,
          categoria: catVal,
          recorrente: recVal
        });
        replicadosContador++;
      }
    });
  }

  salvarLocalStorage();
  modalBs.hide();
  carregarDados();

  if (replicadosContador > 0) {
    exibirAlerta(`Lançamento salvo e replicado para ${replicadosContador} mês(es)!`, 'success');
  } else {
    exibirAlerta(editId ? 'Lançamento atualizado com sucesso!' : 'Novo lançamento salvo com sucesso!', 'success');
  }
}

function excluirLancamentoModal() {
  const editId = document.getElementById('edit-id').value;
  if (!editId) return;

  if (confirm('Tem certeza que deseja excluir ?')) {
    todosLancamentos = todosLancamentos.filter(l => l.id != editId);
    salvarLocalStorage();
    modalBs.hide();
    carregarDados();
    exibirAlerta('Lançamento excluído com sucesso!', 'danger');
  }
}

function salvarLocalStorage() {
  localStorage.setItem('financas_anual_v4', JSON.stringify(todosLancamentos));
}

function alternarTela(tela) {
  telaAtiva = tela;

  const telaAnual = document.getElementById('tela-anual');
  const telaMensal = document.getElementById('tela-mensal');
  const telaDashboard = document.getElementById('tela-dashboard');

  const btnAnual = document.getElementById('btn-nav-anual');
  const btnMensal = document.getElementById('btn-nav-mensal');
  const btnDashboard = document.getElementById('btn-nav-dashboard');

  [telaAnual, telaMensal, telaDashboard].forEach(t => t.classList.add('d-none'));
  [btnAnual, btnMensal, btnDashboard].forEach(b => b.classList.remove('active'));

  if (tela === 'anual') {
    telaAnual.classList.remove('d-none');
    btnAnual.classList.add('active');
    renderizarVisaoAnual();
  } else if (tela === 'mensal') {
    telaMensal.classList.remove('d-none');
    btnMensal.classList.add('active');
    renderizarTabelaMensal();
  } else {
    telaDashboard.classList.remove('d-none');
    btnDashboard.classList.add('active');
    atualizarDashboardAnual();
  }
}

// ----------------------------------------------------
// 4. DASHBOARD E GRÁFICO
// ----------------------------------------------------
function atualizarDashboardAnual() {
  const lancamentosDoAno = todosLancamentos.filter(l => l.data.startsWith(anoAtual));

  let totalEntradasAno = 0;
  let totalSaidasAno = 0;
  const categoriasTotaisAno = {};
  const acumuladoMeses = [];
  const labelsMeses = [];

  let saldoAcumuladoGlobal = todosLancamentos
    .filter(l => l.data < `${anoAtual}-01-01`)
    .reduce((acc, item) => item.tipo === 'entrada' ? acc + item.valor : acc - item.valor, 0);

  mesesNomes.forEach(m => {
    const chaveMes = `${anoAtual}-${m.num}`;
    const itensMes = lancamentosDoAno.filter(l => l.data.substring(0, 7) === chaveMes);

    let eMes = 0;
    let sMes = 0;

    itensMes.forEach(item => {
      if (item.tipo === 'entrada') {
        eMes += item.valor;
      } else {
        sMes += item.valor;
        categoriasTotaisAno[item.categoria] = (categoriasTotaisAno[item.categoria] || 0) + item.valor;
      }
    });

    totalEntradasAno += eMes;
    totalSaidasAno += sMes;
    saldoAcumuladoGlobal += (eMes - sMes);

    labelsMeses.push(m.nome.substring(0, 3));
    acumuladoMeses.push(saldoAcumuladoGlobal);
  });

  renderizarGraficoAnual(labelsMeses, acumuladoMeses);
  renderizarStatusSaudeAnual(totalEntradasAno, totalSaidasAno, saldoAcumuladoGlobal);
  renderizarCategoriasAnual(categoriasTotaisAno, totalSaidasAno);
  renderizarReservaAnual(totalEntradasAno, totalSaidasAno);
}

function renderizarGraficoAnual(labels, dadosSaldo) {
  const elemCtx = document.getElementById('graficoEvolucaoAnual');
  if (!elemCtx) return;
  const ctx = elemCtx.getContext('2d');

  if (graficoChartInstance) {
    graficoChartInstance.destroy();
  }

  graficoChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Saldo Geral (R$)',
        data: dadosSaldo,
        borderColor: '#0d6efd',
        backgroundColor: 'rgba(13, 110, 253, 0.1)',
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: false } }
    }
  });
}

function renderizarStatusSaudeAnual(entradas, saidas, saldoFinal) {
  const card = document.getElementById('card-status-saude-anual');
  const titulo = document.getElementById('status-titulo');
  const desc = document.getElementById('status-desc');

  if (!card) return;

  card.classList.remove('status-verde', 'status-amarelo', 'status-vermelho', 'bg-secondary');

  if (entradas === 0 && saidas === 0) {
    card.classList.add('bg-secondary', 'text-white');
    titulo.textContent = 'Sem Dados';
    desc.textContent = 'Cadastre suas movimentações.';
    return;
  }

  const comp = entradas > 0 ? (saidas / entradas) * 100 : 100;

  if (saldoFinal >= 0 && comp <= 70) {
    card.classList.add('status-verde');
    titulo.textContent = 'VERDE (Excelente)';
    desc.textContent = `Comprometimento da renda: ${comp.toFixed(1)}%.`;
  } else if (saldoFinal >= 0 && comp <= 100) {
    card.classList.add('status-amarelo');
    titulo.textContent = 'AMARELO (Atenção)';
    desc.textContent = `Gastos ocupam ${comp.toFixed(1)}% das entradas.`;
  } else {
    card.classList.add('status-vermelho');
    titulo.textContent = 'VERMELHO (Crítico)';
    desc.textContent = 'Saídas superaram a receita!';
  }
}

function renderizarCategoriasAnual(catObj, totalSaidas) {
  const div = document.getElementById('container-categorias-anual');
  if (!div) return;

  div.innerHTML = '';

  if (totalSaidas === 0) {
    div.innerHTML = '<p class="text-muted text-center py-2 small">Nenhum gasto registrado.</p>';
    return;
  }

  for (const [cat, valor] of Object.entries(catObj)) {
    const pct = ((valor / totalSaidas) * 100).toFixed(1);
    div.innerHTML += `
      <div class="mb-2">
        <div class="d-flex justify-content-between small fw-bold mb-1">
          <span>${cat}</span>
          <span>${valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (${pct}%)</span>
        </div>
        <div class="progress" style="height: 8px;">
          <div class="progress-bar bg-primary" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }
}

function renderizarReservaAnual(entradas, saidas) {
  const container = document.getElementById('container-reserva-anual');
  if (!container) return;

  const saldoAno = entradas - saidas;
  const metaReservaAno = entradas * 0.20;

  let html = '<ul class="list-group list-group-flush small bg-transparent">';

  if (saldoAno > 0) {
    html += `
      <li class="list-group-item bg-transparent text-dark px-0 py-1">
        <strong class="text-success"><i class="fa-solid fa-piggy-bank me-1"></i> Reserva:</strong> 
        Saldo acumulado de ${saldoAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. 
        Meta ideal de aporte: <strong>${metaReservaAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (20%)</strong>.
      </li>`;
  } else {
    html += `
      <li class="list-group-item bg-transparent text-dark px-0 py-1">
        <strong class="text-danger"><i class="fa-solid fa-triangle-exclamation me-1"></i> Alerta:</strong> 
        O acumulado está negativo. Reduza gastos nos meses seguintes.
      </li>`;
  }

  html += '</ul>';
  container.innerHTML = html;
}