import React from 'react';

const VARIANTS = {
  emerald: 'bg-[#2BD48D]/10 text-[#2BD48D] border-[#2BD48D]/25',
  champagne: 'bg-[#D6B98A]/10 text-[#D6B98A] border-[#D6B98A]/25',
  red: 'bg-[#F0716B]/10 text-[#F0716B] border-[#F0716B]/25',
  amber: 'bg-[#D6B98A]/10 text-[#D6B98A] border-[#D6B98A]/25',
  slate: 'bg-white/[0.04] text-[#9AA59E] border-white/10',
  outline: 'bg-transparent text-[#2BD48D] border-[#2BD48D]/30',
  default: 'bg-[#2BD48D]/10 text-[#2BD48D] border-[#2BD48D]/20',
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
  const sizeStyles = size === 'sm' ? 'px-2 py-0.5 text-[10px] font-mono' : 'px-2.5 py-0.5 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${variantStyles} ${sizeStyles} select-none tracking-tight transition-colors ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            variant === 'red' ? 'bg-[#F0716B]' : variant === 'amber' || variant === 'champagne' ? 'bg-[#D6B98A]' : 'bg-[#2BD48D]'
          }`}
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
