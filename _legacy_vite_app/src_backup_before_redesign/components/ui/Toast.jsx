import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X, Info } from 'lucide-react';

export function Toast({
  message,
  type = 'success',
  onClose,
  duration = 4000,
  className = '',
}) {
  useEffect(() => {
    if (!duration || !onClose) return;
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  if (!message) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl transition-all duration-300 animate-fade-up max-w-sm sm:max-w-md ${
        isSuccess
          ? 'bg-[#0E261F]/95 border-emerald-400/40 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
          : isError
          ? 'bg-[#2A1212]/95 border-red-500/40 text-red-200 shadow-[0_0_24px_rgba(248,113,113,0.3)]'
          : 'bg-[#112420]/95 border-emerald-500/30 text-slate-200 shadow-investra-card'
      } ${className}`}
    >
      <div className="shrink-0">
        {isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        ) : isError ? (
          <AlertCircle className="w-5 h-5 text-red-400" />
        ) : (
          <Info className="w-5 h-5 text-emerald-400" />
        )}
      </div>

      <div className="flex-1 text-xs sm:text-sm font-medium leading-snug">
        {message}
      </div>

      {onClose && (
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          aria-label="Dismiss message"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export default Toast;
