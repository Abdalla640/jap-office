import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('budget: actual payroll per month vs planned, quarter/half/nine-month/year totals, office edits + audit', async ({ page }) => {
  await login(page)
  await page.request.post('/api/payroll', { data: { month: '2026-01', employee_id: 'T1001', channel: 'bank', amount: 2500 } })
  await page.request.post('/api/payroll', { data: { month: '2026-01', employee_id: 'T1002', channel: 'cash', amount: 1000 } })
  await page.request.post('/api/payroll', { data: { month: '2026-04', employee_id: 'T1001', channel: 'bank', amount: 2500 } })
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
  await page.getByTestId('tab-bud').click(); await page.waitForLoadState('networkidle')
  await page.getByTestId('bud-year').selectOption('2026'); await page.waitForLoadState('networkidle')
  const jan = page.getByTestId('bud-row').filter({ hasText: 'January 2026' })
  await expect(jan.getByTestId('bud-actual')).toHaveText('3,500.00')
  // set planned for January
  await jan.getByTestId('bud-edit').click()
  await page.getByTestId('bud-f-planned').fill('5000'); await page.getByTestId('bud-f-note').fill('test plan')
  await page.getByTestId('bud-save').click(); await page.waitForLoadState('networkidle')
  await expect(jan.getByTestId('bud-planned')).toHaveText('5,000.00')
  await expect(jan.getByTestId('bud-diff')).toHaveText('-1,500.00')
  // totals: Q1 actual 3500, H1 actual 6000, 9M 6000, year 6000
  const tot = page.getByTestId('bud-totals')
  await expect(tot.getByTestId('bud-tot').nth(0)).toContainText('5,000.00')
  await expect(tot.getByTestId('bud-tot').nth(0)).toContainText('3,500.00')
  await expect(tot.getByTestId('bud-tot').nth(4)).toContainText('6,000.00')
  const byr = await (await page.request.get('/api/payroll/budget?year=2026')).json()
  const yAct = byr.months.reduce((a: number, m: any) => a + (m.actual || 0), 0)
  await expect(tot.getByTestId('bud-tot').nth(7)).toContainText(yAct.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  await shot(page, '142-budget')
  // delete the planned row again
  page.on('dialog', d => d.accept())
  await jan.getByTestId('bud-del').click(); await page.waitForLoadState('networkidle')
  await expect(jan.getByTestId('bud-planned')).toHaveText('—')
  // audit
  await page.goto('/en/settings/audit'); await page.waitForLoadState('networkidle')
  await page.getByTestId('audit-q').fill('budget_save'); await page.waitForTimeout(400)
  await expect(page.getByTestId('audit-row').first()).toBeVisible()
})
test('budget: manager views but cannot edit', async ({ page }) => {
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
  await page.getByTestId('tab-bud').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bud-row').first()).toBeVisible()
  await expect(page.getByTestId('bud-edit')).toHaveCount(0)
})
