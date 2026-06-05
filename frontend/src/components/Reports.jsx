import React, { useState, useEffect } from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import { 
  Chart as ChartJS, 
  CategoryScale, 
  LinearScale, 
  PointElement, 
  LineElement, 
  Title, 
  Tooltip, 
  Legend, 
  ArcElement 
} from 'chart.js';
import { Search, Download, Trash2, TrendingUp, ClipboardList, PieChart, Clock, Trash } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function Reports({ user, showToast }) {
  const [activeTab, setActiveTab] = useState('sales'); // 'sales' | 'stock' | 'orders'
  const [stockSubTab, setStockSubTab] = useState('logs'); // 'logs' | 'wastage'

  // General Filter Dates (defaults to last 7 days)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Sales State
  const [salesSummary, setSalesSummary] = useState({ today: 0, weekly: 0, monthly: 0 });
  const [salesTrend, setSalesTrend] = useState([]);

  // Stock State
  const [stockLogs, setStockLogs] = useState([]);
  const [wastageLogs, setWastageLogs] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  
  // Log Wastage Form State
  const [wastageDate, setWastageDate] = useState(new Date().toISOString().split('T')[0]);
  const [wastageItemId, setWastageItemId] = useState('');
  const [wastageQty, setWastageQty] = useState('');
  const [wastageReason, setWastageReason] = useState('');
  const [wastageCustomReason, setWastageCustomReason] = useState('');

  // Orders State
  const [orderStatusSummary, setOrderStatusSummary] = useState({});

  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('bakery_token');
  const headers = { Authorization: `Bearer ${token}` };

  // Initialize dates
  useEffect(() => {
    const today = new Date();
    const pastWeek = new Date();
    pastWeek.setDate(today.getDate() - 7);
    setStartDate(pastWeek.toISOString().split('T')[0]);
    setEndDate(today.toISOString().split('T')[0]);
  }, []);

  const loadData = async () => {
    if (!startDate || !endDate) return;
    setLoading(true);
    try {
      if (activeTab === 'sales') {
        const resSales = await fetch(`/api/finance/summary?startDate=${startDate}&endDate=${endDate}`, { headers });
        if (!resSales.ok) {
          const errData = await resSales.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to fetch sales summary');
        }
        const salesData = await resSales.json();
        setSalesTrend(salesData.trend || []);
        
        // Calculate daily average collected revenue based on the length of trend list
        const days = salesData.trend?.length || 1;
        const avg = salesData.revenueCollected / days;

        setSalesSummary({
          averageDaily: avg,
          weekly: salesData.revenueCollected,
          monthly: salesData.projectedRevenue
        });
      } else if (activeTab === 'stock') {
        // Fetch Stock logs
        const resLogs = await fetch(`/api/stock/log?startDate=${startDate}&endDate=${endDate}`, { headers });
        if (!resLogs.ok) {
          const errData = await resLogs.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to fetch stock updates');
        }
        const logsData = await resLogs.json();
        setStockLogs(logsData);

        // Fetch Wastage logs
        const resWastage = await fetch(`/api/stock/wastage?startDate=${startDate}&endDate=${endDate}`, { headers });
        if (!resWastage.ok) {
          const errData = await resWastage.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to fetch wastage logs');
        }
        const wastageData = await resWastage.json();
        setWastageLogs(wastageData);

        // Fetch stock items for dropdown
        const resItems = await fetch('/api/stock', { headers });
        if (!resItems.ok) {
          const errData = await resItems.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to fetch stock directory list');
        }
        const itemsData = await resItems.json();
        setStockItems(itemsData);
      } else if (activeTab === 'orders') {
        const counts = {};
        // Re-read status counts dynamically from all active orders
        const resOrders = await fetch('/api/orders', { headers });
        if (!resOrders.ok) {
          const errData = await resOrders.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to fetch orders statistics');
        }
        const ordersData = await resOrders.json();
        ordersData.forEach(o => {
          counts[o.status] = (counts[o.status] || 0) + 1;
        });
        setOrderStatusSummary(counts);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load reports data', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, startDate, endDate]);

  const handleLogWastage = async (e) => {
    e.preventDefault();
    const qty = parseFloat(wastageQty) || 0;
    if (!wastageItemId || qty <= 0 || !wastageReason) {
      showToast('Please provide valid wastage inputs', 'warning');
      return;
    }

    const finalReason = wastageReason === 'Other' ? wastageCustomReason : wastageReason;

    try {
      const res = await fetch('/api/stock/wastage', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: wastageDate,
          itemId: wastageItemId,
          quantity: qty,
          reason: finalReason
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Logging wastage failed');

      showToast('Wastage recorded and stock deducted!', 'success');
      setWastageItemId('');
      setWastageQty('');
      setWastageReason('');
      setWastageCustomReason('');
      loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const exportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    if (stockSubTab === 'logs') {
      csvContent += 'Date,Item Name,Category,Previous Stock,Used Today,Added Today,Remaining\n';
      stockLogs.forEach(l => {
        csvContent += `${l.date.split('T')[0]},${l.itemName},${l.category},${l.previousStock},${l.usedToday},${l.addedToday},${l.remainingStock}\n`;
      });
    } else {
      csvContent += 'Date,Item Name,Quantity,Unit,Reason\n';
      wastageLogs.forEach(w => {
        csvContent += `${w.date.split('T')[0]},${w.itemName},${w.quantity},${w.unitType},${w.reason}\n`;
      });
    }
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${stockSubTab}_report_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Render Charts
  const renderSalesTrendChart = () => {
    const labels = salesTrend.map(t => new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
    const dataVals = salesTrend.map(t => t.revenue);
    
    const lineData = {
      labels,
      datasets: [{
        label: 'Daily Revenue',
        data: dataVals,
        borderColor: '#ec4899',
        backgroundColor: 'rgba(236,72,153,0.1)',
        tension: 0.35,
        fill: true
      }]
    };

    const lineOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#f3f4f6' } }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } }
      }
    };

    return <Line data={lineData} options={lineOptions} />;
  };

  const renderOrderStatusChart = () => {
    const statuses = ['Pending', 'In Production', 'Ready', 'Delivered', 'Cancelled'];
    const counts = statuses.map(s => orderStatusSummary[s] || 0);

    const doughnutData = {
      labels: statuses,
      datasets: [{
        data: counts,
        backgroundColor: [
          '#f59e0b', // Pending (gold)
          '#3b82f6', // In Production (blue)
          '#8b5cf6', // Ready (purple)
          '#10b981', // Delivered (green)
          '#ef4444'  // Cancelled (red)
        ],
        borderColor: '#0d0e12',
        borderWidth: 2
      }]
    };

    const doughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#f3f4f6' } }
      }
    };

    return <Doughnut data={doughnutData} options={doughnutOptions} />;
  };

  return (
    <div className="space-y-6">
      {/* Sub Tabs navigation */}
      <div className="flex gap-2.5 bg-white/5 border border-borderColor p-2.5 rounded-2xl w-fit">
        <button 
          onClick={() => setActiveTab('sales')}
          className={`btn ${activeTab === 'sales' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <TrendingUp className="w-4 h-4" /> Sales Report
        </button>
        <button 
          onClick={() => setActiveTab('stock')}
          className={`btn ${activeTab === 'stock' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <ClipboardList className="w-4 h-4" /> Stock & Wastage
        </button>
        <button 
          onClick={() => setActiveTab('orders')}
          className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <PieChart className="w-4 h-4" /> Order Analytics
        </button>
      </div>

      {/* Date Filters (Sales / Stock / Orders) */}
      <div className="glass-panel p-4 rounded-2xl flex items-center justify-between bg-white/5 border border-borderColor text-left">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs text-textMuted font-semibold">Start Date:</span>
          <input type="date" className="form-control max-w-[170px] bg-slate-900" value={startDate} onChange={e => setStartDate(e.target.value)} />
          <span className="text-xs text-textMuted font-semibold">End Date:</span>
          <input type="date" className="form-control max-w-[170px] bg-slate-900" value={endDate} onChange={e => setEndDate(e.target.value)} />
          <button onClick={loadData} className="btn btn-primary !p-2"><Search className="w-4 h-4" /></button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-textMuted">
          <Clock className="w-6 h-6 animate-spin mr-2" /> Loading reports...
        </div>
      ) : (
        <>
          {/* SALES TAB */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="glass-panel p-5 rounded-2xl text-left">
                  <span className="text-xs font-semibold text-textMuted uppercase block">Daily Average (Collected)</span>
                  <span className="text-2xl font-extrabold text-white block mt-1">₹{parseFloat((salesSummary.averageDaily || 0).toFixed(2)).toLocaleString()}</span>
                </div>
                <div className="glass-panel p-5 rounded-2xl text-left">
                  <span className="text-xs font-semibold text-textMuted uppercase block">Period Total Collected</span>
                  <span className="text-2xl font-extrabold text-green-400 block mt-1">₹{salesSummary.weekly.toLocaleString()}</span>
                </div>
                <div className="glass-panel p-5 rounded-2xl text-left">
                  <span className="text-xs font-semibold text-textMuted uppercase block">Period Projected Total</span>
                  <span className="text-2xl font-extrabold text-amber-500 block mt-1">₹{salesSummary.monthly.toLocaleString()}</span>
                </div>
              </div>

              <div className="glass-panel p-6 rounded-2xl text-left">
                <h3 className="font-outfit font-bold text-white text-base mb-6">Revenue Trend Chart</h3>
                <div className="h-72 relative">
                  {renderSalesTrendChart()}
                </div>
              </div>
            </div>
          )}

          {/* STOCK & WASTAGE TAB */}
          {activeTab === 'stock' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Left Side Logs Table */}
              <div className="xl:col-span-2 space-y-4">
                <div className="flex justify-between items-center bg-white/5 border border-borderColor p-3 rounded-xl">
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setStockSubTab('logs')}
                      className={`btn btn-sm !px-3 !py-1 ${stockSubTab === 'logs' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      Daily updates
                    </button>
                    <button 
                      onClick={() => setStockSubTab('wastage')}
                      className={`btn btn-sm !px-3 !py-1 ${stockSubTab === 'wastage' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      Wastage Logs
                    </button>
                  </div>

                  <button onClick={exportCSV} className="btn btn-secondary !py-1 !px-3" title="Export CSV">
                    <Download className="w-4 h-4" /> Export
                  </button>
                </div>

                <div className="glass-panel rounded-2xl overflow-hidden text-left">
                  {stockSubTab === 'logs' ? (
                    <div className="table-responsive">
                      <table>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Item Name</th>
                            <th>Category</th>
                            <th style={{ textAlign: 'right' }}>Prev</th>
                            <th style={{ textAlign: 'right' }}>Used</th>
                            <th style={{ textAlign: 'right' }}>Added</th>
                            <th style={{ textAlign: 'right' }}>Remaining</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stockLogs.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center text-textMuted py-8">No daily updates found.</td>
                            </tr>
                          ) : (
                            stockLogs.map(l => (
                              <tr key={l._id}>
                                <td className="font-medium text-white">{l.date.split('T')[0]}</td>
                                <td className="font-semibold">{l.itemName}</td>
                                <td className="text-textMuted text-xs font-semibold uppercase">{l.category}</td>
                                <td className="text-right text-xs font-semibold text-gray-400">{l.previousStock}</td>
                                <td className="text-right text-xs font-semibold text-amber-400">-{l.usedToday}</td>
                                <td className="text-right text-xs font-semibold text-green-400">+{l.addedToday}</td>
                                <td className="text-right font-bold text-white">{l.remainingStock} {l.unitType}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Item Name</th>
                            <th style={{ textAlign: 'right' }}>Quantity</th>
                            <th>Unit</th>
                            <th>Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wastageLogs.length === 0 ? (
                            <tr>
                              <td colSpan="5" className="text-center text-textMuted py-8">No wastage logs recorded.</td>
                            </tr>
                          ) : (
                            wastageLogs.map(w => (
                              <tr key={w._id}>
                                <td className="font-medium text-white">{w.date.split('T')[0]}</td>
                                <td className="font-semibold">{w.itemName}</td>
                                <td className="text-right font-semibold text-red-400">{w.quantity}</td>
                                <td className="text-textMuted font-medium text-xs">{w.unitType}</td>
                                <td>{w.reason}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side Log Wastage Form */}
              <div className="glass-panel p-5 rounded-2xl text-left h-fit">
                <h3 className="font-outfit font-bold text-white text-base mb-5">Log Stock Wastage</h3>
                <form onSubmit={handleLogWastage} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Wastage Date *</label>
                    <input type="date" className="form-control" required value={wastageDate} onChange={e => setWastageDate(e.target.value)} />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Stock Item *</label>
                    <select 
                      className="form-control bg-slate-900" 
                      required 
                      value={wastageItemId} 
                      onChange={e => setWastageItemId(e.target.value)}
                    >
                      <option value="">Select Item...</option>
                      {stockItems.map(item => (
                        <option key={item._id} value={item._id}>{item.name} ({item.currentStock} {item.unitType})</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Quantity *</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      required 
                      min="0.001" 
                      step="any" 
                      placeholder="e.g. 2.5" 
                      value={wastageQty} 
                      onChange={e => setWastageQty(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold">Reason *</label>
                    <select 
                      className="form-control bg-slate-900" 
                      required 
                      value={wastageReason} 
                      onChange={e => setWastageReason(e.target.value)}
                    >
                      <option value="">Select Reason...</option>
                      <option value="Expired">Expired</option>
                      <option value="Damaged / Spilled">Damaged / Spilled</option>
                      <option value="Spoiled / Mold">Spoiled / Mold</option>
                      <option value="Incorrect Preparation">Incorrect Preparation</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {wastageReason === 'Other' && (
                    <div className="space-y-1">
                      <label className="text-xs text-textMuted font-semibold">Specify Reason *</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        required 
                        placeholder="Explain reason..." 
                        value={wastageCustomReason} 
                        onChange={e => setWastageCustomReason(e.target.value)}
                      />
                    </div>
                  )}

                  <button type="submit" className="btn btn-primary w-full py-2.5">
                    <Trash className="w-4 h-4" /> Log Wastage
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ORDER ANALYTICS TAB */}
          {activeTab === 'orders' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Doughnut Chart */}
              <div className="glass-panel p-6 rounded-2xl lg:col-span-2 text-left">
                <h3 className="font-outfit font-bold text-white text-base mb-6">Order Status Distribution</h3>
                <div className="h-64 relative">
                  {renderOrderStatusChart()}
                </div>
              </div>

              {/* Status List Legend */}
              <div className="glass-panel p-6 rounded-2xl text-left flex flex-col justify-between h-[340px]">
                <h3 className="font-outfit font-bold text-white text-base">Status Legend & Counts</h3>
                <ul className="space-y-3 font-semibold text-xs my-4">
                  <StatusLegendItem color="bg-amber-500" label="Pending" count={orderStatusSummary['Pending'] || 0} />
                  <StatusLegendItem color="bg-blue-500" label="In Production" count={orderStatusSummary['In Production'] || 0} />
                  <StatusLegendItem color="bg-purple-500" label="Ready" count={orderStatusSummary['Ready'] || 0} />
                  <StatusLegendItem color="bg-green-500" label="Delivered" count={orderStatusSummary['Delivered'] || 0} />
                  <StatusLegendItem color="bg-red-500" label="Cancelled" count={orderStatusSummary['Cancelled'] || 0} />
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatusLegendItem({ color, label, count }) {
  return (
    <li className="flex justify-between items-center p-3 rounded-lg bg-white/5 border border-borderColor/50">
      <div className="flex items-center gap-2">
        <span className={`w-3 h-3 rounded-full ${color}`} />
        <span className="text-white">{label}</span>
      </div>
      <span className="bg-white/10 px-2.5 py-0.5 rounded-full text-white">{count}</span>
    </li>
  );
}
