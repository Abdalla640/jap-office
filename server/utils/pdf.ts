// Arabic PDF through browser print (Playwright + Chromium) so Arabic shaping and RTL stay correct.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { splitPages, fitLetter } from '../../shared/pagesplit'
import { fitCells } from '../../shared/fitcells'
let top = '', foot = '', stamp = ''
export function letterheads(custom: { top?: string, foot?: string } = {}) {
  if (!top) {
    const dir = process.env.JAP_PUBLIC_DIR || join(process.cwd(), 'public')
    const alt = join(process.cwd(), '.output/public')
    const read = (f: string) => { for (const d of [dir, alt]) { try { return 'data:image/jpeg;base64,' + readFileSync(join(d, f)).toString('base64') } catch {} } return '' }
    top = read('lh-top.jpg'); foot = read('lh-foot.jpg'); stamp = read('stamp.png').replace('image/jpeg', 'image/png')
  }
  return { top: custom.top || top, foot: custom.foot || foot, stamp }
}
export async function htmlToPdf(html: string, size?: { width: string, height: string }): Promise<Buffer> {
  const exe = process.env.PDF_CHROME_PATH
  let browser: Awaited<ReturnType<typeof chromium.launch>>
  const launchOpts = { timeout: 10000, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
  try { browser = await chromium.launch(exe ? { executablePath: exe, ...launchOpts } : { channel: process.env.PW_CHANNEL || 'chrome', ...launchOpts }) } catch {
    try { browser = await chromium.launch(launchOpts) } catch { throw createError({ statusCode: 503, statusMessage: 'pdf_engine_missing' }) }
  }
  try {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.route('**/*', r => r.request().url().startsWith('data:') ? r.continue() : r.abort())
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate('document.fonts.ready')
    await page.evaluate(`(${fitCells.toString()})(document)`)
    // Auto-fit every letter at render: spacing tiers t1/t2 before a
    // second page, QR/ref tail on the last page (screen == PDF).
    await page.evaluate(`(d => { const fit = (${fitLetter.toString()}); const split = (${splitPages.toString()}); fit(d, split) })(document)`)
    return Buffer.from(await page.pdf({ ...(size ? { width: size.width, height: size.height } : { format: 'A4' as const }), printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } }))
  } finally { await browser.close() }
}
