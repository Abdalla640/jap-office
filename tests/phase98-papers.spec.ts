import { test, expect } from '@playwright/test'
async function login(page: any) { await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/) }
async function issue(page: any, fn: string) {
  const r = await page.request.post('/api/letters', { data: { type: 'salary_en', employee: fn, addressee: 'wm', gender: 'm' } })
  expect(r.ok()).toBeTruthy(); const { id } = await r.json()
  const i = await page.request.post(`/api/letters/${id}/issue`); expect(i.ok()).toBeTruthy()
}
test('papers of the day: lists the papers issued today, one combined PDF', async ({ page }) => {
  await login(page)
  await issue(page, 'T1015'); await issue(page, 'T1016')
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
  const list = await (await page.request.get('/api/papers/day?date=' + today)).json()
  expect(list.length).toBeGreaterThanOrEqual(2); expect(list.map((x: any) => x.ref_no).join()).toContain('/OUT/')
  const pdf = await page.request.get('/api/papers/day-pdf?date=' + today)
  expect(pdf.ok()).toBeTruthy(); const buf = await pdf.body()
  expect(buf.subarray(0, 5).toString()).toBe('%PDF-'); expect((buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length).toBeGreaterThanOrEqual(2)
  await page.goto('/en/papers'); await page.waitForLoadState('networkidle'); expect(await page.getByTestId('p-row').count()).toBeGreaterThanOrEqual(2)
  await page.screenshot({ path: '/tmp/jap-shots/126-papers.png', fullPage: true })
  const empty = await page.request.get('/api/papers/day-pdf?date=2020-01-01'); expect(empty.status()).toBe(404)
})
