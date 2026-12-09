// Lock or reopen all rows of a month (مثبّت للمراجعة / مسودة). Lock and reopen: office/manager (his Dec 9 decision: reopen without manager approval).
// A snapshot of the month is kept before BOTH lock and reopen. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const month = String(b?.month || '')
  const to = b?.lock ? 'locked' : 'draft'
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT employee_id,channel,amount,days,remark,status FROM payroll_current WHERE month=?', [month]) as any
    await conn.execute('INSERT INTO payroll_snapshots (month,data,created_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data), created_by=VALUES(created_by), created_at=CURRENT_TIMESTAMP', [month, JSON.stringify(rows), u.id])
    await conn.execute('UPDATE payroll_current SET status=? WHERE month=?', [to, month])
    await audit(conn, u.id, b?.lock ? 'payroll_lock' : 'payroll_unlock', 'payroll', month, '')
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
