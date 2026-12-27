import { expect, test } from '@playwright/test';

test('login page shows welcome heading and sign-up link', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/sign-up');
  await expect(page.getByRole('button', { name: 'Log in' })).toHaveCSS('cursor', 'pointer');
});
