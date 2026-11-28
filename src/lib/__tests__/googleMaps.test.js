import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The module remembers that it has warned, so each test imports a fresh copy.
async function loadGetKey() {
  vi.resetModules();
  const { getGoogleMapsApiKey } = await import('../googleMaps');
  return getGoogleMapsApiKey;
}

describe('getGoogleMapsApiKey', () => {
  let warn;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('VITE_GOOGLE_MAPS_KEY', '');
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
  });

  it('returns the configured key without warning', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_GOOGLE_MAPS_KEY', 'browser-key');
    const getKey = await loadGetKey();

    expect(getKey()).toBe('browser-key');
    expect(warn).not.toHaveBeenCalled();
  });

  it('accepts the compatibility alias', async () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'alias-key');
    const getKey = await loadGetKey();

    expect(getKey()).toBe('alias-key');
  });

  it('warns once, naming the variable, when a production build has no key', async () => {
    vi.stubEnv('PROD', true);
    const getKey = await loadGetKey();

    expect(getKey()).toBe('');
    expect(getKey()).toBe('');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('VITE_GOOGLE_MAPS_KEY');
  });

  it('stays quiet outside a production build', async () => {
    vi.stubEnv('PROD', false);
    const getKey = await loadGetKey();

    expect(getKey()).toBe('');
    expect(warn).not.toHaveBeenCalled();
  });
});
