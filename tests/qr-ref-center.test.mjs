import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('reference sits in the centre of the QR on screen (requests, letters, manager)', () => {
  const page = read('app/pages/letters/[id].vue') // requests/[id] reuses this page
  const manager = read('app/pages/manager.vue')
  const css = read('app/assets/css/v211.css')
  assert.match(page, /class="qrwrap" :style="qrStyle"><img[^>]*><span class="qrr"[^>]*data-testid="qr-ref">/)
  assert.match(page, /class="qrwrap" style="width:\$\{qrS\.value\.w\}mm/)
  assert.match(manager, /class="qrwrap" :style="paperQr\(p\)"><img[^>]*><span class="qrr"/)
  assert.match(css, /\.qrb \.qrwrap\{position:relative/)
  assert.match(css, /\.qrb \.qrr\{position:absolute;inset:0;display:flex;align-items:center;justify-content:center/)
  assert.doesNotMatch(page + manager, /<div class="qrr"/)
})

test('reference sits in the centre of the QR in the PDF, QR generated at level H', () => {
  const util = read('server/utils/letters.ts')
  assert.match(util, /errorCorrectionLevel: 'H'/)
  assert.match(util, /class="qrwrap"\$\{qs\}><img src="\$\{qr\}"><span class="qrr"/)
  assert.match(util, /\.qr \.qrr\{position:absolute;inset:0;display:flex;align-items:center;justify-content:center/)
  assert.doesNotMatch(util, /<div class="qrr"/)
})
