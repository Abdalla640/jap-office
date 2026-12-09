import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
const sql = async (q: string, a: any[] = []) => { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); const [r] = await c.query(q, a); await c.end(); return r as any[] }
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('payroll: add/edit/delete rows, totals, CSV, lock; archive tab shows imported sheets read-only', async ({ page }) => {
  page.on('dialog', d => d.accept('correction'))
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
  // lock: rows read-only. Reopen is MANAGER-ONLY with a reason (his Dec 9 14:21 approval, superseding the earlier office-reopen).
  await page.getByTestId('tab-cur'); await page.locator('button', { hasText: 'Lock for review' }).click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-edit')).toHaveCount(0)
  expect((await sql("SELECT COUNT(*) n FROM payroll_snapshots WHERE month='2026-12'"))[0].n).toBe(1)
  // office sees NO reopen button on a locked month
  await expect(page.locator('button', { hasText: 'Reopen the month' })).toHaveCount(0)
  // manager reopens with a written reason
  await page.context().clearCookies()
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
  await page.getByTestId('pay-month').fill('2026-12'); await page.getByTestId('pay-month').press('Tab'); await page.waitForLoadState('networkidle')
  await page.locator('button', { hasText: 'Reopen the month' }).click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('pay-edit')).toHaveCount(2)
  expect((await sql("SELECT COUNT(*) n FROM audit_log WHERE action='payroll_unlock' AND entity_id='2026-12'"))[0].n).toBeGreaterThan(0)
  expect((await sql("SELECT reason FROM payroll_snapshots WHERE month='2026-12'"))[0].reason).toBe('correction')
  await page.context().clearCookies()
  await login(page)
  await page.goto('/en/payroll'); await page.waitForLoadState('networkidle')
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
