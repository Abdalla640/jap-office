// Delete a letter that was never approved (user, Dec 9 2026: "اوبشن امسح اي خطاب لم يعتمد"). Approved/issued letters keep their ref and are never deleted. Office only; logged in the audit log in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[l]] = await conn.execute('SELECT type,status,approval,employee_name FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!l) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (l.status !== 'draft' || l.approval === 'approved') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'cannot_delete_approved' }) }
    await conn.execute('DELETE FROM letters WHERE id=?', [id])
    await audit(conn, u.id, 'letter_delete', 'letter', String(id), `${l.type} ${String(l.employee_name || '').slice(0, 60)}`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
