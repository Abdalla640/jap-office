import test from 'node:test'; import assert from 'node:assert'
import { expiryState, syncDue, plateKey, vehicleType } from '../shared/garage.ts'
const today = new Date('2026-12-16T12:00:00')
test('expiry states', () => {
  assert.equal(expiryState('2026-12-15', today), 'expired')
  assert.equal(expiryState('2027-02-01', today), 'soon')
  assert.equal(expiryState('2027-12-01', today), 'ok')
  assert.equal(expiryState(null, today), 'unknown')
})
test('weekly sync due', () => {
  assert.equal(syncDue(null, today), true)
  assert.equal(syncDue('2026-12-15 10:00:00', today), false)
  assert.equal(syncDue('2026-12-09 10:00:00', today), true)
})
test('plate key', () => assert.equal(plateKey(' c ', '90397'), 'C 90397'))

test('boat trailers', () => {
  assert.equal(vehicleType({ plate_code: 'مقطورة', chassis: 'D1DXBTRAILER' }), 'boat_trailer')
  assert.equal(vehicleType({ plate_code: 'T', chassis: 'D131806DXBTRAILER' }), 'boat_trailer')
  assert.equal(vehicleType({ plate_code: 'C', chassis: 'JN8AY' }), 'car')
})

import { vehicleMatches } from '../shared/garage.ts'
test('garage search: plate/chassis/make/user/type ar+en', () => {
  const car = { plate_code: 'C', plate_no: '90397', chassis: 'JN8AY123', make: 'Nissan', model: 'Patrol', user_name: 'طلال', vehicle_type: 'car' }
  const tr = { plate_code: 'مقطورة', plate_no: '1210', chassis: 'DXBTRAILER', make: '', model: '', vehicle_type: 'boat_trailer' }
  for (const q of ['C90397', 'c 90397', '90397', 'JN8AY', 'nissan patrol', 'طلال', 'سيارة', 'car']) assert.ok(vehicleMatches(car, q), q)
  for (const q of ['مقطورة', 'قوارب', 'trailer', 'boat', '1210']) assert.ok(vehicleMatches(tr, q), q)
  assert.equal(vehicleMatches(car, 'toyota'), false)
  assert.equal(vehicleMatches(car, ''), true)
})
