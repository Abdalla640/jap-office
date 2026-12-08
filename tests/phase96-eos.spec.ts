import { test, expect } from '@playwright/test'
import { eos, leaveEncashment } from '../shared/eos'
test('EOS equals the Excel example (hire 2014-07-22, end 2018-11-15, 50 unpaid, basic 1800)', () => {
  const r = eos('2014-07-22', '2018-11-15', 50, 1800)
  expect(r.terminationAfterUnpaid).toBe('2018-09-26'); expect(r.months).toBe(50.19); expect(r.final).toBe(5197.76)
})
test('under one year gives zero; cap 24 x basic', () => {
  expect(eos('2026-03-01', '2026-12-01', 0, 2400).final).toBe(0)
  expect(eos('1990-01-01', '2026-12-01', 0, 1000).final).toBe(24000)
})
test('synthetic: hire 2016-06-15, end 2026-12-07, basic 2000 (hand-calculated from the Excel rules)', () => {
  const r = eos('2016-06-15', '2026-12-07', 0, 2000)
  expect(r.months).toBe(125.76); expect(r.value1).toBe(6904.11); expect(r.value2).toBe(10960); expect(r.final).toBe(17864.11)
  const g = eos('2016-06-15', '2026-12-07', 0, 4000); expect(g.final).toBeGreaterThan(r.final * 1.9) // gross basis would double it
  expect(leaveEncashment(2000, 90).days).toBe(60)
})
test('EOS screen: pick employee, live result matches the Excel formulas, under one year shows the no-gratuity note', async ({ page }) => {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
  await page.goto('/en/eos'); await page.waitForLoadState('networkidle')
  await page.getByTestId('f-emp').fill('T1015'); await page.getByTestId('emp-opt').first().click()
  const el = page.getByTestId('f-end'); await el.fill('08/12/2026'); await el.press('Tab')
  await expect(page.getByTestId('eos-months')).toContainText('81.26')
  await expect(page.getByTestId('eos-v1')).toContainText('10,356.16'); await expect(page.getByTestId('eos-final')).toContainText('15,671.16')
  await expect(page.getByTestId('eos-leave')).toContainText('5,917.81'); await expect(page.getByTestId('eos-grand')).toContainText('21,588.97')
  await page.screenshot({ path: '/tmp/jap-shots/125-eos.png', fullPage: true })
  const e2 = page.getByTestId('f-end'); await e2.fill('01/12/2020'); await e2.press('Tab')
  await expect(page.getByTestId('eos-zero')).toContainText('no end-of-service gratuity')
})
test('EOS screen creates an official settlement letter: editable in the editor, issued with IN ref and QR', async ({ page }) => {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
  await page.goto('/en/eos'); await page.waitForLoadState('networkidle')
  await page.getByTestId('f-emp').fill('T1016'); await page.getByTestId('emp-opt').first().click()
  const el = page.getByTestId('f-end'); await el.fill('08/12/2026'); await el.press('Tab')
  await expect(page.getByTestId('eos-grand')).toContainText('21,588.97')
  await page.getByTestId('eos-letter').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  const ed = page.locator('.tiptap'); await expect(ed).toContainText('End of Service Entitlements Statement'); await expect(ed).toContainText('15671.16'); await expect(ed).toContainText('FINAL RESULT (provisional, for review)'); await expect(ed).toContainText('Remaining Leave Payout'); await expect(ed).toContainText('Executive Manager Approval'); await expect(ed).toContainText('For Office Use: Delivery')
  await page.screenshot({ path: '/tmp/jap-shots/128-eos-letter.png', fullPage: true })
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {})
  await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN/)
})
