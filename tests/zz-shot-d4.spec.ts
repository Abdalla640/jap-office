import { test } from '@playwright/test'
test.setTimeout(120000)
test('emp d4 v211 layout', async ({ browser }) => {
  for (const w of [1280, 390]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 950 }, locale: 'ar' })
    const page = await ctx.newPage()
    await page.goto('http://127.0.0.1:3100/ar/login'); await page.waitForLoadState('networkidle')
    await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click()
    await page.waitForURL(/\/ar\/?$/)
    await page.goto(`http://127.0.0.1:3100/ar/employees/T1000?d=4`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(500)
    await page.getByTestId('tab-docs').click(); await page.waitForTimeout(300)
    await page.screenshot({ path: `/downloads/emp-d4-${w}.png`, fullPage: true })
    const view = page.getByTestId('doc-view-photo')
    if (await view.count()) { await view.click(); await page.waitForTimeout(900); await page.screenshot({ path: `/downloads/emp-d4-${w}-preview.png`, fullPage: true }) }
    await ctx.close()
  }
})
