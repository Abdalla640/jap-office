import { z } from 'zod'
import bcrypt from 'bcryptjs'
const B = z.object({ current: z.string().min(1).max(200), next: z.string().min(8).max(200) })
export default defineEventHandler(async (event) => {
  const me = await requireUser(event)
  const r = B.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT password_hash FROM users WHERE id=? FOR UPDATE', [me.id]) as any
    if (!rows[0] || !(await bcrypt.compare(r.data.current, rows[0].password_hash))) { await conn.rollback(); throw createError({ statusCode: 403, statusMessage: 'wrong_current' }) }
    await conn.execute('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(r.data.next, 10), me.id])
    const sid = getCookie(event, 'jap_sid')
    await conn.execute('DELETE FROM sessions WHERE user_id=? AND id<>?', [me.id, sid ?? ''])
    await audit(conn, me.id, 'password_change', 'user', String(me.id))
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
