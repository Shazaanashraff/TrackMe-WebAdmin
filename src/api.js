import { clearStoredAuth, readStoredAuth, writeStoredAuth, isJwtExpired } from './lib/authSession';
import { getApiBaseUrl } from './lib/apiMode';

// Endpoints that either issue tokens themselves or are reachable without one —
// a refresh attempt here would be pointless or recursive.
const REFRESH_EXEMPT_PATHS = [
  '/api/auth/login',
  '/api/auth/refresh-token',
  '/api/auth/logout',
  '/api/auth/forgot-password/request-otp',
  '/api/auth/forgot-password/verify-otp',
  '/api/auth/forgot-password/reset'
];

const handleUnauthorized = (message) => {
  const normalized = String(message || '').toLowerCase();
  const isAuthError = normalized.includes('not authorized') || normalized.includes('token failed');

  if (!isAuthError) return;

  clearStoredAuth();

  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login?reason=session_expired');
  }
};

const safeParseJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const postAuth = (path, { body, token } = {}) =>
  fetch(`${getApiBaseUrl()}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

// Remember-me sessions live in localStorage, which every tab shares, so only one
// tab at a time may spend the refresh token. Browsers without the Web Locks API
// still recover through the "did the stored token change?" checks below.
const withRefreshLock = (task) => {
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request('admin-auth-refresh', task) : task();
};

const refreshStoredAuth = async () => {
  const wanted = readStoredAuth()?.refreshToken;
  if (!wanted) return null;

  return withRefreshLock(async () => {
    const sent = readStoredAuth();
    // Signed out, or another tab refreshed, while we waited for our turn.
    if (sent?.refreshToken !== wanted) return sent;

    const response = await postAuth('/api/auth/refresh-token', { body: { refreshToken: wanted } });
    const data = await safeParseJson(response);

    // The backend rotates the token on every refresh. If storage changed while
    // the request was in flight (sign-out, new sign-in, another tab), what is
    // stored now wins: don't overwrite it, and don't report a failure for it.
    const current = readStoredAuth();
    if (current?.refreshToken !== wanted) return current;

    if (!response.ok) {
      const error = new Error(data.message || 'Session refresh failed');
      error.status = response.status;
      throw error;
    }

    return writeStoredAuth({
      ...current,
      ...data,
      token: data?.token || data?.accessToken || null,
      accessToken: data?.accessToken || data?.token || null,
      refreshToken: data?.refreshToken || wanted
    }, current.rememberMe);
  });
};

// Several queries can fire on mount and all hit a 401 around the same time on
// token expiry. The backend's refresh tokens are single-use, so they must all
// share one refresh call: a second one would be refused.
let refreshPromise = null;

const getSharedRefresh = () => {
  if (!refreshPromise) {
    refreshPromise = refreshStoredAuth().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

const request = async (path, options = {}) => {
  let cachedAuth = readStoredAuth();
  let token = cachedAuth?.token || cachedAuth?.accessToken || null;

  // Proactively refresh an already-expired token before firing the request,
  // instead of only reacting to the 401 it would otherwise guarantee. Every
  // session used to eat at least one failed request + silent retry right at
  // the expiry boundary; for a non-idempotent request landing on that boundary,
  // that was a real risk of a failed submission the user had to notice and retry.
  if (
    token &&
    cachedAuth?.refreshToken &&
    options.retryAfterRefresh !== false &&
    !REFRESH_EXEMPT_PATHS.includes(path) &&
    isJwtExpired(token)
  ) {
    try {
      cachedAuth = await getSharedRefresh();
      token = cachedAuth?.token || cachedAuth?.accessToken || token;
    } catch {
      // Fall through with the stale token — the request below will get a real
      // 401 and go through the existing reactive refresh/handleUnauthorized path.
    }
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  const data = await safeParseJson(response);

  if (!response.ok) {
    const isAuthFailure = response.status === 401 || response.status === 403;
    // Only a 401 means the token itself is the problem — the backend uses 403 for
    // role/deactivation checks (see middleware/auth.js) that a fresh token can
    // never fix, so retrying those would just repeat the same rejection after a
    // wasted round trip.
    const isRetryableAuthFailure = response.status === 401;
    const shouldRetryAfterRefresh =
      isRetryableAuthFailure &&
      options.retryAfterRefresh !== false &&
      cachedAuth?.refreshToken &&
      !REFRESH_EXEMPT_PATHS.includes(path);

    // A refresh that got no verdict (offline, server error, rate limit) says
    // nothing about the session, so it must not end it.
    let refreshUndecided = false;

    if (shouldRetryAfterRefresh) {
      try {
        await getSharedRefresh();
        return request(path, { ...options, retryAfterRefresh: false });
      } catch (refreshError) {
        refreshUndecided = ![401, 403].includes(refreshError.status);
        // Fall through to the unified isAuthFailure handling below instead of
        // calling handleUnauthorized here too — this is still the same 401,
        // and calling it twice queued two competing '/login' redirects for
        // every session-expiry request that failed to refresh.
      }
    }

    if (isAuthFailure && !refreshUndecided) {
      handleUnauthorized(data.message);
    }

    const fieldErrors = Array.isArray(data.errors)
      ? data.errors.map((item) => item.message || item.msg).filter(Boolean)
      : [];
    const error = new Error(fieldErrors.length ? fieldErrors.join('; ') : (data.message || 'Request failed'));
    // Every message the backend flagged, not just the first — callers that want
    // to render a list (instead of the joined summary above) can use this.
    error.fieldErrors = fieldErrors;
    // Callers need to tell "the server rejected this" apart from "the request
    // never got through" — a network failure must not be treated as a rejection.
    error.status = response.status;
    throw error;
  }

  return data;
};

export const adminApi = {
  login: (email, password, rememberMe = false) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, rememberMe: Boolean(rememberMe) })
    }).then((response) => ({
      ...response,
      token: response?.token || response?.accessToken || null
    })),

  // Rotates the stored tokens and resolves with the stored session, or null if
  // there is none left. Rejects with `status` when the server refused.
  refreshSession: () => getSharedRefresh(),

  // Revokes the session on the server. The caller clears storage straight away,
  // so the tokens are passed in. Best effort: signing out never waits on this,
  // fails with it, or redirects because of it.
  logout: async ({ token, refreshToken } = {}) => {
    try {
      let accessToken = token;

      if (refreshToken && (!accessToken || isJwtExpired(accessToken))) {
        const refreshed = await postAuth('/api/auth/refresh-token', { body: { refreshToken } });
        if (!refreshed.ok) return;
        const data = await safeParseJson(refreshed);
        accessToken = data.accessToken || data.token;
      }

      if (accessToken) await postAuth('/api/auth/logout', { token: accessToken });
    } catch {
      // Offline: the local session is already gone.
    }
  },

  requestPasswordResetOtp: (email) =>
    request('/api/auth/forgot-password/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
      retryAfterRefresh: false
    }),

  verifyPasswordResetOtp: (email, otp) =>
    request('/api/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
      retryAfterRefresh: false
    }),

  resetPasswordWithToken: (email, resetToken, password) =>
    request('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify({ email, resetToken, password }),
      retryAfterRefresh: false
    }),

  // Generic across every role (protect only) — backend resolves the model from
  // req.user.role. Only `name` is writable here; there is no self-service
  // email-change endpoint yet, and password changes go through the
  // forgot-password flow above rather than a dedicated authenticated route.
  updateOwnProfile: (name) =>
    request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name })
    }),

  // Consumes the invite/reset link emailed to a manager (buildSetupLink on the
  // backend). Both are public — no auth token exists yet at this point.
  validateAccountSetup: (token) =>
    request('/api/auth/account-setup/validate', {
      method: 'POST',
      body: JSON.stringify({ token }),
      retryAfterRefresh: false
    }),

  completeAccountSetup: (token, password) =>
    request('/api/auth/account-setup/complete', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
      retryAfterRefresh: false
    }),

  getSuperAdminDashboard: () => request('/api/super-admin/dashboard'),

  getSystemRoutes: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/routes${query ? `?${query}` : ''}`);
  },

  createSystemRoute: (payload) =>
    request('/api/routes', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateSystemRoute: (routeId, payload) =>
    request(`/api/routes/${routeId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  toggleSystemRouteStatus: (routeId) =>
    request(`/api/routes/${routeId}/toggle`, {
      method: 'PATCH'
    }),

  deleteSystemRoute: (routeId) =>
    request(`/api/routes/${routeId}`, {
      method: 'DELETE'
    }),

  getOperationsOverview: () => request('/api/super-admin/operations'),

  getOperationManagerDetail: (managerId) => request(`/api/super-admin/operations/${managerId}`),

  getManagers: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/super-admin/managers${query ? `?${query}` : ''}`);
  },

  createManager: (payload) =>
    request('/api/super-admin/managers', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateManager: (managerId, payload) =>
    request(`/api/super-admin/managers/${managerId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  updateManagerStatus: (managerId, payload) =>
    request(`/api/super-admin/managers/${managerId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  deleteManager: (managerId) =>
    request(`/api/super-admin/managers/${managerId}`, {
      method: 'DELETE'
    }),

  resetManagerPassword: (managerId, payload) =>
    request(`/api/super-admin/managers/${managerId}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  assignVehiclesToManager: (managerId, vehicleIds) =>
    request(`/api/super-admin/managers/${managerId}/assign-vehicles`, {
      method: 'PATCH',
      body: JSON.stringify({ vehicleIds })
    }),

  getPendingVehicleRequests: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/super-admin/vehicle-requests${query ? `?${query}` : ''}`);
  },

  reviewVehicleRequest: (requestId, payload) =>
    request(`/api/super-admin/vehicle-requests/${requestId}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  getAuditLogs: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/super-admin/audit-logs${query ? `?${query}` : ''}`);
  },

  updateVehicle: (vehicleId, payload) =>
    request(`/api/vehicle/${vehicleId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  getManagerDashboard: () => request('/api/manager/dashboard'),

  getVehicleRoutes: () => request('/api/vehicle/routes'),

  getManagerVehicles: () => request('/api/manager/vehicles'),

  // Current position for every vehicle the authenticated manager owns. The
  // tracking page keeps this as a polling fallback while one selected vehicle
  // receives lower-latency updates over Socket.IO.
  getManagerFleetLive: () => request('/api/manager/vehicles/live'),

  // The manager's own notices (the Topbar bell): a rider leaving or coming back
  // because of an account deletion. Same /api/notifications routes the apps use;
  // the backend scopes them to the signed-in manager.
  getNotifications: ({ limit = 20 } = {}) => request(`/api/notifications?limit=${limit}`),

  getUnreadNotificationCount: () => request('/api/notifications/count/unread'),

  markNotificationRead: (notificationId) =>
    request(`/api/notifications/${notificationId}/read`, { method: 'PUT' }),

  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'PUT' }),

  getManagerVehicleById: (vehicleId) => request(`/api/manager/vehicles/${vehicleId}`),

  updateManagerVehicle: (vehicleId, payload) =>
    request(`/api/manager/vehicles/${vehicleId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  // A manager's first vehicle is created outright. Every vehicle after that is
  // submitted as a request a super admin must approve — same endpoint, the
  // response shape tells you which happened (data.vehicle vs a pending request).
  createManagerVehicle: (payload) =>
    request('/api/manager/vehicle-accounts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  requestDeleteVehicle: (vehicleId, payload) =>
    request(`/api/manager/vehicles/${vehicleId}/delete-request`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getManagerRequests: () => request('/api/manager/requests'),

  resetManagerVehicleAccountPassword: (vehicleId, payload) =>
    request(`/api/manager/vehicle-accounts/${vehicleId}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // Public routes + this manager's own named (ACTIVE) private custom routes —
  // the correct source for any "assign a route to my vehicle" dropdown.
  getManagerAssignableRoutes: () => request('/api/manager/routes'),

  // Driver-recorded custom routes: progress, review and confirm.
  getManagerCustomRoutes: (status) =>
    request(`/api/manager/custom-routes${status ? `?status=${status}` : ''}`),
  getManagerCustomRoute: (routeId) => request(`/api/manager/custom-routes/${routeId}`),
  getCustomRoutePendingCount: () => request('/api/manager/custom-routes/count'),
  confirmCustomRoute: (routeId, payload) =>
    request(`/api/manager/custom-routes/${routeId}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  recordMoreRides: (routeId, extraRuns) =>
    request(`/api/manager/custom-routes/${routeId}/record-more`, {
      method: 'POST',
      body: JSON.stringify({ extraRuns })
    }),
  reRecordCustomRoute: (routeId) =>
    request(`/api/manager/custom-routes/${routeId}/rerecord`, { method: 'POST' }),

  // The full route document, including `managerId` and `qrEnabled`, which the
  // assignable-routes list leaves out.
  getRoute: (routeId) => request(`/api/routes/${routeId}`),

  // QR boarding is a per-route switch only the route's own manager may change.
  setManagerRouteQr: (routeId, qrEnabled) =>
    request(`/api/manager/routes/${routeId}/qr`, {
      method: 'PATCH',
      body: JSON.stringify({ qrEnabled })
    }),

  // The schools / universities / offices a driver can be attached to. Same list
  // the super admin assigns managers to.
  getManagerOrganizations: (serviceType) =>
    request(`/api/manager/organizations${serviceType ? `?serviceType=${serviceType}` : ''}`),

  createManagerOrganization: (payload) =>
    request('/api/manager/organizations', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getManagerDrivers: () => request('/api/manager/drivers'),

  getManagerShuttles: () => request('/api/manager/shuttles'),
  createManagerShuttle: (payload) => request('/api/manager/shuttles', {
    method: 'POST', body: JSON.stringify(payload),
  }),
  updateManagerShuttle: (shuttleId, payload) => request(`/api/manager/shuttles/${shuttleId}`, {
    method: 'PATCH', body: JSON.stringify(payload),
  }),
  updateShuttleAssignment: (shuttleId, payload) =>
    request(`/api/manager/shuttles/${shuttleId}/assignment`, {
      method: 'PUT', body: JSON.stringify(payload),
    }),
  getShuttleEnrollmentKey: (shuttleId) =>
    request(`/api/manager/shuttles/${shuttleId}/enrollment-key`),
  rotateShuttleEnrollmentKey: (shuttleId) =>
    request(`/api/manager/shuttles/${shuttleId}/enrollment-key/rotate`, { method: 'POST' }),
  revertShuttleEnrollmentKey: (shuttleId) =>
    request(`/api/manager/shuttles/${shuttleId}/enrollment-key/revert`, { method: 'POST' }),

  createManagerDriver: (payload) =>
    request('/api/manager/drivers', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateManagerDriver: (driverId, payload) =>
    request(`/api/manager/drivers/${driverId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  deleteManagerDriver: (driverId) =>
    request(`/api/manager/drivers/${driverId}`, {
      method: 'DELETE'
    }),

  resetManagerDriverPassword: (driverId, password) =>
    request(`/api/manager/drivers/${driverId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password })
    }),

  // Returns the driver's password in the clear. Every call is audit-logged
  // server-side, so never call it to prefetch or to populate a list — only in
  // direct response to a manager asking for one specific driver.
  getManagerDriverPassword: (driverId) =>
    request(`/api/manager/drivers/${driverId}/password`),

  getDriverEnrollmentKey: (driverId) =>
    request(`/api/manager/drivers/${driverId}/enrollment-key`),

  rotateDriverEnrollmentKey: (driverId) =>
    request(`/api/manager/drivers/${driverId}/enrollment-key/rotate`, {
      method: 'POST'
    }),

  revertDriverEnrollmentKey: (driverId) =>
    request(`/api/manager/drivers/${driverId}/enrollment-key/revert`, {
      method: 'POST'
    }),

  // Passengers who redeemed a private driver's key wait here for a decision.
  // `status=ACTIVE` turns the same endpoint into the enrolled roster, and
  // `driverId` narrows it to one driver (404 if the caller does not own them).
  getEnrollmentRequests: (status = 'PENDING', driverId = '', shuttleId = '') =>
    request(`/api/manager/enrollment-requests?status=${encodeURIComponent(status)}`
      + (driverId ? `&driverId=${encodeURIComponent(driverId)}` : '')
      + (shuttleId ? `&shuttleId=${encodeURIComponent(shuttleId)}` : '')),

  getEnrollmentRequestCount: () => request('/api/manager/enrollment-requests/count'),

  approveEnrollmentRequest: (id) =>
    request(`/api/manager/enrollment-requests/${id}/approve`, {
      method: 'POST'
    }),

  rejectEnrollmentRequest: (id) =>
    request(`/api/manager/enrollment-requests/${id}/reject`, {
      method: 'POST'
    }),

  // Takes an already-enrolled rider back off their driver. ACTIVE only: a still
  // queued request is declined instead, and the server 409s if asked otherwise.
  removeEnrollment: (id) =>
    request(`/api/manager/enrollment-requests/${id}`, {
      method: 'DELETE'
    }),

  getManagerEnrollmentSchema: () => request('/api/manager/organization/enrollment-schema'),
  updateManagerEnrollmentSchema: (fields) =>
    request('/api/manager/organization/enrollment-schema', { method: 'PUT', body: JSON.stringify({ fields }) }),
  getOrganizations: () => request('/api/super-admin/organizations'),
  getOrganizationEnrollmentSchema: (organizationId) =>
    request(`/api/super-admin/organizations/${organizationId}/enrollment-schema`),
  updateOrganizationEnrollmentSchema: (organizationId, fields) =>
    request(`/api/super-admin/organizations/${organizationId}/enrollment-schema`, {
      method: 'PUT',
      body: JSON.stringify({ fields })
    }),

  // Registered driver/rider app builds (APK/TestFlight links) a super-admin
  // manages from the Releases page. The public landing page's own fetch for
  // `/api/app-releases/latest` deliberately bypasses this object — see
  // src/pages/landing/useAppDownloadLinks.js.
  getAppReleases: () => request('/api/app-releases'),
  getAppReleaseHistory: (app) => request(`/api/app-releases/history?app=${encodeURIComponent(app)}`),
  createAppRelease: (payload) =>
    request('/api/app-releases', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateAppReleaseStatus: (id, isActive) =>
    request(`/api/app-releases/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive })
    })
};
