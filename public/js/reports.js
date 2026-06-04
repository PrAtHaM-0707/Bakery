// ==========================================
// ============= MODULE: REPORTS ============
// ==========================================

async function loadReportsData() {
  await fetchItems();
  populateReportsItemFilter();
  populateWastageItemSelect();
  generateReport();
}

function populateReportsItemFilter() {
  const filter = document.getElementById('report-item-filter');
  if (!filter) return;
  
  // Save current selection value
  const currentVal = filter.value;
  
  filter.innerHTML = '<option value="all">All Items</option>';
  state.items.forEach(item => {
    const option = document.createElement('option');
    option.value = item._id;
    option.textContent = item.name;
    filter.appendChild(option);
  });
  
  // Restore value if still valid
  if ([...filter.options].some(opt => opt.value === currentVal)) {
    filter.value = currentVal;
  }
}

async function generateReport() {
  const start = document.getElementById('report-start-date').value;
  const end = document.getElementById('report-end-date').value;
  const itemId = document.getElementById('report-item-filter').value;
  const category = document.getElementById('report-category-filter').value;

  let url = `${API_LOGS}?`;
  if (start) url += `startDate=${start}&`;
  if (end) url += `endDate=${end}&`;
  if (itemId && itemId !== 'all') url += `itemId=${itemId}&`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch historical reports');
    let logs = await res.json();

    // Client-side category filtering since logs snapshot category
    if (category && category !== 'all') {
      logs = logs.filter(log => log.category === category);
    }

    state.logs = logs;
    renderReportsTable();
    updateReportsCharts();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

function renderReportsTable() {
  const tbody = document.getElementById('reports-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (state.logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No historical stock logs found for this filter combination.</td></tr>`;
    return;
  }

  state.logs.forEach(log => {
    // Find item configuration for min limit logic
    const item = state.items.find(i => i._id === log.itemId);
    const minLimit = item ? item.minStockLimit : 0;
    const isLow = log.remainingStock <= minLimit;
    
    const formattedDate = new Date(log.date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: 500;">${formattedDate}</td>
      <td style="font-weight: 600; color: #fff;">${log.itemName}</td>
      <td><span class="item-category">${log.category}</span></td>
      <td style="text-align: right;">${log.previousStock} ${log.unitType}</td>
      <td style="text-align: right; color: var(--accent); font-weight: 600;">-${log.usedToday} ${log.unitType}</td>
      <td style="text-align: right; color: var(--success); font-weight: 600;">+${log.addedToday} ${log.unitType}</td>
      <td style="text-align: right; font-weight: 700;">${log.remainingStock} ${log.unitType}</td>
      <td style="text-align: center;">
        <span class="status-indicator ${isLow ? 'danger' : 'success'}">
          <i data-lucide="${isLow ? 'alert-triangle' : 'check-circle-2'}"></i>
          <span>${isLow ? 'Low Stock' : 'Good'}</span>
        </span>
      </td>
    `;
    tbody.appendChild(tr);
  });

  createIconsSafe({ node: tbody });
}

function updateReportsCharts() {
  const consumptionChartEl = document.getElementById('consumptionChart');
  const additionsChartEl = document.getElementById('additionsChart');
  if (!consumptionChartEl || !additionsChartEl) return;
  const consumptionCtx = consumptionChartEl.getContext('2d');
  const additionsCtx = additionsChartEl.getContext('2d');

  // Group logs by date
  const dateGroups = {};
  state.logs.forEach(log => {
    const d = new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (!dateGroups[d]) {
      dateGroups[d] = { used: 0, added: 0 };
    }
    dateGroups[d].used += log.usedToday;
    dateGroups[d].added += log.addedToday;
  });

  // Sort dates chronological
  const sortedDates = Object.keys(dateGroups).reverse();
  const consumptionData = sortedDates.map(d => dateGroups[d].used);
  const additionsData = sortedDates.map(d => dateGroups[d].added);

  // Consumption Line Chart
  if (state.charts.consumption) {
    state.charts.consumption.destroy();
  }
  
  if (sortedDates.length === 0) return;

  state.charts.consumption = new Chart(consumptionCtx, {
    type: 'line',
    data: {
      labels: sortedDates,
      datasets: [{
        label: 'Stock Used',
        data: consumptionData,
        borderColor: 'rgba(236, 72, 153, 1)', // Pink
        backgroundColor: 'rgba(236, 72, 153, 0.1)',
        fill: true,
        tension: 0.35,
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } }
      }
    }
  });

  // Additions Bar Chart
  if (state.charts.additions) {
    state.charts.additions.destroy();
  }
  state.charts.additions = new Chart(additionsCtx, {
    type: 'bar',
    data: {
      labels: sortedDates,
      datasets: [{
        label: 'Stock Added',
        data: additionsData,
        backgroundColor: 'rgba(245, 158, 11, 0.7)', // Gold
        borderColor: 'rgba(245, 158, 11, 1)',
        borderWidth: 1.5,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { ticks: { color: '#9ca3af', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } }
      }
    }
  });
}

function exportReportsToCSV() {
  if (state.logs.length === 0) {
    showToast('No logs to export', 'warning');
    return;
  }

  let csvContent = 'data:text/csv;charset=utf-8,';
  csvContent += 'Date,Item Name,Category,Previous Stock,Used Today,Added Today,Remaining Stock,Unit\n';

  state.logs.forEach(log => {
    const row = [
      new Date(log.date).toISOString().split('T')[0],
      `"${log.itemName.replace(/"/g, '""')}"`,
      `"${log.category.replace(/"/g, '""')}"`,
      log.previousStock,
      log.usedToday,
      log.addedToday,
      log.remainingStock,
      log.unitType
    ].join(',');
    csvContent += row + '\n';
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `gifted_delights_stock_report_${state.currentDate}.csv`);
  document.body.appendChild(link); // Required for FF
  link.click();
  document.body.removeChild(link);
}

window.switchReportTab = function(tabName) {
  // Update buttons
  const btnSales = document.getElementById('btn-report-sales');
  const btnFinance = document.getElementById('btn-report-finance');
  const btnStock = document.getElementById('btn-report-stock');
  const btnOrders = document.getElementById('btn-report-orders');
  const btnAtt = document.getElementById('btn-report-attendance');

  if (btnSales) btnSales.classList.toggle('active', tabName === 'sales');
  if (btnFinance) btnFinance.classList.toggle('active', tabName === 'finance');
  if (btnStock) btnStock.classList.toggle('active', tabName === 'stock');
  if (btnOrders) btnOrders.classList.toggle('active', tabName === 'orders');
  if (btnAtt) btnAtt.classList.toggle('active', tabName === 'attendance');

  // Update panels
  const tabSales = document.getElementById('tab-report-sales');
  const tabFinance = document.getElementById('tab-report-finance');
  const tabStock = document.getElementById('tab-report-stock');
  const tabOrders = document.getElementById('tab-report-orders');
  const tabAtt = document.getElementById('tab-report-attendance');

  if (tabSales) tabSales.style.display = tabName === 'sales' ? 'block' : 'none';
  if (tabFinance) tabFinance.style.display = tabName === 'finance' ? 'block' : 'none';
  if (tabStock) tabStock.style.display = tabName === 'stock' ? 'block' : 'none';
  if (tabOrders) tabOrders.style.display = tabName === 'orders' ? 'block' : 'none';
  if (tabAtt) tabAtt.style.display = tabName === 'attendance' ? 'block' : 'none';

  if (tabName === 'sales') {
    loadSalesReport();
  } else if (tabName === 'finance') {
    loadFinanceReport();
  } else if (tabName === 'stock') {
    loadReportsData();
  } else if (tabName === 'orders') {
    loadOrderAnalyticsReport();
  } else if (tabName === 'attendance') {
    loadAttendanceViewData();
  }
};

window.switchStockSubTab = function(subTabName) {
  const btnLogs = document.getElementById('btn-show-stock-logs');
  const btnWastage = document.getElementById('btn-show-wastage-logs');
  if (btnLogs) btnLogs.classList.toggle('active', subTabName === 'logs');
  if (btnWastage) btnWastage.classList.toggle('active', subTabName === 'wastage');

  const wrapperLogs = document.getElementById('stock-logs-table-wrapper');
  const wrapperWastage = document.getElementById('wastage-logs-table-wrapper');
  if (wrapperLogs) wrapperLogs.style.display = subTabName === 'logs' ? 'block' : 'none';
  if (wrapperWastage) wrapperWastage.style.display = subTabName === 'wastage' ? 'block' : 'none';

  if (subTabName === 'wastage') {
    loadWastageLogs();
  } else {
    generateReport();
  }
};

async function loadWastageLogs() {
  const start = document.getElementById('report-start-date').value;
  const end = document.getElementById('report-end-date').value;

  let url = '/api/stock/wastage?';
  if (start) url += `startDate=${start}&`;
  if (end) url += `endDate=${end}&`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch wastage logs');
    const logs = await res.json();
    state.wastageLogs = logs;

    renderWastageTable();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

function renderWastageTable() {
  const tbody = document.getElementById('wastage-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!state.wastageLogs || state.wastageLogs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">No wastage logs found for this period.</td></tr>`;
    return;
  }

  state.wastageLogs.forEach(log => {
    const formattedDate = new Date(log.date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: 500;">${formattedDate}</td>
      <td style="font-weight: 600; color: #fff;">${log.itemName}</td>
      <td style="text-align: right; color: var(--danger); font-weight: 600;">${log.quantity}</td>
      <td>${log.unitType}</td>
      <td style="font-style: italic;">${log.reason}</td>
    `;
    tbody.appendChild(tr);
  });
}

function populateWastageItemSelect() {
  const select = document.getElementById('wastage-item-select');
  if (!select) return;
  select.innerHTML = '<option value="">Select Item...</option>';
  state.items.forEach(item => {
    const option = document.createElement('option');
    option.value = item._id;
    option.textContent = `${item.name} (${item.unitType})`;
    select.appendChild(option);
  });
}

async function handleWastageSubmit(e) {
  e.preventDefault();
  
  const dateVal = document.getElementById('wastage-date').value;
  const itemId = document.getElementById('wastage-item-select').value;
  const quantity = parseFloat(document.getElementById('wastage-quantity').value);
  const reasonSelect = document.getElementById('wastage-reason').value;
  
  let reason = reasonSelect;
  if (reasonSelect === 'Other') {
    reason = document.getElementById('wastage-custom-reason').value;
  }

  if (!itemId || isNaN(quantity) || quantity <= 0 || !reason) {
    showToast('Please fill all mandatory fields with valid values.', 'warning');
    return;
  }

  try {
    const response = await fetch('/api/stock/wastage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        date: dateVal,
        itemId,
        quantity,
        reason
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Saving wastage log failed');

    showToast('Stock wastage logged successfully', 'success');
    e.target.reset();
    document.getElementById('wastage-date').value = state.currentDate;
    const customGroup = document.getElementById('wastage-custom-reason-group');
    if (customGroup) customGroup.style.display = 'none';
    
    // Reload items and wastage logs
    await fetchItems();
    populateWastageItemSelect();
    loadWastageLogs();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

async function loadSalesReport() {
  const start = document.getElementById('sales-start-date').value;
  const end = document.getElementById('sales-end-date').value;

  let url = '/api/orders/sales-report?';
  if (start) url += `startDate=${start}&`;
  if (end) url += `endDate=${end}&`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch sales report data');
    const reportData = await res.json();

    // Render totals safely
    const salesTodayEl = document.getElementById('sales-today');
    const salesWeeklyEl = document.getElementById('sales-weekly');
    const salesMonthlyEl = document.getElementById('sales-monthly');

    if (salesTodayEl) salesTodayEl.textContent = formatCurrencySafe(reportData?.totals?.today);
    if (salesWeeklyEl) salesWeeklyEl.textContent = formatCurrencySafe(reportData?.totals?.weekly);
    if (salesMonthlyEl) salesMonthlyEl.textContent = formatCurrencySafe(reportData?.totals?.monthly);

    // Render sales trend chart
    updateSalesTrendChart(reportData.trend);
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

function updateSalesTrendChart(trendData) {
  const chartEl = document.getElementById('salesTrendChart');
  if (!chartEl) return;
  const ctx = chartEl.getContext('2d');

  const labels = trendData.map(item => {
    return new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  });
  const data = trendData.map(item => item.revenue);

  if (state.charts.salesTrend) {
    state.charts.salesTrend.destroy();
  }

  state.charts.salesTrend = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Revenue (₹)',
        data: data,
        borderColor: '#10b981', // green for sales
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.3,
        borderWidth: 3,
        pointBackgroundColor: '#10b981',
        pointRadius: 4
      }]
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

async function loadOrderAnalyticsReport() {
  const start = document.getElementById('sales-start-date').value;
  const end = document.getElementById('sales-end-date').value;

  let url = '/api/orders/sales-report?';
  if (start) url += `startDate=${start}&`;
  if (end) url += `endDate=${end}&`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch analytics data');
    const reportData = await res.json();

    // Render list
    const countsList = document.getElementById('order-status-counts-list');
    if (countsList) countsList.innerHTML = '';

    const colorsMap = {
      Pending: '#f59e0b',       // Amber
      'In Production': '#60a5fa', // Blue
      Ready: '#ec4899',         // Pink
      Delivered: '#10b981',     // Green
      Cancelled: '#ef4444'      // Red
    };

    const statusCounts = reportData?.statusCounts || {};
    Object.keys(statusCounts).forEach(status => {
      const count = statusCounts[status];
      const color = colorsMap[status] || '#9ca3af';

      const li = document.createElement('li');
      li.style.display = 'flex';
      li.style.justifyContent = 'space-between';
      li.style.alignItems = 'center';
      li.style.padding = '0.4rem 0';
      li.style.borderBottom = '1px solid rgba(255, 255, 255, 0.05)';
      li.innerHTML = `
        <span style="display:flex; align-items:center; gap:0.5rem; font-weight:500;">
          <span style="display:inline-block; width:12px; height:12px; border-radius:50%; background-color:${color};"></span>
          ${status}
        </span>
        <span style="font-weight:700; color:#fff; font-size:1.05rem;">${count}</span>
      `;
      if (countsList) countsList.appendChild(li);
    });

    // Render Doughnut/Pie Chart
    updateOrderStatusChart(reportData.statusCounts, colorsMap);
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

function updateOrderStatusChart(statusCounts, colorsMap) {
  const chartEl = document.getElementById('orderStatusChart');
  if (!chartEl) return;
  const ctx = chartEl.getContext('2d');

  const labels = Object.keys(statusCounts);
  const data = Object.values(statusCounts);
  const bgColors = labels.map(status => colorsMap[status] || '#9ca3af');

  if (state.charts.orderStatus) {
    state.charts.orderStatus.destroy();
  }

  state.charts.orderStatus = new Chart(ctx, {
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
