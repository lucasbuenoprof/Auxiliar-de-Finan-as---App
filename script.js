let todosLancamentos = JSON.parse(localStorage.getItem('financas_anual_v4')) || [];
let anoAtual = '2026';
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
  
  // 1. Obtém o ano e o mês atual real do sistema/navegador
  const hoje = new Date();
  anoAtual = hoje.getFullYear().toString();
  const mesAtualStr = (hoje.getMonth() + 1).toString().padStart(2, '0');

  if (elAno) {
    elAno.value = anoAtual;
  }

  // 2. Define o mês atual no <select> de detalhe mensal
  const elMesSel = document.getElementById('select-mes-detalhe');
  if (elMesSel) {
    elMesSel.value = mesAtualStr;
  }

  modalBs = new bootstrap.Modal(document.getElementById('modalLancamento'));

  atualizarCategoriasModal();
  
  // 3. Abre a aplicação diretamente na aba MENSAL
  alternarTela('mensal');
});

function carregarDados() {
  const elAno = document.getElementById('select-ano');
  if (elAno) anoAtual = elAno.value;

  renderizarVisaoAnual();
  renderizarTabelaMensal();
  atualizarDashboardAnual();
}

// ----------------------------------------------------
// SISTEMA DE ALERTAS E TOASTS FLUTUANTES (FEEDBACK)
// ----------------------------------------------------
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

// ----------------------------------------------------
// 1. VISÃO ANUAL (CONTÍNUA)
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
      <td class="fw-bold bg-light">${m.nome}</td>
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

  document.getElementById('resumo-ano-entradas').textContent = `Entradas: ${entradasAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
  document.getElementById('resumo-ano-saidas').textContent = `Saídas: ${saidasAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
  document.getElementById('resumo-ano-saldo').textContent = `Saldo Geral: ${saldoContinuoAcumulado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
}

// 2. DETALHAMENTO MENSAL (TETO DIÁRIO FIXO A PARTIR DA PRIMEIRA ENTRADA/POSITIVAÇÃO)
function renderizarTabelaMensal() {
  const tbody = document.getElementById('tabela-mensal-corpo');
  const hoje = new Date();
  const mesAtualPadrao = (hoje.getMonth() + 1).toString().padStart(2, '0');
  const mesSel = document.getElementById('select-mes-detalhe')?.value || mesAtualPadrao;
  
  if (!tbody) return;

  tbody.innerHTML = '';
  const chaveMes = `${anoAtual}-${mesSel}`;

  const [ano, mes] = chaveMes.split('-').map(Number);
  const totalDiasNoMes = new Date(ano, mes, 0).getDate();

  // Saldo continuado acumulado até o início deste mês
  let saldoAcumuladoGeral = todosLancamentos
    .filter(l => l.data < `${chaveMes}-01`)
    .reduce((acc, item) => item.tipo === 'entrada' ? acc + item.valor : acc - item.valor, 0);

  // Total de Entradas no mês + Saldo anterior
  const totalEntradasMes = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'entrada')
    .reduce((acc, item) => acc + item.valor, 0);

  // Total de Saídas no mês
  const totalSaidasMes = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'saida')
    .reduce((acc, item) => acc + item.valor, 0);

  // Saldo líquido final do mês para distribuição
  const saldoDisponivelTotal = saldoAcumuladoGeral + totalEntradasMes - totalSaidasMes;

  // Descobre o primeiro dia em que há entrada no mês
  const primeiroDiaComEntrada = todosLancamentos
    .filter(l => l.data.substring(0, 7) === chaveMes && l.tipo === 'entrada')
    .map(l => parseInt(l.data.split('-')[2]))
    .sort((a, b) => a - b)[0] || 1;

  // Quantidade de dias do primeiro dia de entrada até o fim do mês
  const diasParaDividir = totalDiasNoMes - primeiroDiaComEntrada + 1;

  // Calcula um ÚNICO teto fixo para todo o período a partir da entrada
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
        const badgeClass = isEntrada ? 'bg-success' : 'bg-danger';

        HTMLItens += `
          <span class="badge ${badgeClass} item-badge" onclick="editarLancamento(${item.id})" title="Editar">
            ${item.descricao} (${valFmt})
          </span>
        `;
      });
    }

    saldoAcumuladoGeral += (eDia - sDia);

    let htmlTetoDiario = '';

    // Se o saldo acumulado for negativo ou anterior à entrada, exibe '-'
    if (saldoAcumuladoGeral <= 0) {
      htmlTetoDiario = `<span class="text-muted small">-</span>`;
    } else {
      // Exibe o mesmo valor estático para todos os dias positivos
      htmlTetoDiario = `<span class="text-success fw-bold">${tetoDiarioFixo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/dia</span>`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="fw-bold bg-light">${dia}</td>
      <td class="text-start">${HTMLItens}</td>
      <td class="text-success fw-bold">${eDia > 0 ? eDia.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}</td>
      <td class="text-danger fw-bold">${sDia > 0 ? sDia.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}</td>
      <td class="${saldoAcumuladoGeral >= 0 ? 'text-primary' : 'text-danger'} fw-bold">
        ${saldoAcumuladoGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </td>
      <td>${htmlTetoDiario}</td>
    `;
    tbody.appendChild(tr);
  }
}
// ----------------------------------------------------
// 3. MODAL DE CADASTRO, EDIÇÃO E EXCLUSÃO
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
  document.getElementById('modalLancamentoTitulo').innerHTML = '<i class="fa-solid fa-pen-to-square me-2 text-primary"></i>Editar Lançamento';
  document.getElementById('modal-data').value = item.data;
  document.getElementById('modal-descricao').value = item.descricao;
  document.getElementById('modal-valor').value = item.valor;
  document.getElementById('modal-tipo').value = item.tipo;
  
  atualizarCategoriasModal();
  document.getElementById('modal-categoria').value = item.categoria;
  document.getElementById('modal-recorrente').value = item.recorrente;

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
    exibirAlerta('Lançamento atualizado com sucesso!', 'success');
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
    exibirAlerta('Novo lançamento salvo com sucesso!', 'success');
  }

  salvarLocalStorage();
  modalBs.hide();
  carregarDados();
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

  card.classList.remove('saude-bg-verde', 'saude-bg-amarelo', 'saude-bg-vermelho', 'bg-secondary');

  if (entradas === 0 && saidas === 0) {
    card.classList.add('bg-secondary');
    titulo.textContent = 'Sem Dados';
    desc.textContent = 'Cadastre suas movimentações.';
    return;
  }

  const comp = entradas > 0 ? (saidas / entradas) * 100 : 100;

  if (saldoFinal >= 0 && comp <= 70) {
    card.classList.add('saude-bg-verde');
    titulo.textContent = 'VERDE (Excelente)';
    desc.textContent = `Comprometimento da renda: ${comp.toFixed(1)}%.`;
  } else if (saldoFinal >= 0 && comp <= 100) {
    card.classList.add('saude-bg-amarelo');
    titulo.textContent = 'AMARELO (Atenção)';
    desc.textContent = `Gastos ocupam ${comp.toFixed(1)}% das entradas.`;
  } else {
    card.classList.add('saude-bg-vermelho');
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

  let html = '<ul class="list-group list-group-flush small">';

  if (saldoAno > 0) {
    html += `
      <li class="list-group-item px-0 py-1">
        <strong class="text-success"><i class="fa-solid fa-piggy-bank me-1"></i> Reserva:</strong> 
        Saldo acumulado de ${saldoAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. 
        Meta ideal de aporte: <strong>${metaReservaAno.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (20%)</strong>.
      </li>`;
  } else {
    html += `
      <li class="list-group-item px-0 py-1">
        <strong class="text-danger"><i class="fa-solid fa-triangle-exclamation me-1"></i> Alerta:</strong> 
        O acumulado está negativo. Reduza gastos nos meses seguintes.
      </li>`;
  }

  html += '</ul>';
  container.innerHTML = html;
}