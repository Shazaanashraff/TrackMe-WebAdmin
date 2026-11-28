import { useEffect, useRef, useState } from 'react';

const DEFAULT_ROOT_MARGIN = '200px';

/**
 * `[ref, isInView]` — `isInView` flips to `true` once the referenced element
 * is within `rootMargin` of the viewport, and stays `true` thereafter (the
 * observer disconnects on first entry; callers that lazy-mount something
 * expensive don't want it to unmount again on scroll-away).
 *
 * Guarded for environments without `IntersectionObserver` (jsdom, older
 * browsers), where it reports already-in-view so the caller still renders.
 */
export function useInView({ rootMargin = DEFAULT_ROOT_MARGIN } = {}) {
  const ref = useRef(null);
  const [isInView, setIsInView] = useState(() => (
    typeof window !== 'undefined' && typeof window.IntersectionObserver !== 'function'
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.IntersectionObserver !== 'function') return undefined;
    const node = ref.current;
    if (!node || isInView) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootMargin]);

  return [ref, isInView];
}
