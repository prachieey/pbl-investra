import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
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

  if (!message || typeof document === 'undefined') return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className={`glass-3 fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border transition-all duration-300 animate-fade-up max-w-sm sm:max-w-md ${
        isSuccess
          ? 'border-[#d4ff24]/30 text-[#F2F5FB]'
          : isError
          ? 'border-[#FF5C70]/35 text-[#F2F5FB]'
          : 'border-[#3C7BEA]/35 text-[#F2F5FB]'
      } ${className}`}
    >
      <div className="shrink-0">
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 text-[#d4ff24]" strokeWidth={1.5} />
        ) : isError ? (
          <AlertCircle className="w-4 h-4 text-[#FF5C70]" strokeWidth={1.5} />
        ) : (
          <Info className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
        )}
      </div>

      <div className="flex-1 text-xs font-sans font-medium leading-snug">
        {message}
      </div>

      {onClose && (
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.06] transition-colors shrink-0"
          aria-label="Dismiss message"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      )}
    </div>,
    document.body
  );
}

export default Toast;
