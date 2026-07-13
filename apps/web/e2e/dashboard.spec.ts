import { test, expect, Page } from '@playwright/test';

const SUPER_ADMIN = { email: 'admin@mechforce.com', password: 'ChangeMe@123' };

async function loginAsSuperAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(SUPER_ADMIN.email);
  await page.getByLabel('Password').fill(SUPER_ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
}

test.describe('Dashboard navigation', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsSuperAdmin(page);
  });

  test('pending-orders dashboard renders its summary cards', async ({ page }) => {
    await expect(page.getByText('Pending Approval')).toBeVisible();
    await expect(page.getByText('Ready For Dispatch')).toBeVisible();
  });

  test('customers list shows the seeded demo customer', async ({ page }) => {
    await page.getByRole('navigation').getByRole('link', { name: 'Customers' }).click();
    await expect(page).toHaveURL(/\/dashboard\/customers/);
    await expect(page.getByRole('link', { name: 'Acme Fabricators' })).toBeVisible({ timeout: 10_000 });
  });

  test('orders list loads and the status filter chips are clickable without error', async ({ page }) => {
    await page.getByRole('navigation').getByRole('link', { name: 'Orders' }).click();
    await expect(page).toHaveURL(/\/dashboard\/orders/);

    // Regression check for a real bug this project hit: clicking a status
    // filter must not 400 (see the pagination-filter DTO fix).
    const delivered = page.getByRole('button', { name: /delivered/i }).first();
    if (await delivered.isVisible().catch(() => false)) {
      await delivered.click();
      await expect(page.getByText(/bad request|should not exist/i)).not.toBeVisible();
    }
  });

  test('inventory page is reachable for Admin roles', async ({ page }) => {
    await page.getByRole('navigation').getByRole('link', { name: 'Inventory' }).click();
    await expect(page).toHaveURL(/\/dashboard\/inventory/);
    await expect(page.getByText(/low.stock/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('audit log page loads without the pagination-filter bug resurfacing', async ({ page }) => {
    await page.getByRole('navigation').getByRole('link', { name: 'Audit Log' }).click();
    await expect(page).toHaveURL(/\/dashboard\/audit-log/);
    // Selecting a specific entity type re-issues the request with an extra
    // query param — this used to 400 before the ListAuditLogDto fix.
    const select = page.locator('select').first();
    await select.selectOption('Order');
    await expect(page.getByText(/bad request|should not exist/i)).not.toBeVisible();
  });

  test('logout returns to the login page', async ({ page }) => {
    await page.getByRole('button', { name: /Super Admin/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });
});
