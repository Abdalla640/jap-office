import { test, expect } from '@playwright/test'
// EOS settlement letter = V211 result page layout EXACTLY (his 11:02 PM decision): all rows incl. Gross Salary,
// Remaining Leave Days, Remaining Leave Payout, combined total, and the two boxes (Executive Manager Approval with
// stamp, For Office Use: Delivery & Receipt). Kept deviations: IN ref, letterhead and QR (standing decisions).
test('EOS letter matches the V211 result page layout', async ({ page }) => {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
  await page.goto('/en/eos'); await page.waitForLoadState('networkidle')
  await page.getByTestId('f-emp').fill('T1016'); await page.getByTestId('emp-opt').first().click()
  const el = page.getByTestId('f-end'); await el.fill('08/12/2026'); await el.press('Tab')
  await expect(page.getByTestId('eos-grand')).toContainText('21,588.97')
  await page.getByTestId('eos-letter').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  const ed = page.locator('.tiptap')
  await expect(ed).toContainText('End of Service Entitlements Statement')
  await expect(ed).toContainText('Enter End of Service Details')
  await expect(ed).toContainText('Employee Hire Date'); await expect(ed).toContainText('Employee Termination Date')
  await expect(ed).toContainText('Unpaid Leave Days'); await expect(ed).toContainText('Gross Salary'); await expect(ed).toContainText('4160'); await expect(ed).toContainText('Basic Salary')
  await expect(ed).toContainText('Remaining Leave Days')
  await expect(ed).toContainText('Results Details'); await expect(ed).toContainText('Period By Months'); await expect(ed).toContainText('Period 1'); await expect(ed).toContainText('Period 2'); await expect(ed).toContainText('Value For Period 1'); await expect(ed).toContainText('Value For Period 2'); await expect(ed).toContainText('Total Value'); await expect(ed).toContainText('Maximum End of Service Will Not Exceed: 24 Months X Basic Salary')
  await expect(ed).toContainText('FINAL RESULT (provisional, for review)')
  await expect(ed).toContainText('Remaining Leave Payout: 60 days (max 60) x Basic Salary x 12 / 365'); await expect(ed).toContainText('End of Service + Leave Payout (provisional)'); await expect(ed).toContainText('21588.97')
  await expect(ed).toContainText('Executive Manager Approval'); await expect(ed).toContainText('For Office Use: Delivery & Receipt'); await expect(ed.locator('img.sgst')).toBeVisible()
})
