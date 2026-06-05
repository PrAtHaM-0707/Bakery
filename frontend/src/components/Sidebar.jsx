import React from 'react';
import { 
  LayoutDashboard, 
  Package, 
  CalendarRange, 
  ShoppingBag, 
  ChefHat, 
  ClipboardCheck, 
  Wallet, 
  BarChart3, 
  Cake, 
  X 
} from 'lucide-react';

export default function Sidebar({ user, activeView, setActiveView, allowedViews, sidebarOpen, setSidebarOpen }) {
  const links = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'inventory', label: 'Stock Inventory', icon: Package },
    { id: 'daily-update', label: 'Daily Update', icon: CalendarRange },
    { id: 'orders', label: 'Cake Orders', icon: ShoppingBag },
    { id: 'production', label: 'Daily Production', icon: ChefHat },
    { id: 'attendance', label: 'Staff Attendance', icon: ClipboardCheck },
    { id: 'finance', label: 'Finance Hub', icon: Wallet },
    { id: 'reports', label: 'Reports & Logs', icon: BarChart3 }
  ];

  const filteredLinks = links.filter(link => allowedViews.includes(link.id));

  const handleLinkClick = (viewId) => {
    setActiveView(viewId);
    setSidebarOpen(false); // Close mobile drawer on navigation
  };

  return (
    <>
      {/* Sidebar Backdrop Overlay on Mobile (only visible when sidebarOpen is true) */}
      <div 
        onClick={() => setSidebarOpen(false)}
        className={`fixed inset-0 w-full h-full bg-[#0a0b0f]/80 backdrop-blur-md z-50 transition-all duration-300 md:hidden ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Main Sidebar Element */}
      <aside 
        className={`w-64 bg-slate-950/80 backdrop-blur-lg border-r border-borderColor h-screen flex flex-col fixed left-0 top-0 z-50 transition-transform duration-300 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Header / Brand */}
        <div className="p-6 border-b border-borderColor flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-tr from-pink-500 to-amber-500 rounded-lg flex items-center justify-center text-white shadow-md shadow-pink-500/10">
              <Cake className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="font-outfit font-extrabold text-sm block text-white">Gifted Delights</span>
              <span className="text-[10px] text-pink-500 uppercase tracking-widest block font-medium">Admin Panel</span>
            </div>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg bg-white/5 border border-borderColor text-gray-400 hover:text-white active:scale-95"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sidebar Nav Links */}
        <nav className="flex-1 p-4 overflow-y-auto space-y-1.5">
          {filteredLinks.map(link => {
            const Icon = link.icon;
            const isActive = activeView === link.id;
            return (
              <button
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 ${
                  isActive 
                    ? 'bg-gradient-to-tr from-pink-500/10 to-transparent border border-pink-500/20 text-white shadow-sm shadow-pink-500/5' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-pink-500' : 'text-gray-400 group-hover:text-white'}`} />
                <span>{link.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-5 border-t border-borderColor text-[10px] text-textMuted text-center">
          <p className="font-medium">&copy; 2026 Gifted Delights</p>
          <p className="mt-1 opacity-60">v2.0.0 (React & Tailwind)</p>
        </div>
      </aside>
    </>
  );
}
