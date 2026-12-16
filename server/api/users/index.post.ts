import bcrypt from 'bcryptjs'
import { NewUser } from '../../../shared/user'
export default defineEventHandler(async (event) => {
  const me = await requireUser(event)
  const r = NewUser.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid', data: r.error.flatten().fieldErrors })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [dup] = await conn.execute('SELECT 1 FROM users WHERE username=?', [r.data.username]) as any
    if (dup.length) { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'username_exists' }) }
    const [res] = await conn.execute('INSERT INTO users (username,password_hash,role) VALUES (?,?,?)', [r.data.username, await bcrypt.hash(r.data.password, 10), r.data.role]) as any
    await audit(conn, me.id, 'user_create', 'user', String(res.insertId), `${r.data.username}:${r.data.role}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
