// Delete a current-payroll row while it is still a draft. Office/manager. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[p]] = await conn.execute('SELECT id,status,employee_id FROM payroll_current WHERE id=? FOR UPDATE', [getRouterParam(event, 'id') ?? '']) as any
    if (!p) { await conn.rollback(); throw createError({ statusCode: 404 }) }
    if (p.status !== 'draft') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'locked' }) }
    await conn.execute('DELETE FROM payroll_current WHERE id=?', [p.id])
    await audit(conn, u.id, 'payroll_delete', 'payroll', String(p.id), p.employee_id)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
