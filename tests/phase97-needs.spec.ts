import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('needs action box: submitted and returned requests on the dashboard', async ({ page }) => {
  await login(page)
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('renewal')
  await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click()
  await page.getByTestId('x-duration').fill('3'); await page.getByTestId('x-phone').fill('0509999999')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  const id = page.url().split('/').pop()!
  await page.getByTestId('send-manager').click(); await expect(page.getByTestId('approval')).toContainText(/Awaiting manager/)
  await page.goto('/en/'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('needs-submitted')).toBeVisible()
  await shot(page, '130-needs-submitted')
  // manager returns it
  await page.request.post('/api/auth/logout')
  await login(page, 'manager', 'dev-manager-only')
  await page.goto(`/en/requests/${id}`); await page.waitForLoadState('networkidle')
  await page.getByTestId('mgr-return').click()
  await expect(page.getByTestId('approval')).toContainText(/Returned/)
  // office sees it returned on the dashboard
  await page.request.post('/api/auth/logout')
  await login(page)
  await page.goto('/en/'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('needs-returned')).toBeVisible()
  await shot(page, '131-needs-returned')
  // cleanup: cancel the returned request so the dashboard stays clean
  await page.goto(`/en/requests/${id}`); await page.waitForLoadState('networkidle')
  await page.getByTestId('cancel-req').click()
  await expect(page.getByTestId('approval')).toContainText(/Cancelled/)
})
