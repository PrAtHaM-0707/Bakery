// ==========================================
// ============= MODULE: DAILY STOCK UPDATE ====
// ==========================================

async function loadDailyUpdateData() {
  const dateInput = document.getElementById('daily-update-date');
  if (!dateInput) return;
  const dateStr = dateInput.value;
  if (!dateStr) return;

  try {
    // 1. Fetch active inventory
    await fetchItems();

    // 2. Fetch logs for this date
    const response = await fetch(`${API_LOGS}?date=${dateStr}`);
    if (!response.ok) throw new Error('Could not fetch daily logs');
    const logs = await response.json();

    const logsMap = {};
    logs.forEach(log => {
      logsMap[log.itemId] = log;
    });

    const tbody = document.getElementById('daily-update-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (state.items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">No items found in stock inventory. Add items first.</td></tr>`;
      return;
    }

    state.items.forEach(item => {
      const log = logsMap[item._id];
      const openingStock = log ? log.previousStock : item.currentStock;
      const usedToday = log ? log.usedToday : 0;
      const addedToday = log ? log.addedToday : 0;
      const remaining = openingStock - usedToday + addedToday;

      const tr = document.createElement('tr');
      tr.dataset.itemId = item._id;
      tr.dataset.openingStock = openingStock;

      tr.innerHTML = `
        <td>
          <div class="item-table-meta">
            ${item.imagePath ? `<img class="item-table-img" src="${item.imagePath}" alt="${item.name}">` : `<div class="item-table-icon"><i data-lucide="image"></i></div>`}
            <div class="item-table-details">
              <span class="item-table-name">${item.name}</span>
              <span class="item-table-category">${item.category}</span>
            </div>
          </div>
        </td>
        <td style="text-align: center; font-weight: 600;">${openingStock} ${item.unitType}</td>
        <td style="text-align: center;">
          <div style="display: flex; justify-content: center;">
            <div class="quantity-control">
              <button type="button" class="quantity-btn" onclick="adjustQty(this, -1)"><i data-lucide="minus"></i></button>
              <input type="number" class="quantity-input used-input" min="0" step="any" value="${usedToday}" oninput="calcRemaining(this)">
              <button type="button" class="quantity-btn" onclick="adjustQty(this, 1)"><i data-lucide="plus"></i></button>
            </div>
          </div>
        </td>
        <td style="text-align: center;">
          <div style="display: flex; justify-content: center;">
            <div class="quantity-control">
              <button type="button" class="quantity-btn" onclick="adjustQty(this, -1)"><i data-lucide="minus"></i></button>
              <input type="number" class="quantity-input added-input" min="0" step="any" value="${addedToday}" oninput="calcRemaining(this)">
              <button type="button" class="quantity-btn" onclick="adjustQty(this, 1)"><i data-lucide="plus"></i></button>
            </div>
          </div>
        </td>
        <td style="text-align: center; font-weight: 700;" class="remaining-td">
          <span class="remaining-value">${remaining >= 0 ? remaining : 0}</span> ${item.unitType}
          <div class="status-indicator ${remaining <= item.minStockLimit ? 'danger' : 'success'}" style="font-size:0.7rem; justify-content:center; margin-top:0.25rem;">
            <i data-lucide="${remaining <= item.minStockLimit ? 'alert-triangle' : 'check-circle-2'}"></i>
            <span>${remaining <= item.minStockLimit ? 'Low Stock' : 'Good'}</span>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    createIconsSafe({ node: tbody });
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

window.adjustQty = function(btn, dir) {
  const input = btn.parentElement.querySelector('.quantity-input');
  let val = parseFloat(input.value) || 0;
  val = Math.max(0, val + dir);
  input.value = val;
  window.calcRemaining(input);
};

window.calcRemaining = function(input) {
  const tr = input.closest('tr');
  const opening = parseFloat(tr.dataset.openingStock) || 0;
  const used = parseFloat(tr.querySelector('.used-input').value) || 0;
  const added = parseFloat(tr.querySelector('.added-input').value) || 0;
  const remaining = opening - used + added;

  const remainingValSpan = tr.querySelector('.remaining-value');
  remainingValSpan.textContent = remaining >= 0 ? remaining : 0;

  const itemId = tr.dataset.itemId;
  const item = state.items.find(i => i._id === itemId);
  const statusContainer = tr.querySelector('.remaining-td');
  
  if (item && statusContainer) {
    const isLow = remaining <= item.minStockLimit;
    
    // Clear old status indicators
    const oldIndicator = statusContainer.querySelector('.status-indicator');
    if (oldIndicator) oldIndicator.remove();
    
    // Insert new indicator
    const newIndicator = document.createElement('div');
    newIndicator.className = `status-indicator ${isLow ? 'danger' : 'success'}`;
    newIndicator.style.cssText = "font-size:0.7rem; justify-content:center; margin-top:0.25rem;";
    newIndicator.innerHTML = `
      <i data-lucide="${isLow ? 'alert-triangle' : 'check-circle-2'}"></i>
      <span>${isLow ? 'Low Stock' : 'Good'}</span>
    `;
    statusContainer.appendChild(newIndicator);
    
    createIconsSafe({ node: newIndicator });
  }
};

async function submitDailyUpdate() {
  const dateStr = document.getElementById('daily-update-date').value;
  if (!dateStr) {
    showToast('Please select a date first.', 'warning');
    return;
  }

  const updates = [];
  const rows = document.querySelectorAll('#daily-update-tbody tr');

  if (rows.length === 0) {
    showToast('No items to update.', 'warning');
    return;
  }

  let hasNegative = false;
  rows.forEach(row => {
    const itemId = row.dataset.itemId;
    if (!itemId) return;

    const usedToday = parseFloat(row.querySelector('.used-input').value) || 0;
    const addedToday = parseFloat(row.querySelector('.added-input').value) || 0;

    if (usedToday < 0 || addedToday < 0) {
      hasNegative = true;
    }

    updates.push({
      itemId,
      usedToday,
      addedToday
    });
  });

  if (hasNegative) {
    showToast('Stock usage and addition values cannot be negative.', 'warning');
    return;
  }

  try {
    const response = await fetch(API_DAILY, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        date: dateStr,
        updates
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Daily stock save failed');

    showToast('Daily stock update saved successfully', 'success');
    loadDailyUpdateData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}
