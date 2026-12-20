import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useShuttleEnrollmentKey,
  useRotateShuttleKey,
  useRevertShuttleKey,
} from '@/hooks/use-shuttles';
import { qk } from '@/lib/queryKeys';
import { adminApi } from '@/api';

vi.mock('@/api', () => ({
  adminApi: {
    getShuttleEnrollmentKey: vi.fn(),
    rotateShuttleEnrollmentKey: vi.fn(),
    revertShuttleEnrollmentKey: vi.fn(),
  },
}));

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useShuttleEnrollmentKey — a cached query, not a mutation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not fetch until enabled', () => {
    const { wrapper } = makeWrapper();
    renderHook(() => useShuttleEnrollmentKey('service-1', false), { wrapper });
    expect(adminApi.getShuttleEnrollmentKey).not.toHaveBeenCalled();
  });

  it('fetches once enabled and exposes the key', async () => {
    adminApi.getShuttleEnrollmentKey.mockResolvedValue({
      success: true,
      data: { enrollmentKey: 'RTE9-K2MP-77QX', canRevert: false },
    });
    const { wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useShuttleEnrollmentKey('service-1', true),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminApi.getShuttleEnrollmentKey).toHaveBeenCalledWith('service-1');
    expect(result.current.data.data.enrollmentKey).toBe('RTE9-K2MP-77QX');
  });

  it('serves a cached key to a disabled instance without a network call (the offline path)', async () => {
    adminApi.getShuttleEnrollmentKey.mockResolvedValue({
      success: true,
      data: { enrollmentKey: 'CACHED-0001', canRevert: false },
    });
    const { client, wrapper } = makeWrapper();

    // First mount reveals the key while "online".
    const first = renderHook(
      () => useShuttleEnrollmentKey('service-1', true),
      { wrapper },
    );
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(adminApi.getShuttleEnrollmentKey).toHaveBeenCalledTimes(1);

    // A fresh, still-disabled instance (e.g. after the row re-rendered) reads
    // the same cache entry with no further request — staleTime: Infinity.
    const second = renderHook(
      () => useShuttleEnrollmentKey('service-1', false),
      { wrapper },
    );
    expect(second.result.current.data.data.enrollmentKey).toBe('CACHED-0001');
    expect(adminApi.getShuttleEnrollmentKey).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(qk.shuttles.enrollmentKey('service-1'))).toBeTruthy();
  });

  it('keeps a separate cache entry per service', async () => {
    adminApi.getShuttleEnrollmentKey.mockImplementation((id) =>
      Promise.resolve({ success: true, data: { enrollmentKey: `KEY-${id}`, canRevert: false } }),
    );
    const { wrapper } = makeWrapper();

    const a = renderHook(() => useShuttleEnrollmentKey('service-1', true), { wrapper });
    const b = renderHook(() => useShuttleEnrollmentKey('service-2', true), { wrapper });

    await waitFor(() => expect(a.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(b.result.current.isSuccess).toBe(true));
    expect(a.result.current.data.data.enrollmentKey).toBe('KEY-service-1');
    expect(b.result.current.data.data.enrollmentKey).toBe('KEY-service-2');
  });
});

describe('rotate / revert write the new key into the reveal cache', () => {
  beforeEach(() => vi.clearAllMocks());

  it('useRotateShuttleKey.setQueryData updates qk.shuttles.enrollmentKey', async () => {
    const res = { success: true, data: { enrollmentKey: 'NEW-0001', canRevert: true } };
    adminApi.rotateShuttleEnrollmentKey.mockResolvedValue(res);
    const { client, wrapper } = makeWrapper();

    const { result } = renderHook(() => useRotateShuttleKey(), { wrapper });
    await result.current.mutateAsync('service-1');

    expect(adminApi.rotateShuttleEnrollmentKey).toHaveBeenCalledWith('service-1');
    expect(client.getQueryData(qk.shuttles.enrollmentKey('service-1'))).toEqual(res);
  });

  it('useRevertShuttleKey.setQueryData restores the previous key in the cache', async () => {
    const res = { success: true, data: { enrollmentKey: 'OLD-0001', canRevert: false } };
    adminApi.revertShuttleEnrollmentKey.mockResolvedValue(res);
    const { client, wrapper } = makeWrapper();

    const { result } = renderHook(() => useRevertShuttleKey(), { wrapper });
    await result.current.mutateAsync('service-1');

    expect(client.getQueryData(qk.shuttles.enrollmentKey('service-1'))).toEqual(res);
  });
});
