import React from 'react';

/**
 * INVESTRA Glass-1 Card
 * Premium translucent card surface with hairline highlight, subtle layered shadow,
 * and optional calm elevation lift on hover.
 */
export function Card({
  children,
  className = '',
  hoverable = true,
  onClick,
  ...props
}) {
  const baseClasses = 'relative rounded-card p-6 transition-all duration-300';
  const glassStyle = hoverable ? 'glass-1 glass-1-interactive' : 'glass-1';
  const clickable = onClick ? 'cursor-pointer' : '';

  return (
    <div
      className={`${baseClasses} ${glassStyle} ${clickable} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;
