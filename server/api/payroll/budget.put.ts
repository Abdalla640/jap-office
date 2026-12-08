// Set the planned budget amount for a month. Office only. Audit in the same transaction.
import { z } from 'zod'
const Body = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  planned: z.coerce.number().min(0).max(100000000),
  note: z.string().trim().max(200).nullish().transform(v => v || '')
})
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const b = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('INSERT INTO budget_months (month,planned,note) VALUES (?,?,?) ON DUPLICATE KEY UPDATE planned=VALUES(planned), note=VALUES(note)', [b.month, b.planned, b.note])
    await audit(conn, u.id, 'budget_save', 'budget', b.month, `planned=${b.planned} ${b.note}`)
    await conn.commit()
    return { month: b.month }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
