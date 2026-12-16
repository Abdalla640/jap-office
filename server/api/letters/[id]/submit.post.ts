import { isReq } from '../../../../shared/letters'
// Office sends a request to the executive manager. Requests only; letters are issued directly.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[l]] = await conn.execute('SELECT l.type,l.status,l.approval,l.ref_no,l.body_html,l.detail,l.employee_name,e.passport_expiry,e.passport_no FROM letters l LEFT JOIN employees e ON e.file_no=l.employee_file_no WHERE l.id=? FOR UPDATE', [id]) as any
    if (!l) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (!isReq(l.type)) { await conn.rollback(); throw createError({ statusCode: 422, statusMessage: 'not_a_request' }) }
    if (l.status !== 'draft' || !(l.approval === null || l.approval === 'returned')) { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'cannot_submit' }) }
    const det = typeof l.detail === 'string' ? JSON.parse(l.detail || '{}') : (l.detail || {})
    if (passportBlocked({ passport_expiry: l.passport_expiry, passport_no: l.passport_no }, l.type, det.passportNo, l.body_html)) { await conn.rollback(); throw passportExpiredError(l.employee_name, l.passport_expiry) }
    await conn.execute("UPDATE letters SET approval='submitted' WHERE id=?", [id])
    await conn.execute('INSERT INTO request_events (letter_id,action,user_id) VALUES (?,?,?)', [id, l.approval === 'returned' ? 'resubmit' : 'submit', u.id])
    await audit(conn, u.id, 'request_submit', 'letter', String(id), l.type)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
