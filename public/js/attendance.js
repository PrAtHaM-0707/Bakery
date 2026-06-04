// ==========================================
// ============= MODULE: ATTENDANCE ==========
// ==========================================

async function loadAttendanceViewData() {
  const dateInput = document.getElementById('attendance-view-date');
  if (!dateInput) return;
  const dateStr = dateInput.value;
  state.attendanceViewDate = dateStr;

  console.log(`Loading attendance registry data for: ${state.attendanceViewDate}...`);
  try {
    // 1. Fetch active employees
    const resEmp = await fetch('/api/employees');
    if (!resEmp.ok) throw new Error('Could not fetch employees list');
    state.employees = await resEmp.json();
    console.log(`Employees list loaded: ${state.employees.length} employee(s) found.`);
    
    // Populate employee selection dropdown
    const select = document.getElementById('attendance-employee-select');
    if (select) {
      select.innerHTML = '<option value="">Select Employee...</option>';
      state.employees.forEach(emp => {
        const option = document.createElement('option');
        option.value = emp._id;
        option.textContent = `${emp.name} (${emp.role})`;
        select.appendChild(option);
      });
    }

    // 2. Fetch daily summary dashboard metrics
    const resSummary = await fetch(`/api/attendance/dashboard-summary?date=${state.attendanceViewDate}`);
    if (resSummary.ok) {
      const summary = await resSummary.json();
      const presentEl = document.getElementById('att-summary-present');
      const lateEl = document.getElementById('att-summary-late');
      const absentEl = document.getElementById('att-summary-absent');
      const hoursEl = document.getElementById('att-summary-hours');
      
      if (presentEl) presentEl.textContent = summary?.present ?? 0;
      if (lateEl) lateEl.textContent = summary?.late ?? 0;
      if (absentEl) absentEl.textContent = summary?.absent ?? 0;
      if (hoursEl) hoursEl.textContent = `${summary?.totalHours ?? 0}h`;
    }

    // 3. Fetch attendance registry logs
    const resLogs = await fetch(`/api/attendance?date=${state.attendanceViewDate}`);
    if (!resLogs.ok) throw new Error('Could not fetch attendance logs');
    const logs = await resLogs.json();
    state.attendanceLogs = logs;
    console.log(`Attendance logs loaded: ${state.attendanceLogs.length} registry log(s) found.`);

    renderAttendanceTable();
  } catch (error) {
    console.error('Error loading attendance view data:', error);
    showToast(error.message, 'danger');
  }
}

function renderAttendanceTable() {
  const tbody = document.getElementById('attendance-tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';

  // Match attendance logs against employee roster to list everyone (to clearly see Present, Late, or Absent status)
  if (state.employees.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No active employees found. Please manage staff directory.</td></tr>`;
    return;
  }

  const logsMap = {};
  state.attendanceLogs.forEach(log => {
    logsMap[log.employeeId] = log;
  });

  state.employees.forEach(emp => {
    const log = logsMap[emp._id];
    const status = log ? log.status : 'Absent';
    const clockIn = log ? (log.clockIn || '-') : '-';
    const clockOut = log ? (log.clockOut || '-') : '-';
    const hours = log ? log.workingHours : 0;

    let badgeClass = 'absent';
    if (status === 'Present') badgeClass = 'present';
    if (status === 'Late') badgeClass = 'late';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: 600; color: #fff;">${emp.name}</td>
      <td><span class="item-category">${emp.role}</span></td>
      <td style="text-align: center;">
        <span class="attendance-badge ${badgeClass}">${status}</span>
      </td>
      <td style="text-align: center;">${clockIn}</td>
      <td style="text-align: center;">${clockOut}</td>
      <td style="text-align: right; font-weight: 700;">${hours.toFixed(1)} hrs</td>
    `;
    tbody.appendChild(tr);
  });
}

async function loadEmployees() {
  try {
    const res = await fetch('/api/employees');
    if (!res.ok) throw new Error('Could not fetch employees directory');
    state.employees = await res.json();

    const tbody = document.getElementById('staff-directory-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (state.employees.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No staff registered.</td></tr>`;
      return;
    }

    state.employees.forEach(emp => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 500; color:#fff;">${emp.name}</td>
        <td>${emp.username || '-'}</td>
        <td>${emp.role}</td>
        <td style="text-align: center; display: flex; gap: 0.35rem; justify-content: center;">
          <button type="button" class="btn btn-secondary btn-sm btn-icon-only" onclick="triggerPasswordReset('${emp._id}', '${emp.name}')" title="Reset Password">
            <i data-lucide="key" style="width:13px; height:13px;"></i>
          </button>
          <button type="button" class="btn btn-danger btn-sm btn-icon-only" onclick="deleteEmployee('${emp._id}')" title="Deactivate Employee">
            <i data-lucide="trash-2" style="width:13px; height:13px;"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    createIconsSafe({ node: tbody });
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

window.triggerPasswordReset = function(id, name) {
  document.getElementById('reset-password-staff-id').value = id;
  document.getElementById('reset-password-staff-name').textContent = name;
  document.getElementById('reset-password-container').style.display = 'block';
  document.getElementById('reset-password-new').value = '';
  document.getElementById('reset-password-new').focus();
};

async function submitAttendanceLog(e) {
  e.preventDefault();
  
  const date = document.getElementById('attendance-log-date').value;
  const employeeId = document.getElementById('attendance-employee-select').value;
  const status = document.getElementById('attendance-status').value;
  const clockIn = document.getElementById('attendance-clock-in').value;
  const clockOut = document.getElementById('attendance-clock-out').value;

  if (!employeeId || !date || !status) {
    showToast('Please select date, employee, and status.', 'warning');
    return;
  }

  try {
    const response = await fetch('/api/attendance', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        employeeId,
        date,
        status,
        clockIn,
        clockOut
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Log save failed');

    showToast('Attendance recorded successfully', 'success');
    
    // Refresh registry list
    loadAttendanceViewData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

async function submitNewEmployee(e) {
  e.preventDefault();
  
  const name = document.getElementById('new-staff-name').value;
  const role = document.getElementById('new-staff-role').value;
  const username = document.getElementById('new-staff-username').value;
  const password = document.getElementById('new-staff-password').value;

  if (!name || !role || !username || !password) {
    showToast('All fields are required.', 'warning');
    return;
  }

  try {
    const response = await fetch('/api/employees', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, role, username, password })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Saving employee failed');

    showToast('Staff member added successfully', 'success');
    e.target.reset();
    
    // Reload employees and dropdown
    loadEmployees();
    loadAttendanceViewData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
}

window.deleteEmployee = async function(id) {
  if (!confirm('Are you sure you want to deactivate this staff member? Historical logs will remain intact.')) {
    return;
  }

  try {
    const res = await fetch(`/api/employees/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Deletion failed');

    showToast('Employee deactivated successfully', 'success');
    
    // Reload lists
    loadEmployees();
    loadAttendanceViewData();
  } catch (error) {
    showToast(error.message, 'danger');
  }
};
