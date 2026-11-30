import React from 'react';
import DataTag from './DataTag.jsx';

/**
 * Data provenance tag: delegating to DataTag for a consistent dot + mono caption style.
 */
export function SnapshotBadge({
  isFallback = false,
  text,
  onClick,
  className = '',
}) {
  if (isFallback) {
    return (
      <DataTag
        type="simulated"
        label={text || 'Simulated fallback'}
        onClick={onClick}
        className={className}
      />
    );
  }

  return (
    <DataTag
      type="snapshot"
      label={text}
      onClick={onClick}
      className={className}
    />
  );
}

export default SnapshotBadge;
