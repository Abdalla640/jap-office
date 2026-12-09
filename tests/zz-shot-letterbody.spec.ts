import { test } from '@playwright/test'
test.setTimeout(60000)
test('letter shot', async ({ page }) => {
  await page.goto('http://127.0.0.1:3100/ar/login'); await page.waitForLoadState('networkidle')
  await page.getByTestId('u').fill('office')
  await page.getByTestId('p').fill('dev-office-only')
  await page.getByTestId('submit').click()
  await page.waitForTimeout(2500)
  console.log('after login url:', page.url())
  await page.goto('http://127.0.0.1:3100/ar/letters/43'); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500)
  console.log('letter url:', page.url())
  await page.screenshot({ path: '/downloads/letter-body-v2b.png', fullPage: true })
})
