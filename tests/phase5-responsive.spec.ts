import { test, expect } from '@playwright/test'
const sizes = [['phone', 375, 800], ['tablet', 768, 1024], ['laptop', 1280, 800], ['large', 1920, 1080]] as const
async function login(page: any, l: string) {
  await page.goto(`/${l}/login`); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only')
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp(`/${l}/?$`))
}
const noOverflow = async (page: any) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
for (const l of ['en', 'ar']) for (const [name, w, h] of sizes) {
  test(`responsive ${l} ${name} ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto(`/${l}/login`); await noOverflow(page)
    await login(page, l); await noOverflow(page)
    await page.screenshot({ path: `/tmp/jap-shots/r-${l}-${name}-dashboard.png` })
    const phone = w <= 820
    if (phone) { await expect(page.getByTestId('sidebar')).not.toBeInViewport(); await page.getByTestId('menu').click(); await expect(page.getByTestId('sidebar')).toBeInViewport(); await page.screenshot({ path: `/tmp/jap-shots/r-${l}-${name}-drawer.png` }); await page.getByTestId('scrim').click({ position: { x: l === 'ar' ? 20 : w - 20, y: 300 } }); await expect(page.getByTestId('sidebar')).not.toBeInViewport() }
    else await expect(page.getByTestId('sidebar')).toBeInViewport()
    await page.goto(`/${l}/employees`); await expect(page.getByTestId('row').first()).toBeVisible(); await noOverflow(page)
    await page.screenshot({ path: `/tmp/jap-shots/r-${l}-${name}-employees.png` })
    await page.getByTestId('new-emp').click(); await expect(page.getByTestId('emp-form')).toBeVisible()
    const box = await page.locator('.modal').boundingBox(); expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(w + 1)
    await page.screenshot({ path: `/tmp/jap-shots/r-${l}-${name}-form.png` })
    await page.goto(`/${l}/settings/users`); await expect(page.getByTestId('user-row').first()).toBeVisible(); await noOverflow(page)
    await page.screenshot({ path: `/tmp/jap-shots/r-${l}-${name}-users.png` })
  })
}
