// Delete a planned budget month. Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const month = String(getRouterParam(event, 'month') ?? '')
  if (!/^\d{4}-\d{2}$/.test(month)) throw createError({ statusCode: 404 })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('DELETE FROM budget_months WHERE month=?', [month])
    await audit(conn, u.id, 'budget_delete', 'budget', month, '')
    await conn.commit()
    return { month }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
