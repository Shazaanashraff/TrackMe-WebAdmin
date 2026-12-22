import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useCountUp } from '@/hooks/use-count-up';

function setMotion(reduce) {
  window.matchMedia = (query) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('useCountUp', () => {
  afterEach(() => { delete window.matchMedia; });

  it('counts a whole number up to its value', async () => {
    setMotion(false);
    const { result } = renderHook(() => useCountUp(12));
    expect(result.current).toBe(0);
    await waitFor(() => expect(result.current).toBe(12));
  });

  it('shows the value at once when the user prefers reduced motion', () => {
    setMotion(true);
    const { result } = renderHook(() => useCountUp(12));
    expect(result.current).toBe(12);
  });

  it('leaves text and placeholders as they are', () => {
    setMotion(false);
    const { result } = renderHook(() => useCountUp('—'));
    expect(result.current).toBe('—');
  });
});
