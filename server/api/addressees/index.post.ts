import { z } from 'zod'
// Settings (user, Dec 8 2026): the addressee lists are editable. The fixed V211 choices stay; saved entities appear as suggestions under "Other / Bank / Embassy". Office and manager.
const Body = z.object({ name_en: z.string().trim().min(1).max(160), name_ar: z.string().trim().min(1).max(160) })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('INSERT INTO saved_addressees (name_en,name_ar,created_by) VALUES (?,?,?)', [r.data.name_en, r.data.name_ar, u.id]) as any
    await conn.execute('INSERT INTO undo_log (user_id,action,entity_id,label,before_json) VALUES (?,?,?,?,?)', [u.id, 'addressee_save', String(res.insertId), r.data.name_en, '{}'])
    await audit(conn, u.id, 'addressee_save', 'addressee', String(res.insertId), `${r.data.name_en}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
