import { test, expect } from '@playwright/test';
import { loginAsManager, mockManagerBackend, mockManagerPortalData } from './helpers';

/**
 * Issue #144: the Pending / Enrolled / Declined row on the manager Requests
 * page showed a horizontal and a vertical scrollbar. `overflow-x-auto` on the
 * list also turns `overflow-y` into `auto`, and the 38px tabs did not fit the
 * list's fixed 36px height.
 *
 * Headless Chromium hides scrollbars, so a screenshot would not catch this.
 * Compare the scroll box with the client box instead.
 *
 * 240px is narrower than any supported phone. It is here to force the three
 * tabs onto a second line and prove they wrap rather than scroll.
 */

const TAB_NAMES = ['Pending', 'Enrolled', 'Declined'];

for (const width of [1280, 375, 240]) {
  test(`the enrollment tab row has no overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await loginAsManager(page);
    await mockManagerBackend(page);
    await mockManagerPortalData(page);

    await page.goto('/manager/requests');
    await page.waitForLoadState('networkidle');

    const tabList = page.getByRole('tablist');
    await expect(tabList).toBeVisible();

    const box = await tabList.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(box.scrollWidth, 'tab row overflows sideways').toBeLessThanOrEqual(box.clientWidth);
    expect(box.scrollHeight, 'tab row overflows vertically').toBeLessThanOrEqual(box.clientHeight);

    for (const name of TAB_NAMES) {
      const tab = page.getByRole('tab', { name });
      await expect(tab).toBeInViewport({ ratio: 1 });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }
  });
}
