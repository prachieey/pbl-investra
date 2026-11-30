import React from 'react';

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse bg-white/[0.04] rounded-lg ${className}`}
      aria-hidden="true"
    />
  );
}

export default Skeleton;
