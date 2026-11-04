import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

// Custom (driver-recorded) routes. A driver's rides arrive while the manager is
// signed in, so the list refreshes on its own: progress ("2 of 5") and the
// "ready to review" state would otherwise only change on a reload.
export const CUSTOM_ROUTES_POLL_MS = 30_000;

export function useCustomRoutes(status) {
  return useQuery({
    queryKey: qk.customRoutes.list(status || 'all'),
    queryFn: () => adminApi.getManagerCustomRoutes(status),
    refetchInterval: CUSTOM_ROUTES_POLL_MS,
  });
}

export function useCustomRoute(routeId, { enabled = true } = {}) {
  return useQuery({
    queryKey: qk.customRoutes.detail(routeId),
    queryFn: () => adminApi.getManagerCustomRoute(routeId),
    enabled: Boolean(routeId) && enabled,
  });
}

// Drives the nav badge, so it runs on every manager screen. Kept to a count so
// that stays cheap.
export function useCustomRoutePendingCount({ enabled = true } = {}) {
  return useQuery({
    queryKey: qk.customRoutes.count(),
    queryFn: () => adminApi.getCustomRoutePendingCount(),
    select: (res) => res?.data?.pendingReview ?? 0,
    enabled,
    staleTime: 0,
    refetchInterval: CUSTOM_ROUTES_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

// Every decision changes the list, the count, and possibly what the vehicle
// dropdowns offer, so they all go stale together.
function useInvalidateCustomRoutes() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: qk.customRoutes.all() });
    queryClient.invalidateQueries({ queryKey: qk.vehicles.all() });
    queryClient.invalidateQueries({ queryKey: qk.vehicles.assignableRoutes() });
  };
}

export function useConfirmCustomRoute() {
  const invalidate = useInvalidateCustomRoutes();
  return useMutation({
    mutationFn: ({ routeId, ...payload }) => adminApi.confirmCustomRoute(routeId, payload),
    onSuccess: invalidate,
  });
}

export function useRecordMoreRides() {
  const invalidate = useInvalidateCustomRoutes();
  return useMutation({
    mutationFn: ({ routeId, extraRuns }) => adminApi.recordMoreRides(routeId, extraRuns),
    onSuccess: invalidate,
  });
}

export function useReRecordCustomRoute() {
  const invalidate = useInvalidateCustomRoutes();
  return useMutation({
    mutationFn: (routeId) => adminApi.reRecordCustomRoute(routeId),
    onSuccess: invalidate,
  });
}
