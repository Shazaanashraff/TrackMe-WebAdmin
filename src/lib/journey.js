// A shuttle can run two custom routes: the morning Pickup (homes to school) and the
// afternoon Drop (school to homes). The backend tags each route with `direction` and
// links the two with `pairedRouteId`, but defaults every route to PICKUP, so a vehicle
// with a single route would read "Pickup" too. Only name the journey when it is a Drop,
// or a Pickup that has its Drop; otherwise there is nothing to tell apart.
export function journeyLabel(route) {
  if (!route) return null;
  if (route.direction === 'DROP') return 'Drop';
  if (route.direction === 'PICKUP' && route.pairedRouteId) return 'Pickup';
  return null;
}

export const JOURNEY_HINT = { Pickup: 'Home to school', Drop: 'School to home' };
