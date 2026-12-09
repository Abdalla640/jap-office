import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
const pdfText = (f: string) => execFileSync('pdftotext', [f, '-']).toString()
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any) {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only')
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
const CASES: [string, Record<string, string>, string][] = [
  ['passport', { 'x-start': '10/12/2026', 'x-purpose': 'RENEWAL', 'x-phone': '0501234567', 'x-end': '20/12/2026', 'x-dest': 'DUBAI' }, 'PASSPORT HAND OVER'],
  ['renewal', { 'x-duration': '3', 'x-phone': '0509999999' }, 'RESIDENCE REQUEST'],
  ['return', { 'x-start': '01/11/2026', 'x-end': '30/11/2026', 'x-phone': '0501111111', 'x-workplace': 'Jebel Ali Palace' }, 'employee return'],
  ['cancel', { 'x-cdate': '31/12/2026', 'x-ticket': 'Yes', 'x-sector': 'CAIRO', 'x-notes': 'END OF CONTRACT' }, 'CANCELLATION VISA FORM']
]
test.describe.configure({ mode: 'serial' })
for (const [type, vals, title] of CASES) {
  test(`form ${type}: fields, editor keeps layout after save, issue, PDF, no QR`, async ({ page }) => {
    await login(page)
    await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type)
    await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click()
    for (const [k, v] of Object.entries(vals)) { const el = page.getByTestId(k); await el.fill(v); if (k.match(/start|end|cdate/)) await el.press('Tab') }
    await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
    const ed = page.locator('.tiptap'); await expect(ed).toContainText(title); await expect(ed.locator('table.fx')).toBeVisible(); await expect(ed.locator('p.fsig img.stamp')).toBeVisible()
    await expect(ed).toContainText('T1012')
    await ed.locator('table.fx td.fv').first().click(); await page.keyboard.press('End'); await page.keyboard.type('Z'); await page.keyboard.press('Backspace'); await page.keyboard.type('Z'); await page.keyboard.press('Backspace'); await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible(); await page.reload(); await page.waitForLoadState('networkidle')
    await expect(page.locator('.tiptap table.fx')).toBeVisible(); await expect(page.locator('.tiptap p.fsig img.stamp')).toBeVisible()
    await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN/)
    await expect(page.getByTestId('qr')).toBeVisible(); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/IN\/\d{4}\/\d{4}\/000\d/)
    await page.waitForTimeout(400); await shot(page, `80-form-${type}`)
    const id = page.url().split('/').pop()!
    const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200); fs.writeFileSync(`/tmp/jap-shots/form-${type}.pdf`, await res.body()); expect(pdfText(`/tmp/jap-shots/form-${type}.pdf`).match(/Ref:JAP/g)?.length).toBe(1)
    if (type === 'cancel') { expect((await page.request.post('/api/employees/T1012/restore')).ok()).toBeTruthy() }
  })
}

for (const [type, loc] of [['manual_en', 'en'], ['manual_ar', 'ar']] as const) {
  test(`manual ${type}: blank page with letterhead, stamp, signature, QR + single ref`, async ({ page }) => {
    await login(page)
    await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type)
    await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click()
    await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
    const id = page.url().split('/').pop()!
    await page.goto(`/${loc}/letters/${id}`); await page.waitForLoadState('networkidle')
    const ed = page.locator('.tiptap'); await ed.locator('p').first().click(); await page.keyboard.type(type === 'manual_en' ? 'Manual English text.' : 'نص يدوي بالعربية.')
    await expect(ed.locator('p.sig img.stamp')).toBeVisible()
    await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible()
    await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/OUT/); await page.waitForTimeout(400)
    await shot(page, `81-${type}`)
    const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200); fs.writeFileSync(`/tmp/jap-shots/${type}.pdf`, await res.body()); expect(pdfText(`/tmp/jap-shots/${type}.pdf`).match(/Ref:JAP/g)?.length).toBe(1)
  })
}
test('salary EN: she/her field + Arabic TO line; stamp size and position editable and saved; experience has no stamp', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en')
  await page.getByTestId('f-emp').fill('T1013'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('wm'); await page.getByTestId('f-gender').selectOption('f')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  const ed = page.locator('.tiptap'); await expect(ed).toContainText('she is holding the position'); await expect(ed).toContainText('لمن يهمه الأمر'); await expect(ed).not.toContainText('his request')
  await page.getByTestId('st-bigger').click(); await page.getByTestId('st-right').click(); await page.getByTestId('st-down').click()
  const st = (await ed.locator('img.stamp').getAttribute('style'))!.replace(/\s/g, ''); expect(st).toContain('width:39.6mm'); expect(st).toContain('translate(1mm,1mm)')
  await page.getByTestId('qr-bigger').click(); await page.getByTestId('qr-right').click()
  await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible(); await page.reload(); await page.waitForLoadState('networkidle')
  expect((await page.locator('.tiptap img.stamp').getAttribute('style'))!.replace(/\s/g, '')).toContain('width:39.6mm')
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/OUT/)
  expect(((await page.getByTestId('qr').getAttribute('style')) || '').replace(/\s/g, '')).toContain('width:27mm')
  const id = page.url().split('/').pop()!; const res = await page.request.get(`/api/letters/${id}/pdf`); fs.writeFileSync('/tmp/jap-shots/salary-en-she.pdf', await res.body())
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('exp'); await page.getByTestId('f-emp').fill('T1014'); await page.getByTestId('emp-opt').first().click()
  await page.getByTestId('create').click(); await expect(page.locator('.tiptap p.exptitle')).toBeVisible(); await expect(page.locator('.tiptap img.stamp')).toHaveCount(0)
})

test('salary certificate for a non-employee (free fields) and requests list holds only forms', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_free_en')
  await page.getByTestId('fr-name').fill('JOHN CITIZEN'); await page.getByTestId('fr-nat').fill('Emirati'); await page.getByTestId('fr-job').fill('Driver'); await page.getByTestId('fr-salary').fill('5000'); await page.getByTestId('f-addr').selectOption('wm'); await page.getByTestId('create').click(); await expect(page.getByText('Choose the gender')).toBeVisible(); await page.getByTestId('f-gender').selectOption('m')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  await expect(page.locator('.tiptap')).toContainText('JOHN CITIZEN'); await expect(page.locator('.tiptap')).toContainText('(5,000) AED'); await expect(page.locator('.tiptap img.stamp')).toBeVisible()
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/OUT/); await shot(page, '82-salary-free')
  await page.goto('/en/requests'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('lrow')).toHaveCount(4); await shot(page, '83-requests'); const rows = await page.getByTestId('lrow').allInnerTexts(); expect(rows.join(' ')).toContain('JAP/IN'); expect(rows.join(' ')).not.toContain('JAP/OUT')
  await page.goto('/en/letters'); await page.waitForLoadState('networkidle'); expect((await page.getByTestId('lrow').allInnerTexts()).join(' ')).not.toContain('JAP/IN')
})

test('leave form: V211 text, days counted, IN ref, PDF one ref; cancel first row has 3 cells', async ({ page }) => {
  await login(page)
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('leave')
  await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click()
  for (const [k, v] of Object.entries({ 'x-start': '10/12/2026', 'x-end': '19/12/2026', 'x-dest': 'CAIRO' })) { const el = page.getByTestId(k); await el.fill(v); await el.press('Tab') }
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  const ed = page.locator('.tiptap'); await expect(ed).toContainText('Leave Request Form'); await expect(ed).toContainText('CAIRO'); await expect(ed).toContainText('10')
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/IN/)
  const id = page.url().split('/').pop()!
  const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200); fs.writeFileSync('/tmp/jap-shots/form-leave.pdf', await res.body())
  const tx = pdfText('/tmp/jap-shots/form-leave.pdf'); expect(tx.match(/Ref:JAP/g)?.length).toBe(1); expect(tx).toContain('Leave Request Form'); expect(tx).toContain('For office use')
  await shot(page, '84-form-leave')
})

test('employment certificate (employee + free fields) lives in Requests with OUT ref, no salary text', async ({ page }) => {
  await login(page)
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('employment_en')
  await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('wm'); await page.getByTestId('f-gender').selectOption('f')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  const ed = page.locator('.tiptap'); await expect(ed).toContainText('Whom It May Concern'); await expect(ed).toContainText('Employment Certificate / Proof of Employment'); await expect(ed).toContainText('Ms. TEST EMPLOYEE'); await expect(ed).toContainText('file no. T1012'); await expect(ed).toContainText('is still in service as of the date of this certificate'); await expect(ed).toContainText('since 01/03/2020'); await expect(ed).not.toContainText('salary'); await expect(ed).not.toContainText('Accommodation')
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/OUT/)
  const id = page.url().split('/').pop()!
  const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200); fs.writeFileSync('/tmp/jap-shots/employment-en.pdf', await res.body())
  const tx = pdfText('/tmp/jap-shots/employment-en.pdf'); expect(tx.match(/Ref:JAP/g)?.length).toBe(1); expect(tx).not.toContain('salary')
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('employment_free_ar')
  await page.getByTestId('fr-name').fill('JOHN CITIZEN'); await page.getByTestId('fr-name-ar').fill('جون سيتيزن'); await page.getByTestId('fr-job-ar').fill('سائق'); await page.getByTestId('f-addr').selectOption('wm'); await page.getByTestId('f-gender').selectOption('m')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  await expect(page.locator('.tiptap')).toContainText('جون سيتيزن'); await expect(page.locator('.tiptap')).not.toContainText('راتب شهري'); await expect(page.locator('.tiptap')).toContainText('لا يزال على رأس عمله حتى تاريخ هذه الشهادة'); await expect(page.locator('.tiptap')).not.toContainText('ملفه')
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr-ref')).toContainText(/Ref:JAP\/OUT/)
  const id2 = page.url().split('/').pop()!
  const r2 = await page.request.get(`/api/letters/${id2}/pdf`); fs.writeFileSync('/tmp/jap-shots/employment-ar.pdf', await r2.body()); await shot(page, '85-employment-ar')
  await page.goto('/en/letters'); await page.waitForLoadState('networkidle'); expect((await page.getByTestId('lrow').allInnerTexts()).join(' ')).not.toContain('Employment')
})

test('TEST badge shows on rows of test employees (file no starting with T) in letters and employees lists', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('test-badge').first()).toBeVisible()
  await page.goto('/en/employees'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('test-badge').first()).toBeVisible()
})

test('employee gender field defaults he/she in the certificate form; table row delete works in the editor', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en')
  await page.getByTestId('f-emp').fill('T1005'); await page.getByTestId('emp-opt').first().click()
  await expect(page.getByTestId('f-gender')).toHaveValue('f'); await page.getByTestId('f-addr').selectOption('wm')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  await expect(page.locator('.tiptap')).toContainText('she is holding')
  const rows = page.locator('.tiptap table tr'); const n = await rows.count()
  await page.locator('.tiptap table td').first().click(); await page.getByTestId('ed-del-row').click(); await expect(page.locator('.tiptap table tr')).toHaveCount(n - 1)
  await page.goto('/en/employees/T1005'); await page.waitForLoadState('networkidle'); await expect(page.getByText('Female')).toBeVisible()
})

test('migration runner is idempotent and rebuilds series from ref_no; verify matches with or without the Ref: prefix', async ({ page, request }) => {
  const run = () => execFileSync('node', ['scripts/migrate.mjs'], { env: { ...process.env, DB_PASSWORD: process.env.DB_PASSWORD || 'devpw' } }).toString()
  const mysql = await import('mysql2/promise'); const env = process.env
  const c = await mysql.createConnection({ host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 3306), user: env.DB_USER || 'jap', password: env.DB_PASSWORD || 'devpw', database: env.DB_NAME || 'jap' })
  const [[b4]] = await c.query("SELECT COUNT(*) n FROM letters WHERE ref_no IS NOT NULL AND series IS NOT NULL") as any
  expect(b4.n).toBeGreaterThan(0)
  expect(run()).toContain('nothing to change'); expect(run()).toContain('nothing to change')
  await c.query('ALTER TABLE letters DROP INDEX uq_series_year_serial'); await c.query('ALTER TABLE letters DROP COLUMN series'); await c.query('ALTER TABLE employees DROP COLUMN gender')
  expect(run()).toContain('letters.series'); expect(run()).toContain('nothing to change')
  const [[af]] = await c.query("SELECT COUNT(*) n FROM letters WHERE ref_no IS NOT NULL AND series IS NOT NULL") as any
  expect(af.n).toBe(b4.n)
  await c.query("UPDATE employees SET gender='m' WHERE file_no LIKE 'T%'"); await c.query("UPDATE employees SET gender='f' WHERE file_no='T1005'")
  const [[l]] = await c.query("SELECT ref_no FROM letters WHERE ref_no LIKE 'Ref:JAP/OUT/%' LIMIT 1") as any
  await c.end()
  expect((await (await request.get('/api/verify?ref=' + encodeURIComponent(l.ref_no))).json()).found).toBe(true)
  expect((await (await request.get('/api/verify?ref=' + encodeURIComponent(l.ref_no.replace('Ref:', '')))).json()).found).toBe(true)  // 42f: prefix optional (his printed-letter fix)
})

test('Arabic employment certificate wording: file number in the text, "since" hire date, still on the job until the date of the certificate (female form too)', async ({ page }) => {
  await login(page)
  for (const [emp, g, parts] of [['T1005', 'f', ['السيدة/', 'ورقم ملفها (T1005)', 'منذ تاريخ 01/03/2020', 'ولا تزال على رأس عملها حتى تاريخ هذه الشهادة', 'وقد أعطيت لها هذه الشهادة بناءً على طلبها']], ['T1006', 'm', ['السيد/', 'ورقم ملفه (T1006)', 'منذ تاريخ 01/03/2020', 'ولا يزال على رأس عمله حتى تاريخ هذه الشهادة']]] as const) {
    await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('employment_ar')
    await page.getByTestId('f-emp').fill(emp); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('wm'); await page.getByTestId('f-gender').selectOption(g)
    await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
    const tx = (await page.locator('.tiptap').innerText()).replace(/\s+/g, ' ')
    for (const x of parts) expect(tx).toContain(x)
    expect(tx).not.toContain('راتب شهري'); expect(tx).not.toContain('السكن')
    if (g === 'f') await shot(page, '86-employment-ar-new-wording')
  }
})
