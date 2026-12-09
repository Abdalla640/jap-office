import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
import { execFileSync } from 'node:child_process'
const sql = async (q: string, a: any[] = []) => { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); try { return (await c.query(q, a))[0] as any[] } finally { await c.end() } }
async function login(page: any) { await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/) }
async function draft(page: any, type: string) {
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type)
  await page.getByTestId('f-emp').fill('T1015'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('wm')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/); await page.waitForLoadState('networkidle')
}
const px = (page: any) => page.locator('.tiptap').first().evaluate((e: any) => parseFloat(getComputedStyle(e).fontSize))
test.describe.configure({ mode: 'serial' })
test('font editor: bigger font, last choice becomes the default for the type, reset, audit; PDF uses it', async ({ page }) => {
  await login(page); await draft(page, 'salary_en')
  expect(await px(page)).toBe(14.5)
  for (let i = 0; i < 4; i++) await page.getByTestId('font-bigger').click()
  await expect(page.getByTestId('font-size')).toHaveText('16.5px'); expect(await px(page)).toBe(16.5)
  await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible()
  const st = await sql("SELECT font_size FROM type_styles WHERE type='salary_en'"); expect(Number(st[0].font_size)).toBe(16.5)
  expect((await sql("SELECT action FROM audit_log WHERE action='font_default'")).length).toBe(1)
  // the next letter of the same type starts at 16.5; another type is untouched
  await draft(page, 'salary_en'); expect(await px(page)).toBe(16.5)
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('ref')).toBeVisible()
  const id = page.url().split('/').pop()!
  const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200); fs.writeFileSync('/tmp/jap-shots/font-165.pdf', await res.body())
  expect(execFileSync('pdftotext', ['/tmp/jap-shots/font-165.pdf', '-']).toString().match(/Ref:JAP/g)?.length).toBe(1)
  await draft(page, 'salary_ar'); expect(await px(page)).toBe(14.5)
  await draft(page, 'salary_en')
  await page.screenshot({ path: '/tmp/jap-shots/110-font-bar.png', fullPage: true })
  await page.getByTestId('font-reset').click(); await expect(page.getByTestId('font-size')).toHaveText('14.5px'); expect(await px(page)).toBe(14.5)
  expect((await sql("SELECT * FROM type_styles WHERE type='salary_en'")).length).toBe(0)
  expect((await sql("SELECT action FROM audit_log WHERE action='font_reset'")).length).toBe(1)
  await draft(page, 'salary_en'); expect(await px(page)).toBe(14.5)
})
test('a very large font never shrinks by itself: the guard warns instead', async ({ page }) => {
  await login(page); await draft(page, 'salary_en')
  for (let i = 0; i < 16; i++) await page.getByTestId('font-bigger').click()
  await expect(page.getByTestId('font-size')).toHaveText('22.5px'); await page.waitForTimeout(800)
  expect(await px(page)).toBe(22.5)
  await expect(page.getByTestId('overflow-warn')).toBeVisible()
  await page.getByTestId('font-reset').click()
})
test('saved wording template: save from a manual letter, reuse in a new one, listed and deletable in Settings', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('manual_en')
  await page.getByTestId('f-emp').fill('T1012'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/); await page.waitForLoadState('networkidle')
  const ed = page.locator('.tiptap'); await ed.locator('p').first().click(); await page.keyboard.type('MY-OWN-WORDING-123')
  await page.getByTestId('tpl-name').fill('Greeting'); await page.getByTestId('tpl-save').click(); await expect(page.getByTestId('tpl-msg')).toBeVisible()
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('manual_en'); await expect(page.getByTestId('f-tpl')).toBeVisible()
  await page.getByTestId('f-tpl').selectOption({ label: 'Greeting' }); await page.getByTestId('f-emp').fill('T1013'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('create').click()
  await expect(page).toHaveURL(/\/en\/letters\/\d+/); await expect(page.locator('.tiptap')).toContainText('MY-OWN-WORDING-123')
  expect((await sql("SELECT action FROM audit_log WHERE action='template_save'")).length).toBe(1)
  await page.goto('/en/settings/templates'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('tpl-row')).toHaveCount(1); await page.screenshot({ path: '/tmp/jap-shots/111-templates.png', fullPage: true })
  await page.getByTestId('tpl-del').click(); await expect(page.getByTestId('tpl-row')).toHaveCount(0)
})
test('last addressee is suggested on new letters, never on forms', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en')
  await page.getByTestId('f-emp').fill('T1015'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('gdrfa'); await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/\d+/)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en'); await expect(page.getByTestId('f-addr')).toHaveValue('gdrfa')
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('passport'); await expect(page.getByTestId('f-addr')).toHaveCount(0)
})
test('control panel: saved addressees (suggested on new letters) and one-click undo of the last edit', async ({ page }) => {
  await login(page)
  await page.goto('/en/settings/addressees'); await page.waitForLoadState('networkidle')
  await page.getByTestId('ad-en').fill('Test Bank LLC'); await page.getByTestId('ad-ar').fill('بنك تجريبي'); await page.getByTestId('ad-add').click(); await expect(page.getByTestId('ad-row')).toHaveCount(1)
  await page.screenshot({ path: '/tmp/jap-shots/112-addressees.png', fullPage: true })
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en'); await page.getByTestId('f-addr').selectOption('other')
  await expect(page.locator('#saved-ad option')).toHaveCount(1)
  await page.goto('/en/settings'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('undo-what')).toContainText('Addressee added')
  await page.screenshot({ path: '/tmp/jap-shots/113-undo.png', fullPage: true })
  await page.getByTestId('undo-btn').click(); await expect(page.getByTestId('undo-what')).not.toContainText('Addressee added')
  expect((await sql('SELECT id FROM saved_addressees')).length).toBe(0)
  expect((await sql("SELECT id FROM audit_log WHERE action='undo'")).length).toBe(1)
  // employee edit undone
  const before = (await sql("SELECT work_place_en w FROM employees WHERE file_no='T1020'"))[0].w
  await page.goto('/en/employees/T1020'); await page.waitForLoadState('networkidle'); await page.getByTestId('edit-emp').click()
  await page.getByTestId('f-work_place_en').fill('Undo Test Place'); await page.getByTestId('save').click(); await expect(page.getByText('Undo Test Place')).toBeVisible()
  await page.goto('/en/settings'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('undo-what')).toContainText('Employee edit')
  await page.getByTestId('undo-btn').click(); await expect(page.getByTestId('undo-what')).not.toContainText('T1020')
  expect((await sql("SELECT work_place_en w FROM employees WHERE file_no='T1020'"))[0].w).toBe(before)
})
test('backup download holds no logins; restore needs RESTORE, replaces data in one go, audit; bad file refused', async ({ page }) => {
  await login(page)
  const r = await page.request.get('/api/backup'); expect(r.status()).toBe(200)
  const txt = await r.text(); expect(txt).not.toMatch(/password|hash/i)
  const bk = JSON.parse(txt); expect(bk.tables.employees.length).toBeGreaterThan(5)
  const n = bk.tables.employees.length
  await sql("UPDATE employees SET work_place_en='CHANGED-AFTER-BACKUP' WHERE file_no='T1021'")
  fs.writeFileSync('/tmp/jap-bk.json', txt); fs.writeFileSync('/tmp/jap-bad.json', '{"a":1}')
  await page.goto('/en/settings'); await page.waitForLoadState('networkidle'); await expect(page.locator('body')).not.toContainText('set.'); await page.screenshot({ path: '/tmp/jap-shots/115-settings-en.png', fullPage: true })
  await page.goto('/ar/settings'); await page.waitForLoadState('networkidle'); await expect(page.locator('body')).not.toContainText('set.'); await page.screenshot({ path: '/tmp/jap-shots/116-settings-ar.png', fullPage: true })
  await page.goto('/en/settings/backup'); await page.waitForLoadState('networkidle')
  await page.getByTestId('bk-file').setInputFiles('/tmp/jap-bad.json'); await expect(page.getByTestId('bk-err')).toBeVisible()
  await page.getByTestId('bk-file').setInputFiles('/tmp/jap-bk.json'); await expect(page.getByTestId('bk-info')).toContainText('employees: ' + n)
  await expect(page.getByTestId('bk-restore')).toBeDisabled()
  await page.screenshot({ path: '/tmp/jap-shots/114-backup.png', fullPage: true })
  await page.getByTestId('bk-confirm').fill('RESTORE'); await page.getByTestId('bk-restore').click(); await expect(page.getByTestId('bk-msg')).toBeVisible()
  expect((await sql("SELECT work_place_en w FROM employees WHERE file_no='T1021'"))[0].w).not.toBe('CHANGED-AFTER-BACKUP')
  expect((await sql('SELECT COUNT(*) n FROM employees'))[0].n).toBe(n)
  expect((await sql("SELECT id FROM audit_log WHERE action='restore'")).length).toBe(1)
  expect(fs.readdirSync('backups').some(f => f.startsWith('pre-restore-'))).toBe(true)
  const bad = await page.request.post('/api/backup/restore', { data: { backup: { format: 'jap-backup', version: 1, tables: { employees: [{ nope: 1 }], letters: [], letter_counters: [], type_styles: [], letter_templates: [], saved_addressees: [] } } } }); expect(bad.status()).toBe(422)
  expect((await sql('SELECT COUNT(*) n FROM employees'))[0].n).toBe(n)
})
test('health box: database ok, tables present, counts, last backup', async ({ page }) => {
  await login(page)
  await page.goto('/en/settings/health'); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('hl-db')).toContainText('OK'); await expect(page.getByTestId('hl-tables')).toContainText('All present')
  const n = (await sql('SELECT COUNT(*) n FROM employees'))[0].n; await expect(page.getByTestId('health')).toContainText(String(n))
  await expect(page.getByTestId('hl-backup')).not.toHaveText('Never')
  await page.screenshot({ path: '/tmp/jap-shots/117-health.png', fullPage: true })
})
test('CSV import: preview writes nothing, apply adds new file numbers only, never overwrites, gender stays empty, audit', async ({ page }) => {
  await login(page)
  const csv = 'ID,Name,Job,Nationality,ResidenceExpiry,PassportExpiry,EmiratesIdExpiry,CancelledOn,NameAr,JobAr,Salary,HireDate,BirthDate,PassportNo,BasicSalary\n' +
    '88001,IMPORT TEST ONE,Driver,Testland,2028-01-01,2028-02-02,2028-03-03,,اختبار واحد,سائق,3000,2020-01-01,1990-01-01,PX1,2000\n' +
    '88002,IMPORT TEST TWO,Cook,Testland,,,,,,,,,,,\n' +
    'abc,BAD ID,,,,,,,,,,,,,\n' +
    ''
  fs.writeFileSync('/tmp/jap-imp.csv', csv)
  const before = (await sql("SELECT name_en FROM employees WHERE file_no='T1011'"))[0]
  const cnt = (await sql('SELECT COUNT(*) n FROM employees'))[0].n
  await page.goto('/en/settings/import'); await page.waitForLoadState('networkidle')
  await page.getByTestId('im-file').setInputFiles('/tmp/jap-imp.csv'); await expect(page.getByTestId('im-prev')).toBeVisible()
  await expect(page.getByTestId('im-new')).toContainText('2'); await expect(page.getByTestId('im-row')).toHaveCount(2)
  expect((await sql('SELECT COUNT(*) n FROM employees'))[0].n).toBe(cnt)
  await page.screenshot({ path: '/tmp/jap-shots/118-import.png', fullPage: true })
  await page.getByTestId('im-apply').click(); await expect(page.getByTestId('im-msg')).toContainText('2')
  const r = await sql("SELECT file_no,gender,job_title_ar,is_test FROM employees WHERE file_no IN ('88001','88002') ORDER BY file_no"); expect(r.length).toBe(2); expect(r[0].gender).toBeNull(); expect(r[0].job_title_ar).toBe('سائق')
  expect((await sql('SELECT COUNT(*) n FROM employees'))[0].n).toBe(cnt + 2)
  expect((await sql("SELECT name_en FROM employees WHERE file_no='T1011'"))[0].name_en).toBe(before.name_en)
  expect((await sql("SELECT id FROM audit_log WHERE action='import'")).length).toBe(1)
  await page.goto('/en/settings/import'); await page.waitForLoadState('networkidle'); await page.getByTestId('im-file').setInputFiles('/tmp/jap-imp.csv'); await expect(page.getByTestId('im-new')).toContainText('0'); await expect(page.getByTestId('im-apply')).toBeDisabled()
  await sql("DELETE FROM employees WHERE file_no IN ('88001','88002')")
})
async function loginAs(page: any, u: string, p: string) { await page.context().clearCookies(); await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(p); await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp('/en' + (u === 'manager' ? '/requests' : '') + '/?$')) }
async function newReq(page: any, type: string, fn: string) {
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type)
  await page.getByTestId('f-emp').fill(fn); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/); await page.waitForLoadState('networkidle')
  return page.url().split('/').pop()
}
test('requests cycle: send to manager, locked, manager returns, office edits and resubmits, manager approves (IN ref); reject; cancel; office final approval; history and audit', async ({ page }) => {
  await login(page)
  // A: submit -> lock -> return -> resubmit -> approve
  const a = await newReq(page, 'passport', 'T1016')
  await page.getByTestId('send-manager').click(); await expect(page.getByTestId('approval')).toContainText('Awaiting manager')
  expect((await page.request.put('/api/letters/' + a, { data: { body_html: '<p>x</p>', body_dir: 'ltr' } })).status()).toBe(409)
  await page.goto('/en/requests'); await page.waitForLoadState('networkidle'); await page.getByTestId('chip-awaiting').click(); await expect(page.getByTestId('row-approval').first()).toContainText('Awaiting manager')
  await page.screenshot({ path: '/tmp/jap-shots/119-req-list.png', fullPage: true })
  await loginAs(page, 'manager', 'dev-manager-only')
  await page.goto('/en/requests/' + a); await page.waitForLoadState('networkidle')
    await page.getByTestId('mgr-reason').fill('fix the passport number'); await page.screenshot({ path: '/tmp/jap-shots/120-mgr-box.png', fullPage: true }); await page.getByTestId('mgr-return').click(); await expect(page.getByTestId('approval')).toContainText('Returned')
  await loginAs(page, 'office', 'dev-office-only')
  await page.goto('/en/requests/' + a); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('send-manager')).toBeVisible()
  await page.getByTestId('send-manager').click(); await expect(page.getByTestId('approval')).toContainText('Awaiting manager')
  await loginAs(page, 'manager', 'dev-manager-only')
  await page.goto('/en/requests/' + a); await page.waitForLoadState('networkidle'); await page.getByTestId('mgr-approve').click(); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN\//)
  await page.screenshot({ path: '/tmp/jap-shots/121-req-approved-history.png', fullPage: true })
  expect((await sql('SELECT action FROM request_events WHERE letter_id=? ORDER BY id', [a])).map((r: any) => r.action)).toEqual(['submit', 'return', 'resubmit', 'approve'])
  // B: reject
  await loginAs(page, 'office', 'dev-office-only'); const b = await newReq(page, 'renewal', 'T1017'); await page.getByTestId('send-manager').click()
  await loginAs(page, 'manager', 'dev-manager-only'); await page.goto('/en/requests/' + b); await page.waitForLoadState('networkidle')
  await page.getByTestId('mgr-reject').click(); await expect(page.getByTestId('approval')).toContainText('Rejected')
  expect((await page.request.post(`/api/letters/${b}/issue`)).status()).toBe(403)
  // C: cancel, and cancelled cannot be issued
  await loginAs(page, 'office', 'dev-office-only'); const c = await newReq(page, 'return', 'T1018'); await page.getByTestId('cancel-req').click(); await expect(page.getByTestId('approval')).toContainText('Cancelled')
  expect((await page.request.post(`/api/letters/${c}/issue`)).status()).toBe(409)
  // D: office final approval with a simple confirm, no manager; also from "submitted"
  const d = await newReq(page, 'passport', 'T1019'); await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click(); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN\//)
  expect((await sql('SELECT action FROM request_events WHERE letter_id=?', [d])).map((r: any) => r.action)).toEqual(['office_final'])
  const e = await newReq(page, 'passport', 'T1022'); await page.getByTestId('send-manager').click(); await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click(); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/IN\//)
  // letters stay direct: no send-to-manager on a salary letter
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('manual_en'); await page.getByTestId('f-emp').fill('T1023'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('create').click(); await expect(page.getByTestId('send-manager')).toHaveCount(0)
  expect((await sql("SELECT action FROM audit_log WHERE action IN ('request_submit','request_return','request_reject','request_cancel','request_approve')")).length).toBeGreaterThanOrEqual(6)
})
test('letterhead images: default approved, replace top, preview and PDF use it, reset returns the approved one, bad file refused, audit', async ({ page }) => {
  await login(page)
  const orig = await (await page.request.get('/api/letterhead/top')).body()
  await page.goto('/en/settings/letterhead'); await page.waitForLoadState('networkidle')
  await page.getByTestId('lh-file-top').setInputFiles('tests/fixtures/lh-test.png'); await expect(page.getByTestId('lh-msg')).toBeVisible()
  const now = await (await page.request.get('/api/letterhead/top')).body(); expect(now.equals(orig)).toBe(false)
  await page.screenshot({ path: '/tmp/jap-shots/122-letterhead.png', fullPage: true })
  const id = (await sql("SELECT id FROM letters WHERE status='issued' AND type='salary_en' LIMIT 1"))[0].id
  const pdf = await page.request.get(`/api/letters/${id}/pdf`); expect(pdf.status()).toBe(200)
  fs.writeFileSync('/tmp/jap-lh.pdf', await pdf.body()); const imgs = execFileSync('pdfimages', ['-list', '/tmp/jap-lh.pdf']).toString(); expect(imgs).toMatch(/png|image/i)
  fs.writeFileSync('/tmp/jap-bad.txt', 'not an image'); await page.getByTestId('lh-file-foot').setInputFiles('/tmp/jap-bad.txt'); await expect(page.getByTestId('lh-err')).toBeVisible()
  await page.getByTestId('lh-reset-top').click(); await expect(page.getByTestId('lh-msg')).toContainText('approved')
  expect((await (await page.request.get('/api/letterhead/top')).body()).equals(orig)).toBe(true)
  expect((await sql("SELECT action FROM audit_log WHERE action IN ('letterhead_save','letterhead_reset')")).length).toBe(2)
  expect((await sql('SELECT COUNT(*) n FROM letterhead_images'))[0].n).toBe(0)
})
async function leaveForm(page: any, fn: string, lt: string, s: string, e: string) {
  await page.goto('/en/requests/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('leave')
  await page.getByTestId('f-emp').fill(fn); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('x-ltype').selectOption(lt)
  for (const [k, v] of Object.entries({ 'x-start': s, 'x-end': e })) { const el = page.getByTestId(k); await el.fill(v); await el.press('Tab') }
}
test('leave: days exclude travel and return day, balance 60 minus paid leave, unpaid not deducted, overlap warning, end before start refused, 90-day exception needs a reason', async ({ page }) => {
  test.setTimeout(180000)
  await login(page)
  await leaveForm(page, 'T1024', 'annual', '01/06/2026', '10/06/2026')
  await expect(page.getByTestId('lv-days')).toContainText('8'); await expect(page.getByTestId('lv-balance')).toContainText('60'); await expect(page.getByTestId('lv-balance')).toContainText('52')
  await page.screenshot({ path: '/tmp/jap-shots/123-leave-form.png', fullPage: true })
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click(); await expect(page.getByTestId('ref')).toBeVisible()
  expect((await sql("SELECT COUNT(*) n FROM leave_records WHERE employee_file_no='T1024'"))[0].n).toBe(1)
  // overlap: 8-15 June has leave days 9..14, the first leave has 2..9, so only 9 overlaps
  await leaveForm(page, 'T1024', 'annual', '08/06/2026', '15/06/2026'); await expect(page.getByTestId('lv-overlap')).toContainText('2026-06-09'); await expect(page.getByTestId('lv-balance')).toContainText('52')
  // unpaid and emergency are not deducted (only annual is)
  await leaveForm(page, 'T1024', 'unpaid', '01/08/2026', '10/08/2026'); await expect(page.getByTestId('lv-balance')).toContainText('not deducted')
  await leaveForm(page, 'T1024', 'emergency', '11/08/2026', '15/08/2026'); await expect(page.getByTestId('lv-balance')).toContainText('not deducted'); await expect(page.getByTestId('lv-balance')).toContainText('52')
  // end before start
  await leaveForm(page, 'T1024', 'annual', '20/06/2026', '10/06/2026'); await expect(page.getByTestId('lv-order')).toBeVisible()
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/requests\/new/)
  // 90 days in two years: a long unpaid leave needs an exception reason
  await leaveForm(page, 'T1024', 'unpaid', '01/09/2026', '15/12/2026'); await expect(page.getByTestId('lv-max')).toBeVisible()
  await page.getByTestId('create').evaluate((e: any) => e.click()); await expect(page.getByTestId('err')).toContainText('exception reason')
  await page.getByTestId('lv-exc').fill('Approved by office director'); await page.getByTestId('create').evaluate((e: any) => e.click()); await expect(page).toHaveURL(/\/en\/requests\/\d+/)
  // balances page
  await page.goto('/en/leave'); await page.waitForLoadState('networkidle'); await page.getByTestId('lv-search').fill('T1024'); await expect(page.getByTestId('lv-row')).toHaveCount(1); await expect(page.getByTestId('lv-row')).toContainText('52')
  await page.screenshot({ path: '/tmp/jap-shots/124-leave-balances.png', fullPage: true })
})
