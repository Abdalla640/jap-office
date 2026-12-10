import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expiryAlertFields, nearestAlertExpiry, nearestExpiryAlertSql, expiredAlertSql } from '../shared/expiryAlerts.ts'
test('an expired Emirates ID alone has no alert or nearest alert date', () => {
  assert.equal(nearestAlertExpiry({emirates_id_expiry:'2026-01-01'}),null)
  assert.doesNotMatch(nearestExpiryAlertSql + expiredAlertSql,/emirates_id_expiry/)
})
test('passport and residence dates survive even when Emirates ID expires first', () => {
  assert.deepEqual(expiryAlertFields,['passport_expiry','visa_expiry'])
  assert.equal(nearestAlertExpiry({emirates_id_expiry:'2026-01-01',visa_expiry:'2027-05-23',passport_expiry:'2027-05-25'}),'2027-05-23')
  assert.equal(nearestAlertExpiry({passport_expiry:'2027-05-25'}),'2027-05-25')
})
test('dashboard radar has residence/passport only; ID remains normal employee data',()=>{
  const dashboard=readFileSync(new URL('../server/api/dashboard.get.ts',import.meta.url),'utf8')
  const employee=readFileSync(new URL('../app/pages/employees/[fileNo].vue',import.meta.url),'utf8')
  assert.doesNotMatch(dashboard,/emirates_id_expiry|'eid'/)
  assert.match(dashboard,/'passport' kind/)
  assert.match(dashboard,/'visa',visa_expiry/)
  assert.doesNotMatch(employee,/dates\.includes\(k\) && expCls/)
  assert.match(employee,/const grpIds = .*'emirates_id_expiry'/)
})
