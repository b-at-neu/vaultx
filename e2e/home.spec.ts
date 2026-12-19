import { expect, test } from '@playwright/test';

test('home page renders the VaultX heading', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'VaultX' }),
  ).toBeVisible();
});

test('home page renders the VaultX logo', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'VaultX' })).toBeVisible();
});
