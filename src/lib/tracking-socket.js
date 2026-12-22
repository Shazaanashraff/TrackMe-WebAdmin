import { io } from 'socket.io-client';
import { getApiBaseUrl } from './apiMode';
import { readStoredAuth } from './authSession';

export const TRACKING_EVENTS = Object.freeze({
  subscribe: 'vehicle:subscribe',
  unsubscribe: 'vehicle:unsubscribe',
  update: 'vehicle:update',
  status: 'vehicle:status',
});

// `auth` is a function so every reconnect reads the current token. Access
// tokens rotate every 15 minutes; a fixed token made the socket fail its next
// reconnect and the page fall back to 30-second polling.
export function createTrackingSocket() {
  return io(getApiBaseUrl(), {
    transports: ['websocket'],
    auth: (callback) => {
      const stored = readStoredAuth();
      callback({ token: stored?.token || stored?.accessToken || '' });
    },
  });
}

export function subscribeVehicle(socket, vehicleId, callback) {
  socket.emit(TRACKING_EVENTS.subscribe, { vehicleId }, callback);
}

export function unsubscribeVehicle(socket, vehicleId, callback) {
  if (!vehicleId) return;
  socket.emit(TRACKING_EVENTS.unsubscribe, { vehicleId }, callback);
}
