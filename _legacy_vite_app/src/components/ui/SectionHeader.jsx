import React from 'react';

export function SectionHeader({
  title,
  subtitle,
  badge,
  action,
  serifTitle = false,
  className = '',
}) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 mb-4 ${className}`}>
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2
            className={`text-xl lg:text-2xl font-normal text-[#F2F5FB] tracking-tight ${
              serifTitle ? 'font-serif' : 'font-sans font-semibold text-lg lg:text-xl'
            }`}
          >
            {title}
          </h2>
          {badge}
        </div>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {action && (
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {action}
        </div>
      )}
    </div>
  );
}

export default SectionHeader;
