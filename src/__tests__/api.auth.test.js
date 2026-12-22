import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { adminApi } from '../api';
import { writeStoredAuth, readStoredAuth } from '../lib/authSession';
import { API_MODES, setApiMode } from '../lib/apiMode';

// Exercises api.js's internal request()/refresh-retry/handleUnauthorized logic
// directly, through the public adminApi methods, with a mocked global fetch.
// Every other test file in this app mocks `adminApi` wholesale — this file is
// deliberately the one place that does NOT, so the actual HTTP/refresh layer
// gets real coverage.

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body)
});

const originalLocation = window.location;
let locationAssignSpy;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  global.fetch = vi.fn();

  locationAssignSpy = vi.fn();
  // jsdom's window.location.assign isn't directly spy-able (non-configurable
  // property on the real Location object), so swap the whole object out.
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, assign: locationAssignSpy }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation
  });
});

describe('api.js request layer', () => {
  it('attaches the stored access token as a Bearer header', async () => {
    writeStoredAuth({ token: 'my-access-token', user: { role: 'super-admin' } }, true);
    global.fetch.mockResolvedValueOnce(jsonResponse({ success: true, data: { managers: [] } }));

    await adminApi.getManagers();

    const [, options] = global.fetch.mock.calls[0];
    expect(options.headers.Authorization).toBe('Bearer my-access-token');
  });

  it('sends no Authorization header when there is no stored session', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ success: true, data: { managers: [] } }));

    await adminApi.getManagers();

    const [, options] = global.fetch.mock.calls[0];
    expect(options.headers.Authorization).toBeUndefined();
  });

  it('on a 401 for a retryable path: refreshes once, retries once, and returns the retried response', async () => {
    writeStoredAuth({ token: 'expired-token', refreshToken: 'refresh-1', user: { role: 'admin' } }, true);

    global.fetch
      .mockResolvedValueOnce(jsonResponse({ message: 'Not authorized, token failed' }, 401)) // original call
      .mockResolvedValueOnce(jsonResponse({ token: 'fresh-token', accessToken: 'fresh-token' }, 200)) // refresh call
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { managers: ['ok'] } }, 200)); // retried call

    const result = await adminApi.getManagers();

    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(result.data.managers).toEqual(['ok']);

    const [refreshUrl] = global.fetch.mock.calls[1];
    expect(refreshUrl).toContain('/api/auth/refresh-token');

    const [, retriedOptions] = global.fetch.mock.calls[2];
    expect(retriedOptions.headers.Authorization).toBe('Bearer fresh-token');

    // The refreshed token is now the one persisted for subsequent calls.
    expect(readStoredAuth().token).toBe('fresh-token');
  });

  it('does not attempt a refresh for a 401 on the login endpoint itself', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Invalid credentials' }, 401));

    await expect(adminApi.login('nobody@trackme.com', 'wrong')).rejects.toThrow('Invalid credentials');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('does not attempt a refresh when there is no refreshToken stored, even on a retryable path', async () => {
    writeStoredAuth({ token: 'expired-token', user: { role: 'admin' } }, true); // no refreshToken
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Not authorized, token failed' }, 401));

    await expect(adminApi.getManagers()).rejects.toThrow('Not authorized, token failed');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a revoked session', { code: 'SESSION_REVOKED', message: 'Session ended. Please sign in again.' }],
    ['a deleted account', { message: 'User not found' }],
  ])('sends the manager back to sign-in after %s, whatever the message says', async (_label, body) => {
    writeStoredAuth({ token: 'old-token', refreshToken: 'dead-refresh', user: { role: 'admin' } }, true);
    global.fetch
      .mockResolvedValueOnce(jsonResponse(body, 401))
      .mockResolvedValueOnce(jsonResponse({ message: 'Refresh token expired' }, 401));

    await expect(adminApi.getManagers()).rejects.toThrow(body.message);

    expect(readStoredAuth()).toBeNull();
    expect(locationAssignSpy).toHaveBeenCalledWith('/login?reason=session_expired');
  });

  it('does not treat a wrong password at sign-in as a session to end', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Invalid email or password' }, 401));

    await expect(adminApi.login('a@b.c', 'nope')).rejects.toThrow('Invalid email or password');
    expect(locationAssignSpy).not.toHaveBeenCalled();
  });

  it('when the refresh call itself fails, surfaces the ORIGINAL request error and clears the stored session', async () => {
    writeStoredAuth({ token: 'expired-token', refreshToken: 'dead-refresh', user: { role: 'admin' } }, true);

    global.fetch
      .mockResolvedValueOnce(jsonResponse({ message: 'Not authorized, token failed' }, 401)) // original call
      .mockResolvedValueOnce(jsonResponse({ message: 'Refresh token expired' }, 401)); // refresh call fails

    await expect(adminApi.getManagers()).rejects.toThrow('Not authorized, token failed');
    expect(global.fetch).toHaveBeenCalledTimes(2);

    // handleUnauthorized should have cleared the now-dead session.
    expect(readStoredAuth()).toBeNull();
    expect(locationAssignSpy).toHaveBeenCalledWith('/login?reason=session_expired');
  });

  // Issue #26: a failed refresh used to call handleUnauthorized twice for the
  // same 401 (once in the retry's catch, once more in the unconditional
  // isAuthFailure check right after) — two competing '/login' redirects
  // queued for one session expiry. Fixed by letting the catch fall through
  // to the single unified handler instead of calling it itself.
  it('calls handleUnauthorized exactly once for a single request whose refresh fails, not twice', async () => {
    writeStoredAuth({ token: 'expired-token', refreshToken: 'dead-refresh', user: { role: 'admin' } }, true);

    global.fetch
      .mockResolvedValueOnce(jsonResponse({ message: 'Not authorized, token failed' }, 401)) // original call
      .mockResolvedValueOnce(jsonResponse({ message: 'Refresh token expired' }, 401)); // refresh call fails

    await expect(adminApi.getManagers()).rejects.toThrow('Not authorized, token failed');

    expect(locationAssignSpy).toHaveBeenCalledTimes(1);
    expect(locationAssignSpy).toHaveBeenCalledWith('/login?reason=session_expired');
  });

  // Several requests can hit a dead session at once (e.g. a dashboard's
  // parallel queries) — each shares the one refresh call (issue #53), and
  // since that refresh fails only once, each of the N callers' catches now
  // falls through to its own single handleUnauthorized call. All redirect to
  // the same place, and the session ends up consistently cleared either way.
  it('several requests failing at the same moment a session expires all redirect to the same place, session left cleared', async () => {
    writeStoredAuth({ token: 'expired-token', refreshToken: 'dead-refresh', user: { role: 'admin' } }, true);

    global.fetch.mockImplementation((url) => {
      if (String(url).includes('/api/auth/refresh-token')) {
        return Promise.resolve(jsonResponse({ message: 'Refresh token expired' }, 401));
      }
      return Promise.resolve(jsonResponse({ message: 'Not authorized, token failed' }, 401));
    });

    const results = await Promise.allSettled([
      adminApi.getManagers(),
      adminApi.getManagers(),
      adminApi.getManagers(),
    ]);

    expect(results.every((r) => r.status === 'rejected')).toBe(true);

    // Only one refresh call for all three concurrent 401s (issue #53's
    // single-flight refresh) — confirms these really raced concurrently
    // rather than resolving one at a time.
    const refreshCalls = global.fetch.mock.calls.filter(([url]) => String(url).includes('/api/auth/refresh-token'));
    expect(refreshCalls).toHaveLength(1);

    expect(readStoredAuth()).toBeNull();
    for (const call of locationAssignSpy.mock.calls) {
      expect(call).toEqual(['/login?reason=session_expired']);
    }
    expect(locationAssignSpy.mock.calls.length).toBeGreaterThan(0);
  });

  // Issue #26: the 401/403 auth-failure path is well covered above; a 5xx is
  // the other half — a genuine server outage must never be mistaken for an
  // expired session and log the user out.
  it('a 5xx server error does not clear the session or redirect to /login', async () => {
    writeStoredAuth({ token: 'valid-token', refreshToken: 'refresh-1', user: { role: 'admin' } }, true);
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Internal server error' }, 500));

    await expect(adminApi.getManagers()).rejects.toThrow('Internal server error');

    expect(readStoredAuth()).not.toBeNull();
    expect(locationAssignSpy).not.toHaveBeenCalled();
  });

  it('a 403 that is not an auth-token message (permission-denied) does not clear the session', async () => {
    writeStoredAuth({ token: 'valid-token', refreshToken: 'refresh-1', user: { role: 'admin' } }, true);

    global.fetch
      .mockResolvedValueOnce(jsonResponse({ message: 'You do not have permission to do this' }, 403))
      .mockResolvedValueOnce(jsonResponse({ token: 'valid-token', accessToken: 'valid-token' }, 200))
      .mockResolvedValueOnce(jsonResponse({ message: 'You do not have permission to do this' }, 403));

    await expect(adminApi.getManagers()).rejects.toThrow('You do not have permission to do this');

    // handleUnauthorized's own message check means a non-token-related 403
    // does not clear a still-otherwise-valid session.
    expect(readStoredAuth()).not.toBeNull();
  });

  it.each([
    ['the network drops', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server errors', () => Promise.resolve(jsonResponse({ message: 'Bad gateway' }, 502))],
  ])('keeps the session when %s during a refresh', async (_label, refreshResult) => {
    writeStoredAuth({ token: 'expired-token', refreshToken: 'refresh-1', user: { role: 'admin' } }, true);
    global.fetch
      .mockResolvedValueOnce(jsonResponse({ message: 'Not authorized, token failed' }, 401))
      .mockImplementationOnce(refreshResult);

    await expect(adminApi.getManagers()).rejects.toThrow('Not authorized, token failed');

    expect(readStoredAuth().refreshToken).toBe('refresh-1');
    expect(locationAssignSpy).not.toHaveBeenCalled();
  });

  it('surfaces only the first field-validation error when the backend returns multiple', async () => {
    global.fetch.mockResolvedValueOnce(
      jsonResponse(
        {
          message: 'Validation failed',
          errors: [{ msg: 'Email is invalid' }, { msg: 'Name is required' }]
        },
        400
      )
    );

    await expect(adminApi.createManager({ email: 'bad', name: '' })).rejects.toThrow('Email is invalid');
  });

  it('falls back to data.message when there is no errors array', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Manager already exists' }, 409));

    await expect(adminApi.createManager({ email: 'x@y.com', name: 'X' })).rejects.toThrow(
      'Manager already exists'
    );
  });

  it('attaches error.status matching the HTTP response status', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Conflict' }, 409));

    try {
      await adminApi.createManager({ email: 'x@y.com', name: 'X' });
      throw new Error('expected createManager to reject');
    } catch (err) {
      expect(err.status).toBe(409);
    }
  });

  it('does not throw when the response body is not valid JSON', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input'))
    });

    await expect(adminApi.getManagers()).resolves.toEqual({});
  });

  it('requests go to the sandbox backend once Developer Mode\'s toggle is flipped on', async () => {
    setApiMode(API_MODES.SANDBOX);
    global.fetch.mockResolvedValueOnce(jsonResponse({ success: true, data: { managers: [] } }));

    await adminApi.getManagers();

    const [url] = global.fetch.mock.calls[0];
    expect(url).toMatch(/^http:\/\/localhost:5001\//);
  });

  it('always targets the primary backend outside a DEV build, even if sandbox was toggled on', async () => {
    setApiMode(API_MODES.SANDBOX);
    vi.stubEnv('DEV', false);
    global.fetch.mockResolvedValueOnce(jsonResponse({ success: true, data: { managers: [] } }));

    await adminApi.getManagers();

    const [url] = global.fetch.mock.calls[0];
    expect(url).toMatch(/^http:\/\/localhost:5000\//);
  });
});

describe('api.js sign-in and refresh-token rotation (issue #143)', () => {
  const seed = () => writeStoredAuth(
    { token: 'access-1', refreshToken: 'refresh-1', user: { role: 'admin' } },
    true
  );
  const rotated = { accessToken: 'access-2', refreshToken: 'refresh-2' };
  // What another tab leaves in storage after it has refreshed.
  const rotateElsewhere = () => writeStoredAuth(
    { token: 'access-9', refreshToken: 'refresh-9', user: { role: 'admin' } },
    true
  );

  afterEach(() => {
    delete window.navigator.locks;
  });

  it.each([true, false])('sends rememberMe=%s with the login request', async (rememberMe) => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ accessToken: 'a', user: { role: 'admin' } }));

    await adminApi.login('manager@pingo.lk', 'secret', rememberMe);

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      email: 'manager@pingo.lk', password: 'secret', rememberMe
    });
  });

  it('refreshSession stores the rotated pair and keeps the remember-me choice', async () => {
    seed();
    global.fetch.mockResolvedValueOnce(jsonResponse(rotated));

    const session = await adminApi.refreshSession();

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ refreshToken: 'refresh-1' });
    expect(session).toMatchObject({ token: 'access-2', refreshToken: 'refresh-2', rememberMe: true });
    expect(readStoredAuth()).toEqual(session);
  });

  it('refreshSession rejects with the HTTP status when the token is refused', async () => {
    seed();
    global.fetch.mockResolvedValueOnce(jsonResponse({ message: 'Invalid refresh token' }, 401));

    await expect(adminApi.refreshSession()).rejects.toMatchObject({ status: 401 });
  });

  it('uses the tokens from another tab when its own refresh loses the race', async () => {
    seed();
    global.fetch.mockImplementationOnce(() => {
      rotateElsewhere();
      return Promise.resolve(jsonResponse({ message: 'Invalid refresh token' }, 401));
    });

    await expect(adminApi.refreshSession()).resolves.toMatchObject({ refreshToken: 'refresh-9' });
    expect(readStoredAuth().refreshToken).toBe('refresh-9');
  });

  it('does not spend the old token if another tab refreshed while it waited for the lock', async () => {
    seed();
    const request = vi.fn((_name, task) => {
      rotateElsewhere();
      return Promise.resolve().then(task);
    });
    Object.defineProperty(window.navigator, 'locks', { configurable: true, value: { request } });

    await expect(adminApi.refreshSession()).resolves.toMatchObject({ refreshToken: 'refresh-9' });

    expect(request).toHaveBeenCalledWith('admin-auth-refresh', expect.any(Function));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('does not bring back a session that was signed out while the refresh was in flight', async () => {
    seed();
    global.fetch.mockImplementationOnce(() => {
      window.localStorage.clear();
      return Promise.resolve(jsonResponse(rotated));
    });

    await expect(adminApi.refreshSession()).resolves.toBeNull();
    expect(readStoredAuth()).toBeNull();
  });

  it('logout revokes the session on the server with the access token', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ success: true }));

    await adminApi.logout({ token: 'access-1', refreshToken: 'refresh-1' });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('/api/auth/logout');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer access-1');
  });

  it('logout refreshes an expired access token first, without storing the result', async () => {
    const expired = `x.${btoa(JSON.stringify({ exp: 1 }))}.x`;
    global.fetch
      .mockResolvedValueOnce(jsonResponse(rotated))
      .mockResolvedValueOnce(jsonResponse({ success: true }));

    await adminApi.logout({ token: expired, refreshToken: 'refresh-1' });

    expect(global.fetch.mock.calls[1][0]).toContain('/api/auth/logout');
    expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer access-2');
    expect(readStoredAuth()).toBeNull();
  });

  it.each([
    ['offline', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['refused', () => Promise.resolve(jsonResponse({ message: 'Not authorized, token failed' }, 401))],
  ])('logout never fails or redirects when %s', async (_label, result) => {
    global.fetch.mockImplementationOnce(result);

    await expect(adminApi.logout({ token: 'access-1' })).resolves.toBeUndefined();
    expect(locationAssignSpy).not.toHaveBeenCalled();
  });
});
