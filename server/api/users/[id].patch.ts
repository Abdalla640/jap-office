import bcrypt from 'bcryptjs'
import { UserPatch } from '../../../shared/user'
export default defineEventHandler(async (event) => {
  const me = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const r = UserPatch.safeParse(await readBody(event))
  if (!r.success || !Number.isInteger(id)) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  if (id === me.id && (r.data.active === false || (r.data.role && r.data.role !== me.role))) throw createError({ statusCode: 409, statusMessage: 'self_lockout' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [u] = await conn.execute('SELECT id,username FROM users WHERE id=? FOR UPDATE', [id]) as any
    if (!u[0]) { await conn.rollback(); throw createError({ statusCode: 404 }) }
    const done: string[] = []
    if (r.data.role) { await conn.execute('UPDATE users SET role=? WHERE id=?', [r.data.role, id]); done.push('role=' + r.data.role) }
    if (r.data.active !== undefined) { await conn.execute('UPDATE users SET active=? WHERE id=?', [r.data.active ? 1 : 0, id]); done.push('active=' + r.data.active); if (!r.data.active) await conn.execute('DELETE FROM sessions WHERE user_id=?', [id]) }
    if (r.data.permissions !== undefined) { await conn.execute('UPDATE users SET permissions=? WHERE id=?', [r.data.permissions ? JSON.stringify(r.data.permissions) : null, id]); done.push('permissions') }
    if (r.data.password) { await conn.execute('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(r.data.password, 12), id]); await conn.execute('DELETE FROM sessions WHERE user_id=?', [id]); done.push('password_reset') } // password value is never logged
    await audit(conn, me.id, 'user_update', 'user', String(id), done.join(','))
    await conn.commit()
    return { ok: true, done }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
