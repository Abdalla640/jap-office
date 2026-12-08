// Edit a current-payroll row while it is still a draft. Office/manager. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const amount = Number(b?.amount)
  const channel = ['bank', 'prepay', 'cash'].includes(b?.channel) ? b.channel : null
  if (!channel || !Number.isFinite(amount) || amount < 0) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[p]] = await conn.execute('SELECT id,status FROM payroll_current WHERE id=? FOR UPDATE', [getRouterParam(event, 'id') ?? '']) as any
    if (!p) { await conn.rollback(); throw createError({ statusCode: 404 }) }
    if (p.status !== 'draft') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'locked' }) }
    await conn.execute('UPDATE payroll_current SET channel=?, amount=?, days=?, remark=? WHERE id=?', [channel, amount, String(b?.days || ''), String(b?.remark || '').slice(0, 300), p.id])
    await audit(conn, u.id, 'payroll_edit', 'payroll', String(p.id), `${amount}`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
