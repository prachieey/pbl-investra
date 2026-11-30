import React from 'react';

const VARIANTS = {
  emerald: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
  red: 'bg-red-500/10 text-red-400 border-red-500/25',
  amber: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  slate: 'bg-slate-800/80 text-slate-300 border-slate-700/60',
  outline: 'bg-transparent text-emerald-400 border-emerald-500/30',
  default: 'bg-emerald-950/40 text-emerald-300 border-emerald-500/20',
};

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  dot = false,
  ...props
}) {
  const variantStyles = VARIANTS[variant] || VARIANTS.default;
  const sizeStyles = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${variantStyles} ${sizeStyles} tracking-wide transition-colors ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            variant === 'red' ? 'bg-red-400' : variant === 'amber' ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
