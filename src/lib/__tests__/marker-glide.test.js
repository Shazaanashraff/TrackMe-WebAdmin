import { afterEach, describe, expect, it, vi } from 'vitest';

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock('@/hooks/use-chart-ready', () => ({ prefersReducedMotion: () => reduced.value }));

import { glideMarker } from '@/lib/marker-glide';

function marker(start) {
  let pos = start;
  return {
    getPosition: () => pos,
    setPosition: vi.fn((p) => { pos = p; }),
    get pos() { return pos; },
  };
}

describe('glideMarker', () => {
  afterEach(() => { reduced.value = false; vi.useRealTimers(); });

  it('jumps straight to the point when the user prefers reduced motion', () => {
    reduced.value = true;
    const m = marker({ lat: 6.9, lng: 79.8 });
    glideMarker({ ...m, to: { lat: 6.901, lng: 79.801 } });
    expect(m.setPosition).toHaveBeenCalledTimes(1);
    expect(m.pos).toEqual({ lat: 6.901, lng: 79.801 });
  });

  it('jumps when there is no starting point', () => {
    const m = marker(null);
    glideMarker({ ...m, to: { lat: 6.9, lng: 79.8 } });
    expect(m.pos).toEqual({ lat: 6.9, lng: 79.8 });
  });

  it('jumps across long gaps instead of sliding across the map', () => {
    const m = marker({ lat: 6.9, lng: 79.8 });
    glideMarker({ ...m, to: { lat: 7.5, lng: 80.5 } });
    expect(m.setPosition).toHaveBeenCalledTimes(1);
  });

  it('eases a short move over several frames and lands exactly on the point', async () => {
    const m = marker({ lat: 6.9, lng: 79.8 });
    glideMarker({ ...m, to: { lat: 6.901, lng: 79.801 }, durationMs: 40 });
    await new Promise((r) => setTimeout(r, 150));
    expect(m.setPosition.mock.calls.length).toBeGreaterThan(1);
    expect(m.pos.lat).toBeCloseTo(6.901, 6);
    expect(m.pos.lng).toBeCloseTo(79.801, 6);
  });
});
