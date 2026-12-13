/**
 * Central query-key factory. Every hook derives its keys from here so that
 * mutations can invalidate precisely and no page hardcodes a key string.
 */
export const qk = {
  dashboard: {
    superAdmin: () => ['dashboard', 'super-admin'],
    manager: () => ['dashboard', 'manager'],
  },
  operations: {
    overview: () => ['operations', 'overview'],
    managerDetail: (managerId) => ['operations', 'manager', managerId],
    audit: (params = {}) => ['operations', 'audit', params],
  },
  managers: {
    all: () => ['managers'],
    list: (params = {}) => ['managers', params],
  },
  vehicleRequests: {
    all: () => ['vehicle-requests'],
    pending: (params = {}) => ['vehicle-requests', 'pending', params],
  },
  systemRoutes: {
    all: () => ['system-routes'],
    list: (params = {}) => ['system-routes', params],
  },
  customRoutes: {
    all: () => ['custom-routes'],
    list: (status = 'all') => ['custom-routes', 'list', status],
    detail: (routeId) => ['custom-routes', 'detail', routeId],
    count: () => ['custom-routes', 'count'],
  },
  // Not under 'routes': that prefix already holds the assignable-routes list.
  routeDetail: (routeId) => ['route-detail', routeId],
  vehicles: {
    all: () => ['vehicles'],
    manager: () => ['vehicles', 'manager'],
    managerLive: () => ['vehicles', 'manager', 'live'],
    byId: (vehicleId) => ['vehicles', vehicleId],
    assignableRoutes: () => ['routes', 'assignable'],
    managerRequests: () => ['manager-requests'],
  },
  organizations: {
    all: () => ['organizations'],
    byServiceType: (serviceType) => ['organizations', serviceType || 'all'],
  },
  drivers: {
    all: () => ['drivers'],
    list: () => ['drivers', 'list'],
    enrollmentKey: (driverId) => ['drivers', driverId, 'enrollment-key'],
  },
  shuttles: {
    all: () => ['shuttles'],
    list: () => ['shuttles', 'list'],
    enrollmentKey: (shuttleId) => ['shuttles', shuttleId, 'enrollment-key'],
  },
  enrollmentRequests: {
    all: () => ['enrollment-requests'],
    // Keyed by driver as well as status, so one driver's roster and the full
    // list are cached separately instead of overwriting each other.
    list: (status = 'PENDING', driverId = '', shuttleId = '') =>
      ['enrollment-requests', 'list', status, driverId || 'all', shuttleId || 'all'],
    count: () => ['enrollment-requests', 'count'],
  },
  enrollmentSchema: {
    manager: () => ['enrollment-schema', 'manager'],
    organization: (organizationId) => ['enrollment-schema', 'organization', organizationId],
  },
  appReleases: {
    all: () => ['app-releases'],
    list: () => ['app-releases', 'list'],
    history: (app) => ['app-releases', 'history', app],
  },
  // The manager's notification bell (Topbar).
  notifications: {
    all: () => ['notifications'],
    list: () => ['notifications', 'list'],
    unread: () => ['notifications', 'unread'],
  },
};
