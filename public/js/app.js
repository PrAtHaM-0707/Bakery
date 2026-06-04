// --- Global State ---
const state = {
  items: [],
  lowStockItems: [],
  logs: [],
  orders: [],
  activeView: 'dashboard',
  currentDate: '', // Set on init to today's date YYYY-MM-DD
  selectedDate: '', // Selected date for orders view
  calendarMonth: new Date().getMonth(), // 0-11
  calendarYear: new Date().getFullYear(),
  orderSubView: 'calendar', // 'calendar' | 'daily' | 'weekly'
  productionDate: '', // Selected date for production dashboard
  activeRole: '', // Loaded from session
  activeUser: null, // Loaded from session
  wastageLogs: [],
  employees: [],
  attendanceLogs: [],
  attendanceDate: '',
  attendanceViewDate: '',
  charts: {
    dashboard: null,
    consumption: null,
    additions: null,
    salesTrend: null,
    orderStatus: null,
    financeComparison: null
  }
};

// --- Error Boundary and Safe Utilities ---
window.onerror = function (message, source, lineno, colno, error) {
  const errText = `JS Error: ${message} at ${source}:${lineno}:${colno}`;
  console.error(errText, error);
  if (typeof showToast === 'function') {
    showToast(errText, 'danger');
  }
  return false;
};

window.addEventListener('unhandledrejection', function (event) {
  const errText = `Promise Rejection: ${event.reason}`;
  console.error(errText);
  if (typeof showToast === 'function') {
    showToast(errText, 'danger');
  }
});

function createIconsSafe(options) {
  if (typeof lucide !== 'undefined') {
    try {
      lucide.createIcons(options);
    } catch (e) {
      console.warn('Lucide icon rendering failed:', e);
    }
  } else {
    console.warn('Lucide library not loaded yet');
  }
}

function formatCurrencySafe(value) {
  if (value === undefined || value === null || isNaN(value)) {
    return '₹0';
  }
  return `₹${Number(value).toLocaleString()}`;
}

// --- API Endpoints ---
const API_STOCK = '/api/stock';
const API_DAILY = '/api/stock/daily-update';
const API_LOGS = '/api/stock/log';
const API_ORDERS = '/api/orders';

// --- Global Fetch Interceptor ---
const originalFetch = window.fetch;
window.fetch = async function (url, options = {}) {
  const token = localStorage.getItem('bakery_token');
  if (token && !url.includes('/api/auth/login')) {
    if (!options.headers) {
      options.headers = {};
    }
    if (!(options.headers instanceof Headers)) {
      options.headers['Authorization'] = `Bearer ${token}`;
    } else {
      options.headers.set('Authorization', `Bearer ${token}`);
    }
  }
  
  const response = await originalFetch(url, options);
  
  if ((response.status === 401 || response.status === 403) && !url.includes('/api/auth/login') && !url.includes('/api/auth/me')) {
    localStorage.removeItem('bakery_token');
    showLoginPortal();
  }
  return response;
};

function showLoginPortal() {
  const portal = document.getElementById('login-portal');
  if (portal) portal.style.display = 'flex';
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.style.display = 'none';
  const main = document.querySelector('main');
  if (main) main.style.display = 'none';
}

function hideLoginPortal() {
  const portal = document.getElementById('login-portal');
  if (portal) portal.style.display = 'none';
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.style.display = 'flex';
  const main = document.querySelector('main');
  if (main) main.style.display = 'block';
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOMContentLoaded: Initializing Gifted Delights Admin Panel...');
  createIconsSafe();
  initApp();
  setupEventListeners();
});

async function initApp() {
  const token = localStorage.getItem('bakery_token');
  if (!token) {
    console.log('[CLIENT-AUTH] No active session token found. Directing to login portal.');
    showLoginPortal();
    return;
  }
  
  try {
    console.log('[CLIENT-AUTH] Found active session token. Verifying session...');
    const res = await fetch('/api/auth/me');
    if (!res.ok) {
      throw new Error('Session expired');
    }
    const user = await res.json();
    console.log(`[CLIENT-AUTH] Session verified successfully. User: ${user.name} | Role: ${user.role}`);
    state.activeRole = user.role;
    state.activeUser = user;
    
    const nameEl = document.getElementById('logged-user-name');
    if (nameEl) nameEl.textContent = user.name;
    
    hideLoginPortal();
    loadAppContent();
  } catch (err) {
    console.warn('[CLIENT-AUTH] Token verification failed:', err.message);
    localStorage.removeItem('bakery_token');
    showLoginPortal();
  }
}

function loadAppContent() {
  // Set default date for daily updates to today
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  state.currentDate = `${year}-${month}-${day}`;
  state.selectedDate = state.currentDate;
  state.productionDate = state.currentDate;
  
  const dateInput = document.getElementById('daily-update-date');
  if (dateInput) {
    dateInput.value = state.currentDate;
    dateInput.max = state.currentDate; // Restrict future updates
  }

  const prodDateInput = document.getElementById('production-dashboard-date');
  if (prodDateInput) {
    prodDateInput.value = state.currentDate;
  }

  // Set default dates in reports
  const pastWeek = new Date();
  pastWeek.setDate(today.getDate() - 7);
  const pwYear = pastWeek.getFullYear();
  const pwMonth = String(pastWeek.getMonth() + 1).padStart(2, '0');
  const pwDay = String(pastWeek.getDate()).padStart(2, '0');
  
  const reportStart = document.getElementById('report-start-date');
  const reportEnd = document.getElementById('report-end-date');
  if (reportStart && reportEnd) {
    reportStart.value = `${pwYear}-${pwMonth}-${pwDay}`;
    reportEnd.value = state.currentDate;
  }

  // Set default dates in sales reports
  const salesStart = document.getElementById('sales-start-date');
  const salesEnd = document.getElementById('sales-end-date');
  if (salesStart && salesEnd) {
    salesStart.value = `${pwYear}-${pwMonth}-${pwDay}`;
    salesEnd.value = state.currentDate;
  }

  // Set default dates in finance reports
  const financeStart = document.getElementById('finance-start-date');
  const financeEnd = document.getElementById('finance-end-date');
  if (financeStart && financeEnd) {
    financeStart.value = `${pwYear}-${pwMonth}-${pwDay}`;
    financeEnd.value = state.currentDate;
  }

  // Set wastage default date
  const wastageDateInput = document.getElementById('wastage-date');
  if (wastageDateInput) {
    wastageDateInput.value = state.currentDate;
    wastageDateInput.max = state.currentDate;
  }

  // Set attendance default dates
  state.attendanceDate = state.currentDate;
  state.attendanceViewDate = state.currentDate;
  
  const attLogDate = document.getElementById('attendance-log-date');
  if (attLogDate) attLogDate.value = state.attendanceDate;

  const attViewDate = document.getElementById('attendance-view-date');
  if (attViewDate) attViewDate.value = state.attendanceViewDate;

  // Initialize Icons
  createIconsSafe();
  
  // Switch to initial view
  console.log('App content loaded. Switched to dashboard view.');
  switchView('dashboard');

  // Apply Role Permissions on launch
  applyRolePermissions();
}

// --- Navigation / View Router ---
function switchView(viewName) {
  state.activeView = viewName;
  
  // Update sidebar links active class
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.dataset.view === viewName) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Toggle view sections
  document.querySelectorAll('.view-section').forEach(section => {
    if (section.id === `${viewName}-view`) {
      section.classList.add('active');
    } else {
      section.classList.remove('active');
    }
  });

  // Update header text based on view
  const title = document.getElementById('view-title');
  const subtitle = document.getElementById('view-subtitle');
  
  if (viewName === 'dashboard') {
    if (title) title.textContent = 'Dashboard Overview';
    if (subtitle) subtitle.textContent = 'Real-time statistics and stock alerts';
    if (typeof loadDashboardData === 'function') loadDashboardData();
  } else if (viewName === 'inventory') {
    if (title) title.textContent = 'Stock Inventory';
    if (subtitle) subtitle.textContent = 'Manage bakery raw materials and packaging';
    if (typeof loadInventoryData === 'function') loadInventoryData();
  } else if (viewName === 'daily-update') {
    if (title) title.textContent = 'Daily Stock Update';
    if (subtitle) subtitle.textContent = 'Record daily ingredient usage and additions';
    if (typeof loadDailyUpdateData === 'function') loadDailyUpdateData();
  } else if (viewName === 'orders') {
    if (title) title.textContent = 'Cake Orders';
    if (subtitle) subtitle.textContent = 'Manage customer bookings, calendar schedule and pick-ups';
    if (typeof loadOrdersData === 'function') loadOrdersData();
  } else if (viewName === 'production') {
    if (title) title.textContent = 'Daily Production Sheet';
    if (subtitle) subtitle.textContent = 'Checklist and flavor breakdowns for the kitchen team';
    if (typeof loadProductionData === 'function') loadProductionData();
  } else if (viewName === 'attendance') {
    if (title) title.textContent = 'Staff Attendance';
    if (subtitle) subtitle.textContent = 'Record daily registry and view reports';
    if (typeof loadAttendanceViewData === 'function') loadAttendanceViewData();
  } else if (viewName === 'finance') {
    if (title) title.textContent = 'Finance Hub';
    if (subtitle) subtitle.textContent = 'Analyze revenues, payment modes, outstanding balances, and net profits';
    if (typeof loadFinanceReport === 'function') loadFinanceReport();
  } else if (viewName === 'reports') {
    if (title) title.textContent = 'Reports & History';
    if (subtitle) subtitle.textContent = 'Analyze usage trends and stock reports';
    
    // Load the active subtab in reports
    const activeSubTab = document.querySelector('.sub-tabs-nav .btn.active');
    if (activeSubTab) {
      const tabName = activeSubTab.id.replace('btn-report-', '');
      if (typeof switchReportTab === 'function') switchReportTab(tabName);
    } else {
      if (typeof switchReportTab === 'function') switchReportTab('sales');
    }
  }

  // Mobile sidebar closure
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.remove('active');
}

// --- Fetch Functions ---
async function fetchItems() {
  try {
    const res = await fetch(API_STOCK);
    if (!res.ok) throw new Error('Failed to load items');
    state.items = await res.json();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

async function fetchLowStock() {
  try {
    const res = await fetch(`${API_STOCK}/low-stock`);
    if (!res.ok) throw new Error('Failed to load low stock items');
    state.lowStockItems = await res.json();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

function closeModal() {
  const modal = document.getElementById('item-modal');
  if (modal) modal.classList.remove('active');
}

// --- Toast notification utility ---
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let iconName = 'check-circle';
  if (type === 'danger') iconName = 'x-circle';
  if (type === 'warning') iconName = 'alert-circle';
  
  toast.innerHTML = `
    <i class="toast-icon" data-lucide="${iconName}"></i>
    <span class="toast-message">${message}</span>
  `;
  
  container.appendChild(toast);
  createIconsSafe({ node: toast });

  // Auto-remove after 4 seconds
  setTimeout(() => {
    toast.style.animation = 'slideInToast 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}

// --- Formats timestamp to a friendly readable time ---
function formatTimeAgo(dateObj) {
  const now = new Date();
  const diffMs = now - dateObj;
  
  if (diffMs < 60000) return 'Just now';
  
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins}m ago`;
  
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  
  return dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateLong(dateStr) {
  const dateObj = new Date(dateStr);
  return dateObj.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// --- Role Based Permissions ---
function applyRolePermissions() {
  const role = state.activeRole || 'Kitchen';
  const roleLower = role.toLowerCase();
  
  const badge = document.getElementById('current-role-badge');
  if (badge) {
    const rolesMap = {
      admin: 'Super Admin',
      kitchen: 'Kitchen Staff',
      'order desk': 'Order Staff',
      delivery: 'Delivery Staff'
    };
    badge.textContent = rolesMap[roleLower] || `${role} Staff`;
  }
  
  const avatar = document.getElementById('current-role-avatar');
  if (avatar) {
    avatar.textContent = role.charAt(0).toUpperCase();
  }

  // Sidebar links visibility
  const sidebarLinks = {
    dashboard: ['admin', 'order desk', 'delivery'],
    inventory: ['admin', 'kitchen'],
    'daily-update': ['admin', 'kitchen'],
    orders: ['admin', 'order desk'],
    production: ['admin', 'kitchen'],
    attendance: ['admin'],
    finance: ['admin'],
    reports: ['admin']
  };

  document.querySelectorAll('.nav-links li').forEach(li => {
    const link = li.querySelector('.nav-link');
    if (!link) return;
    const view = link.dataset.view;
    const allowed = sidebarLinks[view] || ['admin'];
    
    if (allowed.includes(roleLower)) {
      li.style.display = 'block';
    } else {
      li.style.display = 'none';
    }
  });

  // Check if current view is authorized for this role. If not, redirect to the first allowed view.
  const currentView = state.activeView;
  const allowedViewsForRole = Object.keys(sidebarLinks).filter(view => sidebarLinks[view].includes(roleLower));
  
  if (!allowedViewsForRole.includes(currentView)) {
    const defaultView = allowedViewsForRole[0] || 'dashboard';
    switchView(defaultView);
  } else {
    // Hide standard elements for Delivery staff on Dashboard view
    const lowStockAlert = document.getElementById('low-stock-banner');
    const metricsGrid = document.querySelector('.dashboard-grid');
    const detailsGrid = document.querySelector('.dashboard-details-grid');
    
    if (currentView === 'dashboard') {
      if (roleLower === 'delivery' || roleLower === 'delivery staff') {
        if (lowStockAlert) lowStockAlert.style.display = 'none';
        if (metricsGrid) metricsGrid.style.display = 'none';
        if (detailsGrid) detailsGrid.style.display = 'none';
      } else {
        // Restore standard panels
        if (metricsGrid) metricsGrid.style.display = 'grid';
        if (detailsGrid) detailsGrid.style.display = 'grid';
      }
    }
  }

  // Admin-only buttons on pages
  const btnAdd = document.getElementById('btn-add-item');
  if (btnAdd) {
    btnAdd.style.display = roleLower === 'admin' ? 'block' : 'none';
  }
  
  const btnManageStaff = document.getElementById('btn-manage-staff');
  if (btnManageStaff) {
    btnManageStaff.style.display = roleLower === 'admin' ? 'block' : 'none';
  }
  
  // Disable stock item actions for non-admin
  document.querySelectorAll('.item-actions').forEach(el => {
    el.style.display = roleLower === 'admin' ? 'flex' : 'none';
  });
}

// --- Form & Action Handlers ---
function setupEventListeners() {
  // Sidebar links
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = link.dataset.view;
      switchView(view);
    });
  });

  // Mobile sidebar toggle
  const toggleBtn = document.getElementById('menu-toggle-btn');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      if (sidebar) sidebar.classList.add('active');
    });
  }

  // Close sidebar clicking outside
  document.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('menu-toggle-btn');
    if (sidebar && sidebar.classList.contains('active') && 
        !sidebar.contains(e.target) && 
        (!toggle || !toggle.contains(e.target))) {
      sidebar.classList.remove('active');
    }
  });

  // Inventory Filters
  const invSearch = document.getElementById('inventory-search');
  if (invSearch) invSearch.addEventListener('input', () => {
    if (typeof renderInventoryGrid === 'function') renderInventoryGrid();
  });
  const invCat = document.getElementById('inventory-category-filter');
  if (invCat) invCat.addEventListener('change', () => {
    if (typeof renderInventoryGrid === 'function') renderInventoryGrid();
  });
  const invStatus = document.getElementById('inventory-status-filter');
  if (invStatus) invStatus.addEventListener('change', () => {
    if (typeof renderInventoryGrid === 'function') renderInventoryGrid();
  });

  // Daily Update load date
  const loadDateBtn = document.getElementById('btn-load-date');
  if (loadDateBtn) loadDateBtn.addEventListener('click', () => {
    if (typeof loadDailyUpdateData === 'function') loadDailyUpdateData();
  });
  const dailyDate = document.getElementById('daily-update-date');
  if (dailyDate) dailyDate.addEventListener('change', () => {
    if (typeof loadDailyUpdateData === 'function') loadDailyUpdateData();
  });
  
  // Daily Update save
  const saveDailyBtn = document.getElementById('btn-save-daily-update');
  if (saveDailyBtn) saveDailyBtn.addEventListener('click', () => {
    if (typeof submitDailyUpdate === 'function') submitDailyUpdate();
  });

  // Modal open Add
  const addItemBtn = document.getElementById('btn-add-item');
  if (addItemBtn) {
    addItemBtn.addEventListener('click', () => {
      document.getElementById('modal-title').textContent = 'Add New Stock Item';
      const form = document.getElementById('item-form');
      if (form) form.reset();
      document.getElementById('item-id').value = '';
      document.getElementById('item-cost-input').value = 0;
      document.getElementById('image-preview-container').style.display = 'none';
      document.getElementById('image-preview').src = '';
      document.getElementById('item-modal').classList.add('active');
    });
  }

  // Modal close buttons
  const modalClose = document.getElementById('modal-close-btn');
  if (modalClose) modalClose.addEventListener('click', closeModal);
  const cancelModal = document.getElementById('btn-cancel-modal');
  if (cancelModal) cancelModal.addEventListener('click', closeModal);
  
  // File upload preview listener
  const fileInput = document.getElementById('item-image-input');
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const previewImg = document.getElementById('image-preview');
          previewImg.src = e.target.result;
          document.getElementById('image-preview-container').style.display = 'flex';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // Modal form submit
  const itemForm = document.getElementById('item-form');
  if (itemForm) {
    itemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const itemId = document.getElementById('item-id').value;
      const formData = new FormData(e.target);
      
      // Validate number fields
      const minVal = parseFloat(document.getElementById('item-min-input').value);
      const currVal = parseFloat(document.getElementById('item-current-input').value);
      const costVal = parseFloat(document.getElementById('item-cost-input').value);
      if (minVal < 0 || currVal < 0) {
        showToast('Stock values cannot be negative.', 'warning');
        return;
      }
      if (costVal < 0) {
        showToast('Cost price cannot be negative.', 'warning');
        return;
      }

      try {
        const url = itemId ? `${API_STOCK}/${itemId}` : API_STOCK;
        const method = itemId ? 'PUT' : 'POST';
        
        // Send as multi-part form data due to image upload
        const response = await fetch(url, {
          method: method,
          body: formData
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Operation failed');

        showToast(`Item ${itemId ? 'updated' : 'added'} successfully`, 'success');
        closeModal();
        if (typeof loadInventoryData === 'function') loadInventoryData();
      } catch (error) {
        showToast(error.message, 'danger');
      }
    });
  }

  // Report filters
  const generateReportBtn = document.getElementById('btn-generate-report');
  if (generateReportBtn) generateReportBtn.addEventListener('click', () => {
    if (typeof generateReport === 'function') generateReport();
  });
  const exportCsvBtn = document.getElementById('btn-export-csv');
  if (exportCsvBtn) exportCsvBtn.addEventListener('click', () => {
    if (typeof exportReportsToCSV === 'function') exportReportsToCSV();
  });

  // Cake Orders navigation and actions
  const prevMonthBtn = document.getElementById('btn-prev-month');
  if (prevMonthBtn) prevMonthBtn.addEventListener('click', () => {
    if (typeof adjustMonth === 'function') adjustMonth(-1);
  });
  const nextMonthBtn = document.getElementById('btn-next-month');
  if (nextMonthBtn) nextMonthBtn.addEventListener('click', () => {
    if (typeof adjustMonth === 'function') adjustMonth(1);
  });
  
  const bookCakeBtn = document.getElementById('btn-book-cake');
  if (bookCakeBtn) bookCakeBtn.addEventListener('click', () => {
    if (typeof openBookCakeModal === 'function') openBookCakeModal();
  });

  const orderCloseBtn = document.getElementById('order-modal-close-btn');
  if (orderCloseBtn) orderCloseBtn.addEventListener('click', () => {
    if (typeof closeOrderModal === 'function') closeOrderModal();
  });
  const orderCancelBtn = document.getElementById('order-btn-cancel-modal');
  if (orderCancelBtn) orderCancelBtn.addEventListener('click', () => {
    if (typeof closeOrderModal === 'function') closeOrderModal();
  });
  
  const orderPhotoInput = document.getElementById('order-photo-input');
  if (orderPhotoInput) {
    orderPhotoInput.addEventListener('change', () => {
      const file = orderPhotoInput.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const previewImg = document.getElementById('order-photo-preview');
          previewImg.src = e.target.result;
          document.getElementById('order-photo-preview-container').style.display = 'flex';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  const orderDelTypeInput = document.getElementById('order-deliverytype-input');
  if (orderDelTypeInput) {
    orderDelTypeInput.addEventListener('change', (e) => {
      if (typeof toggleAddressField === 'function') toggleAddressField(e.target.value);
    });
  }

  const orderForm = document.getElementById('order-form');
  if (orderForm) {
    orderForm.addEventListener('submit', (e) => {
      if (typeof handleOrderSubmit === 'function') handleOrderSubmit(e);
    });
  }

  // Date selectors
  const prodDateInput = document.getElementById('production-dashboard-date');
  if (prodDateInput) {
    prodDateInput.addEventListener('change', (e) => {
      state.productionDate = e.target.value;
      if (typeof loadProductionData === 'function') loadProductionData();
    });
  }

  const changeOrderDateBtn = document.getElementById('btn-change-order-date');
  if (changeOrderDateBtn) {
    changeOrderDateBtn.addEventListener('click', () => {
      const picker = document.getElementById('order-date-picker-hidden');
      if (picker) {
        picker.value = state.selectedDate;
        picker.click();
      }
    });
  }

  const hiddenOrderPicker = document.getElementById('order-date-picker-hidden');
  if (hiddenOrderPicker) {
    hiddenOrderPicker.addEventListener('change', (e) => {
      state.selectedDate = e.target.value;
      const dateTextEl = document.getElementById('selected-order-date-text');
      if (dateTextEl) dateTextEl.textContent = formatDateLong(state.selectedDate);
      if (typeof loadDailyOrders === 'function') loadDailyOrders();
    });
  }

  // Login form submit
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value;
      const password = document.getElementById('login-password').value;
      
      try {
        console.log(`[CLIENT-AUTH] Attempting login for username: ${username}`);
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || 'Invalid credentials');
        }
        
        console.log(`[CLIENT-AUTH] Login successful! Welcome ${data.employee.name} (Role: ${data.employee.role})`);
        localStorage.setItem('bakery_token', data.token);
        state.activeRole = data.employee.role;
        state.activeUser = data.employee;
        
        const nameEl = document.getElementById('logged-user-name');
        if (nameEl) nameEl.textContent = data.employee.name;
        
        showToast(`Welcome back, ${data.employee.name}!`, 'success');
        hideLoginPortal();
        loadAppContent();
      } catch (err) {
        console.error(`[CLIENT-AUTH] Login failed: ${err.message}`);
        showToast(err.message, 'danger');
      }
    });
  }

  // Logout button listener
  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      console.log(`[CLIENT-AUTH] Logging out user: ${state.activeUser ? state.activeUser.username : 'Unknown'}`);
      localStorage.removeItem('bakery_token');
      state.activeRole = '';
      state.activeUser = null;
      showToast('Logged out successfully', 'success');
      showLoginPortal();
    });
  }

  // Finance report filter button
  const btnFilterFinance = document.getElementById('btn-filter-finance');
  if (btnFilterFinance) {
    btnFilterFinance.addEventListener('click', () => {
      if (typeof loadFinanceReport === 'function') loadFinanceReport();
    });
  }

  // Staff Registry Sub-form listeners
  const resetPasswordForm = document.getElementById('reset-password-form');
  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('reset-password-staff-id').value;
      const password = document.getElementById('reset-password-new').value;
      
      try {
        const res = await fetch(`/api/employees/${id}/password`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Reset failed');
        
        showToast('Password reset successfully', 'success');
        document.getElementById('reset-password-container').style.display = 'none';
        resetPasswordForm.reset();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  }

  const btnCancelReset = document.getElementById('btn-cancel-reset');
  if (btnCancelReset) {
    btnCancelReset.addEventListener('click', () => {
      document.getElementById('reset-password-container').style.display = 'none';
      document.getElementById('reset-password-form').reset();
    });
  }

  // Wastage form listener
  const wastageForm = document.getElementById('wastage-form');
  if (wastageForm) {
    wastageForm.addEventListener('submit', (e) => {
      if (typeof handleWastageSubmit === 'function') handleWastageSubmit(e);
    });
  }

  // Sales report filter button
  const btnFilterSales = document.getElementById('btn-filter-sales');
  if (btnFilterSales) {
    btnFilterSales.addEventListener('click', () => {
      if (typeof loadSalesReport === 'function') loadSalesReport();
    });
  }

  // Attendance toggles & forms
  const attStatusSelect = document.getElementById('attendance-status');
  if (attStatusSelect) {
    attStatusSelect.addEventListener('change', (e) => {
      const timesGroup = document.getElementById('attendance-times-group');
      if (timesGroup) {
        if (e.target.value === 'Absent') {
          timesGroup.style.display = 'none';
        } else {
          timesGroup.style.display = 'block';
        }
      }
    });
  }

  const attendanceForm = document.getElementById('attendance-log-form');
  if (attendanceForm) {
    attendanceForm.addEventListener('submit', (e) => {
      if (typeof submitAttendanceLog === 'function') submitAttendanceLog(e);
    });
  }

  const btnManageStaff = document.getElementById('btn-manage-staff');
  if (btnManageStaff) {
    btnManageStaff.addEventListener('click', () => {
      document.getElementById('staff-modal').classList.add('active');
      if (typeof loadEmployees === 'function') loadEmployees();
    });
  }

  const staffModalClose = document.getElementById('staff-modal-close-btn');
  if (staffModalClose) {
    staffModalClose.addEventListener('click', () => {
      document.getElementById('staff-modal').classList.remove('active');
    });
  }

  const addStaffForm = document.getElementById('add-staff-form');
  if (addStaffForm) {
    addStaffForm.addEventListener('submit', (e) => {
      if (typeof submitNewEmployee === 'function') submitNewEmployee(e);
    });
  }

  const btnLoadAtt = document.getElementById('btn-load-attendance');
  if (btnLoadAtt) {
    btnLoadAtt.addEventListener('click', () => {
      if (typeof loadAttendanceViewData === 'function') loadAttendanceViewData();
    });
  }

  const attViewDateInput = document.getElementById('attendance-view-date');
  if (attViewDateInput) {
    attViewDateInput.addEventListener('change', (e) => {
      state.attendanceViewDate = e.target.value;
      if (typeof loadAttendanceViewData === 'function') loadAttendanceViewData();
    });
  }

  // Collect balance form submission
  const collectForm = document.getElementById('collect-balance-form');
  if (collectForm) {
    collectForm.addEventListener('submit', (e) => {
      if (typeof handleCollectBalanceSubmit === 'function') handleCollectBalanceSubmit(e);
    });
  }
  const collectCloseBtn = document.getElementById('collect-balance-close-btn');
  if (collectCloseBtn) {
    collectCloseBtn.addEventListener('click', () => {
      document.getElementById('collect-balance-modal').classList.remove('active');
    });
  }
}