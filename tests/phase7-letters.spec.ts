import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
const sql = async (q: string, a: any[] = []) => { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); const [r] = await c.query(q, a); await c.end(); return r as any[] }
async function login(page: any, u: string, pw: string, l = 'en') {
  await page.goto(`/${l}/login`); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(pw)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp(`/${l}${u === 'manager' ? '/requests' : ''}/?$`))
}
async function draft(page: any, type: string, emp: string, addr = 'wm') {
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type)
  await page.getByTestId('f-emp').fill(emp); await page.getByTestId('emp-opt').first().click()
  if (type.startsWith('salary')) await page.getByTestId('f-addr').selectOption(addr)
}
test.describe.configure({ mode: 'serial' })
test('letters start empty; draft, manual edit inside the A4 page, save, issue with ref from 0001; same type again allowed; audit in same transaction', async ({ page }) => {
  await login(page, 'office', 'dev-office-only')
  await page.goto('/en/letters'); await expect(page.getByTestId('none')).toBeVisible()
  await draft(page, 'salary_en', 'T1010'); await shot(page, '70-new-letter')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  await expect(page.getByTestId('status')).toHaveText('Draft')
  const ed = page.locator('.tiptap'); await expect(ed).toContainText('TEST EMPLOYEE'); await expect(ed).toContainText('Gross monthly salary')
  await ed.getByText('Kind regards,').click(); await page.keyboard.press('End'); await page.keyboard.type(' EDITED-BY-OFFICE')
  await page.getByTestId('tb-bold').click(); await page.getByTestId('tb-center').click(); await shot(page, '71-editor-en')
  await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible()
  await page.reload(); await expect(page.locator('.tiptap')).toContainText('EDITED-BY-OFFICE'); await expect(page.getByTestId('edited-flag')).toBeVisible()
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/OUT\/\d{4}\/\d{4}\/0001$/)
  await expect(page.locator('.tiptap')).toContainText('EDITED-BY-OFFICE')
  await expect(page.getByTestId('qr')).toBeVisible(); await shot(page, '72-issued-en')
  const a = await sql("SELECT action,entity_id FROM audit_log WHERE action LIKE 'letter_%' ORDER BY id"); expect(a.map(x => x.action)).toEqual(['letter_draft', 'letter_edit', 'letter_issue'])
  expect(a[2].entity_id).toMatch(/0001$/)
  // same type, same employee again: no block, no warning, next serial
  await draft(page, 'salary_en', 'T1010'); await page.getByTestId('create').click(); await page.getByTestId('issue').click()
  await expect(page.getByTestId('ref')).toContainText(/0002$/)
  const r = await sql('SELECT COUNT(DISTINCT ref_no) d, COUNT(ref_no) c FROM letters'); expect(r[0].d).toBe(2); expect(r[0].c).toBe(2)
})
test('PDF is a real A4 PDF; verify page valid; void -> cancelled', async ({ page, request }) => {
  await login(page, 'office', 'dev-office-only')
  const l = (await sql("SELECT id,ref_no FROM letters WHERE serial=1"))[0]
  const res = await page.request.get(`/api/letters/${l.id}/pdf`); expect(res.status()).toBe(200); expect(res.headers()['content-type']).toContain('application/pdf')
  const buf = await res.body(); expect(buf.subarray(0, 4).toString()).toBe('%PDF'); fs.writeFileSync('/tmp/jap-shots/letter-salary-en.pdf', buf); expect(execFileSync('pdftotext', ['/tmp/jap-shots/letter-salary-en.pdf', '-']).toString().match(/Ref:JAP\/OUT/g)?.length).toBe(1)
  const anon = await request.get('/api/letters/' + l.id + '/pdf', { headers: { cookie: '' } }); expect(anon.status()).toBe(401)
  await page.goto('/ar/verify?ref=' + encodeURIComponent(l.ref_no)); await expect(page.getByTestId('v-valid')).toBeVisible(); await shot(page, '73-verify-ar')
  await page.goto('/en/verify?ref=' + encodeURIComponent('Ref:JAP/OUT/2020/0101/9999')); await expect(page.getByTestId('v-none')).toBeVisible()
  await page.goto('/en/letters/' + l.id); await page.waitForLoadState('networkidle'); await page.getByTestId('void').click(); await page.getByTestId('void-reason').fill('test'); await page.getByTestId('void-ok').click()
  await expect(page.getByTestId('status')).toHaveText('Cancelled')
  await page.goto('/en/verify?ref=' + encodeURIComponent(l.ref_no)); await expect(page.getByTestId('v-void')).toBeVisible()
})
test('Arabic salary letter RTL + Arabic PDF; experience cert; passport expired blocks salary with manual number path', async ({ page }) => {
  await login(page, 'office', 'dev-office-only', 'ar')
  await draft(page, 'salary_ar', 'T1012', 'gdrfa');
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  const id = page.url().split('/').pop()!
  await page.goto('/ar/letters/' + id); await page.waitForLoadState('networkidle'); await expect(page.locator('.tiptap')).toContainText('يشهد مكتب قصر جبل علي'); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByTestId('tb-ltr').click(); await page.getByTestId('tb-rtl').click(); await shot(page, '74-editor-ar')
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('status')).toHaveText('صادر'); await shot(page, '75-issued-ar')
  const pdf = await page.request.get(`/api/letters/${id}/pdf`); expect(pdf.status()).toBe(200); fs.writeFileSync('/tmp/jap-shots/letter-salary-ar.pdf', await pdf.body()); expect(execFileSync('pdftotext', ['/tmp/jap-shots/letter-salary-ar.pdf', '-']).toString().match(/Ref:JAP\/OUT/g)?.length).toBe(1)
  await draft(page, 'exp', 'T1011'); await page.getByTestId('create').click(); await expect(page.locator('.tiptap')).toContainText('Experience Certificate'); await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('qr')).toBeVisible(); { const eid = page.url().split('/').pop()!; const r = await page.request.get(`/api/letters/${eid}/pdf`); fs.writeFileSync('/tmp/jap-shots/letter-exp.pdf', await r.body()); expect(execFileSync('pdftotext', ['/tmp/jap-shots/letter-exp.pdf', '-']).toString().match(/Ref:JAP\/OUT/g)?.length).toBe(1) }
  // expired passport (T1000 is expired in synthetic data)
  await draft(page, 'salary_en', 'T1000'); await expect(page.getByTestId('pp-expired')).toBeVisible()
  await page.getByTestId('create').click(); await expect(page.getByTestId('err')).toBeVisible(); await expect(page).toHaveURL(/letters\/new/)
  await page.getByTestId('f-newpp').fill('Z1234567'); await page.getByTestId('create').click(); await expect(page).toHaveURL(/letters\/\d+/); await expect(page.locator('.tiptap')).toContainText('Z1234567')
  // exp letter allowed even with expired passport
  await draft(page, 'exp', 'T1000'); await expect(page.getByTestId('pp-expired')).toHaveCount(0)
})
test('manager: read-only; cannot create or edit; every letter URL keeps language', async ({ page }) => {
  await login(page, 'manager', 'dev-manager-only')
  await page.goto('/en/letters'); await expect(page.getByTestId('new-letter')).toHaveCount(0)
  await page.goto('/en/letters/new'); await expect(page.getByTestId('ro')).toBeVisible()
  const id = (await sql("SELECT id FROM letters WHERE status='issued' LIMIT 1"))[0].id
  expect((await page.request.post('/api/letters', { data: { type: 'exp', employee: 'T1011' } })).status()).toBe(403)
  expect((await page.request.put('/api/letters/' + id, { data: { body_html: '<p>x</p>', body_dir: 'ltr' } })).status()).toBe(403)
  expect((await page.request.post(`/api/letters/${id}/issue`)).status()).toBe(403)
  await page.goto('/en/letters/' + id); await expect(page.getByTestId('issue')).toHaveCount(0); await expect(page.locator('.tiptap')).toHaveAttribute('contenteditable', 'false')
  for (const s of ['/letters', '/letters/new', '/letters/' + id]) { await page.goto('/en' + s); await page.getByTestId('lang').click(); await expect(page).toHaveURL(new RegExp('/ar' + s + '/?$')) }
})
for (const [w, h] of [[375, 812], [768, 1024], [1280, 800], [1920, 1080]]) for (const l of ['en', 'ar']) {
  test(`letters responsive ${l} ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await login(page, 'office', 'dev-office-only', l)
    const id = (await sql("SELECT id FROM letters WHERE status='issued' LIMIT 1"))[0].id
    await page.goto(`/${l}/letters`); await page.waitForLoadState('networkidle'); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2); await shot(page, `lr-list-${l}-${w}`)
    await page.goto(`/${l}/letters/${id}`); await expect(page.getByTestId('a4')).toBeVisible(); await page.waitForLoadState('networkidle'); await page.waitForFunction(() => innerWidth > 900 || getComputedStyle(document.querySelector('.a4')!).zoom !== '1'); await page.waitForTimeout(300)
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); expect(ov).toBeLessThanOrEqual(2)
    await shot(page, `lr-a4-${l}-${w}`)
  })
}
test('Arabic job title is a manual field in the employee form and is printed by the Arabic letter; bank addressee uses the entity name', async ({ page }) => {
  await login(page, 'office', 'dev-office-only', 'ar')
  await page.goto('/ar/employees/T1011'); await page.waitForLoadState('networkidle'); await page.getByTestId('edit-emp').click()
  await page.getByTestId('emp-form').locator('input').nth(5).waitFor()
  const lab = page.getByTestId('emp-form').getByText('المسمى الوظيفي بالعربي'); await expect(lab).toBeVisible()
  await lab.locator('xpath=following-sibling::input[1]').fill('محاسب قانوني'); await shot(page, '76-emp-job-ar')
  await page.getByTestId('emp-form').getByRole('button', { name: /حفظ/ }).click(); await expect(page.getByTestId('emp-form')).toHaveCount(0)
  await draft(page, 'salary_ar', 'T1011', 'bank'); await page.getByTestId('f-other').fill('Emirates NBD · بنك الإمارات دبي الوطني'); await page.getByTestId('create').click()
  await expect(page.locator('.tiptap')).toContainText('محاسب قانوني'); await expect(page.locator('.tiptap')).toContainText('بنك الإمارات دبي الوطني'); await shot(page, '77-ar-bank-jobar')
  await draft(page, 'salary_en', 'T1011', 'bank'); await page.getByTestId('f-other').fill('Emirates NBD · بنك الإمارات دبي الوطني'); await page.getByTestId('create').click()
  await expect(page.locator('.tiptap')).toContainText('Emirates NBD'); await expect(page.locator('.tiptap')).not.toContainText('بنك الإمارات')
  const bad = await page.request.post('/api/letters', { data: { type: 'salary_en', employee: 'T1011', addressee: 'bank' } }); expect(bad.status()).toBe(422)
})
