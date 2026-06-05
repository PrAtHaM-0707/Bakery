import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, UploadCloud, AlertCircle } from 'lucide-react';

export default function Inventory({ user, showToast }) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  
  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Ingredients');
  const [unitType, setUnitType] = useState('');
  const [minStockLimit, setMinStockLimit] = useState('');
  const [currentStock, setCurrentStock] = useState('');
  const [costPrice, setCostPrice] = useState('0');
  const [supplierName, setSupplierName] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const isAdmin = (user.role || '').toLowerCase() === 'admin';

  const loadInventory = async () => {
    try {
      const token = localStorage.getItem('bakery_token');
      const res = await fetch('/api/stock', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to retrieve stock list');
      }
      const data = await res.json();
      setItems(data);
    } catch (err) {
      showToast(err.message || 'Failed to load inventory list', 'danger');
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const openAddModal = () => {
    setEditingItem(null);
    setName('');
    setCategory('Ingredients');
    setUnitType('');
    setMinStockLimit('');
    setCurrentStock('');
    setCostPrice('0');
    setSupplierName('');
    setImageFile(null);
    setImagePreview('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setUnitType(item.unitType);
    setMinStockLimit(item.minStockLimit);
    setCurrentStock(item.currentStock);
    setCostPrice(item.costPrice);
    setSupplierName(item.supplierName || '');
    setImageFile(null);
    setImagePreview(item.imagePath || '');
    setModalOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setImagePreview(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Number(minStockLimit) < 0 || Number(currentStock) < 0 || Number(costPrice) < 0) {
      showToast('Stock quantities and costs cannot be negative', 'warning');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('category', category);
    formData.append('unitType', unitType);
    formData.append('minStockLimit', minStockLimit);
    formData.append('currentStock', currentStock);
    formData.append('costPrice', costPrice);
    formData.append('supplierName', supplierName);
    if (imageFile) {
      formData.append('image', imageFile);
    }

    try {
      const token = localStorage.getItem('bakery_token');
      const url = editingItem ? `/api/stock/${editingItem._id}` : '/api/stock';
      const method = editingItem ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Operation failed');

      showToast(`Item ${editingItem ? 'updated' : 'added'} successfully!`, 'success');
      setModalOpen(false);
      loadInventory();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;
    try {
      const token = localStorage.getItem('bakery_token');
      const res = await fetch(`/api/stock/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Deletion failed');
      showToast('Item deleted successfully', 'success');
      loadInventory();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  // Filter Items
  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
                          (item.supplierName || '').toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'all' || item.category === categoryFilter;
    const isLow = item.currentStock <= item.minStockLimit;
    const matchesStatus = statusFilter === 'all' || 
                          (statusFilter === 'low' && isLow) ||
                          (statusFilter === 'normal' && !isLow);
    return matchesSearch && matchesCat && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white/5 border border-borderColor p-4 rounded-2xl">
        <div className="w-full md:w-auto flex flex-1 flex-col sm:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input 
              type="text" 
              className="form-control !pl-10" 
              placeholder="Search inventory items..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Category Filter */}
          <select 
            className="form-control max-w-[180px] bg-slate-900"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="Ingredients">Ingredients</option>
            <option value="Packaging">Packaging</option>
            <option value="Decorations">Decorations</option>
            <option value="Tools">Tools</option>
          </select>

          {/* Status Filter */}
          <select 
            className="form-control max-w-[180px] bg-slate-900"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">All Stock Status</option>
            <option value="low">Low Stock Alert</option>
            <option value="normal">Normal Stock</option>
          </select>
        </div>

        {isAdmin && (
          <button onClick={openAddModal} className="btn btn-primary w-full md:w-auto">
            <Plus className="w-4 h-4" /> Add New Item
          </button>
        )}
      </div>

      {/* Grid of Items */}
      {filteredItems.length === 0 ? (
        <div className="text-center text-textMuted py-20 bg-white/5 border border-borderColor rounded-2xl">
          No items found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map(item => {
            const isLow = item.currentStock <= item.minStockLimit;
            return (
              <div key={item._id} className={`glass-panel p-5 rounded-2xl flex flex-col justify-between border relative overflow-hidden transition-all duration-300 ${
                isLow ? 'border-red-500/25 bg-red-950/5 shadow-sm' : 'border-white/5 bg-[#1e212d]/40'
              }`}>
                {isLow && (
                  <div className="absolute top-2 right-2 bg-red-600/10 text-red-500 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 z-10">
                    <AlertCircle className="w-2.5 h-2.5" /> Low Stock
                  </div>
                )}
                
                <div className="text-left flex-1">
                  {item.imagePath && (
                    <div className="w-full h-32 rounded-xl overflow-hidden mb-3 bg-black/10 border border-borderColor/30 flex items-center justify-center shrink-0">
                      <img src={item.imagePath} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <span className="text-[10px] uppercase tracking-wider font-semibold text-textMuted">{item.category}</span>
                  <h4 className="font-outfit font-bold text-white text-base mt-1.5">{item.name}</h4>
                  
                  {/* Current / Min comparison bar */}
                  <div className="mt-4 flex items-center justify-between text-xs">
                    <span className="text-textMuted font-medium">Stock Level:</span>
                    <span className={`font-semibold ${isLow ? 'text-red-400' : 'text-green-400'}`}>
                      {item.currentStock} / {item.minStockLimit} <span className="text-[10px] text-textMuted font-normal">{item.unitType}</span>
                    </span>
                  </div>
                  <div className="w-full bg-white/5 h-2 rounded-full mt-1.5 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${isLow ? 'bg-red-500' : 'bg-green-500'}`}
                      style={{ width: `${Math.min(100, (item.currentStock / (item.minStockLimit || 1)) * 100)}%` }}
                    />
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/5 grid grid-cols-2 text-xs">
                    <div>
                      <span className="text-textMuted block">Cost Price</span>
                      <span className="text-white font-semibold block mt-0.5">₹{item.costPrice}</span>
                    </div>
                    <div>
                      <span className="text-textMuted block">Supplier</span>
                      <span className="text-white font-semibold block mt-0.5 truncate" title={item.supplierName}>{item.supplierName || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex gap-2 border-t border-white/5 pt-4 mt-4 justify-end">
                    <button 
                      onClick={() => openEditModal(item)} 
                      className="p-1.5 rounded-lg bg-white/5 text-gray-400 hover:text-white border border-borderColor hover:bg-white/10"
                      title="Edit Item"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => handleDelete(item._id)} 
                      className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:text-white border border-red-500/20 hover:bg-red-600"
                      title="Delete Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Stock Modal */}
      {modalOpen && (
        <div className="fixed inset-0 w-full h-full bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="glass-panel w-full max-w-[500px] rounded-2xl shadow-2xl overflow-hidden border border-white/10 bg-[#171923]">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
              <h3 className="font-outfit font-bold text-white text-base">{editingItem ? 'Edit Stock Item' : 'Add New Stock Item'}</h3>
              <button onClick={() => setModalOpen(false)} className="text-textMuted hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold" htmlFor="itemName">Item Name *</label>
                <input 
                  type="text" 
                  id="itemName"
                  className="form-control" 
                  required 
                  value={name} 
                  onChange={e => setName(e.target.value)} 
                  placeholder="e.g. Fresh Cream, Cocoa Powder"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="itemCategory">Category *</label>
                  <select 
                    id="itemCategory"
                    className="form-control bg-slate-900" 
                    value={category} 
                    onChange={e => setCategory(e.target.value)}
                  >
                    <option value="Ingredients">Ingredients</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Decorations">Decorations</option>
                    <option value="Tools">Tools</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="itemUnit">Unit Type *</label>
                  <input 
                    type="text" 
                    id="itemUnit"
                    className="form-control" 
                    required 
                    value={unitType} 
                    onChange={e => setUnitType(e.target.value)} 
                    placeholder="e.g. kg, pcs, litre"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="minLimit">Min Stock Limit *</label>
                  <input 
                    type="number" 
                    id="minLimit"
                    className="form-control" 
                    required 
                    min="0" 
                    step="any"
                    value={minStockLimit} 
                    onChange={e => setMinStockLimit(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="currentStock">Current Stock *</label>
                  <input 
                    type="number" 
                    id="currentStock"
                    className="form-control" 
                    required 
                    min="0" 
                    step="any"
                    value={currentStock} 
                    onChange={e => setCurrentStock(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="costPrice">Cost Price (₹) *</label>
                  <input 
                    type="number" 
                    id="costPrice"
                    className="form-control" 
                    required 
                    min="0" 
                    step="any"
                    value={costPrice} 
                    onChange={e => setCostPrice(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-textMuted font-semibold" htmlFor="supplierName">Supplier Name</label>
                  <input 
                    type="text" 
                    id="supplierName"
                    className="form-control" 
                    value={supplierName} 
                    onChange={e => setSupplierName(e.target.value)}
                    placeholder="e.g. Dairy Fresh Co."
                  />
                </div>
              </div>

              {/* Optional Image Upload */}
              <div className="space-y-1">
                <label className="text-xs text-textMuted font-semibold">Item Image</label>
                <div className="relative border border-dashed border-white/10 hover:border-pink-500/30 rounded-xl p-4 flex flex-col items-center justify-center bg-white/5 cursor-pointer transition-all">
                  <input 
                    type="file" 
                    className="absolute inset-0 opacity-0 cursor-pointer" 
                    accept="image/*"
                    onChange={handleImageChange}
                  />
                  <UploadCloud className="w-8 h-8 text-gray-500 mb-1" />
                  <span className="text-xs font-semibold text-pink-500">Click to upload</span>
                  <span className="text-[10px] text-textMuted mt-0.5">PNG, JPG, WEBP (Max 2MB)</span>
                </div>
                {imagePreview && (
                  <div className="mt-3 flex justify-center border border-white/5 p-1 rounded-xl bg-black/10">
                    <img src={imagePreview} alt="Preview" className="max-h-24 object-contain rounded-lg" />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3.5 pt-4 border-t border-white/10">
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">Save Stock Item</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
