import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { ColorModeProvider } from '../theme/ColorMode';
import App, { LoginShell } from '../App';
import { adminApi } from '../api';
import { writeStoredAuth, readStoredAuth } from '../lib/authSession';

// App.jsx owns the most important auth logic in the app: which route tree a
// role sees (ProtectedShell), login submission + role validation + post-login
// navigation (LoginShell), session hydration/silent-refresh on load, and
// logout. Every page component it routes to is stubbed out here so this file
// exercises ONLY that routing/auth logic, not each page's own data fetching.

vi.mock('../api', () => ({
  adminApi: {
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn()
  }
}));

vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast, Toaster: () => null };
});

vi.mock('../pages/DashboardPage', () => ({ DashboardPage: () => <div>dashboard-stub</div> }));
vi.mock('../pages/ManagersPage', () => ({ ManagersPage: () => <div>managers-stub</div> }));
vi.mock('../pages/OperationsPage', () => ({ OperationsPage: () => <div>operations-stub</div> }));
vi.mock('../pages/RoutesPage', () => ({ RoutesPage: () => <div>routes-stub</div> }));
vi.mock('../pages/releases/AppReleasesPage', () => ({ AppReleasesPage: () => <div>releases-stub</div> }));
vi.mock('../pages/SettingsPage', async () => {
  const { useOutletContext } = await import('react-router-dom');
  return {
    SettingsPage: () => {
      const { onUserUpdate } = useOutletContext();
      return (
        <button type="button" onClick={() => onUserUpdate({ name: 'New Name' })}>settings-stub</button>
      );
    }
  };
});
vi.mock('../pages/ManagerDashboardPage', () => ({
  ManagerDashboardPage: () => <div>manager-dashboard-stub</div>
}));
vi.mock('../pages/ManagerVehiclesPage', () => ({
  ManagerVehiclesPage: () => <div>manager-vehicles-stub</div>
}));
vi.mock('../pages/ManagerTrackingPage', () => ({
  ManagerTrackingPage: () => <div>manager-tracking-stub</div>
}));
vi.mock('../pages/ManagerAccountsPage', () => ({
  ManagerAccountsPage: () => <div>manager-accounts-stub</div>
}));
vi.mock('../pages/ManagerSettingsPage', () => ({
  ManagerSettingsPage: () => <div>manager-settings-stub</div>
}));
vi.mock('../pages/StyleGuidePage', () => ({ StyleGuidePage: () => <div>styleguide-stub</div> }));

function renderApp(initialPath = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ColorModeProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <App />
        </MemoryRouter>
      </ColorModeProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.clearAllMocks();
});

// The landing page is a lazy chunk; under a full parallel run its first import
// can outlast findBy's default 1s, so these wait for it explicitly.
const LANDING_WAIT = { timeout: 10000 };

describe('App — the root path', () => {
  it('shows the public landing page to a signed-out visitor', async () => {
    renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: /where.s the shuttle/i }, LANDING_WAIT)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^sign in$/i })).not.toBeInTheDocument();
  });

  it('keeps a stored session whose role this portal does not serve on the landing page', async () => {
    writeStoredAuth({ token: 'x-token', user: { role: 'passenger' } }, true);

    renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: /where.s the shuttle/i }, LANDING_WAIT)
    ).toBeInTheDocument();
  });
}, 20000);

describe('App — unauthenticated', () => {
  it('shows the login form when there is no stored session', async () => {
    renderApp('/dashboard');

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Manager Email/i)).toHaveAttribute('placeholder', 'manager@pingo.lk');
  });

  // The old manager invite page at /activate was removed: the backend no longer
  // issues setup links. An old link now lands on the login form like any other
  // unknown path, with no password-setup form.
  it('sends an old /activate invite link to the login form, not a password-setup page', async () => {
    renderApp('/activate?token=old-invite-token');

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.queryByText(/activate your account/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/new password/i)).not.toBeInTheDocument();
  });
});

describe('App — LoginShell', () => {
  it('logs a super-admin in and navigates to the super-admin dashboard', async () => {
    adminApi.login.mockResolvedValueOnce({
      token: 'sa-token',
      user: { role: 'super-admin', email: 'admin@trackme.com' }
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'admin@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
    expect(readStoredAuth().user.role).toBe('super-admin');
  });

  it('logs a manager in and navigates to the manager dashboard', async () => {
    adminApi.login.mockResolvedValueOnce({
      token: 'mgr-token',
      user: { role: 'admin', email: 'manager@trackme.com' }
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'manager@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('manager-dashboard-stub')).toBeInTheDocument();
  });

  it('rejects a login response for a role this portal does not serve, without storing a session', async () => {
    adminApi.login.mockResolvedValueOnce({
      token: 'rider-token',
      user: { role: 'rider', email: 'rider@trackme.com' }
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'rider@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/reserved for authorized pingo administrative accounts/i)).toBeInTheDocument();
    expect(readStoredAuth()).toBeNull();
  });

  it('shows the backend error message when login itself fails', async () => {
    adminApi.login.mockRejectedValueOnce(new Error('Invalid email or password'));
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'nobody@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  // Wrong credentials and a deactivated account are different problems needing
  // different next steps (retry the password vs. contact an admin) — the
  // backend already sends a distinct message for each (authController.js's
  // login: 401 "Invalid email or password" vs. 403 "Account has been
  // deactivated..."), and handleLogin's catch renders err.message verbatim
  // with no normalization, so the two must never collapse into one generic
  // string (issue #70).
  it('shows a distinct, actionable message for a deactivated account, different from a wrong-password message', async () => {
    const deactivatedError = new Error('Account has been deactivated. Contact super admin.');
    deactivatedError.status = 403;
    adminApi.login.mockRejectedValueOnce(deactivatedError);
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'suspended@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'correct-but-deactivated');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText('Account has been deactivated. Contact super admin.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Invalid email or password')).not.toBeInTheDocument();
  });

  // Same pass-through as issue #70 above, extended to the other two cases
  // issue #26 called out: a 429 lockout needs a "please wait" message, not a
  // password-retry prompt, and a 5xx must never be mistaken for a credentials
  // problem.
  it('shows a "please wait" message for a rate-limit lockout, not a credentials error', async () => {
    const rateLimitError = new Error('Too many attempts. Please wait a minute and try again.');
    rateLimitError.status = 429;
    adminApi.login.mockRejectedValueOnce(rateLimitError);
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'admin@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText('Too many attempts. Please wait a minute and try again.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Invalid email or password')).not.toBeInTheDocument();
  });

  it('shows the server-error message for a 5xx login failure, distinct from the credentials/lockout cases', async () => {
    const serverError = new Error('Request failed');
    serverError.status = 500;
    adminApi.login.mockRejectedValueOnce(serverError);
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'admin@trackme.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Request failed')).toBeInTheDocument();
    expect(screen.queryByText('Invalid email or password')).not.toBeInTheDocument();
  });

  it('redirects an already-authenticated super-admin away from /login to their dashboard', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin' } }, true);

    renderApp('/login');

    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
  });
});

describe('App — ProtectedShell role scoping', () => {
  it('a manager cannot reach a super-admin-only path — sees NotFound instead', async () => {
    writeStoredAuth({ token: 'mgr-token', user: { role: 'admin' } }, true);

    renderApp('/dashboard');

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByText('dashboard-stub')).not.toBeInTheDocument();
  });

  it('a super-admin cannot reach a manager-only path — sees NotFound instead', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin' } }, true);

    renderApp('/manager/dashboard');

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByText('manager-dashboard-stub')).not.toBeInTheDocument();
  });

  it('a super-admin can reach the app releases route', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin' } }, true);

    renderApp('/releases');

    expect(await screen.findByText('releases-stub')).toBeInTheDocument();
  });

  it('a manager cannot reach the app releases route — sees NotFound instead', async () => {
    writeStoredAuth({ token: 'mgr-token', user: { role: 'admin' } }, true);

    renderApp('/releases');

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByText('releases-stub')).not.toBeInTheDocument();
  });

  it('a manager sees their own dashboard at their own route', async () => {
    writeStoredAuth({ token: 'mgr-token', user: { role: 'admin' } }, true);

    renderApp('/manager/dashboard');

    expect(await screen.findByText('manager-dashboard-stub')).toBeInTheDocument();
  });

  it('a manager can reach the live tracking route', async () => {
    writeStoredAuth({ token: 'mgr-token', user: { role: 'admin' } }, true);

    renderApp('/manager/tracking');

    expect(await screen.findByText('manager-tracking-stub')).toBeInTheDocument();
  });

  it('redirects an authenticated super-admin from the root path to their dashboard', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin' } }, true);

    renderApp('/');

    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
  });

  it('redirects an authenticated manager from the root path to their dashboard', async () => {
    writeStoredAuth({ token: 'mgr-token', user: { role: 'admin' } }, true);

    renderApp('/');

    expect(await screen.findByText('manager-dashboard-stub')).toBeInTheDocument();
  });
});

describe('App — session hydration on load', () => {
  it('silently refreshes a stored session that has a refreshToken', async () => {
    writeStoredAuth(
      { token: 'stale-token', refreshToken: 'refresh-1', user: { role: 'super-admin' } },
      true
    );
    adminApi.refreshSession.mockResolvedValueOnce({ token: 'fresh-token', user: { role: 'super-admin' } });

    renderApp('/dashboard');

    await waitFor(() => expect(adminApi.refreshSession).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
  });

  it('goes to sign-in when the session was signed out while it was being restored', async () => {
    writeStoredAuth(
      { token: 'stale-token', refreshToken: 'refresh-1', user: { role: 'super-admin' } },
      true
    );
    adminApi.refreshSession.mockResolvedValueOnce(null);

    renderApp('/dashboard');

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('logs the user out when the refresh call is genuinely rejected (401/403)', async () => {
    writeStoredAuth(
      { token: 'stale-token', refreshToken: 'dead-refresh', user: { role: 'super-admin' } },
      true
    );
    const rejection = new Error('Refresh token expired');
    rejection.status = 401;
    adminApi.refreshSession.mockRejectedValueOnce(rejection);

    renderApp('/dashboard');

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(readStoredAuth()).toBeNull();
  });

  it('keeps the existing session when the refresh fails due to a network error (no status), instead of logging out', async () => {
    writeStoredAuth(
      { token: 'stale-token', refreshToken: 'refresh-1', user: { role: 'super-admin' } },
      true
    );
    adminApi.refreshSession.mockRejectedValueOnce(new Error('Failed to fetch')); // no .status

    renderApp('/dashboard');

    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
    expect(readStoredAuth()).not.toBeNull();
  });

  it('shows a restoring-session loading state while a pending refresh call is in flight', async () => {
    writeStoredAuth(
      { token: 'stale-token', refreshToken: 'refresh-1', user: { role: 'super-admin' } },
      true
    );
    let resolveRefresh;
    adminApi.refreshSession.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRefresh = resolve;
      })
    );

    renderApp('/dashboard');

    expect(screen.getByText(/restoring session/i)).toBeInTheDocument();

    resolveRefresh({ token: 'fresh-token', user: { role: 'super-admin' } });
    expect(await screen.findByText('dashboard-stub')).toBeInTheDocument();
  });
});

describe('App — logout', () => {
  it('clears the session and returns to the login screen when Sign out is clicked', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin', email: 'admin@trackme.com' } }, true);
    const user = userEvent.setup();
    renderApp('/dashboard');

    await screen.findByText('dashboard-stub');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(readStoredAuth()).toBeNull();
  });

  it('asks the server to revoke the session it is signing out of', async () => {
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin' } }, true);
    const user = userEvent.setup();
    renderApp('/dashboard');

    await screen.findByText('dashboard-stub');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(adminApi.logout).toHaveBeenCalledWith(expect.objectContaining({ token: 'sa-token' }));
  });

  it('wipes the persisted query cache on logout, so the next manager to sign in on this browser never sees stale rows', async () => {
    // Regression test for the leak the audit flagged in §7.1: without this,
    // Manager B could briefly see Manager A's cached vehicles/drivers before
    // their own fetches land. Seed the storage key the persister writes to
    // directly, since exercising a real fetch+persist cycle isn't needed to
    // prove logout clears it.
    window.localStorage.setItem(
      'trackme-admin-query-cache',
      JSON.stringify({ clientState: { queries: [], mutations: [] } })
    );
    writeStoredAuth({ token: 'sa-token', user: { role: 'super-admin', email: 'admin@trackme.com' } }, true);
    const user = userEvent.setup();
    renderApp('/dashboard');

    await screen.findByText('dashboard-stub');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    await screen.findByRole('button', { name: /sign in/i });
    expect(window.localStorage.getItem('trackme-admin-query-cache')).toBeNull();
  });
});

describe('App — remember me and token rotation (issue #143)', () => {
  it.each([
    ['ticked', 0, true],
    ['unticked', 1, false],
  ])('tells the backend when Remember me is %s', async (_label, clicks, rememberMe) => {
    adminApi.login.mockResolvedValueOnce({ token: 'sa-token', user: { role: 'super-admin' } });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText(/^Manager Email/i), 'admin@pingo.lk');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    if (clicks) await user.click(screen.getByRole('checkbox', { name: /remember me/i }));
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await screen.findByText('dashboard-stub');
    expect(adminApi.login).toHaveBeenCalledWith('admin@pingo.lk', 'secret123', rememberMe);
  });

  it('saving a profile change keeps tokens that were rotated after the app loaded', async () => {
    writeStoredAuth({ token: 'access-1', user: { role: 'super-admin', name: 'Old' } }, true);
    const user = userEvent.setup();
    renderApp('/settings');
    const save = await screen.findByRole('button', { name: 'settings-stub' });

    // A background refresh replaces the stored pair while the page is open.
    writeStoredAuth(
      { token: 'access-2', refreshToken: 'refresh-2', user: { role: 'super-admin', name: 'Old' } },
      true
    );
    await user.click(save);

    expect(readStoredAuth()).toMatchObject({
      token: 'access-2', refreshToken: 'refresh-2', user: { name: 'New Name' }
    });
  });
});

describe('LoginShell — session-expired message via query param (issue #46)', () => {
  function renderLoginShell(initialEntry = '/login') {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <LoginShell auth={null} setAuth={vi.fn()} />
      </MemoryRouter>
    );
  }

  it('shows no message by default', () => {
    renderLoginShell('/login');
    expect(screen.queryByText(/session expired/i)).not.toBeInTheDocument();
  });

  it('shows a session-expired message when redirected here after a dead session', () => {
    renderLoginShell('/login?reason=session_expired');
    expect(screen.getByText(/your session expired.*please sign in again/i)).toBeInTheDocument();
  });
});
