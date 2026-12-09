import { test } from '@playwright/test'
test.setTimeout(60000)
test('v211 emp', async ({ browser }) => {
  for (const w of [1280, 390]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 1000 } })
    const page = await ctx.newPage()
    await page.goto('file:///tmp/v211_emp.html')
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `/downloads/v211-emp-${w}.png`, fullPage: true })
    await ctx.close()
  }
})
