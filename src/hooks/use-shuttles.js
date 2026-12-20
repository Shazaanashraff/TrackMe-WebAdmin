import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

export function useManagerShuttles() {
  return useQuery({ queryKey: qk.shuttles.list(), queryFn: adminApi.getManagerShuttles });
}

function useRefreshAssignments() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: qk.shuttles.all() }),
    client.invalidateQueries({ queryKey: qk.vehicles.all() }),
    client.invalidateQueries({ queryKey: qk.drivers.all() }),
    client.invalidateQueries({ queryKey: qk.enrollmentRequests.all() }),
    client.invalidateQueries({ queryKey: qk.dashboard.manager() }),
  ]);
}

export function useUpdateShuttle() {
  const refresh = useRefreshAssignments();
  return useMutation({
    mutationFn: ({ shuttleId, payload }) => adminApi.updateManagerShuttle(shuttleId, payload),
    onSuccess: refresh,
  });
}

export function useAssignShuttle() {
  const refresh = useRefreshAssignments();
  return useMutation({
    mutationFn: ({ shuttleId, payload }) => shuttleId
      ? adminApi.updateShuttleAssignment(shuttleId, payload)
      : adminApi.pairVehicle(payload.vehicleId, payload),
    onSuccess: refresh,
  });
}

export function useShuttleEnrollmentKey(shuttleId, enabled) {
  return useQuery({
    queryKey: qk.shuttles.enrollmentKey(shuttleId),
    queryFn: () => adminApi.getShuttleEnrollmentKey(shuttleId),
    enabled: Boolean(shuttleId && enabled), staleTime: Infinity, gcTime: 15 * 60 * 1000, retry: 0,
  });
}

export function useRotateShuttleKey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id) => adminApi.rotateShuttleEnrollmentKey(id),
    onSuccess: (result, shuttleId) => client.setQueryData(qk.shuttles.enrollmentKey(shuttleId), result),
  });
}

export function useRevertShuttleKey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id) => adminApi.revertShuttleEnrollmentKey(id),
    onSuccess: (result, shuttleId) => client.setQueryData(qk.shuttles.enrollmentKey(shuttleId), result),
  });
}
