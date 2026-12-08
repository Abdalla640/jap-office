import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
const sql = async (q: string, a: any[] = []) => { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); try { return (await c.query(q, a))[0] as any[] } finally { await c.end() } }
async function login(page: any) { await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/) }
async function newDraft(page: any, extra: number, short = false) {
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('salary_en')
  await page.getByTestId('f-emp').fill('T1015'); await page.getByTestId('emp-opt').first().click(); await page.getByTestId('f-addr').selectOption('wm')
  await page.getByTestId('create').click(); await expect(page).toHaveURL(/\/en\/letters\/(\d+)/)
  const id = Number(page.url().match(/letters\/(\d+)/)![1])
  const l = await (await page.request.get(`/api/letters/${id}`)).json()
  const more = Array.from({ length: extra }, (_, i) => short ? `<p>Extra paragraph ${i + 1}: one short line.</p>` : `<p>Extra paragraph ${i + 1}: long sentence two lines long long long long long long long long long long long long long long long long long long long long long.</p>`).join('')
  const html = String(l.body_html).replace(/(<p[^>]*>\s*Kind regards)/i, more + '$1')
  expect(html.length).toBeGreaterThan(String(l.body_html).length)
  const r = await page.request.put(`/api/letters/${id}`, { data: { body_html: html, body_dir: l.body_dir } }); expect(r.status()).toBe(200)
  await page.goto('/en/letters/' + id); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200)
  return id
}
test.describe.configure({ mode: 'serial' })
test('a moderately long letter is tightened automatically (spacing only, same font), no warning', async ({ page }) => {
  await login(page)
  let id = 0, found = false
  for (const n of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { // the first length that needs tightening but still fits
    id = await newDraft(page, n, true)
    if (await page.getByTestId('overflow-warn').count()) break
    if (await page.getByTestId('fit-note').count()) { found = true; break }
  }
  expect(found).toBe(true)
  await expect(page.getByTestId('fit-note')).toBeVisible(); await expect(page.getByTestId('overflow-warn')).toHaveCount(0)
  const fs1 = await page.locator('.flow .tiptap p').first().evaluate((e: any) => getComputedStyle(e).fontSize)
  expect(fs1).toBe('14.5px')
  await shot(page, '90-fit-tightened')
  await page.getByTestId('save').click(); await page.waitForTimeout(600)
  expect((await sql('SELECT JSON_EXTRACT(detail,"$.fit") f FROM letters WHERE id=?', [id]))[0].f).toBeGreaterThan(0)
})
test('a very long letter warns; two-page switch; QR and ref only on the last page; letterhead on both; PDF = 2 pages', async ({ page }) => {
  await login(page); const id = await newDraft(page, 12)
  await expect(page.getByTestId('overflow-warn')).toBeVisible(); await shot(page, '91-overflow-warning')
  await page.getByTestId('two-pages').check(); await expect(page.getByTestId('pgs')).toBeVisible(); await page.waitForTimeout(800)
  await expect(page.getByTestId('overflow-warn')).toHaveCount(0)
  expect(await page.locator('.pgs .pg[data-used="1"], .pgs .pg[data-pg="1"]').count()).toBe(2)
  expect(await page.locator('.pgs .pg[data-pg="2"] .tail').count()).toBe(1); expect(await page.locator('.pgs .pg[data-pg="1"] .tail').count()).toBe(0)
  expect(await page.locator('.pgs .lh').count()).toBe(2)
  await shot(page, '92-two-page-preview')
  await page.getByTestId('save').click(); await page.waitForTimeout(600)
  await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('ref')).toContainText(/Ref:JAP\/OUT/)
  await expect(page.locator('.pgs .pg[data-pg="2"] .qrr')).toContainText(/JAP\/OUT/); await shot(page, '93-two-page-issued')
  const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200)
  fs.writeFileSync('/tmp/jap-shots/letter-two-page.pdf', await res.body())
  expect(execFileSync('pdfinfo', ['/tmp/jap-shots/letter-two-page.pdf']).toString()).toMatch(/Pages:\s+2/)
  const p2 = execFileSync('pdftotext', ['-f', '2', '-l', '2', '/tmp/jap-shots/letter-two-page.pdf', '-']).toString(), p1 = execFileSync('pdftotext', ['-f', '1', '-l', '1', '/tmp/jap-shots/letter-two-page.pdf', '-']).toString()
  expect((p1.match(/Ref:JAP/g) || []).length).toBe(0); expect((p2.match(/Ref:JAP/g) || []).length).toBe(1)
  expect(p1).toContain('Extra paragraph 1:'); expect(p2).toContain('Extra paragraph 12:')
  expect(p2).toContain('Kind regards')
})

test('longer than two pages: clear warning and Issue is disabled', async ({ page }) => {
  await login(page); await newDraft(page, 30)
  await page.getByTestId('two-pages').check(); await expect(page.getByTestId('overflow2-warn')).toBeVisible(); await expect(page.getByTestId('issue')).toBeDisabled(); await shot(page, '94-over-two-pages')
})
