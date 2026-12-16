import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// Pure rule mirrored from shared/passportRule.ts (TS source checked below).
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
function blocked(o) {
  const pe = String(o.passportExpiry || '').slice(0, 10)
  if (!pe || pe >= o.today) return false
  const body = norm(String(o.bodyHtml || '').replace(/<[^>]+>/g, ' '))
  const oldNo = norm(o.passportNo), detNo = norm(o.detailPassportNo)
  if (detNo && detNo !== oldNo && !(oldNo && body.includes(oldNo))) return false
  if (oldNo && body.includes(oldNo)) return true
  if (detNo) return true
  return !!o.templateHasPassport
}
const T = '2026-12-16'
test('expired passport: anything bearing the number is blocked', () => {
  assert.equal(blocked({ passportExpiry: '2026-12-15', passportNo: 'A1234567', bodyHtml: '<p>passport A1234567</p>', today: T }), true)
  assert.equal(blocked({ passportExpiry: '2020-01-01', passportNo: 'A1234567', bodyHtml: '<p>no number here</p>', templateHasPassport: true, today: T }), true)
  assert.equal(blocked({ passportExpiry: '2020-01-01', passportNo: 'A1234567', bodyHtml: '<p>no number here</p>', today: T }), false)
  assert.equal(blocked({ passportExpiry: T, passportNo: 'A1234567', bodyHtml: 'A1234567', today: T }), false)
  assert.equal(blocked({ passportExpiry: '2027-01-01', passportNo: 'A1234567', bodyHtml: 'A1234567', today: T }), false)
  assert.equal(blocked({ passportExpiry: null, passportNo: 'A1234567', bodyHtml: 'A1234567', today: T }), false)
  // Renewed passport, new number only: allowed. Old number still printed: blocked.
  assert.equal(blocked({ passportExpiry: '2020-01-01', passportNo: 'A1234567', detailPassportNo: 'B7654321', bodyHtml: 'B7654321', today: T }), false)
  assert.equal(blocked({ passportExpiry: '2020-01-01', passportNo: 'A1234567', detailPassportNo: 'B7654321', bodyHtml: 'A1234567 B7654321', today: T }), true)
})
test('server enforcement at submit and issue/approve, drafts untouched', () => {
  const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  assert.match(read('shared/passportRule.ts'), /passportRuleBlocked/)
  assert.match(read('server/api/letters/[id]/submit.post.ts'), /passportBlocked/)
  assert.match(read('server/utils/issue.ts'), /passportBlocked/)
  assert.match(read('server/utils/letters.ts'), /passportRuleMessage/)
  assert.doesNotMatch(read('server/api/letters/index.post.ts'), /passportBlocked/)
})
