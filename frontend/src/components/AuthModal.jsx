import React, { useState } from 'react';
import {
  X, User, Sparkles, LogOut, Heart, Eye,
  Bookmark, ShieldCheck, Cpu, KeyRound, Mail, AlertCircle, ArrowRight, Layers
} from 'lucide-react';
import { api, setAuthToken } from '../services/api';

const AVATARS = ['🎬', '🍿', '🚀', '🎭', '👑', '🕵️', '⚡', '☕'];

export default function AuthModal({
  isOpen,
  onClose,
  user,
  onLoginSuccess,
  onLogout,
  onOpenMCQ,
  stats = {},
  modelTelemetry = null,
}) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('🎬');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setUsername('');
    setEmail('');
    setPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register(username, email, password, avatar);
        if (res.success) {
          setAuthToken(res.token);
          onLoginSuccess(res.user);
          onClose();
        } else {
          setError(res.error || 'Registration failed');
        }
      } else {
        const res = await api.login(username, password);
        if (res.success) {
          setAuthToken(res.token);
          onLoginSuccess(res.user);
          onClose();
        } else {
          setError(res.error || 'Invalid credentials');
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication error. Please check your network.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    onLoginSuccess({
      id: 9999,
      username: 'Guest',
      email: 'guest@cinematch.ai',
      avatar: '🎬',
      isGuest: true,
      role: 'guest',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative w-full max-w-md bg-white/95 backdrop-blur-2xl rounded-[28px] border border-white shadow-[0_36px_90px_-24px_rgba(11,18,32,0.3)] overflow-hidden p-6 sm:p-8">

        <div className="absolute -top-20 -right-20 w-44 h-44 bg-[#38bdf8]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-[#2dd4bf]/20 rounded-full blur-3xl pointer-events-none" />

        <button
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-[#0b1220] text-[#475569] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {user && user.isLoggedIn ? (
          <div className="relative z-10">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] flex items-center justify-center text-3xl shadow-lg shadow-blue-500/25">
                {user.avatar || '🍿'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-[#0b1220]">{user.username || user.name}</h2>
                  <span className="bg-[#ccfbf1] text-[#0f766e] text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {user.isGuest ? 'Guest' : 'Verified'}
                  </span>
                </div>
                <p className="text-xs text-[#64748b] mt-0.5 font-medium">{user.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-6">
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 text-center">
                <Bookmark className="w-4 h-4 text-[#4f46e5] mx-auto mb-1" />
                <p className="font-display text-base font-bold text-[#0b1220]">{stats.watchlistCount || 0}</p>
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Saved</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 text-center">
                <Eye className="w-4 h-4 text-[#2563eb] mx-auto mb-1" />
                <p className="font-display text-base font-bold text-[#0b1220]">{stats.watchedCount || 0}</p>
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Watched</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 text-center">
                <Heart className="w-4 h-4 text-[#0d9488] mx-auto mb-1" />
                <p className="font-display text-base font-bold text-[#0b1220]">{stats.likedCount || 0}</p>
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Liked</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#eff6ff] to-[#f0fdfa] border border-[#bfdbfe] mb-6 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0b1220] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#2563eb]" />
                  AI Taste Engine
                </span>
                <span className="text-[10px] text-[#0f766e] font-mono font-bold bg-[#ccfbf1] px-2 py-0.5 rounded-full">
                  {modelTelemetry?.model_version || 'Active'}
                </span>
              </div>
              <p className="text-xs text-[#334155] leading-relaxed font-medium">
                {modelTelemetry?.taste_summary || 'Model continuously calibrated to your viewing choices.'}
              </p>
              <div className="pt-2 border-t border-blue-200/60 flex items-center justify-between text-[11px] text-[#475569]">
                <span className="flex items-center gap-1 text-[#2563eb] font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  Hybrid Recommendation
                </span>
                <span className="text-[#0b1220] font-mono font-bold">TF-IDF + ML32M</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => { onClose(); onOpenMCQ(); }}
                className="btn-cobalt w-full py-3 px-4 rounded-full text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Retune AI Taste Quiz
              </button>

              <button
                onClick={() => { setAuthToken(null); onLogout(); onClose(); }}
                className="w-full py-2.5 px-4 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[#334155] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#475569]" />
                Log Out
              </button>
            </div>
          </div>
        ) : (
          <div className="relative z-10">
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] flex items-center justify-center mx-auto mb-3 shadow-lg shadow-blue-500/25">
                <Layers className="w-6 h-6 text-white" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0b1220] tracking-[-0.03em]">
                {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
              </h2>
              <p className="text-xs text-[#64748b] mt-1 max-w-xs mx-auto font-medium">
                {mode === 'login'
                  ? 'Sign in to sync your watchlist, ratings, reviews & episode progress.'
                  : 'Save everything permanently in PostgreSQL across all devices.'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-full border border-slate-200/80 mb-5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  mode === 'login' ? 'bg-[#0b1220] text-white shadow-sm' : 'text-[#64748b] hover:text-[#0b1220]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  mode === 'register' ? 'bg-[#0b1220] text-white shadow-sm' : 'text-[#64748b] hover:text-[#0b1220]'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="p-3 mb-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900 font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Choose Avatar
                  </label>
                  <div className="flex items-center justify-between gap-1 p-1.5 bg-slate-50 rounded-2xl border border-slate-200">
                    {AVATARS.map((av) => (
                      <button
                        key={av}
                        type="button"
                        onClick={() => setAvatar(av)}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-base transition-all cursor-pointer ${
                          avatar === av ? 'bg-[#2563eb] scale-110 shadow-md' : 'hover:bg-white'
                        }`}
                      >
                        {av}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-username" className="block text-[11px] font-bold text-[#334155] mb-1">
                  {mode === 'login' ? 'Username or Email' : 'Username'}
                </label>
                <div className="relative">
                  <input
                    id="auth-username"
                    name="username"
                    autoComplete="username"
                    type="text"
                    required
                    placeholder={mode === 'login' ? 'alex or alex@cinematch.ai' : 'alex_cinephile'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                  <User className="w-3.5 h-3.5 text-[#94a3b8] absolute right-3.5 top-3" />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-email" className="block text-[11px] font-bold text-[#334155] mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      id="auth-email"
                      name="email"
                      autoComplete="email"
                      type="email"
                      required
                      placeholder="alex@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                    />
                    <Mail className="w-3.5 h-3.5 text-[#94a3b8] absolute right-3.5 top-3" />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-[11px] font-bold text-[#334155] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    name="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                  <KeyRound className="w-3.5 h-3.5 text-[#94a3b8] absolute right-3.5 top-3" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-cobalt w-full py-3 px-4 rounded-full text-white font-bold text-xs sm:text-sm transition-all cursor-pointer mt-2 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  className="text-xs text-[#64748b] hover:text-[#2563eb] font-semibold underline cursor-pointer"
                >
                  Continue as Guest Explorer
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
