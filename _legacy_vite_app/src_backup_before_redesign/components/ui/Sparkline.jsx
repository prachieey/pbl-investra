import React, { useId } from 'react';

/**
 * Lightweight SVG sparkline for quick trend visualization without heavy chart dependencies
 */
export function Sparkline({
  data = [],
  isPositive = true,
  width = 120,
  height = 36,
  strokeWidth = 2,
  className = '',
}) {
  const gradientId = useId();

  if (!data || data.length < 2) {
    return <div style={{ width, height }} className={className} />;
  }

  // Extract raw numbers if data is array of objects
  const values = data.map((d) => (typeof d === 'number' ? d : d.price || 0));

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min === 0 ? 1 : max - min;

  // Add small padding top and bottom
  const padding = 4;
  const innerHeight = height - padding * 2;
  const innerWidth = width;

  const points = values.map((val, idx) => {
    const x = (idx / (values.length - 1)) * innerWidth;
    const y = height - padding - ((val - min) / range) * innerHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  const areaD = `${pathD} L ${innerWidth},${height} L 0,${height} Z`;

  const strokeColor = isPositive ? '#10B981' : '#F87171';
  const fillColor = isPositive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(248, 113, 113, 0.12)';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible select-none ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillColor} />
          <stop offset="100%" stopColor="transparent" />
        </linearGradient>
      </defs>

      {/* Subtle fill under line */}
      <path d={areaD} fill={`url(#${gradientId})`} />

      {/* Main sparkline */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default Sparkline;
