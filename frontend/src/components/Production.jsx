import React, { useState, useEffect } from 'react';
import { ChefHat, Utensils, Cookie, Droplet, Clock, Cake, CheckSquare } from 'lucide-react';

export default function Production({ user, showToast }) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [summary, setSummary] = useState([]);
  const [ingredients, setIngredients] = useState({ sponges: {}, creams: {} });
  const [checklistOrders, setChecklistOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [checklistFilter, setChecklistFilter] = useState('all'); // 'all' | 'pending' | 'in production' | 'ready' | 'delivered'

  const loadProduction = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('bakery_token');
      const headers = { Authorization: `Bearer ${token}` };

      // 1. Fetch aggregated stats
      const resSummary = await fetch(`/api/orders/production-summary?date=${date}`, { headers });
      if (!resSummary.ok) {
        const errData = await resSummary.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to fetch production summary');
      }
      const summaryData = await resSummary.json();
      setSummary(summaryData.summary || []);
      setIngredients(summaryData.ingredients || { sponges: {}, creams: {} });

      // 2. Fetch checklist detailed orders
      const resOrders = await fetch(`/api/orders?date=${date}`, { headers });
      if (!resOrders.ok) {
        const errData = await resOrders.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to fetch production checklist orders');
      }
      const ordersData = await resOrders.json();
      // Filter out cancelled orders
      setChecklistOrders(ordersData.filter(o => o.status !== 'Cancelled'));
    } catch (err) {
      showToast(err.message || 'Failed to load production sheet data', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduction();
  }, [date]);

  const filteredChecklistOrders = checklistOrders.filter(ord => {
    const matchesSearch = ord.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          ord.cakeFlavour.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (ord.nameOnCake || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = checklistFilter === 'all' || ord.status.toLowerCase() === checklistFilter;
    return matchesSearch && matchesFilter;
  });

  const toggleChecklistItem = async (orderId, stage, value) => {
    try {
      const token = localStorage.getItem('bakery_token');
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

      // Find current state
      const targetOrder = checklistOrders.find(o => o._id === orderId);
      if (!targetOrder) return;

      const checklist = { ...(targetOrder.productionChecklist || { spongeReady: false, creamReady: false, decorationDone: false, packed: false }) };
      checklist[stage] = value;

      // Automatically transition order status based on checklist
      let newStatus = targetOrder.status;
      const allChecked = checklist.spongeReady && checklist.creamReady && checklist.decorationDone && checklist.packed;
      const someChecked = checklist.spongeReady || checklist.creamReady || checklist.decorationDone || checklist.packed;

      if (allChecked && (targetOrder.status === 'Pending' || targetOrder.status === 'In Production')) {
        newStatus = 'Ready';
      } else if (!allChecked && targetOrder.status === 'Ready') {
        newStatus = 'In Production';
      } else if (someChecked && targetOrder.status === 'Pending') {
        newStatus = 'In Production';
      } else if (!someChecked && targetOrder.status === 'In Production') {
        newStatus = 'Pending';
      }

      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          productionChecklist: checklist,
          status: newStatus
        })
      });

      if (!res.ok) throw new Error('Failed to update checklist item');
      
      if (newStatus !== targetOrder.status) {
        showToast(`Order status updated to ${newStatus}`, 'success');
      }

      loadProduction();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-textMuted">
        <Clock className="w-6 h-6 animate-spin mr-2" /> Loading production sheet...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/5 border border-borderColor p-4 rounded-2xl print:hidden">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-semibold text-gray-400 whitespace-nowrap" htmlFor="prodDate">Production Date:</label>
          <input 
            type="date" 
            id="prodDate"
            className="form-control max-w-[200px] bg-slate-900" 
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>

        <button onClick={handlePrint} className="btn btn-secondary w-full sm:w-auto">
          Print Production Sheet
        </button>
      </div>

      {/* Aggregated Kitchen Summary */}
      <div className="glass-panel p-6 rounded-2xl text-left">
        <div className="flex items-center gap-2.5 mb-5">
          <Utensils className="w-5 h-5 text-amber-500" />
          <h2 className="font-outfit font-bold text-white text-lg">Aggregated Kitchen Summary</h2>
        </div>

        {summary.length === 0 && Object.keys(ingredients.sponges).length === 0 ? (
          <p className="text-textMuted text-sm py-4 text-center">No active orders scheduled for production on this date.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {/* Render Flavor summaries */}
            {summary.map((sum, i) => (
              <div key={`sum-${i}`} className="p-4 rounded-xl border border-white/5 bg-white/5 flex items-center gap-3">
                <span className="font-outfit font-extrabold text-2xl text-amber-500">{sum.count}x</span>
                <div className="text-xs">
                  <span className="font-semibold text-white block text-sm">{sum.flavour}</span>
                  <span className="text-textMuted block mt-0.5">{sum.type}</span>
                  <span className="text-white font-semibold block mt-1">{sum.totalKg.toFixed(1)} KG total</span>
                </div>
              </div>
            ))}

            {/* Render Sponge Requirements */}
            {Object.keys(ingredients.sponges).map(sponge => {
              const wt = ingredients.sponges[sponge];
              if (wt <= 0) return null;
              return (
                <div key={`sponge-${sponge}`} className="p-4 rounded-xl border border-pink-500/20 bg-pink-950/5 flex items-center gap-3">
                  <Cookie className="w-6 h-6 text-pink-500 shrink-0" />
                  <div className="text-xs">
                    <span className="text-[10px] text-textMuted uppercase font-semibold block">Sponge Needed</span>
                    <span className="font-semibold text-white block text-sm mt-0.5">{sponge}</span>
                    <span className="text-pink-400 font-bold block mt-1">{wt.toFixed(2)} KG</span>
                  </div>
                </div>
              );
            })}

            {/* Render Cream Requirements */}
            {Object.keys(ingredients.creams).map(cream => {
              const wt = ingredients.creams[cream];
              if (wt <= 0) return null;
              return (
                <div key={`cream-${cream}`} className="p-4 rounded-xl border-amber-500/20 bg-amber-950/5 flex items-center gap-3">
                  <Droplet className="w-6 h-6 text-amber-500 shrink-0" />
                  <div className="text-xs">
                    <span className="text-[10px] text-textMuted uppercase font-semibold block">Cream Needed</span>
                    <span className="font-semibold text-white block text-sm mt-0.5">{cream}</span>
                    <span className="text-amber-400 font-bold block mt-1">{wt.toFixed(2)} KG</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail Recipe Order Checklist */}
      <div className="glass-panel p-6 rounded-2xl text-left">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-5 print:hidden">
          <h2 className="font-outfit font-bold text-white text-lg">Detailed Production Order Checklist</h2>
          
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            {/* Search Input */}
            <input 
              type="text" 
              className="form-control text-xs max-w-xs bg-[#0d0e12]" 
              placeholder="Search flavour / name..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {/* Status Selector */}
            <select 
              className="form-control text-xs max-w-[150px] bg-[#0d0e12]"
              value={checklistFilter}
              onChange={e => setChecklistFilter(e.target.value)}
            >
              <option value="all">All Stages</option>
              <option value="pending">Pending</option>
              <option value="in production">In Production</option>
              <option value="ready">Ready</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
        </div>

        {/* Print Title (only visible when printing) */}
        <h2 className="hidden print:block font-outfit font-bold text-black text-lg mb-4">Detailed Production Order Checklist</h2>
        
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th style={{ width: '8%' }}>Time</th>
                <th style={{ width: '25%' }}>Cake Description</th>
                <th style={{ width: '15%' }}>Specifications</th>
                <th style={{ width: '22%' }}>Written Name & Instructions</th>
                <th style={{ width: '6%', textAlign: 'center' }}>Sponge</th>
                <th style={{ width: '6%', textAlign: 'center' }}>Cream</th>
                <th style={{ width: '6%', textAlign: 'center' }}>Deco</th>
                <th style={{ width: '6%', textAlign: 'center' }}>Pack</th>
                <th style={{ width: '6%', textAlign: 'center' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredChecklistOrders.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center text-textMuted py-10">
                    No active production orders found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredChecklistOrders.map(ord => {
                  const chk = ord.productionChecklist || { spongeReady: false, creamReady: false, decorationDone: false, packed: false };
                  return (
                    <tr key={ord._id}>
                      <td className="font-bold text-white">{ord.deliveryTime}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          {ord.photoPath ? (
                            <img src={ord.photoPath} alt="Reference" className="w-9 h-9 object-cover rounded-lg border border-borderColor" />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-white/5 border border-borderColor flex items-center justify-center text-textMuted"><Cake className="w-4 h-4" /></div>
                          )}
                          <div>
                            <div className="font-semibold text-white text-sm leading-tight">{ord.cakeFlavour}</div>
                            <span className="text-[10px] text-textMuted mt-0.5 block">{ord.cakeKg} KG</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="text-xs">
                          <span className="font-medium text-white block">{ord.cakeType}</span>
                          <span className="text-textMuted block mt-0.5">{ord.deliveryType} ({ord.customerName})</span>
                        </div>
                      </td>
                      <td>
                        <div className="text-xs space-y-0.5">
                          <div className="font-bold text-amber-500">{ord.nameOnCake ? `Writing: "${ord.nameOnCake}"` : 'No Writing'}</div>
                          <div className="text-textMuted italic">{ord.specialInstructions}</div>
                          {ord.customDesignNotes && <div className="text-blue-400">Design: {ord.customDesignNotes}</div>}
                        </div>
                      </td>
                      <td className="text-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 accent-pink-600 rounded bg-white/5 border border-borderColor cursor-pointer"
                          checked={chk.spongeReady}
                          onChange={e => toggleChecklistItem(ord._id, 'spongeReady', e.target.checked)}
                        />
                      </td>
                      <td className="text-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 accent-pink-600 rounded bg-white/5 border border-borderColor cursor-pointer"
                          checked={chk.creamReady}
                          onChange={e => toggleChecklistItem(ord._id, 'creamReady', e.target.checked)}
                        />
                      </td>
                      <td className="text-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 accent-pink-600 rounded bg-white/5 border border-borderColor cursor-pointer"
                          checked={chk.decorationDone}
                          onChange={e => toggleChecklistItem(ord._id, 'decorationDone', e.target.checked)}
                        />
                      </td>
                      <td className="text-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 accent-pink-600 rounded bg-white/5 border border-borderColor cursor-pointer"
                          checked={chk.packed}
                          onChange={e => toggleChecklistItem(ord._id, 'packed', e.target.checked)}
                        />
                      </td>
                      <td className="text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          ord.status === 'Pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                          ord.status === 'In Production' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                          ord.status === 'Ready' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                          ord.status === 'Delivered' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                          'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          {ord.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
