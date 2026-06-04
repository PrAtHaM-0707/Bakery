// ==========================================
// ============= MODULE: INVENTORY ============
// ==========================================

async function loadInventoryData() {
  try {
    await fetchItems();
    renderInventoryGrid();
  } catch (error) {
    console.error('Failed to load inventory data:', error);
    showToast('Failed to load inventory items: ' + error.message, 'danger');
  }
}

function renderInventoryGrid() {
  const container = document.getElementById('inventory-grid-container');
  if (!container) return;
  container.innerHTML = '';

  const searchVal = document.getElementById('inventory-search').value.toLowerCase();
  const categoryVal = document.getElementById('inventory-category-filter').value;
  const statusVal = document.getElementById('inventory-status-filter').value;

  const filtered = state.items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchVal) || 
                          (item.supplierName && item.supplierName.toLowerCase().includes(searchVal));
    const matchesCategory = categoryVal === 'all' || item.category === categoryVal;
    
    const isLow = item.currentStock <= item.minStockLimit;
    const matchesStatus = statusVal === 'all' || 
                          (statusVal === 'low' && isLow) || 
                          (statusVal === 'normal' && !isLow);
                          
    return matchesSearch && matchesCategory && matchesStatus;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="glass-panel" style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-muted);">
        <i data-lucide="package-search" style="width: 48px; height: 48px; margin-bottom: 1rem; opacity: 0.5;"></i>
        <p>No inventory items match the current filters.</p>
      </div>
    `;
    createIconsSafe({ node: container });
    return;
  }

  filtered.forEach(item => {
    const isLow = item.currentStock <= item.minStockLimit;
    const card = document.createElement('div');
    card.className = 'glass-panel item-card';
    card.innerHTML = `
      <span class="item-badge ${isLow ? 'low' : ''}">${isLow ? 'Low Stock' : 'In Stock'}</span>
      
      <div class="item-image-wrapper">
        ${item.imagePath ? 
          `<img src="${item.imagePath}" alt="${item.name}" class="item-image">` : 
          `<div class="item-image-placeholder"><i data-lucide="image"></i></div>`
        }
      </div>
      
      <span class="item-category">${item.category}</span>
      <h3 class="item-name" title="${item.name}">${item.name}</h3>
      
      <div class="item-stats-container">
        <div class="item-stat-box">
          <span class="item-stat-label">Stock level</span>
          <span class="item-stat-value ${isLow ? 'low-stock-txt' : ''}">${item.currentStock} ${item.unitType}</span>
        </div>
        <div class="item-stat-box">
          <span class="item-stat-label">Cost Price</span>
          <span class="item-stat-value">₹${item.costPrice || 0}</span>
        </div>
        <div class="item-stat-box">
          <span class="item-stat-label">Min Threshold</span>
          <span class="item-stat-value">${item.minStockLimit} ${item.unitType}</span>
        </div>
      </div>
      
      <div class="item-supplier">
        <i data-lucide="truck" style="width: 13px; height: 13px;"></i>
        <span>${item.supplierName || 'No Supplier Logged'}</span>
      </div>
      
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="openEditModal('${item._id}')">
          <i data-lucide="edit-3"></i> Edit
        </button>
        <button class="btn btn-danger btn-sm" onclick="deleteStockItem('${item._id}')">
          <i data-lucide="trash-2"></i> Delete
        </button>
      </div>
    `;
    container.appendChild(card);
  });

  // Apply visual access control on inventory grid items
  const roleLower = (state.activeRole || '').toLowerCase();
  container.querySelectorAll('.item-actions').forEach(el => {
    el.style.display = roleLower === 'admin' ? 'flex' : 'none';
  });

  createIconsSafe({ node: container });
}

window.openEditModal = function(id) {
  const item = state.items.find(i => i._id === id);
  if (!item) return;

  document.getElementById('modal-title').textContent = 'Edit Stock Item';
  document.getElementById('item-id').value = item._id;
  document.getElementById('item-name-input').value = item.name;
  document.getElementById('item-category-input').value = item.category;
  document.getElementById('item-unit-input').value = item.unitType;
  document.getElementById('item-min-input').value = item.minStockLimit;
  document.getElementById('item-current-input').value = item.currentStock;
  document.getElementById('item-supplier-input').value = item.supplierName || '';
  document.getElementById('item-cost-input').value = item.costPrice || 0;

  // Handle preview image
  const previewContainer = document.getElementById('image-preview-container');
  const previewImg = document.getElementById('image-preview');
  if (item.imagePath) {
    previewImg.src = item.imagePath;
    previewContainer.style.display = 'flex';
  } else {
    previewContainer.style.display = 'none';
    previewImg.src = '';
  }

  document.getElementById('item-modal').classList.add('active');
};

window.deleteStockItem = async function(id) {
  if (!confirm('Are you sure you want to delete this stock item? History logs will remain intact.')) {
    return;
  }

  try {
    const res = await fetch(`${API_STOCK}/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Deletion failed');

    showToast('Item deleted successfully', 'success');
    loadInventoryData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

function closeModal() {
  const modal = document.getElementById('item-modal');
  if (modal) modal.classList.remove('active');
}
