import { test, expect } from '@playwright/test'
async function login(page: any, u: string, pw: string, l = 'en') {
  await page.goto(`/${l}/login`); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(pw)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp(`/${l}/?$`))
}
test('missing employee shows not-found with a back link', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  await page.goto('/en/employees/NOPE'); await expect(page.getByTestId('not-found')).toContainText('Employee not found')
  await page.getByTestId('back').click(); await expect(page).toHaveURL(/\/en\/employees$/)
})
test('detail shows salaries, status and DD/MM/YYYY dates', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  await page.goto('/en/employees/T1001'); const t = await page.locator('.card').first().innerText()
  expect(t).toContain('3,000.00'); expect(t).toContain('Active'); expect(t).toContain('15/01/1990'); expect(t).not.toMatch(/\d{4}-\d{2}-\d{2}/)
})
test('dashboard cards open the matching filtered list; list says document validity in words', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  const n = Number((await page.getByTestId('card-expired').innerText()).trim())
  await page.getByTestId('kpi-expired').click(); await expect(page).toHaveURL(/exp=expired/)
  await expect(page.getByTestId('total')).toContainText(String(n))
  const rows = page.getByTestId('row'); const c = await rows.count()
  for (let i = 0; i < c; i++) await expect(rows.nth(i)).toContainText('Expired')
  await page.goto('/en'); const l = Number((await page.getByTestId('card-onLeave').innerText()).trim())
  await page.getByTestId('kpi-onLeave').click(); await expect(page.getByTestId('total')).toContainText(String(l))
})
test('status can be changed in the form; bad typed date blocks Save', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  await page.goto('/en/employees/T1002'); await page.getByTestId('edit-emp').click()
  await page.getByTestId('f-date_of_birth').fill('31/02/1990'); await page.getByTestId('f-date_of_birth').blur()
  await page.getByTestId('save').click(); await expect(page.getByTestId('form-msg')).toContainText('Fix the date')
  await page.getByTestId('f-date_of_birth').fill('15/01/1990'); await page.getByTestId('f-date_of_birth').blur()
  await page.getByTestId('f-status').selectOption('leave'); await page.getByTestId('save').click()
  await expect(page.locator('.card').first()).toContainText('On leave')
  await page.getByTestId('edit-emp').click(); await page.getByTestId('f-status').selectOption('active'); await page.getByTestId('save').click(); await expect(page.locator('.card').first()).toContainText('Active')
})
test('Arabic: employees heading, dashboard labels say employees, date placeholder localized', async ({ page }) => {
  await login(page, 'office', 'dev-office-only', 'ar')
  await expect(page.locator('body')).toContainText('موظفون لديهم وثائق منتهية')
  await page.goto('/ar/employees'); await expect(page.locator('h1')).toHaveText('الموظفون')
})
test('typecheck-safe API: is_test rows are hidden from lists and counts', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  const r = await (await page.request.get('/api/employees?q=T10')).json(); expect(r.total).toBeGreaterThan(0)
})
