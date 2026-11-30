import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  LogOut,
  ChevronLeft,
  CheckCircle2,
  Edit3,
  Check,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import { Logo } from '../components/ui/Logo.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import { WelcomeEmailCard } from '../components/auth/WelcomeEmailCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getUserInitials } from '../lib/authStore.js';
import { sendWelcomeEmail } from '../lib/welcomeEmail.js';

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
  const [welcomeEmail, setWelcomeEmail] = useState(null);
  const [isResending, setIsResending] = useState(false);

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
      setEditMsg('Profile updated successfully');
      setTimeout(() => {
        setIsEditing(false);
        setEditMsg(null);
      }, 1000);
    }
  };

  const handleSubmit = async (e) => {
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
        const mailRes = await sendWelcomeEmail({
          name: res.user.name,
          email: res.user.email,
          role: res.user.role,
        });
        setWelcomeEmail(mailRes.record);
        setIsSubmitting(false);
      }
    }
  };

  const handleResendWelcome = async () => {
    if (!welcomeEmail) return;
    setIsResending(true);
    const mailRes = await sendWelcomeEmail({
      name: welcomeEmail.recipientName,
      email: welcomeEmail.to,
      role: welcomeEmail.role,
      confirmationCode: welcomeEmail.confirmationCode,
    });
    setWelcomeEmail(mailRes.record);
    setIsResending(false);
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

  // Show Welcome / Confirmation Email screen immediately after new account signup
  if (welcomeEmail) {
    return (
      <div className="max-w-lg mx-auto py-8 space-y-6 animate-fade-up">
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <Logo size="lg" showWordmark={true} />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Account Created · Welcome Confirmation
          </p>
        </div>

        <Card hoverable={false} className="p-6 sm:p-7">
          <WelcomeEmailCard
            emailRecord={welcomeEmail}
            onConfirm={() => {
              setWelcomeEmail(null);
              navigate('/');
            }}
            onResend={handleResendWelcome}
            isResending={isResending}
          />
        </Card>
      </div>
    );
  }

  if (isAuthenticated && user) {
    const initials = getUserInitials(user.name);

    return (
      <div className="max-w-3xl mx-auto space-y-6 py-4 animate-fade-up">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#A3ADC2] hover:text-[#6C9CF5] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        <Card hoverable={false} className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#080B12] border border-[#3C7BEA]/40 flex items-center justify-center font-mono font-semibold text-xl text-[#6C9CF5] shadow-[0_0_20px_rgba(21,88,201,0.22)] shrink-0">
                {initials}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif text-2xl text-[#F2F5FB]">
                    {user.name}
                  </h2>
                  <span className="w-2 h-2 rounded-full bg-[#d4ff24]" />
                </div>
                <p className="text-xs text-[#A3ADC2] font-mono">{user.email}</p>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-[#1558c9]/20 text-[#6C9CF5] border border-[#3C7BEA]/30">
                    {user.plan || 'Pro Terminal'}
                  </span>
                  <span className="text-xs text-[#A3ADC2]">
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
                className="px-3.5 py-2 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
                <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
              </button>

              <button
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-[#FF5C70]/12 hover:bg-[#FF5C70]/20 border border-[#FF5C70]/30 text-[#FF5C70] text-xs font-medium flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {isEditing && (
            <form onSubmit={handleSaveProfile} className="p-5 rounded-xl glass-2 border border-[#3C7BEA]/35 space-y-4 animate-fade-up">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <span className="text-xs font-semibold text-[#F2F5FB] flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
                  Modify Profile Credentials
                </span>
                {editMsg && (
                  <span className="text-xs text-[#d4ff24] flex items-center gap-1 font-mono">
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    {editMsg}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#A3ADC2]">Trader Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#A3ADC2]">Persona Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                  >
                    <option value="Lead Quantitative Strategist" className="bg-[#080B12] text-[#F2F5FB]">Lead Quantitative Strategist</option>
                    <option value="Active Equity Trader" className="bg-[#080B12] text-[#F2F5FB]">Active Equity Trader</option>
                    <option value="Fundamental Analyst" className="bg-[#080B12] text-[#F2F5FB]">Fundamental Analyst</option>
                    <option value="Academic Researcher" className="bg-[#080B12] text-[#F2F5FB]">Academic Researcher</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#A3ADC2]">Terminal Plan Tier</label>
                  <select
                    value={editPlan}
                    onChange={(e) => setEditPlan(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                  >
                    <option value="Pro Terminal" className="bg-[#080B12] text-[#F2F5FB]">Pro Terminal</option>
                    <option value="Institutional Alpha" className="bg-[#080B12] text-[#F2F5FB]">Institutional Alpha</option>
                    <option value="Academic Sandbox" className="bg-[#080B12] text-[#F2F5FB]">Academic Sandbox</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] text-xs font-semibold transition-all shadow-[0_2px_10px_rgba(212,255,36,0.22)]"
                >
                  Save Updates
                </button>
              </div>
            </form>
          )}

          {/* Account Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
              <span className="text-[10px] text-[#6B7690] uppercase font-mono tracking-wider block">Session Security</span>
              <div className="text-sm font-semibold text-[#F2F5FB] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#d4ff24]" strokeWidth={1.5} />
                <span>Active &amp; Secured</span>
              </div>
              <span className="text-[10px] text-[#A3ADC2] block">Encrypted local persistence</span>
            </div>

            <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
              <span className="text-[10px] text-[#6B7690] uppercase font-mono tracking-wider block">Member ID</span>
              <div className="font-mono text-xs text-[#F2F5FB] truncate">
                {user.id}
              </div>
              <span className="text-[10px] text-[#A3ADC2] block">Joined {user.joinedAt || '2026'}</span>
            </div>

            <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
              <span className="text-[10px] text-[#6B7690] uppercase font-mono tracking-wider block">Execution Access</span>
              <div className="text-sm font-semibold text-[#6C9CF5]">
                Institutional Sandbox
              </div>
              <span className="text-[10px] text-[#A3ADC2] block">Paper Trading Active</span>
            </div>
          </div>

          {/* Persona Switcher Section */}
          <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#F2F5FB] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F5B84B]" strokeWidth={1.5} />
                Switch Demonstration Profile
              </span>
              <span className="text-[10px] text-[#A3ADC2] font-mono">1-Click instant switch</span>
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
                        ? 'bg-[#1558c9]/20 border-[#3C7BEA]/40 text-[#F2F5FB] cursor-default'
                        : 'glass-1 hover:border-[#3C7BEA]/35 text-[#A3ADC2] hover:text-[#F2F5FB]'
                    }`}
                  >
                    <div className="font-medium text-xs truncate">{demo.name}</div>
                    <div className="text-[10px] text-[#6B7690] truncate">{demo.role}</div>
                    {isCurrent && (
                      <span className="mt-1 inline-block text-[9px] font-mono text-[#d4ff24]">
                        ● Active Profile
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-between items-center flex-wrap gap-3">
            <DataTag type="simulated" label="Simulated client authentication" />
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs flex items-center gap-2 transition-all shadow-[0_2px_14px_rgba(212,255,36,0.22)]"
            >
              <span>Go to Market Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto py-10 space-y-6 animate-fade-up">
      <div className="text-center space-y-2">
        <div className="flex justify-center mb-1">
          <Logo size="lg" showWordmark={true} />
        </div>
        <p className="text-xs text-[#A3ADC2]">
          Investment Decision Support &amp; Quantitative Terminal
        </p>
      </div>

      <Card hoverable={false} className="p-6 sm:p-7 space-y-5">
        <div className="flex items-center p-1 rounded-xl bg-white/[0.035] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === 'signin'
                ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === 'signup'
                ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="p-3.5 rounded-xl glass-2 border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#F2F5FB] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#F5B84B]" strokeWidth={1.5} />
              Fast 1-Click Demo Profiles
            </span>
            <span className="text-[10px] text-[#A3ADC2] font-mono">No password</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {demoUsers.slice(0, 2).map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => handleQuickDemo(demo.email)}
                disabled={isSubmitting}
                className="p-2.5 rounded-xl glass-1 hover:border-[#3C7BEA]/45 text-left transition-all group flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-[#1558c9]/20 border border-[#3C7BEA]/35 flex items-center justify-center font-mono text-[11px] font-semibold text-[#6C9CF5] shrink-0">
                  {getUserInitials(demo.name)}
                </div>
                <div className="truncate flex-1 min-w-0">
                  <span className="text-xs font-medium text-[#F2F5FB] group-hover:text-[#6C9CF5] block truncate transition-colors">
                    {demo.name}
                  </span>
                  <span className="text-[10px] text-[#A3ADC2] truncate block">
                    {demo.role.split(' ')[0]}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-white/[0.08]" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690]">
            {tab === 'signin' ? 'Or Sign In with Email' : 'Or Register New Account'}
          </span>
          <div className="flex-1 h-px bg-white/[0.08]" />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FF5C70]/12 border border-[#FF5C70]/25 text-[#FF5C70] text-xs flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF5C70] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-[#d4ff24]/12 border border-[#d4ff24]/25 text-[#d4ff24] text-xs flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff24] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Full Name <span className="text-[#FF5C70]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Iyer"
                  required
                  className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A3ADC2]">
              Email Address <span className="text-[#FF5C70]">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                required
                className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Password <span className="text-[#FF5C70]">*</span>
              </label>
              {tab === 'signin' && (
                <span className="text-[10px] text-[#A3ADC2] font-mono">
                  Demo: password123
                </span>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-10 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
              </button>
            </div>
          </div>

          {tab === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Trading Specialty Persona
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
              >
                <option value="Lead Quantitative Strategist" className="bg-[#080B12] text-[#F2F5FB]">Lead Quantitative Strategist</option>
                <option value="Active Equity Trader" className="bg-[#080B12] text-[#F2F5FB]">Active Equity Trader</option>
                <option value="Fundamental Analyst" className="bg-[#080B12] text-[#F2F5FB]">Fundamental Analyst</option>
                <option value="Academic Researcher" className="bg-[#080B12] text-[#F2F5FB]">Academic Researcher</option>
              </select>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <span>{tab === 'signin' ? 'Sign In to Terminal' : 'Create Investra Account'}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          </div>
        </form>

        <div className="pt-2 flex justify-center">
          <DataTag type="simulated" label="Simulated client authentication · Encrypted local persistence" />
        </div>
      </Card>
    </div>
  );
}

export default AuthPage;
