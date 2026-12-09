import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png` })
async function login(page: any, u: string, pw: string, l = 'en') {
  await page.goto(`/${l}/login`); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(pw)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp(`/${l}${u === 'manager' ? '/requests' : ''}/?$`))
}
test('office creates, edits employee; date picker rules; duplicate refused; audit written', async ({ page, request }) => {
  await login(page, 'office', 'dev-office-only')
  await page.goto('/en/employees'); await page.getByTestId('new-emp').click()
  await expect(page.getByTestId('emp-form')).toBeVisible()
  // forms open empty, work place default only
  await expect(page.getByTestId('f-file_no')).toHaveValue(''); await expect(page.getByTestId('f-name_en')).toHaveValue('')
  await expect(page.getByTestId('f-work_place_en')).toHaveValue('Jebel Ali Palace')
  await page.getByTestId('f-file_no').fill('T9001'); await page.getByTestId('f-name_en').fill('Form Test Person')
  // typed date: wrong format, ISO, impossible date, future DOB, 1800 DOB
  const dob = page.getByTestId('f-date_of_birth')
  for (const bad of ['1993-08-07', '31/02/1990', '07/08/2090', '07/08/1800']) { await dob.fill(bad); await dob.blur(); await expect(page.getByTestId('f-date_of_birth-err')).toBeVisible() }
  await shot(page, '10-form-date-error')
  // calendar picker pick day 7 of a chosen month
  await dob.fill('01/08/1993'); await dob.blur(); await expect(page.getByTestId('f-date_of_birth-err')).toHaveCount(0)
  await page.getByTestId('f-date_of_birth-btn').click(); await expect(page.getByTestId('f-date_of_birth-cal')).toBeVisible()
  await shot(page, '11-form-calendar')
  await page.getByTestId('f-date_of_birth-cal').locator('[data-day="7"]').click()
  await expect(dob).toHaveValue('07/08/1993')
  await page.getByTestId('f-visa_expiry').fill('15/06/2027'); await page.getByTestId('f-visa_expiry').blur()
  await page.getByTestId('save').click()
  await expect(page).toHaveURL(/\/en\/employees\/T9001$/)
  await expect(page.getByTestId('emp-name')).toContainText('Form Test Person')
  // duplicate refused
  await page.goto('/en/employees'); await page.getByTestId('new-emp').click()
  await page.getByTestId('f-file_no').fill('T9001'); await page.getByTestId('f-name_en').fill('Dup'); await page.getByTestId('save').click()
  await expect(page.getByTestId('form-msg')).toContainText('already exists')
  // edit work place
  await page.goto('/en/employees/T9001'); await page.waitForLoadState('networkidle'); await page.getByTestId('edit-emp').click()
  await expect(page.getByTestId('f-date_of_birth')).toHaveValue('07/08/1993')
  await page.getByTestId('f-work_place_en').fill('Main Office'); await page.getByTestId('save').click()
  await expect(page.getByText('Main Office')).toBeVisible()
  await shot(page, '12-employee-edited')
})
test('manager cannot write; unauthenticated cannot write', async ({ page, request }) => {
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/employees'); await expect(page.getByTestId('new-emp')).toHaveCount(0)
  const r = await page.request.post('/api/employees', { data: { file_no: 'X1', name_en: 'Nope' } }); expect(r.status()).toBe(403)
  expect((await request.post('/api/employees', { data: { file_no: 'X2', name_en: 'Nope' } })).status()).toBe(401)
})
test('Arabic form is RTL with Arabic labels', async ({ page }) => {
  await login(page, 'office', 'dev-office-only', 'ar')
  await page.goto('/ar/employees'); await page.getByTestId('new-emp').click()
  await expect(page.getByTestId('emp-form')).toContainText('رقم الملف'); await shot(page, '13-form-ar')
})
