import React from 'react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  primary:
    'bg-[#2BD48D] hover:bg-[#35E298] text-[#070C09] font-semibold shadow-[0_2px_14px_rgba(43,212,141,0.25)] hover:shadow-[0_4px_20px_rgba(43,212,141,0.4)] active:scale-[0.98]',
  secondary:
    'glass-2 text-[#EDEFE9] hover:border-[#2BD48D]/40 hover:text-white active:scale-[0.98]',
  outline:
    'bg-transparent hover:bg-white/[0.04] text-[#EDEFE9] border border-white/15 hover:border-[#2BD48D]/50 active:scale-[0.98]',
  ghost:
    'bg-transparent hover:bg-white/[0.05] text-[#9AA59E] hover:text-[#EDEFE9] border border-transparent active:scale-[0.98]',
  danger:
    'bg-[#F0716B]/12 hover:bg-[#F0716B]/20 text-[#F0716B] border border-[#F0716B]/25 active:scale-[0.98]',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-sm sm:text-base rounded-2xl gap-2.5 font-semibold',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  icon: Icon,
  to,
  disabled = false,
  onClick,
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center font-sans transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2BD48D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070C09]';
  const variantClasses = VARIANTS[variant] || VARIANTS.primary;
  const sizeClasses = SIZES[size] || SIZES.md;
  const combinedClasses = `${baseClasses} ${variantClasses} ${sizeClasses} ${className}`;

  if (to && !disabled) {
    return (
      <Link to={to} className={combinedClasses} {...props}>
        {Icon && <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />}
        {children}
      </Link>
    );
  }

  return (
    <button
      className={combinedClasses}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />}
      {children}
    </button>
  );
}

export default Button;
