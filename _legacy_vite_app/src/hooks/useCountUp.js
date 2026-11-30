import { useState, useEffect, useRef } from 'react';

/**
 * Custom hook for smooth animated number count-up
 * @param {number} targetValue
 * @param {number} [duration=1200] in ms
 * @returns {number} current animated value
 */
export function useCountUp(targetValue, duration = 1200) {
  const isReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [displayValue, setDisplayValue] = useState(targetValue);
  const prevValueRef = useRef(targetValue);
  const frameRef = useRef(null);

  useEffect(() => {
    if (isReducedMotion) {
      prevValueRef.current = targetValue;
      return;
    }

    const startVal = prevValueRef.current;
    const diff = targetValue - startVal;

    if (Math.abs(diff) < 0.01) {
      prevValueRef.current = targetValue;
      return;
    }

    let startTime = null;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease-out cubic curve
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = startVal + diff * easeOut;

      setDisplayValue(current);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayValue(targetValue);
        prevValueRef.current = targetValue;
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [targetValue, duration, isReducedMotion]);

  return isReducedMotion ? targetValue : displayValue;
}

export default useCountUp;
