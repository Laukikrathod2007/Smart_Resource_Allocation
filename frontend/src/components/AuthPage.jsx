import React from 'react';
import { LockKeyhole, Mail, ShieldCheck } from 'lucide-react';

const AuthPage = ({ email, password, setEmail, setPassword, onLogin, loading, error }) => {
  const submit = (e) => {
    e.preventDefault();
    onLogin();
  };

  return (
    <div className="min-h-screen bg-[#070b1f] text-slate-100 flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <img src="/smartresource-logo.svg" alt="Smart Resource" className="h-10 w-10 rounded-lg" />
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Sign In</h1>
            <p className="text-slate-400 text-sm">Smart Resource NGO Coordination Console</p>
          </div>
        </div>

        {error && <p role="alert" className="mb-4 text-sm text-rose-700 bg-rose-100 border border-rose-200 px-3 py-2 rounded-lg">{error}</p>}

        <div className="space-y-4">
          <label className="relative block">
            <span className="sr-only">Email</span>
            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full h-11 rounded-xl border border-slate-700 bg-slate-800/80 text-slate-100 pl-10 pr-3 outline-none"
            />
          </label>
          <label className="relative block">
            <span className="sr-only">Password</span>
            <LockKeyhole size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full h-11 rounded-xl border border-slate-700 bg-slate-800/80 text-slate-100 pl-10 pr-3 outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-500 transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-400 flex items-center gap-1.5">
          <ShieldCheck size={12} className="text-emerald-400" />
          Accounts are created by an admin. Roles: Viewer, Coordinator, Admin.
        </p>
      </form>
    </div>
  );
};

export default AuthPage;
