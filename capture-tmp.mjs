import { chromium } from 'playwright'
const locale = process.argv[2] // 'ar' or 'en'
const outdir = process.argv[3]
const base = 'http://127.0.0.1:3100'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, locale: locale === 'ar' ? 'ar-AE' : 'en-US' })
await p.goto(`${base}/${locale}/login`, { waitUntil: 'networkidle' })
await p.locator('[data-testid=u]').fill('office')
await p.locator('[data-testid=p]').fill('dev-office-only')
await p.locator('[data-testid=submit]').click()
await p.waitForURL(u => !u.toString().includes('login'), { timeout: 15000 })
await p.waitForLoadState('networkidle')
console.log('logged in at', p.url())
const shots = [
  ['dashboard', `/${locale}`],
  ['employees', `/${locale}/employees`],
  ['letters', `/${locale}/letters`],
  ['requests', `/${locale}/requests`],
  ['payroll', `/${locale}/payroll`],
  ['eos', `/${locale}/eos`],
  ['insurance', `/${locale}/insurance`],
  ['papers', `/${locale}/papers`],
  ['leave', `/${locale}/leave`],
  ['hr-docs', `/${locale}/hr-documents`],
  ['reports', `/${locale}/reports`],
  ['settings', `/${locale}/settings`],
  ['emp-new', `/${locale}/employees/new`],
  ['letter-new', `/${locale}/letters/new`],
]
for (const [name, path] of shots) {
  await p.goto(base + path, { waitUntil: 'networkidle' })
  await p.waitForTimeout(600)
  await p.screenshot({ path: `${outdir}/${name}.png` })
  console.log('shot', name, p.url())
}
// employee profile: first row click
await p.goto(`${base}/${locale}/employees`, { waitUntil: 'networkidle' })
await p.locator('tbody tr').first().click()
await p.waitForTimeout(900)
await p.screenshot({ path: `${outdir}/employee.png` })
console.log('shot employee', p.url())
// assistant panel
await p.goto(`${base}/${locale}`, { waitUntil: 'networkidle' })
const assistBtn = p.locator('aside >> text=المساعد الذكي').or(p.locator('aside >> text=Assistant')).first()
await assistBtn.click()
await p.waitForTimeout(900)
await p.screenshot({ path: `${outdir}/assistant.png` })
console.log('shot assistant')
await p.context().close()
await b.close()
