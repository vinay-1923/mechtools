import { test, expect } from '@playwright/test';

// Credentials from apps/backend/prisma/seed.ts — see docs/API.md.
const SUPER_ADMIN = { email: 'admin@mechforce.com', password: 'ChangeMe@123' };

test.describe('Staff authentication', () => {
  test('shows validation errors for an invalid login attempt', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill('not-an-email');
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('Enter a valid email address')).toBeVisible();
    await expect(page.getByText('Password must be at least 6 characters')).toBeVisible();
  });

  test('rejects a wrong password with a server error message', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(SUPER_ADMIN.email);
    await page.getByLabel('Password').fill('WrongPassword123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText(/invalid credentials/i)).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('logs a Super Admin in and lands on the dashboard with full nav', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(SUPER_ADMIN.email);
    await page.getByLabel('Password').fill(SUPER_ADMIN.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });

    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Customers' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Users' })).toBeVisible(); // Super Admin only
    await expect(nav.getByRole('link', { name: 'Audit Log' })).toBeVisible(); // Super Admin only
  });

  test('an unauthenticated visitor is redirected away from the dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });
});
