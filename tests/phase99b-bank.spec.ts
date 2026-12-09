import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('bank details: summary order (gross after passport, then residence file no.), seeded row, office edit + audit', async ({ page }) => {
  await login(page)
  await page.goto('/en/employees/T1001'); await page.waitForLoadState('networkidle')
  if (await page.getByTestId('tab-pay').count()) { await page.getByTestId('tab-pay').click(); await page.waitForTimeout(200) }
  const labels = await page.locator('.card').first().locator('.dr .l').allTextContents()
  const i = labels.indexOf('Passport no.')
  expect(i).toBeGreaterThanOrEqual(0)
  expect(labels[i + 1]).toBe('Gross salary')
  expect(labels[i + 2]).toBe('Residence file no.')
  await expect(page.getByTestId('bank-iban')).toHaveText(/AE070331234567890123456/)
  await expect(page.getByTestId('bank-missing')).toHaveCount(0)
  await page.getByTestId('bank-edit').click(); await page.getByTestId('bank-f-swift').fill('EBILAEADXXX'); await page.getByTestId('bank-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bank-swift')).toHaveText(/EBILAEADXXX/)
  // residence file number editable on the employee form
  await page.getByTestId('edit-emp').click(); await page.getByTestId('f-residence_file_no').fill('201/2024/1234567')
  await page.getByTestId('save').click(); await page.waitForLoadState('networkidle')
  await expect(page.locator('.card').first()).toContainText('201/2024/1234567')
  await shot(page, '139-bank')
  // audit shows the bank change
  await page.goto('/en/settings/audit'); await page.waitForLoadState('networkidle')
  await page.getByTestId('audit-q').fill('bank_update'); await page.waitForTimeout(400)
  await expect(page.getByTestId('audit-row').first()).toBeVisible()
})
test('bank details: missing marked red for office; manager views but cannot edit', async ({ page }) => {
  await login(page)
  await page.goto('/en/employees/T1003'); await page.waitForLoadState('networkidle')
  if (await page.getByTestId('tab-pay').count()) { await page.getByTestId('tab-pay').click(); await page.waitForTimeout(200) }
  await expect(page.getByTestId('bank-missing')).toBeVisible()
  await page.getByTestId('bank-edit').click(); await page.getByTestId('bank-f-iban').fill('AE460090000000123456789'); await page.getByTestId('bank-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bank-iban')).toHaveText(/AE460090000000123456789/)
  await expect(page.getByTestId('bank-missing')).toHaveCount(0)
  await shot(page, '140-bank-saved')
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/employees/T1001'); await page.waitForLoadState('networkidle')
  if (await page.getByTestId('tab-pay').count()) { await page.getByTestId('tab-pay').click(); await page.waitForTimeout(200) }
  await expect(page.getByTestId('bank-iban')).toHaveText(/AE070331234567890123456/)
  await expect(page.getByTestId('bank-edit')).toHaveCount(0)
})
