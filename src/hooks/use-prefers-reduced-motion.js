import { useEffect, useState } from 'react';

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * True when the visitor has asked the OS for reduced motion.
 *
 * `index.css`'s global `@media (prefers-reduced-motion: reduce)` rule only
 * zeroes out CSS animation/transition durations — it has no effect on an
 * autoplaying `<video>`, which needs to be swapped for a static poster image
 * explicitly. Guarded for environments without `matchMedia` (jsdom before the
 * testing library patches it, SSR), where it reports no preference.
 */
export function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOTION_QUERY).matches
      : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(MOTION_QUERY);
    const onChange = (event) => setPrefersReducedMotion(event.matches);
    setPrefersReducedMotion(mql.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  return prefersReducedMotion;
}
