export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT ref_no FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    // Full removal: the letter and its reference number are deleted (cancelled letters included); the counter is untouched.
    await conn.execute('DELETE FROM leave_records WHERE letter_id=?', [id])
    await conn.execute('DELETE FROM letters WHERE id=?', [id])
    await audit(conn, u.id, 'delete', 'letters', String(id), JSON.stringify({ ref_no: rows[0].ref_no }))
    await conn.commit()
    return { ok: true }
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
})
