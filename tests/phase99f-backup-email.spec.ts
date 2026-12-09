import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$'))
}
test.describe.configure({ mode: 'serial' })
test('weekly backup email: card shows recipient and next due, manual send is logged (no SMTP in dev), audit; manager read-only', async ({ page }) => {
  await login(page)
  await page.goto('/en/settings/backup'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bk-weekly')).toBeVisible()
  await expect(page.getByTestId('bk-to')).toHaveText('office@japalace.com')
  await expect(page.getByTestId('bk-due')).not.toBeEmpty()
  await page.getByTestId('bk-sendnow').click(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bk-sendmsg')).toHaveText('Filed to documents')
  await expect(page.getByTestId('bk-last')).toContainText('Filed to documents')
  await shot(page, '144-backup-email')
  // audit logged the attempt
  await page.goto('/en/settings/audit'); await page.waitForLoadState('networkidle')
  await page.getByTestId('audit-q').fill('backup_email'); await page.waitForTimeout(400)
  await expect(page.getByTestId('audit-row').first()).toBeVisible()
  // manager sees the card but no send button
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/settings/backup'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('bk-weekly')).toBeVisible()
  await expect(page.getByTestId('bk-sendnow')).toHaveCount(0)
})
