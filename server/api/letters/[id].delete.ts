export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT ref_no, status FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (rows[0].status === 'issued') {
      // His decision (Dec 9): an issued letter is never deleted. It is voided, the record and PDF stay, and the ref number is never reused.
      await conn.execute("UPDATE letters SET status='voided' WHERE id=?", [id])
      await audit(conn, u.id, 'void', 'letters', String(id), JSON.stringify({ ref_no: rows[0].ref_no }))
      await conn.commit()
      return { ok: true, voided: true }
    }
    // Drafts and already-voided letters: full removal; the counter is untouched.
    await conn.execute('DELETE FROM leave_records WHERE letter_id=?', [id])
    await conn.execute('DELETE FROM letters WHERE id=?', [id])
    await audit(conn, u.id, 'delete', 'letters', String(id), JSON.stringify({ ref_no: rows[0].ref_no }))
    await conn.commit()
    return { ok: true, voided: false }
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
})
