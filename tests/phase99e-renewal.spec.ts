import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('under renewal: flag drops the employee from the expired counter, badge in the file, audit; manager cannot toggle', async ({ page }) => {
  await login(page)
  // T1005: eid + residence expired, passport valid - counted as expired
  const before = await (await page.request.get('/api/dashboard')).json()
  await page.goto('/en/employees/T1005'); await page.waitForLoadState('networkidle')
  await page.getByTestId('renewal-toggle').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('renewal-badge')).toHaveText('Under renewal')
  const after = await (await page.request.get('/api/dashboard')).json()
  expect(after.expired).toBe(before.expired - 1)
  await shot(page, '143-under-renewal')
  // clear it again
  await page.getByTestId('renewal-toggle').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('renewal-badge')).toHaveCount(0)
  const back = await (await page.request.get('/api/dashboard')).json()
  expect(back.expired).toBe(before.expired)
  // audit
  await page.goto('/en/settings/audit'); await page.waitForLoadState('networkidle')
  await page.getByTestId('audit-q').fill('renewal_flag'); await page.waitForTimeout(400)
  await expect(page.getByTestId('audit-row').first()).toBeVisible()
  // manager has no toggle
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/employees/T1005'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('renewal-toggle')).toHaveCount(0)
})
