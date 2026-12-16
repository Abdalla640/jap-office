import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { parsePermissions } from '../../../shared/permissions'
const Body = z.object({ username: z.string().min(1).max(60), password: z.string().min(1).max(200), remember: z.boolean().optional() })
// bcryptjs is pure JS: cost 12 took ~0.5s locally and far longer on shared
// hosting. Cost 10 is the OWASP minimum and ~4x faster; existing cost-12
// hashes are transparently rehashed on the next successful login.
const BCRYPT_COST = 10
export default defineEventHandler(async (event) => {
  const b = Body.parse(await readBody(event))
  const ip = getRequestIP(event, { xForwardedFor: true }) || ''
  const ua = String(getHeader(event, 'user-agent') || '').slice(0, 300)
  // Lockout is per typed username (known or not) so the answer never reveals whether the account exists.
  const [att] = await db().execute('SELECT attempts,(locked_until IS NOT NULL AND locked_until>NOW()) AS locked FROM login_attempts WHERE username=?', [b.username]) as any
  if (att[0]?.locked) { await audit(db(), null, 'login_failed', 'user', b.username, 'locked'); throw createError({ statusCode: 429, statusMessage: 'locked' }) }
  const [rows] = await db().execute('SELECT id,username,password_hash,role,active,permissions FROM users WHERE username=?', [b.username]) as any
  const u = rows[0]
  if (!u || !u.active || !(await bcrypt.compare(b.password, u.password_hash))) {
    await db().execute('INSERT INTO login_attempts (username,attempts,locked_until) VALUES (?,1,NULL) ON DUPLICATE KEY UPDATE locked_until=IF(attempts+1>=5, DATE_ADD(NOW(), INTERVAL 15 MINUTE), locked_until), attempts=IF(locked_until IS NOT NULL AND locked_until<=NOW(), 1, attempts+1)', [b.username])
    await Promise.all([
      audit(db(), null, 'login_failed', 'user', b.username),
      db().execute('INSERT INTO login_log(user_id,username,success,ip,user_agent) VALUES(NULL,?,0,?,?)', [b.username, ip, ua]).catch(() => {}),
    ])
    throw createError({ statusCode: 401, statusMessage: 'bad_credentials' })
  }
  const cost = Number(String(u.password_hash).split('$')[2]) || BCRYPT_COST
  await Promise.all([
    db().execute('DELETE FROM login_attempts WHERE username=?', [b.username]),
    // Expired sessions are already rejected by getUser; sweep only occasionally.
    ...(Math.random() < 0.05 ? [db().execute('DELETE FROM sessions WHERE expires_at<NOW()')] : []),
    ...(cost > BCRYPT_COST
      ? [bcrypt.hash(b.password, BCRYPT_COST).then(h => db().execute('UPDATE users SET password_hash=? WHERE id=?', [h, u.id])).catch(() => {})]
      : []),
  ])
  await createSession(event, u.id, !!b.remember)
  await Promise.all([
    audit(db(), u.id, 'login', 'user', String(u.id)),
    db().execute('INSERT INTO login_log(user_id,username,success,ip,user_agent) VALUES(?,?,1,?,?)', [u.id, u.username, ip, ua]).catch(() => {}),
  ])
  return { id: u.id, username: u.username, role: u.role, permissions: parsePermissions(u.permissions) }
})
