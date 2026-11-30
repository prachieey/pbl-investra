import React from 'react';

const VARIANTS = {
  lime: 'bg-[#d4ff24]/12 text-[#d4ff24] border-[#d4ff24]/25',
  positive: 'bg-[#d4ff24]/12 text-[#d4ff24] border-[#d4ff24]/25',
  cobalt: 'bg-[#1558c9]/18 text-[#6C9CF5] border-[#3C7BEA]/30',
  info: 'bg-[#1558c9]/18 text-[#6C9CF5] border-[#3C7BEA]/30',
  red: 'bg-[#FF5C70]/12 text-[#FF5C70] border-[#FF5C70]/25',
  coral: 'bg-[#FF5C70]/12 text-[#FF5C70] border-[#FF5C70]/25',
  amber: 'bg-[#F5B84B]/12 text-[#F5B84B] border-[#F5B84B]/25',
  slate: 'bg-white/[0.04] text-[#A3ADC2] border-white/10',
  outline: 'bg-transparent text-[#6C9CF5] border-[#3C7BEA]/35',
  default: 'bg-[#1558c9]/18 text-[#6C9CF5] border-[#3C7BEA]/25',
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
  const sizeStyles =
    size === 'sm'
      ? 'px-2 py-0.5 text-[10px] font-mono'
      : 'px-2.5 py-0.5 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${variantStyles} ${sizeStyles} select-none tracking-tight transition-colors ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            variant === 'red' || variant === 'coral'
              ? 'bg-[#FF5C70]'
              : variant === 'amber'
              ? 'bg-[#F5B84B]'
              : variant === 'lime' || variant === 'positive'
              ? 'bg-[#d4ff24]'
              : 'bg-[#6C9CF5]'
          }`}
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
