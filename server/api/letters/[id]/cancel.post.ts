import { isReq } from '../../../../shared/letters'
// Office cancels its own request while it is not issued.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[l]] = await conn.execute('SELECT type,status,approval FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!l) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (!isReq(l.type) || l.status !== 'draft' || l.approval === 'cancelled' || l.approval === 'rejected') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'cannot_cancel' }) }
    await conn.execute("UPDATE letters SET approval='cancelled' WHERE id=?", [id])
    await conn.execute('INSERT INTO request_events (letter_id,action,user_id) VALUES (?,?,?)', [id, 'cancel', u.id])
    await audit(conn, u.id, 'request_cancel', 'letter', String(id), l.type)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
