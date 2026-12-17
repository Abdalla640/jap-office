import test from 'node:test'; import assert from 'node:assert'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

// Abdullah: 10 people may be signed in as Admin at the same time and must not
// affect each other. Each login inserts its OWN session row (random id);
// nothing on login/logout may delete another session of the same user.
// (Password change / deactivation intentionally revoke other sessions.)
test('concurrent sessions: login never invalidates other sessions', () => {
  const auth = read('server/utils/auth.ts')
  assert.match(auth, /randomBytes\(32\)/)
  assert.match(auth, /INSERT INTO sessions \(id,user_id,expires_at\)/)
  assert.doesNotMatch(auth, /DELETE FROM sessions/)
  const login = read('server/api/auth/login.post.ts')
  assert.doesNotMatch(login, /DELETE FROM sessions WHERE user_id/)
  // only expired-session sweep is allowed on login
  for (const m of login.matchAll(/DELETE FROM sessions[^']*/g))
    assert.match(m[0], /expires_at<NOW\(\)/)
})
test('concurrent sessions: logout deletes only its own session', () => {
  const logout = read('server/api/auth/logout.post.ts')
  assert.match(logout, /DELETE FROM sessions WHERE id=\?/)
  assert.doesNotMatch(logout, /WHERE user_id/)
})
test('theme/dark choice is per device (localStorage), not per account', () => {
  for (const p of ['app/layouts/default.vue', 'app/layouts/blank.vue', 'app/pages/settings/index.vue']) {
    const s = read(p)
    assert.match(s, /localStorage\.(getItem|setItem)\('jap-(dark|theme)'/, p)
  }
})
