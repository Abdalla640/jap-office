import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('approved letter preview: safe spacing, actual-content page split, one page first', () => {
  const css = read('app/assets/css/v211.css')
  const split = read('shared/pagesplit.ts')
  const page = read('app/pages/letters/[id].vue')
  const pdf = read('server/utils/letters.ts')
  const pdfUtil = read('server/utils/pdf.ts')
  // Overflow starts at the top instead of centring and clipping.
  assert.match(css, /justify-content:safe space-evenly/)
  assert.match(pdf, /justify-content:safe space-evenly/)
  // Split measures the actual last block, never the fixed body box.
  assert.match(split, /contentBottom/)
  assert.doesNotMatch(split, /host\(p\)\.getBoundingClientRect\(\)\.bottom - p\.getBoundingClientRect\(\)\.top\n  while/)
  // Spacing tiers are tried before a second page, screen and PDF.
  assert.match(split, /export function fitLetter/)
  assert.match(page, /renderFit/)
  assert.match(pdfUtil, /fitLetter/)
  // No editor + split-preview duplication while editing a two-page letter.
  assert.match(page, /pages === 2 && !canEdit/)
  // Page 2 stays hidden until the split proves it is needed (no flip).
  assert.match(page, /n === 2 \? ' style="display:none"'/)
})

test('manager sees the final paper: saved font, QR size, spacing tier', () => {
  const manager = read('app/pages/manager.vue')
  assert.match(manager, /paperFont\(p\)/)
  assert.match(manager, /paperQr\(p\)/)
  assert.match(manager, /letterOverflows\(flow, reserve\)/)
})

test('wording standards: To Whom It May Concern, title order, red line LTR', () => {
  const letters = read('shared/letters.ts')
  assert.match(letters, /'To Whom It May Concern'/)
  assert.doesNotMatch(letters, /'Whom It May Concern'/)
  assert.match(letters, /export function normalizeLetterHtml/)
  for (const f of ['app/pages/letters/[id].vue', 'app/pages/manager.vue', 'server/utils/letters.ts']) {
    assert.match(read(f), /class="red" dir="ltr"/, f)
  }
})

test('manager name below stamp both languages, reference under QR never clipped', () => {
  const css = read('app/assets/css/v211.css')
  const pdf = read('server/utils/letters.ts')
  const sig = read('shared/signature.ts')
  for (const s of [css, pdf]) {
    assert.match(s, /p\.sig:not\(\[dir=rtl\]\)\{margin-top:2mm;padding-top:39mm\}|p\.sig\{position:relative;margin-top:2mm;padding-top:39mm/)
    assert.match(s, /bottom:19mm/)
    assert.doesNotMatch(s, /img\.stamp\{[^}]*top:-7mm/)
  }
  assert.match(sig, /img\.mgrsig\{[^}]*top:7mm/)
  // Saved QR y offset cannot push the reference off the page.
  assert.match(read('app/pages/letters/[id].vue'), /y: 0/)
  assert.match(read('app/pages/manager.vue'), /0mm\)`/)
  assert.match(pdf, /Number\(qd\.qr\.x\)\}mm,0mm/)
})
