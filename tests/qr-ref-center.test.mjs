import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('reference sits under the QR on screen (requests, letters, manager)', () => {
  const page = read('app/pages/letters/[id].vue') // requests/[id] reuses this page
  const manager = read('app/pages/manager.vue')
  const css = read('app/assets/css/v211.css')
  assert.match(page, /class="qrwrap" :style="qrStyle"><img[^>]*><span class="qrr"[^>]*data-testid="qr-ref">/)
  assert.match(manager, /class="qrwrap" :style="paperQr\(p\)"><img[^>]*><span class="qrr"/)
  // Column layout: QR image first, reference line below it, no overlay strip.
  assert.match(css, /\.qrb \.qrwrap\{display:inline-flex;flex-direction:column;align-items:center/)
  assert.match(css, /\.qrb \.qrr\{display:block;width:max-content[^}]*margin-top:1mm/)
  assert.doesNotMatch(css, /\.qrr\{position:absolute/)
  assert.doesNotMatch(page + manager, /shown above/)
})

test('reference sits under the QR in the PDF, QR clean at level H', () => {
  const util = read('server/utils/letters.ts')
  assert.match(util, /errorCorrectionLevel: 'H'/)
  assert.match(util, /class="qrwrap"\$\{qs\}><img src="\$\{qr\}"><span class="qrr"/)
  assert.match(util, /\.qr \.qrwrap\{display:inline-flex;flex-direction:column;align-items:center/)
  assert.match(util, /\.qr \.qrr\{display:block;width:max-content[^}]*margin-top:1mm/)
  assert.doesNotMatch(util, /\.qrr\{position:absolute/)
  assert.doesNotMatch(util, /shown above/)
})
