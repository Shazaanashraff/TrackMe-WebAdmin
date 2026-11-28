import { expect, test } from '@playwright/test';
import { mockAuthBackend, mockSuperAdminDashboardBackend, mockManagerBackend } from './helpers';

// Real click-through coverage of the login form itself: typing credentials and
// clicking submit, for both account types this portal serves, plus the
// session-expiry redirect it shares the same storage/handler with. Every
// other spec bypasses this via `loginAsManager`/`loginAsSuperAdmin` — this is
// the one place the actual login flow gets driven end to end.

test.describe('Login', () => {
  test('a super-admin signs in and lands on the super-admin dashboard', async ({ page }) => {
    await mockAuthBackend(page, {
      loginResponse: {
        body: {
          success: true,
          token: 'e2e-sa-token',
          user: { _id: 'sa-1', name: 'E2E Admin', email: 'admin@trackme.com', role: 'super-admin' },
        },
      },
    });
    await mockSuperAdminDashboardBackend(page);

    await page.goto('/login');
    await page.getByLabel(/manager email/i).fill('admin@trackme.com');
    await page.getByLabel(/^password/i).fill('secret123');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('a manager signs in and lands on the manager overview', async ({ page }) => {
    await mockAuthBackend(page, {
      loginResponse: {
        body: {
          success: true,
          token: 'e2e-mgr-token',
          user: { _id: 'mgr-1', name: 'E2E Manager', email: 'manager@trackme.com', role: 'admin' },
        },
      },
    });
    await mockManagerBackend(page);

    await page.goto('/login');
    await page.getByLabel(/manager email/i).fill('manager@trackme.com');
    await page.getByLabel(/^password/i).fill('secret123');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/manager\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'E2E Manager' })).toBeVisible();
  });

  test('invalid credentials show an inline error and keep the user on the login page', async ({ page }) => {
    await mockAuthBackend(page, {
      loginResponse: { status: 401, body: { success: false, message: 'Invalid email or password' } },
    });

    await page.goto('/login');
    await page.getByLabel(/manager email/i).fill('nobody@trackme.com');
    await page.getByLabel(/^password/i).fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a role this portal does not serve is rejected client-side, even with a 200 response', async ({ page }) => {
    await mockAuthBackend(page, {
      loginResponse: {
        body: {
          success: true,
          token: 'e2e-rider-token',
          user: { _id: 'rider-1', name: 'Some Rider', email: 'rider@trackme.com', role: 'rider' },
        },
      },
    });

    await page.goto('/login');
    await page.getByLabel(/manager email/i).fill('rider@trackme.com');
    await page.getByLabel(/^password/i).fill('secret123');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText(/reserved for authorized pingo administrative accounts/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('Remember me and token rotation (issue #143)', () => {
  const manager = { _id: 'mgr-1', name: 'E2E Manager', email: 'manager@pingo.lk', role: 'admin' };

  test('Remember me reaches the backend, and signing out revokes the session', async ({ page }) => {
    await mockAuthBackend(page, {
      loginResponse: { body: { success: true, token: 'e2e-mgr-token', user: manager } },
    });
    await mockManagerBackend(page);

    await page.goto('/login');
    await page.getByLabel(/manager email/i).fill(manager.email);
    await page.getByLabel(/^password/i).fill('secret123');
    const login = page.waitForRequest(
      (request) => request.url().endsWith('/api/auth/login') && request.method() === 'POST'
    );
    await page.getByRole('button', { name: /sign in/i }).click();

    expect((await login).postDataJSON()).toMatchObject({ rememberMe: true });
    await expect(page).toHaveURL(/\/manager\/dashboard$/);

    const logout = page.waitForRequest(
      (request) => request.url().endsWith('/api/auth/logout') && request.method() === 'POST'
    );
    await page.getByRole('button', { name: 'Sign out' }).click();

    expect((await logout).headers().authorization).toBe('Bearer e2e-mgr-token');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('two tabs restoring one session never reuse a refresh token', async ({ context, page }) => {
    // A backend with single-use refresh tokens, slow enough for the tabs to overlap.
    let generation = 1;
    const sent: string[] = [];
    await context.route('**/api/auth/refresh-token', async (route) => {
      const { refreshToken } = route.request().postDataJSON() as { refreshToken: string };
      sent.push(refreshToken);
      const valid = refreshToken === `refresh-${generation}`;
      if (valid) generation += 1;
      const next = generation;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.fulfill({
        status: valid ? 200 : 401,
        contentType: 'application/json',
        body: JSON.stringify(
          valid
            ? { success: true, accessToken: `access-${next}`, refreshToken: `refresh-${next}`, user: manager }
            : { success: false, message: 'Invalid refresh token' }
        ),
      });
    });

    await page.goto('/login');
    await page.evaluate((user) => {
      window.localStorage.setItem(
        'admin-auth',
        JSON.stringify({ token: 'access-1', refreshToken: 'refresh-1', user, rememberMe: true })
      );
    }, manager);

    const second = await context.newPage();
    for (const tab of [page, second]) await mockManagerBackend(tab);
    await Promise.all([page.goto('/manager/dashboard'), second.goto('/manager/dashboard')]);

    for (const tab of [page, second]) {
      await expect(tab.getByRole('heading', { name: 'E2E Manager' })).toBeVisible();
    }
    expect(new Set(sent).size).toBe(sent.length);
  });
});

test.describe('Session expiry', () => {
  test('a 401 from the backend on a protected page clears the session and redirects to /login', async ({
    page,
  }) => {
    // Seed a manager session with NO refreshToken, so the app cannot silently
    // recover — the very first protected API call failing should log it out.
    //
    // Deliberately NOT using page.addInitScript here: this test triggers a
    // real `window.location.assign` navigation (handleUnauthorized does a
    // hard redirect, not a router push), and addInitScript re-runs on every
    // navigation — it would keep re-planting the dead session on the very
    // page we're navigating to and cause an infinite redirect loop. Seeding
    // via evaluate() after one real page load writes it exactly once.
    await page.goto('/login');
    await page.evaluate(() => {
      window.localStorage.setItem(
        'admin-auth',
        JSON.stringify({
          token: 'e2e-dead-token',
          accessToken: 'e2e-dead-token',
          user: { _id: 'mgr-1', name: 'E2E Manager', email: 'manager@trackme.com', role: 'admin' },
          rememberMe: true,
        })
      );
    });

    await page.route('**/api/manager/dashboard', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Not authorized, token failed' }),
      })
    );

    await page.goto('/manager/dashboard');

    // api.js's handleUnauthorized redirects to '/login?reason=session_expired',
    // not bare '/login' — match the path, not the whole URL, so this doesn't
    // pin the query string as part of what's under test here.
    await expect(page).toHaveURL(/\/login(\?|$)/);
    const stored = await page.evaluate(() => window.localStorage.getItem('admin-auth'));
    expect(stored).toBeNull();
  });
});
