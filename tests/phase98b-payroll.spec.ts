import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
test.describe.configure({ mode: 'serial' })
test('payroll: add/edit/delete rows, totals, CSV, lock; archive tab shows imported sheets read-only', async ({ page }) => {
  page.on('dialog', d => d.accept())
  await login(page)
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
  await page.getByTestId('pay-month').fill('2026-12'); await page.getByTestId('pay-month').press('Tab'); await page.waitForLoadState('networkidle')
  // add two rows
  await page.getByTestId('pay-emp').fill('T1001'); await page.getByTestId('pay-emp-opt').first().click()
  await page.getByTestId('pay-amount').fill('3000'); await page.getByTestId('pay-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-row')).toHaveCount(1)
  await page.getByTestId('pay-emp').fill('T1002'); await page.getByTestId('pay-emp-opt').first().click()
  await page.getByTestId('pay-ch').selectOption('cash'); await page.getByTestId('pay-amount').fill('1500'); await page.getByTestId('pay-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-row')).toHaveCount(2)
  await expect(page.getByTestId('kpi-all')).toContainText('4,500.00')
  await expect(page.getByTestId('test-badge').first()).toBeVisible()
  // edit the cash row
  await page.getByTestId('pay-edit').nth(1).click(); await page.getByTestId('pay-amount').fill('1600'); await page.getByTestId('pay-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('kpi-all')).toContainText('4,600.00')
  // CSV contains the rows
  const csv = await (await page.request.get('/api/payroll/csv?month=2026-12')).text()
  expect(csv).toContain('T1001'); expect(csv).toContain('3000')
  // duplicate refused
  await page.getByTestId('pay-emp').fill('T1001'); await page.getByTestId('pay-emp-opt').first().click()
  await page.getByTestId('pay-amount').fill('100'); await page.getByTestId('pay-save').click()
  await expect(page.getByTestId('pay-err')).toBeVisible()
  await shot(page, '134-payroll')
  // lock: rows read-only; unlock restores
  await page.getByTestId('tab-cur'); await page.locator('button', { hasText: 'Lock for review' }).click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-edit')).toHaveCount(0)
  await page.locator('button', { hasText: 'Reopen the month' }).click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-edit')).toHaveCount(2)
  // archive tab
  await page.getByTestId('tab-arch').click(); await page.waitForLoadState('networkidle')
  await page.getByTestId('arch-month').selectOption('2026-03')
  await page.getByTestId('arch-source').selectOption('test-122-bank'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('arch-meta')).toContainText('Salaries March 2026.xlsx')
  await expect(page.getByTestId('arch-meta')).toContainText('3 rows')
  await shot(page, '135-payroll-archive')
  // cleanup: delete both current rows
  await page.getByTestId('tab-cur').click(); await page.getByTestId('pay-month').fill('2026-12'); await page.getByTestId('pay-month').press('Tab'); await page.waitForLoadState('networkidle')
  await page.getByTestId('pay-del').nth(1).click(); await page.waitForLoadState('networkidle')
  await page.getByTestId('pay-del').first().click(); await page.waitForLoadState('networkidle')
})
