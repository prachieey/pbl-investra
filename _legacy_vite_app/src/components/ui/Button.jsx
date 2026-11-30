import React from 'react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  primary:
    'bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] active:scale-[0.98]',
  secondary:
    'glass-2 text-[#F2F5FB] border-[#3C7BEA]/35 hover:border-[#6C9CF5]/60 hover:text-white active:scale-[0.98]',
  outline:
    'bg-transparent hover:bg-[#1558c9]/12 text-[#F2F5FB] border border-white/15 hover:border-[#3C7BEA]/60 active:scale-[0.98]',
  ghost:
    'bg-transparent hover:bg-white/[0.05] text-[#A3ADC2] hover:text-[#6C9CF5] border border-transparent active:scale-[0.98]',
  danger:
    'bg-[#FF5C70]/12 hover:bg-[#FF5C70]/20 text-[#FF5C70] border border-[#FF5C70]/30 active:scale-[0.98]',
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
    'inline-flex items-center justify-center font-sans transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3C7BEA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#030407]';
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
