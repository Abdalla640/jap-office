import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('demo font 10.5 restored once to approved 14.5, only employment_free types', () => {
  for (const src of [read('server/plugins/font-restore.ts'), read('scripts/migrate.mjs')]) {
    assert.match(src, /font_restore_employment_free_20261216/)
    assert.match(src, /DELETE FROM type_styles WHERE type IN \('employment_free_ar','employment_free_en'\) AND font_size=10\.5/)
    assert.doesNotMatch(src, /DELETE FROM type_styles WHERE type IN \([^)]*salary/)
  }
  // No row = approved default 14.5 in the type-styles API.
  assert.match(read('server/api/type-styles/index.get.ts'), /14\.5/)
})
