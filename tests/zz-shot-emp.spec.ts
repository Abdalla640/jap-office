import { test } from '@playwright/test'
test.setTimeout(90000)
test('emp variants', async ({ browser }) => {
  for (const d of ['1', '2', '3']) {
    for (const w of [1280, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, locale: 'ar' })
      const page = await ctx.newPage()
      await page.goto('http://127.0.0.1:3100/ar/login'); await page.waitForLoadState('networkidle')
      await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click()
      await page.waitForURL(/\/ar\/?$/)
      await page.goto(`http://127.0.0.1:3100/ar/employees/T1000?d=${d}`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(400)
      await page.screenshot({ path: `/downloads/emp-d${d}-${w}.png`, fullPage: true })
      await ctx.close()
    }
  }
})
