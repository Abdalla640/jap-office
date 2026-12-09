import { z } from 'zod'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  // Void reason is mandatory (his Dec 9 approval of the void-only rule): the register must always say WHY.
  const b = z.object({ reason: z.string().trim().min(1).max(200) }).parse(await readBody(event).catch(() => ({})))
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT status,ref_no FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (rows[0].status !== 'issued') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'not_issued' }) }
    await conn.execute('UPDATE letters SET status="voided", voided_at=NOW(), void_reason=?, voided_by=? WHERE id=?', [b.reason, u.username, id])
    await audit(conn, u.id, 'letter_void', 'letter', rows[0].ref_no, b.reason)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
