import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useCustomRoutes,
  useCustomRoutePendingCount,
  useConfirmCustomRoute,
  useRecordMoreRides,
  useReRecordCustomRoute,
  CUSTOM_ROUTES_POLL_MS,
} from '@/hooks/use-custom-routes';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

vi.mock('@/api', () => ({
  adminApi: {
    getManagerCustomRoutes: vi.fn(),
    getManagerCustomRoute: vi.fn(),
    getCustomRoutePendingCount: vi.fn(),
    confirmCustomRoute: vi.fn(),
    recordMoreRides: vi.fn(),
    reRecordCustomRoute: vi.fn(),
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

describe('use-custom-routes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the manager\'s routes, optionally by status, under a status-specific key', async () => {
    adminApi.getManagerCustomRoutes.mockResolvedValue({ success: true, data: [{ routeId: 'CUST-1' }] });
    const { wrapper, client } = makeWrapper();
    const { result } = renderHook(() => useCustomRoutes('PENDING_REVIEW'), { wrapper });
    await waitFor(() => expect(result.current.data?.data).toHaveLength(1));
    expect(adminApi.getManagerCustomRoutes).toHaveBeenCalledWith('PENDING_REVIEW');
    expect(client.getQueryData(qk.customRoutes.list('PENDING_REVIEW'))).toBeTruthy();
  });

  it('polls, because a driver\'s rides arrive while the manager is signed in', () => {
    expect(CUSTOM_ROUTES_POLL_MS).toBeGreaterThan(0);
    expect(CUSTOM_ROUTES_POLL_MS).toBeLessThanOrEqual(60_000);
  });

  it('reduces the count response to a number for the nav badge', async () => {
    adminApi.getCustomRoutePendingCount.mockResolvedValue({ success: true, data: { pendingReview: 3 } });
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCustomRoutePendingCount(), { wrapper });
    await waitFor(() => expect(result.current.data).toBe(3));
  });

  it('does not fetch the count when disabled (a super-admin has no custom routes)', () => {
    const { wrapper } = makeWrapper();
    renderHook(() => useCustomRoutePendingCount({ enabled: false }), { wrapper });
    expect(adminApi.getCustomRoutePendingCount).not.toHaveBeenCalled();
  });

  it('confirming passes the route id separately from the payload and refreshes everything it affects', async () => {
    adminApi.confirmCustomRoute.mockResolvedValue({ success: true });
    const { wrapper, client } = makeWrapper();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useConfirmCustomRoute(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ routeId: 'CUST-1', routeName: 'Run', fare: 10 });
    });
    expect(adminApi.confirmCustomRoute).toHaveBeenCalledWith('CUST-1', { routeName: 'Run', fare: 10 });
    const keys = invalidate.mock.calls.map((c) => JSON.stringify(c[0].queryKey));
    expect(keys).toContain(JSON.stringify(qk.customRoutes.all()));
    expect(keys).toContain(JSON.stringify(qk.vehicles.all()));
    expect(keys).toContain(JSON.stringify(qk.vehicles.assignableRoutes()));
  });

  it('asking for more rides calls the API and refreshes the list', async () => {
    adminApi.recordMoreRides.mockResolvedValue({ success: true });
    const { wrapper, client } = makeWrapper();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useRecordMoreRides(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ routeId: 'CUST-1', extraRuns: 2 }); });
    expect(adminApi.recordMoreRides).toHaveBeenCalledWith('CUST-1', 2);
    expect(invalidate).toHaveBeenCalled();
  });

  it('re-recording calls the API with the route id', async () => {
    adminApi.reRecordCustomRoute.mockResolvedValue({ success: true });
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useReRecordCustomRoute(), { wrapper });
    await act(async () => { await result.current.mutateAsync('CUST-9'); });
    expect(adminApi.reRecordCustomRoute).toHaveBeenCalledWith('CUST-9');
  });

  it('a failed confirm surfaces the error and does not refresh', async () => {
    adminApi.confirmCustomRoute.mockRejectedValue(new Error('already confirmed'));
    const { wrapper, client } = makeWrapper();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useConfirmCustomRoute(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ routeId: 'CUST-1', routeName: 'x' })).rejects.toThrow('already confirmed');
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});
