import { chromium } from 'playwright'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const run = promisify(execFile)

export async function medicalCertificateText(contents: Buffer) {
  if (contents.length > 4_000_000 || contents.subarray(0, 5).toString() !== '%PDF-') return ''
  const dir = await mkdtemp(join(tmpdir(), 'jap-med-'))
  try {
    const path = join(dir, 'certificate.pdf')
    await writeFile(path, contents, { mode: 0o600 })
    return (await run('pdftotext', ['-layout', '-f', '1', '-l', '1', path, '-'], { timeout: 5500, maxBuffer: 120_000 })).stdout
  } catch { return '' } finally { await rm(dir, { recursive: true, force: true }) }
}

export async function screenshotMedicalEmail(mail: { from: string, subject: string, date: Date, text: string }) {
  // Render the plain-text email offline. Never insert raw HTML, load pixels, open links or display the attachment itself.
  const body = mail.text.trim()
  if (!body || body.length > 6000 || body.split('\n').length > 85) return null
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dubai' }).format(mail.date)
  const executablePath = process.env.PDF_CHROME_PATH
  const browser = await chromium.launch(executablePath ? { executablePath, timeout: 12000 } : { channel: 'chrome', timeout: 12000 })
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 550 }, deviceScaleFactor: 1.25, javaScriptEnabled: true, offline: true })
    await page.setContent('<meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>body{margin:0;background:#f2f4f7;color:#14243b;font:17px/1.55 Arial,sans-serif}main{margin:22px;padding:26px;border:1px solid #bac4d0;background:#fff}header{font-size:12px;letter-spacing:2px;color:#415574}h1{font-size:25px;margin:9px 0}p{color:#415574;margin:2px 0}article{white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid #c9d1dd;margin-top:15px;padding-top:16px;color:#132236}</style><main><header>JAP OFFICE · INCOMING EMAIL</header><h1></h1><p id="sender"></p><p id="date"></p><article dir="auto"></article></main>')
    await page.evaluate(({ subject, from, date, body }) => {
      document.querySelector('h1')!.textContent = subject
      document.querySelector('#sender')!.textContent = `From: ${from}`
      document.querySelector('#date')!.textContent = `Received: ${date} (Dubai)`
      document.querySelector('article')!.textContent = body
    }, { subject: mail.subject, from: mail.from, date, body: body.replace(/https?:\/\/\S+/gi, '[link omitted]') })
    const image = await page.locator('main').screenshot({ type: 'jpeg', quality: 88, timeout: 12000 })
    return image.length < 2_000_000 ? image : null
  } finally { await browser.close() }
}
