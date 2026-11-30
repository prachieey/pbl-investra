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
      className={`glass-3 fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border transition-all duration-300 animate-fade-up max-w-sm sm:max-w-md ${
        isSuccess
          ? 'border-[#2BD48D]/30 text-[#EDEFE9]'
          : isError
          ? 'border-[#F0716B]/30 text-[#EDEFE9]'
          : 'border-white/10 text-[#EDEFE9]'
      } ${className}`}
    >
      <div className="shrink-0">
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 text-[#2BD48D]" strokeWidth={1.5} />
        ) : isError ? (
          <AlertCircle className="w-4 h-4 text-[#F0716B]" strokeWidth={1.5} />
        ) : (
          <Info className="w-4 h-4 text-[#D6B98A]" strokeWidth={1.5} />
        )}
      </div>

      <div className="flex-1 text-xs font-sans font-medium leading-snug">
        {message}
      </div>

      {onClose && (
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/10 transition-colors shrink-0"
          aria-label="Dismiss message"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export default Toast;
