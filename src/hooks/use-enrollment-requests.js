import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

export function useEnrollmentRequests(status = 'PENDING', driverId = '', shuttleId = '') {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: qk.enrollmentRequests.list(status, driverId, shuttleId),
    queryFn: () => adminApi.getEnrollmentRequests(status, driverId, shuttleId),
  });

  // The unfiltered pending queue is the freshest answer to "how many are
  // pending", so it feeds the nav badge rather than leaving it on whatever
  // the count call last returned. A driver-filtered queue is a subset, so it
  // must not overwrite the badge with a smaller number.
  const pending = status === 'PENDING' && !driverId && !shuttleId && Array.isArray(query.data?.data)
    ? query.data.data.length
    : null;
  useEffect(() => {
    if (pending === null) return;
    queryClient.setQueryData(qk.enrollmentRequests.count(), { success: true, data: { count: pending } });
  }, [pending, queryClient]);

  return query;
}

// Drives the nav badge, so it is fetched on every manager screen rather than
// only on the requests page. Kept to a count so that stays cheap. Disabled for
// super-admins, who have no drivers of their own and would only get a 403.
//
// The app shell that renders the badge never unmounts, so without a poll the
// count would stay at whatever it was when the manager signed in and a request
// arriving mid-session would show up only after a reload.
export const ENROLLMENT_COUNT_POLL_MS = 30_000;

export function useEnrollmentRequestCount({ enabled = true } = {}) {
  return useQuery({
    queryKey: qk.enrollmentRequests.count(),
    queryFn: () => adminApi.getEnrollmentRequestCount(),
    select: (res) => res?.data?.count ?? 0,
    enabled,
    staleTime: 0,
    refetchInterval: ENROLLMENT_COUNT_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

// A decision moves the request out of the pending list and changes the badge,
// so both go stale together.
function useDecideEnrollmentRequest(decide) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => decide(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.enrollmentRequests.all() });
      queryClient.invalidateQueries({ queryKey: qk.shuttles.list() });
    },
  });
}

export function useApproveEnrollmentRequest() {
  return useDecideEnrollmentRequest((id) => adminApi.approveEnrollmentRequest(id));
}

export function useRejectEnrollmentRequest() {
  return useDecideEnrollmentRequest((id) => adminApi.rejectEnrollmentRequest(id));
}

// Removing a rider changes the roster and the rider count shown against that
// driver on the Drivers page, so both go stale together. Without the second
// invalidation the count would keep the removed rider until a manual refresh.
export function useRemoveEnrollment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => adminApi.removeEnrollment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.enrollmentRequests.all() });
      queryClient.invalidateQueries({ queryKey: qk.shuttles.list() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
    },
  });
}
