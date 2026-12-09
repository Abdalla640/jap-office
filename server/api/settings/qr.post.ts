import { z } from 'zod'
const Body = z.object({ w: z.number().min(10).max(80), x: z.number().min(-100).max(100), y: z.number().min(-100).max(100) })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute("INSERT INTO app_settings (k, v, updated_by) VALUES ('qr_default', ?, ?) ON DUPLICATE KEY UPDATE v=VALUES(v), updated_by=VALUES(updated_by)", [JSON.stringify(r.data), u.id])
    await audit(conn, u.id, 'qr_default_save', 'setting', 'qr_default', `w${r.data.w} x${r.data.x} y${r.data.y}`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
