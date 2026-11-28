import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api';
import { qk } from '@/lib/queryKeys';

// Public endpoint — latest active release per (app, platform) pair. Used by
// the landing page's AppDownloadsSection, which renders for unauthenticated
// visitors, so this must never assume a token exists.
export function useAppReleases(options = {}) {
  return useQuery({
    queryKey: qk.appReleases.public(),
    queryFn: () => adminApi.getAppReleases(),
    ...options,
  });
}

// Super-admin only — full history for one app, newest first.
export function useAppReleaseHistory(app, options = {}) {
  return useQuery({
    queryKey: qk.appReleases.history(app),
    queryFn: () => adminApi.getAppReleaseHistory(app),
    enabled: Boolean(app) && options.enabled !== false,
    ...options,
  });
}

function useInvalidateAppReleases() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: qk.appReleases.all() });
}

export function useCreateAppRelease() {
  const invalidate = useInvalidateAppReleases();
  return useMutation({
    mutationFn: (payload) => adminApi.createAppRelease(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateAppReleaseStatus() {
  const invalidate = useInvalidateAppReleases();
  return useMutation({
    mutationFn: ({ id, isActive }) => adminApi.updateAppReleaseStatus(id, isActive),
    onSuccess: invalidate,
  });
}
