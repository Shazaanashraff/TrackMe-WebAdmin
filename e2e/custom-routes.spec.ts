import { expect, test } from '@playwright/test';
import { loginAsManager, mockManagerBackend } from './helpers';

// Covers the custom-routes feature end to end against a mocked backend (no
// live DB needed): creating a vehicle whose route the driver will record by
// driving it, rather than one picked from the route catalogue.
//
// The review-and-confirm flow lives on /manager/custom-routes (custom routes v2).
// The old /manager/route-approvals page and its off-route diff resolver were removed
// (see #23) and are not coming back.
//
// Retargeted 2026-09-22: this spec still drove /manager/buses and an "Add bus
// request" button, both of which disappeared when the page became
// ManagerVehiclesPage at /manager/vehicles. It had been failing since.

test.describe('Manager creates a custom-route vehicle', () => {
  test('submits routeMode CUSTOM without picking a route', async ({ page }) => {
    await loginAsManager(page);
    const { vehicleRequests, vehicles } = await mockManagerBackend(page);

    await page.goto('/manager/vehicles');
    await page.getByRole('button', { name: /add vehicle/i }).click();

    const dialog = page.getByRole('dialog');

    await dialog.getByLabel(/vehicle name/i).fill('School Shuttle');
    await dialog.getByLabel(/number plate/i).fill('CAB-1234');

    await dialog.getByLabel(/custom route \(driver records\)/i).click();
    // In custom mode the route picker is replaced by an explanation, so there
    // is nothing to select and nothing required.
    await expect(dialog.getByText(/driver records it on their first 5 rides/i)).toBeVisible();
    await expect(dialog.getByLabel(/^route$/i)).toHaveCount(0);

    // The mock's fleet starts empty, so this is the manager's first vehicle and
    // is created outright rather than submitted for approval (hence "Create
    // Vehicle", not "Submit Request").
    await dialog.getByRole('button', { name: /create vehicle/i }).click();

    await expect(dialog).not.toBeVisible({ timeout: 10_000 });

    expect(vehicleRequests).toHaveLength(1);
    expect(vehicleRequests[0]).toMatchObject({
      numberPlate: 'CAB-1234',
      routeMode: 'CUSTOM',
    });
    // No ID or service type is sent: the server generates and derives them.
    expect(vehicleRequests[0]).not.toHaveProperty('vehicleId');
    expect(vehicleRequests[0]).not.toHaveProperty('serviceType');
    // Custom mode must not smuggle a route id through.
    expect((vehicleRequests[0] as { routeId?: string }).routeId).toBeFalsy();

    expect(vehicles).toHaveLength(1);
    await expect(page.getByText('School Shuttle')).toBeVisible();
  });
});

test.describe('Manager reviews and confirms a recorded route', () => {
  const READY = {
    routeId: 'CUST-AB12-0F3C9D', routeName: 'Recording…', status: 'PENDING_REVIEW',
    acceptedRuns: 5, requiredRuns: 5, confidence: 0.97, warning: '', distance: 2.2,
    vehicle: { vehicleName: 'School Shuttle' }, driver: { name: 'Kamal' },
  };
  const DETAIL = {
    ...READY, source: 'Recording…', destination: 'Recording…', fare: 0, estimatedTime: 26,
    pathPolyline: '_p~iF~ps|U_ulLnnqC',
    stops: [{ stopName: 'School gate', order: 1, lat: 38.5, lng: -120.2 }],
    runs: [{ runNumber: 1, pathPolyline: '_p~iF~ps|U_ulLnnqC' }],
  };

  test('review the route, name it and confirm', async ({ page }) => {
    await loginAsManager(page);
    await mockManagerBackend(page);

    let confirmed: Record<string, unknown> | null = null;
    const json = (data: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });

    await page.route('**/api/manager/custom-routes/count', (route) =>
      route.fulfill(json({ success: true, data: { pendingReview: confirmed ? 0 : 1 } })));
    await page.route('**/api/manager/custom-routes/CUST-AB12-0F3C9D/confirm', async (route) => {
      confirmed = route.request().postDataJSON();
      await route.fulfill(json({ success: true, data: { ...READY, status: 'ACTIVE', routeName: confirmed?.routeName } }));
    });
    await page.route('**/api/manager/custom-routes/CUST-AB12-0F3C9D', (route) =>
      route.fulfill(json({ success: true, data: DETAIL })));
    await page.route('**/api/manager/custom-routes?**', (route) =>
      route.fulfill(json({ success: true, data: [confirmed ? { ...READY, status: 'ACTIVE', routeName: 'Greenfield School Run' } : READY] })));
    await page.route('**/api/manager/custom-routes', (route) =>
      route.fulfill(json({ success: true, data: [confirmed ? { ...READY, status: 'ACTIVE', routeName: 'Greenfield School Run' } : READY] })));

    await page.goto('/manager/custom-routes');
    await expect(page.getByText('Ready to review')).toBeVisible();
    await page.getByRole('button', { name: 'Review' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Review recorded route')).toBeVisible();
    // Cannot confirm until the route has a name.
    await expect(dialog.getByRole('button', { name: /confirm route/i })).toBeDisabled();
    await dialog.getByLabel('Route name').fill('Greenfield School Run');
    await dialog.getByLabel('From').fill('Home');
    await dialog.getByLabel('To').fill('Greenfield School');
    await dialog.getByRole('button', { name: /confirm route/i }).click();

    await expect(dialog).not.toBeVisible({ timeout: 10_000 });
    expect(confirmed).toMatchObject({ routeName: 'Greenfield School Run', source: 'Home', destination: 'Greenfield School' });
    await expect(page.getByText('Live')).toBeVisible();
  });
});
