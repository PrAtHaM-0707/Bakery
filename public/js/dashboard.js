// ==========================================
// ============= MODULE: DASHBOARD ============
// ==========================================

async function loadDashboardData() {
  try {
    await fetchItems();
    await fetchLowStock();
    await loadDashboardMetricsAndDeliveries();
    
    // Render metrics
    const totalItemsEl = document.getElementById('metric-total-items');
    if (totalItemsEl) totalItemsEl.textContent = state.items.length;
    
    const lowStockCount = state.lowStockItems.length;
    const lowStockCountEl = document.getElementById('metric-low-stock-count');
    if (lowStockCountEl) lowStockCountEl.textContent = lowStockCount;

    // Warning Banner
    const banner = document.getElementById('low-stock-banner');
    const badgesContainer = document.getElementById('low-stock-badges');
    
    const roleLower = (state.activeRole || '').toLowerCase();
    if (lowStockCount > 0 && roleLower !== 'delivery' && roleLower !== 'delivery staff') {
      if (banner) banner.style.display = 'flex';
      if (badgesContainer) {
        badgesContainer.innerHTML = '';
        state.lowStockItems.forEach(item => {
          const badge = document.createElement('span');
          badge.className = 'alert-badge';
          badge.innerHTML = `<i data-lucide="minus-circle" style="width:12px; height:12px;"></i> ${item.name} (${item.currentStock} ${item.unitType})`;
          badgesContainer.appendChild(badge);
        });
        createIconsSafe({ node: badgesContainer });
      }
    } else {
      if (banner) banner.style.display = 'none';
    }

    // Update Doughnut Chart
    updateDashboardChart();

    // Load and Render Recent Activity Log
    await loadDashboardActivity();
  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showToast('Failed to load dashboard metrics: ' + error.message, 'danger');
  }
}

async function loadDashboardActivity() {
  try {
    // Fetch logs from last 3 days
    const today = new Date();
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(today.getDate() - 3);
    
    const res = await fetch(`${API_LOGS}?startDate=${threeDaysAgo.toISOString().split('T')[0]}`);
    const logs = await res.json();
    
    const activityList = document.getElementById('dashboard-activity-list');
    if (!activityList) return;
    activityList.innerHTML = '';
    
    // Sort items by updated/created date
    const activities = [];
    
    // Add logs as activities
    logs.forEach(log => {
      activities.push({
        type: 'log_update',
        date: new Date(log.updatedAt || log.date),
        html: `<strong>Daily Update Saved</strong>: Used <strong>${log.usedToday} ${log.unitType}</strong> and replenished <strong>${log.addedToday} ${log.unitType}</strong> of <strong>${log.itemName}</strong> on ${new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.`,
        indicator: log.usedToday > 0 ? 'usage' : 'replenish'
      });
    });

    // Add recent items
    state.items.slice(-5).forEach(item => {
      activities.push({
        type: 'item_new',
        date: new Date(item.createdAt),
        html: `<strong>New Item Added</strong>: <strong>${item.name}</strong> was added to ${item.category} directory.`,
        indicator: 'system'
      });
    });

    // Low stock warnings
    state.lowStockItems.forEach(item => {
      activities.push({
        type: 'low_stock',
        date: new Date(),
        html: `<strong>Low Stock Warning</strong>: <strong>${item.name}</strong> is currently at <strong>${item.currentStock} ${item.unitType}</strong> (Minimum Limit: ${item.minStockLimit} ${item.unitType}).`,
        indicator: 'low'
      });
    });

    // Sort combined activities desc
    activities.sort((a, b) => b.date - a.date);

    // Limit to 8 activities
    const displayActivities = activities.slice(0, 8);
    const countEl = document.getElementById('activity-count');
    if (countEl) countEl.textContent = `${displayActivities.length} logs`;
    
    if (displayActivities.length === 0) {
      activityList.innerHTML = `<li style="text-align: center; color: var(--text-muted); padding: 1.5rem; font-size: 0.85rem;">No recent activities logged.</li>`;
      return;
    }

    displayActivities.forEach(act => {
      const li = document.createElement('li');
      li.className = 'activity-item';
      li.innerHTML = `
        <div class="activity-indicator ${act.indicator}"></div>
        <div class="activity-content">
          <div class="activity-text">${act.html}</div>
          <div class="activity-time">${formatTimeAgo(act.date)}</div>
        </div>
      `;
      activityList.appendChild(li);
    });

  } catch (error) {
    console.error('Failed to load activity logs', error);
  }
}

function updateDashboardChart() {
  const chartEl = document.getElementById('dashboardChart');
  if (!chartEl) return;
  const ctx = chartEl.getContext('2d');
  
  // Calculate categories
  const categories = {};
  state.items.forEach(item => {
    categories[item.category] = (categories[item.category] || 0) + 1;
  });
  
  let labels = Object.keys(categories);
  let data = Object.values(categories);
  let backgroundColors = [
    'rgba(236, 72, 153, 0.75)',  // Pink
    'rgba(245, 158, 11, 0.75)',  // Gold
    'rgba(16, 185, 129, 0.75)',  // Green
    'rgba(59, 130, 246, 0.75)',  // Blue
    'rgba(139, 92, 246, 0.75)'   // Violet
  ];
  
  if (state.charts.dashboard) {
    state.charts.dashboard.destroy();
  }
  
  if (labels.length === 0) {
    // Show a skeleton empty chart
    labels = ['No Data'];
    data = [1];
    backgroundColors = ['rgba(255, 255, 255, 0.05)'];
  }
  
  state.charts.dashboard = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: backgroundColors,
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
          position: 'right',
          labels: {
            color: '#f3f4f6',
            font: { family: 'Inter', size: 11 }
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              if (labels[0] === 'No Data') return ' No items found';
              return ' ' + context.label + ': ' + context.raw;
            }
          }
        }
      }
    }
  });
}

async function loadDashboardMetricsAndDeliveries() {
  try {
    const res = await fetch(API_ORDERS);
    const orders = await res.json();
    state.orders = orders;

    const todayStr = state.currentDate; // YYYY-MM-DD
    
    // Calculate tomorrow date string
    const todayObj = new Date(todayStr);
    const tomorrowObj = new Date(todayObj);
    tomorrowObj.setDate(tomorrowObj.getDate() + 1);
    const tomorrowStr = tomorrowObj.toISOString().split('T')[0];

    let ordersToday = 0;
    let ordersTomorrow = 0;
    let ordersPending = 0;
    let revenueToday = 0;

    const upcomingDeliveries = [];

    orders.forEach(order => {
      try {
        if (!order.deliveryDate) return;
        const orderDate = new Date(order.deliveryDate).toISOString().split('T')[0];
        
        if (orderDate === todayStr) {
          ordersToday++;
          if (order.status === 'Delivered') {
            revenueToday += (order.price || 0);
          }
        }
      
        if (orderDate === tomorrowStr) {
          ordersTomorrow++;
        }
      
        if (order.status === 'Pending') {
          ordersPending++;
        }

        // Upcoming deliveries (Home Delivery, status is not Delivered or Cancelled, and deliveryDate is >= today)
        if (order.deliveryType === 'Delivery' && order.status !== 'Delivered' && order.status !== 'Cancelled') {
          const delDate = new Date(order.deliveryDate);
          delDate.setHours(0,0,0,0);
          const compDate = new Date(todayStr);
          compDate.setHours(0,0,0,0);
          if (delDate >= compDate) {
            upcomingDeliveries.push(order);
          }
        }
      } catch (err) {
        console.warn('Skipped invalid order during dashboard metrics calc:', order, err);
      }
    });

    // Render metrics
    const revTodayEl = document.getElementById('metric-revenue-today');
    if (revTodayEl) revTodayEl.textContent = `₹${revenueToday}`;

    const ordTodayEl = document.getElementById('metric-orders-today');
    if (ordTodayEl) ordTodayEl.textContent = ordersToday;

    const ordTomorrowEl = document.getElementById('metric-orders-tomorrow');
    if (ordTomorrowEl) ordTomorrowEl.textContent = ordersTomorrow;

    const ordPendingEl = document.getElementById('metric-orders-pending');
    if (ordPendingEl) ordPendingEl.textContent = ordersPending;

    // Render Upcoming Deliveries
    const deliveriesTbody = document.getElementById('upcoming-deliveries-tbody');
    const deliveriesCount = document.getElementById('upcoming-deliveries-count');
    if (deliveriesTbody) {
      deliveriesTbody.innerHTML = '';
      
      // Sort upcoming deliveries by date and time
      upcomingDeliveries.sort((a, b) => {
        const da = new Date(a.deliveryDate);
        const db = new Date(b.deliveryDate);
        if (da.getTime() !== db.getTime()) {
          return da - db;
        }
        return a.deliveryTime.localeCompare(b.deliveryTime);
      });

      if (deliveriesCount) {
        deliveriesCount.textContent = `${upcomingDeliveries.length} scheduled`;
      }

      if (upcomingDeliveries.length === 0) {
        deliveriesTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No upcoming deliveries scheduled.</td></tr>`;
      } else {
        upcomingDeliveries.forEach(del => {
          const formattedDelDate = new Date(del.deliveryDate).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric'
          });
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="font-weight: 600; color: #fff;">${del.customerName} (${del.mobileNumber})</td>
            <td>${formattedDelDate} at ${del.deliveryTime}</td>
            <td>${del.cakeFlavour} (${del.cakeKg} KG)</td>
            <td><span class="badge" style="background: rgba(59, 130, 246, 0.15); color: #60a5fa; border-radius: var(--radius-sm); font-size:0.75rem; padding: 0.25rem 0.5rem;">${del.cakeType}</span></td>
            <td style="font-size: 0.85rem; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${del.deliveryAddress}">${del.deliveryAddress}</td>
            <td>
              <span class="order-status-indicator ${del.status.toLowerCase().replace(' ', '')}">
                ${del.status}
              </span>
            </td>
          `;
          deliveriesTbody.appendChild(tr);
        });
      }
    }
  } catch (error) {
    console.error('Failed to load dashboard metrics and deliveries', error);
  }
}
