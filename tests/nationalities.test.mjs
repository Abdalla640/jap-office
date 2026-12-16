import test from 'node:test'
import assert from 'node:assert/strict'
import { nationalityMatches, nationalityAr } from '../shared/nationalities.ts'

test('Arabic nationality search matches the stored English value', () => {
  assert.ok(nationalityMatches('مصر').includes('Egypt'))
  assert.ok(nationalityMatches('مصري').includes('Egypt'))
  assert.ok(nationalityMatches('روسيا').includes('Russia'))
  assert.ok(nationalityMatches('الهند').includes('India'))
  assert.ok(nationalityMatches('باكستان').includes('Pakistan'))
})

test('English nationality search still matches', () => {
  assert.ok(nationalityMatches('Egypt').includes('Egypt'))
  assert.ok(nationalityMatches('russ').includes('Russia'))
  assert.deepEqual(nationalityMatches(''), [])
})

test('Arabic display name', () => {
  assert.equal(nationalityAr('Egypt'), 'مصر')
  assert.equal(nationalityAr('Russia'), 'روسيا')
  assert.equal(nationalityAr('Atlantis'), 'Atlantis')
})
