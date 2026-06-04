// ==========================================
// ============= MODULE: FINANCE =============
// ==========================================

async function loadFinanceReport() {
  const startEl = document.getElementById('finance-start-date');
  const endEl = document.getElementById('finance-end-date');
  const start = startEl ? startEl.value : '';
  const end = endEl ? endEl.value : '';

  console.log(`Loading finance summary report from ${start || 'any'} to ${end || 'any'}...`);

  let url = '/api/finance/summary?';
  if (start) url += `startDate=${start}&`;
  if (end) url += `endDate=${end}&`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch finance summary');
    const data = await res.json();
    console.log('Finance summary data loaded successfully:', data);

    // Render metrics safely
    const revEl = document.getElementById('finance-revenue');
    const projRevEl = document.getElementById('finance-projected-revenue');
    const recEl = document.getElementById('finance-receivables');
    const purEl = document.getElementById('finance-purchases');
    const wasEl = document.getElementById('finance-wastage');
    const cashEl = document.getElementById('finance-cash-collections');
    const onlineEl = document.getElementById('finance-online-collections');

    if (revEl) revEl.textContent = formatCurrencySafe(data?.revenueCollected);
    if (projRevEl) projRevEl.textContent = formatCurrencySafe(data?.projectedRevenue);
    if (recEl) recEl.textContent = formatCurrencySafe(data?.outstandingReceivables);
    if (purEl) purEl.textContent = formatCurrencySafe(data?.purchaseExpense);
    if (wasEl) wasEl.textContent = formatCurrencySafe(data?.wastageExpense);
    if (cashEl) cashEl.textContent = formatCurrencySafe(data?.cashCollections);
    if (onlineEl) onlineEl.textContent = formatCurrencySafe(data?.onlineCollections);
    
    const profitEl = document.getElementById('finance-actual-profit');
    const profitCard = document.getElementById('finance-actual-profit-card');
    const profitLabel = document.getElementById('finance-actual-profit-label');
    const profitIcon = document.getElementById('finance-actual-profit-icon');

    const netProfit = data?.actualNetProfit ?? 0;
    if (profitEl) profitEl.textContent = formatCurrencySafe(Math.abs(netProfit));
    
    if (profitCard && profitLabel && profitIcon) {
      if (netProfit >= 0) {
        profitCard.className = 'glass-panel metric-card net-profit';
        profitLabel.textContent = 'Actual Net Profit';
        profitIcon.innerHTML = '<i data-lucide="trending-up"></i>';
      } else {
        profitCard.className = 'glass-panel metric-card net-loss';
        profitLabel.textContent = 'Actual Net Loss';
        profitIcon.innerHTML = '<i data-lucide="trending-down"></i>';
      }
      createIconsSafe({ node: profitIcon });
    }

    // Render charts
    updateFinanceChart(data?.trend || []);
    updatePaymentShareChart(data?.cashCollections ?? 0, data?.onlineCollections ?? 0);
  } catch (error) {
    console.error('Error loading finance report:', error);
    showToast(error.message, 'danger');
  }
}

function updateFinanceChart(trendData) {
  const chartEl = document.getElementById('financeComparisonChart');
  if (!chartEl) return;
  const ctx = chartEl.getContext('2d');

  const labels = trendData.map(item => {
    return new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  });
  
  const revenues = trendData.map(item => item.revenue);
  const expenses = trendData.map(item => item.expense);

  if (state.charts.financeComparison) {
    state.charts.financeComparison.destroy();
  }

  state.charts.financeComparison = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Sales Revenue (Income)',
          data: revenues,
          borderColor: '#34d399', // Green
          backgroundColor: 'rgba(52, 211, 153, 0.05)',
          fill: true,
          tension: 0.3,
          borderWidth: 3,
          pointBackgroundColor: '#34d399',
          pointRadius: 4
        },
        {
          label: 'Inventory Expenses',
          data: expenses,
          borderColor: '#f87171', // Red
          backgroundColor: 'rgba(248, 113, 113, 0.05)',
          fill: true,
          tension: 0.3,
          borderWidth: 3,
          pointBackgroundColor: '#f87171',
          pointRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          labels: { color: '#f3f4f6' }
        }
      },
      scales: {
        x: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } }
      }
    }
  });
}

function updatePaymentShareChart(cash, online) {
  const chartEl = document.getElementById('paymentShareChart');
  if (!chartEl) return;
  const ctx = chartEl.getContext('2d');
  
  if (state.charts.paymentShare) {
    state.charts.paymentShare.destroy();
  }

  const cashVal = cash || 0;
  const onlineVal = online || 0;
  const hasData = cashVal > 0 || onlineVal > 0;
  const data = hasData ? [cashVal, onlineVal] : [1, 1];
  const labels = hasData ? ['Cash', 'Online'] : ['No Transactions', 'No Transactions'];
  const bgColors = hasData ? ['#10b981', '#3b82f6'] : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)'];

  state.charts.paymentShare = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: bgColors,
        borderColor: '#0d0e12',
        borderWidth: 2,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      }
    }
  });
}
