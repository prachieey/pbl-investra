import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  Zap,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  LogOut,
  ChevronLeft,
  Key,
  CheckCircle2,
  Edit3,
  Check,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getUserInitials } from '../lib/authStore.js';

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    isAuthenticated,
    login,
    signup,
    logout,
    quickLogin,
    updateProfile,
    demoUsers,
  } = useAuth();

  // Determine initial tab from route: /signup or /register -> 'signup', else 'signin'
  const isSignupRoute = location.pathname.includes('signup') || location.pathname.includes('register');
  const [tab, setTab] = useState(isSignupRoute ? 'signup' : 'signin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Active Equity Trader');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Profile Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editRole, setEditRole] = useState(user?.role || 'Active Equity Trader');
  const [editPlan, setEditPlan] = useState(user?.plan || 'Pro Terminal');
  const [editMsg, setEditMsg] = useState(null);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!editName.trim()) return;
    const res = updateProfile({
      name: editName.trim(),
      role: editRole,
      plan: editPlan,
    });
    if (res.ok) {
      setEditMsg('Profile updated successfully!');
      setTimeout(() => {
        setIsEditing(false);
        setEditMsg(null);
      }, 1000);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    if (tab === 'signin') {
      const res = login({ email, password });
      if (!res.ok) {
        setError(res.error);
        setIsSubmitting(false);
      } else {
        setSuccessMsg(`Welcome back, ${res.user.name}!`);
        setTimeout(() => {
          setIsSubmitting(false);
          navigate('/');
        }, 600);
      }
    } else {
      const res = signup({ name, email, password, role });
      if (!res.ok) {
        setError(res.error);
        setIsSubmitting(false);
      } else {
        setSuccessMsg(`Account created! Welcome, ${res.user.name}.`);
        setTimeout(() => {
          setIsSubmitting(false);
          navigate('/');
        }, 600);
      }
    }
  };

  const handleQuickDemo = (demoEmail) => {
    setError(null);
    setIsSubmitting(true);
    const res = quickLogin(demoEmail);
    if (res.ok) {
      setSuccessMsg(`Signed in as ${res.user.name}!`);
      setTimeout(() => {
        setIsSubmitting(false);
        navigate('/');
      }, 500);
    } else {
      setError(res.error);
      setIsSubmitting(false);
    }
  };

  // If already authenticated, show Account Management overview
  if (isAuthenticated && user) {
    const initials = getUserInitials(user.name);

    return (
      <div className="max-w-2xl mx-auto space-y-6 py-4 animate-fade-up">
        {/* Breadcrumb */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        {/* Profile Card */}
        <Card hoverable={false} className="p-6 sm:p-8 border-white/10 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-bold font-mono text-xl text-white shadow-lg shrink-0">
                {initials}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold font-heading text-white">
                    {user.name}
                  </h2>
                  <span className="w-2 h-2 rounded-full bg-[#00F5A0] shadow-[0_0_8px_#00F5A0]" />
                </div>
                <p className="text-xs text-slate-400 font-mono">{user.email}</p>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00F2FE]/15 text-[#00F2FE] border border-[#00F2FE]/30">
                    {user.plan || 'Pro Terminal'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {user.role}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => {
                  setEditName(user.name);
                  setEditRole(user.role || 'Active Equity Trader');
                  setEditPlan(user.plan || 'Pro Terminal');
                  setIsEditing(!isEditing);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#00F2FE]" />
                <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
              </button>

              <button
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-[#FF3366]/15 hover:bg-[#FF3366]/25 border border-[#FF3366]/30 text-[#FF3366] text-xs font-bold flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Inline Profile Editing Form */}
          {isEditing && (
            <form onSubmit={handleSaveProfile} className="p-4 rounded-xl bg-[#0B0C10] border border-[#00F2FE]/30 space-y-4 animate-fade-up">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-[#00F2FE]" />
                  Modify Profile Credentials
                </span>
                {editMsg && (
                  <span className="text-xs font-bold text-[#00F5A0] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    {editMsg}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Trader Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/15 text-white text-xs focus:outline-none focus:border-white/40"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Persona Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/15 text-white text-xs focus:outline-none focus:border-white/40"
                  >
                    <option value="Lead Quantitative Strategist">Lead Quantitative Strategist</option>
                    <option value="Active Equity Trader">Active Equity Trader</option>
                    <option value="Fundamental Analyst">Fundamental Analyst</option>
                    <option value="Academic Researcher">Academic Researcher</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Terminal Plan Tier</label>
                  <select
                    value={editPlan}
                    onChange={(e) => setEditPlan(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/15 text-white text-xs focus:outline-none focus:border-white/40"
                  >
                    <option value="Pro Terminal">Pro Terminal</option>
                    <option value="Institutional Alpha">Institutional Alpha</option>
                    <option value="Academic Sandbox">Academic Sandbox</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#00F2FE] hover:bg-[#00F2FE]/80 text-black text-xs font-bold transition-all shadow-[0_0_12px_rgba(0,242,254,0.35)]"
                >
                  Save Updates
                </button>
              </div>
            </form>
          )}

          {/* Account Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Session Security</span>
              <div className="text-sm font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />
                <span>Active & Secured</span>
              </div>
              <span className="text-[10px] text-slate-500 block">Encrypted local persistence</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Member ID</span>
              <div className="font-mono text-xs font-bold text-slate-200 truncate">
                {user.id}
              </div>
              <span className="text-[10px] text-slate-500 block">Joined {user.joinedAt || '2026'}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Execution Access</span>
              <div className="text-sm font-bold text-[#00F2FE]">
                Institutional Sandbox
              </div>
              <span className="text-[10px] text-slate-500 block">Paper Trading Ready</span>
            </div>
          </div>

          {/* Persona Switcher Section */}
          <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#00F2FE]" />
                Switch Demonstration Profile
              </span>
              <span className="text-[10px] text-slate-400 font-mono">1-Click instant switch</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {demoUsers.map((demo) => {
                const isCurrent = demo.email.toLowerCase() === user.email.toLowerCase();
                return (
                  <button
                    key={demo.id}
                    onClick={() => handleQuickDemo(demo.email)}
                    disabled={isCurrent}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isCurrent
                        ? 'bg-white/10 border-white/30 text-white cursor-default'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="font-bold text-xs truncate">{demo.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{demo.role}</div>
                    {isCurrent && (
                      <span className="mt-1 inline-block text-[9px] font-bold text-[#00F5A0]">
                        Active Profile
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Link to Dashboard */}
          <div className="pt-2 flex justify-end">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-black font-extrabold text-xs shadow-[0_2px_14px_rgba(255,255,255,0.35)] flex items-center gap-2 transition-all scale-[1.01]"
            >
              <span>Go to Market Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  // When Logged Out: Full Dedicated Terminal Sign In / Registration Form
  return (
    <div className="max-w-md mx-auto py-8 space-y-6 animate-fade-up">
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.3)] mb-1">
          <Zap className="w-6 h-6 fill-current" />
        </div>
        <div className="flex items-center justify-center gap-2">
          <h2 className="text-2xl font-extrabold font-heading text-white tracking-wide">
            INVESTRA
          </h2>
          <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            AI
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Professional Financial Intelligence &amp; Quantitative Terminal
        </p>
      </div>

      {/* Main Terminal Card */}
      <Card hoverable={false} className="p-6 sm:p-7 bg-gradient-to-b from-[#0C1A15] via-[#091511] to-[#07100D] border-emerald-500/30 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(16,185,129,0.12)]">
        {/* Segmented Fintech Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#07100D] border border-emerald-500/20 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === 'signin'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_2px_12px_rgba(16,185,129,0.35)] scale-[1.01]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === 'signup'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_2px_12px_rgba(16,185,129,0.35)] scale-[1.01]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* 1-Click Fast Demo Logins */}
        <div className="p-3.5 rounded-xl bg-[#07100D]/80 border border-emerald-500/20 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Fast 1-Click Demo Logins
            </span>
            <span className="text-[10px] text-emerald-400/80 font-mono">1-Click Access</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {demoUsers.slice(0, 2).map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => handleQuickDemo(demo.email)}
                disabled={isSubmitting}
                className="p-2.5 rounded-xl bg-[#0C1A15] hover:bg-[#112420] border border-emerald-500/20 hover:border-emerald-400/50 text-left transition-all group flex items-center gap-2.5 shadow-sm hover:shadow-[0_0_15px_rgba(16,185,129,0.15)]"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center font-bold font-mono text-[11px] text-emerald-300 shrink-0 group-hover:scale-105 transition-transform">
                  {getUserInitials(demo.name)}
                </div>
                <div className="truncate flex-1 min-w-0">
                  <span className="text-xs font-bold text-slate-100 group-hover:text-emerald-400 block truncate transition-colors">
                    {demo.name}
                  </span>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {demo.role.split(' ')[0]} Persona
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-emerald-500/20" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            {tab === 'signin' ? 'Or enter email & password' : 'Or register new account'}
          </span>
          <div className="flex-1 h-px bg-emerald-500/20" />
        </div>

        {/* Feedback Banners */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">
                Full Name <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Iyer"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">
              Email Address <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200">
                Password <span className="text-rose-400">*</span>
              </label>
              {tab === 'signin' && (
                <span className="text-[10px] text-emerald-400/80 font-mono">
                  Demo password: password123
                </span>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {tab === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">
                Trading Specialty Persona
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-slate-200 text-xs focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
              >
                <option value="Lead Quantitative Strategist">Lead Quantitative Strategist</option>
                <option value="Active Equity Trader">Active Equity Trader</option>
                <option value="Fundamental Analyst">Fundamental Analyst</option>
                <option value="Academic Researcher">Academic Researcher</option>
              </select>
            </div>
          )}

          {/* Submit CTA */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-extrabold text-xs tracking-wide shadow-[0_4px_20px_rgba(16,185,129,0.35)] hover:shadow-[0_6px_28px_rgba(16,185,129,0.5)] flex items-center justify-center gap-2 transition-all scale-[1.01] active:scale-[0.99] disabled:opacity-50"
            >
              <span>{tab === 'signin' ? 'Sign In to Terminal' : 'Create Investra Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Credentials Reminder Box */}
        <div className="p-3 rounded-xl bg-[#07100D]/80 border border-emerald-500/20 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Key className="w-3.5 h-3.5 text-emerald-400" />
            Default Demo Accounts
          </div>
          <p className="text-[10px] text-slate-400 leading-tight">
            • <code className="text-emerald-300 font-mono">alex.quant@investra.ai</code> / <code className="text-slate-300 font-mono">password123</code><br />
            • <code className="text-emerald-300 font-mono">priya.investor@investra.ai</code> / <code className="text-slate-300 font-mono">password123</code>
          </p>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-emerald-500/15 flex items-center justify-center gap-1.5 text-[10px] text-slate-400 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Simulated client authentication • Zero live funds</span>
        </div>
      </Card>
    </div>
  );
}

export default AuthPage;
