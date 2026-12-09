import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('insurance members: seeded dependent shows, office adds/edits/deletes, audit written', async ({ page }) => {
  await login(page)
  await page.goto('/en/insurance'); await page.waitForLoadState('networkidle')
  await page.getByTestId('ins-search').fill('T1001'); await page.waitForTimeout(400)
  await expect(page.getByTestId('ins-member')).toHaveCount(2)
  await expect(page.getByTestId('ins-member').nth(1)).toContainText('زوجة')
  // office adds a dependent
  await page.getByTestId('ins-add').click()
  await page.getByTestId('ins-f-name').fill('Test Son One')
  await page.getByTestId('ins-f-relation').fill('ابن')
  await page.getByTestId('ins-f-category').fill('B-DXB')
  await page.getByTestId('ins-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('ins-member')).toHaveCount(3)
  // edit it
  await page.getByTestId('ins-edit').nth(2).click()
  await page.getByTestId('ins-f-band').fill('Silver')
  await page.getByTestId('ins-save').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('ins-member').nth(2)).toContainText('Silver')
  await shot(page, '141-insurance-members')
  // delete it
  page.on('dialog', d => d.accept())
  await page.getByTestId('ins-del').nth(2).click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('ins-member')).toHaveCount(2)
  // audit shows the actions
  await page.goto('/en/settings/audit'); await page.waitForLoadState('networkidle')
  await page.getByTestId('audit-q').fill('insurance_save'); await page.waitForTimeout(400)
  await expect(page.getByTestId('audit-row').first()).toBeVisible()
})
test('insurance members: manager views but cannot edit', async ({ page }) => {
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/insurance'); await page.waitForLoadState('networkidle')
  await page.getByTestId('ins-search').fill('T1001'); await page.waitForTimeout(400)
  await expect(page.getByTestId('ins-member').first()).toBeVisible()
  await expect(page.getByTestId('ins-add')).toHaveCount(0)
  await expect(page.getByTestId('ins-edit')).toHaveCount(0)
})
