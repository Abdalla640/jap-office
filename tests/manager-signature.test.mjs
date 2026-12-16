import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { withManagerSignature, signatureCss } from '../shared/signature.ts'

const SRC = 'data:image/png;base64,SIG'
const stamped = '<p dir="rtl" class="sig"><img class="stamp r" src="\/stamp.png"><strong>المدير التنفيذي</strong></p>'

test('no signature before approval (no src handed out)', () => {
  assert.equal(withManagerSignature(stamped, null), stamped)
  assert.equal(withManagerSignature(stamped, ''), stamped)
})

test('signature lands right after the stamp, once', () => {
  const out = withManagerSignature(stamped, SRC)
  assert.match(out, /<img class="stamp r" src="\/stamp\.png"><img class="mgrsig" src="data:image\/png;base64,SIG"/)
  assert.equal(withManagerSignature(out, SRC), out)
})

test('signature follows a resized/moved stamp', () => {
  const moved = '<p class="fsig" dir="rtl"><img class="stamp" src="\/stamp.png" style="width:39.6mm;transform:translate(1mm,2mm)">المدير التنفيذي</p>'
  const out = withManagerSignature(moved, SRC)
  assert.match(out, /class="mgrsig"[^>]*style="width:28\.5mm;left:calc\(50% - 13\.7mm\);transform:translate\(1mm,2mm\)"/)
})

test('leave form (no stamp) signs on the Signature line', () => {
  const leave = '<p class="lv">Signature: _________________________________________________<span class="fr" dir="rtl">التوقيع</span></p>'
  assert.match(withManagerSignature(leave, SRC), /Signature:<img class="stamp mgrstamp-line" src="\/stamp.png" alt=""><img class="mgrsig-line"/)
})

test('css centres the signature on the stamp in every context', () => {
  const css = signatureCss('.b')
  assert.match(css, /\.b img\.mgrsig\{position:absolute;width:27mm;left:calc\(50% - 13mm\);top:-0.5mm/)
  assert.match(css, /p\.fsig img\.mgrsig\{left:5.4mm;top:7.5mm\}/)
})

test('server only hands the signature out for manager-approved letters', () => {
  const util = readFileSync(new URL('../server/utils/managerSignature.ts', import.meta.url), 'utf8')
  assert.match(util, /action='approve'/)
  const b64 = [...util.matchAll(/'([A-Za-z0-9+/=]{40,})'/g)].map(m => m[1]).join('')
  const png = Buffer.from(b64, 'base64')
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
  assert.equal(png.readUInt32BE(16), 936)
  assert.equal(png.readUInt32BE(20), 758)
  const get = readFileSync(new URL('../server/api/letters/[id].get.ts', import.meta.url), 'utf8')
  assert.match(get, /manager_signature: signed \? MANAGER_SIGNATURE : null/)
  const pdf = readFileSync(new URL('../server/api/letters/[id]/pdf.get.ts', import.meta.url), 'utf8')
  assert.match(pdf, /signed \? MANAGER_SIGNATURE : ''/)
})
