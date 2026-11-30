import React from 'react';

/**
 * Minimalist Quantitative Sparkline
 * 1.5px stroke, no noisy fills by default, subtle end-dot on the latest price.
 */
export function Sparkline({
  data = [],
  isPositive = true,
  width = 110,
  height = 32,
  strokeWidth = 1.5,
  showDot = true,
  className = '',
}) {
  if (!data || data.length < 2) {
    return <div style={{ width, height }} className={className} />;
  }

  // Extract raw numbers if data is array of objects
  const values = data.map((d) => (typeof d === 'number' ? d : d.price || 0));

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min === 0 ? 1 : max - min;

  const paddingY = 3;
  const paddingX = showDot ? 4 : 0;
  const innerHeight = height - paddingY * 2;
  const innerWidth = width - paddingX * 2;

  const points = values.map((val, idx) => {
    const x = paddingX + (idx / (values.length - 1)) * innerWidth;
    const y = height - paddingY - ((val - min) / range) * innerHeight;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const pathD = `M ${points.map((p) => `${p.x},${p.y}`).join(' L ')}`;
  const strokeColor = isPositive ? '#2BD48D' : '#F0716B';
  const lastPoint = points[points.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible select-none shrink-0 ${className}`}
    >
      {/* 1.5px crisp trend stroke */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tiny terminal end-dot on the latest closing price */}
      {showDot && lastPoint && (
        <>
          <circle
            cx={lastPoint.x}
            cy={lastPoint.y}
            r="2"
            fill={strokeColor}
          />
        </>
      )}
    </svg>
  );
}

export default Sparkline;
