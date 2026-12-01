import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
  Mail,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import Logo from '../components/ui/Logo.jsx';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { verifyEmail, resendVerificationEmail, isAuthenticated, user } = useAuth();

  const [verifyState, setVerifyState] = useState(() =>
    token
      ? { status: 'verifying', code: '', message: '', email: '' }
      : {
          status: 'error',
          code: 'MISSING_TOKEN',
          message: 'No verification token was provided in the URL.',
          email: '',
        }
  );

  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState({
    loading: false,
    message: '',
    isError: false,
    devUrl: '',
  });

  const inFlightVerificationRef = useRef({ token: '', promise: null });

  useEffect(() => {
    if (!token) {
      return;
    }

    let active = true;

    // Reuse the in-flight verification promise for the same token across React StrictMode
    // mount/unmount/remount cycles so the backend isn't called twice and the mounted UI
    // always receives the resolved verification result.
    let verificationPromise;
    if (
      inFlightVerificationRef.current.token === token &&
      inFlightVerificationRef.current.promise
    ) {
      verificationPromise = inFlightVerificationRef.current.promise;
    } else {
      verificationPromise = verifyEmail(token);
      inFlightVerificationRef.current = { token, promise: verificationPromise };
    }

    async function runVerification() {
      const res = await verificationPromise;
      if (!active) return;

      if (res.ok) {
        setVerifyState({
          status: 'verified',
          code: 'OK',
          message: res.message,
          email: res.user?.email || '',
        });
      } else {
        setVerifyState({
          status: 'error',
          code: res.code || 'INVALID_TOKEN',
          message: res.error || 'This verification link is invalid or expired.',
          email: res.email || '',
        });
        if (res.email) {
          setResendEmail(res.email);
        }
      }
    }

    void runVerification();
    return () => {
      active = false;
    };
  }, [token, verifyEmail]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (resendStatus.loading) return;

    const targetEmail = (resendEmail || verifyState.email || user?.email || '').trim();
    if (!targetEmail && !isAuthenticated) {
      setResendStatus({
        loading: false,
        message: 'Please enter your registered email address to request a new link.',
        isError: true,
        devUrl: '',
      });
      return;
    }

    setResendStatus({ loading: true, message: '', isError: false, devUrl: '' });
    const res = await resendVerificationEmail(targetEmail || undefined);

    if (!res.ok) {
      setResendStatus({
        loading: false,
        message: res.error || 'Failed to resend verification email.',
        isError: true,
        devUrl: '',
      });
      return;
    }

    let localDevPath = '';
    if (res.emailDelivery?.devVerificationUrl) {
      try {
        const u = new URL(res.emailDelivery.devVerificationUrl);
        localDevPath = `${u.pathname}${u.search}`;
      } catch {
        localDevPath = '';
      }
    }

    setResendStatus({
      loading: false,
      message: res.message,
      isError: false,
      devUrl: localDevPath,
    });
  };

  const isExpired = verifyState.code === 'EXPIRED_TOKEN';

  return (
    <div className="min-h-screen bg-investra-ambient text-[#F2F5FB] flex flex-col justify-between px-4 py-8 sm:px-6">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/">
          <Logo size="md" showWordmark={true} />
        </Link>
        <Link
          to={isAuthenticated ? '/profile' : '/login'}
          className="text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
        >
          {isAuthenticated ? 'Account Settings →' : 'Sign In →'}
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-10">
        <div className="glass-3 p-6 sm:p-8 rounded-2xl border border-[#3C7BEA]/35 space-y-6 animate-fade-up">
          {verifyState.status === 'verifying' && (
            <div className="py-8 text-center space-y-4">
              <Loader2
                className="w-9 h-9 text-[#6C9CF5] animate-spin mx-auto"
                strokeWidth={1.75}
              />
              <h1 className="font-serif text-2xl text-[#F2F5FB]">
                Verifying your email address...
              </h1>
              <p className="text-xs text-[#A3ADC2]">
                Validating your cryptographic verification token with Investra.
              </p>
            </div>
          )}

          {verifyState.status === 'verified' && (
            <div className="space-y-6 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#d4ff24]/15 border border-[#d4ff24]/35 flex items-center justify-center text-[#d4ff24]">
                <CheckCircle2 className="w-7 h-7" strokeWidth={1.75} />
              </div>

              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff24]">
                  Email Confirmed
                </span>
                <h1 className="font-serif text-3xl text-[#F2F5FB]">
                  Email Verified Successfully
                </h1>
                <p className="text-sm text-[#A3ADC2] leading-relaxed">{verifyState.message}</p>
              </div>

              <div className="pt-2 space-y-2.5">
                <Link
                  to={isAuthenticated ? '/' : '/login'}
                  className="w-full h-11 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <span>{isAuthenticated ? 'Go to Dashboard' : 'Sign In to Your Account'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </Link>
              </div>
            </div>
          )}

          {verifyState.status === 'error' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    isExpired
                      ? 'bg-[#F5B84B]/15 border border-[#F5B84B]/35 text-[#F5B84B]'
                      : 'bg-[#FF5C70]/15 border border-[#FF5C70]/35 text-[#FF5C70]'
                  }`}
                >
                  {isExpired ? (
                    <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
                  ) : (
                    <XCircle className="w-6 h-6" strokeWidth={1.75} />
                  )}
                </div>

                <div className="space-y-1">
                  <span
                    className={`text-[10px] font-mono uppercase tracking-wider ${
                      isExpired ? 'text-[#F5B84B]' : 'text-[#FF5C70]'
                    }`}
                  >
                    {isExpired ? 'Link Expired' : 'Verification Failed'}
                  </span>
                  <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB] leading-tight">
                    {isExpired ? 'Verification Link Expired' : 'Invalid Verification Link'}
                  </h1>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed">
                {verifyState.message}
              </p>

              {/* Resend Verification Form */}
              <form
                onSubmit={handleResend}
                className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-3"
              >
                <span className="text-xs font-medium text-[#F2F5FB] block">
                  Request a fresh verification link
                </span>

                {!isAuthenticated && (
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.5}
                    />
                    <input
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      required
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA]"
                    />
                  </div>
                )}

                {resendStatus.message && (
                  <p
                    className={`text-xs leading-relaxed ${
                      resendStatus.isError ? 'text-[#FF5C70]' : 'text-[#d4ff24]'
                    }`}
                    role="status"
                  >
                    {resendStatus.message}
                  </p>
                )}

                {resendStatus.devUrl && (
                  <Link
                    to={resendStatus.devUrl}
                    onClick={() => {
                      inFlightVerificationRef.current = { token: '', promise: null };
                      setVerifyState({ status: 'verifying', code: '', message: '', email: '' });
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#F5B84B]/20 hover:bg-[#F5B84B]/30 border border-[#F5B84B]/45 text-[#F5B84B] hover:text-[#F2F5FB] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Open New Verification Link (Dev Preview)</span>
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={resendStatus.loading}
                  className="w-full h-10 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${resendStatus.loading ? 'animate-spin' : ''}`}
                    strokeWidth={1.75}
                  />
                  <span>
                    {resendStatus.loading ? 'Sending...' : 'Resend Verification Email'}
                  </span>
                </button>
              </form>

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs">
                <Link to="/" className="text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors">
                  ← Market Dashboard
                </Link>
                <Link
                  to="/login"
                  className="text-[#6C9CF5] hover:text-[#F2F5FB] font-medium transition-colors"
                >
                  Go to Sign In →
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-mono text-[#6B7690]">
        INVESTRA AI · Email Verification Service
      </footer>
    </div>
  );
}

export default VerifyEmailPage;
