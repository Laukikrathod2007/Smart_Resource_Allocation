import React from 'react';
import { LockKeyhole, Mail, ShieldCheck } from 'lucide-react';

const AuthPage = ({ email, password, setEmail, setPassword, onLogin, loading, error }) => {
  return (
    <div className="min-h-screen bg-[#070b1f] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <img src="/smartresource-logo.svg" alt="Smart Resource" className="h-10 w-10 rounded-lg" />
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Secure Sign In</h1>
            <p className="text-slate-400 text-sm">Access Smart Resource NGO Coordination Console</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-2 text-center text-xs text-slate-300">Viewer</div>
          <div className="rounded-lg border border-blue-500/50 bg-blue-500/10 p-2 text-center text-xs text-blue-300">NGO Coordinator</div>
          <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-2 text-center text-xs text-slate-300">Admin</div>
        </div>

        {error && <p className="mb-4 text-sm text-rose-700 bg-rose-100 border border-rose-200 px-3 py-2 rounded-lg">{error}</p>}

        <div className="space-y-4">
          <div className="relative">
            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full h-11 rounded-xl border border-slate-700 bg-slate-800/80 text-slate-100 pl-10 pr-3 outline-none"
            />
          </div>
          <div className="relative">
            <LockKeyhole size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full h-11 rounded-xl border border-slate-700 bg-slate-800/80 text-slate-100 pl-10 pr-3 outline-none"
            />
          </div>
          <button
            onClick={onLogin}
            disabled={loading}
            className="w-full h-11 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-500 transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-400 flex items-center gap-1.5">
          <ShieldCheck size={12} className="text-emerald-400" />
          Demo admin access: <span className="font-semibold text-slate-200">admin@smartresource.local</span> / <span className="font-semibold text-slate-200">Admin@12345</span>
        </p>
      </div>
    </div>
  );
};

export default AuthPage;
