import test from 'node:test'; import assert from 'node:assert'
import { THEMES, THEME_IDS, DEFAULT_THEME } from '../shared/themes.ts'
test('theme gallery: default clean white, all samples present', () => {
  assert.equal(DEFAULT_THEME, 'clean')
  assert.deepEqual(THEMES.slice(0,3).map(t=>t.id), ['royal','clean','midnight'])
  for (const id of ['royal','midnight','navy','emerald','sand','grey','teal','burgundy','arctic','carbon','lavender','copper'])
    assert.ok(THEME_IDS.includes(id), id)
  assert.equal(new Set(THEME_IDS).size, THEME_IDS.length)
  for (const t of THEMES) assert.ok(t.ar && t.en && t.bg && t.side && t.acc && t.acc2)
})
