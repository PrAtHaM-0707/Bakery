import React, { useState } from 'react';
import { Cake, LogIn, Lock, User } from 'lucide-react';

export default function Login({ onLogin, showToast }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) return;

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Invalid credentials');
      
      onLogin(data.token, data.employee);
    } catch (err) {
      console.error('[LOGIN-ERR]', err.message);
      showToast(err.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 w-full h-full bg-radial-gradient flex items-center justify-center p-6 z-[99999] bg-[#0d0e12] overflow-hidden">
      {/* Background decoration blur items */}
      <div className="absolute top-[20%] left-[10%] w-[300px] h-[300px] bg-pink-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[10%] w-[350px] h-[350px] bg-amber-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="glass-panel w-full max-w-[420px] p-8 rounded-2xl shadow-2xl relative z-10 border border-white/5 bg-slate-900/40">
        <div className="flex items-center justify-center gap-3.5 mb-8">
          <div className="w-12 h-12 bg-gradient-to-tr from-pink-500 to-amber-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-pink-500/20">
            <Cake className="w-6 h-6" />
          </div>
          <div className="text-left">
            <span className="font-outfit font-extrabold text-xl block text-white tracking-wide">Gifted Delights</span>
            <span className="text-xs text-pink-500 uppercase tracking-widest block font-medium">Bakery login</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5 text-left">
            <label className="text-xs font-semibold text-gray-400" htmlFor="username">Username</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input 
                type="text" 
                id="username"
                className="form-control !pl-10" 
                placeholder="Enter username" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                required 
                autoComplete="username"
              />
            </div>
          </div>

          <div className="space-y-1.5 text-left">
            <label className="text-xs font-semibold text-gray-400" htmlFor="password">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input 
                type="password" 
                id="password"
                className="form-control !pl-10" 
                placeholder="Enter password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                required 
                autoComplete="current-password"
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="btn btn-primary w-full py-2.5 mt-2 flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
