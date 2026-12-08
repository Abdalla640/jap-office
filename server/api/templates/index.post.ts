import { z } from 'zod'
// Saved wording (user, Dec 8 2026): his own wording of a manual letter kept as a ready template. Manual letters only: no placeholders, nothing is filled in automatically.
const Body = z.object({ name: z.string().trim().min(1).max(120), type: z.enum(['manual_en', 'manual_ar']), body_html: z.string().min(1).max(200000), body_dir: z.enum(['rtl', 'ltr']) })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('INSERT INTO letter_templates (name,type,body_html,body_dir,created_by) VALUES (?,?,?,?,?)', [r.data.name, r.data.type, r.data.body_html, r.data.body_dir, u.id]) as any
    await audit(conn, u.id, 'template_save', 'template', String(res.insertId), `${r.data.type} ${r.data.name}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
