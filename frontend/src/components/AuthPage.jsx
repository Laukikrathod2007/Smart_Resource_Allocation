import React from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';

const AuthPage = ({
  email,
  password,
  setEmail,
  setPassword,
  onLogin,
  onGoogleLogin,
  onBackToLanding,
  loading,
  error,
}) => {
  const submit = (e) => {
    e.preventDefault();
    onLogin();
  };

  const fillDemoCredentials = () => {
    setEmail('coordinator@demo.local');
    setPassword('Demo-Pass-123');
  };

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-[#14171a] flex flex-col">
      <header className="max-w-[1160px] w-full mx-auto px-6 h-16 flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight text-[#14171a] flex items-center gap-2.5">
          <img
            src="/assets/aistudio/Minimalist_Network_Hub_Logo_83395cd6.png"
            alt="Smart Resource"
            className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
          />
          Smart Resource
        </span>
        {onBackToLanding && (
          <button type="button" onClick={onBackToLanding} className="btn-outline h-9 px-3.5 text-xs">
            <ArrowLeft size={14} />
            Back to overview
          </button>
        )}
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900">Sign in to Console</h1>
            <p className="text-sm text-zinc-600 mt-1">NGO coordination and resource allocation workspace</p>
          </div>

          {error && (
            <p role="alert" className="mb-5 text-sm text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-lg">
              {error}
            </p>
          )}

          {onGoogleLogin && (
            <div className="mb-5">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={loading}
                className="w-full h-11 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Sign in with Google
              </button>

              <div className="relative my-5 flex items-center">
                <div className="flex-1 border-t border-zinc-200" />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  or coordinator credentials
                </span>
                <div className="flex-1 border-t border-zinc-200" />
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinator@demo.local"
                  className="w-full h-11 rounded-lg border border-zinc-200 bg-white text-zinc-900 pl-10 pr-3.5 text-sm outline-none focus:border-zinc-900 transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <LockKeyhole size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  id="auth-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 rounded-lg border border-zinc-200 bg-white text-zinc-900 pl-10 pr-3.5 text-sm outline-none focus:border-zinc-900 transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-accent w-full h-11 text-sm mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <ArrowRight size={15} />}
            </button>

            <button
              type="button"
              onClick={fillDemoCredentials}
              className="btn-outline w-full h-10 text-xs"
            >
              Use demo coordinator credentials
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-zinc-200 text-xs text-zinc-500 flex items-start gap-2">
            <ShieldCheck size={14} className="text-emerald-600 shrink-0 mt-0.5" />
            <span>Verified Google accounts and coordinator credentials sync with Firestore persistence.</span>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AuthPage;
