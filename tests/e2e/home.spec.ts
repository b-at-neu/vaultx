import { expect, test } from '@playwright/test';

test('signed-out visitors are redirected to sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in$/);
});
