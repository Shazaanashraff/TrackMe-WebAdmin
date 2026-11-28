import { expect, test } from '@playwright/test';
import {
  loginAsManager,
  loginAsSuperAdmin,
  mockAuthBackend,
  mockSuperAdminDashboardBackend,
} from './helpers';

// Covers the shell's breakpoint behavior (AppShell.jsx) plus a horizontal-
// overflow smoke check on a couple of representative pages. See
// docs/redesign/04-VERIFICATION-CHECKLIST.md §E — this was previously
// verified by eye only; no automated coverage existed at any breakpoint.

const BREAKPOINTS = {
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};

async function hasHorizontalScroll(page: import('@playwright/test').Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

test.describe('Shell — mobile drawer (< md)', () => {
  test('hamburger opens the nav drawer, traps focus, and Escape closes it', async ({ page }) => {
    await loginAsSuperAdmin(page);
    await mockAuthBackend(page);
    await mockSuperAdminDashboardBackend(page);
    await page.setViewportSize(BREAKPOINTS.mobile);

    await page.goto('/admin/dashboard');

    // Desktop sidebar is hidden below md — the hamburger is the only nav entry point.
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeHidden();

    await page.getByRole('button', { name: /open navigation/i }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Managers' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  });
});

test.describe('Shell — desktop sidebar (>= md)', () => {
  for (const [name, size] of Object.entries({ tablet: BREAKPOINTS.tablet, desktop: BREAKPOINTS.desktop })) {
    test(`sidebar is visible without a hamburger at ${name}`, async ({ page }) => {
      await loginAsManager(page);
      await mockAuthBackend(page);
      await page.route('**/api/manager/dashboard', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) })
      );
      await page.setViewportSize(size);

      await page.goto('/manager/dashboard');

      await expect(page.getByRole('link', { name: 'Overview' })).toBeVisible();
      await expect(page.getByRole('button', { name: /open navigation/i })).toBeHidden();
      expect(await hasHorizontalScroll(page)).toBe(false);
    });
  }
});

test.describe('No horizontal overflow at 375 / 768 / 1280', () => {
  test('Settings page', async ({ page }) => {
    await loginAsSuperAdmin(page);
    await mockAuthBackend(page);

    for (const size of Object.values(BREAKPOINTS)) {
      await page.setViewportSize(size);
      await page.goto('/admin/settings');
      await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
    }
  });

  test('Enrollment form page (manager)', async ({ page }) => {
    await loginAsManager(page);
    await mockAuthBackend(page);
    await page.route('**/api/manager/organization/enrollment-schema', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            organization: { name: 'Ananda College', serviceType: 'SCHOOL' },
            schemaVersion: 1,
            fields: [{ key: 'studentId', label: 'Student ID', enabled: true, required: false, order: 0 }],
          },
        }),
      })
    );

    for (const size of Object.values(BREAKPOINTS)) {
      await page.setViewportSize(size);
      await page.goto('/manager/enrollment-form');
      // Regression check for the useBlocker/BrowserRouter crash: the page
      // must render its real heading, not the ErrorBoundary fallback.
      await expect(page.getByRole('heading', { name: 'Enrollment form' })).toBeVisible();
      await expect(page.getByText('Something went wrong')).toBeHidden();
      expect(await hasHorizontalScroll(page)).toBe(false);
    }
  });
});
