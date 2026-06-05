import React, { useState, useEffect } from 'react';
import { ClipboardCheck, UserCheck, Clock, UserX, ShieldAlert, X, PlusCircle, Key, RefreshCw, UserCog } from 'lucide-react';

export default function Attendance({ user, showToast }) {
  const [employees, setEmployees] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({ present: 0, late: 0, absent: 0, totalHours: 0 });
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);

  // Mark Attendance Form State
  const [employeeId, setEmployeeId] = useState('');
  const [status, setStatus] = useState('Present');
  const [clockIn, setClockIn] = useState('09:00');
  const [clockOut, setClockOut] = useState('17:00');

  // Manage Staff Modal State
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('Admin');
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [resetId, setResetId] = useState('');
  const [resetPassword, setResetPassword] = useState('');

  const token = localStorage.getItem('bakery_token');
  const headers = { Authorization: `Bearer ${token}` };

  const loadAttendanceData = async () => {
    setLoading(true);
    try {
      // 1. Fetch attendance logs for selected date
      const resLogs = await fetch(`/api/attendance?date=${selectedDate}`, { headers });
      const logsData = await resLogs.json();
      setLogs(logsData);

      // 2. Fetch daily stats
      const resSummary = await fetch(`/api/attendance/dashboard-summary?date=${selectedDate}`, { headers });
      const summaryData = await resSummary.json();
      setSummary(summaryData);

      // 3. Fetch employees list
      const resEmployees = await fetch('/api/employees', { headers });
      const employeesData = await resEmployees.json();
      setEmployees(employeesData);
    } catch (err) {
      showToast('Failed to load attendance records', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendanceData();
  }, [selectedDate]);

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    if (!employeeId) {
      showToast('Please select an employee', 'warning');
      return;
    }

    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId,
          date: selectedDate,
          status,
          clockIn,
          clockOut
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Saving attendance failed');

      showToast('Attendance logged successfully!', 'success');
      loadAttendanceData();
      setEmployeeId('');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newStaffName,
          role: newStaffRole,
          username: newStaffUsername,
          password: newStaffPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Adding staff failed');

      showToast('Staff member added successfully!', 'success');
      setNewStaffName('');
      setNewStaffUsername('');
      setNewStaffPassword('');
      loadAttendanceData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/employees/${resetId}/password`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Reset password failed');

      showToast('Password reset successfully!', 'success');
      setResetId('');
      setResetPassword('');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-textMuted">
        <Clock className="w-6 h-6 animate-spin mr-2" /> Loading attendance registry...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top action buttons */}
      <div className="flex justify-end items-center">
        <button onClick={() => setStaffModalOpen(true)} className="btn btn-secondary">
          <UserCog className="w-4 h-4" /> Manage Staff Directory
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side Form Panel */}
        <div className="glass-panel p-5 rounded-2xl text-left h-fit">
          <h3 className="font-outfit font-bold text-white text-base mb-5">Mark Attendance</h3>
          <form onSubmit={handleMarkAttendance} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-textMuted font-semibold" htmlFor="attDate">Date *</label>
              <input type="date" id="attDate" className="form-control" required value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-textMuted font-semibold" htmlFor="attEmployee">Employee *</label>
              <select 
                id="attEmployee"
                className="form-control bg-slate-900" 
                value={employeeId} 
                onChange={e => setEmployeeId(e.target.value)}
              >
                <option value="">Select Employee...</option>
                {employees.map(emp => (
                  <option key={emp._id} value={emp._id}>{emp.name} ({emp.role})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-textMuted font-semibold" htmlFor="attStatus">Status *</label>
              <select 
                id="attStatus"
                className="form-control bg-slate-900" 
                value={status} 
                onChange={e => setStatus(e.target.value)}
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
              </select>
            </div>

            {status !== 'Absent' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="clockIn">Clock In *</label>
                  <input type="time" id="clockIn" className="form-control" value={clockIn} onChange={e => setClockIn(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="clockOut">Clock Out *</label>
                  <input type="time" id="clockOut" className="form-control" value={clockOut} onChange={e => setClockOut(e.target.value)} />
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary w-full pt-2.5">
              Save Attendance Log
            </button>
          </form>
        </div>

        {/* Right Side Stats & Registry Table */}
        <div className="lg:col-span-2 space-y-6">
          {/* Daily metrics grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="glass-panel p-4 rounded-xl text-left">
              <span className="text-2xl font-extrabold text-white block">{summary.present}</span>
              <span className="text-[10px] uppercase font-bold text-textMuted mt-1 block">Present</span>
            </div>
            <div className="glass-panel p-4 rounded-xl text-left">
              <span className="text-2xl font-extrabold text-amber-500 block">{summary.late}</span>
              <span className="text-[10px] uppercase font-bold text-textMuted mt-1 block">Late</span>
            </div>
            <div className="glass-panel p-4 rounded-xl text-left">
              <span className="text-2xl font-extrabold text-red-500 block">{summary.absent}</span>
              <span className="text-[10px] uppercase font-bold text-textMuted mt-1 block">Absent</span>
            </div>
            <div className="glass-panel p-4 rounded-xl text-left">
              <span className="text-2xl font-extrabold text-green-500 block">{summary.totalHours}h</span>
              <span className="text-[10px] uppercase font-bold text-textMuted mt-1 block">Hours Worked</span>
            </div>
          </div>

          {/* Date Selector Filter */}
          <div className="glass-panel p-4 rounded-2xl flex justify-between items-center bg-white/5 border border-borderColor">
            <div className="flex items-center gap-3">
              <span className="text-xs text-textMuted font-semibold">Registry Date:</span>
              <input type="date" className="form-control max-w-[170px] bg-slate-900" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
            </div>
            <button onClick={loadAttendanceData} className="btn btn-secondary !p-2"><RefreshCw className="w-4 h-4" /></button>
          </div>

          {/* Registry Table */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Employee Name</th>
                    <th>Role</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th style={{ textAlign: 'center' }}>Clock In</th>
                    <th style={{ textAlign: 'center' }}>Clock Out</th>
                    <th style={{ textAlign: 'right' }}>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center text-textMuted py-8">No attendance records logged for this day.</td>
                    </tr>
                  ) : (
                    logs.map(log => (
                      <tr key={log._id}>
                        <td className="font-semibold text-white">{log.employeeName}</td>
                        <td className="text-textMuted text-xs font-semibold uppercase">{employees.find(e => e._id === log.employeeId)?.role || 'Staff'}</td>
                        <td className="text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            log.status === 'Present' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                            log.status === 'Late' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="text-center text-xs font-medium">{log.clockIn || '--:--'}</td>
                        <td className="text-center text-xs font-medium">{log.clockOut || '--:--'}</td>
                        <td className="text-right font-bold text-white text-xs">{log.workingHours}h</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Manage Staff Directory Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 w-full h-full bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-panel w-full max-w-[500px] rounded-2xl shadow-2xl overflow-hidden border border-white/10 bg-[#171923]">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
              <h3 className="font-outfit font-bold text-white text-base">Manage Staff Directory</h3>
              <button onClick={() => setStaffModalOpen(false)} className="text-textMuted hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto text-left">
              {/* Reset Password Form (if resetId is set) */}
              {resetId && (
                <div className="p-4 bg-white/5 border border-borderColor rounded-xl space-y-3">
                  <h4 className="font-outfit font-semibold text-white text-sm flex items-center gap-1.5"><Key className="w-4 h-4 text-amber-500" /> Reset Password</h4>
                  <form onSubmit={handleResetPassword} className="grid grid-cols-3 gap-3 items-end">
                    <input 
                      type="password" 
                      className="form-control col-span-2" 
                      placeholder="Min 6 characters" 
                      required 
                      value={resetPassword} 
                      onChange={e => setResetPassword(e.target.value)} 
                    />
                    <button type="submit" className="btn btn-primary w-full">Save</button>
                  </form>
                </div>
              )}

              {/* Add Staff Form */}
              <form onSubmit={handleAddStaff} className="space-y-3.5 border-b border-white/5 pb-6">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Staff Name *</label>
                    <input type="text" className="form-control" required value={newStaffName} onChange={e => setNewStaffName(e.target.value)} placeholder="Chef Alex" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Role *</label>
                    <select className="form-control bg-slate-900" value={newStaffRole} onChange={e => setNewStaffRole(e.target.value)}>
                      <option value="Admin">Admin</option>
                      <option value="Kitchen">Kitchen</option>
                      <option value="Order Desk">Order Desk</option>
                      <option value="Delivery">Delivery</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Username *</label>
                    <input type="text" className="form-control" required value={newStaffUsername} onChange={e => setNewStaffUsername(e.target.value)} placeholder="alex123" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Password *</label>
                    <input type="password" className="form-control" required value={newStaffPassword} onChange={e => setNewStaffPassword(e.target.value)} placeholder="password" />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary w-full !py-1.5"><PlusCircle className="w-4 h-4" /> Add Staff Member</button>
              </form>

              {/* Active Staff List */}
              <div className="space-y-2">
                <h4 className="font-outfit font-bold text-white text-sm">Active Staff List</h4>
                <div className="border border-borderColor rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Username</th>
                        <th>Role</th>
                        <th style={{ textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map(emp => (
                        <tr key={emp._id}>
                          <td className="font-semibold text-white">{emp.name}</td>
                          <td>{emp.username}</td>
                          <td className="font-medium text-pink-500 uppercase tracking-wider text-[10px]">{emp.role}</td>
                          <td className="text-center">
                            <button 
                              onClick={() => setResetId(emp._id)} 
                              className="p-1 rounded bg-white/5 border border-borderColor hover:bg-white/10 text-gray-400 hover:text-white"
                              title="Reset Password"
                            >
                              <Key className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
