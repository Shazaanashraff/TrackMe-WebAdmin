import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

export function useManagerShuttles() {
  return useQuery({ queryKey: qk.shuttles.list(), queryFn: adminApi.getManagerShuttles });
}

function useRefreshAssignments() {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: qk.shuttles.all() });
    client.invalidateQueries({ queryKey: qk.vehicles.all() });
    client.invalidateQueries({ queryKey: qk.drivers.all() });
    client.invalidateQueries({ queryKey: qk.enrollmentRequests.all() });
  };
}

export function useCreateShuttle() {
  const refresh = useRefreshAssignments();
  return useMutation({ mutationFn: adminApi.createManagerShuttle, onSuccess: refresh });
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
    mutationFn: ({ shuttleId, payload }) => adminApi.updateShuttleAssignment(shuttleId, payload),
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
    mutationFn: adminApi.rotateShuttleEnrollmentKey,
    onSuccess: (result, shuttleId) => client.setQueryData(qk.shuttles.enrollmentKey(shuttleId), result),
  });
}

export function useRevertShuttleKey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: adminApi.revertShuttleEnrollmentKey,
    onSuccess: (result, shuttleId) => client.setQueryData(qk.shuttles.enrollmentKey(shuttleId), result),
  });
}
