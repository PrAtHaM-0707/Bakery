import React, { useState, useEffect } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  List, 
  Plus, 
  User, 
  Clock, 
  Cake, 
  ShoppingBag, 
  MapPin, 
  Edit3, 
  Trash2, 
  CheckCircle, 
  X, 
  UploadCloud, 
  IndianRupee 
} from 'lucide-react';

export default function Orders({ user, showToast }) {
  const [subView, setSubView] = useState('calendar'); // 'calendar' | 'daily' | 'weekly'
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth()); // 0-11
  
  const [orders, setOrders] = useState([]);
  const [calendarStats, setCalendarStats] = useState({});
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);

  // Form State
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('12:00');
  const [cakeKg, setCakeKg] = useState('1');
  const [cakeType, setCakeType] = useState('Regular');
  const [cakeFlavour, setCakeFlavour] = useState('Chocolate Truffle');
  const [nameOnCake, setNameOnCake] = useState('');
  const [deliveryType, setDeliveryType] = useState('Pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [price, setPrice] = useState('0');
  const [advancePaid, setAdvancePaid] = useState('0');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [isBalancePaid, setIsBalancePaid] = useState(false);
  const [balancePaymentMode, setBalancePaymentMode] = useState('Pending');
  const [status, setStatus] = useState('Pending');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [customDesignNotes, setCustomDesignNotes] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');

  // Collect Balance Modal State
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [collectOrderId, setCollectOrderId] = useState('');
  const [collectTotal, setCollectTotal] = useState(0);
  const [collectAdvance, setCollectAdvance] = useState(0);
  const [collectMode, setCollectMode] = useState('Cash');

  const token = localStorage.getItem('bakery_token');
  const headers = { Authorization: `Bearer ${token}` };

  const loadCalendarStats = async () => {
    try {
      const res = await fetch(`/api/orders/calendar-stats?year=${calendarYear}&month=${calendarMonth + 1}`, { headers });
      const data = await res.json();
      const stats = {};
      if (Array.isArray(data)) {
        data.forEach(s => { stats[s.date] = s.count; });
      }
      setCalendarStats(stats);
    } catch (err) {
      console.error('Error loading calendar stats:', err);
    }
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      let url = '/api/orders';
      if (subView === 'daily') {
        url = `/api/orders?date=${selectedDate}`;
      } else if (subView === 'weekly') {
        const today = new Date();
        const nextWeek = new Date();
        nextWeek.setDate(today.getDate() + 6);
        url = `/api/orders?startDate=${today.toISOString().split('T')[0]}&endDate=${nextWeek.toISOString().split('T')[0]}`;
      }

      const res = await fetch(url, { headers });
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      showToast('Failed to load cake orders list', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subView === 'calendar') {
      loadCalendarStats();
    } else {
      loadOrders();
    }
  }, [subView, selectedDate, calendarYear, calendarMonth]);

  const adjustMonth = (dir) => {
    let nextMonth = calendarMonth + dir;
    let nextYear = calendarYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setCalendarMonth(nextMonth);
    setCalendarYear(nextYear);
  };

  const openBookModal = () => {
    setEditingOrder(null);
    setCustomerName('');
    setMobileNumber('');
    setDeliveryDate(selectedDate);
    setDeliveryTime('12:00');
    setCakeKg('1');
    setCakeType('Regular');
    setCakeFlavour('Chocolate Truffle');
    setNameOnCake('');
    setDeliveryType('Pickup');
    setDeliveryAddress('');
    setPrice('0');
    setAdvancePaid('0');
    setPaymentMode('Cash');
    setIsBalancePaid(false);
    setBalancePaymentMode('Pending');
    setStatus('Pending');
    setSpecialInstructions('');
    setCustomDesignNotes('');
    setPhotoFile(null);
    setPhotoPreview('');
    setModalOpen(true);
  };

  const openEditModal = (order) => {
    setEditingOrder(order);
    setCustomerName(order.customerName);
    setMobileNumber(order.mobileNumber);
    setDeliveryDate(new Date(order.deliveryDate).toISOString().split('T')[0]);
    setDeliveryTime(order.deliveryTime);
    setCakeKg(order.cakeKg);
    setCakeType(order.cakeType);
    setCakeFlavour(order.cakeFlavour);
    setNameOnCake(order.nameOnCake || '');
    setDeliveryType(order.deliveryType);
    setDeliveryAddress(order.deliveryAddress || '');
    setPrice(order.price);
    setAdvancePaid(order.advancePaid);
    setPaymentMode(order.paymentMode || 'Cash');
    setIsBalancePaid(order.isBalancePaid || false);
    setBalancePaymentMode(order.balancePaymentMode || 'Pending');
    setStatus(order.status);
    setSpecialInstructions(order.specialInstructions || '');
    setCustomDesignNotes(order.customDesignNotes || '');
    setPhotoFile(null);
    setPhotoPreview(order.photoPath || '');
    setModalOpen(true);
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setPhotoPreview(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    const kg = parseFloat(cakeKg) || 0;
    const totalVal = parseFloat(price) || 0;
    const advVal = parseFloat(advancePaid) || 0;

    if (kg < 0.1) {
      showToast('Cake weight must be at least 0.1 kg.', 'warning');
      return;
    }
    if (totalVal < 0 || advVal < 0) {
      showToast('Price and advance paid cannot be negative.', 'warning');
      return;
    }
    if (advVal > totalVal) {
      showToast('Advance paid cannot exceed the total price.', 'warning');
      return;
    }

    const formData = new FormData();
    formData.append('customerName', customerName);
    formData.append('mobileNumber', mobileNumber);
    formData.append('deliveryDate', deliveryDate);
    formData.append('deliveryTime', deliveryTime);
    formData.append('cakeKg', cakeKg);
    formData.append('cakeType', cakeType);
    formData.append('cakeFlavour', cakeFlavour);
    formData.append('nameOnCake', nameOnCake);
    formData.append('deliveryType', deliveryType);
    formData.append('deliveryAddress', deliveryAddress);
    formData.append('price', price);
    formData.append('advancePaid', advancePaid);
    formData.append('paymentMode', paymentMode);
    formData.append('isBalancePaid', String(isBalancePaid));
    formData.append('balancePaymentMode', balancePaymentMode);
    formData.append('specialInstructions', specialInstructions);
    formData.append('customDesignNotes', customDesignNotes);
    if (editingOrder) {
      formData.append('status', status);
    }
    if (photoFile) {
      formData.append('photo', photoFile);
    }

    try {
      const url = editingOrder ? `/api/orders/${editingOrder._id}` : '/api/orders';
      const method = editingOrder ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Operation failed');

      showToast(`Order ${editingOrder ? 'updated' : 'booked'} successfully!`, 'success');
      setModalOpen(false);
      if (subView === 'calendar') {
        loadCalendarStats();
      } else {
        loadOrders();
      }
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) throw new Error('Failed to update status');
      showToast(`Order status updated to ${newStatus}`, 'success');
      loadOrders();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDeleteOrder = async (id) => {
    if (!window.confirm('Are you sure you want to delete this cake booking?')) return;
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Deletion failed');
      showToast('Booking deleted successfully', 'success');
      loadOrders();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const triggerCollectBalance = (id, total, advance) => {
    setCollectOrderId(id);
    setCollectTotal(total);
    setCollectAdvance(advance);
    setCollectMode('Cash');
    setCollectModalOpen(true);
  };

  const handleCollectBalanceSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/orders/${collectOrderId}/collect-balance`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ balancePaymentMode: collectMode })
      });
      if (!res.ok) throw new Error('Failed to record payment');
      showToast('Balance payment collected successfully!', 'success');
      setCollectModalOpen(false);
      loadOrders();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  // Render Calendar Grid Days
  const renderCalendar = () => {
    const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay();
    const lastDayDate = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const prevMonthLastDayDate = new Date(calendarYear, calendarMonth, 0).getDate();

    const cells = [];

    // 1. Padding days from previous month
    for (let i = firstDayIndex; i > 0; i--) {
      const dayNum = prevMonthLastDayDate - i + 1;
      cells.push(
        <div key={`prev-${dayNum}`} className="min-h-[90px] border border-borderColor bg-white/5 opacity-25 p-2 text-right text-xs text-textMuted">
          {dayNum}
        </div>
      );
    }

    // 2. Main days of the month
    for (let day = 1; day <= lastDayDate; day++) {
      const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const count = calendarStats[dateStr] || 0;
      const isToday = day === new Date().getDate() && calendarMonth === new Date().getMonth() && calendarYear === new Date().getFullYear();
      const isSelected = dateStr === selectedDate;

      cells.push(
        <div 
          key={`day-${day}`}
          onClick={() => {
            setSelectedDate(dateStr);
            setSubView('daily');
          }}
          className={`min-h-[90px] border border-borderColor p-2 flex flex-col justify-between cursor-pointer hover:bg-white/5 transition-all relative ${
            isToday ? 'border-pink-500 bg-pink-500/5 shadow-inner' : ''
          } ${
            isSelected ? 'border-amber-500 bg-amber-500/5' : ''
          }`}
        >
          <span className={`text-xs font-bold ${isToday ? 'text-pink-500' : 'text-white'}`}>{day}</span>
          {count > 0 && (
            <span className="inline-flex items-center gap-1 self-start px-1.5 py-0.5 mt-2 rounded bg-pink-500/10 border border-pink-500/20 text-[9px] font-bold text-pink-500">
              <ShoppingBag className="w-2.5 h-2.5" />
              {count} {count === 1 ? 'Order' : 'Orders'}
            </span>
          )}
        </div>
      );
    }

    // 3. Padding days for next month
    const totalCells = firstDayIndex + lastDayDate;
    const paddingNext = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let day = 1; day <= paddingNext; day++) {
      cells.push(
        <div key={`next-${day}`} className="min-h-[90px] border border-borderColor bg-white/5 opacity-25 p-2 text-right text-xs text-textMuted">
          {day}
        </div>
      );
    }

    return cells;
  };

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div className="space-y-6">
      {/* View Switcher Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/5 border border-borderColor p-4 rounded-2xl">
        <div className="flex gap-2 w-full sm:w-auto">
          <button 
            onClick={() => setSubView('calendar')} 
            className={`btn flex-1 sm:flex-initial ${subView === 'calendar' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Calendar className="w-4 h-4" /> Calendar
          </button>
          <button 
            onClick={() => setSubView('daily')} 
            className={`btn flex-1 sm:flex-initial ${subView === 'daily' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <List className="w-4 h-4" /> Daily List
          </button>
        </div>

        {subView === 'calendar' && (
          <div className="flex items-center gap-4">
            <button onClick={() => adjustMonth(-1)} className="btn btn-secondary !p-1.5"><ChevronLeft className="w-4 h-4" /></button>
            <span className="font-outfit font-bold text-white text-base min-w-[120px] text-center">
              {months[calendarMonth]} {calendarYear}
            </span>
            <button onClick={() => adjustMonth(1)} className="btn btn-secondary !p-1.5"><ChevronRight className="w-4 h-4" /></button>
          </div>
        )}

        {subView === 'daily' && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-textMuted font-semibold">Active Date:</span>
            <input 
              type="date" 
              className="form-control max-w-[170px] bg-slate-900"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
            />
          </div>
        )}

        <button onClick={openBookModal} className="btn btn-primary w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Book a Cake
        </button>
      </div>

      {/* Render Subview Panels */}
      {subView === 'calendar' ? (
        <div className="glass-panel p-5 rounded-2xl">
          <div className="grid grid-cols-7 gap-px mb-2 text-center text-xs font-semibold text-textMuted uppercase tracking-widest pb-3 border-b border-borderColor">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {renderCalendar()}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orders.length === 0 ? (
            <div className="col-span-full py-16 text-center text-textMuted bg-white/5 border border-borderColor rounded-2xl">
              <ShoppingBag className="w-12 h-12 mx-auto opacity-20 mb-3" />
              No cake bookings found for this day.
            </div>
          ) : (
            orders.map(order => {
              const remaining = order.price - order.advancePaid;
              return (
                <div key={order._id} className="glass-panel p-5 rounded-2xl flex flex-col justify-between border border-white/5 bg-[#1e212d]/45">
                  <div className="text-left space-y-4">
                    <div className="flex justify-between items-start border-b border-white/5 pb-3">
                      <div>
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 border border-amber-500/20 text-amber-500">
                          {order.cakeFlavour}
                        </span>
                        <span className="inline-flex px-2 py-0.5 ml-2 rounded text-[10px] font-bold bg-white/5 border border-borderColor text-white">
                          {order.cakeKg} KG
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        order.status === 'Pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                        order.status === 'In Production' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                        order.status === 'Ready' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                        order.status === 'Delivered' ? 'bg-green-500/10 text-green-500 border border-green-500/20' :
                        'bg-red-500/10 text-red-500 border border-red-500/20'
                      }`}>
                        {order.status}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex gap-2">
                        <span className="text-textMuted w-20 shrink-0">Customer:</span>
                        <span className="text-white font-medium">{order.customerName} ({order.mobileNumber})</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-textMuted w-20 shrink-0">Delivery:</span>
                        <span className="text-white font-medium">{order.deliveryTime} ({order.deliveryType})</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-textMuted w-20 shrink-0">Flavour Type:</span>
                        <span className="text-white font-medium">{order.cakeType}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-textMuted w-20 shrink-0">Cake Writing:</span>
                        <span className="text-amber-500 font-bold italic">
                          {order.nameOnCake ? `"${order.nameOnCake}"` : 'None'}
                        </span>
                      </div>
                      {order.deliveryType === 'Delivery' && (
                        <div className="flex gap-2">
                          <span className="text-textMuted w-20 shrink-0">Address:</span>
                          <span className="text-gray-300 font-normal leading-normal">{order.deliveryAddress}</span>
                        </div>
                      )}
                    </div>

                    {order.specialInstructions && (
                      <div className="p-3 bg-white/5 border border-borderColor rounded-xl text-xs text-textMuted leading-normal">
                        <strong>Instructions:</strong> {order.specialInstructions}
                      </div>
                    )}

                    {order.customDesignNotes && (
                      <div className="p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl text-xs text-textMuted leading-normal">
                        <strong className="text-amber-500">Design Notes:</strong> {order.customDesignNotes}
                      </div>
                    )}

                    {order.photoPath && (
                      <div className="border border-borderColor rounded-xl overflow-hidden h-32 flex items-center justify-center bg-black/10">
                        <img src={order.photoPath} alt="Reference design" className="w-full h-full object-cover" />
                      </div>
                    )}

                    <div className="border-t border-dashed border-white/5 pt-3.5 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-textMuted">Total Price:</span>
                        <span className="text-white font-bold">₹{order.price}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-textMuted">Advance Paid:</span>
                        <span className="text-white font-medium">₹{order.advancePaid} ({order.paymentMode})</span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-white/5">
                        <span className="text-textMuted">Remaining:</span>
                        <span className={`font-bold ${order.isBalancePaid ? 'text-green-500' : 'text-amber-500'}`}>
                          {order.isBalancePaid ? `Paid (${order.balancePaymentMode})` : `₹${remaining} (Unpaid)`}
                        </span>
                      </div>
                    </div>

                    {!order.isBalancePaid && order.status !== 'Cancelled' && (
                      <button 
                        onClick={() => triggerCollectBalance(order._id, order.price, order.advancePaid)}
                        className="btn btn-primary !py-1.5 w-full mt-2"
                      >
                        <CheckCircle className="w-4 h-4" /> Collect Balance
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2 pt-4 mt-4 border-t border-white/5">
                    <select 
                      className="form-control !py-1 text-center bg-slate-900 text-xs shrink"
                      value={order.status}
                      onChange={e => handleUpdateStatus(order._id, e.target.value)}
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Production">In Production</option>
                      <option value="Ready">Ready</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                    <button onClick={() => openEditModal(order)} className="btn btn-secondary !p-2 shrink-0"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDeleteOrder(order._id)} className="btn btn-danger !p-2 shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Book / Edit Order Modal */}
      {modalOpen && (
        <div className="fixed inset-0 w-full h-full bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="glass-panel w-full max-w-[620px] rounded-2xl shadow-2xl overflow-hidden border border-white/10 bg-[#171923]">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
              <h3 className="font-outfit font-bold text-white text-base">{editingOrder ? 'Edit Cake Booking' : 'Book New Cake Order'}</h3>
              <button onClick={() => setModalOpen(false)} className="text-textMuted hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleOrderSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="customer">Customer Name *</label>
                  <input type="text" id="customer" className="form-control" required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="e.g. Jane Smith" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="mobile">Mobile Number *</label>
                  <input type="tel" id="mobile" className="form-control" required value={mobileNumber} onChange={e => setMobileNumber(e.target.value)} placeholder="e.g. 9876543210" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="delDate">Delivery Date *</label>
                  <input type="date" id="delDate" className="form-control" required value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="delTime">Delivery Time *</label>
                  <input type="time" id="delTime" className="form-control" required value={deliveryTime} onChange={e => setDeliveryTime(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="cakeWeight">Cake Weight (KG) *</label>
                  <input type="number" id="cakeWeight" className="form-control" required min="0.1" step="any" value={cakeKg} onChange={e => setCakeKg(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="cakeType">Cake Type *</label>
                  <select id="cakeType" className="form-control bg-slate-900" value={cakeType} onChange={e => setCakeType(e.target.value)}>
                    <option value="Regular">Regular</option>
                    <option value="Eggless">Eggless</option>
                    <option value="Sugar-Free">Sugar-Free</option>
                    <option value="Vegan">Vegan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="flavour">Cake Flavour *</label>
                  <input type="text" id="flavour" className="form-control" required value={cakeFlavour} onChange={e => setCakeFlavour(e.target.value)} placeholder="e.g. Butterscotch" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="nameOnCake">Name to be Written on Cake</label>
                  <input type="text" id="nameOnCake" className="form-control" value={nameOnCake} onChange={e => setNameOnCake(e.target.value)} placeholder="e.g. Happy Bday Jack" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="delType">Delivery Method *</label>
                  <select id="delType" className="form-control bg-slate-900" value={deliveryType} onChange={e => setDeliveryType(e.target.value)}>
                    <option value="Pickup">Store Pickup</option>
                    <option value="Delivery">Home Delivery</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="price">Order Price (₹) *</label>
                  <input type="number" id="price" className="form-control" required min="0" value={price} onChange={e => setPrice(e.target.value)} />
                </div>
              </div>

              {deliveryType === 'Delivery' && (
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="address">Delivery Address *</label>
                  <textarea id="address" className="form-control" rows="2" required value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Enter full shipping address..." />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="advance">Advance Paid (₹) *</label>
                  <input type="number" id="advance" className="form-control" required min="0" value={advancePaid} onChange={e => setAdvancePaid(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="payMode">Advance Payment Mode *</label>
                  <select id="payMode" className="form-control bg-slate-900" value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
                    <option value="Cash">Cash</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>

              {editingOrder && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-white/5 border border-borderColor rounded-xl">
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold" htmlFor="balPaid">Is Balance Paid?</label>
                    <select id="balPaid" className="form-control bg-slate-900" value={String(isBalancePaid)} onChange={e => setIsBalancePaid(e.target.value === 'true')}>
                      <option value="false">No (Unpaid)</option>
                      <option value="true">Yes (Paid)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-textMuted font-semibold" htmlFor="balMode">Balance Payment Mode</label>
                    <select id="balMode" className="form-control bg-slate-900" value={balancePaymentMode} onChange={e => setBalancePaymentMode(e.target.value)}>
                      <option value="Pending">Pending</option>
                      <option value="Cash">Cash</option>
                      <option value="Online">Online</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="special">Special Instructions</label>
                <textarea id="special" className="form-control" rows="2" value={specialInstructions} onChange={e => setSpecialInstructions(e.target.value)} placeholder="e.g. Eggless, pink cream decorations..." />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="customNotes">Custom Design Notes</label>
                <textarea id="customNotes" className="form-control" rows="2" value={customDesignNotes} onChange={e => setCustomDesignNotes(e.target.value)} placeholder="e.g. Draw dynamic patterns on top..." />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold">Reference Image</label>
                <div className="relative border border-dashed border-white/10 hover:border-pink-500/30 rounded-xl p-4 flex flex-col items-center justify-center bg-white/5 cursor-pointer">
                  <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={handlePhotoChange} />
                  <UploadCloud className="w-8 h-8 text-gray-500 mb-1" />
                  <span className="text-xs font-semibold text-pink-500">Click to upload photo</span>
                </div>
                {photoPreview && (
                  <div className="mt-3 flex justify-center border border-white/5 p-1 rounded-xl bg-black/10">
                    <img src={photoPreview} alt="Reference Preview" className="max-h-24 object-contain rounded-lg" />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3.5 pt-4 border-t border-white/10">
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">Save Cake Booking</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Balance Modal */}
      {collectModalOpen && (
        <div className="fixed inset-0 w-full h-full bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-panel w-full max-w-[400px] rounded-2xl shadow-2xl overflow-hidden border border-white/10 bg-[#171923] p-6 text-left">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-outfit font-bold text-white text-base">Collect Balance</h3>
              <button onClick={() => setCollectModalOpen(false)} className="text-textMuted hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleCollectBalanceSubmit} className="space-y-4">
              <div className="space-y-2 bg-white/5 p-4 rounded-xl border border-borderColor/40 text-sm">
                <div className="flex justify-between">
                  <span className="text-textMuted">Total Price:</span>
                  <span className="text-white font-bold">₹{collectTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-textMuted">Advance Paid:</span>
                  <span className="text-white font-medium">₹{collectAdvance}</span>
                </div>
                <div className="flex justify-between border-t border-white/5 pt-2 font-bold text-base">
                  <span className="text-white">Remaining to Collect:</span>
                  <span className="text-green-400">₹{collectTotal - collectAdvance}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="collectMode">Balance Payment Mode *</label>
                <select id="collectMode" className="form-control bg-slate-900" value={collectMode} onChange={e => setCollectMode(e.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="Online">Online</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary w-full mt-4">
                Confirm Balance Collected
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
