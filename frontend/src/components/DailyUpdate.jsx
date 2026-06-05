import React, { useState, useEffect } from 'react';
import { RefreshCw, Save, Clock } from 'lucide-react';

export default function DailyUpdate({ user, showToast }) {
  const [items, setItems] = useState([]);
  const [updates, setUpdates] = useState({}); // itemId -> { usedToday: 0, addedToday: 0 }
  const [logs, setLogs] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('bakery_token');
      const headers = { Authorization: `Bearer ${token}` };

      // Load stock items
      const resItems = await fetch('/api/stock', { headers });
      const itemsData = await resItems.json();
      setItems(itemsData);

      // Load existing logs for this date if any
      const resLogs = await fetch(`/api/stock/log?date=${date}`, { headers });
      const logsData = await resLogs.json();
      setLogs(logsData);

      // Initialize updates map
      const initialUpdates = {};
      itemsData.forEach(item => {
        const existing = logsData.find(l => l.itemId === item._id);
        initialUpdates[item._id] = {
          usedToday: existing ? String(existing.usedToday) : '0',
          addedToday: existing ? String(existing.addedToday) : '0'
        };
      });
      setUpdates(initialUpdates);
    } catch (err) {
      showToast('Failed to load daily update data', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [date]);

  const handleInputChange = (itemId, field, value) => {
    setUpdates(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        [field]: value
      }
    }));
  };

  const handleSubmit = async () => {
    // Validations
    const formattedUpdates = [];
    let hasNegatives = false;

    for (const itemId of Object.keys(updates)) {
      const u = updates[itemId];
      const used = parseFloat(u.usedToday) || 0;
      const added = parseFloat(u.addedToday) || 0;

      if (used < 0 || added < 0) {
        hasNegatives = true;
        break;
      }

      formattedUpdates.push({
        itemId,
        usedToday: used,
        addedToday: added
      });
    }

    if (hasNegatives) {
      showToast('Usage and replenishment values cannot be negative', 'warning');
      return;
    }

    try {
      const token = localStorage.getItem('bakery_token');
      const res = await fetch('/api/stock/daily-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          date,
          updates: formattedUpdates
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Saving update failed');

      showToast('Daily update saved successfully!', 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-textMuted">
        <Clock className="w-6 h-6 animate-spin mr-2" /> Loading daily update logs...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/5 border border-borderColor p-4 rounded-2xl">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-semibold text-gray-400 whitespace-nowrap" htmlFor="updateDate">Update Date:</label>
          <input 
            type="date" 
            id="updateDate"
            className="form-control max-w-[200px] bg-slate-900" 
            value={date}
            max={new Date().toISOString().split('T')[0]}
            onChange={e => setDate(e.target.value)}
          />
        </div>

        <div className="flex gap-3 w-full sm:w-auto">
          <button onClick={loadData} className="btn btn-secondary flex-1 sm:flex-initial">
            <RefreshCw className="w-4 h-4" /> Load Data
          </button>
          <button onClick={handleSubmit} className="btn btn-primary flex-1 sm:flex-initial">
            <Save className="w-4 h-4" /> Save Update
          </button>
        </div>
      </div>

      {/* Grid of editable stock levels */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-borderColor bg-[#1e212d]/10">
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th style={{ width: '40%' }}>Item Name</th>
                <th style={{ width: '15%', textAlign: 'center' }}>Opening Stock</th>
                <th style={{ width: '18%', textAlign: 'center' }}>Used Today</th>
                <th style={{ width: '18%', textAlign: 'center' }}>Added Today</th>
                <th style={{ width: '9%', textAlign: 'center' }}>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center text-textMuted py-10">
                    No items found in stock inventory.
                  </td>
                </tr>
              ) : (
                items.map(item => {
                  const existing = logs.find(l => l.itemId === item._id);
                  const openingStock = existing 
                    ? (item.currentStock - (existing.addedToday || 0) + (existing.usedToday || 0)) 
                    : item.currentStock;

                  const u = updates[item._id] || { usedToday: '0', addedToday: '0' };
                  const used = parseFloat(u.usedToday) || 0;
                  const added = parseFloat(u.addedToday) || 0;
                  const remaining = openingStock - used + added;

                  return (
                    <tr key={item._id}>
                      <td className="font-semibold text-white">
                        <div>{item.name}</div>
                        <span className="text-[10px] text-textMuted uppercase font-normal">{item.category}</span>
                      </td>
                      <td className="text-center font-medium">{parseFloat(openingStock.toFixed(2))} {item.unitType}</td>
                      <td className="text-center">
                        <div className="flex items-center justify-center">
                          <input 
                            type="number" 
                            className="form-control max-w-[100px] text-center" 
                            min="0"
                            step="any"
                            value={u.usedToday}
                            onChange={e => handleInputChange(item._id, 'usedToday', e.target.value)}
                          />
                        </div>
                      </td>
                      <td className="text-center">
                        <div className="flex items-center justify-center">
                          <input 
                            type="number" 
                            className="form-control max-w-[100px] text-center" 
                            min="0"
                            step="any"
                            value={u.addedToday}
                            onChange={e => handleInputChange(item._id, 'addedToday', e.target.value)}
                          />
                        </div>
                      </td>
                      <td className="text-center font-bold text-white">
                        {parseFloat(remaining.toFixed(2))} {item.unitType}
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
