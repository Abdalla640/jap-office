import { test, expect } from '@playwright/test'
test('every section has its own URL with the language; switching language keeps the section', async ({ page }) => {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
  for (const s of ['', '/employees', '/employees/T1003', '/letters', '/requests', '/settings', '/settings/users', '/settings/audit', '/settings/password']) {
    await page.goto('/en' + s); await expect(page).toHaveURL(new RegExp('/en' + s + '/?$'))
    await page.getByTestId('lang').click(); await expect(page).toHaveURL(new RegExp('/ar' + s + '/?$')); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await page.getByTestId('lang').click(); await expect(page).toHaveURL(new RegExp('/en' + s + '/?$')); await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  }
})
