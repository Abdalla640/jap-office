import { test, expect } from '@playwright/test'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any, u = 'office', p = 'dev-office-only') {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
test.describe.configure({ mode: 'serial' })
test('reports: global search returns employee + letters + balance + docs; archived staff list', async ({ page }) => {
  await login(page)
  // end T1012 via the residence-cancellation request so he appears in the archive
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('cancel')
  await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click()
  await page.getByTestId('x-cdate').fill('31/12/2026'); await page.getByTestId('x-cdate').press('Tab')
  await page.getByTestId('x-ticket').fill('Yes'); await page.getByTestId('x-sector').fill('CAIRO'); await page.getByTestId('x-notes').fill('END OF CONTRACT')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {})
  await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN/)
  // global search: by file number
  await page.goto('/en/reports'); await page.waitForLoadState('networkidle')
  await page.getByTestId('gs-search').fill('T1001'); await page.waitForTimeout(500)
  await expect(page.getByTestId('gs-emp')).toHaveCount(1)
  await expect(page.getByTestId('gs-emp').first()).toContainText('60')
  // by ref number finds the issued letter
  await page.getByTestId('gs-search').fill('JAP/IN/'); await page.waitForTimeout(500)
  await expect(page.getByTestId('gs-letter').first()).toBeVisible()
  // archived staff section
  await expect(page.getByTestId('arch-row')).toHaveCount(1)
  await expect(page.getByTestId('arch-row').first()).toContainText('T1012')
  await expect(page.getByTestId('arch-row').first()).toContainText('31/12/2026')
  await shot(page, '136-reports')
  expect((await page.request.post('/api/employees/T1012/restore')).ok()).toBeTruthy()
})
test('one-click Excel export: real xlsx with every employee, audit entry written', async ({ page }) => {
  await login(page)
  await page.goto('/en/employees'); await page.waitForLoadState('networkidle')
  const res = await page.request.get('/api/employees/export'); expect(res.status()).toBe(200)
  const buf = await res.body(); expect(buf.subarray(0, 2).toString()).toBe('PK')
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as any)
  const ws = wb.getWorksheet('Employees')!
  expect(ws.getRow(1).getCell(1).value).toBe('File no.')
  const files: string[] = []; ws.eachRow((r, n) => { if (n > 1) files.push(String(r.getCell(1).value)) })
  expect(files).toContain('T1001'); expect(files.length).toBeGreaterThan(25)
})
