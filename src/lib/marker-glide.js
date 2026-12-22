import { prefersReducedMotion } from '@/hooks/use-chart-ready';

export const GLIDE_MS = 900;

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

/**
 * Moves a map marker from where it is to `to` over GLIDE_MS instead of jumping.
 * `getPosition()` returns the current {lat,lng}; `setPosition(point)` draws it.
 * Returns a cancel function. Jumps straight there when the user prefers reduced
 * motion, when there is no start point, or when the jump is very long (a fresh
 * fix after a gap, where gliding across the map would mislead).
 */
export function glideMarker({ getPosition, setPosition, to, durationMs = GLIDE_MS }) {
  const from = getPosition();
  if (!from || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    setPosition(to);
    return () => {};
  }
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  if ((dLat === 0 && dLng === 0) || Math.abs(dLat) + Math.abs(dLng) > 0.05) {
    setPosition(to);
    return () => {};
  }
  let frame = 0;
  const start = performance.now();
  const step = () => {
    const now = performance.now();
    const t = Math.min(1, (now - start) / durationMs);
    const k = easeOutCubic(t);
    setPosition({ lat: from.lat + dLat * k, lng: from.lng + dLng * k });
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
