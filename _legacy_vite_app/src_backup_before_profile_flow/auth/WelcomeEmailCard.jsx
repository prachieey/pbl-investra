import React, { useState } from 'react';
import {
  MailCheck,
  ArrowRight,
  RefreshCw,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { Logo } from '../ui/Logo.jsx';
import { DataTag } from '../ui/DataTag.jsx';

export function WelcomeEmailCard({
  emailRecord,
  onConfirm,
  onResend,
  isResending = false,
}) {
  const [copied, setCopied] = useState(false);
  const [resentNotice, setResentNotice] = useState(false);

  if (!emailRecord) return null;

  const firstName = (emailRecord.recipientName || 'Trader').trim().split(' ')[0];
  const isLive = emailRecord.mode === 'live';

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(emailRecord.confirmationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleResendClick = async () => {
    if (!onResend || isResending) return;
    await onResend();
    setResentNotice(true);
    setTimeout(() => setResentNotice(false), 2500);
  };

  const formattedTime = (() => {
    try {
      return new Date(emailRecord.sentAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Just now';
    }
  })();

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Top Status Banner */}
      <div className="p-3.5 rounded-xl bg-[#1558c9]/15 border border-[#3C7BEA]/30 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#1558c9]/25 border border-[#3C7BEA]/40 flex items-center justify-center text-[#6C9CF5] shrink-0 mt-0.5">
          <MailCheck className="w-4 h-4" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#F2F5FB]">
              {isLive ? 'Confirmation Email Sent' : 'Welcome Email Ready'}
            </span>
            <DataTag
              type={isLive ? 'snapshot' : 'simulated'}
              label={isLive ? 'Delivered via EmailJS' : 'Simulated email preview'}
            />
          </div>
          <p className="text-[11px] text-[#A3ADC2] leading-relaxed">
            {isLive
              ? `We dispatched a welcome & confirmation email to ${emailRecord.to}. Check your inbox or confirm below to enter immediately.`
              : `No live mail key configured — previewing the welcome confirmation email for ${emailRecord.to} below.`}
          </p>
          {emailRecord.note && !isLive && (
            <p className="text-[10px] text-[#F5B84B] font-mono">{emailRecord.note}</p>
          )}
        </div>
      </div>

      {/* Simulated / Preview Email Envelope */}
      <div className="rounded-xl bg-[#080B12] border border-white/[0.08] overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
        {/* Envelope Metadata Header */}
        <div className="px-4 py-3 bg-[#0D121C]/80 border-b border-white/[0.08] space-y-1 text-[11px] font-mono">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6B7690] truncate">
              From: <span className="text-[#A3ADC2]">{emailRecord.from}</span>
            </span>
            <span className="text-[#6B7690] shrink-0">{formattedTime}</span>
          </div>
          <div className="text-[#6B7690] truncate">
            To: <span className="text-[#F2F5FB]">{emailRecord.recipientName} &lt;{emailRecord.to}&gt;</span>
          </div>
          <div className="text-[#6B7690] truncate">
            Subject: <span className="text-[#6C9CF5]">{emailRecord.subject}</span>
          </div>
        </div>

        {/* Branded Email Body */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <Logo size="sm" showWordmark={true} />
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690]">
              Account Confirmation
            </span>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-serif text-2xl text-[#F2F5FB] leading-tight">
              Welcome to INVESTRA, <span className="italic text-[#d4ff24]">{firstName}</span>.
            </h4>
            <p className="text-xs text-[#A3ADC2] leading-relaxed">
              Your <span className="text-[#F2F5FB] font-medium">{emailRecord.role}</span> profile is active.
              You now have access to ₹10,00,000 in simulated paper trading capital, 16 NSE large-cap market snapshots, rule-based sentiment insights, and the public call tracker.
            </p>
          </div>

          {/* Confirmation Code Strip */}
          <div className="p-3 rounded-xl bg-[#0D121C] border border-[#3C7BEA]/25 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] block">
                Confirmation Code
              </span>
              <span className="font-mono text-base font-semibold tracking-[0.22em] text-[#d4ff24]">
                {emailRecord.confirmationCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#A3ADC2] hover:text-[#F2F5FB] text-[11px] font-mono flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#d4ff24]" strokeWidth={2} />
                  <span className="text-[#d4ff24]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" strokeWidth={1.5} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-[#6B7690] font-mono">
            <Sparkles className="w-3 h-3 text-[#F5B84B] shrink-0" strokeWidth={1.5} />
            <span>Educational decision support · Delayed NSE snapshot · Not financial advice</span>
          </div>
        </div>
      </div>

      {/* Resent confirmation toastlet */}
      {resentNotice && (
        <div className="p-2.5 rounded-xl bg-[#d4ff24]/12 border border-[#d4ff24]/25 text-[#d4ff24] text-[11px] font-mono text-center">
          Welcome email resent to {emailRecord.to}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onConfirm}
          className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] flex items-center justify-center gap-2 transition-all"
        >
          <span>Confirm &amp; Enter Terminal</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={handleResendClick}
          disabled={isResending}
          className="w-full sm:w-auto py-2.5 px-3.5 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#A3ADC2] hover:text-[#F2F5FB] text-xs font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} strokeWidth={1.5} />
          <span>{isResending ? 'Sending...' : 'Resend'}</span>
        </button>
      </div>
    </div>
  );
}

export default WelcomeEmailCard;
