import React, { useState, useEffect } from 'react';
import Login from './components/Login.jsx';
import Sidebar from './components/Sidebar.jsx';
import Dashboard from './components/Dashboard.jsx';
import Inventory from './components/Inventory.jsx';
import DailyUpdate from './components/DailyUpdate.jsx';
import Orders from './components/Orders.jsx';
import Production from './components/Production.jsx';
import Attendance from './components/Attendance.jsx';
import Finance from './components/Finance.jsx';
import Reports from './components/Reports.jsx';
import { Menu, LogOut, X, CheckCircle, XCircle, AlertCircle, Cake } from 'lucide-react';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('bakery_token') || null);
  const [user, setUser] = useState(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Toast System
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Verify session on mount
  useEffect(() => {
    if (token) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => {
          if (!res.ok) throw new Error('Session expired');
          return res.json();
        })
        .then(data => {
          setUser(data);
          // Auto-adjust default view if unauthorized
          const allowed = getViewsForRole(data.role);
          if (!allowed.includes('dashboard')) {
            setActiveView(allowed[0]);
          }
        })
        .catch(err => {
          console.warn('Session check failed:', err);
          logout();
        });
    }
  }, [token]);

  const login = (newToken, employee) => {
    localStorage.setItem('bakery_token', newToken);
    setToken(newToken);
    setUser(employee);
    showToast(`Welcome back, ${employee.name}!`, 'success');
  };

  const logout = () => {
    localStorage.removeItem('bakery_token');
    setToken(null);
    setUser(null);
    showToast('Logged out successfully', 'success');
  };

  const getViewsForRole = (role) => {
    const roleLower = (role || '').toLowerCase();
    const sidebarLinks = {
      admin: ['dashboard', 'inventory', 'daily-update', 'orders', 'production', 'attendance', 'finance', 'reports'],
      kitchen: ['inventory', 'daily-update', 'production'],
      'order desk': ['dashboard', 'orders'],
      delivery: ['dashboard']
    };
    return sidebarLinks[roleLower] || ['dashboard'];
  };

  if (!token || !user) {
    return (
      <>
        <Login onLogin={login} showToast={showToast} />
        {/* Render Toast Notifications over Login Overlay */}
        <ToastContainer toasts={toasts} setToasts={setToasts} />
      </>
    );
  }

  const allowedViews = getViewsForRole(user.role);

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return <Dashboard user={user} showToast={showToast} />;
      case 'inventory':
        return <Inventory user={user} showToast={showToast} />;
      case 'daily-update':
        return <DailyUpdate user={user} showToast={showToast} />;
      case 'orders':
        return <Orders user={user} showToast={showToast} />;
      case 'production':
        return <Production user={user} showToast={showToast} />;
      case 'attendance':
        return <Attendance user={user} showToast={showToast} />;
      case 'finance':
        return <Finance user={user} showToast={showToast} />;
      case 'reports':
        return <Reports user={user} showToast={showToast} />;
      default:
        return <Dashboard user={user} showToast={showToast} />;
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar with mobile backdrop functionality */}
      <Sidebar 
        user={user} 
        activeView={activeView} 
        setActiveView={setActiveView} 
        allowedViews={allowedViews}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col md:ml-64 transition-all duration-300">
        <header className="flex justify-between items-center px-4 py-4 md:px-8 border-b border-borderColor bg-[#0d0e12]/80 backdrop-blur-md sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden p-2 rounded-lg bg-white/5 border border-borderColor text-white active:scale-95 transition-all"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-outfit font-bold text-lg md:text-2xl text-white capitalize">
                {activeView.replace('-', ' ')}
              </h1>
              <p className="text-xs md:text-sm text-textMuted hidden sm:block">
                {activeView === 'dashboard' && 'Real-time statistics and stock alerts'}
                {activeView === 'inventory' && 'Manage bakery raw materials and packaging'}
                {activeView === 'daily-update' && 'Record daily ingredient usage and additions'}
                {activeView === 'orders' && 'Manage customer bookings and calendar schedule'}
                {activeView === 'production' && 'Aggregated kitchen recipes and order checklists'}
                {activeView === 'attendance' && 'Record daily registry and view reports'}
                {activeView === 'finance' && 'Analyze revenues, outstanding receivables, and net profit'}
                {activeView === 'reports' && 'Analyze historical consumption logs and trend graphs'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={logout} 
              className="btn btn-secondary border border-red-500/10 hover:bg-red-500/10 hover:text-red-400 !px-3 !py-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <div className="flex items-center gap-2 bg-white/5 border border-borderColor px-2.5 py-1 rounded-full">
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-pink-500 to-amber-500 flex items-center justify-center font-bold text-xs text-white shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col text-left text-xs">
                <span className="font-semibold text-white leading-tight truncate max-w-[70px] sm:max-w-none">{user.name}</span>
                <span className="text-[9px] text-pink-400 font-medium leading-none capitalize">{user.role}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          {renderActiveView()}
        </main>
      </div>

      {/* Global Toast Alerts */}
      <ToastContainer toasts={toasts} setToasts={setToasts} />
    </div>
  );
}

function ToastContainer({ toasts, setToasts }) {
  return (
    <div className="fixed bottom-8 right-8 z-[10000000] flex flex-col gap-3 pointer-events-none">
      {toasts.map(t => (
        <div 
          key={t.id}
          className={`flex items-center gap-3 p-4 rounded-lg shadow-xl border border-borderColor bg-[#161821]/90 backdrop-blur-md min-w-[280px] pointer-events-auto animate-slide-in border-l-4 ${
            t.type === 'success' ? 'border-l-successGreen' : 
            t.type === 'danger' ? 'border-l-dangerRed' : 'border-l-accentGold'
          }`}
        >
          {t.type === 'success' && <CheckCircle className="w-5 h-5 text-successGreen" />}
          {t.type === 'danger' && <XCircle className="w-5 h-5 text-dangerRed" />}
          {t.type === 'warning' && <AlertCircle className="w-5 h-5 text-accentGold" />}
          <span className="text-sm font-medium text-white">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
