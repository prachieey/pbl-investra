import React from 'react';

/**
 * Reusable Card component with dark charcoal-green gradient, subtle emerald border,
 * top inner highlight, and optional gentle hover lift with glow.
 */
export function Card({
  children,
  className = '',
  hoverable = true,
  onClick,
  ...props
}) {
  const baseClasses = 'relative rounded-2xl overflow-hidden p-5 transition-all duration-300';
  const cardStyleClass = hoverable ? 'investra-card' : 'investra-card-static';
  const clickableClass = onClick ? 'cursor-pointer' : '';

  return (
    <div
      className={`${baseClasses} ${cardStyleClass} ${clickableClass} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;
