import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const socket = { emit: vi.fn() };
  return { socket, io: vi.fn(() => socket) };
});

vi.mock('socket.io-client', () => ({ io: mocks.io }));
vi.mock('@/lib/apiMode', () => ({ getApiBaseUrl: () => 'http://tracking.test' }));
const stored = vi.hoisted(() => ({ value: { token: 'access-token' } }));
vi.mock('@/lib/authSession', () => ({ readStoredAuth: () => stored.value }));

import {
  createTrackingSocket,
  subscribeVehicle,
  unsubscribeVehicle,
} from '@/lib/tracking-socket';

describe('tracking socket contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens an authenticated websocket against the active API mode', () => {
    expect(createTrackingSocket()).toBe(mocks.socket);
    expect(mocks.io).toHaveBeenCalledWith('http://tracking.test', {
      transports: ['websocket'],
      auth: expect.any(Function),
    });
  });

  it('reads the newest stored token on every (re)connect', () => {
    createTrackingSocket();
    const { auth } = mocks.io.mock.calls[0][1];
    const cb = vi.fn();
    auth(cb);
    expect(cb).toHaveBeenLastCalledWith({ token: 'access-token' });
    stored.value = { token: 'rotated-token' };
    auth(cb);
    expect(cb).toHaveBeenLastCalledWith({ token: 'rotated-token' });
  });

  it('subscribes and unsubscribes with the vehicle-scoped event names', () => {
    const ack = vi.fn();
    subscribeVehicle(mocks.socket, 'VH-001', ack);
    unsubscribeVehicle(mocks.socket, 'VH-001', ack);

    expect(mocks.socket.emit).toHaveBeenNthCalledWith(1, 'vehicle:subscribe', { vehicleId: 'VH-001' }, ack);
    expect(mocks.socket.emit).toHaveBeenNthCalledWith(2, 'vehicle:unsubscribe', { vehicleId: 'VH-001' }, ack);
  });
});
