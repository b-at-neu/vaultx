import { expect, test } from '@playwright/test';

test('signed-out visitors are redirected to login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});
