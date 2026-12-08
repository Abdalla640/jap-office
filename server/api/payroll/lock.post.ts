// Lock or reopen all rows of a month (مثبّت للمراجعة / مسودة). Office/manager. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const month = String(b?.month || '')
  const to = b?.lock ? 'locked' : 'draft'
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('UPDATE payroll_current SET status=? WHERE month=?', [to, month])
    await audit(conn, u.id, b?.lock ? 'payroll_lock' : 'payroll_unlock', 'payroll', month, '')
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
