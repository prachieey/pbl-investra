import React from 'react';

/**
 * INVESTRA Custom Monogram Brand Logo
 * Minimal geometric monogram: stylized ascending 'I' inside a rounded hairline square
 * with a refined emerald-to-champagne subtle gradient.
 */
export function Logo({
  showWordmark = true,
  size = 'md',
  className = '',
}) {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const wordmarkSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  };

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Geometric Monogram Icon */}
      <div
        className={`${iconSizes[size] || iconSizes.md} rounded-xl bg-[#09120D] border border-[#2BD48D]/30 flex items-center justify-center p-1.5 shadow-[0_0_16px_rgba(43,212,141,0.12)] shrink-0 transition-transform group-hover:scale-105`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          {/* Ascending Quantitative Monogram Path */}
          <path
            d="M6 18L12 6L18 18M12 6V18"
            stroke="url(#investra-logo-grad)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="6" r="1.5" fill="#2BD48D" />
          <defs>
            <linearGradient
              id="investra-logo-grad"
              x1="6"
              y1="18"
              x2="18"
              y2="6"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#2BD48D" />
              <stop offset="1" stopColor="#D6B98A" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Wordmark */}
      {showWordmark && (
        <div className="flex items-baseline gap-1">
          <span
            className={`font-sans font-semibold tracking-[0.16em] text-[#EDEFE9] ${
              wordmarkSizes[size] || wordmarkSizes.md
            }`}
          >
            INVESTRA
          </span>
          <span className="font-mono text-[10px] font-medium tracking-normal text-[#2BD48D]">
            AI
          </span>
        </div>
      )}
    </div>
  );
}

export default Logo;
