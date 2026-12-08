import { isReq } from '../../../../shared/letters'
// Direct issue. For Requests this is the office's FINAL approval (user, Dec 8 2026): simple confirm on the page, no manager needed. Logged as office_final.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[t]] = await conn.execute('SELECT type, status FROM letters WHERE id=? FOR UPDATE', [id]) as any
    const r = await issueLetter(conn, u, id, t && isReq(t.type) ? 'office final approval' : '')
    if (t && t.status === 'draft' && isReq(t.type)) await conn.execute('INSERT INTO request_events (letter_id,action,user_id) VALUES (?,?,?)', [id, 'office_final', u.id])
    await conn.commit()
    return r
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
