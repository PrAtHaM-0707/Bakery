// ==========================================
// ============= MODULE: PRODUCTION ==========
// ==========================================

async function loadProductionData() {
  const dateInput = document.getElementById('production-dashboard-date');
  if (!dateInput) return;
  const dateStr = dateInput.value;
  if (!dateStr) return;

  console.log(`Loading production aggregates for: ${dateStr}...`);

  try {
    // 1. Fetch kitchen aggregates
    const resSummary = await fetch(`${API_ORDERS}/production-summary?date=${dateStr}`);
    if (!resSummary.ok) throw new Error('Could not fetch production aggregates');
    const data = await resSummary.json();
    const summary = data?.summary || [];
    const ingredients = data?.ingredients || { sponges: {}, creams: {} };

    const summaryGrid = document.getElementById('production-summary-grid');
    if (!summaryGrid) return;
    summaryGrid.innerHTML = '';

    if (summary.length === 0) {
      summaryGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.9rem;">
          No items scheduled for production on this date.
        </div>
      `;
    } else {
      // Render Flavour summaries
      summary.forEach(sum => {
        const card = document.createElement('div');
        card.className = 'production-summary-card';
        card.innerHTML = `
          <div class="production-summary-count">${sum.count}x</div>
          <div class="production-summary-detail">
            <span class="production-summary-flavour">${sum.flavour}</span>
            <span class="production-summary-type">${sum.type}</span>
            <span class="production-summary-weight">${sum.totalKg.toFixed(1)} KG total</span>
          </div>
        `;
        summaryGrid.appendChild(card);
      });

      // Render Sponge requirements
      Object.keys(ingredients.sponges).forEach(sponge => {
        const wt = ingredients.sponges[sponge];
        if (wt > 0) {
          const card = document.createElement('div');
          card.className = 'production-summary-card';
          card.style.borderColor = 'rgba(236, 72, 153, 0.3)'; // Pink accent for sponges
          card.innerHTML = `
            <div class="production-summary-count" style="color: var(--primary); font-size:1.5rem;"><i data-lucide="cookie"></i></div>
            <div class="production-summary-detail">
              <span class="production-summary-flavour" style="color: var(--text-muted); font-size:0.8rem; text-transform:uppercase; letter-spacing:0.5px;">Sponge Requirement</span>
              <span class="production-summary-flavour" style="font-size: 1rem;">${sponge}</span>
              <span class="production-summary-weight" style="color: #fff; font-weight:700;">${wt.toFixed(2)} KG</span>
            </div>
          `;
          summaryGrid.appendChild(card);
        }
      });

      // Render Cream requirements
      Object.keys(ingredients.creams).forEach(cream => {
        const wt = ingredients.creams[cream];
        if (wt > 0) {
          const card = document.createElement('div');
          card.className = 'production-summary-card';
          card.style.borderColor = 'rgba(245, 158, 11, 0.3)'; // Gold accent for creams
          card.innerHTML = `
            <div class="production-summary-count" style="color: var(--accent); font-size:1.5rem;"><i data-lucide="droplet"></i></div>
            <div class="production-summary-detail">
              <span class="production-summary-flavour" style="color: var(--text-muted); font-size:0.8rem; text-transform:uppercase; letter-spacing:0.5px;">Cream Requirement</span>
              <span class="production-summary-flavour" style="font-size: 1rem;">${cream}</span>
              <span class="production-summary-weight" style="color: #fff; font-weight:700;">${wt.toFixed(2)} KG</span>
            </div>
          `;
          summaryGrid.appendChild(card);
        }
      });
    }

    // 2. Fetch detailed order checklist
    const resDetails = await fetch(`${API_ORDERS}?date=${dateStr}`);
    const details = await resDetails.json();

    const tbody = document.getElementById('production-checklist-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Filter out cancelled orders from production print lists
    const activeProductionOrders = details.filter(d => d.status !== 'Cancelled');

    if (activeProductionOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;">No active orders registered in production for this day.</td></tr>`;
      return;
    }

    activeProductionOrders.forEach(ord => {
      const chk = ord.productionChecklist || { spongeReady: false, creamReady: false, decorationDone: false, packed: false };
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 600; color: #fff;">${ord.deliveryTime}</td>
        <td>
          <div class="item-table-meta">
            ${ord.photoPath ? `<img class="item-table-img" src="${ord.photoPath}" alt="Reference">` : `<div class="item-table-icon"><i data-lucide="cake"></i></div>`}
            <div class="item-table-details">
              <span class="item-table-name">${ord.cakeFlavour}</span>
              <span class="item-table-category">${ord.cakeKg} KG</span>
            </div>
          </div>
        </td>
        <td>
          <div class="item-table-details">
            <span class="item-table-name" style="font-size: 0.85rem;">${ord.cakeType}</span>
            <span class="item-table-category">${ord.deliveryType} (${ord.customerName})</span>
          </div>
        </td>
        <td>
          <div style="font-size: 0.85rem;">
            <div style="font-weight: 700; color: var(--accent);">${ord.nameOnCake ? `Writing: "${ord.nameOnCake}"` : 'No Writing'}</div>
            <div style="color: var(--text-muted); margin-top: 0.15rem; font-style:italic;">${ord.specialInstructions || ''}</div>
            ${ord.customDesignNotes ? `<div style="color: #60a5fa; margin-top: 0.15rem;">Design: ${ord.customDesignNotes}</div>` : ''}
          </div>
        </td>
        <td style="text-align: center;">
          <input type="checkbox" class="prod-checkbox" ${chk.spongeReady ? 'checked' : ''} onchange="toggleChecklistItem('${ord._id}', 'spongeReady', this.checked)">
        </td>
        <td style="text-align: center;">
          <input type="checkbox" class="prod-checkbox" ${chk.creamReady ? 'checked' : ''} onchange="toggleChecklistItem('${ord._id}', 'creamReady', this.checked)">
        </td>
        <td style="text-align: center;">
          <input type="checkbox" class="prod-checkbox" ${chk.decorationDone ? 'checked' : ''} onchange="toggleChecklistItem('${ord._id}', 'decorationDone', this.checked)">
        </td>
        <td style="text-align: center;">
          <input type="checkbox" class="prod-checkbox" ${chk.packed ? 'checked' : ''} onchange="toggleChecklistItem('${ord._id}', 'packed', this.checked)">
        </td>
        <td style="text-align: center;">
          <span class="order-status-indicator ${ord.status.toLowerCase().replace(' ', '')}">
            ${ord.status}
          </span>
        </td>
      `;
      tbody.appendChild(tr);
    });

    createIconsSafe({ node: tbody });
    createIconsSafe({ node: summaryGrid });
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

window.toggleChecklistItem = async function(id, stage, value) {
  try {
    // 1. Fetch current order
    const resGet = await fetch(`${API_ORDERS}?id=${id}`);
    const orders = await resGet.json();
    const order = orders.find(o => o._id === id);
    if (!order) throw new Error('Order not found');

    const checklist = order.productionChecklist || { spongeReady: false, creamReady: false, decorationDone: false, packed: false };
    checklist[stage] = value;

    // 2. Automatically transition status based on checklist progression
    let newStatus = order.status;
    const allChecked = checklist.spongeReady && checklist.creamReady && checklist.decorationDone && checklist.packed;
    const someChecked = checklist.spongeReady || checklist.creamReady || checklist.decorationDone || checklist.packed;

    if (allChecked && (order.status === 'Pending' || order.status === 'In Production')) {
      newStatus = 'Ready';
    } else if (!allChecked && order.status === 'Ready') {
      newStatus = 'In Production';
    } else if (someChecked && order.status === 'Pending') {
      newStatus = 'In Production';
    } else if (!someChecked && order.status === 'In Production') {
      newStatus = 'Pending';
    }

    // Save changes
    const response = await fetch(`${API_ORDERS}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        productionChecklist: checklist,
        status: newStatus
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Checklist save failed');

    if (newStatus !== order.status) {
      showToast(`Order status updated to ${newStatus}`, 'success');
    }
    
    loadProductionData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
};
