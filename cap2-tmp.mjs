import { chromium } from 'playwright'
const locale = process.argv[2]
const outdir = process.argv[3]
const base = 'http://127.0.0.1:3100'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, locale: locale === 'ar' ? 'ar-AE' : 'en-US' })
await p.goto(`${base}/${locale}/login`, { waitUntil: 'networkidle' })
await p.locator('[data-testid=u]').fill('office')
await p.locator('[data-testid=p]').fill('dev-office-only')
await p.locator('[data-testid=submit]').click()
await p.waitForURL(u => !u.toString().includes('login'), { timeout: 15000 })
await p.goto(`${base}/${locale}/employees`, { waitUntil: 'networkidle' })
await p.locator('[data-testid=row]').first().click()
await p.waitForTimeout(1000)
await p.screenshot({ path: `${outdir}/employee.png` })
console.log('shot employee', p.url())
await p.goto(`${base}/${locale}`, { waitUntil: 'networkidle' })
const btn = p.locator('[data-testid=menu] >> text=المساعد').or(p.locator('aside >> text=المساعد')).or(p.locator('aside >> text=Assistant')).first()
await btn.click()
await p.waitForTimeout(1000)
await p.screenshot({ path: `${outdir}/assistant.png` })
console.log('shot assistant')
await b.close()
