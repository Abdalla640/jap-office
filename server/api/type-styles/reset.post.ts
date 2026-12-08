import { z } from 'zod'
// One-click return to the approved default (14.5 px, the letter's own font) for a document type. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = z.object({ type: z.string().max(40) }).safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('DELETE FROM type_styles WHERE type=?', [r.data.type]) as any
    if (res.affectedRows) await audit(conn, u.id, 'font_reset', 'type_style', r.data.type, 'back to the approved default')
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
