import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
test.describe.configure({ mode: 'serial' })
test('budget dues: issued EOS settlement and leave payout add to the month dues and totals', async ({ page }) => {
  await login(page)
  const duesOf = async () => { const b = await (await page.request.get('/api/payroll/budget?year=2027')).json(); return b.months.find((m: any) => m.month === '2027-01')?.dues ?? 0 }
  // issue an EOS settlement for T1002 (hire 2020-03-01, basic 3000) ending 2027-01-31
  const c1 = await page.request.post('/api/letters', { data: { type: 'eos', employee: 'T1002', extra: { end: '2027-01-31', unpaid: '0' } } })
  const l1 = await c1.json(); await page.request.post(`/api/letters/${l1.id}/issue`)
  const after1 = await duesOf(); expect(after1).toBeGreaterThan(0)
  // issue a leave letter with leave salary requested: 10 days x 3000 x 12/365 = 986.30
  const c2 = await page.request.post('/api/letters', { data: { type: 'leave', employee: 'T1003', extra: { ltype: 'annual', start: '2027-01-10', end: '2027-01-19', adv: '1' } } })
  const l2 = await c2.json(); await page.request.post(`/api/letters/${l2.id}/issue`)
  const after2 = await duesOf(); expect(Math.round((after2 - after1) * 100) / 100).toBe(986.3)
  // budget tab shows the dues column
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
  await page.getByTestId('tab-bud').click(); await page.waitForLoadState('networkidle')
  await page.getByTestId('bud-year').selectOption('2027'); await page.waitForLoadState('networkidle')
  const jan = page.getByTestId('bud-row').filter({ hasText: 'January 2027' })
  await expect(jan.getByTestId('bud-dues')).not.toHaveText('0.00')
  await shot(page, '145-budget-dues')
})
