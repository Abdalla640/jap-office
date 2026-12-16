import { z } from 'zod'
import bcrypt from 'bcryptjs'
const Body = z.object({ username: z.string().min(1).max(60), password: z.string().min(1).max(200), remember: z.boolean().optional() })
export default defineEventHandler(async (event) => {
  const b = Body.parse(await readBody(event))
  // Lockout is per typed username (known or not) so the answer never reveals whether the account exists.
  const [att] = await db().execute('SELECT attempts,(locked_until IS NOT NULL AND locked_until>NOW()) AS locked FROM login_attempts WHERE username=?', [b.username]) as any
  if (att[0]?.locked) { await audit(db(), null, 'login_failed', 'user', b.username, 'locked'); throw createError({ statusCode: 429, statusMessage: 'locked' }) }
  const [rows] = await db().execute('SELECT id,username,password_hash,role,active FROM users WHERE username=?', [b.username]) as any
  const u = rows[0]
  if (!u || !u.active || !(await bcrypt.compare(b.password, u.password_hash))) {
    await db().execute('INSERT INTO login_attempts (username,attempts,locked_until) VALUES (?,1,NULL) ON DUPLICATE KEY UPDATE locked_until=IF(attempts+1>=5, DATE_ADD(NOW(), INTERVAL 15 MINUTE), locked_until), attempts=IF(locked_until IS NOT NULL AND locked_until<=NOW(), 1, attempts+1)', [b.username])
    await audit(db(), null, 'login_failed', 'user', b.username); try{await db().execute('INSERT INTO login_log(user_id,username,success,ip,user_agent) VALUES(NULL,?,0,?,?)',[b.username,getRequestIP(event,{xForwardedFor:true})||'',String(getHeader(event,'user-agent')||'').slice(0,300)])}catch{}
    throw createError({ statusCode: 401, statusMessage: 'bad_credentials' })
  }
  await db().execute('DELETE FROM login_attempts WHERE username=?', [b.username])
  await db().execute('DELETE FROM sessions WHERE expires_at<NOW()')
  await createSession(event, u.id, !!b.remember)
  await audit(db(), u.id, 'login', 'user', String(u.id)); try{await db().execute('INSERT INTO login_log(user_id,username,success,ip,user_agent) VALUES(?,?,1,?,?)',[u.id,u.username,getRequestIP(event,{xForwardedFor:true})||'',String(getHeader(event,'user-agent')||'').slice(0,300)])}catch{}
  return { id: u.id, username: u.username, role: u.role }
})
