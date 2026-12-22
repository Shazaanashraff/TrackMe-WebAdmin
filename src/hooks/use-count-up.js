import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/hooks/use-chart-ready';

const COUNT_MS = 600;

// Animate only in a real browser that can tell us the motion preference.
const canAnimate = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && typeof requestAnimationFrame === 'function'
  && !prefersReducedMotion();

// A whole number counts up from where it was to its new value; anything else
// (text, "—", decimals) shows as it is. Instant with reduced motion.
export function useCountUp(value) {
  const target = typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
  const [shown, setShown] = useState(target === null || !canAnimate() ? value : 0);
  const fromRef = useRef(0);
  useEffect(() => {
    if (target === null || !canAnimate()) {
      setShown(value);
      return undefined;
    }
    const from = fromRef.current;
    const start = performance.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / COUNT_MS);
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(from + (target - from) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      fromRef.current = target;
    };
  }, [target, value]);
  return shown;
}
