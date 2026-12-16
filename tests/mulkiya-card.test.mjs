import test from 'node:test'; import assert from 'node:assert'
import { mulkiyaFrontSvg, mulkiyaBackSvg } from '../shared/mulkiyaCard.ts'
const v = { plate_code:'R', plate_no:'849', emirate:'DUBAI', category:'PRIVATE', make:'FERRARI', model:'BK9E', year:2027, color:'BLACK', chassis:'ZFF<1>', engine:'598096', mulkiya_expiry:'2027-10-04', insurance_expiry:'2027-11-03', insurer:'Insurer', policy_no:'DX-1', vehicle_type:'car' }
test('mulkiya front card', () => {
  const s = mulkiyaFrontSvg(v)
  assert.ok(s.startsWith('<svg')); assert.ok(s.includes('R 849')); assert.ok(s.includes('04/10/2027')); assert.ok(s.includes('DX-1'))
})
test('mulkiya back card escaped', () => {
  const s = mulkiyaBackSvg(v)
  assert.ok(s.includes('FERRARI')); assert.ok(s.includes('ZFF&lt;1&gt;')); assert.ok(!s.includes('ZFF<1>'))
})
