import React, { useState, useEffect } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { 
  PackageOpen, 
  AlertCircle, 
  IndianRupee, 
  ShoppingBag, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  MinusCircle, 
  Truck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function Dashboard({ user, showToast }) {
  const [items, setItems] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedDeliveryId, setExpandedDeliveryId] = useState(null);

  const roleLower = (user.role || '').toLowerCase();
  const isDelivery = roleLower === 'delivery' || roleLower === 'delivery staff';

  useEffect(() => {
    async function loadData() {
      try {
        const token = localStorage.getItem('bakery_token');
        const headers = { Authorization: `Bearer ${token}` };

        // Fetch stock
        const resStock = await fetch('/api/stock', { headers });
        const stockData = await resStock.json();
        setItems(stockData);

        // Fetch low stock
        const resLow = await fetch('/api/stock/low-stock', { headers });
        const lowData = await resLow.json();
        setLowStockItems(lowData);

        // Fetch orders
        const resOrders = await fetch('/api/orders', { headers });
        const ordersData = await resOrders.json();
        setOrders(ordersData);

        // Fetch logs (last 3 days)
        const today = new Date();
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(today.getDate() - 3);
        const resLogs = await fetch(`/api/stock/log?startDate=${threeDaysAgo.toISOString().split('T')[0]}`, { headers });
        const logsData = await resLogs.json();

        // Compile combined activities list
        const acts = [];
        logsData.forEach(log => {
          acts.push({
            type: 'log_update',
            date: new Date(log.updatedAt || log.date),
            html: `Daily Update Saved: Used ${log.usedToday} ${log.unitType} and replenished ${log.addedToday} ${log.unitType} of ${log.itemName} on ${new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.`,
            indicator: log.usedToday > 0 ? 'usage' : 'replenish'
          });
        });

        stockData.slice(-5).forEach(item => {
          acts.push({
            type: 'item_new',
            date: new Date(item.createdAt),
            html: `New Item Added: ${item.name} was added to ${item.category} directory.`,
            indicator: 'system'
          });
        });

        lowData.forEach(item => {
          acts.push({
            type: 'low_stock',
            date: new Date(),
            html: `Low Stock Warning: ${item.name} is currently at ${item.currentStock} ${item.unitType} (Min: ${item.minStockLimit}).`,
            indicator: 'low'
          });
        });

        acts.sort((a, b) => b.date - a.date);
        setActivities(acts.slice(0, 8));
      } catch (err) {
        console.error('Dashboard load error:', err);
        showToast('Failed to load dashboard statistics', 'danger');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Compute metrics (using local timezone helpers to prevent offset errors)
  const getLocalDateString = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = getLocalDateString(new Date());
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = getLocalDateString(tomorrowObj);

  let ordersToday = 0;
  let ordersTomorrow = 0;
  let ordersPending = 0;
  let revenueToday = 0;
  const upcomingDeliveries = [];

  orders.forEach(order => {
    if (!order.deliveryDate) return;
    const orderDate = new Date(order.deliveryDate).toISOString().split('T')[0];

    if (orderDate === todayStr) {
      ordersToday++;
      if (order.status === 'Delivered') {
        revenueToday += (order.price || 0);
      }
    }
    if (orderDate === tomorrowStr) {
      ordersTomorrow++;
    }
    if (order.status === 'Pending') {
      ordersPending++;
    }

    // Upcoming Deliveries: status is not Delivered/Cancelled, date is today or future.
    // Delivery staff only sees physical deliveries; admin/kitchen/order desk see both pickups & deliveries.
    if (order.status !== 'Delivered' && order.status !== 'Cancelled') {
      const delDateStr = new Date(order.deliveryDate).toISOString().split('T')[0];
      if (delDateStr >= todayStr) {
        const isDeliveryOrder = order.deliveryType === 'Delivery';
        if (!isDelivery || isDeliveryOrder) {
          upcomingDeliveries.push(order);
        }
      }
    }
  });

  upcomingDeliveries.sort((a, b) => {
    const da = new Date(a.deliveryDate).getTime();
    const db = new Date(b.deliveryDate).getTime();
    if (da !== db) return da - db;
    return a.deliveryTime.localeCompare(b.deliveryTime);
  });

  // Category counts for chart
  const categories = {};
  items.forEach(item => {
    categories[item.category] = (categories[item.category] || 0) + 1;
  });

  const chartLabels = Object.keys(categories);
  const chartValues = Object.values(categories);

  const chartData = {
    labels: chartLabels.length > 0 ? chartLabels : ['No Data'],
    datasets: [{
      data: chartValues.length > 0 ? chartValues : [1],
      backgroundColor: [
        'rgba(236, 72, 153, 0.75)',
        'rgba(245, 158, 11, 0.75)',
        'rgba(16, 185, 129, 0.75)',
        'rgba(59, 130, 246, 0.75)',
        'rgba(139, 92, 246, 0.75)'
      ],
      borderColor: '#0d0e12',
      borderWidth: 2,
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right',
        labels: {
          color: '#f3f4f6',
          font: { family: 'Inter', size: 11 }
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-textMuted">
        <Clock className="w-6 h-6 animate-spin mr-2" /> Loading dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Low Stock Alert Warning Banner (Hidden for Delivery Staff) */}
      {!isDelivery && lowStockItems.length > 0 && (
        <div className="glass-panel p-5 rounded-2xl flex flex-col md:flex-row items-start gap-4 border border-red-500/20 bg-red-950/5 shadow-lg shadow-red-950/5">
          <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-left">
            <h4 className="font-outfit font-bold text-white text-base">Low Stock Alert Warning!</h4>
            <p className="text-sm text-textMuted mt-0.5">The following inventory items are currently below their minimum threshold limits:</p>
            <div className="flex flex-wrap gap-2 mt-3.5">
              {lowStockItems.map(item => (
                <span key={item._id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 border border-red-500/20 text-red-400">
                  <MinusCircle className="w-3.5 h-3.5" />
                  {item.name} ({item.currentStock} {item.unitType})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Metrics Grid (Hidden for Delivery Staff) */}
      {!isDelivery && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <MetricCard icon={PackageOpen} label="Total Stock Items" value={items.length} color="pink" />
          <MetricCard icon={AlertCircle} label="Low Stock Items" value={lowStockItems.length} color={lowStockItems.length > 0 ? 'red' : 'green'} />
          <MetricCard icon={IndianRupee} label="Revenue Today" value={`₹${revenueToday.toLocaleString()}`} color="green" />
          <MetricCard icon={ShoppingBag} label="Today's Orders" value={ordersToday} color="blue" />
          <MetricCard icon={Calendar} label="Tomorrow's Orders" value={ordersTomorrow} color="amber" />
          <MetricCard icon={Clock} label="Pending Orders" value={ordersPending} color="violet" />
        </div>
      )}

      {/* Charts & Activity Grid (Hidden for Delivery Staff) */}
      {!isDelivery && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Doughnut Chart */}
          <div className="glass-panel p-6 rounded-2xl lg:col-span-2">
            <h3 className="font-outfit font-bold text-white text-base text-left mb-6">Stock Status Breakdown</h3>
            <div className="h-64 relative">
              <Doughnut data={chartData} options={chartOptions} />
            </div>
          </div>

          {/* Activity Log */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col h-[340px] overflow-hidden">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-outfit font-bold text-white text-base">Recent Activity Log</h3>
              <span className="text-xs text-textMuted bg-white/5 border border-borderColor px-2 py-0.5 rounded-full">
                {activities.length} logs
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-left">
              {activities.length === 0 ? (
                <div className="text-center text-textMuted py-8 text-xs">No recent activities logged.</div>
              ) : (
                activities.map((act, i) => (
                  <div key={i} className="flex gap-3.5 items-start pb-4 border-b border-borderColor/50 last:border-b-0 last:pb-0">
                    <div className={`w-2 h-2 rounded-full shrink-0 mt-2 ${
                      act.indicator === 'usage' ? 'bg-amber-500' :
                      act.indicator === 'replenish' ? 'bg-green-500' :
                      act.indicator === 'low' ? 'bg-red-500' : 'bg-pink-500'
                    }`} />
                    <div className="flex-1">
                      <p className="text-xs text-gray-300 leading-normal font-medium">{act.html}</p>
                      <span className="text-[10px] text-textMuted mt-1 block">
                        {new Date(act.date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Deliveries Section */}
      <div className="glass-panel p-6 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-pink-500" />
            <h3 className="font-outfit font-bold text-white text-lg">Upcoming Deliveries</h3>
          </div>
          <span className="self-start sm:self-auto text-xs font-semibold px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-500">
            {upcomingDeliveries.length} scheduled
          </span>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th className="w-10"></th>
                <th>Customer</th>
                <th>Time</th>
                <th>Cake Details</th>
                <th>Type</th>
                <th>Delivery Address</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {upcomingDeliveries.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center text-textMuted py-10">
                    No upcoming deliveries scheduled.
                  </td>
                </tr>
              ) : (
                upcomingDeliveries.map(del => {
                  const isExpanded = expandedDeliveryId === del._id;
                  const balanceDue = (del.price || 0) - (del.advancePaid || 0);

                  return (
                    <React.Fragment key={del._id}>
                      <tr 
                        onClick={() => setExpandedDeliveryId(isExpanded ? null : del._id)}
                        className="cursor-pointer hover:bg-white/5 transition-all border-b border-borderColor/50"
                      >
                        <td className="text-center">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-pink-500 transition-all" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-textMuted hover:text-white transition-all" />
                          )}
                        </td>
                        <td className="font-semibold text-white">
                          <div>{del.customerName}</div>
                          <div className="text-xs text-textMuted font-normal mt-0.5">{del.mobileNumber}</div>
                        </td>
                        <td>
                          <div>{new Date(del.deliveryDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>
                          <div className="text-xs text-textMuted mt-0.5">at {del.deliveryTime}</div>
                        </td>
                        <td>{del.cakeFlavour} ({del.cakeKg} KG)</td>
                        <td>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 border border-blue-500/20 text-blue-400">
                            {del.cakeType}
                          </span>
                        </td>
                        <td className="max-w-[200px] truncate text-left" title={del.deliveryAddress}>
                          {del.deliveryType === 'Pickup' ? (
                            <span className="text-[11px] font-medium text-amber-500/80 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">Self Pickup</span>
                          ) : (
                            del.deliveryAddress || 'No Address Specified'
                          )}
                        </td>
                        <td>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            del.status === 'Pending' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25' :
                            del.status === 'In Production' ? 'bg-blue-500/15 text-blue-400 border border-blue-500/25' :
                            del.status === 'Ready' ? 'bg-purple-500/15 text-purple-400 border border-purple-500/25' :
                            del.status === 'Delivered' ? 'bg-green-500/15 text-green-400 border border-green-500/25' :
                            'bg-red-500/15 text-red-400 border border-red-500/25'
                          }`}>
                            {del.status}
                          </span>
                        </td>
                      </tr>

                      {/* Dropdown Expandable Details Row */}
                      {isExpanded && (
                        <tr className="bg-white/[0.02] border-b border-borderColor">
                          <td colSpan="7" className="p-5 text-left">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-textMuted">
                              {/* Left Info Column */}
                              <div className="space-y-2.5">
                                <h4 className="text-white font-bold font-outfit text-sm">Order Specifics</h4>
                                <div>
                                  <span className="font-semibold text-white mr-1.5">Writing on Cake:</span>
                                  <span className="text-amber-500 font-bold italic">
                                    {del.nameOnCake ? `"${del.nameOnCake}"` : 'None'}
                                  </span>
                                </div>
                                <div>
                                  <span className="font-semibold text-white mr-1.5">Delivery Method:</span>
                                  <span className="capitalize">{del.deliveryType}</span>
                                </div>
                                {del.deliveryType === 'Delivery' && (
                                  <div>
                                    <span className="font-semibold text-white block mb-1">Shipping Address:</span>
                                    <span className="text-gray-300 block leading-relaxed whitespace-pre-wrap bg-white/5 p-2 rounded-lg border border-borderColor/50">{del.deliveryAddress}</span>
                                  </div>
                                )}
                                {del.specialInstructions && (
                                  <div>
                                    <span className="font-semibold text-white block mb-1">Special Instructions:</span>
                                    <span className="text-gray-300 block leading-relaxed bg-white/5 p-2 rounded-lg border border-borderColor/50">{del.specialInstructions}</span>
                                  </div>
                                )}
                              </div>

                              {/* Center Progress & Finances Column */}
                              <div className="space-y-4">
                                <div>
                                  <h4 className="text-white font-bold font-outfit text-sm mb-2">Finance Overview</h4>
                                  <div className="space-y-1.5 bg-white/5 p-3 rounded-lg border border-borderColor/50">
                                    <div className="flex justify-between">
                                      <span className="font-medium">Total Price:</span>
                                      <span className="text-white font-semibold">₹{del.price}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="font-medium">Advance Paid:</span>
                                      <span className="text-white font-medium">₹{del.advancePaid} ({del.paymentMode})</span>
                                    </div>
                                    <div className="flex justify-between border-t border-white/5 pt-1.5 font-bold">
                                      <span>Balance Due:</span>
                                      <span className={del.isBalancePaid ? 'text-green-500' : 'text-amber-500'}>
                                        {del.isBalancePaid ? `Paid (${del.balancePaymentMode})` : `₹${balanceDue} (Pending)`}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div>
                                  <span className="font-semibold text-white block mb-1.5">Kitchen Checklist:</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${del.productionChecklist?.spongeReady ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>Sponge</span>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${del.productionChecklist?.creamReady ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>Cream</span>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${del.productionChecklist?.decorationDone ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>Decor</span>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${del.productionChecklist?.packed ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>Packed</span>
                                  </div>
                                </div>
                              </div>

                              {/* Right Reference Image Column */}
                              <div className="space-y-2">
                                <h4 className="text-white font-bold font-outfit text-sm">Design Reference</h4>
                                {del.photoPath ? (
                                  <div className="border border-borderColor rounded-xl overflow-hidden h-28 flex items-center justify-center bg-black/10">
                                    <img src={del.photoPath} alt="Cake reference design" className="w-full h-full object-cover" />
                                  </div>
                                ) : (
                                  <div className="border border-dashed border-borderColor rounded-xl h-28 flex flex-col items-center justify-center bg-white/5 text-[10px] text-textMuted">
                                    No reference image uploaded.
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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

function MetricCard({ icon: Icon, label, value, color }) {
  const colorMap = {
    pink: 'text-pink-500 bg-pink-500/10 border-pink-500/20',
    amber: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    green: 'text-green-500 bg-green-500/10 border-green-500/20',
    red: 'text-red-500 bg-red-500/10 border-red-500/20',
    blue: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    violet: 'text-violet-500 bg-violet-500/10 border-violet-500/20'
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex items-center gap-4 text-left border border-white/5 shadow-sm">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${colorMap[color]}`}>
        <Icon className="w-5.5 h-5.5" />
      </div>
      <div>
        <span className="font-outfit font-extrabold text-2xl text-white block">{value}</span>
        <span className="text-xs font-semibold text-textMuted block mt-0.5">{label}</span>
      </div>
    </div>
  );
}
