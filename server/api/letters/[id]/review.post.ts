import { z } from 'zod'
// Manager decides on a submitted request: approve (issues it, IN ref), reject or return for edit (reason optional).
const Body = z.object({ action: z.enum(['approve', 'reject', 'return']), reason: z.string().trim().max(300).optional() })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'manager')
  const id = Number(getRouterParam(event, 'id'))
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[l]] = await conn.execute('SELECT type,status,approval FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!l) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (l.status !== 'draft' || l.approval !== 'submitted') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'not_submitted' }) }
    let out: any = { ok: true }
    if (r.data.action === 'approve') out = await issueLetter(conn, u, id, 'manager approval')
    else await conn.execute('UPDATE letters SET approval=? WHERE id=?', [r.data.action === 'reject' ? 'rejected' : 'returned', id])
    await conn.execute('INSERT INTO request_events (letter_id,action,user_id,reason) VALUES (?,?,?,?)', [id, r.data.action, u.id, r.data.reason || null])
    await audit(conn, u.id, 'request_' + r.data.action, 'letter', String(id), `${l.type}${r.data.reason ? ': ' + r.data.reason : ''}`)
    await conn.commit()
    return out
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
