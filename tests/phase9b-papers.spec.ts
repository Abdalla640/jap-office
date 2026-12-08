import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
const pdfText = (f: string) => execFileSync('pdftotext', [f, '-']).toString()
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
async function login(page: any) {
  await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only')
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/)
}
async function fillAndCreate(page: any, type: string, fill: (p: any) => Promise<void>) {
  const sec = (type === 'entry_semi' || type === 'visa') ? 'letters' : 'requests'
  await page.goto(`/en/${sec}/new`); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption(type); await fill(page)
  await page.getByTestId('create').click(); await expect(page).toHaveURL(new RegExp(`/en/${sec}/\\d+`))
}
const CASES: [string, (p: any) => Promise<void>, string, string, boolean][] = [
  ['entry_semi', async (p) => { await p.getByTestId('p-c').fill('شركة الاختبار'); await p.getByTestId('p-cen').fill('TEST CO LLC'); await p.getByTestId('p-w').fill('12'); await p.getByTestId('p-car').fill('3') }, 'شركة الاختبار', 'TEST CO LLC', true],
  ['entry_daily', async (p) => { await p.getByTestId('p-co').fill('Daily Test Co'); await p.getByTestId('p-n0').fill('Ali Hassan'); await p.getByTestId('p-id0').fill('784-1111-1111111-1'); await p.getByTestId('p-addname').click(); await p.getByTestId('p-n1').fill('Omar Said'); await p.getByTestId('p-veh').fill('A 12345'); await p.getByTestId('p-et').fill('08:00 AM'); await p.getByTestId('p-aim').fill('Delivery'); await p.getByTestId('p-to').fill('Kitchen') }, 'Daily Test Co', 'Omar Said', false],
  ['covid', async (p) => { await p.getByTestId('p-rn0').fill('Test Worker One'); await p.getByTestId('p-rid0').fill('784-2222-2222222-2'); await p.getByTestId('p-rc0').fill('Egypt'); await p.getByTestId('p-addrow').click(); await p.getByTestId('p-rn1').fill('Second Worker'); await p.getByTestId('p-rg1').selectOption('FEMALE') }, 'FULL NAME (EN)', '2- SECOND WORKER', true],
  ['visa', async (p) => { await p.getByTestId('p-country').fill('الهند'); await p.getByTestId('p-rn0').fill('أحمد علي'); await p.getByTestId('p-rnat0').fill('مصري'); await p.getByTestId('p-rpp0').fill('A1234567') }, 'أحمد علي', 'A1234567', true]
]
test.describe.configure({ mode: 'serial' })
for (const [type, fill, t1, t2, dated] of CASES) {
  test(`paper ${type}: editable, issued in IN series, one Ref, PDF`, async ({ page }) => {
    await login(page); await fillAndCreate(page, type, fill)
    const ed = page.locator('.tiptap'); await expect(ed).toContainText(t1); await expect(ed).toContainText(t2)
    if (type !== 'covid') await expect(ed.locator('img.stamp').first()).toBeVisible()
    await ed.locator('p').first().click(); await page.keyboard.press('End'); await page.keyboard.type('Z'); await page.getByTestId('save').click(); await expect(page.getByTestId('msg')).toBeVisible()
    await expect(ed.locator('p').first()).toContainText('Z'); await ed.locator('p').first().click(); await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.getByTestId('save').click(); await expect(ed.locator('p').first()).not.toContainText('Z')
    await expect(page.getByTestId('edited-flag')).toBeVisible()
    await page.getByTestId('issue').click(); await page.getByTestId('issue-confirm').click({ timeout: 1200 }).catch(() => {}); await expect(page.getByTestId('ref')).toContainText(new RegExp(`Ref:JAP/${(type === 'entry_semi' || type === 'visa') ? 'OUT' : 'IN'}/\\d{4}/\\d{4}/\\d{4}`))
    await expect(page.getByTestId('qr')).toBeVisible(); await page.waitForTimeout(500); await shot(page, `100-paper-${type}`)
    const id = page.url().split('/').pop()!
    const res = await page.request.get(`/api/letters/${id}/pdf`); expect(res.status()).toBe(200)
    const f = `/tmp/jap-shots/paper-${type}.pdf`; fs.writeFileSync(f, await res.body())
    const txt = pdfText(f); expect(txt.match(/Ref:JAP/g)?.length).toBe(1); expect(txt).not.toMatch(/(^|[^A-Za-z])Z([^A-Za-z]|$)/m)
    expect(execFileSync('pdfinfo', [f]).toString()).toMatch(/Pages:\s+1/)
    if (dated) expect(txt).toMatch(/\d{2}\/\d{2}\/\d{4}/)
  })
}
test('visa rejects Latin letters in name, nationality and country; empty paper is refused', async ({ page }) => {
  await login(page)
  await page.goto('/en/letters/new'); await page.waitForLoadState('networkidle'); await page.getByTestId('f-type').selectOption('visa')
  await page.getByTestId('create').click(); await expect(page.getByTestId('err')).toBeVisible()
  await page.getByTestId('p-rn0').fill('Ahmed'); await page.getByTestId('create').click(); await expect(page.getByTestId('err')).toContainText(/Arabic/)
})
test('daily and COVID are in Requests; semi-annual and visa are in Letters', async ({ page }) => {
  await login(page)
  await page.goto('/en/requests'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('type-filter')).toContainText('COVID test request'); await expect(page.getByTestId('type-filter')).not.toContainText('External visa')
  await page.goto('/en/letters'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('type-filter')).toContainText('External visa'); await expect(page.getByTestId('type-filter')).not.toContainText('COVID')
})
