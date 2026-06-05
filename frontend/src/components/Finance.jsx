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
import { 
  IndianRupee, 
  TrendingUp, 
  AlertCircle, 
  ShoppingCart, 
  Trash2, 
  Banknote, 
  CreditCard, 
  Search, 
  Clock, 
  Plus, 
  Edit3, 
  ListCollapse, 
  X 
} from 'lucide-react';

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

export default function Finance({ user, showToast }) {
  const [financeData, setFinanceData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // CRUD Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);

  // CRUD Form states
  const [transDate, setTransDate] = useState('');
  const [transType, setTransType] = useState('Expense');
  const [transCategory, setTransCategory] = useState('Salaries');
  const [transAmount, setTransAmount] = useState('');
  const [transDescription, setTransDescription] = useState('');
  const [transPaymentMode, setTransPaymentMode] = useState('Cash');

  // Search/Filter states for ledger
  const [ledgerSearch, setLedgerSearch] = useState('');

  const isAdmin = (user.role || '').toLowerCase() === 'admin';

  const loadFinance = async () => {
    try {
      const token = localStorage.getItem('bakery_token');
      const headers = { Authorization: `Bearer ${token}` };

      let url = '/api/finance/summary';
      if (startDate && endDate) {
        url = `/api/finance/summary?startDate=${startDate}&endDate=${endDate}`;
      }

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error('Failed to load financial report');
      const data = await res.json();
      setFinanceData(data);
      
      // Initialize dates if empty
      if (data.trend && data.trend.length > 0 && !startDate) {
        setStartDate(data.trend[0].date);
        setEndDate(data.trend[data.trend.length - 1].date);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load financial report', 'danger');
    }
  };

  const loadTransactions = async () => {
    setLedgerLoading(true);
    try {
      const token = localStorage.getItem('bakery_token');
      const headers = { Authorization: `Bearer ${token}` };
      let url = '/api/finance/transactions';
      if (startDate && endDate) {
        url = `/api/finance/transactions?startDate=${startDate}&endDate=${endDate}`;
      }
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error('Failed to load manual transactions');
      const data = await res.json();
      setTransactions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    await Promise.all([loadFinance(), loadTransactions()]);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleOpenAddModal = () => {
    if (!isAdmin) return;
    setEditingTransaction(null);
    setTransDate(new Date().toISOString().split('T')[0]);
    setTransType('Expense');
    setTransCategory('Salaries');
    setTransAmount('');
    setTransDescription('');
    setTransPaymentMode('Cash');
    setModalOpen(true);
  };

  const handleOpenEditModal = (t) => {
    if (!isAdmin) return;
    setEditingTransaction(t);
    setTransDate(new Date(t.date).toISOString().split('T')[0]);
    setTransType(t.type);
    setTransCategory(t.category);
    setTransAmount(String(t.amount));
    setTransDescription(t.description || '');
    setTransPaymentMode(t.paymentMode || 'Cash');
    setModalOpen(true);
  };

  const handleTransactionSubmit = async (e) => {
    e.preventDefault();
    if (Number(transAmount) <= 0) {
      showToast('Amount must be positive', 'warning');
      return;
    }
    try {
      const token = localStorage.getItem('bakery_token');
      const method = editingTransaction ? 'PUT' : 'POST';
      const url = editingTransaction ? `/api/finance/transactions/${editingTransaction._id}` : '/api/finance/transactions';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          date: transDate,
          type: transType,
          category: transCategory,
          amount: Number(transAmount),
          description: transDescription,
          paymentMode: transPaymentMode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Operation failed');

      showToast(`Transaction ${editingTransaction ? 'updated' : 'recorded'} successfully!`, 'success');
      setModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleTransactionDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this ledger record?')) return;
    try {
      const token = localStorage.getItem('bakery_token');
      const res = await fetch(`/api/finance/transactions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Deletion failed');
      showToast('Transaction deleted successfully', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  if (loading || !financeData) {
    return (
      <div className="flex items-center justify-center py-20 text-textMuted">
        <Clock className="w-6 h-6 animate-spin mr-2" /> Loading advanced financial metrics...
      </div>
    );
  }

  // Comparison Line Chart
  const trendLabels = financeData.trend.map(t => new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
  const trendRevenues = financeData.trend.map(t => t.revenue);
  const trendExpenses = financeData.trend.map(t => t.expense);

  const lineData = {
    labels: trendLabels,
    datasets: [
      {
        label: 'Revenue (Orders + Custom Ledger)',
        data: trendRevenues,
        borderColor: '#10b981', // green
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.3,
        fill: true
      },
      {
        label: 'Expenses (Inventory + Wastage + Custom Ledger)',
        data: trendExpenses,
        borderColor: '#ef4444', // red
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.3,
        fill: true
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#f3f4f6', font: { family: 'Inter', size: 11 } }
      }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } },
      y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } }
    }
  };

  // Payment Mode Share Doughnut
  const paymentData = {
    labels: ['Cash', 'Online'],
    datasets: [{
      data: [financeData.cashCollections, financeData.onlineCollections],
      backgroundColor: ['#10b981', '#3b82f6'],
      borderColor: '#0d0e12',
      borderWidth: 2
    }]
  };

  const paymentOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#f3f4f6', font: { family: 'Inter', size: 11 } }
      }
    }
  };

  const netProfit = financeData.actualNetProfit;
  const isLoss = netProfit < 0;

  // Filtered manual transactions for the ledger view
  const filteredTransactions = transactions.filter(t => 
    t.category.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
    (t.description || '').toLowerCase().includes(ledgerSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Financial Metrics Row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <FinanceCard icon={IndianRupee} label="Total Revenue Collected" value={`₹${financeData.revenueCollected.toLocaleString()}`} color="green" />
        <FinanceCard icon={TrendingUp} label="Projected Sales" value={`₹${financeData.projectedRevenue.toLocaleString()}`} color="amber" />
        <FinanceCard icon={AlertCircle} label="Receivables" value={`₹${financeData.outstandingReceivables.toLocaleString()}`} color="red" />
        <FinanceCard 
          icon={TrendingUp} 
          label="Actual Net Profit" 
          value={`₹${netProfit.toLocaleString()}`} 
          color={isLoss ? 'red' : 'green'} 
          className={isLoss ? 'border-red-500/30 shadow-red-500/5' : 'border-green-500/30 shadow-green-500/5'}
        />
      </div>

      {/* Financial Metrics Row 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <FinanceCard icon={Banknote} label="Cash Collections" value={`₹${financeData.cashCollections.toLocaleString()}`} color="green" />
        <FinanceCard icon={CreditCard} label="Online Collections" value={`₹${financeData.onlineCollections.toLocaleString()}`} color="blue" />
        <FinanceCard icon={ShoppingCart} label="Stock Purchases" value={`₹${financeData.purchaseExpense.toLocaleString()}`} color="red" />
        <FinanceCard icon={Trash2} label="Wastage Costs" value={`₹${financeData.wastageExpense.toLocaleString()}`} color="red" />
      </div>

      {/* Financial Metrics Row 3 - Custom Ledger Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
        <FinanceCard icon={IndianRupee} label="Manual Ledger Income" value={`₹${(financeData.otherIncome || 0).toLocaleString()}`} color="green" />
        <FinanceCard icon={Trash2} label="Manual Ledger Expenses" value={`₹${(financeData.otherExpense || 0).toLocaleString()}`} color="red" />
      </div>

      {/* Filters & Visual Graphs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Comparison Trend Chart */}
        <div className="glass-panel p-6 rounded-2xl lg:col-span-2 text-left">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
            <h3 className="font-outfit font-bold text-white text-base">Collections & Expenses Trend</h3>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <input type="date" className="form-control !py-1 !px-2 bg-slate-900" value={startDate} onChange={e => setStartDate(e.target.value)} />
              <span className="text-textMuted font-medium">to</span>
              <input type="date" className="form-control !py-1 !px-2 bg-slate-900" value={endDate} onChange={e => setEndDate(e.target.value)} />
              <button onClick={loadAll} className="btn btn-primary !py-1 !px-2"><Search className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <div className="h-72 relative">
            <Line data={lineData} options={lineOptions} />
          </div>
        </div>

        {/* Payment Shares Doughnut */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between text-left h-[375px]">
          <div>
            <h3 className="font-outfit font-bold text-white text-base">Payment Mode Share</h3>
            <p className="text-xs text-textMuted mt-1">Cash vs Online share of actual collected revenue</p>
          </div>
          <div className="h-44 relative">
            <Doughnut data={paymentData} options={paymentOptions} />
          </div>
          <div className="flex justify-around text-xs font-semibold text-white mt-4">
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500" /> Cash</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-500" /> Online</div>
          </div>
        </div>
      </div>

      {/* Manual Transactions Ledger Panel */}
      <div className="glass-panel p-6 rounded-2xl text-left">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-2.5">
            <ListCollapse className="w-5 h-5 text-pink-500" />
            <h3 className="font-outfit font-bold text-white text-base">Manual Ledger Transactions</h3>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <input 
              type="text" 
              className="form-control text-xs bg-slate-900 max-w-xs" 
              placeholder="Search category / desc..."
              value={ledgerSearch}
              onChange={e => setLedgerSearch(e.target.value)}
            />
            {isAdmin && (
              <button onClick={handleOpenAddModal} className="btn btn-primary text-xs !py-1.5">
                <Plus className="w-3.5 h-3.5" /> Record Transaction
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Payment Mode</th>
                <th>Description</th>
                {isAdmin && <th style={{ width: '10%', textAlign: 'center' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {ledgerLoading ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="text-center text-textMuted py-8">
                    Loading manual transaction logs...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="text-center text-textMuted py-8">
                    No manual transaction records found in this date range.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map(t => (
                  <tr key={t._id}>
                    <td className="font-medium">
                      {new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        t.type === 'Income' ? 'bg-green-500/10 border border-green-500/20 text-green-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
                      }`}>
                        {t.type}
                      </span>
                    </td>
                    <td className="font-semibold text-white">{t.category}</td>
                    <td className="font-bold text-white">₹{t.amount}</td>
                    <td>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                        t.paymentMode === 'Online' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-green-500/10 border-green-500/20 text-green-400'
                      }`}>
                        {t.paymentMode}
                      </span>
                    </td>
                    <td className="text-gray-300 text-xs italic">{t.description || '-'}</td>
                    {isAdmin && (
                      <td className="text-center">
                        <div className="flex gap-2 justify-center">
                          <button onClick={() => handleOpenEditModal(t)} className="btn btn-secondary !p-1.5" title="Edit Entry"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleTransactionDelete(t._id)} className="btn btn-danger !p-1.5" title="Delete Entry"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record / Edit Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 w-full h-full bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-panel w-full max-w-[420px] rounded-2xl shadow-2xl overflow-hidden border border-white/10 bg-[#171923] text-left">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
              <h3 className="font-outfit font-bold text-white text-base">{editingTransaction ? 'Edit Ledger Record' : 'Record Ledger Transaction'}</h3>
              <button onClick={() => setModalOpen(false)} className="text-textMuted hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleTransactionSubmit} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="tDate">Transaction Date *</label>
                <input 
                  type="date" 
                  id="tDate" 
                  className="form-control" 
                  required 
                  value={transDate} 
                  onChange={e => setTransDate(e.target.value)} 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="tType">Type *</label>
                  <select 
                    id="tType" 
                    className="form-control bg-slate-900" 
                    value={transType} 
                    onChange={e => {
                      setTransType(e.target.value);
                      setTransCategory(e.target.value === 'Income' ? 'Order Settlement' : 'Salaries');
                    }}
                  >
                    <option value="Expense">Expense</option>
                    <option value="Income">Income</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="tPay">Payment Mode *</label>
                  <select id="tPay" className="form-control bg-slate-900" value={transPaymentMode} onChange={e => setTransPaymentMode(e.target.value)}>
                    <option value="Cash">Cash</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="tCategory">Category *</label>
                  {transType === 'Expense' ? (
                    <select id="tCategory" className="form-control bg-slate-900" value={transCategory} onChange={e => setTransCategory(e.target.value)}>
                      <option value="Salaries">Salaries</option>
                      <option value="Rent">Rent</option>
                      <option value="Electricity">Electricity</option>
                      <option value="Water Bill">Water Bill</option>
                      <option value="Packaging Material">Packaging Material</option>
                      <option value="Ingredients Purchase">Ingredients Purchase</option>
                      <option value="Logistics & Fuel">Logistics & Fuel</option>
                      <option value="Marketing">Marketing</option>
                      <option value="Other Expense">Other Expense</option>
                    </select>
                  ) : (
                    <select id="tCategory" className="form-control bg-slate-900" value={transCategory} onChange={e => setTransCategory(e.target.value)}>
                      <option value="Order Settlement">Order Settlement</option>
                      <option value="Wholesale Contract">Wholesale Contract</option>
                      <option value="Catering Income">Catering Income</option>
                      <option value="Other Income">Other Income</option>
                    </select>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="tAmount">Amount (₹) *</label>
                  <input 
                    type="number" 
                    id="tAmount" 
                    className="form-control" 
                    required 
                    min="0.01" 
                    step="any"
                    value={transAmount} 
                    onChange={e => setTransAmount(e.target.value)} 
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="tDesc">Description</label>
                <textarea 
                  id="tDesc" 
                  className="form-control" 
                  rows="2" 
                  value={transDescription} 
                  onChange={e => setTransDescription(e.target.value)} 
                  placeholder="Additional transaction details..."
                />
              </div>

              <button type="submit" className="btn btn-primary w-full mt-4">
                Confirm Ledger Record
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function FinanceCard({ icon: Icon, label, value, color, className = '' }) {
  const colorMap = {
    green: 'text-green-500 bg-green-500/10 border-green-500/20',
    amber: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    red: 'text-red-500 bg-red-500/10 border-red-500/20',
    blue: 'text-blue-500 bg-blue-500/10 border-blue-500/20'
  };

  return (
    <div className={`glass-panel p-5 rounded-2xl flex items-center gap-4 text-left border border-white/5 shadow-sm ${className}`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${colorMap[color]}`}>
        <Icon className="w-5.5 h-5.5" />
      </div>
      <div>
        <span className="font-outfit font-extrabold text-xl md:text-2xl text-white block">{value}</span>
        <span className="text-xs font-semibold text-textMuted block mt-0.5">{label}</span>
      </div>
    </div>
  );
}
