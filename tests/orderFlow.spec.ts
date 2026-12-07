import { test, expect } from '@playwright/test';

test('Order flow simulation', async ({ page }) => {
  await page.goto('http://localhost:5000');

  await page.click('text=Start New Order');
  await page.click('text=Chicken Breasts');
  await page.click('text=Browse Catalog');
  await page.click('text=Seafood');
  await page.click('text=a');
  await page.click('text=Review Order');

  await expect(page.locator('text=Chicken Breasts')).toBeVisible();
  await expect(page.locator('text=Subtotal')).toContainText('$300');
  await expect(page.locator('text=Total')).toContainText('$315');
});