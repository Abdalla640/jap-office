import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
test.describe.configure({ mode: 'serial' })
test('insurance: upload card in the employee file, shown beside the employee in Reports, search works', async ({ page }) => {
  await login(page)
  // make a real PNG in the browser and upload it as T1017's insurance card
  await page.goto('/en/employees/T1017'); await page.waitForLoadState('networkidle')
  const dataUrl = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d')!; x.fillStyle = '#0a5'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.font = '40px sans-serif'; x.fillText('INS', 120, 110); return c.toDataURL('image/png') })
  const res = await page.request.post('/api/employees/T1017/documents/insurance', { data: { data: dataUrl } }); expect(res.ok()).toBeTruthy()
  await page.reload(); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('doc-img')).toBeVisible()
  await shot(page, '132-insurance-emp')
  // reports page: card beside the employee, sorted, searchable
  await page.goto('/en/insurance'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('ins-row').first()).toBeVisible()
  await page.getByTestId('ins-search').fill('T1017'); await page.waitForTimeout(400)
  await expect(page.getByTestId('ins-row')).toHaveCount(1); await expect(page.getByTestId('ins-card')).toBeVisible()
  await shot(page, '133-insurance-report')
  await page.getByTestId('ins-search').fill('T1018'); await page.waitForTimeout(400)
  await expect(page.getByTestId('ins-row')).toHaveCount(1); await expect(page.getByTestId('ins-none')).toBeVisible()
})
test('employee documents: upload slots per document type; e-archive inside Reports lists them', async ({ page }) => {
  await login(page)
  await page.goto('/en/employees/T1018'); await page.waitForLoadState('networkidle')
  const mk = (c1: string) => page.evaluate((c) => { const cv = document.createElement('canvas'); cv.width = 200; cv.height = 120; const x = cv.getContext('2d')!; x.fillStyle = c; x.fillRect(0, 0, 200, 120); return cv.toDataURL('image/png') }, c1)
  for (const [kind, color] of [['passport', '#36c'], ['eid_front', '#933']]) {
    const res = await page.request.post(`/api/employees/T1018/documents/${kind}`, { data: { data: await mk(color) } }); expect(res.ok()).toBeTruthy()
  }
  await page.reload(); await page.waitForLoadState('networkidle')
  await expect(page.locator('[data-testid="doc-passport"] [data-testid="doc-img"]')).toBeVisible()
  await expect(page.locator('[data-testid="doc-eid_front"] [data-testid="doc-img"]')).toBeVisible()
  await expect(page.locator('[data-testid="doc-residence"] [data-testid="doc-none"]')).toBeVisible()
  await shot(page, '138-documents')
  await page.goto('/en/reports'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('earch-row').first()).toBeVisible()
  await expect(page.getByTestId('earch-row').filter({ hasText: 'T1018' }).first()).toBeVisible()
  // bad kind refused
  expect((await page.request.post('/api/employees/T1018/documents/nonsense', { data: { data: await mk('#000') } })).status()).toBe(404)
})
